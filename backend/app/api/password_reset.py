import hashlib
import hmac
import os
import secrets
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, status
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.db import get_session
from app.models import PasswordReset, User, UserSession
from app.schemas import (
    PasswordResetConfirm,
    PasswordResetRequest,
    PasswordResetRequested,
)
from app.security import hash_password
from app.services.reset_email import email_configured, send_reset_code

router = APIRouter(prefix="/auth/password-reset", tags=["password reset"])

CODE_MINUTES = 15
MAX_ATTEMPTS = 5
MAX_CODES_PER_HOUR = 5  # per account; also limits guessing by asking for new codes
GENERIC_MESSAGE = "If this account exists, a reset code has been sent."


def dev_codes_enabled() -> bool:
    """DEV_RESET_CODES=true returns the code in the response (development and demo only).

    Ignored once email is set up, so a hosted server cannot leak codes by mistake.
    """
    return not email_configured() and os.environ.get("DEV_RESET_CODES", "").strip().lower() == "true"


def hash_code(user_id, code: str) -> str:
    return hashlib.sha256(f"{user_id}:{code}".encode("utf-8")).hexdigest()


def _find_user(session: Session, identity: str) -> User | None:
    ident = identity.strip()
    return session.scalar(
        select(User).where(
            or_(User.email == ident, User.phone == ident),
            User.is_active.is_(True),
            User.deleted_at.is_(None),
        )
    )


def _too_many_codes(session: Session, user: User, now: datetime) -> bool:
    recent = session.scalar(
        select(func.count())
        .select_from(PasswordReset)
        .where(
            PasswordReset.user_id == user.id,
            PasswordReset.created_at > now - timedelta(hours=1),
        )
    )
    return recent >= MAX_CODES_PER_HOUR


@router.post("/request", response_model=PasswordResetRequested)
def request_reset(
    body: PasswordResetRequest,
    background: BackgroundTasks,
    session: Session = Depends(get_session),
) -> PasswordResetRequested:
    user = _find_user(session, body.identity)
    dev_code = None
    now = datetime.now(timezone.utc)
    if user is not None and not _too_many_codes(session, user, now):
        # Only the newest code works: close older unused ones
        older = session.scalars(
            select(PasswordReset).where(
                PasswordReset.user_id == user.id,
                PasswordReset.used_at.is_(None),
            )
        ).all()
        for item in older:
            item.used_at = now

        code = f"{secrets.randbelow(1_000_000):06d}"
        session.add(
            PasswordReset(
                user_id=user.id,
                code_hash=hash_code(user.id, code),
                expires_at=now + timedelta(minutes=CODE_MINUTES),
            )
        )
        # Accounts with only a phone number need an SMS service, which we do not have yet
        if user.email and email_configured():
            background.add_task(send_reset_code, user.email, code, CODE_MINUTES)
        if dev_codes_enabled():
            dev_code = code

    # Same answer whether or not the account exists, so nobody can probe for accounts
    return PasswordResetRequested(message=GENERIC_MESSAGE, dev_code=dev_code)


@router.post("/confirm", status_code=status.HTTP_204_NO_CONTENT)
def confirm_reset(
    body: PasswordResetConfirm,
    session: Session = Depends(get_session),
) -> None:
    invalid = HTTPException(
        status_code=status.HTTP_400_BAD_REQUEST,
        detail="Invalid or expired code",
    )
    user = _find_user(session, body.identity)
    if user is None:
        raise invalid

    now = datetime.now(timezone.utc)
    reset = session.scalar(
        select(PasswordReset)
        .where(PasswordReset.user_id == user.id, PasswordReset.used_at.is_(None))
        .order_by(PasswordReset.created_at.desc())
    )
    if reset is None or reset.expires_at <= now or reset.attempts >= MAX_ATTEMPTS:
        raise invalid

    if not hmac.compare_digest(reset.code_hash, hash_code(user.id, body.code)):
        reset.attempts += 1
        session.commit()  # keep the failed try even though we answer with an error
        raise invalid

    user.password_hash = hash_password(body.new_password)
    reset.used_at = now
    # Sign the user out on every device
    sessions = session.scalars(
        select(UserSession).where(
            UserSession.user_id == user.id,
            UserSession.revoked_at.is_(None),
        )
    ).all()
    for item in sessions:
        item.revoked_at = now
