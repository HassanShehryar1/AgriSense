from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.auth import get_current_user
from app.db import get_session
from app.models import User
from app.permissions import PermissionDenied
from app.schemas import UserCreate, UserOut
from app.services.users import InvalidUserData, UserAlreadyExists, create_user

router = APIRouter(prefix="/users", tags=["users"])


@router.post("", response_model=UserOut, status_code=status.HTTP_201_CREATED)
def create_user_endpoint(
    body: UserCreate,
    actor: User = Depends(get_current_user),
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
