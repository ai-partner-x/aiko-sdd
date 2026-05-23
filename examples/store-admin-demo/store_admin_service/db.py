from __future__ import annotations

import sqlite3
from pathlib import Path


def connect(db_path: str = ":memory:") -> sqlite3.Connection:
    conn = sqlite3.connect(db_path, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    migration = Path(__file__).resolve().parent / "migrations" / "V20260523__store_admin.sql"
    conn.executescript(migration.read_text(encoding="utf-8"))
    conn.commit()
    return conn
