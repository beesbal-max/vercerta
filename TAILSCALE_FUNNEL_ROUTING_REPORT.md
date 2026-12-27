# VERCERTA — TAILSCALE FUNNEL ROUTING INVESTIGATION REPORT

## Read-Only Investigation — No Writes, No Changes, No Restarts
HISTORICAL SNAPSHOT — Records findings and system state at the time of writing. Do not use as current deployment or configuration instructions without re-verification.

### 1. Tailscale Serve/Funnel Configuration

The active Tailscale serve configuration (from `tailscale serve status --json`):

```json
{
    "TCP": {
        "443": {
            "HTTPS": true
        }
    },
    "Web": {
        "dijon-laptop-1.tail857bde.ts.net:443": {
            "Handlers": {
                "/": {
                    "Proxy": "http://127.0.0.1:8000"
                }
            }
        }
    },
    "AllowFunnel": {
        "dijon-laptop-1.tail857bde.ts.net:443": true
    }
}
```

**Exact mapping:**
- **Hostname**: `dijon-laptop-1.tail857bde.ts.net`
- **Port**: `443` (HTTPS)
- **Local destination**: `http://127.0.0.1:8000`
- **Funnel enabled**: Yes, `AllowFunnel` is true for this hostname

### 2. Process Listening on Destination Port

| Detail | Value |
|--------|-------|
| **PID** | 3480993 |
| **Application** | uvicorn |
| **Command** | `/home/dijon/Desktop/ai-projects/vercerta/.venv/bin/python3 /home/dijon/Desktop/ai-projects/vercerta/.venv/bin/uvicorn backend.app:app --host 127.0.0.1 --port 8000` |
| **Confirms with PID 3480993** | ✅ **MATCH** — same PID as local FastAPI |

### 3. PID Comparison

| Process | PID | Match |
|---------|-----|-------|
| Tailscale Funnel target (port 8000) | 3480993 | ✅ **SAME** |
| Local FastAPI (from earlier investigation) | 3480993 | ✅ **SAME** |

**Conclusion**: The Tailscale Funnel production requests and the local Vite→FastAPI requests both reach **the exact same process** (PID 3480993).

### 4. SQLite Database Path Used by the Process

The FastAPI process uses `config.data_dir()` from `backend/config.py`:

```python
def data_dir() -> Path:
    path = Path(os.environ.get("VERCERTA_DATA_DIR",
                               Path.home() / ".local/share/vercerta"))
    path.mkdir(parents=True, exist_ok=True, mode=0o700)
    return path
```

- `VERCERTA_DATA_DIR` environment variable: **NOT SET** in current environment
- Default: `Path.home() / ".local/share/vercerta"` = `/home/dijon/.local/share/vercerta`
- **Full SQLite path**: `/home/dijon/.local/share/vercerta/vercerta.db`

**Database contents** (verified read-only):
- Employees: **0 rows**
- Admins: 3 rows (testadmin, Owner, verify_user)
- Tables: sessions, failures, audit, secrets, employees, sqlite_sequence, admin, email_accounts, system_meta, ai_providers

### 5. Routing Chain: Local vs Production

#### LOCAL REQUEST FLOW
```
User → http://127.0.0.1:5198/ (Vite dev server)
     → Vite proxy: /api/* → http://localhost:8000
     → PID 3480993 (uvicorn backend.app:app)
     → VERCERTA_DATA_DIR: NOT SET
     → DB: /home/dijon/.local/share/vercerta/vercerta.db
     → Employees: 0 rows
```

#### PRODUCTION REQUEST FLOW (through Tailscale Funnel)
```
User → https://dijon-laptop-1.tail857bde.ts.net:443 (Tailscale Funnel)
     → Tailscale serve config: proxies to http://127.0.0.1:8000
     → PID 3480993 (uvicorn backend.app:app) ← SAME PROCESS
     → VERCERTA_DATA_DIR: NOT SET (same env config)
     → DB: /home/dijon/.local/share/vercerta/vercerta.db ← SAME DATABASE FILE
     → Employees: 0 rows
```

### 6. Critical Finding: SAME DATABASE

**Local and production requests reach the SAME process (PID 3480993) and the SAME SQLite database file (`/home/dijon/.local/share/vercerta/vercerta.db`).**

This is confirmed by three independent pieces of evidence:

1. **Tailscale serve status** explicitly maps `dijon-laptop-1.tail857bde.ts.net:443` → `http://127.0.0.1:8000`
2. **Both routing paths target PID 3480993** — the identical uvicorn process
3. **Both routing paths use the same `VERCERTA_DATA_DIR` configuration** — defaulting to `/home/dijon/.local/share/vercerta/vercerta.db` since the env var is not set in either case

### 7. Conclusion

| Verdict | Evidence |
|---------|----------|
| **SAME DATABASE** | ✅ **CONFIRMED** — Both local and production requests reach PID 3480993 and `/home/dijon/.local/share/vercerta/vercerta.db` |
| **Local employees**: 0 rows | ✅ Confirmed |
| **Production requests via Tailscale Funnel** → `127.0.0.1:8000` | ✅ Confirmed via `tailscale serve status` |
| **Same process PID 3480993** | ✅ Confirmed via `ps` |
| **Same SQLite file** | ✅ Confirmed via `config.data_dir()` and database inspection |

### Routing Diagram

```
LOCAL DEVELOPMENT                              PRODUCTION (TAILSCALE FUNNEL)
────────────────────────                      ────────────────────────
User → http://127.0.0.1:5198/                   User → https://dijon-laptop-1.tail857bde.ts.net:443
     → Vite dev server                           → Tailscale Funnel
     → proxies /api/* → http://localhost:8000    → proxies to http://127.0.0.1:8000
     → PID 3480993 (uvicorn)                     → PID 3480993 (uvicorn) ← SAME PROCESS
     → VERCERTA_DATA_DIR: not set                → VERCERTA_DATA_DIR: not set ← SAME CONFIG
     → DB: /home/dijon/.local/share/vercerta     → DB: /home/dijon/.local/share/vercerta ← SAME FILE
     → employees: 0 rows                         → employees: 0 rows
```

### Implications

⚠️ **Local development and production are NOT database-isolated** when Tailscale Funnel is active. Both environments share:
- The same uvicorn process (PID 3480993)
- The same SQLite database file (`/home/dijon/.local/share/vercerta/vercerta.db`)
- The same `VERCERTA_DATA_DIR` default configuration

This means any employee records written during local testing or production use would affect both environments. The earlier conclusion of "isolated databases" was incorrect under the current Tailscale Funnel configuration.

**No database writes, migrations, or changes were performed during this investigation.** This is a read-only finding documenting the existing routing configuration.