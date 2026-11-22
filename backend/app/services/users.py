import uuid
from datetime import datetime, timezone

from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.models import Farm, User, UserRole, UserSession
from app.permissions import (
    check_can_create_user,
    check_can_list_users,
    check_can_update_user,
)
from app.security import hash_password


class UserAlreadyExists(Exception):
    pass


class InvalidUserData(Exception):
    pass


class UserNotFound(Exception):
    pass


def create_user(
    session: Session,
    actor: User,
    *,
    full_name: str,
    phone: str,
    password: str,
    role: UserRole,
    farm_id: uuid.UUID | None = None,
    email: str | None = None,
    preferred_language: str = "ur",
) -> User:
    if not full_name.strip():
        raise InvalidUserData("Full name is required")
    if not phone.strip():
        raise InvalidUserData("Phone is required")

    if role == UserRole.admin:
        if farm_id is not None:
            raise InvalidUserData("An admin user cannot belong to a farm")
    elif farm_id is None:
        raise InvalidUserData(f"A {role.value} user must belong to a farm")

    check_can_create_user(actor.role, actor.farm_id, role, farm_id)

    if farm_id is not None and session.get(Farm, farm_id) is None:
        raise InvalidUserData("Farm not found")

    duplicate = User.phone == phone.strip()
    if email:
        duplicate = duplicate | (User.email == email)
    if session.scalar(select(User.id).where(duplicate)) is not None:
        raise UserAlreadyExists("A user with this phone or email already exists")

    user = User(
        farm_id=farm_id,
        full_name=full_name.strip(),
        phone=phone.strip(),
        email=email,
        password_hash=hash_password(password),
        role=role,
        preferred_language=preferred_language,
        created_by=actor.id,
    )
    session.add(user)
    session.flush()
    return user


def list_users(session: Session, actor: User) -> list[User]:
    check_can_list_users(actor.role)
    query = select(User).where(User.deleted_at.is_(None)).order_by(User.created_at)
    if actor.role != UserRole.admin:
        # Owners only see users of their own farm (AU-07 tenant separation)
        query = query.where(User.farm_id == actor.farm_id)
    return list(session.scalars(query))


def update_user(
    session: Session,
    actor: User,
    user_id: uuid.UUID,
    *,
    role: UserRole | None = None,
    is_active: bool | None = None,
) -> User:
    user = session.get(User, user_id)
    if user is None or user.deleted_at is not None:
        raise UserNotFound("User not found")
    if user.id == actor.id:
        raise InvalidUserData("You cannot change your own role or status")

    check_can_update_user(actor.role, actor.farm_id, user.role, user.farm_id, role)

    if role is not None:
        # Admins have no farm, others must have one (DB rule), so no switching
        if (role == UserRole.admin) != (user.role == UserRole.admin):
            raise InvalidUserData("Cannot switch a user between admin and farm roles")
        user.role = role

    if is_active is not None:
        user.is_active = is_active
        if not is_active:
            # Log the user out everywhere
            session.execute(
                update(UserSession)
                .where(UserSession.user_id == user.id, UserSession.revoked_at.is_(None))
                .values(revoked_at=datetime.now(timezone.utc))
            )

    session.flush()
    return user
