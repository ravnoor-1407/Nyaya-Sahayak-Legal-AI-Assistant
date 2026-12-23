# test_grounding.py
# This file deals with "Automated unit tests for exact (act, section) citation auditing and multi-turn follow-up topic anchoring"

from app.grounding import (
    act_family,
    audit_grounding,
    detect_follow_up_mode,
    find_anchor_question,
)


def test_act_family_normalization() -> None:
    """Verify statute names and abbreviations normalize into canonical family keys."""
    assert act_family("Bharatiya Nyaya Sanhita, 2023") == "bns"
    assert act_family("Bharatiya Nagarik Suraksha Sanhita, 2023") == "bnss"
    assert act_family("Constitution of India") == "constitution"
    assert act_family("Negotiable Instruments Act, 1881") == "ni"


def test_audit_grounding_exact_pair_matching() -> None:
    """Confirm citation audit catches cross-statute hallucinations and subsection mismatches."""
    sources = [
        {"act": "Bharatiya Nyaya Sanhita, 2023", "section": "303"},
        {"act": "Bharatiya Nagarik Suraksha Sanhita, 2023", "section": "35"},
    ]
    ans = (
        "Theft is covered under [Bharatiya Nyaya Sanhita, 2023 Section 303]. "
        "Police notice applies under [BNSS Section 35(3)]. "
        "Fake claim under [Bharatiya Nyaya Sanhita, 2023 Section 999]."
    )
    audit = audit_grounding(ans, sources)
    assert audit["total_citations"] == 3
    assert "BNS 303" in audit["verified_citations"]
    assert "BNSS 35(3)" in audit["verified_citations"]
    assert "BNS 999" in audit["unverified_citations"]
    assert audit["is_hallucination_free"] is False


def test_audit_grounding_clean_answer() -> None:
    """Verify a fully grounded response scores 1.0 and is marked hallucination-free."""
    sources = [{"act": "Constitution of India", "section": "21"}]
    ans = "Right to life is protected by [Constitution of India Article 21]."
    audit = audit_grounding(ans, sources)
    assert audit["grounding_score"] == 1.0
    assert audit["is_hallucination_free"] is True


def test_follow_up_detection_and_anchor_skips_chained_chips() -> None:
    """Ensure chained quick-follow-up chips still anchor back to the user's original legal question."""
    assert detect_follow_up_mode("Explain this in very simple everyday words without legal jargon.") == "simplify"
    assert detect_follow_up_mode("Give me a clear step-by-step action checklist of what I should do right now.") == "checklist"
    assert detect_follow_up_mode("Which official government portal, office, or court should I approach?") == "where_to_file"

    history = [
        {"role": "user", "text": "What are my rights if police arrest me?"},
        {"role": "assistant", "text": "Under BNSS Section 35 and Article 22..."},
        {"role": "user", "text": "Explain this in very simple everyday words without legal jargon."},
        {"role": "assistant", "text": "Simple bullets..."},
        {"role": "user", "text": "Give me a clear step-by-step action checklist of what I should do right now."},
    ]
    assert find_anchor_question(history) == "What are my rights if police arrest me?"
