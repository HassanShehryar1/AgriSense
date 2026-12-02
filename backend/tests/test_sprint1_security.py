import uuid

import pytest
from fastapi import HTTPException

from app.models import User, UserRole
from app.permissions import (
    PermissionDenied,
    check_can_create_user,
    require_roles,
)
from app.security import hash_password, verify_password


def test_password_is_hashed_and_verifies():
    password = "password123"
    stored = hash_password(password)

    assert stored != password
    assert stored.startswith("scrypt$")
    assert verify_password(password, stored)
    assert not verify_password("wrong-password", stored)


def test_owner_can_create_only_users_in_their_farm():
    farm_id = uuid.uuid4()

    check_can_create_user(
        UserRole.owner,
        farm_id,
        UserRole.worker,
        farm_id,
    )

    with pytest.raises(PermissionDenied):
        check_can_create_user(
            UserRole.owner,
            farm_id,
            UserRole.worker,
            uuid.uuid4(),
        )


def test_worker_cannot_create_users():
    with pytest.raises(PermissionDenied):
        check_can_create_user(
            UserRole.worker,
            uuid.uuid4(),
            UserRole.worker,
            uuid.uuid4(),
        )


def test_owner_cannot_create_admin():
    farm_id = uuid.uuid4()

    with pytest.raises(PermissionDenied):
        check_can_create_user(
            UserRole.owner,
            farm_id,
            UserRole.admin,
            None,
        )


def test_require_roles_allows_owner():
    guard = require_roles(UserRole.admin, UserRole.owner)
    user = User(role=UserRole.owner)

    assert guard(user) is user


def test_require_roles_rejects_worker():
    guard = require_roles(UserRole.admin, UserRole.owner)
    user = User(role=UserRole.worker)

    with pytest.raises(HTTPException) as error:
        guard(user)

    assert error.value.status_code == 403