"""Crop activities API (AG-21 / CR-01, CR-02, CR-06).

- Owner, supervisor and worker can see their own farm's activities.
- Only an owner or a supervisor can record or edit them (CR-01, CR-02, CR-06).
- Values are in the farm's units; they are saved in base units.
"""
import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.farms import _own_farm
from app.db import get_session
from app.models import User, UserRole
from app.permissions import require_roles
from app.schemas import ActivityIn, ActivityOut, SeasonYieldOut
from app.services.activities import (
    ActivityNotFound,
    InvalidActivityData,
    create_activity,
    get_activity,
    list_activities,
    season_yield,
    to_out,
    update_activity,
)
from app.services.seasons import SeasonArchived, SeasonNotFound

router = APIRouter(tags=["crop activities"])

can_view = require_roles(UserRole.owner, UserRole.supervisor, UserRole.worker)
can_edit = require_roles(UserRole.owner, UserRole.supervisor)


@router.get("/seasons/{season_id}/activities", response_model=list[ActivityOut])
def list_activities_endpoint(
    season_id: uuid.UUID,
    actor: User = Depends(can_view),
    session: Session = Depends(get_session),
):
    """The season's activities in date order (the timeline, CR-07)."""
    farm = _own_farm(session, actor)
    try:
        activities, field = list_activities(session, farm, season_id)
    except SeasonNotFound as e:
        raise HTTPException(status_code=404, detail=str(e))
    return [to_out(a, farm, field) for a in activities]


@router.post(
    "/seasons/{season_id}/activities",
    response_model=ActivityOut,
    status_code=status.HTTP_201_CREATED,
)
def create_activity_endpoint(
    season_id: uuid.UUID,
    body: ActivityIn,
    actor: User = Depends(can_edit),
    session: Session = Depends(get_session),
):
    farm = _own_farm(session, actor)
    try:
        activity, field = create_activity(session, farm, actor, season_id, body.model_dump())
    except SeasonNotFound as e:
        raise HTTPException(status_code=404, detail=str(e))
    except InvalidActivityData as e:
        raise HTTPException(status_code=422, detail=str(e))
    except SeasonArchived as e:
        raise HTTPException(status_code=409, detail=str(e))
    return to_out(activity, farm, field)


@router.get("/seasons/{season_id}/yield", response_model=SeasonYieldOut)
def season_yield_endpoint(
    season_id: uuid.UUID,
    actor: User = Depends(can_view),
    session: Session = Depends(get_session),
):
    """Total harvest and yield per area for the season (CR-06)."""
    farm = _own_farm(session, actor)
    try:
        return season_yield(session, farm, season_id)
    except SeasonNotFound as e:
        raise HTTPException(status_code=404, detail=str(e))


@router.get("/activities/{activity_id}", response_model=ActivityOut)
def get_activity_endpoint(
    activity_id: uuid.UUID,
    actor: User = Depends(can_view),
    session: Session = Depends(get_session),
):
    farm = _own_farm(session, actor)
    try:
        activity, field = get_activity(session, farm, activity_id)
    except ActivityNotFound as e:
        raise HTTPException(status_code=404, detail=str(e))
    return to_out(activity, farm, field)


@router.put("/activities/{activity_id}", response_model=ActivityOut)
def update_activity_endpoint(
    activity_id: uuid.UUID,
    body: ActivityIn,
    actor: User = Depends(can_edit),
    session: Session = Depends(get_session),
):
    farm = _own_farm(session, actor)
    try:
        activity, field = update_activity(session, farm, activity_id, body.model_dump())
    except ActivityNotFound as e:
        raise HTTPException(status_code=404, detail=str(e))
    except InvalidActivityData as e:
        raise HTTPException(status_code=422, detail=str(e))
    except SeasonArchived as e:
        raise HTTPException(status_code=409, detail=str(e))
    return to_out(activity, farm, field)
