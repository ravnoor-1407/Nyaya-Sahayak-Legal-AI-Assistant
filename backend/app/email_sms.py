# email_sms.py
# This file deals with "OTP email and SMS delivery providers, HTML email templates, and environment safety guards"

import base64
import json
import os
import re
import smtplib
import urllib.error
import urllib.parse
import urllib.request
from email.message import EmailMessage
from typing import Any

from dotenv import load_dotenv

from .db import ENV_FILE


def is_production() -> bool:
    """Return True when running in production or on Render to disable development OTP fallbacks."""
    env = os.getenv("ENVIRONMENT", "").lower() or os.getenv("NODE_ENV", "").lower()
    return env in ("production", "prod") or bool(os.getenv("RENDER"))


def allow_debug_otp() -> bool:
    """Allow returning debug_code only in non-production environments when DEBUG_OTP=true."""
    if is_production():
        return False
    return os.getenv("DEBUG_OTP", "false").lower() in ("true", "1")


def clean_phone(raw: str) -> str:
    """Normalize an Indian or international phone number into E.164 format."""
    cleaned = re.sub(r"[\s\-\(\)]", "", raw.strip())
    if not cleaned.startswith("+"):
        if len(cleaned) == 10:
            cleaned = "+91" + cleaned
        else:
            cleaned = "+" + cleaned
    return cleaned


def extract_pure_email(raw_val: str, fallback: str = "") -> str:
    """Extract a bare email address from values such as 'Name <user@domain.com>'."""
    if not raw_val:
        return fallback
    m = re.search(r"[\w\.\+\-]+@[\w\.-]+\.[a-zA-Z]{2,}", raw_val)
    if m:
        return m.group(0).strip()
    return raw_val.strip() or fallback


def build_email_html(code: str) -> str:
    """Render the branded HTML email template containing the 6-digit OTP verification code."""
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


def send_email_otp(email: str, code: str) -> dict[str, Any]:
    """Dispatch a 6-digit email OTP using Brevo, Resend, SendGrid, or SMTP in priority order."""
    if ENV_FILE.exists():
        load_dotenv(ENV_FILE, override=True)
    else:
        load_dotenv(override=True)
    html_content = build_email_html(code)

    # 1. Brevo (Sendinblue) API - Primary Provider (300 free emails/day)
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
            sender_email = extract_pure_email(raw_sender, fallback="")
            if not sender_email:
                raise ValueError("BREVO_FROM / SMTP_FROM / SMTP_USER must be configured")
            payload = {
                "sender": {"name": "NyayaSahayak", "email": sender_email},
                "to": [{"email": email}],
                "subject": f"Your NyayaSahayak Verification Code: {code}",
                "htmlContent": html_content,
                "textContent": f"Your NyayaSahayak verification code is: {code}\n\nValid for 10 minutes.",
            }
            req = urllib.request.Request(
                "https://api.brevo.com/v3/smtp/email",
                data=json.dumps(payload).encode("utf-8"),
                headers={
                    "api-key": brevo_key,
                    "Content-Type": "application/json",
                    "User-Agent": "NyayaSahayak-App",
                },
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

    # 2. Resend API (Secondary fallback)
    resend_key = os.getenv("RESEND_API_KEY", "").strip()
    if resend_key:
        try:
            payload = {
                "from": os.getenv("RESEND_FROM", "NyayaSahayak <onboarding@resend.dev>"),
                "to": [email],
                "subject": f"Your NyayaSahayak Verification Code: {code}",
                "html": html_content,
            }
            req = urllib.request.Request(
                "https://api.resend.com/emails",
                data=json.dumps(payload).encode("utf-8"),
                headers={
                    "Authorization": f"Bearer {resend_key}",
                    "Content-Type": "application/json",
                    "User-Agent": "NyayaSahayak-App",
                },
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
            sender_sg = extract_pure_email(os.getenv("SENDGRID_FROM", ""), fallback="")
            if not sender_sg:
                raise ValueError("SENDGRID_FROM must be configured")
            payload = {
                "personalizations": [{"to": [{"email": email}]}],
                "from": {"email": sender_sg, "name": "NyayaSahayak"},
                "subject": f"Your NyayaSahayak Verification Code: {code}",
                "content": [
                    {"type": "text/plain", "value": f"Your NyayaSahayak verification code is: {code}\n\nValid for 10 minutes."},
                    {"type": "text/html", "value": html_content},
                ],
            }
            req = urllib.request.Request(
                "https://api.sendgrid.com/v3/mail/send",
                data=json.dumps(payload).encode("utf-8"),
                headers={
                    "Authorization": f"Bearer {sendgrid_key}",
                    "Content-Type": "application/json",
                    "User-Agent": "NyayaSahayak-App",
                },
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
            smtp_from = extract_pure_email(os.getenv("SMTP_FROM", smtp_user), fallback="")
            if not smtp_from:
                raise ValueError("SMTP_FROM or SMTP_USER must be configured")

            msg = EmailMessage()
            msg["Subject"] = f"Your NyayaSahayak Verification Code: {code}"
            msg["From"] = f"NyayaSahayak <{smtp_from}>"
            msg["To"] = email
            msg.set_content(
                f"Your NyayaSahayak verification code is: {code}\n\n"
                "This code is valid for 10 minutes.\nNever share this code."
            )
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
    if not is_production():
        print(f"[AUTH EMAIL DEV]: OTP generated for {email}")
    return {"sent": False, "provider": "realtime_toast"}


def has_sms_provider() -> bool:
    """Check whether either Fast2SMS or Twilio credentials are configured in the environment."""
    fast2sms = bool(os.getenv("FAST2SMS_API_KEY", "").strip())
    twilio = bool(
        os.getenv("TWILIO_ACCOUNT_SID", "").strip()
        and os.getenv("TWILIO_AUTH_TOKEN", "").strip()
        and os.getenv("TWILIO_PHONE_NUMBER", "").strip()
    )
    return fast2sms or twilio


def send_sms_otp(phone: str, code: str) -> dict[str, Any]:
    """Dispatch a 6-digit SMS OTP via Twilio or Fast2SMS."""
    # 1. Twilio
    twilio_sid = os.getenv("TWILIO_ACCOUNT_SID", "").strip()
    twilio_token = os.getenv("TWILIO_AUTH_TOKEN", "").strip()
    twilio_from = os.getenv("TWILIO_PHONE_NUMBER", "").strip()
    if twilio_sid and twilio_token and twilio_from:
        try:
            url = f"https://api.twilio.com/2010-04-01/Accounts/{twilio_sid}/Messages.json"
            data = urllib.parse.urlencode({
                "From": twilio_from,
                "To": phone,
                "Body": f"Your NyayaSahayak verification code is {code}. Valid for 10 minutes.",
            }).encode("utf-8")
            auth_header = "Basic " + base64.b64encode(f"{twilio_sid}:{twilio_token}".encode("utf-8")).decode("ascii")
            req = urllib.request.Request(
                url,
                data=data,
                headers={"Authorization": auth_header, "User-Agent": "NyayaSahayak-App"},
            )
            with urllib.request.urlopen(req, timeout=10) as resp:
                if resp.status in (200, 201):
                    print(f"[AUTH SMS] Successfully delivered OTP via Twilio to {phone}")
                    return {"sent": True, "provider": "twilio"}
        except Exception as ex:
            print(f"[AUTH SMS ERROR - Twilio]: {ex}")

    # 2. Fast2SMS (for Indian numbers)
    fast2sms_key = os.getenv("FAST2SMS_API_KEY", "").strip()
    if fast2sms_key:
        try:
            digits = re.sub(r"\D", "", phone)[-10:]
            payload = {
                "route": "otp",
                "variables_values": code,
                "numbers": digits,
            }
            req = urllib.request.Request(
                "https://www.fast2sms.com/dev/bulkV2",
                data=json.dumps(payload).encode("utf-8"),
                headers={
                    "authorization": fast2sms_key,
                    "Content-Type": "application/json",
                    "User-Agent": "NyayaSahayak-App",
                },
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
                print(f"[AUTH SMS ERROR - Fast2SMS response]: Status {resp.status} - {resp_text}")
        except Exception as ex:
            print(f"[AUTH SMS ERROR - Fast2SMS]: {ex}")

    # 3. Fallback preview in development only
    if not is_production():
        print(f"[AUTH SMS DEV]: OTP generated for {phone}")
    return {"sent": False, "provider": "realtime_toast"}
