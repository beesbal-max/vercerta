# VERCERTA — PRODUCTION DATABASE TRACING REPORT

## Read-Only Investigation — No Writes, No Changes, No Restarts
HISTORICAL SNAPSHOT — Records findings and system state at the time of writing. Do not use as current deployment or configuration instructions without re-verification.

### 1. Production API Request Routing

The Cloudflare Pages Function at `frontend/functions/api/[[path]].ts` controls production request forwarding:

| Condition | Action |
|-----------|--------|
| `CF_PAGES_BRANCH !== "main"` | Returns HTTP 503 "API disabled for preview deployments" |
| `!env.BACKEND_URL` | Returns HTTP 500 "Missing BACKEND_URL" |
| `!env.VERCERTA_PROXY_SECRET` | Returns HTTP 500 "Missing VERCERTA_PROXY_SECRET" |
| Otherwise | Forwards `/api/*` routes to `new URL(env.BACKEND_URL)`; non-API routes serve the React app |

**Key code passages** (lines 47-83 of `[[path]].ts`):

```typescript
const DEPLOYMENT_BRANCH = env.CF_PAGES_BRANCH;

if (!DEPLOYMENT_BRANCH) {
    return fail(503, "API disabled for preview deployments");
}

if (DEPLOYMENT_BRANCH !== "main") {
    return fail(503, "API disabled for preview deployments");
}

if (!env.BACKEND_URL) return fail(500, "Missing BACKEND_URL");
if (!env.VERCERTA_PROXY_SECRET) return fail(500, "Missing VERCERTA_PROXY_SECRET");

...
const target = new URL(env.BACKEND_URL);
target.pathname = url.pathname;
target.search = url.search;
...
```

### 2. `BACKEND_URL` Destination — Unverified Read-Only

The `BACKEND_URL` value is **set in the Cloudflare Pages dashboard**, not visible in the local codebase or environment. Without dashboard access, the exact destination cannot be confirmed.

**What the code does:**
- `const target = new URL(env.BACKEND_URL);` — parses the env var as a URL
- `target.pathname = url.pathname;` — preserves the request path
- `target.search = url.search;` — preserves query parameters
- `fetch(target.toString(), ...)` — forwards the request

**What remains unverified:**
- The actual `BACKEND_URL` value in the Cloudflare dashboard
- Whether it points to an external hosted backend, a separate Cloudflare Workers instance, or a local process
- Whether production requests reach PID 3480993 (local uvicorn on port 8000)

### 3. Local Vite → FastAPI → SQLite Path — Confirmed

| Step | Detail |
|------|--------|
| User URL | `http://127.0.0.1:5198/` |
| Vite proxy | `/api/*` → `http://localhost:8000` (from `frontend/vite.config.ts`) |
| Receiving process | PID 3480993, uvicorn `backend.app:app` on `127.0.0.1:8000` |
| `VERCERTA_DATA_DIR` | **Not set** in current environment |
| `config.data_dir()` | Returns `/home/dijon/.local/share/vercerta` (from `backend/config.py`) |
| SQLite path | `/home/dijon/.local/share/vercerta/vercerta.db` |
| Database tables | `sessions, failures, audit, secrets, employees, sqlite_sequence, admin, email_accounts, system_meta, ai_providers` |
| Employee count | **0 rows** confirmed |

### 4. Production vs Local: Can They Share the Same Backend or Database?

**Unverified read-only.** The investigation cannot determine:

| Question | Status |
|----------|--------|
| Actual `BACKEND_URL` value (Cloudflare dashboard) | ❌ Not accessible |
| Whether production requests reach PID 3480993:port 8000 | ❌ Cannot confirm without dashboard |
| Production `VERCERTA_DATA_DIR` value | ❌ Not accessible locally |
| Whether production and local use the same SQLite file | ❌ Not proven without production DB path |
| Whether Cloudflare sandbox can access `/home/dijon/.local/share/` | ❌ Architecturally no, but not programmatically verified |

**What can be stated definitively:**
- Local dev uses `/home/dijon/.local/share/vercerta/vercerta.db` (local filesystem path)
- Production runs in a Cloudflare Pages sandbox with its own environment configuration
- The Cloudflare Pages Function forwards to whatever `BACKEND_URL` is configured in the dashboard
- The local Vite proxy targets `http://localhost:8000` (PID 3480993)

### 5. Employee Test Modifications — Confirmed Zero Impact

```python
import sqlite3
con = sqlite3.connect('/home/dijon/.local/share/vercerta/vercerta.db')
cur = con.cursor()
cur.execute('SELECT COUNT(*) FROM employees')
# Result: 0
```

Backend tests monkeypatch `VERCERTA_DATA_DIR` to temporary directories — they never modify the real local database.

### 6. Conclusion

| Verdict | Evidence |
|---------|----------|
| **PRODUCTION DESTINATION: NOT PROVEN** | `BACKEND_URL` set in Cloudflare dashboard; value inaccessible read-only |
| **LOCAL DATABASE: /home/dijon/.local/share/vercerta/vercerta.db** | Confirmed via `config.data_dir()`, running process, and database inspection |
| **PRODUCTION DATABASE: NOT PROVEN** | `VERCERTA_DATA_DIR` set in Cloudflare dashboard; path inaccessible read-only |
| **ISOLATION: NOT PROVEN** | Production backend destination and DB path cannot be confirmed without Cloudflare dashboard access |

## Final Routing Diagram

```
LOCAL DEVELOPMENT                              PRODUCTION (CLOUDFLARE PAGES)
────────────────────────                      ────────────────────────
User → http://127.0.0.1:5198/                   User → https://vercerta.pages.dev/
     → Vite dev server                           → Cloudflare Pages Function
     → proxies /api/* → http://localhost:8000    → checks CF_PAGES_BRANCH === "main"
     → PID 3480993 (uvicorn)                     → reads env.BACKEND_URL (dashboard)
     → VERCERTA_DATA_DIR not set                 → forwards /api/* to BACKEND_URL
     → DB: /home/dijon/.local/share/vercerta     → reads env.VERCERTA_PROXY_SECRET (dashboard)
     → employees: 0 rows                         → DB: Cloudflare sandbox storage
                                                            (VERCERTA_DATA_DIR from dashboard)
```

**The production backend destination, database path, and whether they share any resources with the local environment cannot be verified without Cloudflare dashboard access. The local environment is confirmed to use `/home/dijon/.local/share/vercerta/vercerta.db` with 0 employees.**