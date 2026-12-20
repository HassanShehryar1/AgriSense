"""AG-16 (S2-1): tests for the fields API.

Covers FM-02 (add, edit and view fields; area in the farm's local unit),
AU-03 (only owner or supervisor can add or edit) and AU-07 (farm separation).
Needs TEST_DATABASE_URL, like the other API tests (see conftest.py).
"""
import uuid

import pytest

from app.models import UserRole


def set_farm_unit(db, farm, unit: str) -> None:
    farm.area_unit = unit
    db.commit()


def add_field(client, headers, name="Field 1", area=12):
    res = client.post("/fields", json={"name": name, "area": area}, headers=headers)
    assert res.status_code == 201, res.text
    return res.json()


# ---------- Adding fields ----------

@pytest.mark.parametrize("role", [UserRole.owner, UserRole.supervisor])
def test_owner_and_supervisor_can_add_a_field(client, make_farm, make_user, login, role):
    user = make_user(role, make_farm())
    body = add_field(client, login(user), name="  Field 1  ", area=12)
    assert body["name"] == "Field 1"
    assert body["area"] == 12
    assert body["area_unit"] == "acre"
    assert body["area_acres"] == 12


def test_worker_cannot_add_a_field(client, make_farm, make_user, login):
    worker = make_user(UserRole.worker, make_farm())
    res = client.post("/fields", json={"name": "Field 1", "area": 5}, headers=login(worker))
    assert res.status_code == 403


def test_admin_cannot_add_a_field(client, make_user, login):
    admin = make_user(UserRole.admin)
    res = client.post("/fields", json={"name": "Field 1", "area": 5}, headers=login(admin))
    assert res.status_code == 403


def test_adding_a_field_requires_a_login(client):
    assert client.post("/fields", json={"name": "Field 1", "area": 5}).status_code == 401


@pytest.mark.parametrize(
    "body",
    [
        {"name": "", "area": 5},
        {"name": "   ", "area": 5},
        {"name": "x" * 81, "area": 5},
        {"name": "Field 1", "area": 0},
        {"name": "Field 1", "area": -3},
        {"name": "Field 1", "area": 100001},
        {"name": "Field 1"},
    ],
)
def test_invalid_field_data_is_rejected(client, make_farm, make_user, login, body):
    owner = make_user(UserRole.owner, make_farm())
    headers = login(owner)
    assert client.post("/fields", json=body, headers=headers).status_code == 422
    assert client.get("/fields", headers=headers).json() == []


def test_field_name_must_be_unique_on_a_farm(client, make_farm, make_user, login):
    owner = make_user(UserRole.owner, make_farm())
    headers = login(owner)
    add_field(client, headers, name="Field 1")
    res = client.post("/fields", json={"name": "field 1", "area": 3}, headers=headers)
    assert res.status_code == 409


def test_two_farms_can_use_the_same_field_name(client, make_farm, make_user, login):
    owner_a = make_user(UserRole.owner, make_farm("Farm A"))
    owner_b = make_user(UserRole.owner, make_farm("Farm B"))
    add_field(client, login(owner_a), name="Field 1")
    add_field(client, login(owner_b), name="Field 1")


# ---------- Local units: saved in acres, shown in the farm's unit ----------

def test_area_is_entered_and_shown_in_kanal(client, db, make_farm, make_user, login):
    farm = make_farm()
    set_farm_unit(db, farm, "kanal")
    owner = make_user(UserRole.owner, farm)
    body = add_field(client, login(owner), area=40)
    assert body["area"] == 40
    assert body["area_unit"] == "kanal"
    assert body["area_acres"] == 5  # 40 kanal = 5 acres


def test_changing_the_farm_unit_keeps_old_fields_correct(client, db, make_farm, make_user, login):
    farm = make_farm()
    owner = make_user(UserRole.owner, farm)
    headers = login(owner)
    add_field(client, headers, name="Field 1", area=12)  # 12 acres

    set_farm_unit(db, farm, "kanal")
    field = client.get("/fields", headers=headers).json()[0]
    assert field["area"] == 96  # 12 acres = 96 kanal
    assert field["area_unit"] == "kanal"
    assert field["area_acres"] == 12

    set_farm_unit(db, farm, "hectare")
    field = client.get("/fields", headers=headers).json()[0]
    assert field["area"] == 4.86
    assert field["area_acres"] == 12


# ---------- Viewing fields ----------

@pytest.mark.parametrize("role", [UserRole.owner, UserRole.supervisor, UserRole.worker])
def test_every_farm_role_can_see_fields(client, make_farm, make_user, login, role):
    farm = make_farm()
    owner = make_user(UserRole.owner, farm)
    add_field(client, login(owner), name="Field 2", area=8)
    add_field(client, login(owner), name="Field 1", area=12)

    user = make_user(role, farm)
    res = client.get("/fields", headers=login(user))
    assert res.status_code == 200, res.text
    assert [f["name"] for f in res.json()] == ["Field 1", "Field 2"]


def test_get_one_field(client, make_farm, make_user, login):
    owner = make_user(UserRole.owner, make_farm())
    headers = login(owner)
    created = add_field(client, headers)
    res = client.get(f"/fields/{created['id']}", headers=headers)
    assert res.status_code == 200
    assert res.json() == created


def test_unknown_field_is_not_found(client, make_farm, make_user, login):
    owner = make_user(UserRole.owner, make_farm())
    assert client.get(f"/fields/{uuid.uuid4()}", headers=login(owner)).status_code == 404


# ---------- Editing fields ----------

def test_supervisor_can_edit_a_field(client, make_farm, make_user, login):
    farm = make_farm()
    owner = make_user(UserRole.owner, farm)
    created = add_field(client, login(owner), name="Field 4", area=5)

    supervisor = make_user(UserRole.supervisor, farm)
    headers = login(supervisor)
    res = client.put(
        f"/fields/{created['id']}", json={"name": "Field 4 (north)", "area": 6}, headers=headers
    )
    assert res.status_code == 200, res.text
    assert res.json()["name"] == "Field 4 (north)"
    assert res.json()["area"] == 6
    # the change is saved
    assert client.get(f"/fields/{created['id']}", headers=headers).json() == res.json()


def test_worker_cannot_edit_a_field(client, make_farm, make_user, login):
    farm = make_farm()
    owner = make_user(UserRole.owner, farm)
    created = add_field(client, login(owner), name="Field 4", area=5)
    worker = make_user(UserRole.worker, farm)
    res = client.put(f"/fields/{created['id']}", json={"name": "X", "area": 1}, headers=login(worker))
    assert res.status_code == 403


def test_edit_can_keep_the_same_name(client, make_farm, make_user, login):
    owner = make_user(UserRole.owner, make_farm())
    headers = login(owner)
    created = add_field(client, headers, name="Field 1", area=12)
    res = client.put(f"/fields/{created['id']}", json={"name": "Field 1", "area": 13}, headers=headers)
    assert res.status_code == 200


def test_edit_cannot_take_another_fields_name(client, make_farm, make_user, login):
    owner = make_user(UserRole.owner, make_farm())
    headers = login(owner)
    add_field(client, headers, name="Field 1")
    second = add_field(client, headers, name="Field 2")
    res = client.put(f"/fields/{second['id']}", json={"name": "FIELD 1", "area": 3}, headers=headers)
    assert res.status_code == 409


# ---------- Farm (tenant) separation (AU-07) ----------

def test_users_never_see_another_farms_fields(client, make_farm, make_user, login):
    owner_a = make_user(UserRole.owner, make_farm("Farm A"))
    owner_b = make_user(UserRole.owner, make_farm("Farm B"))
    field_a = add_field(client, login(owner_a), name="A field")

    headers_b = login(owner_b)
    assert client.get("/fields", headers=headers_b).json() == []
    assert client.get(f"/fields/{field_a['id']}", headers=headers_b).status_code == 404


def test_users_cannot_edit_another_farms_field(client, make_farm, make_user, login):
    owner_a = make_user(UserRole.owner, make_farm("Farm A"))
    owner_b = make_user(UserRole.owner, make_farm("Farm B"))
    headers_a = login(owner_a)
    field_a = add_field(client, headers_a, name="A field", area=10)

    res = client.put(
        f"/fields/{field_a['id']}", json={"name": "Taken", "area": 1}, headers=login(owner_b)
    )
    assert res.status_code == 404
    assert client.get(f"/fields/{field_a['id']}", headers=headers_a).json()["name"] == "A field"


def test_new_field_ignores_a_farm_id_in_the_body(client, make_farm, make_user, login):
    farm_a, farm_b = make_farm("Farm A"), make_farm("Farm B")
    owner_a = make_user(UserRole.owner, farm_a)
    owner_b = make_user(UserRole.owner, farm_b)
    add_field_body = {"name": "Sneaky", "area": 2, "farm_id": str(farm_b.id)}
    assert client.post("/fields", json=add_field_body, headers=login(owner_a)).status_code == 201
    assert client.get("/fields", headers=login(owner_b)).json() == []
