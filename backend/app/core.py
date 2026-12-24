# core.py
# This file deals with "Shared backend configuration, corpus loading, CORS origins, sliding-window rate limiting, and query language detection"

import json
import os
import re
from pathlib import Path
from typing import Any

import joblib  # type: ignore[reportMissingTypeStubs]

from . import rag
from .rate_limit import _RATE_BUCKETS, check_rate_limit, get_rate_limit_backend  # noqa: F401

MAX_UPLOAD_BYTES = int(os.getenv("MAX_UPLOAD_BYTES", str(10 * 1024 * 1024)))  # 10 MB
MAX_PDF_PAGES = 30

APP_DIR = Path(__file__).resolve().parent
ROOT_DIR = APP_DIR.parent
DATA_DIR = ROOT_DIR / "data"
HELPLINES_PATH = APP_DIR / "data" / "helplines.json"
LEGAL_AID_STATES_PATH = APP_DIR / "data" / "legal_aid_states.json"
EVAL_PATH = DATA_DIR / "eval_results.json"

_DEFAULT_ORIGINS = [
    "https://nyaya-sahayak-legal-ai-assistant.vercel.app",
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:4173",
]
_env_origins = os.getenv("ALLOWED_ORIGINS", "")
ALLOWED_ORIGINS = [o.strip() for o in _env_origins.split(",") if o.strip()] or _DEFAULT_ORIGINS


def load_json(path: Path) -> Any:
    """Read and parse a UTF-8 JSON file from disk."""
    with path.open("r", encoding="utf-8") as handle:
        return json.load(handle)


def load_jsonl(path: Path) -> list[dict[str, Any]]:
    """Read newline-delimited JSON objects into a list of dictionaries."""
    with path.open("r", encoding="utf-8") as handle:
        return [json.loads(line) for line in handle if line.strip()]


CHUNKS: list[dict[str, Any]] = load_jsonl(DATA_DIR / "processed" / "chunks.jsonl")
HELPLINES: Any = load_json(HELPLINES_PATH)
LEGAL_AID_STATES: Any = load_json(LEGAL_AID_STATES_PATH) if LEGAL_AID_STATES_PATH.exists() else {"states": []}
CLF: Any = joblib.load(DATA_DIR / "topic_clf.joblib") if (DATA_DIR / "topic_clf.joblib").exists() else None


_HINGLISH_HI = re.compile(
    r"\b(kya|kaise|karu|karun|kare|hoga|hai|hain|mera|meri|mere|mujhe|ne|nahi|"
    r"nahin|sakhta|sakte|zamanat|thana|chori|dhokha|giraftari|bachav|kanoon|"
    r"police\s+ne|fir\s+kaise|paisa|kiraya|makan\s+malik)\b",
    re.I,
)
_HINGLISH_PA = re.compile(
    r"\b(ki|kiven|karan|hona|tusi|mainu|menu|mera|sada|vich|nahi|nai|thana|"
    r"zamanat|paise|kirayedar|giraftar|kanoon\s+ki)\b",
    re.I,
)


def detect_query_lang(text: str, fallback: str = "en") -> str:
    """Auto-detect query language across all 13 prominent Indian languages plus Hinglish/Punglish markers."""
    detected = rag.detect_script(text, fallback=fallback)
    if detected != fallback:
        return detected
    if fallback == "en":
        hi_hits = len(_HINGLISH_HI.findall(text))
        pa_hits = len(_HINGLISH_PA.findall(text))
        if hi_hits >= 2 and hi_hits >= pa_hits:
            return "hi"
        if pa_hits >= 2:
            return "pa"
    return fallback
