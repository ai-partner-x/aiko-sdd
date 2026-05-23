from __future__ import annotations

import sqlite3
from pathlib import Path

MIGRATIONS_DIR = Path(__file__).resolve().parent / "migrations"


def apply_migrations(conn: sqlite3.Connection) -> None:
    """Apply Flyway-style SQL migrations in lexical order."""
    for sql_file in sorted(MIGRATIONS_DIR.glob("V*.sql")):
        conn.executescript(sql_file.read_text(encoding="utf-8"))
    conn.commit()


def connect(db_path: str | Path = ":memory:") -> sqlite3.Connection:
    conn = sqlite3.connect(str(db_path), check_same_thread=False)
    conn.row_factory = sqlite3.Row
    apply_migrations(conn)
    return conn
