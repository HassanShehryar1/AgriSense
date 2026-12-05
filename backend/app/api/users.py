import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.db import get_session
from app.models import User, UserRole
from app.permissions import PermissionDenied, require_roles
from app.schemas import UserCreate, UserOut, UserUpdate
from app.services.users import (
    InvalidUserData,
    UserAlreadyExists,
    UserNotFound,
    create_user,
    list_users,
    update_user,
)

router = APIRouter(prefix="/users", tags=["users"])


@router.post("", response_model=UserOut, status_code=status.HTTP_201_CREATED)
def create_user_endpoint(
    body: UserCreate,
    actor: User = Depends(require_roles(UserRole.admin, UserRole.owner)),
    session: Session = Depends(get_session),
):
    try:
        return create_user(
            session,
            actor,
            full_name=body.full_name,
            phone=body.phone,
            password=body.password,
            role=body.role,
            farm_id=body.farm_id,
            email=body.email,
            preferred_language=body.preferred_language,
        )
    except PermissionDenied as e:
        raise HTTPException(status_code=403, detail=str(e))
    except UserAlreadyExists as e:
        raise HTTPException(status_code=409, detail=str(e))
    except InvalidUserData as e:
        raise HTTPException(status_code=422, detail=str(e))


@router.get("", response_model=list[UserOut])
def list_users_endpoint(
    actor: User = Depends(require_roles(UserRole.admin, UserRole.owner)),
    session: Session = Depends(get_session),
):
    try:
        return list_users(session, actor)
    except PermissionDenied as e:
        raise HTTPException(status_code=403, detail=str(e))


@router.patch("/{user_id}", response_model=UserOut)
def update_user_endpoint(
    user_id: uuid.UUID,
    body: UserUpdate,
    actor: User = Depends(require_roles(UserRole.admin, UserRole.owner)),
    session: Session = Depends(get_session),
):
    try:
        return update_user(
            session, actor, user_id, role=body.role, is_active=body.is_active
        )
    except UserNotFound as e:
        raise HTTPException(status_code=404, detail=str(e))
    except PermissionDenied as e:
        raise HTTPException(status_code=403, detail=str(e))
    except InvalidUserData as e:
        raise HTTPException(status_code=422, detail=str(e))
