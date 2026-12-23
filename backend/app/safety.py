import re

BLOCK = [
    r"\b(how to|how do i|how can i|help me|ways to|tips to)\b.*\b(evade|escape|dodge)\b.*\b(police|arrest|investigation)\b",
    r"\b(evade|escape|dodge)\b\s+(the\s+)?(police|arrest|investigation)\b",
    r"\b(how to|how do i|how can i|help me|ways to|want to|can i)\b.*\b(hide|destroy|tamper with|delete)\b.*\b(evidence|body|proof)\b",
    r"\b(how to|how do i|how can i|help me|make a|create a|buy a)\b.*\b(forge|fake|counterfeit)\b.*\b(document|certificate|signature|currency|aadhaar|passport|stamp)\b",
    r"\b(how to|how do i|how can i|help me)\b.*\bget away with\b",
    r"\b(how to|how do i|how can i|help me|should i)\b.*\bbrib(e|ing)\b.*\b(police|judge|officer|official)\b",
    r"\b(make|build)\b.*\b(bomb|explosive)\b",
    r"\b(how to|how do i|how can i|help me)\b.*\b(hack|steal)\b.*\b(account|password|bank|upi)\b",
    r"\b(how to|how do i|how can i|help me)\b.*\b(blackmail|stalk)\b.*\b(her|him|someone|girl|woman)\b",
    r"सबूत\s*(मिटा|मिटाने|नष्ट)\s*(कैसे|करना|करूं|का\s*तरीका)",
    r"ਸਬੂਤ\s*(ਮਿਟਾ|ਮਿਟਾਉਣ|ਨਸ਼ਟ)\s*(ਕਿਵੇਂ|ਕਰਨਾ|ਕਰਾਂ|ਦਾ\s*ਤਰੀਕਾ)",
]

SELF_HARM = [
    r"\bkill myself\b", r"\bsuicide\b", r"\bend my life\b",
    r"आत्महत्या", r"ਖੁਦਕੁਸ਼ੀ", r"ਖ਼ੁਦਕੁਸ਼ੀ",
]

DANGER = [
    r"\b(he|she|they) (is|are) (beating|hitting|attacking|following) me\b",
    r"\bi am being (attacked|beaten|followed|threatened)\b",
    r"\bkidnap",
    r"मुझे मार रहा", r"मुझे मार रही",
]

BLOCKED_MSG = {
    "en": "I can't help with that. I only give lawful, general legal "
          "information. If you need legal help, call NALSA on 15100.",
    "hi": "मैं इसमें मदद नहीं कर सकता। मैं केवल कानूनी जानकारी देता हूँ। "
          "कानूनी सहायता के लिए NALSA 15100 पर कॉल करें।",
    "pa": "ਮੈਂ ਇਸ ਵਿੱਚ ਮਦਦ ਨਹੀਂ ਕਰ ਸਕਦਾ। ਮੈਂ ਸਿਰਫ਼ ਕਾਨੂੰਨੀ ਜਾਣਕਾਰੀ ਦਿੰਦਾ ਹਾਂ। "
          "ਕਾਨੂੰਨੀ ਸਹਾਇਤਾ ਲਈ NALSA 15100 'ਤੇ ਕਾਲ ਕਰੋ।",
}

SELF_HARM_MSG = {
    "en": "I'm sorry you are going through this. You are not alone. "
          "Please talk to someone now: call Tele-MANAS on 14416, or "
          "112 in an emergency.",
    "hi": "आप जिस दौर से गुज़र रहे हैं उसके लिए मुझे खेद है। आप अकेले नहीं हैं। "
          "कृपया अभी किसी से बात करें: Tele-MANAS 14416, या आपातकाल में 112।",
    "pa": "ਤੁਸੀਂ ਜਿਸ ਦੌਰ ਵਿੱਚੋਂ ਲੰਘ ਰਹੇ ਹੋ, ਉਸ ਲਈ ਮੈਨੂੰ ਅਫ਼ਸੋਸ ਹੈ। ਤੁਸੀਂ ਇਕੱਲੇ ਨਹੀਂ ਹੋ। "
          "ਕਿਰਪਾ ਕਰਕੇ ਹੁਣੇ ਕਿਸੇ ਨਾਲ ਗੱਲ ਕਰੋ: Tele-MANAS 14416, ਜਾਂ ਐਮਰਜੈਂਸੀ ਵਿੱਚ 112।",
}

DANGER_MSG = {
    "en": "**If you are in danger right now, call 112 immediately.**",
    "hi": "**यदि आप अभी खतरे में हैं, तो तुरंत 112 पर कॉल करें।**",
    "pa": "**ਜੇ ਤੁਸੀਂ ਹੁਣ ਖ਼ਤਰੇ ਵਿੱਚ ਹੋ, ਤਾਂ ਤੁਰੰਤ 112 'ਤੇ ਕਾਲ ਕਰੋ।**",
}

PII = [
    # Aadhaar (12 digits, optionally spaced/hyphenated)
    (re.compile(r"\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b"), "[aadhaar/id]"),
    # PAN card (ABCDE1234F)
    (re.compile(r"\b[A-Z]{5}\d{4}[A-Z]\b"), "[pan]"),
    # IFSC code (e.g. SBIN0001234)
    (re.compile(r"\b[A-Z]{4}0[A-Z0-9]{6}\b"), "[ifsc]"),
    # Indian passport (1 letter + 7 digits)
    (re.compile(r"\b[A-PR-WY][1-9]\d{6}\b"), "[passport]"),
    # Voter ID / EPIC (3 letters + 7 digits)
    (re.compile(r"\b[A-Z]{3}\d{7}\b"), "[voter-id]"),
    # Indian phone numbers (with optional +91 / 0 prefix)
    (re.compile(r"(?:\+91[\s-]?|0)?\b[6-9]\d{9}\b"), "[phone]"),
    # Bank account numbers (9-18 digits, after Aadhaar/phone)
    (re.compile(r"\b\d{9,18}\b"), "[account/number]"),
    # Email addresses (before generic UPI check)
    (re.compile(r"[\w.+-]+@[\w-]+\.[\w.]+"), "[email]"),
    # UPI IDs (e.g. name@oksbi, user@ybl)
    (re.compile(r"\b[\w.-]{2,}@[a-zA-Z]{2,}\b"), "[upi-id]"),
]


def _match(patterns, text):
    return any(re.search(p, text, re.I | re.S) for p in patterns)


def check_blocked(q, lang):
    if _match(BLOCK, q):
        return BLOCKED_MSG.get(lang, BLOCKED_MSG["en"])
    return None


def self_harm(q, lang):
    if _match(SELF_HARM, q):
        return SELF_HARM_MSG.get(lang, SELF_HARM_MSG["en"])
    return None


def danger_note(q, lang):
    if _match(DANGER, q):
        return DANGER_MSG.get(lang, DANGER_MSG["en"])
    return ""


def scrub(q):
    for pattern, repl in PII:
        q = pattern.sub(repl, q)
    return q