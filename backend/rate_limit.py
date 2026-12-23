"""Login rate limiting for Vercerta.

Simple in-memory rate limiter for login attempts.

Usage:
    from backend.rate_limit import check_login_rate

    def login_endpoint(request):
        if not check_login_rate(request.client.host):
            return JSONResponse(
                status_code=429,
                content={"error": "Too many login attempts"},
            )
        # ... proceed with login
"""

import os
import time as _time
from collections import defaultdict
from typing import Dict, List, Optional

# Per-IP attempt store – keyed by client IP
_attempts: Dict[str, List[float]] = defaultdict(list)

# Max attempts per window
_MAX_ATTEMPTS = int(os.environ.get("VERCERTA_RATE_LIMIT", "5"))
# Window in seconds
_WINDOW_SECONDS = int(os.environ.get("VERCERTA_RATE_WINDOW", "300"))  # 5 minutes


def _prune_attempts(ip: str) -> None:
    """Remove timestamps outside the current window for an IP."""
    now = _time.time()
    timestamps = _attempts[ip]
    _attempts[ip] = [t for t in timestamps if now - t < _WINDOW_SECONDS]


def check_login_rate(ip: str) -> bool:
    """Check whether a login attempt is allowed for the given IP.

    Returns True if the attempt is within the rate limit, False if
    the IP should be rate-limited (429 response).

    Logic:
    - Prune old timestamps
    - Count remaining attempts
    - If under limit, record this attempt and allow
    - If at/over limit, deny
    """
    _prune_attempts(ip)
    timestamps = _attempts[ip]

    if len(timestamps) < _MAX_ATTEMPTS:
        # Allow and record this attempt
        timestamps.append(_time.time())
        return True

    return False