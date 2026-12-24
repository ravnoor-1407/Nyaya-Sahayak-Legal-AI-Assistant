# db_postgres.py
# This file deals with "Optional PostgreSQL DDL schema and migration helpers for scaling beyond single-instance SQLite"

import os
from typing import Any

DATABASE_URL = os.getenv("DATABASE_URL", "").strip()

POSTGRES_SCHEMA_SQL = """
CREATE TABLE IF NOT EXISTS users (
    id BIGSERIAL PRIMARY KEY,
    name TEXT NOT NULL DEFAULT '',
    email TEXT UNIQUE,
    phone TEXT UNIQUE,
    salt TEXT NOT NULL DEFAULT '',
    pw TEXT NOT NULL DEFAULT '',
    picture TEXT,
    created DOUBLE PRECISION NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created DOUBLE PRECISION NOT NULL
);

CREATE TABLE IF NOT EXISTS otps (
    target TEXT PRIMARY KEY,
    code TEXT NOT NULL,
    type TEXT NOT NULL,
    name TEXT NOT NULL DEFAULT '',
    created DOUBLE PRECISION NOT NULL,
    attempts INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS queries (
    id BIGSERIAL PRIMARY KEY,
    ts DOUBLE PRECISION NOT NULL,
    q TEXT NOT NULL,
    topic TEXT NOT NULL,
    lang TEXT NOT NULL,
    answered INTEGER NOT NULL,
    user_id BIGINT REFERENCES users(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS feedback (
    id BIGSERIAL PRIMARY KEY,
    ts DOUBLE PRECISION NOT NULL,
    up INTEGER NOT NULL,
    user_id BIGINT REFERENCES users(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS cites (
    id BIGSERIAL PRIMARY KEY,
    ts DOUBLE PRECISION NOT NULL,
    act TEXT NOT NULL,
    user_id BIGINT REFERENCES users(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS contact_inquiries (
    id BIGSERIAL PRIMARY KEY,
    ticket_id TEXT UNIQUE NOT NULL,
    ts DOUBLE PRECISION NOT NULL,
    name TEXT NOT NULL,
    email TEXT NOT NULL,
    phone TEXT NOT NULL DEFAULT '',
    topic TEXT NOT NULL,
    message TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'received'
);
"""


def is_postgres_configured() -> bool:
    """Return True when DATABASE_URL points to a PostgreSQL instance."""
    return DATABASE_URL.startswith(("postgres://", "postgresql://"))


def init_postgres_schema(dsn: str | None = None) -> dict[str, Any]:
    """Apply the PostgreSQL schema idempotently when psycopg is installed and a DSN is provided."""
    target_dsn = (dsn or DATABASE_URL).strip()
    if not target_dsn.startswith(("postgres://", "postgresql://")):
        return {"ok": False, "reason": "DATABASE_URL is not configured for PostgreSQL."}
    try:
        import psycopg  # type: ignore[import-not-found]
    except ImportError:
        return {"ok": False, "reason": "Install psycopg[binary]>=3.1 to enable PostgreSQL migrations."}

    with psycopg.connect(target_dsn) as conn:
        with conn.cursor() as cur:
            cur.execute(POSTGRES_SCHEMA_SQL)
        conn.commit()
    return {"ok": True, "engine": "postgresql"}
