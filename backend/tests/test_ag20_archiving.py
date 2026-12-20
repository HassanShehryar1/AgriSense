"""AG-20 (S2-5): archiving of fields and seasons (FM-05).

FM-05: a supervisor can archive a field or season instead of deleting it so
that the history is preserved. Archived items are hidden from normal lists;
their old records remain. Needs TEST_DATABASE_URL.
"""
from datetime import date

import pytest

from app.models import UserRole
from app.services import seasons as seasons_service

RABI = {"season_type": "rabi", "crop": "Wheat", "start_date": "2026-11-01", "end_date": "2027-04-30"}
SOWING = {"activity_type": "sowing", "activity_date": "2026-11-08", "seed_rate": 50, "cost_pkr": 15000}


@pytest.fixture
def farm(client, make_farm, make_user, login, monkeypatch):
    """Owner with Field 1 (with a current Rabi season and one activity) and Field 2."""
    monkeypatch.setattr(seasons_service, "today", lambda: date(2027, 1, 15))
    f = make_farm("Farm A")
    owner = make_user(UserRole.owner, f)
    h = login(owner)
    field1 = client.post("/fields", json={"name": "Field 1", "area": 12}, headers=h).json()
    field2 = client.post("/fields", json={"name": "Field 2", "area": 8}, headers=h).json()
    season = client.post(f"/fields/{field1['id']}/seasons", json=RABI, headers=h).json()
    activity = client.post(f"/seasons/{season['id']}/activities", json=SOWING, headers=h).json()
    return {"farm": f, "h": h, "field1": field1, "field2": field2, "season": season, "activity": activity}


def names(client, h, **params):
    res = client.get("/fields", params=params, headers=h)
    assert res.status_code == 200, res.text
    return [f["name"] for f in res.json()]


# ---------- Archiving fields ----------

def test_archived_field_is_hidden_from_the_list(client, farm):
    h = farm["h"]
    res = client.post(f"/fields/{farm['field2']['id']}/archive", headers=h)
    assert res.status_code == 200, res.text
    assert res.json()["archived"] is True
    assert res.json()["archived_at"] is not None
    assert names(client, h) == ["Field 1"]
    assert names(client, h, include_archived="true") == ["Field 1", "Field 2"]


def test_archived_field_keeps_its_history(client, farm):
    h, field1 = farm["h"], farm["field1"]
    client.post(f"/fields/{field1['id']}/archive", headers=h)
    # still readable, with its seasons, activities and yield
    assert client.get(f"/fields/{field1['id']}", headers=h).json()["archived"] is True
    assert len(client.get(f"/fields/{field1['id']}/seasons", headers=h).json()) == 1
    assert len(client.get(f"/seasons/{farm['season']['id']}/activities", headers=h).json()) == 1
    assert client.get(f"/seasons/{farm['season']['id']}/yield", headers=h).json()["total_cost_pkr"] == 15000


def test_archived_field_cannot_be_changed(client, farm):
    h, fid = farm["h"], farm["field2"]["id"]
    client.post(f"/fields/{fid}/archive", headers=h)
    assert client.put(f"/fields/{fid}", json={"name": "Renamed", "area": 9}, headers=h).status_code == 409
    assert client.post(f"/fields/{fid}/seasons", json=RABI, headers=h).status_code == 409
    assert client.get(f"/fields/{fid}", headers=h).json()["name"] == "Field 2"


def test_archived_field_name_stays_taken(client, farm):
    h = farm["h"]
    client.post(f"/fields/{farm['field2']['id']}/archive", headers=h)
    # so restoring it later can never clash
    assert client.post("/fields", json={"name": "Field 2", "area": 3}, headers=h).status_code == 409


def test_restore_a_field(client, farm):
    h, fid = farm["h"], farm["field2"]["id"]
    client.post(f"/fields/{fid}/archive", headers=h)
    res = client.post(f"/fields/{fid}/restore", headers=h)
    assert res.status_code == 200
    assert res.json()["archived"] is False
    assert names(client, h) == ["Field 1", "Field 2"]
    assert client.put(f"/fields/{fid}", json={"name": "Field 2", "area": 9}, headers=h).status_code == 200


def test_archiving_twice_is_harmless(client, farm):
    h, fid = farm["h"], farm["field2"]["id"]
    first = client.post(f"/fields/{fid}/archive", headers=h).json()
    second = client.post(f"/fields/{fid}/archive", headers=h).json()
    assert second["archived_at"] == first["archived_at"]
    assert client.post(f"/fields/{farm['field1']['id']}/restore", headers=h).status_code == 200  # not archived


# ---------- Archiving seasons ----------

def test_archived_season_is_hidden_and_field_shows_no_active_season(client, farm):
    h, sid, fid = farm["h"], farm["season"]["id"], farm["field1"]["id"]
    assert client.get("/fields", headers=h).json()[0]["active_season"]["crop"] == "Wheat"
    res = client.post(f"/seasons/{sid}/archive", headers=h)
    assert res.status_code == 200
    assert res.json()["archived"] is True
    assert res.json()["is_active"] is False
    assert client.get(f"/fields/{fid}/seasons", headers=h).json() == []
    assert len(client.get(f"/fields/{fid}/seasons", params={"include_archived": "true"}, headers=h).json()) == 1
    assert client.get("/fields", headers=h).json()[0]["active_season"] is None


def test_archived_season_keeps_its_records(client, farm):
    h, sid = farm["h"], farm["season"]["id"]
    client.post(f"/seasons/{sid}/archive", headers=h)
    assert client.get(f"/seasons/{sid}", headers=h).json()["crop"] == "Wheat"
    assert len(client.get(f"/seasons/{sid}/activities", headers=h).json()) == 1
    assert client.get(f"/seasons/{sid}/yield", headers=h).json()["total_cost_pkr"] == 15000


def test_archived_season_cannot_be_changed(client, farm):
    h, sid = farm["h"], farm["season"]["id"]
    client.post(f"/seasons/{sid}/archive", headers=h)
    assert client.put(f"/seasons/{sid}", json={**RABI, "crop": "Maize"}, headers=h).status_code == 409
    assert client.post(f"/seasons/{sid}/activities", json=SOWING, headers=h).status_code == 409
    act = farm["activity"]["id"]
    assert client.put(f"/activities/{act}", json={**SOWING, "seed_rate": 60}, headers=h).status_code == 409
    assert client.get(f"/activities/{act}", headers=h).json()["seed_rate"] == 50


def test_archived_season_no_longer_blocks_its_dates(client, farm):
    h, sid, fid = farm["h"], farm["season"]["id"], farm["field1"]["id"]
    assert client.post(f"/fields/{fid}/seasons", json={**RABI, "crop": "Maize"}, headers=h).status_code == 409
    client.post(f"/seasons/{sid}/archive", headers=h)
    assert client.post(f"/fields/{fid}/seasons", json={**RABI, "crop": "Maize"}, headers=h).status_code == 201


def test_restore_a_season(client, farm):
    h, sid, fid = farm["h"], farm["season"]["id"], farm["field1"]["id"]
    client.post(f"/seasons/{sid}/archive", headers=h)
    res = client.post(f"/seasons/{sid}/restore", headers=h)
    assert res.status_code == 200
    assert res.json()["archived"] is False
    assert res.json()["is_active"] is True
    assert client.get("/fields", headers=h).json()[0]["active_season"]["crop"] == "Wheat"


def test_restore_is_refused_if_dates_are_now_taken(client, farm):
    h, sid, fid = farm["h"], farm["season"]["id"], farm["field1"]["id"]
    client.post(f"/seasons/{sid}/archive", headers=h)
    client.post(f"/fields/{fid}/seasons", json={**RABI, "crop": "Maize"}, headers=h)
    assert client.post(f"/seasons/{sid}/restore", headers=h).status_code == 409


def test_season_restore_is_refused_while_its_field_is_archived(client, farm):
    h, sid, fid = farm["h"], farm["season"]["id"], farm["field1"]["id"]
    client.post(f"/seasons/{sid}/archive", headers=h)
    client.post(f"/fields/{fid}/archive", headers=h)
    assert client.post(f"/seasons/{sid}/restore", headers=h).status_code == 409


# ---------- Roles ----------

def test_supervisor_can_archive_and_restore(client, make_user, login, farm):
    sup = login(make_user(UserRole.supervisor, farm["farm"]))
    fid, sid = farm["field2"]["id"], farm["season"]["id"]
    assert client.post(f"/fields/{fid}/archive", headers=sup).status_code == 200
    assert client.post(f"/fields/{fid}/restore", headers=sup).status_code == 200
    assert client.post(f"/seasons/{sid}/archive", headers=sup).status_code == 200
    assert client.post(f"/seasons/{sid}/restore", headers=sup).status_code == 200


def test_worker_cannot_archive_or_restore(client, make_user, login, farm):
    worker = login(make_user(UserRole.worker, farm["farm"]))
    fid, sid = farm["field2"]["id"], farm["season"]["id"]
    for url in (f"/fields/{fid}/archive", f"/fields/{fid}/restore",
                f"/seasons/{sid}/archive", f"/seasons/{sid}/restore"):
        assert client.post(url, headers=worker).status_code == 403
    assert names(client, worker) == ["Field 1", "Field 2"]


def test_archiving_requires_a_login(client, farm):
    assert client.post(f"/fields/{farm['field2']['id']}/archive").status_code == 401


# ---------- Farm (tenant) separation (AU-07) ----------

def test_other_farms_cannot_archive_or_restore(client, make_farm, make_user, login, farm):
    other = login(make_user(UserRole.owner, make_farm("Farm B")))
    fid, sid = farm["field2"]["id"], farm["season"]["id"]
    for url in (f"/fields/{fid}/archive", f"/fields/{fid}/restore",
                f"/seasons/{sid}/archive", f"/seasons/{sid}/restore"):
        assert client.post(url, headers=other).status_code == 404
    assert names(client, farm["h"]) == ["Field 1", "Field 2"]
