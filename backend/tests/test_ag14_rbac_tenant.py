"""AG-14 (S1-14): automated tests for role-based access and tenant separation.

Covers AU-01 (login), AU-03 (server-side role checks), AU-04 (logout/expiry)
and AU-07 (farm data separation), as far as Sprint 1 code supports them.
"""
import uuid

import pytest
from fastapi import Depends, FastAPI
from fastapi.testclient import TestClient

from app.auth import get_current_user
from app.db import get_session
from app.main import app
from app.models import User, UserRole
from app.permissions import require_roles


def new_user_body(role: str, farm_id=None) -> dict:
    suffix = uuid.uuid4().hex[:8]
    return {
        "full_name": f"New {role}",
        "phone": f"03{suffix}",
        "email": f"new-{suffix}@example.com",
        "password": "password123",
        "role": role,
        "farm_id": str(farm_id) if farm_id else None,
    }


# ---------- Login and sessions (AU-01, AU-04) ----------

def test_login_with_email_and_phone(client, make_farm, make_user):
    owner = make_user(UserRole.owner, make_farm())
    for identity in (owner.email, owner.phone):
        res = client.post("/auth/login", json={"identity": identity, "password": "password123"})
        assert res.status_code == 200
        body = res.json()
        assert body["token_type"] == "bearer"
        assert body["user"]["role"] == "owner"
        assert body["user"]["farm_id"] == str(owner.farm_id)
        assert "password_hash" not in body["user"]


def test_login_wrong_password_is_rejected(client, make_farm, make_user):
    owner = make_user(UserRole.owner, make_farm())
    res = client.post("/auth/login", json={"identity": owner.email, "password": "wrongpass1"})
    assert res.status_code == 401


def test_login_unknown_user_is_rejected(client):
    res = client.post("/auth/login", json={"identity": "nobody@example.com", "password": "password123"})
    assert res.status_code == 401


def test_inactive_user_cannot_log_in(client, make_farm, make_user):
    worker = make_user(UserRole.worker, make_farm(), is_active=False)
    res = client.post("/auth/login", json={"identity": worker.email, "password": "password123"})
    assert res.status_code == 401


def test_me_requires_a_token(client):
    assert client.get("/auth/me").status_code == 401
    assert client.get("/auth/me", headers={"Authorization": "Bearer fake"}).status_code == 401


def test_me_returns_own_role_and_farm(client, make_farm, make_user, login):
    farm = make_farm()
    worker = make_user(UserRole.worker, farm)
    res = client.get("/auth/me", headers=login(worker))
    assert res.status_code == 200
    assert res.json()["id"] == str(worker.id)
    assert res.json()["role"] == "worker"
    assert res.json()["farm_id"] == str(farm.id)


def test_expired_session_is_rejected(client, make_farm, make_user, expired_token):
    owner = make_user(UserRole.owner, make_farm())
    assert client.get("/auth/me", headers=expired_token(owner)).status_code == 401


def test_logout_revokes_the_token(client, make_farm, make_user, login):
    owner = make_user(UserRole.owner, make_farm())
    headers = login(owner)
    assert client.post("/auth/logout", headers=headers).status_code == 204
    assert client.get("/auth/me", headers=headers).status_code == 401
    # Logging out twice with the same token is also rejected.
    assert client.post("/auth/logout", headers=headers).status_code == 401


# ---------- Role-based access on POST /users (AU-02, AU-03) ----------

def test_create_user_requires_login(client, make_farm):
    res = client.post("/users", json=new_user_body("worker", make_farm().id))
    assert res.status_code == 401


@pytest.mark.parametrize("role", [UserRole.supervisor, UserRole.worker])
def test_supervisor_and_worker_cannot_create_users(client, make_farm, make_user, login, role):
    farm = make_farm()
    actor = make_user(role, farm)
    res = client.post("/users", json=new_user_body("worker", farm.id), headers=login(actor))
    assert res.status_code == 403


@pytest.mark.parametrize("target_role", ["supervisor", "worker"])
def test_owner_can_create_staff_in_own_farm(client, make_farm, make_user, login, target_role):
    farm = make_farm()
    owner = make_user(UserRole.owner, farm)
    res = client.post("/users", json=new_user_body(target_role, farm.id), headers=login(owner))
    assert res.status_code == 201, res.text
    assert res.json()["role"] == target_role
    assert res.json()["farm_id"] == str(farm.id)


def test_owner_cannot_create_admin(client, make_farm, make_user, login):
    owner = make_user(UserRole.owner, make_farm())
    res = client.post("/users", json=new_user_body("admin"), headers=login(owner))
    assert res.status_code == 403


def test_admin_can_create_owner_for_any_farm(client, make_farm, make_user, login):
    admin = make_user(UserRole.admin)
    farm = make_farm("Another Farm")
    res = client.post("/users", json=new_user_body("owner", farm.id), headers=login(admin))
    assert res.status_code == 201, res.text
    assert res.json()["farm_id"] == str(farm.id)


def test_require_roles_guard_returns_403_for_wrong_role(client, make_farm, make_user, login):
    """require_roles() is not used by any real endpoint yet (AG-10),
    so we test it on a small test-only route that uses the same login."""
    test_app = FastAPI()

    @test_app.get("/owner-only")
    def owner_only(user: User = Depends(require_roles(UserRole.owner, UserRole.admin))):
        return {"ok": True}

    test_app.dependency_overrides[get_session] = app.dependency_overrides[get_session]
    farm = make_farm()
    with TestClient(test_app) as c:
        assert c.get("/owner-only").status_code == 401
        assert c.get("/owner-only", headers=login(make_user(UserRole.worker, farm))).status_code == 403
        assert c.get("/owner-only", headers=login(make_user(UserRole.owner, farm))).status_code == 200


# ---------- Farm (tenant) separation (AU-07) ----------

def test_owner_cannot_create_user_in_another_farm(client, make_farm, make_user, login):
    my_farm, other_farm = make_farm("Farm A"), make_farm("Farm B")
    owner = make_user(UserRole.owner, my_farm)
    res = client.post("/users", json=new_user_body("worker", other_farm.id), headers=login(owner))
    assert res.status_code == 403


def test_create_user_in_unknown_farm_is_rejected(client, make_user, login):
    admin = make_user(UserRole.admin)
    res = client.post("/users", json=new_user_body("worker", uuid.uuid4()), headers=login(admin))
    assert res.status_code == 422


def test_non_admin_user_must_have_a_farm(client, make_user, login):
    admin = make_user(UserRole.admin)
    res = client.post("/users", json=new_user_body("worker"), headers=login(admin))
    assert res.status_code == 422


def test_admin_user_cannot_belong_to_a_farm(client, make_farm, make_user, login):
    admin = make_user(UserRole.admin)
    res = client.post("/users", json=new_user_body("admin", make_farm().id), headers=login(admin))
    assert res.status_code == 422


def test_duplicate_phone_is_rejected(client, make_farm, make_user, login):
    farm = make_farm()
    owner = make_user(UserRole.owner, farm)
    body = new_user_body("worker", farm.id)
    headers = login(owner)
    assert client.post("/users", json=body, headers=headers).status_code == 201
    body["email"] = "different@example.com"
    assert client.post("/users", json=body, headers=headers).status_code == 409


def test_users_from_two_farms_see_their_own_farm_only(client, make_farm, make_user, login):
    farm_a, farm_b = make_farm("Farm A"), make_farm("Farm B")
    worker_a = make_user(UserRole.worker, farm_a)
    worker_b = make_user(UserRole.worker, farm_b)
    assert client.get("/auth/me", headers=login(worker_a)).json()["farm_id"] == str(farm_a.id)
    assert client.get("/auth/me", headers=login(worker_b)).json()["farm_id"] == str(farm_b.id)
