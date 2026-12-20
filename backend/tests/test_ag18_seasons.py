"""AG-18 (S2-3): tests for the seasons API.

Covers FM-04 (a season has a crop, start date and end date and belongs to a
field), AU-03 (only owner or supervisor can create or edit) and AU-07
(farm separation). Needs TEST_DATABASE_URL (see conftest.py).
"""
import uuid
from datetime import date, timedelta

import pytest

from app.models import UserRole
from app.services import seasons as seasons_service


def season_body(**overrides) -> dict:
    body = {
        "season_type": "rabi",
        "crop": "Wheat",
        "variety": "Akbar-2019",
        "start_date": "2026-11-01",
        "end_date": "2027-04-30",
    }
    body.update(overrides)
    return body


@pytest.fixture
def farm_with_field(client, make_farm, make_user, login):
    """An owner, their login headers and one field on their farm."""
    farm = make_farm("Farm A")
    owner = make_user(UserRole.owner, farm)
    headers = login(owner)
    res = client.post("/fields", json={"name": "Field 1", "area": 12}, headers=headers)
    assert res.status_code == 201, res.text
    return farm, owner, headers, res.json()["id"]


def add_season(client, headers, field_id, **overrides):
    res = client.post(f"/fields/{field_id}/seasons", json=season_body(**overrides), headers=headers)
    assert res.status_code == 201, res.text
    return res.json()


# ---------- Creating seasons ----------

def test_owner_can_create_a_season(client, farm_with_field):
    _, _, headers, field_id = farm_with_field
    body = add_season(client, headers, field_id, crop="  Wheat  ", variety="  ")
    assert body["field_id"] == field_id
    assert body["season_type"] == "rabi"
    assert body["crop"] == "Wheat"
    assert body["variety"] is None
    assert body["start_date"] == "2026-11-01"
    assert body["end_date"] == "2027-04-30"


def test_supervisor_can_create_a_season(client, make_user, login, farm_with_field):
    farm, _, _, field_id = farm_with_field
    supervisor = make_user(UserRole.supervisor, farm)
    add_season(client, login(supervisor), field_id)


def test_worker_cannot_create_a_season(client, make_user, login, farm_with_field):
    farm, _, _, field_id = farm_with_field
    worker = make_user(UserRole.worker, farm)
    res = client.post(f"/fields/{field_id}/seasons", json=season_body(), headers=login(worker))
    assert res.status_code == 403


def test_creating_a_season_requires_a_login(client, farm_with_field):
    _, _, _, field_id = farm_with_field
    assert client.post(f"/fields/{field_id}/seasons", json=season_body()).status_code == 401


@pytest.mark.parametrize(
    "changes",
    [
        {"season_type": "summer"},
        {"crop": ""},
        {"crop": "   "},
        {"crop": "x" * 61},
        {"variety": "x" * 61},
        {"start_date": "not-a-date"},
        {"end_date": "2026-10-01"},  # before the start date
    ],
)
def test_invalid_season_data_is_rejected(client, farm_with_field, changes):
    _, _, headers, field_id = farm_with_field
    res = client.post(f"/fields/{field_id}/seasons", json=season_body(**changes), headers=headers)
    assert res.status_code == 422
    assert client.get(f"/fields/{field_id}/seasons", headers=headers).json() == []


def test_one_day_season_is_allowed(client, farm_with_field):
    _, _, headers, field_id = farm_with_field
    add_season(client, headers, field_id, start_date="2026-11-01", end_date="2026-11-01")


def test_season_for_unknown_field_is_not_found(client, farm_with_field):
    _, _, headers, _ = farm_with_field
    res = client.post(f"/fields/{uuid.uuid4()}/seasons", json=season_body(), headers=headers)
    assert res.status_code == 404


# ---------- No overlapping seasons on one field ----------

@pytest.mark.parametrize(
    "start, end",
    [
        ("2027-04-30", "2027-09-30"),  # starts on the last day of the first season
        ("2026-10-01", "2026-11-01"),  # ends on the first day of the first season
        ("2026-12-01", "2027-01-31"),  # inside the first season
        ("2026-01-01", "2027-12-31"),  # covers the first season
    ],
)
def test_overlapping_seasons_are_rejected(client, farm_with_field, start, end):
    _, _, headers, field_id = farm_with_field
    add_season(client, headers, field_id)  # 2026-11-01 to 2027-04-30
    res = client.post(
        f"/fields/{field_id}/seasons",
        json=season_body(season_type="kharif", crop="Cotton", start_date=start, end_date=end),
        headers=headers,
    )
    assert res.status_code == 409


def test_back_to_back_seasons_are_allowed(client, farm_with_field):
    _, _, headers, field_id = farm_with_field
    add_season(client, headers, field_id)  # ends 2027-04-30
    add_season(
        client, headers, field_id,
        season_type="kharif", crop="Cotton", start_date="2027-05-01", end_date="2027-10-31",
    )


def test_two_fields_can_have_seasons_at_the_same_time(client, farm_with_field):
    _, _, headers, field_id = farm_with_field
    other = client.post("/fields", json={"name": "Field 2", "area": 8}, headers=headers).json()
    add_season(client, headers, field_id)
    add_season(client, headers, other["id"])


# ---------- Viewing seasons ----------

@pytest.mark.parametrize("role", [UserRole.owner, UserRole.supervisor, UserRole.worker])
def test_every_farm_role_can_see_seasons(client, make_user, login, farm_with_field, role):
    farm, _, headers, field_id = farm_with_field
    add_season(client, headers, field_id, start_date="2025-11-01", end_date="2026-04-30")
    add_season(client, headers, field_id)
    user = make_user(role, farm)
    res = client.get(f"/fields/{field_id}/seasons", headers=login(user))
    assert res.status_code == 200, res.text
    # newest first
    assert [s["start_date"] for s in res.json()] == ["2026-11-01", "2025-11-01"]


def test_get_one_season(client, farm_with_field):
    _, _, headers, field_id = farm_with_field
    created = add_season(client, headers, field_id)
    res = client.get(f"/seasons/{created['id']}", headers=headers)
    assert res.status_code == 200
    assert res.json() == created


def test_unknown_season_is_not_found(client, farm_with_field):
    _, _, headers, _ = farm_with_field
    assert client.get(f"/seasons/{uuid.uuid4()}", headers=headers).status_code == 404


def test_is_active_follows_today(client, farm_with_field, monkeypatch):
    _, _, headers, field_id = farm_with_field
    add_season(client, headers, field_id)  # 2026-11-01 to 2027-04-30

    monkeypatch.setattr(seasons_service, "today", lambda: date(2027, 1, 15))
    assert client.get(f"/fields/{field_id}/seasons", headers=headers).json()[0]["is_active"] is True

    monkeypatch.setattr(seasons_service, "today", lambda: date(2027, 5, 1))
    assert client.get(f"/fields/{field_id}/seasons", headers=headers).json()[0]["is_active"] is False


def test_today_uses_pakistan_time():
    # Just after midnight in Pakistan is still the previous day in UTC.
    assert seasons_service.FARM_TZ.key == "Asia/Karachi"
    assert abs(seasons_service.today() - date.today()) <= timedelta(days=1)


# ---------- Editing seasons ----------

def test_supervisor_can_edit_a_season(client, make_user, login, farm_with_field):
    farm, _, headers, field_id = farm_with_field
    created = add_season(client, headers, field_id)
    supervisor = make_user(UserRole.supervisor, farm)
    sup_headers = login(supervisor)
    res = client.put(
        f"/seasons/{created['id']}",
        json=season_body(variety="Galaxy-2013", end_date="2027-05-10"),
        headers=sup_headers,
    )
    assert res.status_code == 200, res.text
    assert res.json()["variety"] == "Galaxy-2013"
    assert res.json()["end_date"] == "2027-05-10"
    assert client.get(f"/seasons/{created['id']}", headers=sup_headers).json() == res.json()


def test_worker_cannot_edit_a_season(client, make_user, login, farm_with_field):
    farm, _, headers, field_id = farm_with_field
    created = add_season(client, headers, field_id)
    worker = make_user(UserRole.worker, farm)
    res = client.put(f"/seasons/{created['id']}", json=season_body(crop="Maize"), headers=login(worker))
    assert res.status_code == 403


def test_edit_cannot_overlap_another_season(client, farm_with_field):
    _, _, headers, field_id = farm_with_field
    add_season(client, headers, field_id)  # 2026-11-01 to 2027-04-30
    later = add_season(
        client, headers, field_id,
        season_type="kharif", crop="Cotton", start_date="2027-05-01", end_date="2027-10-31",
    )
    res = client.put(
        f"/seasons/{later['id']}",
        json=season_body(season_type="kharif", crop="Cotton", start_date="2027-04-01", end_date="2027-10-31"),
        headers=headers,
    )
    assert res.status_code == 409


def test_edit_can_change_its_own_dates(client, farm_with_field):
    _, _, headers, field_id = farm_with_field
    created = add_season(client, headers, field_id)
    res = client.put(
        f"/seasons/{created['id']}",
        json=season_body(start_date="2026-11-10", end_date="2027-05-15"),
        headers=headers,
    )
    assert res.status_code == 200


def test_edit_with_end_before_start_is_rejected(client, farm_with_field):
    _, _, headers, field_id = farm_with_field
    created = add_season(client, headers, field_id)
    res = client.put(
        f"/seasons/{created['id']}",
        json=season_body(start_date="2027-01-01", end_date="2026-12-01"),
        headers=headers,
    )
    assert res.status_code == 422


# ---------- Farm (tenant) separation (AU-07) ----------

def test_users_never_see_another_farms_seasons(client, make_farm, make_user, login, farm_with_field):
    _, _, headers_a, field_a = farm_with_field
    season_a = add_season(client, headers_a, field_a)
    owner_b = make_user(UserRole.owner, make_farm("Farm B"))
    headers_b = login(owner_b)
    assert client.get(f"/fields/{field_a}/seasons", headers=headers_b).status_code == 404
    assert client.get(f"/seasons/{season_a['id']}", headers=headers_b).status_code == 404


def test_users_cannot_add_or_edit_another_farms_seasons(client, make_farm, make_user, login, farm_with_field):
    _, _, headers_a, field_a = farm_with_field
    season_a = add_season(client, headers_a, field_a)
    owner_b = make_user(UserRole.owner, make_farm("Farm B"))
    headers_b = login(owner_b)
    assert client.post(f"/fields/{field_a}/seasons", json=season_body(), headers=headers_b).status_code == 404
    res = client.put(f"/seasons/{season_a['id']}", json=season_body(crop="Maize"), headers=headers_b)
    assert res.status_code == 404
    assert client.get(f"/seasons/{season_a['id']}", headers=headers_a).json()["crop"] == "Wheat"
