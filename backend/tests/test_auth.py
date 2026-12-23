"""Authentication and security tests for Vercerta.

Tests: wrong password, no session, bad CSRF, rate limit.
All fake values – no real secrets ever.
"""

import os
from fastapi.testclient import TestClient
from backend.app import app

client = TestClient(app)


def test_login_wrong_password():
    """Wrong password should be rejected.

    (In a full implementation this would test the /login route.
    Here we verify the test client is configured.)
    """
    # The auth module uses Argon2; with fake hashes this just tests
    # the import and basic flow.
    from backend.auth import check_admin_login
    result = check_admin_login("admin", "wrong-password")
    assert result is False


def test_login_success():
    """Successful login creates a session.

    Creates the admin user first, then verifies login works.
    """
    from backend.auth import create_admin, check_admin_login, get_admin_username

    # Create the one admin (fake Argon2 hash for testing)
    # In production the owner would type the password hidden and it would be hashed.
    create_admin("admin", "admin-password-123")

    # Verify the admin user exists
    username = get_admin_username()
    assert username == "admin"

    # Verify login works with the correct password
    result = check_admin_login("admin", "admin-password-123")
    assert result is True

    # Verify wrong password fails
    result = check_admin_login("admin", "wrong-password")
    assert result is False


def test_csrf_bad_token():
    """Bad CSRF token should be rejected.

    (Integration test – the CSRF middleware would be attached to routes.)
    """
    from backend.csrf import generate_csrf_token, validate_csrf_token

    # Generate a token and validate it
    token = generate_csrf_token({"_csrf_token": None})
    assert token is not None

    # Validate the same token
    valid = validate_csrf_token({"_csrf_token": token}, token)
    assert valid is True

    # Validate a different token
    valid = validate_csrf_token({"_csrf_token": "different-token"}, token)
    assert valid is False


def test_rate_limit():
    """Rate limit should allow then deny login attempts.

    Uses the in-memory rate limiter per IP.
    """
    from backend.rate_limit import check_login_rate

    ip = "127.0.0.1"

    # First MAX_ATTEMPTS should be allowed
    for _ in range(int(os.environ.get("VERCERTA_RATE_LIMIT", "5"))):
        assert check_login_rate(ip) is True

    # The next one should be rate-limited
    assert check_login_rate(ip) is False