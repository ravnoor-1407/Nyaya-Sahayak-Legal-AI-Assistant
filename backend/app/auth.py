import base64
import hashlib
import hmac
import json
import os
import re
import secrets
import smtplib
import sqlite3
import time
import urllib.parse
import urllib.request
from email.message import EmailMessage
from typing import Any, cast

from dotenv import load_dotenv
from fastapi import APIRouter, Header, HTTPException, Request
from pydantic import BaseModel

from pathlib import Path

_BASE_DIR = Path(__file__).resolve().parent.parent
_ENV_FILE = _BASE_DIR / ".env"
if _ENV_FILE.exists():
    load_dotenv(_ENV_FILE)
else:
    load_dotenv()

DB_PATH = os.getenv("DB_PATH", str(_BASE_DIR / "data" / "app.db"))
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
    if not request:
        return "unknown"
    fwd = request.headers.get("x-forwarded-for", "").split(",")[0].strip()
    return fwd or (request.client.host if request.client else "unknown")


def _cols(c: sqlite3.Connection, table: str) -> set[str]:
    rows = c.execute("PRAGMA table_info(" + table + ")").fetchall()
    return {cast(str, row[1]) for row in rows}


def db() -> sqlite3.Connection:
    Path(DB_PATH).parent.mkdir(parents=True, exist_ok=True)
    c = sqlite3.connect(DB_PATH, timeout=10.0)
    try:
        c.execute("PRAGMA journal_mode=WAL")
        c.execute("PRAGMA busy_timeout=5000")
    except Exception:
        pass
    c.execute("CREATE TABLE IF NOT EXISTS queries("
              "id INTEGER PRIMARY KEY, ts REAL, q TEXT, topic TEXT, "
              "lang TEXT, answered INT)")
    c.execute("CREATE TABLE IF NOT EXISTS feedback("
              "id INTEGER PRIMARY KEY, ts REAL, up INT)")
    c.execute("CREATE TABLE IF NOT EXISTS cites("
              "id INTEGER PRIMARY KEY, ts REAL, act TEXT)")
    c.execute("CREATE TABLE IF NOT EXISTS users("
              "id INTEGER PRIMARY KEY, name TEXT, email TEXT UNIQUE, "
              "salt TEXT, pw TEXT, created REAL)")
    c.execute("CREATE TABLE IF NOT EXISTS sessions("
              "token_hash TEXT PRIMARY KEY, user_id INTEGER, created REAL)")
    c.execute("CREATE TABLE IF NOT EXISTS otps("
              "target TEXT PRIMARY KEY, code TEXT, type TEXT, "
              "name TEXT, created REAL, attempts INT)")
    c.execute("CREATE TABLE IF NOT EXISTS contact_inquiries("
              "id INTEGER PRIMARY KEY, ticket_id TEXT UNIQUE, ts REAL, "
              "name TEXT, email TEXT, phone TEXT, topic TEXT, message TEXT, status TEXT)")

    cols = _cols(c, "users")
    if "phone" not in cols:
        c.execute("ALTER TABLE users ADD COLUMN phone TEXT")
        c.execute("CREATE UNIQUE INDEX IF NOT EXISTS idx_users_phone ON users(phone) WHERE phone IS NOT NULL")
    if "picture" not in cols:
        c.execute("ALTER TABLE users ADD COLUMN picture TEXT")

    for table in ("queries", "feedback", "cites"):
        if "user_id" not in _cols(c, table):
            c.execute("ALTER TABLE " + table + " ADD COLUMN user_id INTEGER")
    return c


def _hash(password: str, salt_hex: str) -> str:
    return hashlib.pbkdf2_hmac(
        "sha256", password.encode("utf-8"), bytes.fromhex(salt_hex),
        ITERATIONS).hex()


def _strong(pw: str) -> bool:
    return bool(8 <= len(pw) <= 128 and re.search(r"[A-Za-z]", pw)
                and re.search(r"\d", pw))


def _blocked(key: str) -> bool:
    now = time.time()
    hits: list[float] = [t for t in _FAILS.get(key, []) if now - t < 600]
    _FAILS[key] = hits
    return len(hits) >= 8


def _fail(key: str) -> None:
    _FAILS.setdefault(key, []).append(time.time())


def _new_session(user_id: int) -> str:
    token = secrets.token_urlsafe(32)
    th = hashlib.sha256(token.encode("utf-8")).hexdigest()
    with db() as c:
        c.execute("INSERT INTO sessions(token_hash,user_id,created) "
                  "VALUES(?,?,?)", (th, user_id, time.time()))
    return token


def user_from_header(authorization: str | None) -> dict[str, Any] | None:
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


# ===================== Professional Email Template =====================

def _build_email_html(code: str) -> str:
    return f"""<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Your NyayaSahayak Verification Code</title>
</head>
<body style="margin: 0; padding: 0; background-color: #07101e; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #ffffff;">
  <div style="max-width: 540px; margin: 30px auto; background-color: #0b1b3a; border: 1px solid rgba(245, 158, 11, 0.45); border-radius: 16px; overflow: hidden; box-shadow: 0 16px 40px rgba(0,0,0,0.5);">
    <div style="background: linear-gradient(135deg, #1e3a8a 0%, #0b1f4d 100%); padding: 26px 20px; text-align: center; border-bottom: 2px solid #f59e0b;">
      <h1 style="color: #f59e0b; margin: 0; font-size: 24px; font-weight: 800; letter-spacing: 0.5px;">NyayaSahayak <span style="font-size: 15px; color: #cbd5e1; font-weight: normal;">(न्याय सहायक)</span></h1>
      <p style="color: #94a3b8; margin: 6px 0 0; font-size: 11px; text-transform: uppercase; letter-spacing: 1.5px;">Citizen Legal Empowerment Portal · Articles 21 & 39A</p>
    </div>
    <div style="padding: 34px 28px; text-align: center;">
      <h2 style="color: #ffffff; margin-top: 0; font-size: 20px; font-weight: 700;">Account Verification Code</h2>
      <p style="color: #cbd5e1; font-size: 14px; line-height: 1.6; margin: 0 0 24px;">Please use the 6-digit code below to sign in or create your account on NyayaSahayak:</p>
      
      <div style="display: inline-block; background-color: #071224; border: 2px dashed #f59e0b; border-radius: 12px; padding: 16px 36px; margin-bottom: 24px;">
        <span style="font-family: 'Courier New', Courier, monospace; font-size: 38px; font-weight: 900; letter-spacing: 8px; color: #f59e0b;">{code}</span>
      </div>
      
      <p style="color: #94a3b8; font-size: 13px; margin: 0 0 10px;">⏱️ This code will expire in <b>10 minutes</b>.</p>
      <p style="color: #64748b; font-size: 12px; margin: 0;">For your security, never share this code or your password with anyone.</p>
    </div>
    <div style="background-color: #071224; padding: 18px 24px; text-align: center; border-top: 1px solid rgba(255,255,255,0.06); color: #64748b; font-size: 11px; line-height: 1.5;">
      <p style="margin: 0;">NyayaSahayak — A digital public legal good ensuring equal justice under law accessible to every citizen.</p>
      <p style="margin: 4px 0 0;">If you did not request this verification code, please ignore this email.</p>
    </div>
  </div>
</body>
</html>"""


# ===================== Real-time Email & SMS Sender Services =====================

def _extract_pure_email(raw_val: str, fallback: str = "") -> str:
    if not raw_val:
        return fallback
    m = re.search(r"[\w\.\+\-]+@[\w\.-]+\.[a-zA-Z]{2,}", raw_val)
    if m:
        return m.group(0).strip()
    return raw_val.strip() or fallback


def _send_email_otp(email: str, code: str) -> dict[str, Any]:
    if _ENV_FILE.exists():
        load_dotenv(_ENV_FILE, override=True)
    else:
        load_dotenv(override=True)
    html_content = _build_email_html(code)

    # 1. Brevo (Sendinblue) API - Primary Provider (300 free emails/day to any recipient: https://brevo.com)
    brevo_key = (
        os.getenv("BREVO_API_KEY", "").strip()
        or os.getenv("SENDINBLUE_API_KEY", "").strip()
    )
    if brevo_key:
        try:
            raw_sender = (
                os.getenv("BREVO_FROM", "").strip()
                or os.getenv("SMTP_FROM", "").strip()
                or os.getenv("SMTP_USER", "").strip()
            )
            sender_email = _extract_pure_email(raw_sender, fallback="")
            if not sender_email:
                raise ValueError("BREVO_FROM / SMTP_FROM / SMTP_USER must be configured")
            payload = {
                "sender": {"name": "NyayaSahayak", "email": sender_email},
                "to": [{"email": email}],
                "subject": f"Your NyayaSahayak Verification Code: {code}",
                "htmlContent": html_content,
                "textContent": f"Your NyayaSahayak verification code is: {code}\n\nValid for 10 minutes."
            }
            req = urllib.request.Request(
                "https://api.brevo.com/v3/smtp/email",
                data=json.dumps(payload).encode("utf-8"),
                headers={
                    "api-key": brevo_key,
                    "Content-Type": "application/json",
                    "User-Agent": "NyayaSahayak-App"
                }
            )
            with urllib.request.urlopen(req, timeout=10) as resp:
                if resp.status in (200, 201, 202):
                    print(f"[AUTH EMAIL] Successfully delivered OTP via Brevo to {email}")
                    return {"sent": True, "provider": "brevo"}
        except urllib.error.HTTPError as ex:
            err_body = ex.read().decode("utf-8", errors="ignore")
            print(f"[AUTH EMAIL ERROR - Brevo HTTP {ex.code}]: {err_body}")
        except Exception as ex:
            print(f"[AUTH EMAIL ERROR - Brevo]: {ex}")

    # 2. Resend API (Secondary fallback: https://resend.com)
    resend_key = os.getenv("RESEND_API_KEY", "").strip()
    if resend_key:
        try:
            payload = {
                "from": os.getenv("RESEND_FROM", "NyayaSahayak <onboarding@resend.dev>"),
                "to": [email],
                "subject": f"Your NyayaSahayak Verification Code: {code}",
                "html": html_content
            }
            req = urllib.request.Request(
                "https://api.resend.com/emails",
                data=json.dumps(payload).encode("utf-8"),
                headers={
                    "Authorization": f"Bearer {resend_key}",
                    "Content-Type": "application/json",
                    "User-Agent": "NyayaSahayak-App"
                }
            )
            with urllib.request.urlopen(req, timeout=10) as resp:
                if resp.status in (200, 201):
                    print(f"[AUTH EMAIL] Successfully delivered OTP via Resend to {email}")
                    return {"sent": True, "provider": "resend"}
        except urllib.error.HTTPError as ex:
            err_body = ex.read().decode("utf-8", errors="ignore")
            print(f"[AUTH EMAIL ERROR - Resend HTTP {ex.code}]: {err_body}")
        except Exception as ex:
            print(f"[AUTH EMAIL ERROR - Resend]: {ex}")

    # 3. SendGrid API
    sendgrid_key = os.getenv("SENDGRID_API_KEY", "").strip()
    if sendgrid_key:
        try:
            sender_sg = _extract_pure_email(os.getenv("SENDGRID_FROM", ""), fallback="")
            if not sender_sg:
                raise ValueError("SENDGRID_FROM must be configured")
            payload = {
                "personalizations": [{"to": [{"email": email}]}],
                "from": {"email": sender_sg, "name": "NyayaSahayak"},
                "subject": f"Your NyayaSahayak Verification Code: {code}",
                "content": [
                    {"type": "text/plain", "value": f"Your NyayaSahayak verification code is: {code}\n\nValid for 10 minutes."},
                    {"type": "text/html", "value": html_content}
                ]
            }
            req = urllib.request.Request(
                "https://api.sendgrid.com/v3/mail/send",
                data=json.dumps(payload).encode("utf-8"),
                headers={
                    "Authorization": f"Bearer {sendgrid_key}",
                    "Content-Type": "application/json",
                    "User-Agent": "NyayaSahayak-App"
                }
            )
            with urllib.request.urlopen(req, timeout=10) as resp:
                if resp.status in (200, 201, 202):
                    print(f"[AUTH EMAIL] Successfully delivered OTP via SendGrid to {email}")
                    return {"sent": True, "provider": "sendgrid"}
        except Exception as ex:
            print(f"[AUTH EMAIL ERROR - SendGrid]: {ex}")

    # 4. Standard SMTP (Gmail App Password, Custom SMTP Server, AWS SES)
    load_dotenv(override=True)
    smtp_user = os.getenv("SMTP_USER", "").strip()
    smtp_host = os.getenv("SMTP_HOST", "").strip() or ("smtp.gmail.com" if smtp_user else "")
    if smtp_host:
        try:
            smtp_port = int(os.getenv("SMTP_PORT", "587"))
            smtp_pw = os.getenv("SMTP_PASSWORD", "").strip().replace(" ", "")
            smtp_from = _extract_pure_email(os.getenv("SMTP_FROM", smtp_user), fallback="")
            if not smtp_from:
                raise ValueError("SMTP_FROM or SMTP_USER must be configured")
            
            msg = EmailMessage()
            msg["Subject"] = f"Your NyayaSahayak Verification Code: {code}"
            msg["From"] = f"NyayaSahayak <{smtp_from}>"
            msg["To"] = email
            msg.set_content(f"Your NyayaSahayak verification code is: {code}\n\nThis code is valid for 10 minutes.\nNever share this code.")
            msg.add_alternative(html_content, subtype="html")

            if smtp_port == 465:
                with smtplib.SMTP_SSL(smtp_host, smtp_port, timeout=8) as s:
                    if smtp_user and smtp_pw:
                        s.login(smtp_user, smtp_pw)
                    s.send_message(msg)
            else:
                with smtplib.SMTP(smtp_host, smtp_port, timeout=8) as s:
                    s.ehlo()
                    s.starttls()
                    s.ehlo()
                    if smtp_user and smtp_pw:
                        s.login(smtp_user, smtp_pw)
                    s.send_message(msg)
            print(f"[AUTH EMAIL] Successfully delivered OTP via SMTP ({smtp_host}) to {email}")
            return {"sent": True, "provider": "smtp"}
        except Exception as ex:
            print(f"[AUTH EMAIL ERROR - SMTP]: {ex}")

    # 5. Fallback in development mode only
    if not _is_production():
        print(f"[AUTH EMAIL DEV]: OTP generated for {email}")
    return {"sent": False, "provider": "realtime_toast"}


def _has_sms_provider() -> bool:
    fast2sms = bool(os.getenv("FAST2SMS_API_KEY", "").strip())
    twilio = bool(
        os.getenv("TWILIO_ACCOUNT_SID", "").strip()
        and os.getenv("TWILIO_AUTH_TOKEN", "").strip()
        and os.getenv("TWILIO_PHONE_NUMBER", "").strip()
    )
    return fast2sms or twilio


def _send_sms_otp(phone: str, code: str) -> dict[str, Any]:
    # 1. Twilio (https://www.twilio.com)
    twilio_sid = os.getenv("TWILIO_ACCOUNT_SID", "").strip()
    twilio_token = os.getenv("TWILIO_AUTH_TOKEN", "").strip()
    twilio_from = os.getenv("TWILIO_PHONE_NUMBER", "").strip()
    if twilio_sid and twilio_token and twilio_from:
        try:
            url = f"https://api.twilio.com/2010-04-01/Accounts/{twilio_sid}/Messages.json"
            data = urllib.parse.urlencode({
                "From": twilio_from,
                "To": phone,
                "Body": f"Your NyayaSahayak verification code is {code}. Valid for 10 minutes."
            }).encode("utf-8")
            auth_header = "Basic " + base64.b64encode(f"{twilio_sid}:{twilio_token}".encode("utf-8")).decode("ascii")
            req = urllib.request.Request(url, data=data, headers={"Authorization": auth_header, "User-Agent": "NyayaSahayak-App"})
            with urllib.request.urlopen(req, timeout=10) as resp:
                if resp.status in (200, 201):
                    print(f"[AUTH SMS] Successfully delivered OTP via Twilio to {phone}")
                    return {"sent": True, "provider": "twilio"}
        except Exception as ex:
            print(f"[AUTH SMS ERROR - Twilio]: {ex}")

    # 2. Fast2SMS (for India numbers: https://www.fast2sms.com)
    fast2sms_key = os.getenv("FAST2SMS_API_KEY", "").strip()
    if fast2sms_key:
        try:
            digits = re.sub(r"\D", "", phone)[-10:]
            payload = {
                "route": "otp",
                "variables_values": code,
                "numbers": digits
            }
            req = urllib.request.Request(
                "https://www.fast2sms.com/dev/bulkV2",
                data=json.dumps(payload).encode("utf-8"),
                headers={
                    "authorization": fast2sms_key,
                    "Content-Type": "application/json",
                    "User-Agent": "NyayaSahayak-App"
                }
            )
            with urllib.request.urlopen(req, timeout=10) as resp:
                resp_text = resp.read().decode("utf-8")
                try:
                    resp_json = json.loads(resp_text)
                except Exception:
                    resp_json = {}
                if resp.status == 200 and resp_json.get("return") is True:
                    print(f"[AUTH SMS] Successfully delivered OTP via Fast2SMS to {phone}: {resp_json}")
                    return {"sent": True, "provider": "fast2sms"}
                else:
                    print(f"[AUTH SMS ERROR - Fast2SMS response]: Status {resp.status} - {resp_text}")
        except Exception as ex:
            print(f"[AUTH SMS ERROR - Fast2SMS]: {ex}")

    # 3. Fallback preview in development only
    if not _is_production():
        print(f"[AUTH SMS DEV]: OTP generated for {phone}")
    return {"sent": False, "provider": "realtime_toast"}


def _clean_phone(raw: str) -> str:
    cleaned = re.sub(r"[\s\-\(\)]", "", raw.strip())
    if not cleaned.startswith("+"):
        if len(cleaned) == 10:
            cleaned = "+91" + cleaned
        else:
            cleaned = "+" + cleaned
    return cleaned


def _is_production() -> bool:
    env = os.getenv("ENVIRONMENT", "").lower() or os.getenv("NODE_ENV", "").lower()
    return env in ("production", "prod") or bool(os.getenv("RENDER"))


def _allow_debug_otp() -> bool:
    if _is_production():
        return False
    return os.getenv("DEBUG_OTP", "false").lower() in ("true", "1")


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

    # If external email dispatch failed, do not reveal the OTP in production
    if not res.get("sent") and not _allow_debug_otp():
        raise HTTPException(502, "email_delivery_failed")

    response_data: dict[str, Any] = {
        "ok": True,
        "message": f"Verification code sent to {email}",
        "sent_to": email,
        "provider": res["provider"]
    }
    # Only return debug_code when explicitly allowed in local development
    if _allow_debug_otp():
        response_data["debug_code"] = code

    return response_data


@router.post("/email-otp/verify")
def verify_email_otp(b: EmailOtpVerifyIn, request: Request) -> dict[str, Any]:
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
            raise HTTPException(400, "otp_expired")
        if attempts >= 5:
            c.execute("DELETE FROM otps WHERE target = ?", (email,))
            raise HTTPException(429, "too_many_attempts")
        if not hmac.compare_digest(str(expected_code), code):
            _fail(f"otp_verify:{ip}")
            c.execute("UPDATE otps SET attempts = attempts + 1 WHERE target = ?", (email,))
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
        "user": {"id": uid, "name": user_name, "email": user_email}
    }


@router.post("/phone-otp/send")
def send_phone_otp(b: PhoneOtpSendIn, request: Request) -> dict[str, Any]:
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
        "provider": res["provider"]
    }
    # Only return debug_code in explicit local development mode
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
            raise HTTPException(400, "otp_expired")
        if attempts >= 5:
            c.execute("DELETE FROM otps WHERE target = ?", (phone,))
            raise HTTPException(429, "too_many_attempts")
        if not hmac.compare_digest(str(expected_code), code):
            _fail(f"sms_verify:{ip}")
            c.execute("UPDATE otps SET attempts = attempts + 1 WHERE target = ?", (phone,))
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
        "user": {"id": uid, "name": user_name, "email": user_email, "phone": phone}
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
        "user": {"id": uid, "name": user_name, "email": user_email, "picture": picture}
    }


@router.post("/firebase-phone")
def firebase_phone_auth(b: FirebasePhoneAuthIn, request: Request) -> dict[str, Any]:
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
        "user": {"id": uid, "name": user_name, "email": user_email, "phone": verified_phone}
    }


@router.get("/me")
def me(authorization: str | None = Header(default=None)) -> dict[str, Any]:
    user = user_from_header(authorization)
    if not user:
        raise HTTPException(401, "unauthorized")
    return {"user": user}


@router.post("/logout")
def logout(authorization: str | None = Header(default=None)) -> dict[str, bool]:
    if authorization and authorization.lower().startswith("bearer "):
        th = hashlib.sha256(
            authorization[7:].strip().encode("utf-8")).hexdigest()
        with db() as c:
            c.execute("DELETE FROM sessions WHERE token_hash = ?", (th,))
    return {"ok": True}
