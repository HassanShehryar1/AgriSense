"""Dedicated Sprint 2 API acceptance tests for S2-9 through S2-17."""
from app.models import UserRole


def test_dairy_setup_and_animal_profile_flow(client, make_farm, make_user, login):
    farm = make_farm("Dairy Farm")
    owner = make_user(UserRole.owner, farm)
    headers = login(owner)
    shed = client.post("/dairy/sheds", json={"name": "Main Shed", "capacity": 20}, headers=headers)
    assert shed.status_code == 201, shed.text
    group = client.post("/dairy/groups", json={"name": "Milking Cows", "shed_id": shed.json()["id"]}, headers=headers)
    assert group.status_code == 201, group.text
    animal = client.post("/dairy/animals", json={"tag_number": "A-001", "breed": "Sahiwal", "group_id": group.json()["id"], "shed_id": shed.json()["id"], "status": "active"}, headers=headers)
    assert animal.status_code == 201, animal.text
    duplicate = client.post("/dairy/animals", json={"tag_number": "a-001", "status": "active"}, headers=headers)
    assert duplicate.status_code == 409
    assert len(client.get("/dairy/sheds", headers=headers).json()) == 1
    assert len(client.get("/dairy/animals", headers=headers).json()) == 1


def test_dairy_records_and_archive_lifecycle(client, make_farm, make_user, login):
    farm = make_farm()
    owner = make_user(UserRole.owner, farm)
    headers = login(owner)
    shed = client.post("/dairy/sheds", json={"name": "Shed 1"}, headers=headers).json()
    group = client.post("/dairy/groups", json={"name": "Group 1"}, headers=headers).json()
    animal = client.post("/dairy/animals", json={"tag_number": "T-1", "status": "active"}, headers=headers).json()
    feeding = client.post("/dairy/feeding", json={"group_id": group["id"], "feed_type": "Berseem", "quantity_kg": 12, "feeding_date": "2026-12-20", "issue_note": "Normal"}, headers=headers)
    health = client.post("/dairy/health", json={"animal_id": animal["id"], "event_type": "Vaccination", "event_date": "2026-12-20", "notes": "Routine", "treatment": "Dose 1"}, headers=headers)
    assert feeding.status_code == 201 and health.status_code == 201
    assert client.post(f"/dairy/sheds/{shed['id']}/archive", headers=headers).status_code == 200
    assert client.get("/dairy/sheds", headers=headers).json() == []
    assert len(client.get("/dairy/sheds", params={"include_archived": "true"}, headers=headers).json()) == 1
    assert client.post(f"/dairy/sheds/{shed['id']}/restore", headers=headers).status_code == 200
    assert len(client.get("/dairy/sheds", headers=headers).json()) == 1


def test_dairy_and_inventory_are_tenant_isolated(client, make_farm, make_user, login):
    farm_a, farm_b = make_farm("A"), make_farm("B")
    owner_a, owner_b = make_user(UserRole.owner, farm_a), make_user(UserRole.owner, farm_b)
    headers_a, headers_b = login(owner_a), login(owner_b)
    shed = client.post("/dairy/sheds", json={"name": "Private Shed"}, headers=headers_a).json()
    item = client.post("/inventory/items", json={"name": "Private Feed", "category": "Feed", "unit": "kg", "quantity": 50}, headers=headers_a).json()
    assert client.get("/dairy/sheds", headers=headers_b).json() == []
    assert client.get("/inventory/items", headers=headers_b).json() == []
    assert client.post(f"/dairy/sheds/{shed['id']}/archive", headers=headers_b).status_code == 404
    assert client.post("/inventory/movements", json={"item_id": item["id"], "movement_type": "issue", "quantity": 2, "reason": "bad actor"}, headers=headers_b).status_code == 404


def test_inventory_receiving_issue_waste_and_adjustment_rules(client, make_farm, make_user, login):
    farm = make_farm()
    owner = make_user(UserRole.owner, farm)
    headers = login(owner)
    item = client.post("/inventory/items", json={"name": "Feed", "category": "Feed", "unit": "kg", "quantity": 100}, headers=headers).json()
    item_id = item["id"]
    animal = client.post("/dairy/animals", json={"tag_number": "C-1"}, headers=headers).json()
    receive = client.post("/inventory/movements", json={"item_id": item_id, "movement_type": "receive", "quantity": 25}, headers=headers)
    issue = client.post("/inventory/movements", json={"item_id": item_id, "movement_type": "issue", "quantity": 10, "reason": "Daily feeding", "reference_type": "animal", "reference_id": animal["id"]}, headers=headers)
    waste_without_reason = client.post("/inventory/movements", json={"item_id": item_id, "movement_type": "waste", "quantity": 2}, headers=headers)
    waste = client.post("/inventory/movements", json={"item_id": item_id, "movement_type": "waste", "quantity": 2, "reason": "Spillage"}, headers=headers)
    adjustment = client.post("/inventory/movements", json={"item_id": item_id, "movement_type": "adjustment", "quantity": 90, "reason": "Physical count"}, headers=headers)
    assert receive.status_code == 201 and issue.status_code == 201
    assert waste_without_reason.status_code == 422
    assert waste.status_code == 201 and adjustment.status_code == 201
    current = client.get("/inventory/items", headers=headers).json()[0]
    assert float(current["quantity"]) == 90


def test_worker_cannot_modify_sprint2_records(client, make_farm, make_user, login):
    farm = make_farm()
    owner = make_user(UserRole.owner, farm)
    worker = make_user(UserRole.worker, farm)
    owner_headers, worker_headers = login(owner), login(worker)
    item = client.post("/inventory/items", json={"name": "Item", "category": "Other", "unit": "kg", "quantity": 10}, headers=owner_headers).json()
    assert client.post("/dairy/sheds", json={"name": "Worker Shed"}, headers=worker_headers).status_code == 403
    assert client.post("/inventory/movements", json={"item_id": item["id"], "movement_type": "issue", "quantity": 1, "reason": "No"}, headers=worker_headers).status_code == 403


def test_animal_group_archive_and_restore(client, make_farm, make_user, login):
    farm = make_farm()
    headers = login(make_user(UserRole.owner, farm))
    group = client.post("/dairy/groups", json={"name": "Dry Cows"}, headers=headers).json()
    everything = {"include_archived": "true"}
    assert client.post(f"/dairy/groups/{group['id']}/archive", headers=headers).status_code == 200
    assert client.get("/dairy/groups", headers=headers).json() == []
    archived = client.get("/dairy/groups", params=everything, headers=headers).json()
    assert [g["archived"] for g in archived] == [True]
    restored = client.post(f"/dairy/groups/{group['id']}/restore", headers=headers)
    assert restored.status_code == 200 and restored.json()["archived"] is False
    assert [g["id"] for g in client.get("/dairy/groups", headers=headers).json()] == [group["id"]]
