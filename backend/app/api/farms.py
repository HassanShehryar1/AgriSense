from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.auth import get_current_user
from app.db import get_session
from app.models import Farm, User, UserRole
from app.permissions import require_roles
from app.schemas import FarmOut, FarmUpdate
from app.services.farms import InvalidFarmData, update_farm_profile

router = APIRouter(prefix="/farms", tags=["farms"])


def _own_farm(session: Session, actor: User) -> Farm:
    """The farm of the logged-in user. Never looks at any other farm (tenant separation)."""
    if actor.farm_id is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No farm is linked to this user",
        )
    farm = session.scalar(
        select(Farm).where(Farm.id == actor.farm_id, Farm.deleted_at.is_(None))
    )
    if farm is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Farm not found")
    return farm


@router.get("", response_model=list[FarmOut])
def list_farms(
    actor: User = Depends(require_roles(UserRole.admin, UserRole.owner)),
    session: Session = Depends(get_session),
):
    """Farms the user may manage: an admin sees all farms, an owner only their own farm."""
    query = select(Farm).where(Farm.deleted_at.is_(None)).order_by(Farm.name)
    if actor.role != UserRole.admin:
        query = query.where(Farm.id == actor.farm_id)
    return list(session.scalars(query))


@router.get("/me", response_model=FarmOut)
def get_my_farm(
    actor: User = Depends(get_current_user),
    session: Session = Depends(get_session),
):
    return _own_farm(session, actor)


@router.put("/me", response_model=FarmOut)
def update_my_farm(
    body: FarmUpdate,
    actor: User = Depends(require_roles(UserRole.owner)),
    session: Session = Depends(get_session),
):
    farm = _own_farm(session, actor)
    try:
        update_farm_profile(
            farm,
            name=body.name,
            district=body.district,
            tehsil=body.tehsil,
            village=body.village,
            area_unit=body.area_unit,
            milk_unit=body.milk_unit,
            weight_unit=body.weight_unit,
        )
    except InvalidFarmData as e:
        raise HTTPException(status_code=422, detail=str(e))
    session.flush()
    return farm