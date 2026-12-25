"""Names and tags stay unique on edit, and edits keep the links they send."""
import pytest

from app.models import UserRole

CASES = [
    ("/dairy/sheds", "name", {}),
    ("/dairy/groups", "name", {}),
    ("/dairy/animals", "tag_number", {}),
    ("/inventory/items", "name", {"category": "Feed", "unit": "kg"}),
]


@pytest.mark.parametrize("path,key,extra", CASES)
def test_edit_cannot_take_a_used_name_or_tag(client, make_farm, make_user, login, path, key, extra):
    headers = login(make_user(UserRole.owner, make_farm()))
    client.post(path, json={key: "A-001", **extra}, headers=headers)
    second = client.post(path, json={key: "A-002", **extra}, headers=headers).json()

    clash = client.put(f"{path}/{second['id']}", json={key: " a-001 ", **extra}, headers=headers)
    assert clash.status_code == 409, clash.text
    assert {r[key] for r in client.get(path, headers=headers).json()} == {"A-001", "A-002"}

    # Saving a record under its own name (or changing only its case) is allowed
    same = client.put(f"{path}/{second['id']}", json={key: "a-002", **extra}, headers=headers)
    assert same.status_code == 200, same.text


@pytest.mark.parametrize("path,key,extra", CASES)
def test_two_farms_can_use_the_same_name_or_tag(client, make_farm, make_user, login, path, key, extra):
    for name in ("A", "B"):
        headers = login(make_user(UserRole.owner, make_farm(name)))
        assert client.post(path, json={key: "A-001", **extra}, headers=headers).status_code == 201


def test_edit_keeps_shed_and_group_links(client, make_farm, make_user, login):
    headers = login(make_user(UserRole.supervisor, make_farm()))
    shed = client.post("/dairy/sheds", json={"name": "Shed 1"}, headers=headers).json()["id"]
    group = client.post("/dairy/groups", json={"name": "Milking", "shed_id": shed}, headers=headers).json()["id"]
    animal = client.post("/dairy/animals", json={"tag_number": "A-001", "group_id": group, "shed_id": shed}, headers=headers).json()["id"]

    renamed = client.put(f"/dairy/groups/{group}", json={"name": "Milking cows", "shed_id": shed}, headers=headers).json()
    assert (renamed["name"], renamed["shed_id"]) == ("Milking cows", shed)
    edited = client.put(f"/dairy/animals/{animal}", json={"tag_number": "A-009", "group_id": group, "shed_id": shed}, headers=headers).json()
    assert (edited["tag_number"], edited["group_id"], edited["shed_id"]) == ("A-009", group, shed)
