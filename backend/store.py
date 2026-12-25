"""SQLite storage for the admin, employees, sessions, failed logins and audit log."""
import hashlib
import sqlite3
import time
from contextlib import contextmanager

from backend import config

SCHEMA = """
CREATE TABLE IF NOT EXISTS admin(id INTEGER PRIMARY KEY, username TEXT, password_hash TEXT);
CREATE TABLE IF NOT EXISTS employees(
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT UNIQUE NOT NULL,
  full_name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'employee',
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at REAL NOT NULL DEFAULT (strftime('%s','now')),
  last_login_at REAL,
  last_logout_at REAL,
  failed_login_attempts INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS sessions(token_hash TEXT PRIMARY KEY, csrf TEXT,
  created REAL, last_seen REAL, employee_id INTEGER, username TEXT);
CREATE TABLE IF NOT EXISTS failures(ip TEXT, ts REAL);
CREATE TABLE IF NOT EXISTS audit(id INTEGER PRIMARY KEY, ts REAL, event TEXT, ip TEXT);
CREATE TABLE IF NOT EXISTS secrets(key TEXT PRIMARY KEY, encrypted_value BLOB);
CREATE TABLE IF NOT EXISTS email_accounts(
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email_address TEXT NOT NULL,
  imap_hostname TEXT NOT NULL DEFAULT 'imap.gmail.com',
  imap_port INTEGER NOT NULL DEFAULT 993,
  imap_security TEXT NOT NULL DEFAULT 'SSL',
  smtp_hostname TEXT NOT NULL DEFAULT 'smtp.gmail.com',
  smtp_port INTEGER NOT NULL DEFAULT 465,
  smtp_security TEXT NOT NULL DEFAULT 'SSL',
  app_password_encrypted BLOB,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at REAL NOT NULL DEFAULT (strftime('%s','now')),
  imap_status TEXT NOT NULL DEFAULT 'untested',
  smtp_status TEXT NOT NULL DEFAULT 'untested',
  last_tested REAL
);
CREATE TABLE IF NOT EXISTS system_meta(key TEXT PRIMARY KEY, value TEXT);
CREATE TABLE IF NOT EXISTS ai_providers(
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  provider TEXT NOT NULL,
  model TEXT,
  api_endpoint TEXT,
  api_key_encrypted BLOB,
  connection_status TEXT NOT NULL DEFAULT 'untested',
  last_tested REAL,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at REAL NOT NULL DEFAULT (strftime('%s','now'))
);
"""
# Additive migrations: add new columns to existing tables if missing.
def _migrate(con):
    """Run additive schema migrations without dropping existing data."""
    cols = {row["name"] for row in con.execute("PRAGMA table_info(email_accounts)")}
    if "imap_status" not in cols:
        con.execute("ALTER TABLE email_accounts ADD COLUMN imap_status TEXT NOT NULL DEFAULT 'untested'")
    if "smtp_status" not in cols:
        con.execute("ALTER TABLE email_accounts ADD COLUMN smtp_status TEXT NOT NULL DEFAULT 'untested'")
    if "last_tested" not in cols:
        con.execute("ALTER TABLE email_accounts ADD COLUMN last_tested REAL")


def token_hash(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


@contextmanager
def db():
    path = config.data_dir() / "vercerta.db"
    con = sqlite3.connect(path, timeout=10)
    con.row_factory = sqlite3.Row
    try:
        con.executescript(SCHEMA)
        _migrate(con)
        path.chmod(0o600)
        with con:
            yield con
    finally:
        con.close()


def audit(event: str, ip: str = "local", con=None):
    if con is None:
        with db() as con:
            con.execute("INSERT INTO audit(ts,event,ip) VALUES(?,?,?)", (time.time(), event, ip))
    else:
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


def employee_create(con, username: str, full_name: str, password_hash: str, role: str = 'employee') -> int:
    """Create a new employee. Returns the new employee id. Raises if username not unique."""
    try:
        con.execute(
            "INSERT INTO employees (username, full_name, password_hash, role) VALUES (?,?,?,?)",
            (username, full_name, password_hash, role),
        )
        con.commit()
        row = con.execute("SELECT last_insert_rowid()").fetchone()
        return row[0]
    except sqlite3.IntegrityError:
        return None


def employee_get(con, employee_id: int) -> dict | None:
    """Get employee by id. Returns dict or None."""
    row = con.execute("SELECT * FROM employees WHERE id=?", (employee_id,)).fetchone()
    return dict(row) if row else None


def employee_get_by_username(con, username: str) -> dict | None:
    """Get employee by username. Returns dict or None."""
    row = con.execute("SELECT * FROM employees WHERE username=?", (username,)).fetchone()
    return dict(row) if row else None


def employee_list(con, active_only: bool = True) -> list[dict]:
    """List employees. If active_only, only return is_active=1."""
    if active_only:
        rows = con.execute("SELECT * FROM employees WHERE is_active=1").fetchall()
    else:
        rows = con.execute("SELECT * FROM employees").fetchall()
    return [dict(r) for r in rows]


def employee_update(con, employee_id: int, full_name: str | None = None,
                    role: str | None = None, is_active: int | None = None,
                    password_hash: str | None = None) -> bool:
    """Update employee fields. Returns True if updated."""
    updates = []
    params = []
    if full_name is not None:
        updates.append("full_name=?")
        params.append(full_name)
    if role is not None:
        updates.append("role=?")
        params.append(role)
    if is_active is not None:
        updates.append("is_active=?")
        params.append(is_active)
    if password_hash is not None:
        updates.append("password_hash=?")
        params.append(password_hash)
    if not updates:
        return False
    params.append(employee_id)
    q = f"UPDATE employees SET {', '.join(updates)} WHERE id=?"
    con.execute(q, params)
    con.commit()
    return True


def employee_deactivate(con, employee_id: int) -> bool:
    """Deactivate an employee. Revoke sessions and return True on success."""
    # Revoke all sessions for this employee
    con.execute("UPDATE sessions SET employee_id = NULL WHERE employee_id = ?", (employee_id,))
    # Deactivate the employee
    con.execute("UPDATE employees SET is_active = 0 WHERE id = ?", (employee_id,))
    con.commit()
    # Record audit event
    con.execute("INSERT INTO audit(ts,event,ip) VALUES(?,?,?)", (time.time(), 'employee_deactivated', 'system'))
    con.commit()
    return True


def employee_activate(con, employee_id: int) -> bool:
    """Reactivate an employee."""
    con.execute("UPDATE employees SET is_active = 1 WHERE id = ?", (employee_id,))
    con.commit()
    return True


def employee_increment_failed(con, employee_id: int) -> int:
    """Increment failed login attempts for an employee. Returns new count."""
    con.execute(
        "UPDATE employees SET failed_login_attempts = failed_login_attempts + 1 WHERE id = ?",
        (employee_id,),
    )
    con.commit()
    row = con.execute("SELECT failed_login_attempts FROM employees WHERE id=?", (employee_id,)).fetchone()
    return row[0] if row else 0
