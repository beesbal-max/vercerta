"""SQLite storage for the admin, sessions, failed logins and audit log."""
import hashlib
import sqlite3
import time
from contextlib import contextmanager

from backend import config

SCHEMA = """
CREATE TABLE IF NOT EXISTS admin(id INTEGER PRIMARY KEY CHECK(id=1), username TEXT, password_hash TEXT);
CREATE TABLE IF NOT EXISTS sessions(token_hash TEXT PRIMARY KEY, csrf TEXT,
  created REAL, last_seen REAL);
CREATE TABLE IF NOT EXISTS failures(ip TEXT, ts REAL);
CREATE TABLE IF NOT EXISTS audit(id INTEGER PRIMARY KEY, ts REAL, event TEXT, ip TEXT);
CREATE TABLE IF NOT EXISTS secrets(key TEXT PRIMARY KEY, encrypted_value BLOB);
"""


def token_hash(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


@contextmanager
def db():
    path = config.data_dir() / "vercerta.db"
    con = sqlite3.connect(path, timeout=10)
    con.row_factory = sqlite3.Row
    try:
        con.executescript(SCHEMA)
        path.chmod(0o600)
        with con:
            yield con
    finally:
        con.close()


def audit(event: str, ip: str = "local"):
    with db() as con:
        con.execute("INSERT INTO audit(ts,event,ip) VALUES(?,?,?)", (time.time(), event, ip))


def rate_limit_per_ip(ip: str, window: float, max_attempts: int) -> bool:
    """Return True if the given IP has exceeded max_attempts within the window.

    Deletes expired entries before counting so the window slides correctly.
    Uses the shared ``failures`` table so limits survive restarts and work
    across multiple workers.
    """
    with db() as con:
        now = time.time()
        con.execute("DELETE FROM failures WHERE ts<?", (now - window,))
        count = con.execute("SELECT COUNT(*) FROM failures WHERE ip=?", (ip,)).fetchone()[0]
        return count >= max_attempts


def rate_limit_overall(window: float, max_attempts: int) -> bool:
    """Return True if overall attempts have exceeded max_attempts within the window.

    Deletes expired entries before counting so the window slides correctly.
    Uses the shared ``failures`` table so limits survive restarts and work
    across multiple workers.
    """
    with db() as con:
        now = time.time()
        con.execute("DELETE FROM failures WHERE ts<?", (now - window,))
        count = con.execute("SELECT COUNT(*) FROM failures").fetchone()[0]
        return count >= max_attempts
