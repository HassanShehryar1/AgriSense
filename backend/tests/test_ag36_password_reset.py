"""AG-36 (S2-21): tests for the password reset API.

The code expires, works once, is blocked after 5 wrong tries, and a reset
signs the user out everywhere. Needs TEST_DATABASE_URL, like the other API tests.
"""
import re
from datetime import datetime, timedelta, timezone

import pytest
from sqlalchemy import select

from app.api import password_reset
from app.models import PasswordReset, UserRole
from app.services import reset_email

NEW_PASSWORD = "newpassword123"


@pytest.fixture(autouse=True)
def no_real_email(monkeypatch):
    monkeypatch.delenv("SMTP_HOST", raising=False)


@pytest.fixture
def dev_codes(monkeypatch):
    monkeypatch.setenv("DEV_RESET_CODES", "true")


def request_code(client, identity):
    res = client.post("/auth/password-reset/request", json={"identity": identity})
    assert res.status_code == 200, res.text
    return res.json()


def confirm(client, identity, code, new_password=NEW_PASSWORD):
    return client.post(
        "/auth/password-reset/confirm",
        json={"identity": identity, "code": code, "new_password": new_password},
    )


def wrong_code(real):
    return "000000" if real != "000000" else "111111"


def test_request_gives_the_same_answer_for_unknown_accounts(client, dev_codes):
    body = request_code(client, "nobody@example.com")
    assert "reset code" in body["message"]
    assert body["dev_code"] is None


def test_code_is_returned_only_in_dev_mode(client, make_farm, make_user, monkeypatch):
    owner = make_user(UserRole.owner, make_farm())
    monkeypatch.delenv("DEV_RESET_CODES", raising=False)
    assert request_code(client, owner.email)["dev_code"] is None
    monkeypatch.setenv("DEV_RESET_CODES", "true")
    code = request_code(client, owner.email)["dev_code"]
    assert code is not None and len(code) == 6 and code.isdigit()


def test_reset_with_phone_or_email(client, make_farm, make_user, dev_codes):
    farm = make_farm()
    by_email = make_user(UserRole.worker, farm)
    by_phone = make_user(UserRole.worker, farm)
    for user, identity in ((by_email, by_email.email), (by_phone, by_phone.phone)):
        code = request_code(client, identity)["dev_code"]
        assert confirm(client, identity, code).status_code == 204


def test_new_password_works_and_old_one_does_not(client, make_farm, make_user, dev_codes):
    owner = make_user(UserRole.owner, make_farm())
    code = request_code(client, owner.email)["dev_code"]
    assert confirm(client, owner.email, code).status_code == 204
    ok = client.post("/auth/login", json={"identity": owner.email, "password": NEW_PASSWORD})
    assert ok.status_code == 200
    old = client.post("/auth/login", json={"identity": owner.email, "password": "password123"})
    assert old.status_code == 401


def test_reset_signs_the_user_out_everywhere(client, make_farm, make_user, login, dev_codes):
    owner = make_user(UserRole.owner, make_farm())
    headers = login(owner)
    code = request_code(client, owner.email)["dev_code"]
    assert confirm(client, owner.email, code).status_code == 204
    assert client.get("/auth/me", headers=headers).status_code == 401


def test_code_is_stored_hashed(client, db, make_farm, make_user, dev_codes):
    owner = make_user(UserRole.owner, make_farm())
    code = request_code(client, owner.email)["dev_code"]
    stored = db.scalar(select(PasswordReset))
    assert stored.code_hash != code
    assert len(stored.code_hash) == 64


def test_wrong_code_is_rejected(client, make_farm, make_user, dev_codes):
    owner = make_user(UserRole.owner, make_farm())
    code = request_code(client, owner.email)["dev_code"]
    assert confirm(client, owner.email, wrong_code(code)).status_code == 400


def test_code_works_only_once(client, make_farm, make_user, dev_codes):
    owner = make_user(UserRole.owner, make_farm())
    code = request_code(client, owner.email)["dev_code"]
    assert confirm(client, owner.email, code).status_code == 204
    assert confirm(client, owner.email, code, "anotherpass123").status_code == 400


def test_five_wrong_tries_block_the_code(client, make_farm, make_user, dev_codes):
    owner = make_user(UserRole.owner, make_farm())
    code = request_code(client, owner.email)["dev_code"]
    for _ in range(5):
        assert confirm(client, owner.email, wrong_code(code)).status_code == 400
    # even the right code no longer works
    assert confirm(client, owner.email, code).status_code == 400


def test_expired_code_is_rejected(client, db, make_farm, make_user, dev_codes):
    owner = make_user(UserRole.owner, make_farm())
    code = request_code(client, owner.email)["dev_code"]
    stored = db.scalar(select(PasswordReset))
    stored.expires_at = datetime.now(timezone.utc) - timedelta(minutes=1)
    db.commit()
    assert confirm(client, owner.email, code).status_code == 400


def test_a_new_request_replaces_the_old_code(client, make_farm, make_user, dev_codes):
    owner = make_user(UserRole.owner, make_farm())
    first = request_code(client, owner.email)["dev_code"]
    second = request_code(client, owner.email)["dev_code"]
    if first != second:
        assert confirm(client, owner.email, first).status_code == 400
    assert confirm(client, owner.email, second).status_code == 204


def test_inactive_user_cannot_reset(client, make_farm, make_user, dev_codes):
    worker = make_user(UserRole.worker, make_farm(), is_active=False)
    assert request_code(client, worker.email)["dev_code"] is None
    assert confirm(client, worker.email, "123456").status_code == 400


@pytest.mark.parametrize(
    "code, password",
    [("12345", NEW_PASSWORD), ("12ab56", NEW_PASSWORD), ("123456", "short1")],
)
def test_bad_input_is_rejected(client, make_farm, make_user, code, password):
    owner = make_user(UserRole.owner, make_farm())
    assert confirm(client, owner.email, code, password).status_code == 422


class FakeSMTP:
    sent = []

    def __init__(self, host, port, **kwargs):
        self.host = host

    def __enter__(self):
        return self

    def __exit__(self, *args):
        return False

    def starttls(self, **kwargs):
        pass

    def login(self, user, password):
        pass

    def send_message(self, msg):
        FakeSMTP.sent.append(msg)


@pytest.fixture
def smtp(monkeypatch):
    FakeSMTP.sent = []
    monkeypatch.setenv("SMTP_HOST", "smtp.example.com")
    monkeypatch.setenv("SMTP_PORT", "587")
    monkeypatch.setenv("SMTP_FROM", "agrisense@example.com")
    monkeypatch.setattr(reset_email.smtplib, "SMTP", FakeSMTP)
    return FakeSMTP


def test_code_is_emailed_and_works(client, make_farm, make_user, smtp):
    owner = make_user(UserRole.owner, make_farm())
    request_code(client, owner.email)
    assert len(smtp.sent) == 1 and smtp.sent[0]["To"] == owner.email
    code = re.search(r"\b\d{6}\b", smtp.sent[0].get_content()).group()
    assert confirm(client, owner.email, code).status_code == 204


def test_dev_mode_is_ignored_when_email_is_set_up(client, make_farm, make_user, smtp, dev_codes):
    owner = make_user(UserRole.owner, make_farm())
    assert request_code(client, owner.email)["dev_code"] is None


def test_no_email_for_unknown_accounts(client, smtp):
    request_code(client, "nobody@example.com")
    assert smtp.sent == []


def test_email_failure_gives_the_same_answer(client, make_farm, make_user, smtp, monkeypatch, caplog):
    def broken(*args, **kwargs):
        raise OSError("no connection")

    monkeypatch.setattr(reset_email.smtplib, "SMTP", broken)
    owner = make_user(UserRole.owner, make_farm())
    assert request_code(client, owner.email)["message"] == password_reset.GENERIC_MESSAGE
    assert "could not be sent" in caplog.text


def test_only_five_codes_per_hour(client, make_farm, make_user, dev_codes):
    owner = make_user(UserRole.owner, make_farm())
    codes = [request_code(client, owner.email)["dev_code"] for _ in range(6)]
    assert all(codes[:5]) and codes[5] is None
    # the last code that was sent still works
    assert confirm(client, owner.email, codes[4]).status_code == 204
