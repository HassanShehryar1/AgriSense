"""Crop seasons on a field (AG-18 / FM-04).

Every function takes the actor's own farm, so a user can never read or change
another farm's seasons (AU-07). Seasons on the same field may not overlap,
so a field has at most one active season on any day.
"""
import uuid
from datetime import date, datetime, timezone
from zoneinfo import ZoneInfo

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Farm, Season, User
from app.services.fields import ensure_not_archived, get_field

FARM_TZ = ZoneInfo("Asia/Karachi")  # AgriSense farms are in Punjab, Pakistan


class SeasonNotFound(Exception):
    pass


class InvalidSeasonData(Exception):
    pass


class SeasonOverlap(Exception):
    pass


class SeasonArchived(Exception):
    """The season is archived (FM-05): it can be viewed but not changed."""


def today() -> date:
    return datetime.now(FARM_TZ).date()


def to_out(season: Season, on: date | None = None) -> dict:
    on = on or today()
    return {
        "id": season.id,
        "field_id": season.field_id,
        "season_type": season.season_type,
        "crop": season.crop,
        "variety": season.variety,
        "start_date": season.start_date,
        "end_date": season.end_date,
        "is_active": season.archived_at is None and season.start_date <= on <= season.end_date,
        "archived": season.archived_at is not None,
        "archived_at": season.archived_at,
        "created_at": season.created_at,
        "updated_at": season.updated_at,
    }


def _clean(crop: str, variety: str | None, start: date, end: date) -> tuple[str, str | None]:
    crop = crop.strip()
    if not crop:
        raise InvalidSeasonData("Crop is required")
    if end < start:
        raise InvalidSeasonData("End date cannot be before the start date")
    variety = variety.strip() if variety else None
    return crop, (variety or None)


def _check_no_overlap(
    session: Session,
    field_id: uuid.UUID,
    start: date,
    end: date,
    except_id: uuid.UUID | None = None,
) -> None:
    query = select(Season).where(
        Season.field_id == field_id,
        Season.deleted_at.is_(None),
        Season.archived_at.is_(None),  # an archived season no longer blocks its dates
        Season.start_date <= end,
        Season.end_date >= start,
    )
    if except_id is not None:
        query = query.where(Season.id != except_id)
    clash = session.scalar(query)
    if clash is not None:
        raise SeasonOverlap(
            f"These dates overlap another season on this field "
            f"({clash.crop}, {clash.start_date} to {clash.end_date})"
        )


def active_seasons_by_field(
    session: Session, farm: Farm, on: date | None = None
) -> dict[uuid.UUID, dict]:
    """Each field's season that includes `on` (today by default), in one query.

    Seasons on a field never overlap, so there is at most one per field.
    """
    on = on or today()
    rows = session.scalars(
        select(Season).where(
            Season.farm_id == farm.id,
            Season.deleted_at.is_(None),
            Season.archived_at.is_(None),
            Season.start_date <= on,
            Season.end_date >= on,
        )
    )
    return {
        s.field_id: {
            "id": s.id,
            "season_type": s.season_type,
            "crop": s.crop,
            "start_date": s.start_date,
            "end_date": s.end_date,
        }
        for s in rows
    }


def list_seasons(
    session: Session, farm: Farm, field_id: uuid.UUID, include_archived: bool = False
) -> list[Season]:
    """A field's seasons, newest first. Archived ones are left out unless asked for."""
    get_field(session, farm, field_id)  # 404 if the field is not on this farm
    query = select(Season).where(Season.field_id == field_id, Season.deleted_at.is_(None))
    if not include_archived:
        query = query.where(Season.archived_at.is_(None))
    return list(session.scalars(query.order_by(Season.start_date.desc())))


def get_season(session: Session, farm: Farm, season_id: uuid.UUID) -> Season:
    season = session.scalar(
        select(Season).where(
            Season.id == season_id,
            Season.farm_id == farm.id,
            Season.deleted_at.is_(None),
        )
    )
    if season is None:
        raise SeasonNotFound("Season not found")
    return season


def create_season(
    session: Session,
    farm: Farm,
    actor: User,
    field_id: uuid.UUID,
    *,
    season_type: str,
    crop: str,
    variety: str | None,
    start_date: date,
    end_date: date,
) -> Season:
    field = get_field(session, farm, field_id)
    ensure_not_archived(field)  # no new seasons on an archived field
    crop, variety = _clean(crop, variety, start_date, end_date)
    _check_no_overlap(session, field.id, start_date, end_date)
    season = Season(
        farm_id=farm.id,
        field_id=field.id,
        season_type=season_type,
        crop=crop,
        variety=variety,
        start_date=start_date,
        end_date=end_date,
        created_by=actor.id,
    )
    session.add(season)
    session.flush()
    session.refresh(season)
    return season


def update_season(
    session: Session,
    farm: Farm,
    season_id: uuid.UUID,
    *,
    season_type: str,
    crop: str,
    variety: str | None,
    start_date: date,
    end_date: date,
) -> Season:
    season = get_season(session, farm, season_id)
    ensure_season_not_archived(season)
    crop, variety = _clean(crop, variety, start_date, end_date)
    _check_no_overlap(session, season.field_id, start_date, end_date, except_id=season.id)
    season.season_type = season_type
    season.crop = crop
    season.variety = variety
    season.start_date = start_date
    season.end_date = end_date
    session.flush()
    session.refresh(season)
    return season


def ensure_season_not_archived(season: Season) -> None:
    if season.archived_at is not None:
        raise SeasonArchived("This season is archived. Restore it before changing it.")


def archive_season(session: Session, farm: Farm, actor: User, season_id: uuid.UUID) -> Season:
    """Hide a season from normal lists without deleting it or its records (FM-05)."""
    season = get_season(session, farm, season_id)
    if season.archived_at is None:  # archiving twice changes nothing
        season.archived_at = datetime.now(timezone.utc)
        season.archived_by = actor.id
        session.flush()
        session.refresh(season)
    return season


def restore_season(session: Session, farm: Farm, season_id: uuid.UUID) -> Season:
    """Bring a season back. Its dates must not overlap a season added since."""
    season = get_season(session, farm, season_id)
    if season.archived_at is not None:
        field = get_field(session, farm, season.field_id)
        ensure_not_archived(field)
        _check_no_overlap(session, season.field_id, season.start_date, season.end_date, except_id=season.id)
        season.archived_at = None
        season.archived_by = None
        session.flush()
        session.refresh(season)
    return season
