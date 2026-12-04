"""AG-15 (S1-15): tests for the farm profile API (GET/PUT /farms/me).

Covers FM-01 (farm profile), AU-03 (only the owner can change it) and
AU-07 (every user only ever sees and changes their own farm).
Needs TEST_DATABASE_URL, like the other API tests (see conftest.py).
"""
from datetime import datetime, timezone

import pytest

from app.models import UserRole


def farm_body(**overrides) -> dict:
    body = {
        "name": "Green Valley Farm",
        "district": "Lahore",
        "tehsil": "Raiwind",
        "village": "Kot Lakhpat",
        "area_unit": "kanal",
        "milk_unit": "kg",
        "weight_unit": "maund",
    }
    body.update(overrides)
    return body


# ---------- Reading the farm profile (GET /farms/me) ----------

def test_get_farm_requires_a_login(client):
    assert client.get("/farms/me").status_code == 401
    assert client.get("/farms/me", headers={"Authorization": "Bearer fake"}).status_code == 401


def test_expired_session_cannot_read_farm(client, make_farm, make_user, expired_token):
    owner = make_user(UserRole.owner, make_farm())
    assert client.get("/farms/me", headers=expired_token(owner)).status_code == 401


@pytest.mark.parametrize("role", [UserRole.owner, UserRole.supervisor, UserRole.worker])
def test_every_farm_role_can_read_own_farm(client, make_farm, make_user, login, role):
    farm = make_farm("Green Valley")
    user = make_user(role, farm)
    res = client.get("/farms/me", headers=login(user))
    assert res.status_code == 200, res.text
    body = res.json()
    assert body["id"] == str(farm.id)
    assert body["name"] == "Green Valley"
    # database defaults
    assert body["area_unit"] == "acre"
    assert body["milk_unit"] == "litre"
    assert body["weight_unit"] == "kg"


def test_admin_has_no_farm(client, make_user, login):
    admin = make_user(UserRole.admin)
    assert client.get("/farms/me", headers=login(admin)).status_code == 404


def test_deleted_farm_is_not_found(client, db, make_farm, make_user, login):
    farm = make_farm()
    owner = make_user(UserRole.owner, farm)
    farm.deleted_at = datetime.now(timezone.utc)
    db.commit()
    assert client.get("/farms/me", headers=login(owner)).status_code == 404


# ---------- Updating the farm profile (PUT /farms/me) ----------

def test_update_farm_requires_a_login(client):
    assert client.put("/farms/me", json=farm_body()).status_code == 401


def test_expired_session_cannot_update_farm(client, make_farm, make_user, expired_token):
    owner = make_user(UserRole.owner, make_farm())
    res = client.put("/farms/me", json=farm_body(), headers=expired_token(owner))
    assert res.status_code == 401


def test_owner_can_update_farm_profile(client, make_farm, make_user, login):
    farm = make_farm()
    owner = make_user(UserRole.owner, farm)
    headers = login(owner)

    res = client.put("/farms/me", json=farm_body(), headers=headers)
    assert res.status_code == 200, res.text
    body = res.json()
    assert body["id"] == str(farm.id)
    assert body["name"] == "Green Valley Farm"
    assert body["district"] == "Lahore"
    assert body["tehsil"] == "Raiwind"
    assert body["village"] == "Kot Lakhpat"
    assert body["area_unit"] == "kanal"
    assert body["milk_unit"] == "kg"
    assert body["weight_unit"] == "maund"

    # the change is saved, not just echoed back
    assert client.get("/farms/me", headers=headers).json() == body


def test_update_trims_name_and_clears_blank_places(client, make_farm, make_user, login):
    owner = make_user(UserRole.owner, make_farm())
    res = client.put(
        "/farms/me",
        json=farm_body(name="  Spaced Farm  ", district="   ", tehsil=None, village=""),
        headers=login(owner),
    )
    assert res.status_code == 200, res.text
    body = res.json()
    assert body["name"] == "Spaced Farm"
    assert body["district"] is None
    assert body["tehsil"] is None
    assert body["village"] is None


@pytest.mark.parametrize("role", [UserRole.supervisor, UserRole.worker])
def test_supervisor_and_worker_cannot_update_farm(client, make_farm, make_user, login, role):
    farm = make_farm("Original Name")
    user = make_user(role, farm)
    res = client.put("/farms/me", json=farm_body(), headers=login(user))
    assert res.status_code == 403
    # nothing was changed
    assert client.get("/farms/me", headers=login(user)).json()["name"] == "Original Name"


def test_admin_cannot_update_farm_profile(client, make_user, login):
    admin = make_user(UserRole.admin)
    res = client.put("/farms/me", json=farm_body(), headers=login(admin))
    assert res.status_code == 403


@pytest.mark.parametrize(
    "changes",
    [
        {"name": ""},
        {"name": "   "},
        {"name": "x" * 121},
        {"district": "x" * 81},
        {"area_unit": "bigha"},
        {"milk_unit": "gallon"},
        {"weight_unit": "ton"},
    ],
)
def test_invalid_farm_data_is_rejected(client, make_farm, make_user, login, changes):
    owner = make_user(UserRole.owner, make_farm("Original Name"))
    headers = login(owner)
    res = client.put("/farms/me", json=farm_body(**changes), headers=headers)
    assert res.status_code == 422
    assert client.get("/farms/me", headers=headers).json()["name"] == "Original Name"


# ---------- Farm (tenant) separation (AU-07) ----------

def test_owner_only_changes_own_farm(client, make_farm, make_user, login):
    farm_a, farm_b = make_farm("Farm A"), make_farm("Farm B")
    owner_a = make_user(UserRole.owner, farm_a)
    owner_b = make_user(UserRole.owner, farm_b)

    # The body even tries to point at farm B. The API must ignore that.
    res = client.put(
        "/farms/me",
        json=farm_body(name="Renamed A", id=str(farm_b.id), farm_id=str(farm_b.id)),
        headers=login(owner_a),
    )
    assert res.status_code == 200, res.text
    assert res.json()["id"] == str(farm_a.id)
    assert res.json()["name"] == "Renamed A"

    # Farm B was not touched.
    farm_b_view = client.get("/farms/me", headers=login(owner_b)).json()
    assert farm_b_view["id"] == str(farm_b.id)
    assert farm_b_view["name"] == "Farm B"


def test_users_of_two_farms_each_see_their_own_farm(client, make_farm, make_user, login):
    farm_a, farm_b = make_farm("Farm A"), make_farm("Farm B")
    worker_a = make_user(UserRole.worker, farm_a)
    worker_b = make_user(UserRole.worker, farm_b)
    assert client.get("/farms/me", headers=login(worker_a)).json()["name"] == "Farm A"
    assert client.get("/farms/me", headers=login(worker_b)).json()["name"] == "Farm B"