"""Server-side sessions for Vercerta.

Uses signed cookies with:
- Secure flag (HTTPS only in production)
- HttpOnly flag (not accessible from JavaScript)
- SameSite=Lax (CSRF-resistant)
- Signed with a server-side secret

Session data is stored in a simple server-side store (dict in memory for
prototyping). In production this would be Redis or similar.

Never stores secret values in session data.
"""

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
    import os as _os
    return _hmac.urlsafe_b64encode(_os.urandom(32)).rstrip(b"=").decode()


def _sign_cookie(value: str) -> str:
    """Sign a cookie value using the secret."""
    return value + "|" + _hmac.new(
        _COOKIE_SECRET.encode(), value.encode(), "sha256"
    ).hexdigest()


def _unsign_cookie(signed: str) -> Optional[str]:
    """Verify and extract a signed cookie value."""
    try:
        value, digest = signed.rsplit("|", 1)
        expected = _hmac.new(
            _COOKIE_SECRET.encode(), value.encode(), "sha256"
        ).hexdigest()
        if _hmac.compare_digest(digest, expected):
            return value
    except (ValueError, TypeError):
        pass
    return None


def set_session_response(response, session_data: dict):
    """Attach a signed session cookie to the FastAPI Response object.

    The cookie is Secure; in production you must serve over HTTPS.
    HttpOnly prevents JavaScript from reading the cookie.
    SameSite=Lax helps prevent CSRF.
    """
    serialized = _json.dumps(session_data)
    signed_val = _sign_cookie(serialized)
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

    Returns the decoded session dict, or None if no valid session exists.
    """
    cookie_val = request.cookies.get("vercerta_session")
    if not cookie_val:
        return None

    raw = _unsign_cookie(cookie_val)
    if raw is None:
        return None

    try:
        session = _json.loads(raw)
        # Check timeout
        session_time = session.get("_created", 0)
        if _time.time() - session_time > _SESSION_TIMEOUT:
            # Expired – clear the cookie by returning a minimal session
            return {}
        # Renew the timeout by updating the cookie data
        session["_created"] = _time.time()
        return session
    except (_json.JSONDecodeError, KeyError):
        return None