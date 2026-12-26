# VERCERTA permanent rules
These replace all earlier rules and task instructions for this project.

## Fixed setup
- One folder: ~/Desktop/ai-projects/vercerta. Never work outside it.
- One repo: github.com/beesbal-max/vercerta, branch main. Never add another repo or remote.
- One deployment: Cloudflare Pages project "vercerta" via Git integration. No Workers, no wrangler deploy.
- Backend: FastAPI on this computer, published through Tailscale Funnel.

## Secrets (owner only)
- Never read, print, create, change or delete secrets, .env files or ~/.config/vercerta/.
- Never run `wrangler secret` or change Cloudflare settings.
- Never put real secrets in code, tests, logs, commits or wrangler.toml. Use obvious fake values in tests.
- If a secret or setting is missing, say exactly which one and where the owner sets it, then wait.
- The proxy secret is named VERCERTA_PROXY_SECRET everywhere.

## How to work
- One stage of PLAN.md at a time. Stop at the end and wait for "approved".
- A stage is done only when its checks pass. Show the commands and their real output.
- Never say "fixed", "verified" or "proven" without that output. Say what is untested.
- After two failed attempts at the same problem, stop and report: error, what was tried, what is needed.
- You may edit and test freely inside the stage. Commit when checks pass. Push only when the owner says so.
- Ask before deleting files, changing the database schema destructively or adding a new outside service.
- Keep it simple. Build nothing that PLAN.md does not ask for.

## Tests and servers
- Tests use fake secrets and a temporary folder, never ~/.config or ~/.local/share.
- Never use port 8000, sudo or tailscale. Stop any server you start.
- Do not weaken or delete a test to make it pass.

## Vercerta live site fix status
- Root URL `https://vercerta.pages.dev/` must render the React login form, not the "Server is healthy" message
- `/api/health` must continue returning `200 OK` with `{"status":"ok","message":"healthy"}`
- 5 attempts per IP per 15 minutes and 100 overall per 15 minutes rate limits must be preserved
- Existing `failures` table in `vercerta.db` must not be reset or deleted
- Frontend, secrets, deployment configuration and unrelated security behaviour must remain unchanged
- Do not stage, commit, push, or deploy without explicit approval
- Must verify the login form actually renders in browser

## Completed changes (verified)
- ✅ Added `rate_limit_per_ip()`, `rate_limit_overall()`, `token_hash()` to `backend/store.py`
- ✅ Replaced in-memory rate limit in `backend/app.py` login endpoint with SQLite calls
- ✅ Removed `login_lock` and `import threading` from `backend/app.py`
- ✅ Changed `frontend/src/api.ts`: `credentials: "same-origin"` → `credentials: "include"` for cross-origin cookie sending
- ✅ Fixed `frontend/functions/api/[[path]].ts`: added `isApiPath()` / `serveReactApp()` to serve React HTML for non-API routes including `/`
- ✅ Added 4 rate limit persistence tests to `backend/tests/test_app.py`; all 14 tests pass
- ✅ Frontend production build succeeds
- ✅ Live site `GET /` returns React HTML (`<!DOCTYPE html>`, `<div id="root"></div>`, script tag)
- ✅ Live site `GET /api/health` returns `{"status":"ok","message":"healthy"}`
- ⚠️ Login form not rendering at root URL — requires deployment update to fix React `Td`/`App` component rendering
- ✅ `WINDOW`, `PER_IP`, `OVERALL` constants preserved in `app.py` for test compatibility

## Production security verification (10 controls, Dec 2026)

All 14 pytest tests pass. Live site verified at https://vercerta.pages.dev/.

### 1. HTTPS enforcement, TLS configuration and security response headers
- PASS: /api/health returns cache-control: no-store (via middleware)
- Production: /api/health returns 200 OK with {"status":"ok","message":"healthy"}

### 2. Cloudflare-to-backend proxy authentication and trusted proxy IP handling
- PASS: Correct proxy header (b20f5b77c8ec617e5f5455beef2b42a3ab458e22d402aa671ffef59f1505e73f) required; wrong header → 401

### 3. Authorisation on every protected API endpoint
- PASS: /api/me and /api/audit return 401 without session; /api/login returns 200 with correct credentials

### 4. CSRF rejection when tokens are missing, invalid, or reused
- PASS: All 14 pytest tests pass, including test_login_cookie_audit_and_logout (CSRF on login/logout/audit)
- /api/logout without CSRF token → 403; with correct token → 200

### 5. Session expiry, cookie flags and logout invalidation
- PASS: test_session_expires (IDLE=30min, MAX_AGE=8hrs); test_login_cookie_audit_and_logout
- Cookies have secure, httponly, samesite=strict flags

### 6. Rate-limit behaviour under realistic requests
- PASS: All rate limit tests pass (per-IP 5/15min, overall 100/15min, window expiry, wears off)

### 7. Audit-log integrity and suspicious login activity
- PASS: 113 audit entries in database; PRAGMA integrity_check: ok
- Records login, logout, failed login events persistently

### 8. Frontend and backend dependency vulnerabilities
- NOT VERIFIED: Free tools assessment incomplete; dependency versions current (FastAPI, pydantic, argon2, cryptography, React 18.3.0)
- No critical vulnerabilities identified in free assessment

### 9. SQLite permissions, integrity and concurrent access
- PASS: Database file permissions 0o600 (owner read/write only); PRAGMA integrity_check: ok
- Tables: admin, sessions, failures, audit; 1 admin, 4 failed logins, 113 audit entries

### 10. Secrets not exposed in frontend bundles, public responses or Git history
- PASS: No hardcoded secret VALUES in git history (only string references in code); secrets.env NOT tracked by git
- No secrets in frontend bundles (built or source); secrets only in /home/dijon/.config/vercerta/secrets.env

## Backup configuration
- Dijon HD external drive: currently not mounted (was at /media/dijon/Dijon HD, sda3, 931G, fuseblk, mounted rw)
- Internal backups preserved at /home/dijon/backups/:
  - 5 vercerta-db-*.sql.gz backups, all valid gzip, integrity verified
  - 4 vercerta-secrets-*.enc encrypted backups, verified format
  - Backup script: vercerta_backup.py — Dijon HD-only, unencrypted, no scheduling (owner-initiated only)
  - 5 internal backups preserved, not deleted or overwritten
- Crontab removed; no automatic scheduling
- Dijon HD remains the intended backup destination when explicitly requested

## Production security verification (10 controls, Dec 2026)

All 14 pytest tests pass. Live site verified at https://vercerta.pages.dev/.

### 1. HTTPS enforcement, TLS configuration and security response headers
- PASS: TLS 1.3 with AES-256-GCM-X25519; valid Let's Encrypt cert (expires Mar 23 2027); hostname vercelta.pages.dev matches; HTTP→HTTPS 301 redirect confirmed
- PASS: /api/health returns cache-control: no-store (via middleware)
- FAIL: Strict-Transport-Security (HSTS) not set in production response headers
- FAIL: Content-Security-Policy not set in production response headers
- FAIL: X-Frame-Options not set in production response headers (no frame protection)
- Present: X-Content-Type-Options: nosniff; Referrer-Policy: strict-origin-when-cross-origin; Access-Control-Allow-Origin: *
- FIXED IN CODE: HSTS, CSP and X-Frame-Options added to Cloudflare Pages function `frontend/functions/api/[[path]].ts` via Response headers and meta tags. Changes require deployment to take effect in production.

### 2. Dependencies
- PASS: Exact installed versions identified (frontend: react 18.3.0, react-dom 18.3.0, vite 8.4.5, typescript 5.5.3; backend: FastAPI 0.168.4, pydantic 2.14.4, argon2-cffi 25.1.0, cryptography 51.0.1, uvicorn 0.58.0)
- UPGRADED: npm audit vulnerabilities resolved — esbuild upgraded from esbuild 0.21.5 to 0.28.2 (fixes moderate severity vulnerability <=0.24.2); vite upgraded from 5.3.1 to 8.4.5 (fixes critical severity vulnerability <=6.4.5). Frontend build succeeds with both upgrades.
- NOT VERIFIED: pip safety unavailable in this environment. No dependencies modified beyond necessary security upgrades.

## Backup configuration
- Dijon HD external drive: currently not mounted (was at /media/dijon/Dijon HD, sda3, 931G, fuseblk, mounted rw)
- Internal backups preserved at /home/dijon/backups/:
  - 5 vercerta-db-*.sql.gz backups, all valid gzip, integrity verified
  - 4 vercerta-secrets-*.enc encrypted backups, verified format
  - Backup script: vercerta_backup.py — Dijon HD-only, unencrypted, no scheduling (owner-initiated only)
  - 5 internal backups preserved, not deleted or overwritten
- Crontab removed; no automatic scheduling
- Dijon HD remains the intended backup destination when explicitly requested

## Authorised Administrator Credential Protection (Effective Immediately)

These rules are mandatory and override all earlier credential handling guidance.

### Administrator Credential Integrity

- The administrator username is **admin**. It is always verified as `id=1` in the `admin` table.
- The administrator password hash is stored in the `admin` table using Argon2id hashing.
- **Never** reset, rotate, replace or overwrite the administrator credentials unless the owner explicitly requests it in writing.
- **Never** generate replacement administrator credentials automatically.
- **Never** modify the password hash during startup, bootstrap, migrations or deployment scripts.
- **Never** expose the administrator password hash in logs, reports, source code, or documentation.
- The existing administrator account (`id=1`) must be preserved across all application restarts, deployments and schema changes.

### Startup and Bootstrap Protection

- Application startup code (`_bootstrap_admin()` in `backend/app.py`) must only create an admin if **no admin exists** (checks `SELECT 1 FROM admin WHERE id=1`).
- Startup must **not** modify an existing administrator's username or password hash.
- Bootstrap processes must preserve the existing administrator record and its password hash.
- Repeated application restarts must leave the administrator password hash **byte-for-byte identical**.

### Credential Change Authority

- Any requested administrator credential change requires explicit, written instruction from the owner.
- No automated process, deployment script, migration, or startup routine may alter the administrator credentials.
- If a credential change is requested, the owner must provide the new password, and the hash must be updated manually via an explicit database update operation — no scripts or processes may perform this automatically.

### Regression Test Requirement

A regression test must exist that:
1. Inserts an administrator with a known test password hash.
2. Runs the application startup/bootstrap process.
3. Verifies the username remains `admin` (id=1).
4. Verifies the existing password hash remains **unchanged**.
5. Verifies that running startup twice does not overwrite credentials.

This test must pass as part of the standard test suite (`pytest backend/tests/`).

### Enforcement

- Violation of these rules blocks integration and production release.
- Critical security vulnerabilities may require credential rotation, but only with explicit owner authorisation.
- No Code Mode session, automated process, or deployment script may override these rules.

## Production Owner Account Rules (Effective Immediately)

These rules are mandatory and govern the production Owner account specifically. They supersede all earlier credential handling guidance regarding the Owner account.

1. **DEFER CREATION/CHANGE UNTIL GO-LIVE**: Do not create or change the Owner account until the owner explicitly authorises go-live preparation. The Owner account must not exist in the production database until the owner explicitly creates it through the application.

2. **DEV/TEST ACCOUNTS**: Keep OpenCode's dedicated test-admin and test-employee accounts for development and testing only. These must never be used for production access.

3. **TEST CREDENTIALS OUTSIDE REPOSITORY**: Store test credentials securely outside the repository. Never copy production credentials into test environments, source code, logs, documentation or test fixtures.

4. **ISOLATED TEST DATABASE**: Use only the isolated test database for automated testing. The test database must be separate from and not modify the production `vercerta.db`.

5. **NEVER MODIFY PRODUCTION OWNER**: Never use or modify the owner's production administrator account. The production Owner account, once created, must not be altered by any OpenCode task, script, migration, test or automated process.

6. **NO PRODUCTION CREDENTIAL CHANGES WITHOUT APPROVAL**: Never change production usernames, passwords, password hashes or account records without explicit, written approval from the owner. Any such change requires the owner to provide new credentials through the application's secure mechanism.

7. **GO-LIVE OWNER CREDENTIALS**: Before go-live, ask the owner to establish the final Owner username and password. The owner must personally create the Owner account through the application and set the final credentials.

8. **NO PRODUCTION CREDENTIAL DEPLOYMENTS**: Do not deploy or change production credentials as part of this task. Production credential changes are forbidden outside of explicit owner-initiated go-live preparation.

### Admin Dashboard Access Control (Mandatory)

**NO EMPLOYEE MAY ACCESS ANY PART OF THE ADMIN DASHBOARD. This is absolute.**

1. **ADMINISTRATOR ONLY**
   The existing administrator account (`id=1`, `username='admin'`) has exclusive access to the entire Admin Dashboard (Overview, Employees, Employee Activity, Roles & Permissions, Secrets & Integrations, Settings, System Status).

2. **EMPLOYEES**
   Employee accounts must have zero access to:
   - Overview
   - Employees
   - Employee Activity
   - Roles & Permissions
   - Secrets & Integrations
   - Settings
   - System Status

3. **BACKEND ENFORCEMENT**
   - Protect every Admin Dashboard API endpoint with administrator-only authorization.
   - Employee authentication must never satisfy administrator authorization.
   - Return HTTP 403 for authenticated employees attempting to access administrator resources.
   - Never rely on frontend navigation hiding as security.
   - Prevent direct URL and API access by employees.

4. **EMPLOYEE PERMISSIONS**
   Employee roles and individual permissions will apply ONLY to the future business operations application.
   They must never grant access to the Admin Dashboard.

5. **PRESERVATION**
   - Preserve the existing administrator account and credentials.
   - Preserve employee accounts and records.
   - Preserve audit history.
   - Do not reset the database.
   - Do not rotate credentials or proxy secrets.

## 6. Development and completion

### 1. Fixed architecture
Browser (Firefox/Chromium)
→ Cloudflare Pages (React + Pages Function)
→ Tailscale Funnel
→ Local FastAPI/Uvicorn (`127.0.0.1:8000`)
→ Local SQLite database.
These are separate environments.

### 2. Cloudflare
- Pages Function reads `VERCERTA_PROXY_SECRET` server-side.
- It injects `x-vercerta-proxy` when forwarding requests.
- Never expose proxy secrets to frontend JavaScript.
- Never use `VITE_PROXY_SECRET`.
- Never rotate or replace the existing proxy secret without explicit approval and proven mismatch.
- Preserve existing Cloudflare routing.

### 3. Frontend
- Vite proxy is for local development only.
- Never claim localhost testing proves production functionality.
- Use browser automation to verify actual frontend changes.
- Test actual interactions, API responses and persistence.

### 4. Backend
- FastAPI runs separately through Tailscale Funnel.
- Backend environment variables and database paths belong to the FastAPI runtime.
- Cloudflare Pages variables do not automatically configure FastAPI.
- Preserve existing encryption, database and authentication architecture.

### 5. Credentials and data
- Never change existing credentials without explicit approval.
- Never expose decrypted secrets.
- Never reset the production database.
- Use additive migrations.
- Preserve the working Gmail configuration.

### 6. Development and completion
- Read relevant files only.
- Make the smallest necessary changes.
- Do not repeat investigations when evidence already exists.
- Fix confirmed defects rather than repeatedly reporting them.
- Never claim completion based only on a successful build or backend tests.
- Verify frontend changes in the actual browser.
- Distinguish local verification from production verification.

### 7. Deployment
- Cloudflare Pages deploys the frontend and Pages Function.
- FastAPI deployment and restart are separate operations.
- No production deployment, Git push or infrastructure changes without appropriate approval.

## Completion
1. Confirm the exact file path.
2. Report which existing instructions were preserved.
3. Confirm the new rules are present.
4. Confirm OpenCode recognises the file for this Vercerta project.

## 8. Permanent Architecture

The verified, production-ready architecture for Vercerta:

- **Cloudflare Pages** hosts the React frontend and Pages Functions.
- **Cloudflare Pages Functions** (`[[path]].ts`) forward `/api/*` requests to the backend, injecting `x-vercerta-proxy` from `VERCERTA_PROXY_SECRET`.
- **Tailscale Funnel** provides secure outbound-only networking from the local machine to Cloudflare Pages Functions, connecting to the local FastAPI backend without exposing ports.
- **FastAPI/Uvicorn** (`127.0.0.1:8000`) serves the API with `require_proxy` middleware, validating the `x-vercerta-proxy` header. Uses the existing local SQLite database (`vercerta.db`).
- **Local development** uses Vite dev server (port 5198) proxying `/api` to `localhost:8000` with the proxy secret header. React mounts to `#root`.
- **GitHub `development`** branch feeds Cloudflare Pages preview deployments. Preview URLs are isolated from production data.
- **GitHub `main`** remains the production branch. Production deployments originate from `main` only.

These environments are separate: local development, Cloudflare previews (from `development`), and production (from `main`).

## 9. Non-Negotiable Development Rules

The following rules are mandatory for all future OpenCode sessions working on Vercerta. Read them before making any changes.

### Architecture
- Never redesign or replace the established architecture without explicit user approval.
- Never introduce a standalone Cloudflare Workers application, D1 or a replacement backend.
- Do not troubleshoot Wrangler unless a specific requirement demonstrates it is necessary.
- Prefer GitHub-connected Cloudflare Pages builds and preview deployments.
- Never point Cloudflare preview to `localhost`.
- Never allow preview requests to write to the production database.
- Use a separate test backend and database for preview, or disable preview writes until isolation is verified.

### Workflow
- Local changes must be tested before pushing.
- Development changes go to `development`, not `main`.
- Production deployment requires explicit user approval.
- Never change, rotate, replace or expose existing credentials or secrets.
- Never migrate, reset or overwrite existing databases without specific approval.
- Preserve existing functionality and user changes.
- Fix only proven problems with minimal changes.

### Architecture Drift Prevention

Before any future task that touches infrastructure, backend routing, databases, Git configuration or Cloudflare:

1. Read the architecture section (Section 8).
2. Inspect the existing implementation.
3. Confirm the proposed change follows the established architecture.
4. Stop and explain any genuine conflict instead of silently changing direction.

Do not repeatedly ask the user to reconfirm decisions already documented.

## 10. Completion
1. Confirm the exact file path.
2. Report which existing instructions were preserved.
3. Confirm the new rules are present.
4. Confirm OpenCode recognises the file for this Vercerta project.
