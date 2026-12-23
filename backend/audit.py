"""Audit log for Vercerta.

Logs security-relevant events (logins, failed attempts, config changes)
without ever containing secret values.

Each log entry is a plaintext dict appended to a file. In production this
would feed into a proper audit system, but for now it's a simple file.
"""

import os
import json as _json
import time as _time
from pathlib import Path
from typing import Dict, Any, Literal

# Log file next to the data directory (outside the git repo)
_AUDIT_PATH = Path.home() / ".local" / "share" / "vercerta" / "audit.log"


def _ensure_audit_dir():
    """Ensure the audit log directory exists."""
    _AUDIT_PATH.parent.mkdir(parents=True, exist_ok=True)


def _log_entry(event: Literal[
    "login_success",
    "login_failure",
    "logout",
    "admin_created",
    "password_change",
    "csrf_failure",
    "session_expired",
    "rate_limit_exceeded",
], **data: Any):
    """Append a single audit entry to the log file.

    Only stores: event type, timestamp, and arbitrary non-secret data.
    Secret values (passwords, keys, tokens) must NEVER be passed as data.
    """
    _ensure_audit_dir()
    entry: Dict[str, Any] = {
        "event": event,
        "timestamp": _time.time(),
    }
    entry.update(data)
    with open(_AUDIT_PATH, "a") as f:
        f.write(_json.dumps(entry) + "\n")


def log_login_success(username: str):
    """Log a successful admin login."""
    _log_entry("login_success", username=username)


def log_login_failure(username: str | None, reason: str):
    """Log a failed login attempt.

    reason must NOT contain passwords or secrets.
    """
    _log_entry("login_failure", username=username, reason=reason)


def log_logout():
    """Log an admin logout."""
    _log_entry("logout")


def log_admin_created(username: str):
    """Log the creation of the admin user."""
    _log_entry("admin_created", username=username)


def log_password_change():
    """Log an admin password change."""
    _log_entry("password_change")


def log_csrf_failure(ip: str, reason: str):
    """Log a CSRF validation failure.

    reason must NOT contain secrets.
    """
    _log_entry("csrf_failure", ip=ip, reason=reason)


def log_session_expired(session_id: str):
    """Log a session expiry."""
    _log_entry("session_expired", session_id=session_id)


def log_rate_limit_exceeded(ip: str):
    """Log a rate limit exceeded event."""
    _log_entry("rate_limit_exceeded", ip=ip)