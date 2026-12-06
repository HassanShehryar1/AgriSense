import os
import secrets
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.auth import get_current_user, hash_token
from app.db import get_session
from app.models import User, UserSession
from app.schemas import CurrentUserOut, LoginRequest, TokenOut
from app.security import verify_password

router = APIRouter(prefix="/auth", tags=["authentication"])
DEFAULT_SESSION_MINUTES = 60


def session_minutes() -> int:
    """How long a login lasts. Set SESSION_MINUTES in .env (for example 1 for a demo)."""
    try:
        minutes = int(os.environ.get("SESSION_MINUTES", DEFAULT_SESSION_MINUTES))
    except ValueError:
        return DEFAULT_SESSION_MINUTES
    return minutes if minutes > 0 else DEFAULT_SESSION_MINUTES


def _user_response(user: User) -> CurrentUserOut:
    return CurrentUserOut(
        id=user.id,
        full_name=user.full_name,
        phone=user.phone,
        email=user.email,
        role=user.role,
        farm_id=user.farm_id,
        preferred_language=user.preferred_language,
    )


@router.post("/login", response_model=TokenOut)
def login(
    body: LoginRequest,
    request: Request,
    session: Session = Depends(get_session),
):
    identity = body.identity.strip()
    user = session.scalar(
        select(User).where(
            or_(User.email == identity, User.phone == identity),
            User.is_active.is_(True),
            User.deleted_at.is_(None),
        )
    )
    if user is None or not verify_password(body.password, user.password_hash):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid identity or password")

    token = secrets.token_urlsafe(32)
    now = datetime.now(timezone.utc)
    expires_at = now + timedelta(minutes=session_minutes())
    session.add(
        UserSession(
            user_id=user.id,
            token_hash=hash_token(token),
            device_info=request.headers.get("user-agent"),
            expires_at=expires_at,
        )
    )
    user.last_login_at = now
    session.flush()
    return TokenOut(
        access_token=token,
        token_type="bearer",
        expires_at=expires_at,
        user=_user_response(user),
    )


@router.get("/me", response_model=CurrentUserOut)
def me(user: User = Depends(get_current_user)) -> CurrentUserOut:
    return _user_response(user)


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(request: Request, session: Session = Depends(get_session)) -> None:
    header = request.headers.get("authorization", "")
    if not header.lower().startswith("bearer "):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Login required")
    token_hash = hash_token(header[7:].strip())
    token_session = session.scalar(
        select(UserSession).where(
            UserSession.token_hash == token_hash,
            UserSession.revoked_at.is_(None),
        )
    )
    if token_session is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Session expired or invalid")
    token_session.revoked_at = datetime.now(timezone.utc)
