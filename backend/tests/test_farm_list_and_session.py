"""Tests for GET /farms (farm list for the web admin) and the SESSION_MINUTES setting.

GET /farms covers AU-03 (only admin and owner) and AU-07 (an owner only sees
their own farm). Needs TEST_DATABASE_URL, like the other API tests.
"""
from datetime import datetime

import pytest

from app.api.auth import DEFAULT_SESSION_MINUTES, session_minutes
from app.models import UserRole

PASSWORD = "password123"  # same as conftest.PASSWORD


# ---------- GET /farms ----------

def test_list_farms_requires_a_login(client):
    assert client.get("/farms").status_code == 401


def test_admin_sees_all_farms(client, make_farm, make_user, login):
    make_farm("Farm A")
    make_farm("Farm B")
    admin = make_user(UserRole.admin)
    res = client.get("/farms", headers=login(admin))
    assert res.status_code == 200
    assert sorted(f["name"] for f in res.json()) == ["Farm A", "Farm B"]


def test_owner_sees_only_own_farm(client, make_farm, make_user, login):
    farm_a = make_farm("Farm A")
    make_farm("Farm B")
    owner = make_user(UserRole.owner, farm_a)
    res = client.get("/farms", headers=login(owner))
    assert res.status_code == 200
    assert [f["id"] for f in res.json()] == [str(farm_a.id)]


@pytest.mark.parametrize("role", [UserRole.supervisor, UserRole.worker])
def test_supervisor_and_worker_cannot_list_farms(client, make_farm, make_user, login, role):
    user = make_user(role, make_farm())
    assert client.get("/farms", headers=login(user)).status_code == 403


# ---------- SESSION_MINUTES ----------

@pytest.mark.parametrize(
    "value, expected",
    [(None, DEFAULT_SESSION_MINUTES), ("1", 1), ("120", 120), ("0", DEFAULT_SESSION_MINUTES), ("abc", DEFAULT_SESSION_MINUTES)],
)
def test_session_minutes_setting(monkeypatch, value, expected):
    if value is None:
        monkeypatch.delenv("SESSION_MINUTES", raising=False)
    else:
        monkeypatch.setenv("SESSION_MINUTES", value)
    assert session_minutes() == expected


def test_login_uses_session_minutes(client, make_farm, make_user, monkeypatch):
    monkeypatch.setenv("SESSION_MINUTES", "1")
    owner = make_user(UserRole.owner, make_farm())
    res = client.post("/auth/login", json={"identity": owner.email, "password": PASSWORD})
    assert res.status_code == 200
    expires_at = datetime.fromisoformat(res.json()["expires_at"])
    issued = datetime.now(expires_at.tzinfo)
    assert 0 < (expires_at - issued).total_seconds() <= 60
