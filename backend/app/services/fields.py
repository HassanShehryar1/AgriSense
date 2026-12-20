"""Fields of a farm (AG-16 / FM-02).

Every function takes the actor's own farm, so a user can never read or change
another farm's fields (AU-07). Areas come in and go out in the farm's unit and
are saved in acres (app/units.py).
"""
import uuid
from datetime import datetime, timezone
from decimal import Decimal

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models import Farm, Field, User
from app.units import from_acres, to_acres


class FieldNotFound(Exception):
    pass


class InvalidFieldData(Exception):
    pass


class FieldNameTaken(Exception):
    pass


class FieldArchived(Exception):
    """The field is archived (FM-05): it can be viewed but not changed."""


def to_out(field: Field, farm: Farm, active_season: dict | None = None) -> dict:
    """Shape a field for the API, with the area in the farm's unit."""
    return {
        "id": field.id,
        "name": field.name,
        "area": float(from_acres(field.area_acres, farm.area_unit)),
        "area_unit": farm.area_unit,
        "area_acres": float(field.area_acres),
        "active_season": active_season,
        "archived": field.archived_at is not None,
        "archived_at": field.archived_at,
        "created_at": field.created_at,
        "updated_at": field.updated_at,
    }


def _clean_name(name: str) -> str:
    name = name.strip()
    if not name:
        raise InvalidFieldData("Field name is required")
    return name


def _check_name_free(
    session: Session, farm: Farm, name: str, except_id: uuid.UUID | None = None
) -> None:
    query = select(Field.id).where(
        Field.farm_id == farm.id,
        Field.deleted_at.is_(None),
        func.lower(Field.name) == name.lower(),
    )
    if except_id is not None:
        query = query.where(Field.id != except_id)
    if session.scalar(query) is not None:
        raise FieldNameTaken(f"A field named '{name}' already exists on this farm")


def _acres(area: Decimal, farm: Farm) -> Decimal:
    acres = to_acres(area, farm.area_unit)
    if acres <= 0:
        raise InvalidFieldData("Area is too small")
    return acres


def list_fields(session: Session, farm: Farm, include_archived: bool = False) -> list[Field]:
    """The farm's fields. Archived fields are left out unless asked for (FM-05)."""
    query = select(Field).where(Field.farm_id == farm.id, Field.deleted_at.is_(None))
    if not include_archived:
        query = query.where(Field.archived_at.is_(None))
    return list(session.scalars(query.order_by(Field.name)))


def get_field(session: Session, farm: Farm, field_id: uuid.UUID) -> Field:
    """One field, archived or not (archived fields stay readable for history)."""
    field = session.scalar(
        select(Field).where(
            Field.id == field_id,
            Field.farm_id == farm.id,
            Field.deleted_at.is_(None),
        )
    )
    if field is None:
        raise FieldNotFound("Field not found")
    return field


def create_field(
    session: Session, farm: Farm, actor: User, *, name: str, area: Decimal
) -> Field:
    name = _clean_name(name)
    _check_name_free(session, farm, name)
    field = Field(
        farm_id=farm.id,
        name=name,
        area_acres=_acres(area, farm),
        created_by=actor.id,
    )
    session.add(field)
    session.flush()
    session.refresh(field)
    return field


def update_field(
    session: Session, farm: Farm, field_id: uuid.UUID, *, name: str, area: Decimal
) -> Field:
    field = get_field(session, farm, field_id)
    ensure_not_archived(field)
    name = _clean_name(name)
    _check_name_free(session, farm, name, except_id=field.id)
    field.name = name
    field.area_acres = _acres(area, farm)
    session.flush()
    session.refresh(field)
    return field


def ensure_not_archived(field: Field) -> None:
    if field.archived_at is not None:
        raise FieldArchived("This field is archived. Restore it before changing it.")


def archive_field(session: Session, farm: Farm, actor: User, field_id: uuid.UUID) -> Field:
    """Hide a field from normal lists without deleting it or its records (FM-05)."""
    field = get_field(session, farm, field_id)
    if field.archived_at is None:  # archiving twice changes nothing
        field.archived_at = datetime.now(timezone.utc)
        field.archived_by = actor.id
        session.flush()
        session.refresh(field)
    return field


def restore_field(session: Session, farm: Farm, field_id: uuid.UUID) -> Field:
    field = get_field(session, farm, field_id)
    if field.archived_at is not None:
        field.archived_at = None
        field.archived_by = None
        session.flush()
        session.refresh(field)
    return field
