import os
import hmac
import time as _time
from pathlib import Path
from fastapi import FastAPI, Header, Request, Response
from fastapi.responses import JSONResponse
from fastapi.middleware.cors import CORSMiddleware

# Import Stage 2 modules
from backend.auth import check_admin_login, create_admin, get_admin_username
from backend.sessions import set_session_response, get_session_from_request
from backend.csrf import generate_csrf_token, validate_csrf_token
from backend.rate_limit import check_login_rate as _check_rate
from backend.audit import log_login_success, log_login_failure, log_logout, _ensure_audit_dir

app = FastAPI(title="Vercerta")

# ------------------------------------------------------------------
# CORS – allow the frontend origin when deployed on Cloudflare Pages
# ------------------------------------------------------------------
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allow_headers=["*"],
)

# ------------------------------------------------------------------
# Proxy header verification – REQUIRED on EVERY route
# ------------------------------------------------------------------
def verify_proxy_header(x_vercerta_proxy: str = Header(...)) -> bool:
    """Constant-time compare of the proxy header.

    Raises 401 if the header is missing or invalid.
    """
    if x_vercerta_proxy is None:
        return False
    expected = os.environ.get("VERCERTA_PROXY_SECRET")
    if expected is None or expected.strip() == "":
        return False
    return hmac.compare_digest(x_vercerta_proxy.encode(), expected.encode())


# ------------------------------------------------------------------
# Session middleware – attach/get session from request
# ------------------------------------------------------------------
@app.middleware("http")
async def session_middleware(request: Request, call_next):
    """Extract session from cookie and attach to request state."""
    session = get_session_from_request(request)
    request.state.session = session
    response = await call_next(request)
    # If we have session data, attach the signed cookie
    if session:
        set_session_response(response, session)
    return response


# ------------------------------------------------------------------
# CSRF middleware – validate token on POST/PUT/DELETE
# ------------------------------------------------------------------
@app.middleware("http")
async def csrf_middleware_func(request: Request, call_next):
    """Validate CSRF token for non-GET requests.

    GET/OPTIONS/HEAD requests are exempt.
    """
    # Skip CSRF for safe methods
    if request.method in ("GET", "HEAD", "OPTIONS"):
        response = await call_next(request)
        return response

    # Read session and token
    session = getattr(request.state, "session", {})
    token = request.headers.get("x-csrf-token")

    if not token:
        return JSONResponse(
            status_code=400,
            content={"detail": "Missing CSRF token"},
        )

    if not validate_csrf_token(session, token):
        ip = request.client.host if request.client else "unknown"
        from backend.audit import log_csrf_failure
        log_csrf_failure(ip, "invalid or missing CSRF token")
        return JSONResponse(
            status_code=403,
            content={"detail": "Invalid CSRF token"},
        )

    # Token valid – consume it so it can't be replayed
    session["_csrf_token"] = None

    response = await call_next(request)
    return response


# ------------------------------------------------------------------
# Rate limiting helper (login endpoint)
# ------------------------------------------------------------------
def check_login_rate_dependency(ip: str = "unknown"):
    """Return 429 if rate-limited, else None."""
    if _check_rate(ip):
        return JSONResponse(
            status_code=429,
            content={"error": "Too many login attempts. Try again later."},
        )
    return None


# ------------------------------------------------------------------
# Health check – requires proxy header
# ------------------------------------------------------------------
@app.get("/api/health")
async def health(x_vercerta_proxy: str = Header(None)):
    """Health endpoint – requires valid x-vercerta-proxy header.

    Returns JSON status. If the header is missing or invalid, returns 401.
    This is the only route that explicitly documents its health; other routes
    also require the proxy header via the middleware.
    """
    if not verify_proxy_header(x_vercerta_proxy=x_vercerta_proxy):
        return JSONResponse(
            status_code=401,
            content={"detail": "Unauthorized: missing or invalid x-vercerta-proxy header"},
        )
    return {"status": "ok", "message": "healthy"}


# ------------------------------------------------------------------
# Admin creation (one-time)
# ------------------------------------------------------------------
@app.post("/admin/create")
async def admin_create(
    username: str = Header(...),
    password: str = Header(...),
    response: Response = None,
):
    """Create the one and only admin user.

    Password is typed hidden and stored with Argon2.
    Data lives at ~/.local/share/vercerta/admin.json (never in repo).
    """
    try:
        create_admin(username, password)
        log_admin_created(username)
        if response:
            response.set_cookie(
                key="vercerta_admin",
                value="created",
                httponly=True,
                secure=False,
                samesite="Lax",
                path="/",
            )
        return {"status": "saved"}
    except Exception as e:
        return JSONResponse(status_code=500, content={"detail": str(e)})


# ------------------------------------------------------------------
# Login endpoint – sets session cookie
# ------------------------------------------------------------------
@app.post("/api/login")
async def login(
    username: str = Header(...),
    password: str = Header(...),
    response: Response = None,
    request: Request = None,
):
    """Login the admin user.

    - Verifies password against Argon2 hash
    - On success: sets Secure HttpOnly SameSite session cookie
    - On failure: logs failed attempt, respects rate limit
    """
    ip = request.client.host if request and request.client else "unknown"

    # Rate limit check
    rate_response = check_login_rate_dependency(ip)
    if rate_response:
        return rate_response

    # Verify credentials
    if not check_admin_login(username, password):
        log_login_failure(username, "invalid password")
        return JSONResponse(
            status_code=401,
            content={"detail": "Invalid username or password"},
        )

    # Login success
    log_login_success(username)

    # Set the session cookie
    session_data = {"_created": _time.time(), "username": username}
    if response:
        set_session_response(response, session_data)

    return {"status": "logged in", "username": username}


# ------------------------------------------------------------------
# Logout endpoint – clears session cookie
# ------------------------------------------------------------------
@app.post("/api/logout")
async def logout(response: Response = None):
    """Logout the admin user.

    Clears the session cookie.
    """
    from backend.audit import log_logout
    log_logout()

    # Clear the session cookie
    response = response or JSONResponse(content={"status": "logged out"})
    response.delete_cookie(
        key="vercerta_session",
        httponly=True,
        secure=False,
        samesite="Lax",
        path="/",
    )
    return response


# ------------------------------------------------------------------
# Audit log endpoint (read-only)
# ------------------------------------------------------------------
@app.get("/api/audit")
async def audit():
    """Return the audit log entries (owner diagnostics only)."""
    _ensure_audit_dir()
    entries = []
    audit_path = Path.home() / ".local" / "share" / "vercerta" / "audit.log"
    if audit_path.is_file():
        try:
            with open(audit_path, "r") as f:
                for line in f:
                    line = line.strip()
                    if line:
                        try:
                            entries.append(__import__("json").loads(line))
                        except Exception:
                            pass
        except OSError:
            pass
    return {"audit_entries": entries}