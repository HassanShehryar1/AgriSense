"""Fields API (AG-16 / FM-02).

- Owner, supervisor and worker can see their own farm's fields
  (workers need them to record crop work).
- Only an owner or a supervisor can add or edit a field (FM-02).
- `area` is in the farm's preferred unit; it is saved in acres.
Archiving fields is AG-20.
"""
import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.farms import _own_farm
from app.db import get_session
from app.models import User, UserRole
from app.permissions import require_roles
from app.schemas import FieldIn, FieldOut
from app.services.fields import (
    FieldNameTaken,
    FieldNotFound,
    InvalidFieldData,
    create_field,
    get_field,
    list_fields,
    to_out,
    update_field,
)
from app.services.seasons import active_seasons_by_field

router = APIRouter(prefix="/fields", tags=["fields"])

can_view = require_roles(UserRole.owner, UserRole.supervisor, UserRole.worker)
can_edit = require_roles(UserRole.owner, UserRole.supervisor)


@router.get("", response_model=list[FieldOut])
def list_fields_endpoint(
    actor: User = Depends(can_view),
    session: Session = Depends(get_session),
):
    farm = _own_farm(session, actor)
    active = active_seasons_by_field(session, farm)
    return [to_out(f, farm, active.get(f.id)) for f in list_fields(session, farm)]


@router.get("/{field_id}", response_model=FieldOut)
def get_field_endpoint(
    field_id: uuid.UUID,
    actor: User = Depends(can_view),
    session: Session = Depends(get_session),
):
    farm = _own_farm(session, actor)
    try:
        field = get_field(session, farm, field_id)
    except FieldNotFound as e:
        raise HTTPException(status_code=404, detail=str(e))
    return to_out(field, farm, active_seasons_by_field(session, farm).get(field.id))


@router.post("", response_model=FieldOut, status_code=status.HTTP_201_CREATED)
def create_field_endpoint(
    body: FieldIn,
    actor: User = Depends(can_edit),
    session: Session = Depends(get_session),
):
    farm = _own_farm(session, actor)
    try:
        field = create_field(session, farm, actor, name=body.name, area=body.area)
    except InvalidFieldData as e:
        raise HTTPException(status_code=422, detail=str(e))
    except FieldNameTaken as e:
        raise HTTPException(status_code=409, detail=str(e))
    return to_out(field, farm)


@router.put("/{field_id}", response_model=FieldOut)
def update_field_endpoint(
    field_id: uuid.UUID,
    body: FieldIn,
    actor: User = Depends(can_edit),
    session: Session = Depends(get_session),
):
    farm = _own_farm(session, actor)
    try:
        field = update_field(session, farm, field_id, name=body.name, area=body.area)
    except FieldNotFound as e:
        raise HTTPException(status_code=404, detail=str(e))
    except InvalidFieldData as e:
        raise HTTPException(status_code=422, detail=str(e))
    except FieldNameTaken as e:
        raise HTTPException(status_code=409, detail=str(e))
    return to_out(field, farm)
