# test_auth_db.py
# This file deals with "Automated tests for password rules, SQLite registration/login protection, OTP expiry/lockout, and session validation"

import time
from types import SimpleNamespace

import pytest
from fastapi import HTTPException

from app import auth


def _fake_request(ip: str = "127.0.0.1") -> SimpleNamespace:
    """Create a minimal request-like object supplying client IP and headers for direct handler tests."""
    return SimpleNamespace(headers={"x-forwarded-for": ip}, client=SimpleNamespace(host=ip))


@pytest.fixture()
def isolated_db(tmp_path, monkeypatch) -> None:
    """Isolate every auth test against a fresh temporary SQLite file and cleared rate-limit buckets."""
    db_file = tmp_path / "test_app.db"
    monkeypatch.setenv("DB_PATH", str(db_file))
    monkeypatch.setenv("ENVIRONMENT", "development")
    monkeypatch.setenv("DEBUG_OTP", "true")
    monkeypatch.delenv("RENDER", raising=False)
    auth._FAILS.clear()
    auth._OTP_COOLDOWN.clear()


def test_password_strength_policy() -> None:
    """Verify password validation requires 8+ chars with letters and digits."""
    assert auth._strong("abc12345") is True
    assert auth._strong("short1") is False
    assert auth._strong("onlyletters") is False
    assert auth._strong("12345678") is False


def test_register_login_and_no_overwrite(isolated_db: None) -> None:
    """Confirm registration creates a session, duplicate emails are rejected (409), and login works."""
    req = _fake_request()
    reg = auth.register(auth.RegisterIn(name="Asha", email="asha@example.com", password="Password123"), req)
    token = str(reg["token"])
    assert auth.me(authorization=f"Bearer {token}")["user"]["email"] == "asha@example.com"

    with pytest.raises(HTTPException) as exc_dup:
        auth.register(auth.RegisterIn(name="Evil", email="asha@example.com", password="NewPassword9"), req)
    assert exc_dup.value.status_code == 409

    with pytest.raises(HTTPException) as exc_bad:
        auth.login(auth.LoginIn(email="asha@example.com", password="WrongPassword9"), req)
    assert exc_bad.value.status_code == 401

    good = auth.login(auth.LoginIn(email="asha@example.com", password="Password123"), req)
    assert good["user"]["name"] == "Asha"


def test_email_otp_lockout_and_expiry(isolated_db: None) -> None:
    """Verify OTP verification enforces 5-attempt lockout and expiry checks."""
    req = _fake_request("10.0.0.2")
    email = "otp@example.com"
    with auth.db() as c:
        c.execute(
            "INSERT OR REPLACE INTO otps(target, code, type, name, created, attempts) VALUES(?, ?, 'email', ?, ?, 0)",
            (email, "654321", "Test", time.time()),
        )
    for _ in range(5):
        with pytest.raises(HTTPException) as exc_wrong:
            auth.verify_email_otp(auth.EmailOtpVerifyIn(email=email, code="000000"), req)
        assert exc_wrong.value.status_code == 400

    with pytest.raises(HTTPException) as exc_locked:
        auth.verify_email_otp(auth.EmailOtpVerifyIn(email=email, code="654321"), req)
    assert exc_locked.value.status_code in (400, 429)

    with auth.db() as c:
        c.execute(
            "INSERT OR REPLACE INTO otps(target, code, type, name, created, attempts) VALUES(?, ?, 'email', ?, ?, 0)",
            (email, "112233", "Test", time.time() - (auth.OTP_EXPIRY_SECONDS + 10)),
        )
    with pytest.raises(HTTPException) as exc_exp:
        auth.verify_email_otp(auth.EmailOtpVerifyIn(email=email, code="112233"), req)
    assert exc_exp.value.status_code == 400
    assert exc_exp.value.detail == "otp_expired"


def test_logout_invalidates_session(isolated_db: None) -> None:
    """Ensure calling logout deletes the session token hash so subsequent /me calls raise 401."""
    req = _fake_request("10.0.0.3")
    reg = auth.register(auth.RegisterIn(name="Ravi", email="ravi@example.com", password="Password123"), req)
    token = str(reg["token"])
    assert auth.logout(authorization=f"Bearer {token}") == {"ok": True}
    with pytest.raises(HTTPException) as exc_unauth:
        auth.me(authorization=f"Bearer {token}")
    assert exc_unauth.value.status_code == 401
