import os
import hmac
from pathlib import Path
from fastapi import FastAPI, Header
from fastapi.responses import JSONResponse

app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)

# The proxy secret is loaded from ~/.config/vercerta/secrets.env
# The owner creates this file with:
#   VERCERTA_PROXY_SECRET=your-secret-value
#   VERCERTA_MASTER_KEY=your-master-key
#
# The file is loaded at startup via the environment. FastAPI/uvicorn
# should have the environment exported, or the owner sets it in the
# shell before running the server.
#
# NEVER hardcode or print the secret in code, tests, or logs.

# ---------------------------------------------------------------------------
# Load .env file manually if present (mirrors wrangler behavior but
# without printing values). The file at ~/.config/vercerta/secrets.env
# is expected to contain VAR=VALUE lines.
# ---------------------------------------------------------------------------
_ENV_PATH = Path.home() / ".config" / "vercerta" / "secrets.env"


def _load_env(env_path: Path) -> dict:
    """Load KEY=VALUE lines from an env file. Returns dict, silently skips bad lines."""
    env = {}
    if not env_path.is_file():
        return env
    try:
        with open(env_path, "r") as f:
            for line in f:
                line = line.strip()
                if not line or line.startswith("#"):
                    continue
                if "=" in line:
                    key, _, value = line.partition("=")
                    env[key.strip()] = value.strip()
    except Exception:
        # Never raise; just allow the app to start without the file.
        # The owner is responsible for ensuring the file exists and is readable.
        pass
    return env


# Populate os environment from the secrets file so os.environ.get works
_loaded = _load_env(_ENV_PATH)
for k, v in _loaded.items():
    os.environ.setdefault(k, v)

if not os.environ.get("VERCERTA_PROXY_SECRET", "").strip():
    raise SystemExit("VERCERTA_PROXY_SECRET is missing or empty")


def verify_proxy_header(x_vercerta_proxy: str = Header(None)) -> bool:
    """Constant-time compare of the proxy header.

    Refuses to start if VERCERTA_PROXY_SECRET is not set or is empty
    in the environment. The app will exit before FastAPI handles a request.
    """
    if x_vercerta_proxy is None:
        return False

    expected = os.environ.get("VERCERTA_PROXY_SECRET")
    if expected is None or expected.strip() == "":
        # Secret missing or empty – FastAPI should not have started.
        # This check is a safety net; the process should have already exited.
        return False

    return hmac.compare_digest(x_vercerta_proxy.encode(), expected.encode())


@app.get("/api/health")
async def health(x_vercerta_proxy: str = Header(None)):
    if not verify_proxy_header(x_vercerta_proxy=x_vercerta_proxy):
        return JSONResponse(
            status_code=401,
            content={"detail": "Unauthorized: missing or invalid x-vercerta-proxy header"},
        )
    return {"status": "ok", "message": "healthy"}