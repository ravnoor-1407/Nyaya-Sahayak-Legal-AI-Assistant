# test_languages.py
# This file deals with "Automated unit tests for all 13 prominent Indian languages, script detection, NOT_FOUND coverage, and offline glossary fallback"

import pytest

from app.languages import LANGS, NOT_FOUND, _glossary_translate, detect_script


def test_all_13_languages_registered() -> None:
    """Confirm all 13 prominent Indian languages are present with localized NOT_FOUND fallbacks."""
    expected = {"en", "hi", "bn", "mr", "te", "ta", "gu", "kn", "ml", "pa", "or", "as", "ur"}
    assert set(LANGS.keys()) == expected
    assert set(NOT_FOUND.keys()) == expected


@pytest.mark.parametrize(
    "sample,fallback,expected",
    [
        ("What is the punishment for theft?", "en", "en"),
        ("चोरी की सज़ा क्या है?", "en", "hi"),
        ("चोरीची शिक्षा काय आहे?", "mr", "mr"),
        ("চুরির শাস্তি কী?", "en", "bn"),
        ("চুৰিৰ শাস্তি কি?", "en", "as"),
        ("ਚੋਰੀ ਦੀ ਸਜ਼ਾ ਕੀ ਹੈ?", "en", "pa"),
        ("દગો આપવાની સજા શું છે?", "en", "gu"),
        ("ଚୋରିର ଦଣ୍ଡ କଣ?", "en", "or"),
        ("திருட்டுக்கான தண்டனை என்ன?", "en", "ta"),
        ("దొంగతనానికి శిక్ష ఏమిటి?", "en", "te"),
        ("ಕಳ್ಳತನಕ್ಕೆ ಶಿಕ್ಷೆ ಏನು?", "en", "kn"),
        ("മോഷണത്തിനുള്ള ശിക്ഷ എന്താണ്?", "en", "ml"),
        ("چوری کی سزا کیا ہے؟", "en", "ur"),
    ],
)
def test_detect_script_all_13_languages(sample: str, fallback: str, expected: str) -> None:
    """Verify Unicode script detection accurately identifies every supported Indian script."""
    assert detect_script(sample, fallback=fallback) == expected


def test_glossary_fallback_translates_core_terms() -> None:
    """Ensure zero-latency offline Hindi/Punjabi glossary maps key legal words and preserves section numbers."""
    hi = _glossary_translate("चोरी BNS 303 की सज़ा")
    pa = _glossary_translate("ਚੋਰੀ ਅਤੇ ਜ਼ਮਾਨਤ 303")
    assert "theft" in hi and "303" in hi
    assert "theft" in pa and "bail" in pa and "303" in pa


def test_normalize_legal_query_handles_in_scope_and_oos(monkeypatch, tmp_path) -> None:
    """Verify query normalization maps colloquial questions to legal keywords and rejects OUT_OF_SCOPE."""
    from app import languages

    monkeypatch.setattr(languages, "CACHE_PATH", str(tmp_path / "cache.json"))
    languages._TR.clear()

    kw, ok = languages.normalize_legal_query(
        "Two men on a bike snatched my gold chain",
        generate_fn=lambda _p: "robbery snatching theft Bharatiya Nyaya Sanhita BNS",
    )
    assert ok is True and "robbery" in kw

    kw_oos, ok_oos = languages.normalize_legal_query(
        "What is the best pizza recipe?",
        generate_fn=lambda _p: "OUT_OF_SCOPE",
    )
    assert ok_oos is False and kw_oos == ""
