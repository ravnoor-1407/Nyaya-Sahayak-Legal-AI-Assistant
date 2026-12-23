# auth.py
# This file deals with "User authentication routes including password login, email/phone OTP, Google OAuth, Firebase phone auth, and session verification"

import hashlib
import hmac
import json
import os
import re
import secrets
import time
import urllib.parse
import urllib.request
from typing import Any, cast

from fastapi import APIRouter, Header, HTTPException, Request
from pydantic import BaseModel

from .db import DB_PATH, db  # noqa: F401 - re-exported for backwards compatibility
from .email_sms import (
    allow_debug_otp as _allow_debug_otp,
    clean_phone as _clean_phone,
    has_sms_provider as _has_sms_provider,
    is_production as _is_production,  # noqa: F401
    send_email_otp as _send_email_otp,
    send_sms_otp as _send_sms_otp,
)

SESSION_SECONDS = 30 * 24 * 3600
OTP_EXPIRY_SECONDS = 10 * 60  # 10 minutes
ITERATIONS = 200_000
EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]{2,}$")
PHONE_RE = re.compile(r"^\+?[0-9]{10,15}$")

router = APIRouter(prefix="/api/auth")
_FAILS: dict[str, list[float]] = {}
_OTP_COOLDOWN: dict[str, float] = {}
OTP_COOLDOWN_SECONDS = 60


def _client_ip(request: Request | None) -> str:
    """Resolve the caller's IP address, respecting the X-Forwarded-For proxy header."""
    if not request:
        return "unknown"
    fwd = request.headers.get("x-forwarded-for", "").split(",")[0].strip()
    return fwd or (request.client.host if request.client else "unknown")


def _hash(password: str, salt_hex: str) -> str:
    """Derive a PBKDF2-HMAC-SHA256 password hash using a random hexadecimal salt."""
    return hashlib.pbkdf2_hmac(
        "sha256", password.encode("utf-8"), bytes.fromhex(salt_hex),
        ITERATIONS).hex()


def _strong(pw: str) -> bool:
    """Enforce baseline password strength: 8–128 characters with at least one letter and one digit."""
    return bool(8 <= len(pw) <= 128 and re.search(r"[A-Za-z]", pw)
                and re.search(r"\d", pw))


def _blocked(key: str) -> bool:
    """Return True if the given IP/email key has exceeded 8 auth attempts in the past 10 minutes."""
    now = time.time()
    hits: list[float] = [t for t in _FAILS.get(key, []) if now - t < 600]
    _FAILS[key] = hits
    return len(hits) >= 8


def _fail(key: str) -> None:
    """Record a failed or rate-counted authentication attempt against a key."""
    _FAILS.setdefault(key, []).append(time.time())


def _new_session(user_id: int) -> str:
    """Create a cryptographically random session token and persist only its SHA-256 hash."""
    token = secrets.token_urlsafe(32)
    th = hashlib.sha256(token.encode("utf-8")).hexdigest()
    with db() as c:
        c.execute("INSERT INTO sessions(token_hash,user_id,created) "
                  "VALUES(?,?,?)", (th, user_id, time.time()))
    return token


def user_from_header(authorization: str | None) -> dict[str, Any] | None:
    """Look up and validate the signed-in user from an Authorization Bearer header."""
    if not authorization or not authorization.lower().startswith("bearer "):
        return None
    token = authorization[7:].strip()
    if not token:
        return None
    th = hashlib.sha256(token.encode("utf-8")).hexdigest()
    with db() as c:
        row = cast(tuple[int, str, str | None, str | None, float] | None, c.execute(
            "SELECT u.id, u.name, u.email, u.picture, s.created FROM sessions s "
            "JOIN users u ON u.id = s.user_id WHERE s.token_hash = ?",
            (th,)).fetchone())
        if not row:
            return None
        if time.time() - row[4] > SESSION_SECONDS:
            c.execute("DELETE FROM sessions WHERE token_hash = ?", (th,))
            return None
    return {"id": row[0], "name": row[1], "email": row[2] or "", "picture": row[3]}


# ===================== Request Models =====================

class RegisterIn(BaseModel):
    name: str | None = None
    email: str
    password: str


class LoginIn(BaseModel):
    email: str
    password: str
    name: str | None = None


class EmailOtpSendIn(BaseModel):
    email: str
    name: str | None = None


class EmailOtpVerifyIn(BaseModel):
    email: str
    code: str
    name: str | None = None


class PhoneOtpSendIn(BaseModel):
    phone: str
    name: str | None = None


class PhoneOtpVerifyIn(BaseModel):
    phone: str
    code: str
    name: str | None = None


class GoogleAuthIn(BaseModel):
    credential: str | None = None
    access_token: str | None = None
    email: str | None = None
    name: str | None = None


class FirebasePhoneAuthIn(BaseModel):
    phone: str
    name: str | None = None
    id_token: str | None = None


# ===================== Routes =====================

@router.post("/register")
def register(b: RegisterIn, request: Request) -> dict[str, object]:
    """Register a new email/password account without overwriting existing accounts."""
    ip = _client_ip(request)
    email = b.email.strip().lower()
    if _blocked(f"reg:{ip}"):
        raise HTTPException(429, "too_many")
    if not email or not EMAIL_RE.match(email):
        raise HTTPException(400, "invalid_email")
    if not _strong(b.password or ""):
        raise HTTPException(400, "weak_password")

    cand_name = " ".join((b.name or "").split()).strip()[:60]
    if not cand_name:
        cand_name = email.split("@")[0].replace(".", " ").title()[:60]
    if not cand_name:
        cand_name = "Citizen"

    salt = secrets.token_hex(16)
    pw_hash = _hash(b.password[:128], salt)

    with db() as c:
        row = c.execute("SELECT id FROM users WHERE email = ?", (email,)).fetchone()
        if row:
            _fail(f"reg:{ip}")
            raise HTTPException(409, "email_exists")
        cur = c.execute(
            "INSERT INTO users(name,email,salt,pw,created) VALUES(?,?,?,?,?)",
            (cand_name, email, salt, pw_hash, time.time())
        )
        uid = cast(int, cur.lastrowid)

    return {"token": _new_session(uid),
            "user": {"id": uid, "name": cand_name, "email": email}}


@router.post("/login")
def login(b: LoginIn, request: Request) -> dict[str, object]:
    """Authenticate an existing user with email and password using constant-time hash comparison."""
    ip = _client_ip(request)
    email = b.email.strip().lower()
    if _blocked(f"login:{ip}") or _blocked(f"login:{email}"):
        raise HTTPException(429, "too_many")
    if not email or not EMAIL_RE.match(email):
        raise HTTPException(400, "invalid_email")
    if not b.password or not b.password.strip():
        raise HTTPException(400, "empty_password")

    with db() as c:
        row = cast(tuple[int, str, str | None, str | None] | None, c.execute(
            "SELECT id, name, salt, pw FROM users WHERE email = ?",
            (email,)).fetchone())
        if not row or not row[2] or not row[3]:
            _fail(f"login:{ip}")
            _fail(f"login:{email}")
            raise HTTPException(401, "invalid_credentials")
        uid, user_name, old_salt, old_pw = row
        ok = hmac.compare_digest(_hash(b.password[:128], old_salt), old_pw)
        if not ok:
            _fail(f"login:{ip}")
            _fail(f"login:{email}")
            raise HTTPException(401, "invalid_credentials")

    return {"token": _new_session(uid),
            "user": {"id": uid, "name": user_name, "email": email}}


@router.post("/email-otp/send")
def send_email_otp(b: EmailOtpSendIn, request: Request) -> dict[str, Any]:
    """Generate and email a 6-digit one-time verification code subject to cooldown and rate limits."""
    ip = _client_ip(request)
    email = b.email.strip().lower()
    if _blocked(f"otp_send:{ip}"):
        raise HTTPException(429, "too_many")
    if not EMAIL_RE.match(email):
        raise HTTPException(400, "invalid_email")
    now = time.time()
    last_sent = _OTP_COOLDOWN.get(f"email:{email}", 0.0)
    if now - last_sent < OTP_COOLDOWN_SECONDS:
        raise HTTPException(429, "too_many")
    _OTP_COOLDOWN[f"email:{email}"] = now
    _fail(f"otp_send:{ip}")

    code = f"{secrets.randbelow(900000) + 100000}"
    with db() as c:
        c.execute(
            "INSERT OR REPLACE INTO otps(target, code, type, name, created, attempts) "
            "VALUES(?, ?, 'email', ?, ?, 0)",
            (email, code, (b.name or "").strip()[:60], now)
        )
    res = _send_email_otp(email, code)

    if not res.get("sent") and not _allow_debug_otp():
        raise HTTPException(502, "email_delivery_failed")

    response_data: dict[str, Any] = {
        "ok": True,
        "message": f"Verification code sent to {email}",
        "sent_to": email,
        "provider": res["provider"],
    }
    if _allow_debug_otp():
        response_data["debug_code"] = code

    return response_data


@router.post("/email-otp/verify")
def verify_email_otp(b: EmailOtpVerifyIn, request: Request) -> dict[str, Any]:
    """Validate an email OTP (expiry + attempt lockout) and issue a session token."""
    ip = _client_ip(request)
    email = b.email.strip().lower()
    if _blocked(f"otp_verify:{ip}"):
        raise HTTPException(429, "too_many")
    code = b.code.strip()
    with db() as c:
        row = c.execute("SELECT code, name, created, attempts FROM otps WHERE target = ?", (email,)).fetchone()
        if not row:
            _fail(f"otp_verify:{ip}")
            raise HTTPException(400, "otp_expired_or_not_found")
        expected_code, saved_name, created_ts, attempts = row
        if time.time() - created_ts > OTP_EXPIRY_SECONDS:
            c.execute("DELETE FROM otps WHERE target = ?", (email,))
            c.commit()
            raise HTTPException(400, "otp_expired")
        if attempts >= 5:
            c.execute("DELETE FROM otps WHERE target = ?", (email,))
            c.commit()
            raise HTTPException(429, "too_many_attempts")
        if not hmac.compare_digest(str(expected_code), code):
            _fail(f"otp_verify:{ip}")
            c.execute("UPDATE otps SET attempts = attempts + 1 WHERE target = ?", (email,))
            c.commit()
            raise HTTPException(400, "invalid_code")

        c.execute("DELETE FROM otps WHERE target = ?", (email,))

        user_row = c.execute("SELECT id, name, email FROM users WHERE email = ?", (email,)).fetchone()
        if user_row:
            uid, user_name, user_email = user_row
            if b.name and b.name.strip() and not user_name:
                user_name = b.name.strip()[:60]
                c.execute("UPDATE users SET name = ? WHERE id = ?", (user_name, uid))
        else:
            cand_name = (b.name or saved_name or "").strip()[:60]
            if not cand_name:
                cand_name = email.split("@")[0].replace(".", " ").capitalize()[:60]
            cur = c.execute(
                "INSERT INTO users(name, email, salt, pw, created) VALUES(?, ?, '', '', ?)",
                (cand_name, email, time.time())
            )
            uid = cast(int, cur.lastrowid)
            user_name = cand_name
            user_email = email

    token = _new_session(uid)
    return {
        "token": token,
        "user": {"id": uid, "name": user_name, "email": user_email},
    }


@router.post("/phone-otp/send")
def send_phone_otp(b: PhoneOtpSendIn, request: Request) -> dict[str, Any]:
    """Generate and send a 6-digit SMS OTP via Twilio or Fast2SMS with rate limiting."""
    ip = _client_ip(request)
    phone = _clean_phone(b.phone)
    if _blocked(f"sms_send:{ip}"):
        raise HTTPException(429, "too_many")
    if not PHONE_RE.match(phone):
        raise HTTPException(400, "invalid_phone")
    now = time.time()
    last_sent = _OTP_COOLDOWN.get(f"phone:{phone}", 0.0)
    if now - last_sent < OTP_COOLDOWN_SECONDS:
        raise HTTPException(429, "too_many")
    _OTP_COOLDOWN[f"phone:{phone}"] = now
    _fail(f"sms_send:{ip}")

    has_provider = _has_sms_provider()
    if not has_provider and not _allow_debug_otp():
        raise HTTPException(503, "sms_not_configured")

    code = f"{secrets.randbelow(900000) + 100000}"
    with db() as c:
        c.execute(
            "INSERT OR REPLACE INTO otps(target, code, type, name, created, attempts) "
            "VALUES(?, ?, 'phone', ?, ?, 0)",
            (phone, code, (b.name or "").strip()[:60], now)
        )

    res = _send_sms_otp(phone, code)

    if has_provider and not res.get("sent") and not _allow_debug_otp():
        raise HTTPException(502, "sms_delivery_failed")

    response_data: dict[str, Any] = {
        "ok": True,
        "message": f"Verification code sent to {phone}",
        "sent_to": phone,
        "provider": res["provider"],
    }
    if _allow_debug_otp():
        response_data["debug_code"] = code
        if not has_provider:
            response_data["sms_gateway_missing"] = True
            response_data["notice"] = (
                "SMS gateway not set in local backend/.env. Development preview code enabled."
            )

    return response_data


@router.post("/phone-otp/verify")
def verify_phone_otp(b: PhoneOtpVerifyIn, request: Request) -> dict[str, Any]:
    """Validate an SMS OTP code (expiry + attempt lockout) and sign in or create the phone user."""
    ip = _client_ip(request)
    phone = _clean_phone(b.phone)
    if _blocked(f"sms_verify:{ip}"):
        raise HTTPException(429, "too_many")
    code = b.code.strip()
    with db() as c:
        row = c.execute("SELECT code, name, created, attempts FROM otps WHERE target = ?", (phone,)).fetchone()
        if not row:
            _fail(f"sms_verify:{ip}")
            raise HTTPException(400, "otp_expired_or_not_found")
        expected_code, saved_name, created_ts, attempts = row
        if time.time() - created_ts > OTP_EXPIRY_SECONDS:
            c.execute("DELETE FROM otps WHERE target = ?", (phone,))
            c.commit()
            raise HTTPException(400, "otp_expired")
        if attempts >= 5:
            c.execute("DELETE FROM otps WHERE target = ?", (phone,))
            c.commit()
            raise HTTPException(429, "too_many_attempts")
        if not hmac.compare_digest(str(expected_code), code):
            _fail(f"sms_verify:{ip}")
            c.execute("UPDATE otps SET attempts = attempts + 1 WHERE target = ?", (phone,))
            c.commit()
            raise HTTPException(400, "invalid_code")

        c.execute("DELETE FROM otps WHERE target = ?", (phone,))

        user_row = c.execute("SELECT id, name, email, phone FROM users WHERE phone = ?", (phone,)).fetchone()
        if user_row:
            uid, user_name, user_email, _ = user_row
            if b.name and b.name.strip() and not user_name:
                user_name = b.name.strip()[:60]
                c.execute("UPDATE users SET name = ? WHERE id = ?", (user_name, uid))
        else:
            cand_name = (b.name or saved_name or "").strip()[:60]
            if not cand_name:
                cand_name = f"Citizen {phone[-4:]}"
            pseudo_email = f"{phone.replace('+', '')}@phone.nyayasahayak.app"
            cur = c.execute(
                "INSERT INTO users(name, email, phone, salt, pw, created) VALUES(?, ?, ?, '', '', ?)",
                (cand_name, pseudo_email, phone, time.time())
            )
            uid = cast(int, cur.lastrowid)
            user_name = cand_name
            user_email = pseudo_email

    token = _new_session(uid)
    return {
        "token": token,
        "user": {"id": uid, "name": user_name, "email": user_email, "phone": phone},
    }


def _verify_google_token(credential: str) -> dict[str, Any]:
    """Verify a Google ID token server-side via Google's tokeninfo endpoint."""
    url = "https://oauth2.googleapis.com/tokeninfo?" + urllib.parse.urlencode({"id_token": credential})
    req = urllib.request.Request(url, headers={"User-Agent": "NyayaSahayak-App"})
    try:
        with urllib.request.urlopen(req, timeout=8) as resp:
            if resp.status != 200:
                raise HTTPException(401, "invalid_google_token")
            payload = json.loads(resp.read().decode("utf-8"))
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(401, "invalid_google_token")

    if str(payload.get("email_verified", "")).lower() != "true":
        raise HTTPException(401, "email_not_verified")

    expected_aud = (
        os.getenv("GOOGLE_CLIENT_ID", "").strip()
        or os.getenv("VITE_GOOGLE_CLIENT_ID", "").strip()
    )
    if expected_aud and payload.get("aud") != expected_aud:
        raise HTTPException(401, "invalid_google_audience")
    if payload.get("iss") not in ("accounts.google.com", "https://accounts.google.com"):
        raise HTTPException(401, "invalid_google_issuer")
    return payload


def _verify_google_access_token(access_token: str) -> dict[str, Any]:
    """Verify a Google OAuth 2.0 access token server-side via Google's userinfo endpoint."""
    req = urllib.request.Request(
        "https://www.googleapis.com/oauth2/v3/userinfo",
        headers={
            "Authorization": f"Bearer {access_token}",
            "User-Agent": "NyayaSahayak-App",
        },
    )
    try:
        with urllib.request.urlopen(req, timeout=8) as resp:
            if resp.status != 200:
                raise HTTPException(401, "invalid_google_token")
            payload = json.loads(resp.read().decode("utf-8"))
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(401, "invalid_google_token")
    if payload.get("email_verified") is not True and str(payload.get("email_verified", "")).lower() != "true":
        raise HTTPException(401, "email_not_verified")
    return payload


@router.post("/google")
def google_auth(b: GoogleAuthIn, request: Request) -> dict[str, Any]:
    """Sign in or register a citizen using a server-verified Google ID token or OAuth access token."""
    ip = _client_ip(request)
    if _blocked(f"google:{ip}"):
        raise HTTPException(429, "too_many")

    email = ""
    name = ""
    picture: str | None = None

    if b.credential:
        payload = _verify_google_token(b.credential)
        email = str(payload.get("email", "")).strip().lower()
        name = str(payload.get("name", "")).strip()[:60]
        if payload.get("picture"):
            picture = str(payload["picture"])
    elif b.access_token:
        payload = _verify_google_access_token(b.access_token)
        email = str(payload.get("email", "")).strip().lower()
        name = str(payload.get("name", "")).strip()[:60]
        if payload.get("picture"):
            picture = str(payload["picture"])
    else:
        _fail(f"google:{ip}")
        raise HTTPException(401, "google_token_required")

    if not email or not EMAIL_RE.match(email):
        raise HTTPException(400, "invalid_email")
    if not name:
        name = email.split("@")[0].replace(".", " ").capitalize()[:60]

    with db() as c:
        row = c.execute("SELECT id, name, email, picture FROM users WHERE email = ?", (email,)).fetchone()
        if row:
            uid, user_name, user_email, existing_pic = row
            updates = []
            params: list[Any] = []
            if name and not user_name:
                updates.append("name = ?")
                params.append(name)
                user_name = name
            if picture and picture != existing_pic:
                updates.append("picture = ?")
                params.append(picture)
            elif not picture and existing_pic:
                picture = existing_pic
            if updates:
                params.append(uid)
                c.execute(f"UPDATE users SET {', '.join(updates)} WHERE id = ?", tuple(params))
        else:
            cur = c.execute(
                "INSERT INTO users(name, email, salt, pw, created, picture) VALUES(?, ?, '', '', ?, ?)",
                (name, email, time.time(), picture)
            )
            uid = cast(int, cur.lastrowid)
            user_name = name
            user_email = email

    token = _new_session(uid)
    return {
        "token": token,
        "user": {"id": uid, "name": user_name, "email": user_email, "picture": picture},
    }


@router.post("/firebase-phone")
def firebase_phone_auth(b: FirebasePhoneAuthIn, request: Request) -> dict[str, Any]:
    """Verify a Firebase phone ID token server-side and issue a NyayaSahayak session token."""
    ip = _client_ip(request)
    if _blocked(f"fb_phone:{ip}"):
        raise HTTPException(429, "too_many")

    fb_api_key = os.getenv("FIREBASE_WEB_API_KEY", "").strip()
    if not fb_api_key:
        raise HTTPException(503, "firebase_not_configured")
    if not b.id_token:
        _fail(f"fb_phone:{ip}")
        raise HTTPException(401, "firebase_token_required")

    try:
        req = urllib.request.Request(
            f"https://identitytoolkit.googleapis.com/v1/accounts:lookup?key={urllib.parse.quote(fb_api_key)}",
            data=json.dumps({"idToken": b.id_token}).encode("utf-8"),
            headers={"Content-Type": "application/json", "User-Agent": "NyayaSahayak-App"},
        )
        with urllib.request.urlopen(req, timeout=8) as resp:
            if resp.status != 200:
                raise HTTPException(401, "invalid_firebase_token")
            data = json.loads(resp.read().decode("utf-8"))
        users = data.get("users") or []
        verified_phone = _clean_phone(str(users[0].get("phoneNumber", ""))) if users else ""
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(401, "invalid_firebase_token")

    if not verified_phone or not PHONE_RE.match(verified_phone):
        raise HTTPException(401, "invalid_firebase_token")

    cand_name = (b.name or "").strip()[:60] or f"Citizen {verified_phone[-4:]}"
    pseudo_email = f"{verified_phone.replace('+', '')}@phone.nyayasahayak.app"

    with db() as c:
        user_row = c.execute("SELECT id, name, email, phone FROM users WHERE phone = ?", (verified_phone,)).fetchone()
        if user_row:
            uid, user_name, user_email, _ = user_row
            if cand_name and not user_name:
                user_name = cand_name
                c.execute("UPDATE users SET name = ? WHERE id = ?", (user_name, uid))
        else:
            cur = c.execute(
                "INSERT INTO users(name, email, phone, salt, pw, created) VALUES(?, ?, ?, '', '', ?)",
                (cand_name, pseudo_email, verified_phone, time.time())
            )
            uid = cast(int, cur.lastrowid)
            user_name = cand_name
            user_email = pseudo_email

    token = _new_session(uid)
    return {
        "token": token,
        "user": {"id": uid, "name": user_name, "email": user_email, "phone": verified_phone},
    }


@router.get("/me")
def me(authorization: str | None = Header(default=None)) -> dict[str, Any]:
    """Return the authenticated user profile for a valid Bearer session token."""
    user = user_from_header(authorization)
    if not user:
        raise HTTPException(401, "unauthorized")
    return {"user": user}


@router.post("/logout")
def logout(authorization: str | None = Header(default=None)) -> dict[str, bool]:
    """Invalidate the caller's session token by deleting its hash from SQLite."""
    if authorization and authorization.lower().startswith("bearer "):
        th = hashlib.sha256(
            authorization[7:].strip().encode("utf-8")).hexdigest()
        with db() as c:
            c.execute("DELETE FROM sessions WHERE token_hash = ?", (th,))
    return {"ok": True}
