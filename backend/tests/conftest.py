"""Shared test setup for API tests (AG-14).

API tests need a real PostgreSQL database (the models use Postgres UUIDs and
gen_random_uuid()). Set TEST_DATABASE_URL to an EMPTY test database, e.g.

    TEST_DATABASE_URL=postgresql+psycopg://postgres:dev123@localhost:5432/agrisense_test

If it is not set, the API tests are skipped and only the pure unit tests run.
All tables are emptied after every test, so never point this at a real database.
"""
import os
import uuid
from datetime import datetime, timedelta, timezone

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, text
from sqlalchemy.orm import sessionmaker

from app.auth import hash_token
from app.db import Base, get_session
from app.main import app
from app.models import Farm, User, UserRole, UserSession
from app.security import hash_password

TEST_DATABASE_URL = os.environ.get("TEST_DATABASE_URL")
PASSWORD = "password123"


@pytest.fixture(scope="session")
def engine():
    if not TEST_DATABASE_URL:
        pytest.skip("TEST_DATABASE_URL is not set; skipping database tests")
    eng = create_engine(TEST_DATABASE_URL)
    Base.metadata.drop_all(eng)
    Base.metadata.create_all(eng)
    yield eng
    Base.metadata.drop_all(eng)
    eng.dispose()


@pytest.fixture
def db(engine):
    """A session for setting up test data. Tables are emptied after each test."""
    SessionTest = sessionmaker(bind=engine, expire_on_commit=False)
    session = SessionTest()
    yield session
    session.close()
    with engine.begin() as conn:
        conn.execute(text("TRUNCATE user_sessions, users, farms CASCADE"))


@pytest.fixture
def client(engine, db):
    SessionTest = sessionmaker(bind=engine, expire_on_commit=False)

    def override_get_session():
        session = SessionTest()
        try:
            yield session
            session.commit()
        except Exception:
            session.rollback()
            raise
        finally:
            session.close()

    app.dependency_overrides[get_session] = override_get_session
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()


@pytest.fixture
def make_farm(db):
    def _make(name: str = "Test Farm") -> Farm:
        farm = Farm(name=name)
        db.add(farm)
        db.commit()
        return farm

    return _make


@pytest.fixture
def make_user(db):
    def _make(role: UserRole, farm: Farm | None = None, **extra) -> User:
        suffix = uuid.uuid4().hex[:8]
        user = User(
            full_name=f"{role.value} {suffix}",
            phone=f"03{suffix}",
            email=f"{role.value}-{suffix}@example.com",
            password_hash=hash_password(PASSWORD),
            role=role,
            farm_id=farm.id if farm else None,
            **extra,
        )
        db.add(user)
        db.commit()
        return user

    return _make


@pytest.fixture
def login(client):
    """Log in through the real API and return auth headers."""

    def _login(user: User) -> dict[str, str]:
        res = client.post("/auth/login", json={"identity": user.email, "password": PASSWORD})
        assert res.status_code == 200, res.text
        return {"Authorization": f"Bearer {res.json()['access_token']}"}

    return _login


@pytest.fixture
def expired_token(db):
    """Create a session that has already expired and return its headers."""

    def _make(user: User) -> dict[str, str]:
        token = f"expired-{uuid.uuid4().hex}"
        db.add(
            UserSession(
                user_id=user.id,
                token_hash=hash_token(token),
                expires_at=datetime.now(timezone.utc) - timedelta(minutes=1),
            )
        )
        db.commit()
        return {"Authorization": f"Bearer {token}"}

    return _make
