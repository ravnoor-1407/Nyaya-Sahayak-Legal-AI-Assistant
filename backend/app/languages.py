# languages.py
# This file deals with "Support for all 13 prominent Indian languages, script detection, offline legal glossary fallback, and cached query translation to English"

import json
import os
import re
import threading
from pathlib import Path
from typing import Any, Callable, cast

from . import llm as _llm

_BASE_DIR = Path(__file__).resolve().parent.parent
_DATA_DIR = _BASE_DIR / "data"

USE_TRANSLATE = os.getenv("USE_TRANSLATE", "1") == "1"
USE_NORMALIZE = os.getenv("USE_NORMALIZE", "1") == "1"

LANGS: dict[str, str] = {
    "en": "English",
    "hi": "Hindi",
    "bn": "Bengali",
    "mr": "Marathi",
    "te": "Telugu",
    "ta": "Tamil",
    "gu": "Gujarati",
    "kn": "Kannada",
    "ml": "Malayalam",
    "pa": "Punjabi",
    "or": "Odia",
    "as": "Assamese",
    "ur": "Urdu",
}

NOT_FOUND: dict[str, str] = {
    "en": "I couldn't find this in my legal sources. Please rephrase your "
          "question or consult a lawyer or the free legal aid helpline 15100.",
    "hi": "मुझे अपने कानूनी स्रोतों में यह जानकारी नहीं मिली। कृपया प्रश्न "
          "दोबारा लिखें या किसी वकील / निःशुल्क विधिक सहायता हेल्पलाइन "
          "15100 से संपर्क करें।",
    "pa": "ਮੈਨੂੰ ਆਪਣੇ ਕਾਨੂੰਨੀ ਸਰੋਤਾਂ ਵਿੱਚ ਇਹ ਜਾਣਕਾਰੀ ਨਹੀਂ ਮਿਲੀ। ਕਿਰਪਾ ਕਰਕੇ "
          "ਸਵਾਲ ਦੁਬਾਰਾ ਲਿਖੋ ਜਾਂ ਵਕੀਲ / ਮੁਫ਼ਤ ਕਾਨੂੰਨੀ ਸਹਾਇਤਾ ਹੈਲਪਲਾਈਨ "
          "15100 ਨਾਲ ਸੰਪਰਕ ਕਰੋ।",
    "mr": "मला माझ्या कायदेशीर स्रोतांमध्ये ही माहिती सापडली नाही. कृपया प्रश्न "
          "पुन्हा लिहा किंवा वकील / मोफत कायदेशीर मदत हेल्पलाइन 15100 वर संपर्क साधा.",
    "bn": "আমার আইনি সূত্রে এই তথ্যটি পাওয়া যায়নি। অনুগ্রহ করে প্রশ্নটি "
          "আবার লিখুন অথবা আইনজীবী / বিনামূল্যে আইনি সহায়তা হেল্পলাইন 15100-এ যোগাযোগ করুন।",
    "te": "నా చట్టపరమైన వనరులలో ఈ సమాచారం దొరకలేదు. దయచేసి ప్రశ్నను మళ్లీ రాయండి "
          "లేదా న్యాయవాది / ఉచిత న్యాయ సహాయ హెల్ప్‌లైన్ 15100 ను సంప్రదించండి.",
    "ta": "எனது சட்ட ஆதாரங்களில் இந்தத் தகவல் கிடைக்கவில்லை. கேள்வியை மீண்டும் எழுதவும் "
          "அல்லது வழக்கறிஞர் / இலவச சட்ட உதவி எண் 15100-ஐத் தொடர்பு கொள்ளவும்.",
    "gu": "મારા કાનૂની સ્ત્રોતોમાં આ માહિતી મળી નથી. કૃપા કરીને પ્રશ્ન ફરીથી લખો "
          "અથવા વકીલ / મફત કાનૂની સહાય હેલ્પલાઇન 15100 નો સંપર્ક કરો.",
    "kn": "ನನ್ನ ಕಾನೂನು ಮೂಲಗಳಲ್ಲಿ ಈ ಮಾಹಿತಿ ಸಿಗಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಪ್ರಶ್ನೆಯನ್ನು ಮತ್ತೊಮ್ಮೆ ಬರೆಯಿರಿ "
          "ಅಥವಾ ವಕೀಲರು / ಉಚಿತ ಕಾನೂನು ಸಹಾಯವಾಣಿ 15100 ಅನ್ನು ಸಂಪರ್ಕಿಸಿ.",
    "ml": "എന്റെ നിയമ സ്രോതസ്സുകളിൽ ഈ വിവരം കണ്ടെത്താനായില്ല. ദയവായി ചോദ്യം വീണ്ടും എഴുതുക "
          "അല്ലെങ്കിൽ അഭിഭാഷകനെയോ സൗജന്യ നിയമ സഹായ നമ്പർ 15100-നെയോ ബന്ധപ്പെടുക.",
    "or": "ମୋର ଆଇନଗତ ଉତ୍ସରେ ଏହି ସୂଚନା ମିଳିଲା ନାହିଁ। ଦୟାକରି ପ୍ରଶ୍ନଟି ପୁଣି ଲେଖନ୍ତୁ "
          "କିମ୍ବା ଓକିଲ / ମାଗଣା ଆଇନ ସହାୟତା ହେଲ୍ପଲାଇନ 15100 ସହ ଯୋଗାଯୋଗ କରନ୍ତୁ।",
    "as": "মোৰ আইনী উৎসত এই তথ্য পোৱা নগ'ল। অনুগ্ৰহ কৰি প্ৰশ্নটো আকৌ লিখক "
          "বা উকীল / বিনামূলীয়া আইনী সাহায্য হেল্পলাইন 15100-ত যোগাযোগ কৰক।",
    "ur": "مجھے اپنے قانونی ذرائع میں یہ معلومات نہیں ملیں۔ براہ کرم اپنا سوال دوبارہ لکھیں "
          "یا کسی وکیل / مفت قانونی امداد ہیلپ لائن 15100 سے رابطہ کریں۔",
}


def detect_script(text: str, fallback: str = "en") -> str:
    """Detect the dominant Indian script from Unicode code points across all 13 supported languages."""
    counts = {
        "hi": 0,  # Devanagari (Hindi / Marathi)
        "bn": 0,  # Bengali / Assamese
        "pa": 0,  # Gurmukhi
        "gu": 0,  # Gujarati
        "or": 0,  # Odia
        "ta": 0,  # Tamil
        "te": 0,  # Telugu
        "kn": 0,  # Kannada
        "ml": 0,  # Malayalam
        "ur": 0,  # Urdu (Arabic block)
    }
    has_assamese_char = False
    for ch in text:
        code = ord(ch)
        if 0x0900 <= code <= 0x097F:
            counts["hi"] += 1
        elif 0x0980 <= code <= 0x09FF:
            counts["bn"] += 1
            if ch in ("ৰ", "ৱ"):
                has_assamese_char = True
        elif 0x0A00 <= code <= 0x0A7F:
            counts["pa"] += 1
        elif 0x0A80 <= code <= 0x0AFF:
            counts["gu"] += 1
        elif 0x0B00 <= code <= 0x0B7F:
            counts["or"] += 1
        elif 0x0B80 <= code <= 0x0BFF:
            counts["ta"] += 1
        elif 0x0C00 <= code <= 0x0C7F:
            counts["te"] += 1
        elif 0x0C80 <= code <= 0x0CFF:
            counts["kn"] += 1
        elif 0x0D00 <= code <= 0x0D7F:
            counts["ml"] += 1
        elif 0x0600 <= code <= 0x06FF:
            counts["ur"] += 1
    best_lang = max(counts, key=lambda k: counts[k])
    if counts[best_lang] == 0:
        return fallback
    if best_lang == "bn" and (has_assamese_char or fallback == "as"):
        return "as"
    if best_lang == "hi" and fallback == "mr":
        return "mr"
    return best_lang


# ---------- Query translation cache ----------
CACHE_PATH = str(_DATA_DIR / "translation_cache.json")
_TR_LOCK = threading.Lock()
_TR_MAX = 2500
_TR: dict[str, str] = {}
try:
    with open(CACHE_PATH, encoding="utf-8") as _cf:
        _loaded = json.load(_cf)
        if isinstance(_loaded, dict):
            _TR.update(cast(dict[str, str], _loaded))
except Exception:
    pass


def _non_ascii(text: str) -> bool:
    """Return True when the text contains at least one non-ASCII character (Indic script)."""
    return any(ord(ch) > 127 for ch in text)


def _save_tr_cache() -> None:
    """Atomically persist the bounded query translation cache to disk."""
    tmp_path = CACHE_PATH + ".tmp"
    with _TR_LOCK:
        if len(_TR) > _TR_MAX:
            for k in list(_TR.keys())[: len(_TR) - _TR_MAX]:
                _TR.pop(k, None)
        snapshot = dict(_TR)
    try:
        with open(tmp_path, "w", encoding="utf-8") as f:
            json.dump(snapshot, f, ensure_ascii=False)
        os.replace(tmp_path, CACHE_PATH)
    except Exception:
        pass


_INDIC_GLOSSARY: list[tuple[str, str]] = [
    # Hindi core legal terms
    ("चोरी", "theft"), ("लूट", "robbery"), ("डकैती", "dacoity"), ("हत्या", "murder"),
    ("धोखाधड़ी", "cheating fraud"), ("ठगी", "cheating fraud"), ("मानहानि", "defamation"),
    ("ज़मानत", "bail"), ("जमानत", "bail"), ("गिरफ्तारी", "arrest"), ("गिरफ्तार", "arrest"),
    ("एफआईआर", "FIR registration"), ("प्राथमिकी", "FIR registration"),
    ("संविधान", "Constitution"), ("अनुच्छेद", "Article"), ("धारा", "Section"),
    ("बीएनएसएस", "BNSS"), ("बीएनएस", "BNS"), ("बीएसए", "BSA"),
    ("सज़ा", "punishment"), ("सजा", "punishment"), ("दंड", "punishment"),
    ("तलाक", "divorce"), ("घरेलू हिंसा", "domestic violence"), ("भरण-पोषण", "maintenance"),
    ("चेक बाउंस", "cheque bounce dishonour 138"), ("उपभोक्ता", "consumer protection refund"),
    ("किराया", "tenancy rent lease"), ("किराएदार", "tenant"), ("आरटीआई", "RTI right to information"),
    ("चालान", "traffic challan motor vehicle"), ("साइबर", "cyber crime"),
    ("पीछा करना", "stalking"), ("यौन उत्पीड़न", "sexual harassment"), ("दहेज", "dowry"),
    ("बलात्कार", "rape"), ("जबरन वसूली", "extortion"), ("धमकी", "criminal intimidation"),
    ("मुफ्त वकील", "free legal aid"), ("विधिक सहायता", "legal aid"),
    # Punjabi core legal terms
    ("ਚੋਰੀ", "theft"), ("ਲੁੱਟ", "robbery"), ("ਕਤਲ", "murder"),
    ("ਧੋਖਾਧੜੀ", "cheating fraud"), ("ਠੱਗੀ", "cheating fraud"), ("ਮਾਣਹਾਨੀ", "defamation"),
    ("ਜ਼ਮਾਨਤ", "bail"), ("ਗ੍ਰਿਫ਼ਤਾਰੀ", "arrest"), ("ਗ੍ਰਿਫ਼ਤਾਰ", "arrest"),
    ("ਐਫ਼ਆਈਆਰ", "FIR registration"), ("ਐਫਆਈਆਰ", "FIR registration"),
    ("ਸੰਵਿਧਾਨ", "Constitution"), ("ਅਨੁਛੇਦ", "Article"), ("ਧਾਰਾ", "Section"),
    ("ਸਜ਼ਾ", "punishment"), ("ਤਲਾਕ", "divorce"), ("ਘਰੇਲੂ ਹਿੰਸਾ", "domestic violence"),
    ("ਚੈੱਕ ਬਾਊਂਸ", "cheque bounce dishonour 138"), ("ਖਪਤਕਾਰ", "consumer protection refund"),
    ("ਕਿਰਾਇਆ", "tenancy rent lease"), ("ਆਰਟੀਆਈ", "RTI right to information"),
    ("ਪਿੱਛਾ ਕਰਨ", "stalking"), ("ਮੁਫ਼ਤ ਵਕੀਲ", "free legal aid"),
]


def _glossary_translate(text: str) -> str:
    """Zero-latency offline keyword fallback for common Hindi/Punjabi legal terms."""
    mapped: list[str] = []
    mapped.extend(re.findall(r"[A-Za-z0-9]+", text))
    for term, en_equiv in _INDIC_GLOSSARY:
        if term in text and en_equiv not in mapped:
            mapped.append(en_equiv)
    return " ".join(mapped).strip() or text


def to_english(text: str, generate_fn: Callable[[str], str] | None = None) -> str:
    """Translate non-ASCII legal queries to English via cache, LLM, or offline glossary fallback."""
    if not USE_TRANSLATE or not _non_ascii(text):
        return text
    with _TR_LOCK:
        if text in _TR:
            return _TR[text]
    prompt = (
        "Translate this question about Indian law into a short English "
        "search query using standard legal terms. Output ONLY the English text, nothing else.\n\n"
        + text
    )
    gen = generate_fn or cast(Callable[[str], str], cast(Any, _llm).generate)
    try:
        out = gen(prompt).strip().strip('"')
        out = out.splitlines()[0][:300] if out else ""
        if not out:
            return _glossary_translate(text)
    except Exception:
        return _glossary_translate(text)
    with _TR_LOCK:
        _TR[text] = out
    _save_tr_cache()
    return out


_NORM_PREFIX = "norm::"
_NORM_PROMPT = (
    "You convert a citizen's question about Indian law (in any language, including everyday "
    "colloquial stories) into concise English legal search keywords matching official Indian "
    "statute headings.\n"
    "Rules:\n"
    "1. If the input is clearly NOT about Indian law (for example: sports rules, recipes, "
    "weather, movies, coding, travel, shopping, or foreign laws like US visa/GDPR), output "
    "EXACTLY: OUT_OF_SCOPE\n"
    "2. Otherwise, output 4 to 12 English legal keywords naming the exact Indian legal concept, "
    "offence or right, and the likely Indian Act name/abbreviation (e.g., Bharatiya Nyaya Sanhita "
    "BNS, BNSS, BSA, Constitution of India, Negotiable Instruments Act, Right to Information Act, "
    "Domestic Violence Act, Motor Vehicles Act, Legal Services Authorities Act, Consumer Protection "
    "Act, IT Act, Hindu Marriage Act, POSH, POCSO, Indian Contract Act).\n"
    "3. Do NOT invent or guess section or article numbers unless the user explicitly wrote a number.\n"
    "4. Output ONLY the keywords or OUT_OF_SCOPE. No punctuation sentences, no explanation.\n\n"
    "QUESTION: "
)


def normalize_legal_query(
    text: str,
    generate_fn: Callable[[str], str] | None = None,
) -> tuple[str, bool]:
    """Normalize any colloquial Indian-law query (including English) into statutory search keywords.

    Returns (keywords, in_scope). Uses a disk-backed cache and falls back cleanly offline.
    """
    cleaned = text.strip()
    if not cleaned:
        return "", False
    if not USE_NORMALIZE:
        return to_english(cleaned, generate_fn=generate_fn), True

    cache_key = _NORM_PREFIX + cleaned
    with _TR_LOCK:
        cached = _TR.get(cache_key)
    if cached is not None:
        if cached.upper() == "OUT_OF_SCOPE":
            return "", False
        return cached, True

    gen = generate_fn or cast(Callable[[str], str], cast(Any, _llm).generate)
    try:
        raw = gen(_NORM_PROMPT + cleaned).strip().strip('"').strip("'")
        first_line = raw.splitlines()[0].strip() if raw else ""
        if not first_line:
            fallback = to_english(cleaned, generate_fn=generate_fn)
            return fallback, True
        if "OUT_OF_SCOPE" in first_line.upper():
            with _TR_LOCK:
                _TR[cache_key] = "OUT_OF_SCOPE"
            _save_tr_cache()
            return "", False
        norm = first_line[:280]
        # Strip any accidental label prefix like "Keywords:".
        norm = re.sub(r"^(keywords|query|search)\s*:\s*", "", norm, flags=re.I).strip()
        with _TR_LOCK:
            _TR[cache_key] = norm
        _save_tr_cache()
        return norm, True
    except Exception:
        fallback = to_english(cleaned, generate_fn=generate_fn)
        return fallback, True
