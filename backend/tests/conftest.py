# conftest.py
# This file deals with "Pytest configuration ensuring the backend root directory is importable for app.* modules"

import sys
from pathlib import Path

BACKEND_ROOT = Path(__file__).resolve().parent.parent


def pytest_configure() -> None:
    """Add backend/ to sys.path so imports like `from app import auth` work under any pytest runner."""
    root_str = str(BACKEND_ROOT)
    if root_str not in sys.path:
        sys.path.insert(0, root_str)
