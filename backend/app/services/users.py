import uuid

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Farm, User, UserRole
from app.permissions import check_can_create_user
from app.security import hash_password


class UserAlreadyExists(Exception):
    pass


class InvalidUserData(Exception):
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
