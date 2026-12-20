"""AG-21 (S2-6): tests for the crop activities API.

Covers CR-01 (land preparation and planting), CR-02 (irrigation),
CR-06 (harvest quantity and yield per area), AU-03 (only owner or supervisor
can record) and AU-07 (farm separation). Needs TEST_DATABASE_URL.
"""
import uuid

import pytest

from app.models import UserRole


@pytest.fixture
def season(client, make_farm, make_user, login):
    """Owner, headers, farm and a Rabi wheat season on a 12-acre field."""
    farm = make_farm("Farm A")
    owner = make_user(UserRole.owner, farm)
    headers = login(owner)
    field = client.post("/fields", json={"name": "Field 1", "area": 12}, headers=headers).json()
    s = client.post(
        f"/fields/{field['id']}/seasons",
        json={"season_type": "rabi", "crop": "Wheat", "start_date": "2026-11-01", "end_date": "2027-04-30"},
        headers=headers,
    )
    assert s.status_code == 201, s.text
    return {"farm": farm, "headers": headers, "id": s.json()["id"], "field_id": field["id"]}


def add(client, season, **body):
    res = client.post(f"/seasons/{season['id']}/activities", json=body, headers=season["headers"])
    assert res.status_code == 201, res.text
    return res.json()


def set_units(db, farm, area=None, weight=None):
    if area:
        farm.area_unit = area
    if weight:
        farm.weight_unit = weight
    db.commit()


SOWING = {
    "activity_type": "sowing",
    "activity_date": "2026-11-08",
    "seed_variety": "Akbar-2019",
    "seed_rate": 50,
    "cost_pkr": 15000,
}
IRRIGATION = {
    "activity_type": "irrigation",
    "activity_date": "2026-11-29",
    "water_source": "canal",
    "duration_hours": 3,
}
HARVEST = {
    "activity_type": "harvest",
    "activity_date": "2027-04-28",
    "quantity": 480,
    "moisture_percent": 12,
    "disposition": "stored",
}


# ---------- Recording each type ----------

def test_record_land_preparation(client, season):
    body = add(client, season, activity_type="land_preparation", activity_date="2026-11-02",
               note="  Tractor, 2 ploughings  ", cost_pkr=8000)
    assert body["activity_type"] == "land_preparation"
    assert body["note"] == "Tractor, 2 ploughings"
    assert body["cost_pkr"] == 8000


def test_record_sowing_in_acres(client, season):
    body = add(client, season, **SOWING)
    assert body["seed_variety"] == "Akbar-2019"
    assert body["seed_rate"] == 50
    assert body["seed_rate_unit"] == "kg/acre"
    assert body["cost_pkr"] == 15000


def test_record_irrigation(client, season):
    body = add(client, season, **IRRIGATION)
    assert body["water_source"] == "canal"
    assert body["duration_hours"] == 3


def test_irrigation_needs_source_or_duration(client, season):
    only_source = add(client, season, activity_type="irrigation", activity_date="2026-12-01", water_source="tubewell")
    assert only_source["duration_hours"] is None
    only_hours = add(client, season, activity_type="irrigation", activity_date="2026-12-15", duration_hours=2.5)
    assert only_hours["water_source"] is None
    res = client.post(
        f"/seasons/{season['id']}/activities",
        json={"activity_type": "irrigation", "activity_date": "2026-12-20"},
        headers=season["headers"],
    )
    assert res.status_code == 422


def test_record_harvest_with_yield_per_acre(client, season):
    body = add(client, season, **HARVEST)  # farm weight unit is kg by default
    assert body["quantity"] == 480
    assert body["quantity_unit"] == "kg"
    assert body["moisture_percent"] == 12
    assert body["disposition"] == "stored"
    assert body["yield_per_area"] == 40  # 480 kg / 12 acres
    assert body["yield_unit"] == "kg/acre"


@pytest.mark.parametrize(
    "missing",
    ["quantity", "disposition"],
)
def test_harvest_needs_quantity_and_disposition(client, season, missing):
    body = {k: v for k, v in HARVEST.items() if k != missing}
    res = client.post(f"/seasons/{season['id']}/activities", json=body, headers=season["headers"])
    assert res.status_code == 422


@pytest.mark.parametrize(
    "body",
    [
        {**IRRIGATION, "quantity": 5},                      # harvest field on irrigation
        {**SOWING, "water_source": "canal"},                # irrigation field on sowing
        {**HARVEST, "seed_rate": 40},                       # sowing field on harvest
        {"activity_type": "land_preparation", "activity_date": "2026-11-02", "duration_hours": 2},
    ],
)
def test_fields_of_another_type_are_rejected(client, season, body):
    res = client.post(f"/seasons/{season['id']}/activities", json=body, headers=season["headers"])
    assert res.status_code == 422


@pytest.mark.parametrize(
    "body",
    [
        {**SOWING, "activity_type": "fertiliser"},
        {**SOWING, "activity_date": "not-a-date"},
        {**SOWING, "cost_pkr": -1},
        {**SOWING, "seed_rate": 0},
        {**SOWING, "seed_variety": "x" * 61},
        {**IRRIGATION, "water_source": "river"},
        {**IRRIGATION, "duration_hours": 0},
        {**HARVEST, "quantity": 0},
        {**HARVEST, "moisture_percent": 101},
        {**HARVEST, "disposition": "eaten"},
        {**SOWING, "note": "x" * 501},
    ],
)
def test_invalid_activity_data_is_rejected(client, season, body):
    res = client.post(f"/seasons/{season['id']}/activities", json=body, headers=season["headers"])
    assert res.status_code == 422
    assert client.get(f"/seasons/{season['id']}/activities", headers=season["headers"]).json() == []


# ---------- Local units ----------

def test_harvest_in_maund_is_saved_and_shown_correctly(client, db, season):
    set_units(db, season["farm"], weight="maund")
    body = add(client, season, **{**HARVEST, "quantity": 12})  # 12 maund = 480 kg
    assert body["quantity"] == 12
    assert body["quantity_unit"] == "maund"
    assert body["yield_per_area"] == 1  # 12 maund / 12 acres
    assert body["yield_unit"] == "maund/acre"

    set_units(db, season["farm"], weight="kg")  # owner switches back to kg later
    again = client.get(f"/activities/{body['id']}", headers=season["headers"]).json()
    assert again["quantity"] == 480
    assert again["yield_per_area"] == 40


def test_seed_rate_in_kanal_is_saved_per_acre(client, db, season):
    set_units(db, season["farm"], area="kanal")
    body = add(client, season, **{**SOWING, "seed_rate": 6.25})  # kg per kanal
    assert body["seed_rate"] == 6.25
    assert body["seed_rate_unit"] == "kg/kanal"

    set_units(db, season["farm"], area="acre")
    again = client.get(f"/activities/{body['id']}", headers=season["headers"]).json()
    assert again["seed_rate"] == 50  # 6.25 kg/kanal x 8 = 50 kg/acre
    assert again["seed_rate_unit"] == "kg/acre"


def test_yield_uses_the_farm_area_unit(client, db, season):
    set_units(db, season["farm"], area="kanal", weight="maund")
    body = add(client, season, **{**HARVEST, "quantity": 12})
    assert body["yield_per_area"] == 0.13  # 12 maund / 96 kanal
    assert body["yield_unit"] == "maund/kanal"


# ---------- Timeline and season yield ----------

def test_activities_are_listed_in_date_order(client, season):
    add(client, season, **HARVEST)
    add(client, season, **IRRIGATION)
    add(client, season, activity_type="land_preparation", activity_date="2026-11-02")
    add(client, season, **SOWING)
    res = client.get(f"/seasons/{season['id']}/activities", headers=season["headers"])
    assert [a["activity_type"] for a in res.json()] == ["land_preparation", "sowing", "irrigation", "harvest"]


def test_season_yield_adds_up_all_harvests(client, db, season):
    set_units(db, season["farm"], weight="maund")
    add(client, season, **SOWING)  # cost 15000
    add(client, season, **{**HARVEST, "quantity": 300, "cost_pkr": 5000})
    add(client, season, **{**HARVEST, "activity_date": "2027-04-30", "quantity": 180, "disposition": "sold"})
    res = client.get(f"/seasons/{season['id']}/yield", headers=season["headers"])
    assert res.status_code == 200, res.text
    body = res.json()
    assert body["harvests"] == 2
    assert body["total_quantity"] == 480
    assert body["quantity_unit"] == "maund"
    assert body["area"] == 12
    assert body["area_unit"] == "acre"
    assert body["yield_per_area"] == 40
    assert body["yield_unit"] == "maund/acre"
    assert body["total_cost_pkr"] == 20000


def test_season_yield_without_harvest(client, season):
    add(client, season, **SOWING)
    body = client.get(f"/seasons/{season['id']}/yield", headers=season["headers"]).json()
    assert body["harvests"] == 0
    assert body["total_quantity"] == 0
    assert body["yield_per_area"] is None
    assert body["total_cost_pkr"] == 15000


# ---------- Roles ----------

def test_supervisor_can_record(client, make_user, login, season):
    supervisor = make_user(UserRole.supervisor, season["farm"])
    res = client.post(f"/seasons/{season['id']}/activities", json=SOWING, headers=login(supervisor))
    assert res.status_code == 201


def test_worker_can_view_but_not_record(client, make_user, login, season):
    created = add(client, season, **SOWING)
    worker = make_user(UserRole.worker, season["farm"])
    headers = login(worker)
    assert client.post(f"/seasons/{season['id']}/activities", json=IRRIGATION, headers=headers).status_code == 403
    assert client.put(f"/activities/{created['id']}", json=SOWING, headers=headers).status_code == 403
    assert len(client.get(f"/seasons/{season['id']}/activities", headers=headers).json()) == 1
    assert client.get(f"/seasons/{season['id']}/yield", headers=headers).status_code == 200


def test_recording_requires_a_login(client, season):
    assert client.post(f"/seasons/{season['id']}/activities", json=SOWING).status_code == 401


# ---------- Editing ----------

def test_edit_an_activity(client, season):
    created = add(client, season, **IRRIGATION)
    res = client.put(
        f"/activities/{created['id']}",
        json={**IRRIGATION, "water_source": "tubewell", "duration_hours": 4, "cost_pkr": 1200},
        headers=season["headers"],
    )
    assert res.status_code == 200, res.text
    assert res.json()["water_source"] == "tubewell"
    assert res.json()["duration_hours"] == 4
    assert client.get(f"/activities/{created['id']}", headers=season["headers"]).json() == res.json()


def test_edit_can_change_the_type_and_clears_old_values(client, season):
    created = add(client, season, **IRRIGATION)
    res = client.put(f"/activities/{created['id']}", json=SOWING, headers=season["headers"])
    assert res.status_code == 200
    body = res.json()
    assert body["activity_type"] == "sowing"
    assert body["water_source"] is None
    assert body["duration_hours"] is None
    assert body["seed_rate"] == 50


def test_unknown_season_and_activity_are_not_found(client, season):
    headers = season["headers"]
    assert client.get(f"/seasons/{uuid.uuid4()}/activities", headers=headers).status_code == 404
    assert client.post(f"/seasons/{uuid.uuid4()}/activities", json=SOWING, headers=headers).status_code == 404
    assert client.get(f"/seasons/{uuid.uuid4()}/yield", headers=headers).status_code == 404
    assert client.get(f"/activities/{uuid.uuid4()}", headers=headers).status_code == 404


# ---------- Farm (tenant) separation (AU-07) ----------

def test_other_farms_cannot_see_or_change_activities(client, make_farm, make_user, login, season):
    created = add(client, season, **SOWING)
    owner_b = make_user(UserRole.owner, make_farm("Farm B"))
    headers_b = login(owner_b)
    assert client.get(f"/seasons/{season['id']}/activities", headers=headers_b).status_code == 404
    assert client.get(f"/seasons/{season['id']}/yield", headers=headers_b).status_code == 404
    assert client.get(f"/activities/{created['id']}", headers=headers_b).status_code == 404
    assert client.post(f"/seasons/{season['id']}/activities", json=IRRIGATION, headers=headers_b).status_code == 404
    assert client.put(f"/activities/{created['id']}", json=IRRIGATION, headers=headers_b).status_code == 404
    # nothing changed
    assert client.get(f"/activities/{created['id']}", headers=season["headers"]).json()["activity_type"] == "sowing"
