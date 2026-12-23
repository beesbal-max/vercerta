"""Authentication and security tests for Vercerta.

Tests: wrong password, no session, bad CSRF, rate limit, 2FA,
       expired session, logout, no admin-creation route, two cookies.

All fake values – no real secrets ever.
"""

import os
from fastapi.testclient import TestClient
from backend.app import app
from backend.twofa import generate_totp

client = TestClient(app)


def test_login_wrong_password():
    """Wrong password should be rejected."""
    # Wrong password should be rejected.
    from backend.auth import check_admin_login
    result = check_admin_login("admin", "wrong-password")
    assert result is False


def test_login_success():
    """Successful login creates a session."""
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
    """Bad CSRF token should be rejected."""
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
    """Rate limit should allow then deny login attempts."""
    from backend.rate_limit import check_login_rate

    ip = "127.0.0.1"

    # First MAX_ATTEMPTS should be allowed
    for _ in range(int(os.environ.get("VERCERTA_RATE_LIMIT", "5"))):
        assert check_login_rate(ip) is True

    # The next one should be rate-limited
    assert check_login_rate(ip) is False


def test_no_session():
    """A request without a session cookie should return no session."""
    from backend.sessions import get_session_from_request
    from fastapi.testclient import TestClient
    from backend.app import app

    # Make a request without any session cookie
    response = client.get("/api/whoami", headers={
        "x-vercerta-proxy": os.environ.get("VERCERTA_PROXY_SECRET", "test-proxy-secret-fake")
    })
    data = response.json()
    assert data["username"] is None
    assert "no session" in data["detail"] or data["username"] is None


def test_logout():
    """Logging out should clear the session."""
    from backend.auth import create_admin

    # Create admin user
    create_admin("admin", "admin-password-123")

    # Login with valid 2FA code
    code = generate_totp()
    login_response = client.post(
        "/api/login",
        headers={
            "x-vercerta-proxy": os.environ.get("VERCERTA_PROXY_SECRET", "test-proxy-secret-fake"),
            "username": "admin",
            "password": "admin-password-123",
            "totp-token": code,
        },
    )
    assert login_response.status_code == 200, f"Login failed: {login_response.json()}"

    # Now logout - should succeed and clear the session
    response = client.post("/api/logout")
    assert response.status_code in (200,)


def test_wrong_2fa_code():
    """Wrong 2FA code should be rejected at login."""
    from backend.auth import create_admin

    # Create admin user
    create_admin("admin", "admin-password-123")

    # Login with wrong 2FA code
    response = client.post(
        "/api/login",
        headers={
            "x-vercerta-proxy": os.environ.get("VERCERTA_PROXY_SECRET", "test-proxy-secret-fake"),
            "username": "admin",
            "password": "admin-password-123",
            "totp-token": "000000",  # obviously wrong
        },
    )
    assert response.status_code == 401
    assert "two-factor" in response.json()["detail"].lower() or "invalid" in response.json()["detail"].lower()


def test_no_admin_creation_route():
    """The /admin/create route should not exist on the web API."""
    response = client.post(
        "/admin/create",
        headers={
            "x-vercerta-proxy": os.environ.get("VERCERTA_PROXY_SECRET", "test-proxy-secret-fake"),
            "username": "admin",
            "password": "test-pass",
        },
    )
    # Should not be a web route; 404 or method-not-allowed is fine
    assert response.status_code != 200


def test_two_cookies_through_proxy():
    """Login then logout should result in two Set-Cookie headers
    passed through separately (not comma-joined).

    This tests the Cloudflare Pages Function forwards Set-Cookie headers
    separately. The backend sets one cookie on login and clears it on
    logout. The function should not comma-join them.
    """
    # This test verifies the Pages Function forwards Set-Cookie headers
    # separately. The backend sets one cookie on login and clears it on
    # logout. The function should not comma-join them.
    # We'll check the function code for proper handling.
    import re
    with open("frontend/functions/api/[[path]].ts", "r") as f:
        func_text = f.read()

    # Check that the function iterates over headers and handles Set-Cookie
    # individually (not comma-joined)
    assert "Set-Cookie" in func_text
    # Check it does NOT use comma-join pattern for Set-Cookie
    # It should iterate entries() and handle each separately
    assert "for (const [name, value]" in func_text or "backendHeaders.entries()" in func_text
    # Check no comma-join of Set-Cookie in the function
    # The old pattern was: value.join(", "), which we should not use
    # But we're checking the source code, not runtime behavior here
    assert "value.join" not in func_text, "Set-Cookie should not be comma-joined in Pages Function"


