# contact_routes.py
# This file deals with "Citizen contact and grievance desk inquiry validation and ticket persistence"

import re
import secrets
import time
from typing import Any

from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel

from ..auth import db
from ..core import check_rate_limit
from ..observability import capture_exception

router = APIRouter()


class ContactInquiry(BaseModel):
    name: str
    email: str
    phone: str = ""
    topic: str
    message: str


@router.post("/api/contact")
def submit_contact(req: ContactInquiry, request: Request) -> dict[str, Any]:
    """Validate and store a citizen grievance/contact inquiry, returning a unique tracking ticket ID."""
    check_rate_limit(request, "contact", max_hits=10, window_s=60)
    name = req.name.strip()
    email = req.email.strip()
    msg = req.message.strip()
    phone = req.phone.strip()
    topic = req.topic.strip()

    if len(name) < 2:
        raise HTTPException(status_code=400, detail="Name must be at least 2 characters.")
    if not re.match(r"^[^@\s]+@[^@\s]+\.[^@\s]{2,}$", email):
        raise HTTPException(status_code=400, detail="Please enter a valid email address.")
    if len(msg) < 10:
        raise HTTPException(status_code=400, detail="Message must be at least 10 characters.")

    ticket_id = f"NYA-{time.strftime('%Y')}-{secrets.token_hex(2).upper()}"
    now = time.time()
    try:
        conn = db()
        conn.execute(
            "INSERT INTO contact_inquiries (ticket_id, ts, name, email, phone, topic, message, status) "
            "VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
            (ticket_id, now, name, email, phone, topic, msg, "received"),
        )
        conn.commit()
        conn.close()
    except Exception as e:
        capture_exception(e, {"route": "/api/contact"})
        raise HTTPException(status_code=500, detail="Could not save inquiry. Please retry or email directly.")

    return {
        "ok": True,
        "ticket_id": ticket_id,
        "message": "Inquiry successfully registered with NyayaSahayak Grievance Desk.",
        "timestamp": now,
    }
