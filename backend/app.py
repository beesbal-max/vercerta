import os
from fastapi import FastAPI, Header
from fastapi.responses import JSONResponse
import hmac

app = FastAPI()

# The proxy secret is set by the owner in ~/.config/vercerta/secrets.env
# VERCERTA_PROXY_SECRET=your-secret-value
# The owner sets this and reads it via the environment at runtime.


def verify_proxy_header(x_vercerta_proxy: str = Header(None)) -> bool:
    """Constant-time compare of the proxy header."""
    if x_vercerta_proxy is None:
        return False
    # Read the expected secret from environment variable
    expected = os.environ.get("VERCERTA_PROXY_SECRET", "test-proxy-secret")
    return hmac.compare_digest(x_vercerta_proxy.encode(), expected.encode())


@app.get("/api/health")
async def health(x_vercerta_proxy: str = Header(None)):
    if not verify_proxy_header(x_vercerta_proxy=x_vercerta_proxy):
        return JSONResponse(
            status_code=401,
            content={"detail": "Unauthorized: missing or invalid x-vercerta-proxy header"},
        )
    return {"status": "ok", "message": "healthy"}