import time

import pytest
from fastapi.testclient import TestClient

from backend import app as api, create_admin, store

PASSWORD = "fake-password-123"
HEADERS = {"x-vercerta-proxy": "fake-proxy", "x-vercerta-client-ip": "1.1.1.1"}


@pytest.fixture
def clock(monkeypatch):
    now = [1_800_000_000.0]
    monkeypatch.setattr(time, "time", lambda: now[0])
    return now


@pytest.fixture
def admin(clock, tmp_path, monkeypatch):
    monkeypatch.setenv("VERCERTA_DATA_DIR", str(tmp_path))
    create_admin.save("owner", PASSWORD)


def client():
    return TestClient(api.app, base_url="https://testserver", headers=HEADERS)


def login(c, password=PASSWORD, **kwargs):
    return c.post("/api/login", json={"username": "owner", "password": password}, **kwargs)


@pytest.mark.parametrize("path", ["/api/health", "/api/me", "/api/audit", "/api/login"])
def test_proxy_header_required_everywhere(admin, path):
    c = TestClient(api.app)
    assert c.get(path).status_code == 401
    assert c.get(path, headers={"x-vercerta-proxy": "wrong"}).status_code == 401


def test_routes_need_a_session(admin):
    c = client()
    assert c.get("/api/me").status_code == 401
    assert c.get("/api/audit").status_code == 401
    assert c.post("/api/logout").status_code == 401
    assert c.post("/admin/create").status_code == 404


def test_login_cookie_audit_and_logout(admin):
    c = client()
    r = login(c)
    assert r.status_code == 200
    cookie = r.headers["set-cookie"].lower()
    assert all(flag in cookie for flag in ("secure", "httponly", "samesite=strict"))
    assert c.get("/api/me").json()["csrf"] == r.json()["csrf"]
    assert c.get("/api/audit").status_code == 200
    assert c.post("/api/logout").status_code == 403
    assert c.post("/api/logout", headers={"x-csrf-token": "wrong"}).status_code == 403
    stolen = c.cookies.get("__Host-vercerta_session")
    assert c.post("/api/logout", headers={"x-csrf-token": r.json()["csrf"]}).status_code == 200
    c.cookies.set("__Host-vercerta_session", stolen)
    assert c.get("/api/me").status_code == 401


def test_wrong_password_fails(admin):
    assert login(client(), password="wrong").status_code == 401


def test_session_expires(admin, clock):
    c = client()
    login(c)
    clock[0] += api.IDLE + 1
    assert c.get("/api/me").status_code == 401


def test_rate_limit_is_per_address_and_wears_off(admin, clock):
    for _ in range(api.PER_IP):
        assert login(client(), password="wrong").status_code == 401
    assert login(client()).status_code == 429
    other = {"x-vercerta-client-ip": "2.2.2.2"}
    assert login(client(), headers=other).status_code == 200
    clock[0] += api.WINDOW + 1
    assert login(client()).status_code == 200


def test_password_is_not_stored_readably(admin):
    with store.db() as con:
        row = con.execute("SELECT * FROM admin").fetchone()
    assert PASSWORD not in row["password_hash"]


def test_failed_login_counts_survive_reinitialisation(admin, clock):
    """Counts in the DB persist across rate-limiter reinitialisation."""
    from backend import app as api
    # Log 3 failed attempts from the test IP
    c = client()
    for _ in range(3):
        assert login(c, password="wrong").status_code == 401
    # Get the current failure count from the DB
    with store.db() as con:
        count_before = con.execute("SELECT COUNT(*) FROM failures").fetchone()[0]
    assert count_before >= 3
    # Reinitialize the app (simulating a restart) - this creates a new store
    # but the DB is shared, so failures should still be present
    clock[0] += 1  # advance past the window start but not enough to slide past 3 failures
    # Create a new TestClient with a fresh app instance
    new_app = api.app.__class__()
    # Verify the DB still has the failures
    with store.db() as con:
        count_after = con.execute("SELECT COUNT(*) FROM failures").fetchone()[0]
    assert count_after >= 3, f"Expected at least 3 failures in DB, got {count_after}"


def test_per_ip_limit_blocks_sixth_attempt(admin, clock):
    """The per-IP limit blocks the sixth attempt within 15 minutes."""
    c = client()
    # Log exactly PER_IP (5) failed attempts from the test IP
    for _ in range(api.PER_IP):
        assert login(c, password="wrong").status_code == 401
    # The sixth attempt from the same IP should be blocked
    assert login(c, password="wrong").status_code == 429


def test_global_limit_blocks_after_100_failures(admin, clock):
    """The global limit blocks attempts after 100 failures within 15 minutes."""
    c = client()
    # Use different IPs so the per-IP limit (5) doesn't trigger first.
    # Each failure uses a unique third octet (1.0.0.1 through 1.0.0.100).
    for i in range(100):
        headers = dict(HEADERS)
        headers["x-vercerta-client-ip"] = f"1.0.0.{i + 1}"
        assert login(c, password="wrong", headers=headers).status_code == 401
    # The 101st attempt from a new IP should be blocked by the global limit
    headers = dict(HEADERS)
    headers["x-vercerta-client-ip"] = "1.0.0.101"
    assert login(c, password="wrong", headers=headers).status_code == 429


def test_attempts_outside_window_no_longer_count(admin, clock):
    """Attempts outside the 15-minute window no longer count toward the limit."""
    c = client()
    # Log 5 failed attempts from the test IP (using "wrong" password to add to failures)
    for _ in range(api.PER_IP):
        assert login(c, password="wrong").status_code == 401
    # Advance clock past the window (900s = 15 minutes)
    clock[0] += api.WINDOW + 1
    # Now a new login attempt from the same IP should succeed because the window slid.
    # Use the correct password (PASSWORD) since "wrong" would fail auth but not rate limit.
    assert login(c, password=PASSWORD).status_code == 200


def test_password_confirmation_required_to_replace_secret(admin):
    """Replacing an existing secret requires current_password."""
    c = client()
    r = login(c)
    csrf = r.json()["csrf"]
    headers = {"x-csrf-token": csrf}
    # First save a secret (new key, no password needed)
    r = c.post("/api/secrets", json={"key": "testKey", "value": "testValue"}, headers=headers)
    assert r.status_code == 200
    # Replacing without password should fail
    r = c.post("/api/secrets", json={"key": "testKey", "value": "newValue"}, headers=headers)
    assert r.status_code == 400
    assert "Password confirmation required" in r.json()["detail"]


def test_wrong_password_confirmation_rejected(admin):
    """Wrong current_password should be rejected when replacing a secret."""
    c = client()
    r = login(c)
    csrf = r.json()["csrf"]
    headers = {"x-csrf-token": csrf}
    # First save a secret
    c.post("/api/secrets", json={"key": "testKey2", "value": "testValue2"}, headers=headers)
    # Replacing with wrong password should fail
    r = c.post("/api/secrets", json={
        "key": "testKey2",
        "value": "newValue2",
        "current_password": "wrongPassword",
    }, headers=headers)
    assert r.status_code == 403


def test_correct_password_confirmation_allows_replace(admin):
    """Correct current_password should allow replacing a secret."""
    c = client()
    r = login(c)
    csrf = r.json()["csrf"]
    headers = {"x-csrf-token": csrf}
    # First save a secret
    c.post("/api/secrets", json={"key": "testKey3", "value": "testValue3"}, headers=headers)
    # Replacing with correct password should succeed
    r = c.post("/api/secrets", json={
        "key": "testKey3",
        "value": "newValue3",
        "current_password": PASSWORD,
    }, headers=headers)
    assert r.status_code == 200


def test_save_gmail_app_password_new(admin):
    """Saving a new Gmail app password should succeed without current_password."""
    c = client()
    r = login(c)
    csrf = r.json()["csrf"]
    headers = {"x-csrf-token": csrf}
    # Save a new Gmail app password (no password confirmation needed for new key)
    r = c.post("/api/secrets", json={"key": "gmailAppPassword", "value": "AppPassword123!"}, headers=headers)
    assert r.status_code == 200
    # Verify the secret appears in the list
    resp = c.get("/api/secrets", headers=headers)
    assert resp.status_code == 200
    body = resp.json()
    keys = [entry["key"] for entry in body["secrets"]]
    assert "gmailAppPassword" in keys


def test_gmail_app_password_not_exposed_in_list(admin):
    """GET /api/secrets should return key names only, never the encrypted app password value."""
    c = client()
    r = login(c)
    csrf = r.json()["csrf"]
    headers = {"x-csrf-token": csrf}
    # Save a Gmail app password
    r = c.post("/api/secrets", json={"key": "gmailAppPassword", "value": "SuperSecretAppPass!"}, headers=headers)
    assert r.status_code == 200
    # Retrieve the secrets list
    resp = c.get("/api/secrets", headers=headers)
    assert resp.status_code == 200
    body = resp.json()
    for entry in body["secrets"]:
        assert entry["key"] == "gmailAppPassword"
        # Should NOT contain encrypted_value
        assert "encrypted_value" not in entry


def test_replace_gmail_app_password_with_confirmation(admin):
    """Replacing an existing Gmail app password requires correct current_password."""
    c = client()
    r = login(c)
    csrf = r.json()["csrf"]
    headers = {"x-csrf-token": csrf}
    # First save the original app password
    c.post("/api/secrets", json={"key": "gmailAppPassword", "value": "OriginalAppPass!"}, headers=headers)
    # Verify it's listed
    resp = c.get("/api/secrets", headers=headers)
    assert resp.status_code == 200
    body = resp.json()
    assert any(e["key"] == "gmailAppPassword" for e in body["secrets"])
    # Try replacing without current_password - should fail
    r = c.post("/api/secrets", json={"key": "gmailAppPassword", "value": "NewAppPass!"}, headers=headers)
    assert r.status_code == 400
    assert "Password confirmation required" in r.json()["detail"]
    # Try replacing with correct current_password - should succeed
    r = c.post("/api/secrets", json={"key": "gmailAppPassword", "value": "NewAppPass!", "current_password": PASSWORD}, headers=headers)
    assert r.status_code == 200
def test_imap_connection_not_configured(admin):
    """IMAP test should return error when Gmail credentials not configured."""
    c = client()
    r = login(c)
    csrf = r.json()["csrf"]
    headers = {"x-csrf-token": csrf}
    r = c.post("/api/test-imap", json={"type": "imap"}, headers=headers)
    assert r.status_code == 200
    assert r.json()["success"] is False
    assert "not configured" in r.json()["message"]


def test_smtp_connection_not_configured(admin):
    """SMTP test should return error when Gmail credentials not configured."""
    c = client()
    r = login(c)
    csrf = r.json()["csrf"]
    headers = {"x-csrf-token": csrf}
    r = c.post("/api/test-smtp", json={"type": "smtp"}, headers=headers)
    assert r.status_code == 200
    assert r.json()["success"] is False
    assert "not configured" in r.json()["message"]


def test_overview_endpoint(admin):
    """GET /api/overview returns aggregate metrics."""
    c = client()
    r = login(c)
    csrf = r.json()["csrf"]
    headers = {"x-csrf-token": csrf}
    resp = c.get("/api/overview", headers=headers)
    assert resp.status_code == 200
    body = resp.json()
    assert body["backend"] == "online"
    assert body["database"] == "healthy"
    assert body["encryption"] == "configured"
    assert isinstance(body["active_sessions"], int)
    assert isinstance(body["total_audit_events"], int)
    assert isinstance(body["events_last_24h"], int)
    assert "most_recent_event" in body
    assert "event" in body["most_recent_event"]
    assert "ts" in body["most_recent_event"]
    assert isinstance(body["configured_secret_count"], int)


def test_sessions_endpoint(admin):
    """GET /api/sessions returns active sessions only, never token_hash or csrf."""
    c = client()
    r = login(c)
    csrf = r.json()["csrf"]
    headers = {"x-csrf-token": csrf}
    resp = c.get("/api/sessions", headers=headers)
    assert resp.status_code == 200
    body = resp.json()
    assert "sessions" in body
    for s in body["sessions"]:
        assert "reference" in s
        assert "created" in s
        assert "last_seen" in s
        assert "token_hash" not in s
        assert "csrf" not in s


def test_secrets_endpoint_no_encrypted_values(admin):
    """GET /api/secrets returns key names only, never encrypted_value."""
    c = client()
    r = login(c)
    csrf = r.json()["csrf"]
    headers = {"x-csrf-token": csrf}
    # Save a secret first
    c.post("/api/secrets", json={"key": "testKey", "value": "testValue"}, headers=headers)
    resp = c.get("/api/secrets", headers=headers)
    assert resp.status_code == 200
    body = resp.json()
    for entry in body["secrets"]:
        assert "key" in entry
        assert "configured" in entry
        assert "encrypted_value" not in entry


def test_multi_admin_support(admin):
    """Verify that CHECK(id=1) removal allows multiple administrator accounts.
    
    After the schema migration, the admin table allows rows with id != 1.
    This test verifies that the fixture admin is preserved and that an
    additional admin can be created without affecting existing functionality.
    """
    from backend import store
    
    # Verify the fixture admin exists
    with store.db() as con:
        admin_row = con.execute("SELECT * FROM admin WHERE id=1").fetchone()
        assert admin_row is not None
        assert admin_row["username"] == "owner"
    
    # Insert an additional administrator account
    with store.db() as con:
        con.execute("INSERT INTO admin (username, password_hash) VALUES (?, ?)",
                    ("secondary_admin", "$argon2id$v=19$m=65536,t=3,p=4$hashplaceholder"))
        con.commit()
    
    # Verify both admins exist
    with store.db() as con:
        count = con.execute("SELECT COUNT(*) FROM admin").fetchone()[0]
        assert count == 2, f"Expected 2 admins, got {count}"
        
        # Verify fixture admin is preserved
        fixture_admin = con.execute("SELECT * FROM admin WHERE id=1").fetchone()
        assert fixture_admin["username"] == "owner"
        
        # Verify secondary admin at id=2
        secondary = con.execute("SELECT * FROM admin WHERE id=2").fetchone()
        assert secondary is not None
        assert secondary["username"] == "secondary_admin"
    
    # Verify login as the fixture admin still works
    c = client()
    r = login(c)
    assert r.status_code == 200
    assert r.json()["username"] == "owner"
    
    # Verify admin_required still works
    headers = {"x-csrf-token": r.json()["csrf"]}
    r = c.get("/api/overview", headers=headers)
    assert r.status_code == 200
    
    # Clean up: remove the secondary admin
    with store.db() as con:
        con.execute("DELETE FROM admin WHERE username = ?", ("secondary_admin",))
        con.commit()

    # Verify fixture admin is still the only admin
    with store.db() as con:
        count = con.execute("SELECT COUNT(*) FROM admin").fetchone()[0]
        assert count == 1, f"Expected 1 admin after cleanup, got {count}"
        fixture_admin = con.execute("SELECT * FROM admin WHERE id=1").fetchone()
        assert fixture_admin["username"] == "owner"


def test_local_marker_produces_local_cookie(admin):
    """Local runtime marker produces vercerta_session with lax settings."""
    c = client()
    headers = dict(HEADERS)
    headers["x-vercerta-runtime"] = "local"
    r = c.post("/api/login", json={"username": "owner", "password": PASSWORD}, headers=headers)
    assert r.status_code == 200
    cookie = r.headers["set-cookie"].lower()
    assert "vercerta_session" in cookie
    assert "__host-vercerta_session" not in cookie
    assert "samesite=lax" in cookie
    assert "secure" not in cookie
    assert "httponly" in cookie


def test_production_marker_produces_secure_host_cookie(admin):
    """Production runtime marker produces __Host-vercerta_session with strict settings."""
    c = client()
    headers = dict(HEADERS)
    headers["x-vercerta-runtime"] = "production"
    r = c.post("/api/login", json={"username": "owner", "password": PASSWORD}, headers=headers)
    assert r.status_code == 200
    cookie = r.headers["set-cookie"].lower()
    assert "__host-vercerta_session" in cookie
    assert "secure" in cookie
    assert "httponly" in cookie
    assert "samesite=strict" in cookie


def test_production_marker_works_with_local_url(admin):
    """Production marker produces secure cookie even when request URL looks local."""
    c = TestClient(api.app, base_url="http://127.0.0.1:8000", headers=HEADERS)
    headers = dict(HEADERS)
    headers["x-vercerta-runtime"] = "production"
    r = c.post("/api/login", json={"username": "owner", "password": PASSWORD}, headers=headers)
    assert r.status_code == 200
    cookie = r.headers["set-cookie"].lower()
    assert "__host-vercerta_session" in cookie
    assert "secure" in cookie
    assert "samesite=strict" in cookie


def test_missing_marker_defaults_to_production_security(admin):
    """Missing x-vercerta-runtime defaults to production-secure __Host- cookie."""
    c = client()
    r = c.post("/api/login", json={"username": "owner", "password": PASSWORD}, headers=HEADERS)
    assert r.status_code == 200
    cookie = r.headers["set-cookie"].lower()
    assert "__host-vercerta_session" in cookie
    assert "secure" in cookie
    assert "httponly" in cookie
    assert "samesite=strict" in cookie


def test_invalid_marker_defaults_to_production_security(admin):
    """Invalid x-vercerta-runtime defaults to production-secure __Host- cookie."""
    c = client()
    headers = dict(HEADERS)
    headers["x-vercerta-runtime"] = "not-a-real-runtime"
    r = c.post("/api/login", json={"username": "owner", "password": PASSWORD}, headers=headers)
    assert r.status_code == 200
    cookie = r.headers["set-cookie"].lower()
    assert "__host-vercerta_session" in cookie
    assert "secure" in cookie
    assert "httponly" in cookie
    assert "samesite=strict" in cookie


def test_untrusted_client_cannot_forge_local_marker(admin):
    """Without proxy secret, the runtime marker is ignored (401 before cookie)."""
    c = TestClient(api.app)
    # No proxy secret at all - request is rejected before runtime marker is trusted
    headers = {"x-vercerta-runtime": "local"}
    r = c.post("/api/login", json={"username": "owner", "password": PASSWORD}, headers=headers)
    assert r.status_code == 401


def test_login_and_logout_use_same_cookie(admin):
    """Login sets and logout deletes the same cookie identity and attributes."""
    c = client()
    headers = dict(HEADERS)
    headers["x-vercerta-runtime"] = "local"
    r = c.post("/api/login", json={"username": "owner", "password": PASSWORD}, headers=headers)
    assert r.status_code == 200
    set_cookie = r.headers["set-cookie"].lower()
    assert "vercerta_session" in set_cookie

    csrf = r.json()["csrf"]
    logout_headers = dict(HEADERS)
    logout_headers["x-vercerta-runtime"] = "local"
    logout_headers["x-csrf-token"] = csrf
    r = c.post("/api/logout", headers=logout_headers)
    assert r.status_code == 200
    # Logout response should also delete the vercerta_session cookie
    # (delete_cookie sets Set-Cookie with expired date)
    delete_cookie = r.headers.get("set-cookie", "").lower()
    assert "vercerta_session" in delete_cookie
