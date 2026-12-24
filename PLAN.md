# VERCERTA build plan

Stack: React + TypeScript (Vite), FastAPI, SQLite.
Layout: backend/ (app, tests), frontend/ (src, functions/api/[[path]].ts), docs/.
Cloudflare Pages: root directory `frontend`, build `npm run build`, output `dist`.
Database lives at ~/.local/share/vercerta/vercerta.db, never in the repo.
Settings file (owner creates it): ~/.config/vercerta/secrets.env with VERCERTA_PROXY_SECRET and VERCERTA_MASTER_KEY.

## Stage 1: skeleton and deployment
- .gitignore (.env*, *.db, node_modules, dist) first.
- FastAPI GET /api/health. React page that shows the result.
- Pages Function exports `onRequest`, forwards /api/* to BACKEND_URL (keeps method, path, query, body, cookies) and adds header x-vercerta-proxy from env.VERCERTA_PROXY_SECRET.
- Backend rejects any request without the matching header (constant-time compare).
Check: curl https://vercerta.pages.dev/api/health returns JSON; the same call straight to the Funnel URL returns 401/403.

## Stage 2: login and security
- Owner creates the one admin with a command-line script (password typed hidden, stored with Argon2).
- Server-side sessions, Secure HttpOnly SameSite cookie, CSRF protection, login rate limit, password of 8+ characters.
- TOTP 2FA: out of current scope, not an active Stage 2 requirement (was considered but not implemented).
- Audit log of logins and changes, never containing secret values.
Check: tests for wrong password, no session, bad CSRF, rate limit.

## Stage 3: admin dashboard (COMPLETION PHASE — PRIORITY)
The Admin Dashboard must be completed and approved before any business operations modules (Billy, Email, Bob, Safe Learning) are developed.
Billy, Email, Bob and Safe Learning are explicitly DEFERRED until the Admin Dashboard is approved.

Dashboard layout:
- Persistent left sidebar with navigation tabs.
- Clear active navigation indicators.
- Consistent typography, spacing and design across every section.
- Professional corporate visual design. No cluttered or improvised-looking pages.
- Employee monitoring limited to legitimate activity within Vercerta. No keystroke logging, screen recording or unrelated personal surveillance.

Dashboard sections:
1. OVERVIEW — Administrative dashboard summary, employees currently logged in, recent employee activity, system status.
2. EMPLOYEES — Create and manage employee accounts, individual employee profiles, roles and permissions, activate/deactivate accounts, revoke employee sessions.
3. ACTIVITY — Who is currently logged in, employee name and login status, last activity and session information, login/logout history, actions performed by each employee, filter by employee/date/activity/module, attributable audit trail.
4. ROLES & PERMISSIONS — Administrator and employee access levels, control access to administrative functions, enforce permissions on backend endpoints.
5. SECRETS & INTEGRATIONS — Existing encrypted secret management, Gmail configuration, AI provider credentials, connection testing.
6. SETTINGS — Application configuration, administrative preferences.
7. SYSTEM STATUS — Backend health, database status, integration connectivity, backup status.

Existing Stage 3 work (complete and verified):
- Settings page for Gmail address, app password, AI provider API key.
- Values encrypted with VERCERTA_MASTER_KEY. Write-only: page shows "saved" and Replace button, never the value.
- Re-enter password to change a secret. Test connection buttons for IMAP (imap.gmail.com:993) and SMTP (smtp.gmail.com:465).
Check: database holds no readable secret; API never returns one.

Outstanding Stage 3 work (to be completed one item at a time, each requiring approval before moving to the next):
- OVERVIEW section implementation
- EMPLOYEES section implementation
- ACTIVITY section implementation
- ROLES & PERMISSIONS section implementation
- SECRETS & INTEGRATIONS section refinement
- SETTINGS section refinement
- SYSTEM STATUS section implementation
- Left sidebar navigation with active state indicators

Development approach:
1. Define exact functionality for each section.
2. Agree on expected appearance and behaviour.
3. Implement.
4. Test.
5. Verify in the live application.
6. Present for approval.

Do not move to the next item until approved.

## Stage 4: clients (Billy) and training records — DEFERRED
Clients, contacts, trainees, courses, certificates, expiry dates, expiry list.
Blocked until Admin Dashboard is approved.

## Stage 5: email — DEFERRED
Read the inbox, draft replies. Nothing is sent without the owner pressing Send.
Blocked until Admin Dashboard is approved.

## Stage 6: research (Bob) and accreditation — DEFERRED
Search with saved sources and date checked. Unconfirmed results are labelled unverified.
Blocked until Admin Dashboard is approved.

## Stage 7: Safe Learning — DEFERRED
Ask the owner what it must do before building.
Blocked until Admin Dashboard is approved.

## Stage 8: release — DEFERRED (partial)
Security tests: complete (14/14 backend tests pass).
Automatic database backup plus tested restore: pending — required before migrations 006+.
Start backend on boot (systemd): pending.
README: pending.
Blocked until Admin Dashboard is approved.

## Admin Dashboard Access Control (Mandatory Project Rule)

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
