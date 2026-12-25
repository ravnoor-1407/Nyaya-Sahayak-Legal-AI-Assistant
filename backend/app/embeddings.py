# embeddings.py
# This file deals with "Hosted multilingual embeddings (Gemini gemini-embedding-001 768-dim primary, HF and local fallbacks), circuit breakers, and in-memory query embedding cache"

import json
import os
import socket
import threading
import time
from typing import Any

import requests

# Prefer IPv4 on Windows hosts where broken IPv6 routes stall TLS handshakes.
if os.name == "nt":
    try:
        import urllib3.util.connection as _urllib3_conn

        _urllib3_conn.allowed_gai_family = lambda: socket.AF_INET
    except Exception:
        pass

GEMINI_EMBED_MODEL = os.getenv("GEMINI_EMBED_MODEL", "models/gemini-embedding-001")
GEMINI_EMBED_DIM = int(os.getenv("GEMINI_EMBED_DIM", "768"))
HF_EMBED_MODEL = os.getenv("EMBED_MODEL", "intfloat/multilingual-e5-base")
DEFAULT_COLLECTION = os.getenv("CHROMA_COLLECTION", "laws_gemini")

_gemini_disabled = False
_hf_disabled = False
_local_failed = False
_local_model: Any = None

_CACHE_LOCK = threading.Lock()
_EMB_CACHE: dict[str, list[float]] = {}
_CACHE_MAX = 512


def _l2_normalize(vec: list[float]) -> list[float]:
    """Return an L2-normalized copy of an embedding vector for stable cosine distance comparisons."""
    norm = sum(x * x for x in vec) ** 0.5 or 1.0
    return [x / norm for x in vec]


def _get_cached(key: str) -> list[float] | None:
    """Look up a previously computed query embedding from the bounded in-memory cache."""
    with _CACHE_LOCK:
        return _EMB_CACHE.get(key)


def _put_cached(key: str, vec: list[float]) -> None:
    """Store a normalized query embedding in the bounded in-memory cache."""
    with _CACHE_LOCK:
        if len(_EMB_CACHE) >= _CACHE_MAX:
            _EMB_CACHE.pop(next(iter(_EMB_CACHE)), None)
        _EMB_CACHE[key] = vec


def _embed_gemini_single(text: str, task_type: str = "RETRIEVAL_QUERY") -> list[float] | None:
    """Generate a single 768-dim L2-normalized Gemini embedding over REST without loading PyTorch."""
    global _gemini_disabled
    key = os.getenv("GEMINI_API_KEY", "").strip()
    if not key or _gemini_disabled:
        return None

    model_name = GEMINI_EMBED_MODEL if GEMINI_EMBED_MODEL.startswith("models/") else f"models/{GEMINI_EMBED_MODEL}"
    url = f"https://generativelanguage.googleapis.com/v1beta/{model_name}:embedContent"
    payload: dict[str, Any] = {
        "model": model_name,
        "content": {"parts": [{"text": text[:4000]}]},
        "taskType": task_type,
        "outputDimensionality": GEMINI_EMBED_DIM,
    }
    try:
        resp = requests.post(url, params={"key": key}, json=payload, timeout=12)
        if resp.status_code in (401, 403):
            _gemini_disabled = True
            print(f"[EMB] Disabling Gemini embeddings (HTTP {resp.status_code}).")
            return None
        if resp.status_code != 200:
            print(f"[EMB] Gemini embed HTTP {resp.status_code}: {resp.text[:160]}")
            return None
        values = resp.json().get("embedding", {}).get("values")
        if not values:
            return None
        return _l2_normalize([float(x) for x in values])
    except Exception as exc:
        print(f"[EMB] Gemini embed error: {exc}")
        return None


def embed_gemini_batch(
    texts: list[str],
    task_type: str = "RETRIEVAL_DOCUMENT",
    max_retries: int = 8,
) -> list[list[float]]:
    """Generate a batch of 768-dim L2-normalized Gemini embeddings with exponential retry on 429/5xx."""
    key = os.getenv("GEMINI_API_KEY", "").strip()
    if not key:
        raise RuntimeError("GEMINI_API_KEY is required for Gemini batch embeddings.")

    model_name = GEMINI_EMBED_MODEL if GEMINI_EMBED_MODEL.startswith("models/") else f"models/{GEMINI_EMBED_MODEL}"
    url = f"https://generativelanguage.googleapis.com/v1beta/{model_name}:batchEmbedContents"
    body = {
        "requests": [
            {
                "model": model_name,
                "content": {"parts": [{"text": t[:1800]}]},
                "taskType": task_type,
                "outputDimensionality": GEMINI_EMBED_DIM,
            }
            for t in texts
        ]
    }
    last_err = ""
    for attempt in range(max_retries):
        try:
            resp = requests.post(url, params={"key": key}, json=body, timeout=45)
            if resp.status_code == 200:
                embs = resp.json().get("embeddings", [])
                if len(embs) != len(texts):
                    raise RuntimeError(f"Expected {len(texts)} embeddings, got {len(embs)}")
                return [_l2_normalize([float(x) for x in e["values"]]) for e in embs]
            last_err = f"HTTP {resp.status_code}: {resp.text[:260]}"
            if resp.status_code in (429, 500, 503, 504):
                wait_s = min(65, 10 * (attempt + 1)) if resp.status_code == 429 else min(30, 2 ** (attempt + 1))
                if resp.status_code == 429:
                    try:
                        for det in resp.json().get("error", {}).get("details", []):
                            if "retryDelay" in det:
                                suggested = int(float(str(det["retryDelay"]).rstrip("s"))) + 2
                                if suggested > 300:
                                    raise RuntimeError(
                                        f"Daily Gemini embedding quota reached (retry in {suggested}s). "
                                        "Resume later or use a billed Gemini API key."
                                    )
                                wait_s = max(wait_s, suggested)
                    except RuntimeError:
                        raise
                    except Exception:
                        pass
                print(f"[EMB] Rate/transient error ({resp.status_code}), retrying in {wait_s}s...", flush=True)
                time.sleep(wait_s)
                continue
            raise RuntimeError(last_err)
        except requests.RequestException as exc:
            last_err = str(exc)
            wait_s = min(30, 2 ** (attempt + 1))
            time.sleep(wait_s)
    raise RuntimeError(f"Gemini batch embed failed after {max_retries} retries: {last_err}")


def _embed_hf_single(text: str) -> list[float] | None:
    """Fallback hosted Hugging Face embedding call with automatic circuit breaker on 401/402/403."""
    global _hf_disabled
    hf_token = (os.getenv("HF_TOKEN") or os.getenv("HUGGINGFACE_API_KEY") or "").strip()
    if not hf_token or _hf_disabled:
        return None
    endpoints = [
        f"https://router.huggingface.co/hf-inference/models/{HF_EMBED_MODEL}",
        f"https://api-inference.huggingface.co/models/{HF_EMBED_MODEL}",
    ]
    for url in endpoints:
        try:
            resp = requests.post(
                url,
                headers={"Authorization": f"Bearer {hf_token}", "User-Agent": "NyayaSahayak-App"},
                json={"inputs": [f"query: {text}"], "options": {"wait_for_model": True}},
                timeout=12,
            )
            if resp.status_code in (401, 402, 403):
                _hf_disabled = True
                print(f"[EMB] Disabling HF embeddings (HTTP {resp.status_code}).")
                return None
            if resp.status_code == 200:
                data = resp.json()
                vec = data[0] if isinstance(data[0], list) else data
                return _l2_normalize([float(x) for x in vec])
        except Exception as exc:
            print(f"[EMB] HF embed error ({url}): {exc}")
    return None


def get_local_model() -> Any:
    """Lazily load the local SentenceTransformer model when memory permits and no prior load failed."""
    global _local_model, _local_failed
    if os.getenv("RENDER") or os.getenv("LOW_MEM") or _local_failed:
        return None
    if _local_model is None:
        try:
            from sentence_transformers import SentenceTransformer

            _local_model = SentenceTransformer(HF_EMBED_MODEL)
        except Exception as exc:
            _local_failed = True
            print(f"[EMB] Could not load local model: {exc}")
            return None
    return _local_model


def get_query_embedding(query_text: str, collection_name: str = DEFAULT_COLLECTION) -> list[float] | None:
    """Return a normalized query embedding matching the active ChromaDB collection space."""
    q = query_text.strip()
    if not q:
        return None
    cache_key = f"{collection_name}:{q}"
    cached = _get_cached(cache_key)
    if cached is not None:
        return cached

    vec: list[float] | None = None
    if "gemini" in collection_name.lower():
        vec = _embed_gemini_single(q, task_type="RETRIEVAL_QUERY")
    else:
        vec = _embed_hf_single(q)
        if vec is None:
            local = get_local_model()
            if local is not None:
                try:
                    vec = local.encode([f"query: {q}"], normalize_embeddings=True).tolist()[0]
                except Exception as exc:
                    print(f"[EMB] Local model encode failed: {exc}")

    if vec is not None:
        _put_cached(cache_key, vec)
    return vec


def active_collection_name(client: Any, expected_count: int = 0) -> str:
    """Select `laws_gemini` only when fully populated (>= expected_count), else fall back to legacy `laws`."""
    preferred = os.getenv("CHROMA_COLLECTION", "").strip()
    if preferred:
        return preferred
    try:
        names = {c.name for c in client.list_collections()}
    except Exception:
        names = set()
    if "laws_gemini" in names:
        try:
            count = client.get_collection("laws_gemini").count()
            min_needed = expected_count if expected_count > 0 else 1
            if count >= min_needed:
                return "laws_gemini"
            if count > 0:
                print(f"[EMB] 'laws_gemini' is partial ({count}/{min_needed}); staying on 'laws' until reindex finishes.")
        except Exception:
            pass
    return "laws"
