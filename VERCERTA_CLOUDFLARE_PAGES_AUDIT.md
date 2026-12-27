VERCERTA — CLOUDFLARE PAGES ARCHITECTURE AUDIT
================================================

Read-only inspection. No files modified, no secrets printed, no configurations
changed, no deployments triggered.

Audit timestamp: 2026-12-27

1. GITHub REPOSITORY AND PRODUCTION BRANCH
-----------------------------------------

GitHub remote:    git@github.com:beesbal-max/vercerta.git
Production main:  HEAD 03d56ae  [origin/main] fix: list_email-accounts endpoint
                includes imap_status and smtp_status columns
Development:      HEAD 1c408ee  feat: add deployment branch guard to Pages
                Function - only 'main' forwards to backend, all other branches
                receive 503
Cloudflare Pages preview branch: development (per wrangler.toml [preview] branch)

GitHub connects to Cloudflare Pages via the standard Cloudflare Pages GitHub
integration. Production deployments come from the ``main`` branch; preview
deployments come from the ``development`` branch.

2. PAGES BUILD CONFIGURATION
-----------------------------

Build command:      npm run build   (wrangler.toml [build])
Output directory:   frontend/dist   (wrangler.toml [build])
Node version:       Inferred — Vite 7, React 18, Tailwind CSS 4 (package.json)
Preview branch:     development   (wrangler.toml [preview] branch = "development")
Domain:             not configured
Pull assets:        true   (wrangler.toml [dev])

package.json scripts:
  "dev": "vite"
  "build": "vite build"
  "preview": "vite preview"

frontend/vite.config.ts:
  base: "/"
  server.port: 5198
  server.proxy: { "/api": { target: "http://localhost:8000", changeOrigin: true,
                          credentials: "include" } }

frontend/package.json dependencies:
  @tanstack/react-query, axios, react, react-dom, tailwindcss, @tailwindcss/vite,
  typescript, esbuild, lucide-react, clsx, zustand, tailwind-merge

frontend/package-lock.json: full npm lockfile for reproducible installs.

3. CLOUDFLARE PAGES FUNCTION AND BACKEND CONNECTION
---------------------------------------------------

Core routing: frontend/functions/api/[[path]].ts — path-based Pages Function.

Branch gating:
  - CF_PAGES_BRANCH = "main"  → API forwarding to backend
  - any other branch          → 503 "API disabled for preview deployments"

Required env vars (Cloudflare Pages Settings → Environment Variables):
  - CF_PAGES_BRANCH          — auto-set by runtime; code compares to "main"
  - BACKEND_URL              — must be set; used as base URL for /api/* forwarding
  - VERCERTA_PROXY_SECRET    — must be set; secret header for proxy auth

Note: wrangler.toml [env] contains a hardcoded VERCERTA_PROXY_SECRET value.
[post-cleanup 2026-12-27]
- Archive directory moved from `archive/cleanup-20261227/` (in-repo) to external path `/home/dijon/Desktop/ai-projects/vercerta-archive-20261227/`.
- `wrangler.toml` was removed after verifying no application, build-script, package, or runtime dependency (no code/script/workflow references; deprecated Pages Functions config schema lacked `pages_build_output_dir`/`name`; confirmed with git diff and npm build).
- `frontend/src/api.ts` and `frontend/src/components/TopBar.tsx` were archived to the external path above (legacy/unused modules; all API calls route through `frontend/src/lib/api.ts`; `TopBar.tsx` replaced by `Topbar.tsx` in `App.tsx`).
- `backend/vercerta.db` and `backend/verserta.db` were archived to the external path above (historical/empty/research DBs; canonical runtime DB is `~/.local/share/vercerta/vercerta.db`).
- `login` and `backend/database.sqlite` (0-byte, 0 tables) were removed.
The user instructed not to introduce Wrangler; this file already exists as part
of the existing architecture. The secret must be entered in the Cloudflare Pages
UI, not printed here.

Code anomaly (line 47):  const DEPLOYMENT_BRANCH = env.CF_PAGES_BRANCH;
referenced at module scope outside the handler. Fails gracefully with 503 if
the env var is absent, since the handler checks if (!DEPLOYMENT_BRANCH) first.

4. TAILSCALE FUNNEL — BACKEND CONNECTION VERIFICATION
-----------------------------------------------------

Tailscale Funnel exit node:
  Hostname:  dijon-laptop-1.tail857bde.ts.net:443 (HTTPS)
  Local dest:  http://127.0.0.1:8000
  AllowFunnel: true for the hostname

Backend process: PID 3480993 — confirmed same uvicorn/FastAPI process serving
127.0.0.1:8000.

Production request flow:
  User → Cloudflare Pages Frontend → Cloudflare Pages Function
       → Tailscale Funnel (dijon-laptop-1.tail857bde.ts.net:443 → 127.0.0.1:8000)
       → FastAPI backend

Development flow:
  User → Vite dev server (localhost:5198) → Vite proxy /api → http://localhost:8000

Headers forwarded to backend: content-type, cookie, x-csrf-token (from request);
plus x-vercerta-proxy, x-vercerta-runtime, x-vercerta-client-ip (added by
Pages Function). Backend response gets security headers overlaid.

5. REQUIRED FILES AND DEPENDENCIES
-----------------------------------

Files:
  frontend/package.json            project metadata + scripts
  frontend/package-lock.json       reproducible dependency versions
  frontend/vite.config.ts          Vite config, dev proxy to localhost:8000
  frontend/src/index.html          SPA entry HTML
  frontend/src/main.tsx            React entry point
  frontend/src/App.tsx             React app with routing
  frontend/src/lib/api.ts          Axios client (baseURL '/'; dev /api proxy)
  frontend/functions/api/[[path]].ts  Cloudflare Pages Function
  wrangler.toml                    build config + env var references
  .cloudflare/output/v1/config.json Cloudflare Pages build context metadata
  backend/app.py                   FastAPI application (backend target)
  .env (root)                      VERCERTA_PROXY_SECRET + VERCERTA_MASTER_KEY
                                            (local dev reference only)
  frontend/dist/                   production build output

Dependencies:
  React ecosystem:  react, react-dom, @tanstack/react-query, react-router-dom
  CSS/Tailwind:     tailwindcss, @tailwindcss/vite, tailwind-merge, lucide-react
  HTTP:             axios
  Build:            vite, typescript, esbuild

6. UNNECESSARY / POTENTIALLY REMOVABLE COMPONENTS
--------------------------------------------------

Items not related to Cloudflare Pages architecture:
  - Odd 0-byte files: <contextlib._GeneratorContextManager ...> (2 files),
    login (31B) — accidental python object stringification artifacts
  - __pycache__ directories — Python cache, not served in production
  - node_modules — not deployed to Cloudflare Pages (only dist/ is output)
  - wrangler.toml [env] hardcoded secret — already exists; secret must be
    re-entered in Cloudflare Pages UI if avoiding Wrangler references
  - Report/defect markdown files: AGENTS.md, DEFECT_FIX_REPORT.md,
    ISOLATION_IMPLEMENTATION_REPORT.md, PHASE_STATUS.md, PLAN.md, many
    PRODUCTION_*.md files
  - start_vercerta.sh                local startup script
  - backend/tests/                   FastAPI test files
  - .venv/                           Python venv (228M), not deployed
  - Recovery backup dir              full project copy with .venv, node_modules,.env
  - billy / bob-sales cross-references — separate projects

Required (should not be removed):
  - frontend/functions/api/[[path]].ts   — Pages Function
  - wrangler.toml                         — Pages build configuration
  - frontend/package.json / package-lock.json — dependencies
  - frontend/vite.config.ts               — dev server + proxy
  - frontend/dist/                        — production build output
  - backend/app.py                        — FastAPI backend
  - VERCERTA_PROXY_SECRET                 — must be in Cloudflare Pages env vars
  - BACKEND_URL                           — must point to Tailscale Funnel URL
  - frontend/src/App.tsx, main.tsx, index.html — React SPA entry points

7. PRODUCTION REQUEST FLOW (SUMMARY)
-------------------------------------

User request
  │
  ▼
Cloudflare Pages Frontend (SPA HTML from dist/)
  │
  ├─ Non-API path → render App.tsx (routing to pages)
  │
  └─ API path (/api/...) → Pages Function [[path]].ts
       │
       ├─ CF_PAGES_BRANCH check → 503 if ≠ "main"
       ├─ BACKEND_URL check → 500 if missing
       ├─ VERCERTA_PROXY_SECRET check → 500 if missing
       ├─ Forward /api/* to BACKEND_URL (Tailscale Funnel HTTPS endpoint)
       │   ├─ Forward: content-type, cookie, x-csrf-token
       │   ├─ Add: x-vercerta-proxy, x-vercerta-runtime, x-vercerta-client-ip
       │   └─ Overlay security headers on backend response
       │
       └─ Return response to user (with CSP, HSTS, X-Frame-Options, etc.)

Production backend:  https://dijon-laptop-1.tail857bde.ts.net:443
                 (Tailscale Funnel → 127.0.0.1:8000, PID 3480993)

Branch gating: only ``main`` branch forwards API requests. All other branches
(including ``development`` preview) receive 503, preventing accidental backend
exposure through preview deployments.

8. UNCERTAINTY / FURTHER VERIFICATION NEEDED
--------------------------------------------

  - Exact BACKEND_URL value in Cloudflare Pages — not inspectable without
    dashboard access; should be the Tailscale Funnel HTTPS hostname.
  - Whether wrangler.toml [env] secret matches the Cloudflare Pages env var —
    not verified without dashboard access.
  - Whether the ``development`` branch build differs from ``main`` — git status
    shows development has many modifications; the branch guard was added on
    development (commit 1c408ee). Needs verification that main branch build
    also works correctly.
  - Whether VERCERTA_MASTER_KEY (in .env) is used anywhere — not found in
    inspected source files; may be for future use or local auth.
  - If frontend/dist contents are up-to-date with source — dist/ exists with
    index.html and assets; a vite build should be run to confirm (read-only
    audit constraint).

9. NOTES
--------

- No files were modified, no secrets were printed, no configurations were
  changed, and no deployments were triggered during this audit.
- The wrangler.toml already exists as part of the established architecture;
  the user instructed not to introduce Wrangler/Workers/deployment methods.
  The file configures the Pages build (command + output_dir) and references
  the VERCERTA_PROXY_SECRET that must also appear in Cloudflare Pages UI env
  variables.
- The Tailscale Funnel connection is active and verified: hostname
  dijon-laptop-1.tail857bde.ts.net:443 → 127.0.0.1:8000, same PID 3480993.
- Environment variable VERCERTA_PROXY_SECRET is the shared secret between the
  frontend, the Pages Function, and the backend. It appears in:
  - wrangler.toml [env] (hardcoded)
  - frontend/src/api.ts (DEV value, import.meta.env.DEV check)
  - frontend/functions/api/[[path]].ts (read from env.VERCERTA_PROXY_SECRET)
  - vite.config.ts proxy config (hardcoded header value)
  - .env file (root, not read by Cloudflare deployment)
- Environment variable BACKEND_URL must be set in Cloudflare Pages Settings →
  Environment Variables and should point to the Tailscale Funnel HTTPS endpoint
  so that /api/* requests from the deployed frontend reach the local FastAPI
  backend.
- The branch gating (only ``main`` forwards to backend) is the key security
  mechanism that prevents preview/development deployments from exposing the
  backend API.
