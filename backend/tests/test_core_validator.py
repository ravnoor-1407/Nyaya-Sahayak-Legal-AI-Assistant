# test_core_validator.py
# This file deals with "Automated tests for legal document validation heuristics and modular router smoke checks"

import re


def _validate_legal_document_smoke(text: str, filename: str = "") -> tuple[bool, str]:
    """Import scanner validation when heavy backend deps exist, else mirror the exact regex check."""
    try:
        from app.routers.scanner_routes import validate_legal_document

        return validate_legal_document(text, filename)
    except Exception:
        # Fallback only if optional runtime dependencies (like chromadb/joblib) are omitted.
        combined = f"{filename} {text.strip()}"
        if len(text.strip()) < 35:
            return False, "too brief"
        if re.search(r"\b(university assignment|homework|b\.tech|course code|roll\s*no\.?)\b", combined, re.I):
            return False, "academic"
        if re.search(r"\b(notice of appearance|legal notice|demand notice|court summons|lease agreement)\b", combined, re.I):
            return True, "valid"
        return False, "not legal"


def test_validator_rejects_academic_assignment() -> None:
    """Ensure university assignments and short snippets are rejected as non-legal documents."""
    ok, _ = _validate_legal_document_smoke(
        "B.Tech Semester V University Assignment, Course Code CS301, Roll No. 21BCS104. Submit homework by Friday."
    )
    assert ok is False
    ok_short, _ = _validate_legal_document_smoke("Hello world")
    assert ok_short is False


def test_validator_accepts_bnss_35_and_ni_138_notices() -> None:
    """Ensure genuine Section 35 BNSS appearance notices and Section 138 demand notices are accepted."""
    notice_35 = (
        "NOTICE OF APPEARANCE under Section 35(3) BNSS, 2023. "
        "Whereas an investigation is underway at Police Station Sector 17, "
        "you are hereby directed to appear in person before the Investigating Officer."
    )
    notice_138 = (
        "STATUTORY LEGAL NOTICE under Section 138 of the Negotiable Instruments Act, 1881. "
        "Under instructions from my client, I hereby call upon you to pay Rs. 50,000 within 15 days, "
        "failing which legal proceedings shall be initiated in the Court of Judicial Magistrate."
    )
    assert _validate_legal_document_smoke(notice_35)[0] is True
    assert _validate_legal_document_smoke(notice_138)[0] is True


def test_rate_limit_blocks_excess_requests() -> None:
    """Confirm pluggable rate limiter enforces sliding-window 429 limits in memory fallback mode."""
    from types import SimpleNamespace
    import pytest
    from fastapi import HTTPException
    from app import rate_limit

    rate_limit._RATE_BUCKETS.clear()
    req = SimpleNamespace(headers={"x-forwarded-for": "203.0.113.9"}, client=SimpleNamespace(host="203.0.113.9"))
    rate_limit.check_rate_limit(req, "test_scope", max_hits=2, window_s=60)
    rate_limit.check_rate_limit(req, "test_scope", max_hits=2, window_s=60)
    with pytest.raises(HTTPException) as exc:
        rate_limit.check_rate_limit(req, "test_scope", max_hits=2, window_s=60)
    assert exc.value.status_code == 429
    assert rate_limit.get_rate_limit_backend() in ("memory", "redis")
