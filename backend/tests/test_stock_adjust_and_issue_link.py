"""Stock fixes for IM-03 and IM-04 (AG-31, AG-32)."""
import pytest

from app.models import StockMovement, UserRole


@pytest.fixture
def farm(client, make_farm, make_user, login):
    return new_farm(client, make_farm, make_user, login)


def new_farm(client, make_farm, make_user, login):
    record = make_farm()
    headers = login(make_user(UserRole.owner, record))

    def post(path, body):
        res = client.post(path, json=body, headers=headers)
        assert res.status_code == 201, res.text
        return res.json()["id"]

    return {
        "id": record.id,
        "headers": headers,
        "field": post("/fields", {"name": "Field 1", "area": 10}),
        "animal": post("/dairy/animals", {"tag_number": "C-1"}),
        "item": post("/inventory/items", {"name": "Urea", "category": "Fertiliser", "unit": "kg", "quantity": 100}),
    }


def move(client, farm, movement_type, quantity, **extra):
    body = {"item_id": farm["item"], "movement_type": movement_type, "quantity": quantity, "reason": "Test", **extra}
    return client.post("/inventory/movements", json=body, headers=farm["headers"])


def stock(client, farm):
    return float(client.get("/inventory/items", headers=farm["headers"]).json()[0]["quantity"])


# ---------- IM-04: adjustment to 0 ----------

def test_counted_stock_can_be_zero(client, farm):
    assert move(client, farm, "adjustment", 0).status_code == 201
    assert stock(client, farm) == 0
    history = client.get("/inventory/movements", headers=farm["headers"]).json()
    assert [(m["movement_type"], float(m["quantity"])) for m in history] == [("adjustment", 0)]


@pytest.mark.parametrize("movement_type", ["receive", "issue", "waste"])
def test_other_movements_must_be_more_than_zero(client, farm, movement_type):
    link = {"reference_type": "field", "reference_id": farm["field"]}
    assert move(client, farm, movement_type, 0, **link).status_code == 422
    assert stock(client, farm) == 100


def test_adjustment_cannot_be_negative_and_needs_a_reason(client, farm):
    assert move(client, farm, "adjustment", -1).status_code == 422
    assert move(client, farm, "adjustment", 0, reason=None).status_code == 422
    assert stock(client, farm) == 100


# ---------- IM-03: an issue is linked to a field or animal of the farm ----------

@pytest.mark.parametrize("target", ["field", "animal"])
def test_issue_to_a_field_or_animal(client, farm, target):
    res = move(client, farm, "issue", 10, reference_type=target, reference_id=farm[target])
    assert res.status_code == 201
    assert (res.json()["reference_type"], res.json()["reference_id"]) == (target, farm[target])
    assert stock(client, farm) == 90


def test_issue_without_a_target_is_refused(client, farm):
    assert move(client, farm, "issue", 10).status_code == 422
    assert move(client, farm, "issue", 10, reference_type="field").status_code == 422
    assert move(client, farm, "issue", 10, reference_id=farm["field"]).status_code == 422
    assert stock(client, farm) == 100


def test_target_must_exist_and_have_the_right_type(client, farm):
    assert move(client, farm, "issue", 10, reference_type="animal", reference_id=farm["field"]).status_code == 422
    assert move(client, farm, "issue", 10, reference_type="tractor", reference_id=farm["field"]).status_code == 422
    assert stock(client, farm) == 100


@pytest.mark.parametrize("target", ["field", "animal"])
def test_target_of_another_farm_is_refused(client, farm, make_farm, make_user, login, target):
    other = new_farm(client, make_farm, make_user, login)
    res = move(client, farm, "issue", 10, reference_type=target, reference_id=other[target])
    assert res.status_code == 422
    assert stock(client, farm) == 100


def test_receive_and_waste_need_no_target(client, farm):
    assert move(client, farm, "receive", 5).status_code == 201
    assert move(client, farm, "waste", 5).status_code == 201


def test_old_issues_without_a_target_are_still_listed(client, db, farm):
    db.add(StockMovement(farm_id=farm["id"], item_id=farm["item"], movement_type="issue", quantity=1))
    db.commit()
    res = client.get("/inventory/movements", headers=farm["headers"])
    assert res.status_code == 200 and res.json()[0]["reference_id"] is None
