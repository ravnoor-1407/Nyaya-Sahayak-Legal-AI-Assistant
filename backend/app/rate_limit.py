# rate_limit.py
# This file deals with "Pluggable sliding-window rate limiting supporting Redis (REDIS_URL) for multi-instance scale with automatic in-memory fallback"

import os
import time
import uuid
from typing import Any

from fastapi import HTTPException, Request

REDIS_URL = os.getenv("REDIS_URL", "").strip()
_RATE_BUCKETS: dict[str, list[float]] = {}
_REDIS_CLIENT: Any = None
_REDIS_FAILED = False


def _get_redis() -> Any:
    """Lazily connect to Redis when REDIS_URL is configured; fall back safely to memory if unavailable."""
    global _REDIS_CLIENT, _REDIS_FAILED
    if not REDIS_URL or _REDIS_FAILED:
        return None
    if _REDIS_CLIENT is None:
        try:
            import redis  # type: ignore[import-not-found]

            client = redis.Redis.from_url(REDIS_URL, socket_connect_timeout=2, socket_timeout=2)
            client.ping()
            _REDIS_CLIENT = client
        except Exception:
            _REDIS_FAILED = True
            return None
    return _REDIS_CLIENT


def get_rate_limit_backend() -> str:
    """Return the active rate-limiter backend name ('redis' or 'memory') for health diagnostics."""
    return "redis" if _get_redis() is not None else "memory"


def check_rate_limit(request: Request, scope: str, max_hits: int, window_s: int = 60) -> None:
    """Enforce a per-IP sliding-window rate limit using Redis sorted sets or local memory fallback."""
    fwd = request.headers.get("x-forwarded-for", "").split(",")[0].strip()
    ip = fwd or (request.client.host if request.client else "unknown")
    key = f"rl:{scope}:{ip}"
    now = time.time()

    client = _get_redis()
    if client is not None:
        try:
            pipe = client.pipeline()
            pipe.zremrangebyscore(key, 0, now - window_s)
            pipe.zcard(key)
            pipe.zadd(key, {f"{now}:{uuid.uuid4().hex[:8]}": now})
            pipe.expire(key, window_s + 5)
            _, count, _, _ = pipe.execute()
            if int(count) >= max_hits:
                raise HTTPException(
                    status_code=429,
                    detail="Too many requests. Please wait a moment and try again.",
                )
            return
        except HTTPException:
            raise
        except Exception:
            # Transient Redis failure degrades gracefully to in-memory limiting rather than blocking citizens.
            pass

    hits = [t for t in _RATE_BUCKETS.get(key, []) if now - t < window_s]
    if len(hits) >= max_hits:
        _RATE_BUCKETS[key] = hits
        raise HTTPException(
            status_code=429,
            detail="Too many requests. Please wait a moment and try again.",
        )
    hits.append(now)
    _RATE_BUCKETS[key] = hits
