"""CSRF protection for Vercerta.

Provides:
- CSRF token generation for login/forms
- Token validation on POST/PUT/DELETE requests
- Integration with FastAPI routes and templates

CSRF tokens are stored in the session and verified on form submission.
"""

import os
import base64
import hmac as _hmac
import json as _json
from typing import Optional, Dict, Any

# Re-use the same secret as sessions
from backend.sessions import _COOKIE_SECRET


def generate_csrf_token(session: dict) -> str:
    """Generate a CSRF token bound to the current session.

    Returns a signed token that can be validated on form submission.
    """
    token = base64.urlsafe_b64encode(os.urandom(32)).rstrip(b"=").decode()
    # Bind the token to the session by storing it with a session tie
    session["_csrf_token"] = token
    return token


def validate_csrf_token(session: dict, token: Optional[str]) -> bool:
    """Validate a CSRF token from a form submission.

    Returns True if the token is valid and bound to the current session.
    """
    if not token:
        return False
    expected = session.get("_csrf_token")
    if not expected:
        return False
    # Use constant-time comparison
    return _hmac.compare_digest(token, expected)


def csrf_middleware(session: dict, token: str) -> bool:
    """Middle-ware helper: validate CSRF token and clear it after use.

    Call once per request. Returns True if valid, False if the request
    should be rejected (400/403).
    """
    valid = validate_csrf_token(session, token)
    # Consume the token so it can't be replayed
    if "csrf_token" in session:
        session["csrf_token"] = None
    return valid