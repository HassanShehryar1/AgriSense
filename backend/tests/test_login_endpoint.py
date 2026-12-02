import uuid
from datetime import datetime, timezone

from fastapi.testclient import TestClient

from app.db import get_session
from app.main import app
from app.models import User, UserRole
from app.security import hash_password


class FakeSession:
    def __init__(self, user):
        self.user = user
        self.created_session = None

    def scalar(self, statement):
        return self.user

    def add(self, value):
        self.created_session = value

    def flush(self):
        return None


def make_user():
    return User(
        id=uuid.uuid4(),
        farm_id=None,
        full_name="System Admin",
        phone="03001234567",
        email="admin@example.com",
        password_hash=hash_password("password123"),
        role=UserRole.admin,
        preferred_language="en",
        is_active=True,
        deleted_at=None,
        last_login_at=None,
    )


def test_login_endpoint_returns_bearer_token():
    fake_session = FakeSession(make_user())

    def override_get_session():
        yield fake_session

    app.dependency_overrides[get_session] = override_get_session

    try:
        client = TestClient(app)
        response = client.post(
            "/auth/login",
            json={
                "identity": "admin@example.com",
                "password": "password123",
            },
        )

        assert response.status_code == 200
        body = response.json()
        assert body["token_type"] == "bearer"
        assert body["access_token"]
        assert body["user"]["email"] == "admin@example.com"
    finally:
        app.dependency_overrides.clear()


def test_login_endpoint_rejects_invalid_password():
    fake_session = FakeSession(make_user())

    def override_get_session():
        yield fake_session

    app.dependency_overrides[get_session] = override_get_session

    try:
        client = TestClient(app)
        response = client.post(
            "/auth/login",
            json={
                "identity": "admin@example.com",
                "password": "wrong-password",
            },
        )

        assert response.status_code == 401
    finally:
        app.dependency_overrides.clear()