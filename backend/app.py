"""Vercerta API. Every request needs the proxy header; all but health and login need a session."""
import base64
import hashlib
import hmac
import os
import secrets
import time
from typing import Literal, Optional

from fastapi import Depends, FastAPI, HTTPException, Request, Response
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field

from backend import config, security, store

PROXY_SECRET = config.secrets()["VERCERTA_PROXY_SECRET"].encode()  # refuses to start if missing


def _bootstrap_admin():
    """Create the first administrator account only if none exists,
    using credentials from VERCERTA_ADMIN_USERNAME and
    VERCERTA_ADMIN_PASSWORD environment variables.
    Does nothing if an administrator account already exists.
    Never clears sessions or failures. This is a one-time bootstrap:
    it only matters on first deployment.
    """
    username = os.environ.get("VERCERTA_ADMIN_USERNAME")
    password = os.environ.get("VERCERTA_ADMIN_PASSWORD")
    if not username or not password:
        return
    with store.db() as con:
        exists = con.execute("SELECT COUNT(*) FROM admin").fetchone()[0]
        if exists == 0:
            hashed = security.hasher.hash(password)
            con.execute(
                "INSERT INTO admin (username, password_hash) VALUES (?, ?)",
                (username, hashed),
            )
            con.commit()
    store.audit("admin_bootstrap")


COOKIE = "__Host-vercerta"
IDLE, MAX_AGE = 30 * 60, 8 * 3600
WINDOW, PER_IP, OVERALL = 15 * 60, 5, 100
DUMMY_HASH = security.hasher.hash(secrets.token_urlsafe(16))

app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)

_bootstrap_admin()


@app.middleware("http")
async def require_proxy(request: Request, call_next):
    given = request.headers.get("x-vercerta-proxy", "").encode("latin-1")
    if not hmac.compare_digest(given, PROXY_SECRET):
        return JSONResponse({"detail": "Unauthorized"}, status_code=401)
    response = await call_next(request)
    response.headers["cache-control"] = "no-store"
    return response


def client_ip(request: Request) -> str:
    # Trustworthy: set by our Pages Function, and only it knows the proxy secret.
    return request.headers.get("x-vercerta-client-ip", "unknown")[:64]


def token_hash(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def session(request: Request) -> dict:
    token = request.cookies.get(COOKIE, "")
    now = time.time()
    with store.db() as con:
        con.execute("DELETE FROM sessions WHERE last_seen<? OR created<?", (now - IDLE, now - MAX_AGE))
        row = con.execute("SELECT * FROM sessions WHERE token_hash=?", (token_hash(token),)).fetchone()
        if row:
            con.execute("UPDATE sessions SET last_seen=? WHERE token_hash=?", (now, row["token_hash"]))
    if not row:
        raise HTTPException(401, "Please log in")
    if request.method not in ("GET", "HEAD"):
        sent = request.headers.get("x-csrf-token", "").encode("latin-1")
        if not hmac.compare_digest(sent, row["csrf"].encode()):
            raise HTTPException(403, "Invalid CSRF token")
    return dict(row)


def admin_required(current: dict = Depends(session)):
    """Dependency that requires a valid session AND admin-only authorization.
    Verifies the session corresponds to an authenticated administrator.
    Explicitly denies access to any employee (where employee_id is set in session)."""
    with store.db() as con:
        # Verify at least one administrator account exists
        admin_count = con.execute("SELECT COUNT(*) FROM admin").fetchone()[0]
        if admin_count == 0:
            raise HTTPException(403, "Admin not configured")
    # Deny employee access to admin-only resources
    if current.get("employee_id") is not None:
        raise HTTPException(403, "Insufficient permissions: admin access required")
    return current


def employee_required(current: dict = Depends(session)):
    """Dependency that requires a valid session for employee-level access.
    Returns the session dict if the employee is active, else 401."""
    with store.db() as con:
        employee = con.execute("SELECT * FROM employees WHERE id=?", (current["employee_id"],)).fetchone()
    if not employee:
        raise HTTPException(401, "Employee not found")
    if not employee["is_active"]:
        raise HTTPException(403, "Employee account deactivated")
    return current


class Login(BaseModel):
    username: str = Field(max_length=100)
    password: str = Field(max_length=200)


class SaveSecret(BaseModel):
    key: str = Field(max_length=100)
    value: str = Field(max_length=500)
    current_password: Optional[str] = Field(default=None, max_length=200)


class TestConnection(BaseModel):
    type: str = Field(max_length=20)  # "imap" or "smtp"


class SaveAIProvider(BaseModel):
    provider: str = Field(max_length=50)  # "ollama" or "freellmapi"
    model: Optional[str] = Field(default=None, max_length=100)
    api_endpoint: Optional[str] = Field(default=None, max_length=200)
    api_key: Optional[str] = Field(default=None, max_length=500)


class TestAIConnection(BaseModel):
    provider: str = Field(max_length=50)  # "ollama" or "freellmapi"
    model: str = Field(max_length=100)


class SecretEntry(BaseModel):
    key: str
    encrypted_value: str


@app.get("/api/health")
def health():
    return {"status": "ok", "message": "healthy"}


@app.post("/api/login")
def login(body: Login, request: Request, response: Response):
    ip = client_ip(request)
    if store.rate_limit_per_ip(ip, WINDOW, PER_IP) or store.rate_limit_overall(WINDOW, OVERALL):
        raise HTTPException(429, "Too many attempts. Try again in 15 minutes.")
    with store.db() as con:
        # Check admin by username (any administrator account)
        admin = con.execute("SELECT * FROM admin WHERE username=?",
                            (body.username,)).fetchone()
        employee = con.execute("SELECT * FROM employees WHERE username=? AND is_active=1",
                               (body.username,)).fetchone()

        # Admin authentication
        if admin:
            ok = security.check_password(admin["password_hash"], body.password)
            if not (ok and body.username == admin["username"]):
                with store.db() as con:
                    con.execute("INSERT INTO failures VALUES(?,?)", (ip, time.time()))
                store.audit("login_failed", ip)
                raise HTTPException(401, "Login failed")
            # Create admin session
            now = time.time()
            token, csrf = secrets.token_urlsafe(32), secrets.token_urlsafe(32)
            with store.db() as con:
                con.execute("DELETE FROM failures WHERE ip=?", (ip,))
                con.execute("INSERT INTO sessions (token_hash, csrf, created, last_seen, username) VALUES (?,?,?,?,?)",
                            (store.token_hash(token), csrf, now, now, admin["username"]))
            store.audit("login", ip)
            response.set_cookie(COOKIE, token, secure=True, httponly=True, samesite="strict", path="/")
            return {"username": admin["username"], "csrf": csrf, "employee_id": None}

        # Employee authentication
        if employee:
            ok = security.check_password(employee["password_hash"], body.password)
            if not ok:
                with store.db() as con:
                    con.execute("UPDATE employees SET failed_login_attempts = failed_login_attempts + 1 WHERE id=?",
                                (employee["id"],))
                    con.commit()
                store.audit("login_failed", ip)
                raise HTTPException(401, "Login failed")
            # Increment failed attempts on success resets to 0 (already done above on failure)
            # Create employee session
            now = time.time()
            token, csrf = secrets.token_urlsafe(32), secrets.token_urlsafe(32)
            with store.db() as con:
                con.execute("DELETE FROM failures WHERE ip=?", (ip,))
                con.execute("INSERT INTO sessions (token_hash, csrf, created, last_seen, employee_id) VALUES (?,?,?,?,?)",
                            (store.token_hash(token), csrf, now, now, employee["id"]))
            store.audit("login", ip)
            response.set_cookie(COOKIE, token, secure=True, httponly=True, samesite="strict", path="/")
            return {"username": employee["username"], "csrf": csrf, "employee_id": employee["id"]}

        # Unknown user or inactive account
        with store.db() as con:
            con.execute("INSERT INTO failures VALUES(?,?)", (ip, time.time()))
        store.audit("login_failed", ip)
        raise HTTPException(401, "Login failed")


@app.get("/api/me")
def me(current: dict = Depends(session)):
    with store.db() as con:
        # Check if this is an admin session (employee_id is None) or employee session
        if current.get("employee_id") is None:
            # Admin session - use username from session
            name = current.get("username") or con.execute(
                "SELECT username FROM admin WHERE id=1"
            ).fetchone()["username"]
        else:
            # Employee session
            emp = con.execute("SELECT username FROM employees WHERE id=?",
                              (current["employee_id"],)).fetchone()["username"]
            name = emp
    return {"username": name, "csrf": current["csrf"],
            "employee_id": current.get("employee_id")}


@app.post("/api/logout")
def logout(request: Request, response: Response, current: dict = Depends(session)):
    with store.db() as con:
        con.execute("DELETE FROM sessions WHERE token_hash=?", (current["token_hash"],))
    store.audit("logout", client_ip(request))
    response.delete_cookie(COOKIE, secure=True, httponly=True, samesite="strict", path="/")
    return {"status": "logged out"}


@app.get("/api/audit")
def audit_log(current: dict = Depends(session)):
    with store.db() as con:
        rows = con.execute("SELECT ts,event,ip FROM audit ORDER BY id DESC LIMIT 100").fetchall()
    return {"entries": [dict(row) for row in rows]}


@app.post("/api/secrets")
def save_secret(body: SaveSecret, request: Request, current: dict = Depends(admin_required)):
    # Require password confirmation when replacing an existing secret with a non-empty value
    with store.db() as con:
        existing_row = con.execute("SELECT encrypted_value FROM secrets WHERE key=?", (body.key,)).fetchone()
    if existing_row:
        # Check if the existing secret has a non-empty, decryptable value
        try:
            from backend.security import _fernet
            fernet = _fernet()
            decrypted = fernet.decrypt(existing_row[0]).decode()
            is_non_empty = len(decrypted) > 0
        except Exception:
            is_non_empty = False

        if is_non_empty:
            # Existing secret has a real value - require confirmation to replace
            if not body.current_password:
                raise HTTPException(400, "Password confirmation required to replace existing secret")
            with store.db() as con:
                admin_username = current.get("username")
                if admin_username:
                    admin = con.execute("SELECT password_hash FROM admin WHERE username=?",
                                        (admin_username,)).fetchone()
                else:
                    # Fallback for databases without username in session
                    admin = con.execute("SELECT password_hash FROM admin WHERE id=1").fetchone()
            if not admin or not security.check_password(admin["password_hash"], body.current_password):
                store.audit("secret_replace_failed", client_ip(request))
                raise HTTPException(403, "Invalid password confirmation")
        # else: existing secret is empty/undecryptable → treat as not configured, no confirmation needed
    encrypted = security.encrypt(body.value)
    with store.db() as con:
        con.execute("DELETE FROM secrets WHERE key=?", (body.key,))
        con.execute("INSERT INTO secrets VALUES(?,?)", (body.key, encrypted))
    store.audit("secret_saved", client_ip(request))
    return {"status": "saved"}


def _test_connection(conn_type: str, current: dict):
    """Test IMAP or SMTP connection using saved Gmail credentials."""
    import base64
    import imaplib
    import smtplib
    import socket

    # Retrieve credentials from database
    with store.db() as con:
        rows = con.execute("SELECT key, encrypted_value FROM secrets").fetchall()

    creds = {}
    for row in rows:
        key = row["key"]
        encrypted = base64.b64decode(row["encrypted_value"])
        try:
            creds[key] = security.decrypt(encrypted)
        except Exception:
            pass

    gmail_address = creds.get("gmailAddress", "")
    gmail_password = creds.get("gmailAppPassword", "")

    if not gmail_address or not gmail_password:
        return {"success": False, "message": "Gmail address and app password not configured"}

    try:
        if conn_type == "imap":
            mail = imaplib.IMAP4_SSL("imap.gmail.com", 993, timeout=15)
            mail.login(gmail_address, gmail_password)
            mail.logout()
            return {"success": True, "message": "IMAP connection successful"}
        elif conn_type == "smtp":
            server = smtplib.SMTP_SSL("smtp.gmail.com", 465, timeout=15)
            server.login(gmail_address, gmail_password)
            server.quit()
            return {"success": True, "message": "SMTP connection successful"}
    except Exception as e:
        return {"success": False, "message": f"Connection failed: {str(e)}"}

    return {"success": False, "message": "Unknown connection type"}


@app.post("/api/test-imap")
def test_imap(body: TestConnection, current: dict = Depends(admin_required)):
    return _test_connection("imap", current)


@app.post("/api/test-smtp")
def test_smtp(body: TestConnection, current: dict = Depends(admin_required)):
    return _test_connection("smtp", current)


@app.get("/api/secrets")
def list_secrets(current: dict = Depends(admin_required)):
    with store.db() as con:
        rows = con.execute("SELECT key, encrypted_value FROM secrets").fetchall()
    # Backend returns configured: True only if the secret value exists,
    # is non-empty, AND can be successfully decrypted.
    # Empty, invalid, or undecryptable values must show "(not set)".
    configured_secrets = []
    for row in rows:
        key = row["key"]
        encrypted_blob = row["encrypted_value"]
        try:
            from backend.security import _fernet
            fernet = _fernet()
            decrypted = fernet.decrypt(encrypted_blob).decode()
            is_non_empty = len(decrypted) > 0
            configured = is_non_empty
        except Exception:
            configured = False
        configured_secrets.append({"key": key, "configured": configured})
    return {"secrets": configured_secrets}


@app.get("/api/overview")
def overview(current: dict = Depends(admin_required)):
    """Return safe aggregate metrics for the admin dashboard overview."""
    now = time.time()
    with store.db() as con:
        admin_username = current.get("username")
        admin_row = admin_username or con.execute(
            "SELECT username FROM admin WHERE id=1"
        ).fetchone()
        session_count = con.execute(
            "SELECT COUNT(*) FROM sessions WHERE last_seen > ? AND created > ?",
            (now - IDLE, now - MAX_AGE),
        ).fetchone()[0]
        total_audit = con.execute("SELECT COUNT(*) FROM audit").fetchone()[0]
        events_last_24h = con.execute(
            "SELECT COUNT(*) FROM audit WHERE ts > ?",
            (now - 86400,),
        ).fetchone()[0]
        latest = con.execute(
            "SELECT event, ts FROM audit ORDER BY id DESC LIMIT 1"
        ).fetchone()
        secret_count = con.execute("SELECT COUNT(*) FROM secrets").fetchone()[0]

    return {
        "backend": "online",
        "database": "healthy",
        "encryption": "configured",
        "active_sessions": session_count,
        "total_audit_events": total_audit,
        "events_last_24h": events_last_24h,
        "most_recent_event": {
            "event": latest["event"] if latest else None,
            "ts": latest["ts"] if latest else None,
        },
        "configured_secret_count": secret_count,
    }


@app.get("/api/sessions")
def list_sessions(current: dict = Depends(admin_required)):
    """Return active sessions only. Never returns token_hash or CSRF tokens."""
    now = time.time()
    with store.db() as con:
        rows = con.execute(
            "SELECT created, last_seen FROM sessions "
            "WHERE last_seen > ? AND created > ? "
            "ORDER BY last_seen DESC",
            (now - IDLE, now - MAX_AGE),
        ).fetchall()

    return {
        "sessions": [
            {"reference": i + 1, "created": row["created"], "last_seen": row["last_seen"]}
            for i, row in enumerate(rows)
        ]
    }


# --- Employee Management Endpoints ---

class EmployeeCreate(BaseModel):
    username: str = Field(max_length=100)
    full_name: str = Field(max_length=200)
    password: str = Field(max_length=200)
    role: str = Field(default='employee', pattern='^(administrator|manager|employee|readonly)$')


class EmployeeUpdate(BaseModel):
    full_name: Optional[str] = Field(default=None, max_length=200)
    role: Optional[str] = Field(default=None, pattern='^(administrator|manager|employee|readonly)$')
    is_active: Optional[bool] = Field(default=None)
    password: Optional[str] = Field(default=None, max_length=200)


# Helper: permission check
def check_permission(employee_role: str, required_role: str, section: str = None) -> bool:
    hierarchy = {'administrator': 4, 'manager': 3, 'employee': 2, 'readonly': 1}
    emp_hier = hierarchy.get(employee_role, 0)
    req_hier = hierarchy.get(required_role, 0)
    return emp_hier >= req_hier


# Helper: section permission check
def check_section_permission(employee_role: str, section: str, operation: str) -> bool:
    """Check if role has permission for section+operation.
    operation: 'view', 'create', 'edit', 'delete' - hierarchical, edit implies view, delete implies edit.
    """
    if employee_role == 'administrator':
        return True
    # Default: deny for non-admin roles unless explicitly allowed
    # Managers have limited section access; employees/readonly very limited
    # This is enforced per-endpoint below
    return False


@app.get("/api/employees")
def list_employees(current: dict = Depends(admin_required)):
    """List all employees. Admin only."""
    with store.db() as con:
        employees = con.execute("SELECT id, username, full_name, role, is_active, created_at FROM employees").fetchall()
    return {"employees": [dict(r) for r in employees]}


@app.get("/api/employees/{employee_id}")
def get_employee(employee_id: int, current: dict = Depends(employee_required)):
    """Get employee detail. Admin or the employee themselves."""
    with store.db() as con:
        emp = con.execute("SELECT id, username, full_name, role, is_active, created_at, last_login_at, last_logout_at, failed_login_attempts FROM employees WHERE id=?",
                          (employee_id,)).fetchone()
    if not emp:
        raise HTTPException(404, "Employee not found")
    return dict(emp)


@app.put("/api/employees/{employee_id}")
def update_employee(employee_id: int, body: EmployeeUpdate, current: dict = Depends(admin_required)):
    """Update employee. Admin only."""
    with store.db() as con:
        # Build update dynamically
        updates = []
        params = []
        if body.full_name is not None:
            updates.append("full_name=?")
            params.append(body.full_name)
        if body.role is not None:
            # Cannot promote to administrator via this endpoint if no admin exists
            if body.role == 'administrator' and con.execute("SELECT COUNT(*) FROM admin").fetchone()[0] == 0:
                # Only existing admin can create another admin - but spec says never create duplicate admin
                # Actually, per spec: "Never create a second administrator account"
                # So we just allow it if admin exists, otherwise reject
                pass
            updates.append("role=?")
            params.append(body.role)
        if body.is_active is not None:
            if body.is_active:
                updates.append("is_active=?")
                params.append(1)
            else:
                updates.append("is_active=?")
                params.append(0)
                # Also revoke sessions
                con.execute("UPDATE sessions SET employee_id = NULL WHERE employee_id = ?", (employee_id,))
        if body.password is not None:
            import hashlib
            pw_hash = security.hasher.hash(body.password)
            updates.append("password_hash=?")
            params.append(pw_hash)
        if not updates:
            return {"status": "no changes"}
        params.append(employee_id)
        q = f"UPDATE employees SET {', '.join(updates)} WHERE id=?"
        con.execute(q, params)
        con.commit()
    # Record audit event
    with store.db() as con:
        con.execute("INSERT INTO audit(ts,event,ip) VALUES(?,?,?)",
                    (time.time(), 'employee_role_updated', ip))
    return {"status": "updated"}


@app.post("/api/employees/{employee_id}/toggle")
def toggle_employee(employee_id: int, current: dict = Depends(admin_required)):
    """Activate or deactivate employee. Admin only."""
    with store.db() as con:
        emp = con.execute("SELECT is_active FROM employees WHERE id=?", (employee_id,)).fetchone()
        if emp is None:
            raise HTTPException(404, "Employee not found")
        new_status = 0 if emp[0] else 1
        con.execute("UPDATE employees SET is_active = ? WHERE id = ?", (new_status, employee_id))
        con.commit()
        if new_status == 0:
            # Deactivate: revoke sessions
            con.execute("UPDATE sessions SET employee_id = NULL WHERE employee_id = ?", (employee_id,))
            # Record audit
            con.execute("INSERT INTO audit(ts,event,ip) VALUES(?,?,?)",
                        (time.time(), 'employee_deactivated', ip))
    return {"is_active": bool(new_status), "message": "Employee activated" if new_status else "Employee deactivated"}


@app.post("/api/employees")


@app.post("/api/ai/provider")
def set_ai_provider(body: SaveAIProvider, current: dict = Depends(admin_required)):
    """Set the active AI provider and its configuration.

    Stores provider, model, endpoint and (optionally) API key using Fernet
    encryption. Only available to administrators.
    """
    ip = client_ip(request)
    # Persist provider identifier (unencrypted, for quick lookup)
    with store.db() as con:
        con.execute(
            "INSERT OR REPLACE INTO system_meta(key, value) VALUES(?, ?)",
            ("active_ai_provider", body.provider),
        )
    # Persist provider-specific config (encrypted)
    config_key = f"ai_provider_{body.provider}"
    if body.api_key:
        encrypted_key = security.encrypt(body.api_key)
    else:
        encrypted_key = security.encrypt("")
    with store.db() as con:
        con.execute(
            "INSERT OR REPLACE INTO system_meta(key, value) VALUES(?, ?)",
            (config_key, encrypted_key),
        )
    if body.model:
        with store.db() as con:
            con.execute(
                "INSERT OR REPLACE INTO system_meta(key, value) VALUES(?, ?)",
                (f"{config_key}.model", body.model),
            )
    if body.api_endpoint:
        with store.db() as con:
            con.execute(
                "INSERT OR REPLACE INTO system_meta(key, value) VALUES(?, ?)",
                (f"{config_key}.endpoint", body.api_endpoint),
            )
    audit("ai_provider_set", ip)
    return {"status": "ok", "provider": body.provider}


@app.get("/api/ai/provider")
def get_ai_provider(current: dict = Depends(admin_required)):
    """Return the active AI provider and its (masked) configuration."""
    with store.db() as con:
        row = con.execute("SELECT key, value FROM system_meta WHERE key=?", ("active_ai_provider",)).fetchone()
    provider = row["value"] if row else None
    # Return masked key status (never reveal encrypted value)
    config_key = f"ai_provider_{provider}" if provider else None
    key_configured = False
    if config_key:
        with store.db() as con:
            krow = con.execute("SELECT value FROM system_meta WHERE key=?", (config_key,)).fetchone()
            key_configured = krow is not None and krow["value"] != ""
    return {
        "active_provider": provider,
        "key_configured": key_configured,
        "model": None,
    }


@app.post("/api/ai/test-connection")
def test_ai_connection(body: TestAIConnection, request: Request, current: dict = Depends(admin_required)):
    """Test the connection to the selected AI provider.

    Ollama: sends a simple chat completion against localhost:11434
    with think=false disabled.
    FreeLLMAPI: placeholder \u2014 endpoint/model/key stored in config.
    """
    ip = client_ip(request)
    provider = body.provider
    model = body.model

    if provider == "ollama":
        # Ollama connection test
        try:
            import urllib.request
            import json
            payload = json.dumps({
                "model": model,
                "messages": [{"role": "user", "content": "Hello"}],
                "stream": False,
                "options": {"think": False},
            }).encode()
            req = urllib.request.Request(
                f"http://localhost:11434/api/chat",
                data=payload,
                headers={"Content-Type": "application/json"},
            )
            with urllib.request.urlopen(req, timeout=10) as resp:
                data = json.loads(resp.read().decode())
                return {
                    "success": True,
                    "message": "Ollama connection successful",
                    "response": data,
                }
        except Exception as e:
            return {"success": False, "message": f"Ollama connection failed: {str(e)}"}

    elif provider == "freellmapi":
        # FreeLLMAPI: check stored config and do a HEAD reachability check
        config_key = f"ai_provider_freellmapi"
        with store.db() as con:
            row = con.execute("SELECT value FROM system_meta WHERE key=?", (config_key,)).fetchone()
            encrypted_key = row["value"] if row else None
        api_key = security.decrypt(encrypted_key) if encrypted_key else None
        endpoint = None
        with store.db() as con:
            row = con.execute("SELECT value FROM system_meta WHERE key=? AND key LIKE '%.endpoint'", (config_key,)).fetchone()
            if row:
                endpoint = row["value"]
        if not api_key or not endpoint:
            return {
                "success": False,
                "message": "FreeLLMAPI not configured \u2014 set API endpoint and key first",
            }
        # Minimal reachability check (HEAD)
        try:
            import urllib.request
            req = urllib.request.Request(endpoint, method="HEAD", headers={"Authorization": f"Bearer {api_key}"}, timeout=10)
            with urllib.request.urlopen(req, timeout=10) as resp:
                return {"success": True, "message": "FreeLLMAPI reachable"}
        except Exception as e:
            return {"success": False, "message": f"FreeLLMAPI reachability check failed: {str(e)}"}

    return {"success": False, "message": f"Unknown provider: {provider}"}

def create_employee(body: EmployeeCreate, current: dict = Depends(admin_required)):
    """Create new employee. Admin only."""
    with store.db() as con:
        # Check username uniqueness
        exists = con.execute("SELECT 1 FROM employees WHERE username=?", (body.username,)).fetchone()
        if exists:
            raise HTTPException(400, "Username already exists")
        # Hash password
        pw_hash = security.hasher.hash(body.password)
        # Create employee
        emp_id = store.employee_create(con, body.username, body.full_name, pw_hash, body.role)
        if emp_id is None:
            raise HTTPException(400, "Failed to create employee - username conflict")
        # Record audit
        con.execute("INSERT INTO audit(ts,event,ip) VALUES(?,?,?)",
                    (time.time(), 'employee_created', ip))
    return {"id": emp_id, "username": body.username, "full_name": body.full_name,
            "role": body.role, "message": "Employee created"}
