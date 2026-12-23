# observability.py
# This file deals with "Optional Sentry error tracking and structured JSON event logging across the backend"

import json
import os
import time
from typing import Any

_SENTRY_INITIALIZED = False


def init_sentry(environment: str | None = None) -> bool:
    """Initialize Sentry error tracking when SENTRY_DSN is set; gracefully no-op otherwise."""
    global _SENTRY_INITIALIZED
    if _SENTRY_INITIALIZED:
        return True
    dsn = os.getenv("SENTRY_DSN", "").strip()
    if not dsn:
        return False
    try:
        import sentry_sdk  # type: ignore[import-not-found]
        from sentry_sdk.integrations.fastapi import FastApiIntegration  # type: ignore[import-not-found]

        env = environment or os.getenv("ENVIRONMENT", "") or ("production" if os.getenv("RENDER") else "development")
        traces_rate = float(os.getenv("SENTRY_TRACES_SAMPLE_RATE", "0.1"))
        sentry_sdk.init(
            dsn=dsn,
            environment=env,
            integrations=[FastApiIntegration()],
            traces_sample_rate=traces_rate,
            send_default_pii=False,
        )
        _SENTRY_INITIALIZED = True
        log_event("sentry_initialized", level="info", environment=env)
        return True
    except Exception as exc:
        log_event("sentry_init_skipped", level="warning", reason=str(exc))
        return False


def capture_exception(exc: BaseException, context: dict[str, Any] | None = None) -> None:
    """Forward an unexpected exception to Sentry (if active) and emit a structured error log."""
    log_event(
        "unhandled_exception",
        level="error",
        error_type=type(exc).__name__,
        error=str(exc),
        **(context or {}),
    )
    if not _SENTRY_INITIALIZED:
        return
    try:
        import sentry_sdk  # type: ignore[import-not-found]

        with sentry_sdk.push_scope() as scope:
            if context:
                for key, value in context.items():
                    scope.set_extra(key, value)
            sentry_sdk.capture_exception(exc)
    except Exception:
        pass


def log_event(event: str, level: str = "info", **fields: Any) -> None:
    """Emit a single-line structured JSON log record to stdout for Render/cloud log aggregation."""
    record: dict[str, Any] = {
        "ts": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "level": level.lower(),
        "event": event,
        **fields,
    }
    try:
        print(json.dumps(record, ensure_ascii=False, default=str), flush=True)
    except Exception:
        print(f"[{level.upper()}] {event}: {fields}", flush=True)
