# db.py
# This file deals with "SQLite database connection management, schema migrations, and Postgres readiness configuration"

import os
import sqlite3
from pathlib import Path
from typing import cast

from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
ENV_FILE = BASE_DIR / ".env"
if ENV_FILE.exists():
    load_dotenv(ENV_FILE)
else:
    load_dotenv()

DB_PATH = os.getenv("DB_PATH", str(BASE_DIR / "data" / "app.db"))
DATABASE_URL = os.getenv("DATABASE_URL", "").strip()


def get_storage_info() -> dict[str, object]:
    """Describe the active persistence backend so health/ops checks can confirm disk or Postgres mode."""
    using_postgres_url = DATABASE_URL.startswith(("postgres://", "postgresql://"))
    return {
        "engine": "sqlite" if not using_postgres_url else "sqlite_pending_postgres_driver",
        "db_path": DB_PATH,
        "database_url_configured": using_postgres_url,
        "persistent_hint": (
            "Mount a persistent disk at /var/data and set DB_PATH=/var/data/app.db on Render, "
            "or migrate queries to Postgres (psycopg) using DATABASE_URL when multi-instance scaling is needed."
        ),
    }


def _cols(c: sqlite3.Connection, table: str) -> set[str]:
    """Return the set of existing column names for a SQLite table to support safe idempotent migrations."""
    rows = c.execute("PRAGMA table_info(" + table + ")").fetchall()
    return {cast(str, row[1]) for row in rows}


def db() -> sqlite3.Connection:
    """Open a WAL-mode SQLite connection and ensure all application tables and columns exist."""
    db_path = os.getenv("DB_PATH", DB_PATH)
    Path(db_path).parent.mkdir(parents=True, exist_ok=True)
    c = sqlite3.connect(db_path, timeout=10.0)
    try:
        c.execute("PRAGMA journal_mode=WAL")
        c.execute("PRAGMA busy_timeout=5000")
    except Exception:
        pass

    c.execute(
        "CREATE TABLE IF NOT EXISTS queries("
        "id INTEGER PRIMARY KEY, ts REAL, q TEXT, topic TEXT, "
        "lang TEXT, answered INT)"
    )
    c.execute(
        "CREATE TABLE IF NOT EXISTS feedback("
        "id INTEGER PRIMARY KEY, ts REAL, up INT)"
    )
    c.execute(
        "CREATE TABLE IF NOT EXISTS cites("
        "id INTEGER PRIMARY KEY, ts REAL, act TEXT)"
    )
    c.execute(
        "CREATE TABLE IF NOT EXISTS users("
        "id INTEGER PRIMARY KEY, name TEXT, email TEXT UNIQUE, "
        "salt TEXT, pw TEXT, created REAL)"
    )
    c.execute(
        "CREATE TABLE IF NOT EXISTS sessions("
        "token_hash TEXT PRIMARY KEY, user_id INTEGER, created REAL)"
    )
    c.execute(
        "CREATE TABLE IF NOT EXISTS otps("
        "target TEXT PRIMARY KEY, code TEXT, type TEXT, "
        "name TEXT, created REAL, attempts INT)"
    )
    c.execute(
        "CREATE TABLE IF NOT EXISTS contact_inquiries("
        "id INTEGER PRIMARY KEY, ticket_id TEXT UNIQUE, ts REAL, "
        "name TEXT, email TEXT, phone TEXT, topic TEXT, message TEXT, status TEXT)"
    )

    cols = _cols(c, "users")
    if "phone" not in cols:
        c.execute("ALTER TABLE users ADD COLUMN phone TEXT")
        c.execute("CREATE UNIQUE INDEX IF NOT EXISTS idx_users_phone ON users(phone) WHERE phone IS NOT NULL")
    if "picture" not in cols:
        c.execute("ALTER TABLE users ADD COLUMN picture TEXT")

    for table in ("queries", "feedback", "cites"):
        if "user_id" not in _cols(c, table):
            c.execute("ALTER TABLE " + table + " ADD COLUMN user_id INTEGER")
    return c
