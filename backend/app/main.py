# main.py
# This file deals with "FastAPI application bootstrap, Sentry observability setup, CORS middleware, global error handling, health checks, and router registration"

from typing import Any

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from .auth import router as auth_router
from .core import ALLOWED_ORIGINS
from .db import get_storage_info
from .observability import capture_exception, init_sentry
from .rate_limit import get_rate_limit_backend
from .routers.chat_routes import router as chat_router
from .routers.contact_routes import router as contact_router
from .routers.drafting_routes import router as drafting_router
from .routers.scanner_routes import router as scanner_router

# Initialize optional Sentry error monitoring before constructing the app.
init_sentry()

app = FastAPI(title="Justice Department Assistant API", version="2.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
    expose_headers=[],
)

app.include_router(auth_router)
app.include_router(chat_router)
app.include_router(drafting_router)
app.include_router(scanner_router)
app.include_router(contact_router)


@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception) -> JSONResponse:
    """Catch unhandled server exceptions, report them to Sentry/logs, and return safe CORS-aware JSON."""
    capture_exception(exc, {"method": request.method, "path": request.url.path})
    origin = request.headers.get("origin", "")
    headers: dict[str, str] = {}
    if origin in ALLOWED_ORIGINS:
        headers = {
            "Access-Control-Allow-Origin": origin,
            "Access-Control-Allow-Credentials": "true",
        }
    return JSONResponse(
        status_code=500,
        content={"detail": "Internal server error. Please try again later."},
        headers=headers,
    )


@app.get("/")
def root() -> dict[str, str]:
    """Return service status metadata and OpenAPI documentation link."""
    return {
        "status": "online",
        "service": "NyayaSahayak Legal AI Assistant API",
        "version": "2.0.0",
        "docs": "/docs",
    }


@app.get("/health")
def health() -> dict[str, Any]:
    """Expose liveness status and persistence backend metadata for uptime monitors."""
    return {
        "status": "healthy",
        "storage": get_storage_info(),
        "rate_limiter": get_rate_limit_backend(),
    }
