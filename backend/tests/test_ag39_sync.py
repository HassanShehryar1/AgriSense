"""AG-39 / AG-40 (OS-02): tests for the offline sync API."""
import threading
import uuid

import pytest
from fastapi.testclient import TestClient

from app.api import sync as sync_module
from app.main import app
from app.models import UserRole


@pytest.fixture
def farm(client, make_farm, make_user, login):
    """An owner with a field, a season, an animal and 100 kg of stock."""
    headers = login(make_user(UserRole.owner, make_farm()))

    def post(path, body):
        res = client.post(path, json=body, headers=headers)
        assert res.status_code == 201, res.text
        return res.json()["id"]

    field = post("/fields", {"name": "Field 1", "area": 10})
    season = post(
        f"/fields/{field}/seasons",
        {"season_type": "rabi", "crop": "Wheat", "start_date": "2026-11-01", "end_date": "2027-04-30"},
    )
    return {
        "headers": headers,
        "season": season,
        "animal": post("/dairy/animals", {"tag_number": "C-1"}),
        "item": post("/inventory/items", {"name": "Urea", "category": "Fertiliser", "unit": "kg", "quantity": 100}),
    }


def activity(farm, **changes):
    data = {
        "season_id": farm["season"],
        "activity_type": "irrigation",
        "activity_date": "2026-12-01",
        "water_source": "canal",
        "area_unit": "acre",
        "weight_unit": "kg",
        **changes,
    }
    return {"id": str(uuid.uuid4()), "kind": "activity", "data": data}


def movement(farm, quantity=10, **changes):
    data = {
        "item_id": farm["item"],
        "movement_type": "issue",
        "quantity": quantity,
        "reference_type": "animal",
        "reference_id": farm["animal"],
        **changes,
    }
    return {"id": str(uuid.uuid4()), "kind": "stock_movement", "data": data}


def send(client, farm, *records):
    res = client.post("/sync", json={"records": list(records)}, headers=farm["headers"])
    assert res.status_code == 200, res.text
    return res.json()["results"]


def activities(client, farm):
    return client.get(f"/seasons/{farm['season']}/activities", headers=farm["headers"]).json()


def stock(client, farm):
    return float(client.get("/inventory/items", headers=farm["headers"]).json()[0]["quantity"])


def test_every_kind_is_saved_with_the_id_of_the_phone(client, farm):
    records = [
        activity(farm),
        {
            "id": str(uuid.uuid4()),
            "kind": "feeding",
            "data": {"animal_id": farm["animal"], "feed_type": "Berseem", "quantity_kg": 12, "feeding_date": "2026-12-01"},
        },
        {
            "id": str(uuid.uuid4()),
            "kind": "health",
            "data": {"animal_id": farm["animal"], "event_type": "Fever", "event_date": "2026-12-01"},
        },
        movement(farm),
    ]
    assert [r["status"] for r in send(client, farm, *records)] == ["synced"] * 4
    paths = [f"/seasons/{farm['season']}/activities", "/dairy/feeding", "/dairy/health", "/inventory/movements"]
    for path, record in zip(paths, records):
        assert [r["id"] for r in client.get(path, headers=farm["headers"]).json()] == [record["id"]]


def test_sending_again_never_saves_twice(client, farm):
    records = [activity(farm), movement(farm, 30)]
    send(client, farm, *records)
    assert [r["status"] for r in send(client, farm, *records)] == ["synced", "synced"]
    assert len(activities(client, farm)) == 1
    assert stock(client, farm) == 70  # not 40


def test_the_same_record_twice_in_one_request(client, farm):
    record = movement(farm, 30)
    assert [r["status"] for r in send(client, farm, record, record)] == ["synced", "synced"]
    assert stock(client, farm) == 70


def test_two_requests_at_the_same_moment(client, farm):
    """The same record twice, and other records of the same stock item."""
    same = movement(farm, 30)
    batches = [[same], [same], [movement(farm, 5)], [movement(farm, 5)], [same]]
    start = threading.Barrier(len(batches))
    answers = []

    def run(records):
        other = TestClient(app)
        start.wait()
        answers.extend(send(other, farm, *records))

    threads = [threading.Thread(target=run, args=(b,)) for b in batches]
    [t.start() for t in threads]
    [t.join() for t in threads]
    assert [a["status"] for a in answers] == ["synced"] * 5
    assert stock(client, farm) == 60  # 100 - 30 - 5 - 5


def test_one_bad_record_does_not_stop_the_others(client, farm):
    results = send(client, farm, activity(farm), movement(farm, 500), activity(farm, duration_hours=-1), movement(farm, 10))
    assert [(r["status"], r["code"]) for r in results] == [
        ("synced", None),
        ("rejected", 422),
        ("rejected", 422),
        ("synced", None),
    ]
    assert results[1]["reason"] == "Insufficient stock"
    assert stock(client, farm) == 90


def test_a_server_problem_is_an_error_to_retry_and_saves_nothing(client, farm, monkeypatch):
    real = sync_module.create_movement

    def breaks_after_saving(*args):
        real(*args)
        raise RuntimeError("disk problem")

    record = movement(farm, 30)
    monkeypatch.setattr(sync_module, "create_movement", breaks_after_saving)
    assert [r["status"] for r in send(client, farm, record, activity(farm))] == ["error", "synced"]
    assert stock(client, farm) == 100
    monkeypatch.setattr(sync_module, "create_movement", real)
    assert send(client, farm, record)[0]["status"] == "synced"
    assert stock(client, farm) == 70


def test_archived_and_unknown_seasons_are_rejected(client, farm):
    unknown = send(client, farm, activity(farm, season_id=str(uuid.uuid4())))[0]
    assert (unknown["status"], unknown["code"]) == ("rejected", 404)
    client.post(f"/seasons/{farm['season']}/archive", headers=farm["headers"])
    archived = send(client, farm, activity(farm))[0]
    assert (archived["status"], archived["code"]) == ("rejected", 409)


def test_units_of_the_phone_are_kept_when_the_farm_changes_them(client, farm):
    harvest = activity(
        farm, activity_type="harvest", water_source=None, quantity=400, disposition="stored", weight_unit="kg"
    )
    sowing = activity(farm, activity_type="sowing", water_source=None, seed_rate=50, area_unit="acre")
    profile = {"name": "Farm", "area_unit": "kanal", "milk_unit": "litre", "weight_unit": "maund"}
    assert client.put("/farms/me", json=profile, headers=farm["headers"]).status_code == 200
    assert [r["status"] for r in send(client, farm, harvest, sowing)] == ["synced", "synced"]
    rows = {a["activity_type"]: a for a in activities(client, farm)}
    assert rows["harvest"]["quantity"] == 10 and rows["harvest"]["quantity_unit"] == "maund"
    assert rows["sowing"]["seed_rate"] == 6.25 and rows["sowing"]["seed_rate_unit"] == "kg/kanal"


def test_other_farms_are_safe(client, farm, make_farm, make_user, login):
    other = {**farm, "headers": login(make_user(UserRole.owner, make_farm("Other")))}
    # Records of another farm cannot be used...
    results = send(client, other, activity(farm), movement(farm))
    assert [r["status"] for r in results] == ["rejected", "rejected"]
    # ...and an ID of another farm is not reported as saved
    record = activity(farm)
    send(client, farm, record)
    assert send(client, other, record)[0]["status"] == "rejected"


def test_workers_and_strangers_cannot_sync(client, farm, make_farm, make_user, login):
    body = {"records": [activity(farm)]}
    assert client.post("/sync", json=body).status_code == 401
    worker = login(make_user(UserRole.worker, make_farm("W")))
    assert client.post("/sync", json=body, headers=worker).status_code == 403


def test_at_most_50_records_per_request(client, farm):
    body = {"records": [activity(farm) for _ in range(51)]}
    assert client.post("/sync", json=body, headers=farm["headers"]).status_code == 422
