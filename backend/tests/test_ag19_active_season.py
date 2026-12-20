"""AG-19: the fields API shows each field's active season (for the Fields list)."""
from datetime import date

from app.models import UserRole
from app.services import seasons as seasons_service


def test_fields_show_their_active_season(client, make_farm, make_user, login, monkeypatch):
    monkeypatch.setattr(seasons_service, "today", lambda: date(2027, 1, 15))
    owner = make_user(UserRole.owner, make_farm())
    headers = login(owner)
    f1 = client.post("/fields", json={"name": "Field 1", "area": 12}, headers=headers).json()
    f2 = client.post("/fields", json={"name": "Field 2", "area": 8}, headers=headers).json()
    f3 = client.post("/fields", json={"name": "Field 3", "area": 6}, headers=headers).json()

    current = {"season_type": "rabi", "crop": "Wheat", "start_date": "2026-11-01", "end_date": "2027-04-30"}
    finished = {"season_type": "kharif", "crop": "Cotton", "start_date": "2026-05-01", "end_date": "2026-10-31"}
    client.post(f"/fields/{f1['id']}/seasons", json=current, headers=headers)
    client.post(f"/fields/{f2['id']}/seasons", json=finished, headers=headers)

    by_name = {f["name"]: f for f in client.get("/fields", headers=headers).json()}
    active = by_name["Field 1"]["active_season"]
    assert active["crop"] == "Wheat"
    assert active["season_type"] == "rabi"
    assert active["start_date"] == "2026-11-01"
    assert by_name["Field 2"]["active_season"] is None  # its season has ended
    assert by_name["Field 3"]["active_season"] is None  # no season at all

    one = client.get(f"/fields/{f1['id']}", headers=headers).json()
    assert one["active_season"]["crop"] == "Wheat"
    assert client.get(f"/fields/{f3['id']}", headers=headers).json()["active_season"] is None


def test_new_field_has_no_active_season(client, make_farm, make_user, login):
    owner = make_user(UserRole.owner, make_farm())
    res = client.post("/fields", json={"name": "Field 1", "area": 12}, headers=login(owner))
    assert res.json()["active_season"] is None
