"""Shared SQLite connection settings and additive schema helpers."""
from __future__ import annotations

import os
import re
import sqlite3
from collections.abc import Iterator
from contextlib import contextmanager

DB_PATH = os.environ.get("CPJUDGE_DB", os.path.join(os.path.dirname(__file__), "..", "cpjudge.db"))
_IDENTIFIER = re.compile(r"^[A-Za-z_][A-Za-z0-9_]*$")


def connect() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA busy_timeout=5000")
    conn.execute("PRAGMA journal_mode=WAL")
    conn.execute("PRAGMA foreign_keys=ON")
    return conn


@contextmanager
def connection() -> Iterator[sqlite3.Connection]:
    """Commit or roll back like sqlite3 does, then always close the connection."""
    conn = connect()
    try:
        with conn:
            yield conn
    finally:
        conn.close()


def _quote_identifier(identifier: str) -> str:
    if not _IDENTIFIER.fullmatch(identifier):
        raise ValueError(f"Unsafe SQLite identifier: {identifier!r}")
    return f'"{identifier}"'


def ensure_column(conn: sqlite3.Connection, table: str, column: str, definition: str) -> None:
    """Add a column only when it is absent, preserving existing table data."""
    quoted_table = _quote_identifier(table)
    quoted_column = _quote_identifier(column)
    columns = {
        row["name"]
        for row in conn.execute(f"PRAGMA table_info({quoted_table})").fetchall()
    }
    if column not in columns:
        conn.execute(
            f"ALTER TABLE {quoted_table} ADD COLUMN {quoted_column} {definition}"
        )
