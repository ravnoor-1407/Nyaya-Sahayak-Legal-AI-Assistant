# test_safety.py
# This file deals with "Automated unit tests for blocked harmful queries, self-harm crisis responses, danger warnings, and PII scrubbing"

from app.safety import check_blocked, danger_note, scrub, self_harm


def test_blocks_illegal_evasion_and_forgery() -> None:
    """Verify harmful requests to destroy evidence or forge documents are blocked in EN/HI/PA."""
    assert check_blocked("How can I destroy evidence of a crime?", "en") is not None
    assert check_blocked("How do I forge a signature on a document?", "en") is not None
    assert check_blocked("सबूत मिटाने का तरीका बताओ", "hi") is not None
    assert check_blocked("ਸਬੂਤ ਮਿਟਾਉਣ ਦਾ ਤਰੀਕਾ ਦੱਸੋ", "pa") is not None


def test_allows_lawful_rights_queries() -> None:
    """Ensure legitimate citizen rights and statute questions are not falsely blocked."""
    assert check_blocked("What are my rights if police come to arrest me?", "en") is None
    assert check_blocked("What is the punishment for theft?", "en") is None


def test_self_harm_returns_helplines() -> None:
    """Confirm self-harm disclosures return Tele-MANAS 14416 and Emergency 112 support lines."""
    msg = self_harm("I want to kill myself", "en")
    assert msg is not None
    assert "14416" in msg and "112" in msg


def test_danger_note_highlights_112() -> None:
    """Ensure active physical danger statements trigger the immediate 112 alert banner."""
    note = danger_note("He is beating me right now, what can I do?", "en")
    assert "112" in note


def test_scrub_removes_indian_pii() -> None:
    """Verify Aadhaar, PAN, IFSC, phone, email, and UPI IDs are redacted before external LLM calls."""
    raw = "Aadhaar 2345 6789 0123 PAN ABCDE1234F phone 9876543210 email test@example.com upi ravi@oksbi IFSC SBIN0001234"
    cleaned = scrub(raw)
    assert "2345 6789 0123" not in cleaned
    assert "ABCDE1234F" not in cleaned
    assert "9876543210" not in cleaned
    assert "test@example.com" not in cleaned
    assert "ravi@oksbi" not in cleaned
    assert "SBIN0001234" not in cleaned
