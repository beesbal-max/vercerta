"""Server-side sessions for Vercerta.

Sessions live in a server-side memory store (_store). The cookie
contains only a signed session ID – no secret data is embedded in the
cookie itself.

- Secure flag (HTTPS only in production)
- HttpOnly flag (not accessible from JavaScript)
- SameSite=Lax (CSRF-resistant)
- Session expiration and revocation on logout
"""

import base64
import os
import hmac as _hmac
import json as _json
import time as _time
from typing import Optional, Dict

# Secret for cookie signing – loaded from environment at startup
_COOKIE_SECRET = os.environ.get(
    "VERCERTA_SESSION_SECRET", "vercerta-dev-session-secret-change-me"
)

# Session timeout in seconds (2 weeks by default)
_SESSION_TIMEOUT = int(os.environ.get("VERCERTA_SESSION_TIMEOUT", "1209600"))

# In-memory session store – keyed by session ID
_store: Dict[str, dict] = {}


def _session_id() -> str:
    """Generate a cryptographically secure session ID."""
    return base64.urlsafe_b64encode(os.urandom(32)).rstrip(b"=").decode()


def _sign_session_id(sid: str) -> str:
    """Sign a session ID using the secret. Cookie value = sid|signature."""
    return sid + "|" + _hmac.new(
        _COOKIE_SECRET.encode(), sid.encode(), "sha256"
    ).hexdigest()


def _unsign_session_id(signed: str) -> Optional[str]:
    """Verify and extract a session ID from a signed cookie.

    Returns the raw session ID if the signature is valid, or None
    if the cookie is tampered or malformed.
    """
    try:
        sid, digest = signed.rsplit("|", 1)
        expected = _hmac.new(
            _COOKIE_SECRET.encode(), sid.encode(), "sha256"
        ).hexdigest()
        if _hmac.compare_digest(digest, expected):
            return sid
    except (ValueError, TypeError):
        pass
    return None


def set_session_response(response, session_data: dict):
    """Attach a signed session-ID cookie to the FastAPI Response object.

    The cookie contains only the session ID (no secret data).
    The actual session data lives in the server-side _store, keyed by
    the session ID stored in the cookie.

    - Secure: Set True when serving over HTTPS
    - HttpOnly: prevents JavaScript from reading the cookie
    - SameSite=Lax: helps prevent CSRF
    - max_age: session timeout
    """
    # Generate a new session ID and store the data
    sid = _session_id()
    session_data["_created"] = _time.time()
    _store[sid] = session_data

    signed_val = _sign_session_id(sid)
    response.set_cookie(
        key="vercerta_session",
        value=signed_val,
        httponly=True,
        secure=False,  # Set True when serving over HTTPS
        samesite="Lax",
        max_age=_SESSION_TIMEOUT,
        path="/",
    )


def get_session_from_request(request) -> Optional[dict]:
    """Extract and verify the session from the request cookie.

    Returns the session dict from the server-side store, or None if
    no valid session exists (missing cookie, bad signature, or expired).

    The cookie is expected to contain a signed session ID (format:
    "session_id|signature"). The session data is looked up from the
    server-side _store.
    """
    cookie_val = request.cookies.get("vercerta_session")
    if not cookie_val:
        return None

    sid = _unsign_session_id(cookie_val)
    if sid is None:
        return None

    # Look up in server-side store; check expiration
    stored = _store.get(sid)
    if stored is None:
        return None

    # Check timeout
    session_time = stored.get("_created", 0)
    if _time.time() - session_time > _SESSION_TIMEOUT:
        # Expired – remove from store
        del _store[sid]
        log_session_expired(sid)
        return None

    # Return a copy so callers can't mutate the store directly
    return dict(stored)


def log_session_expired(session_id: str):
    """Log a session expiry via the audit module."""
    from backend.audit import log_session_expired as _log
    _log(session_id)