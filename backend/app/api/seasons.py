"""Seasons API (AG-18 / FM-04).

- Owner, supervisor and worker can see their own farm's seasons.
- Only an owner or a supervisor can create or edit a season (FM-04).
- Seasons on one field may not overlap (409).
- Archiving (AG-20 / FM-05): archived seasons are hidden from the list
  (unless include_archived=true), stay readable, and cannot be changed.
"""
import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.farms import _own_farm
from app.db import get_session
from app.models import User, UserRole
from app.permissions import require_roles
from app.schemas import SeasonIn, SeasonOut
from app.services.fields import FieldArchived, FieldNotFound
from app.services.seasons import (
    InvalidSeasonData,
    SeasonArchived,
    SeasonNotFound,
    SeasonOverlap,
    archive_season,
    create_season,
    get_season,
    list_seasons,
    restore_season,
    to_out,
    update_season,
)

router = APIRouter(tags=["seasons"])

can_view = require_roles(UserRole.owner, UserRole.supervisor, UserRole.worker)
can_edit = require_roles(UserRole.owner, UserRole.supervisor)


@router.get("/fields/{field_id}/seasons", response_model=list[SeasonOut])
def list_seasons_endpoint(
    field_id: uuid.UUID,
    include_archived: bool = False,
    actor: User = Depends(can_view),
    session: Session = Depends(get_session),
):
    farm = _own_farm(session, actor)
    try:
        return [to_out(s) for s in list_seasons(session, farm, field_id, include_archived)]
    except FieldNotFound as e:
        raise HTTPException(status_code=404, detail=str(e))


@router.post(
    "/fields/{field_id}/seasons",
    response_model=SeasonOut,
    status_code=status.HTTP_201_CREATED,
)
def create_season_endpoint(
    field_id: uuid.UUID,
    body: SeasonIn,
    actor: User = Depends(can_edit),
    session: Session = Depends(get_session),
):
    farm = _own_farm(session, actor)
    try:
        season = create_season(session, farm, actor, field_id, **body.model_dump())
    except FieldNotFound as e:
        raise HTTPException(status_code=404, detail=str(e))
    except InvalidSeasonData as e:
        raise HTTPException(status_code=422, detail=str(e))
    except (SeasonOverlap, FieldArchived) as e:
        raise HTTPException(status_code=409, detail=str(e))
    return to_out(season)


@router.get("/seasons/{season_id}", response_model=SeasonOut)
def get_season_endpoint(
    season_id: uuid.UUID,
    actor: User = Depends(can_view),
    session: Session = Depends(get_session),
):
    farm = _own_farm(session, actor)
    try:
        return to_out(get_season(session, farm, season_id))
    except SeasonNotFound as e:
        raise HTTPException(status_code=404, detail=str(e))


@router.put("/seasons/{season_id}", response_model=SeasonOut)
def update_season_endpoint(
    season_id: uuid.UUID,
    body: SeasonIn,
    actor: User = Depends(can_edit),
    session: Session = Depends(get_session),
):
    farm = _own_farm(session, actor)
    try:
        season = update_season(session, farm, season_id, **body.model_dump())
    except SeasonNotFound as e:
        raise HTTPException(status_code=404, detail=str(e))
    except InvalidSeasonData as e:
        raise HTTPException(status_code=422, detail=str(e))
    except (SeasonOverlap, SeasonArchived) as e:
        raise HTTPException(status_code=409, detail=str(e))
    return to_out(season)


@router.post("/seasons/{season_id}/archive", response_model=SeasonOut)
def archive_season_endpoint(
    season_id: uuid.UUID,
    actor: User = Depends(can_edit),
    session: Session = Depends(get_session),
):
    """FM-05: hide the season from the list. Its activities and costs are kept."""
    farm = _own_farm(session, actor)
    try:
        return to_out(archive_season(session, farm, actor, season_id))
    except SeasonNotFound as e:
        raise HTTPException(status_code=404, detail=str(e))


@router.post("/seasons/{season_id}/restore", response_model=SeasonOut)
def restore_season_endpoint(
    season_id: uuid.UUID,
    actor: User = Depends(can_edit),
    session: Session = Depends(get_session),
):
    """Bring a season back (refused if its dates now overlap, or its field is archived)."""
    farm = _own_farm(session, actor)
    try:
        return to_out(restore_season(session, farm, season_id))
    except SeasonNotFound as e:
        raise HTTPException(status_code=404, detail=str(e))
    except (SeasonOverlap, FieldArchived) as e:
        raise HTTPException(status_code=409, detail=str(e))
