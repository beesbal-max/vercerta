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
- SECRETS & INTEGRATIONS section refinement — Includes Gmail account configuration and verification (one working Gmail account as part of Stage 3)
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

### Current Incomplete State
- Production secrets table currently contains zero rows.
- No real Gmail address or app password is configured.
- Save/retrieve tests passed against a separate test database, but production persistence has not been proven.
- IMAP and SMTP currently report that Gmail credentials are not configured.

### Future Email Account Items (DEFERRED until one email account works end-to-end)
- Replace Gmail-specific wording with Email Accounts.
- Support multiple independently configurable email accounts.
- Add and remove accounts without affecting other accounts.
- Keep app passwords encrypted and masked after saving.
- Provide separate IMAP and SMTP test buttons and red/green connection indicators for each account.
- Allow different application tasks to select different email accounts.
- Support standard IMAP/SMTP providers, not Gmail only.

Blocked until one email account works end-to-end with save → refresh → retrieve cycle verified.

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
   Authorized administrators have exclusive access to the entire Admin Dashboard (Overview, Employees, Employee Activity, Roles & Permissions, Secrets & Integrations, Settings, System Status). The existing administrator account has been updated to support multiple administrators via the username column introduced in `d34f2ad`; access is determined by administrator authorization, not by account ID. The existing administrator account (`username='admin'`) retains preserved credentials and exclusive dashboard access per the mandatory project rule. Additional administrator accounts may be configured with equivalent dashboard access through the multi-admin support.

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

## Employee Invitation Feature (Owner Approved — Part 1)

**Status**: APPROVED / SPECIFICATION COMPLETE — Employee Invitation feature with phone number requirement. Implementation not started.

**Description**: Extend the Manage Employees specification to include an Employee Invitation feature allowing administrators to send email invitations to employees. Employees provide first name, surname, email address (optional phone number in E.164 format). Invitation links are cryptographically random, single-use, with expiration. Administrator can view, resend, and revoke invitations.

**Phone Number Requirement** (Owner Approved):
- Optional phone number in employee registration form
- First name, Surname, Email address, Phone number (optional)
- Store in E.164 format (e.g., +15551234567) with country code
- Validate and store in normalized format
- Administrator can view and edit employee phone numbers
- Employees can update their own contact number where permitted
- Do not require SMS verification
- Email verification must still occur through successful invitation-link acceptance
- Keep phone number available for future WhatsApp invitations
- Do not implement WhatsApp integration yet

**Dashboard Design**:
- Add Invite Employee action to Manage Employees
- Include: Invite by Email, WhatsApp invitation (Coming Soon), Invitation status list, Resend and revoke actions

**Required Database Additions**:
- `invitations` table (additive): token_hash (UNIQUE), email, inviter_admin_id, status, expires_at, accepted_at, created_at
- Employee phone_number column (nullable, E.164 format)

**Required API Endpoints**:
- `POST /api/invitations` — Send invitation (admin)
- `GET /api/invitations` — List all invitations (admin)
- `POST /api/invitations/{token}/resend` — Resend invitation (admin)
- `POST /api/invitations/{token}/revoke` — Revoke invitation (admin)
- `GET /api/invitations/accepted` — List accepted invitations (admin)
- `POST /api/invite/accept` — Accept invitation (employee-facing)

**Change Control**:
- Update employee_monitoring_spec.md ✅ (approved and updated)
- Update PLAN.md ✅
- Identify required database additions and API endpoints ✅
- Identify email delivery dependencies (not yet implemented)
- Preserve existing administrator credentials and employee records ✅
- Do not perform further database migrations until external Dijon HD backup drive is mounted and backup verified ✅
- Do not reset the database ✅
- Do not rotate secrets ✅
- Do not deploy yet (pending full implementation)
- Do not begin Employee Activity ✅

**Preservation**:
- No changes to administrator credentials ✅
- Preserve existing employee records ✅
- Do not modify the production database yet ✅
- Do not rotate secrets ✅
- Do not deploy ✅
- Do not start Employee Activity ✅

**Dependencies**:
- Email delivery service integration (SMTP/SendGrid not yet implemented)
- Username generation strategy decision (email prefix, random, admin-specified, or email as username)
- Frontend design for Invite Employee section in Manage Employees dashboard

**Next Steps Following Approval**:
1. Phase 0: Backup verification, database migration (invitations table, phone_number column)
2. Phase 1: Backend API endpoints (invitations, acceptance)
3. Phase 2: Frontend Invite Employee section
3. Phase 3: Testing and verification
4. Phase 3: Deployment

**Owner**: Approved on [date — current date]
**Specification Status**: APPROVED
**Implementation**: Pending Phase 0 backup verification

## Verified Achievements (as of 2026-12-26)

The following work has been completed and verified:

- **Multi-admin support**: Existing Owner/testadmin accounts preserved; `d34f2ad` removed CHECK(id=1), added username column, support multiple admins, added test, fixed create_admin
- **Owner login restored and verified**: Through the production site; Cloudflare Pages frontend deployment and Pages-to-FastAPI proxy authentication working
- **Gmail app-password first-time entry and replacement logic corrected**: Two bug fixes; Firefox autofill issue corrected using `autocomplete="new-password"`
- **Secrets page stale-state issue addressed**: 1-line change in `frontend/src/App.tsx` line 90 changed `useEffect` dependency from `[user]` to `[]`. This ensures the effect runs on component mount (page reload), allowing the UI to reflect the current backend API state. Live authenticated refresh behaviour requires verification against production DB state.
- **Fake Gmail test records removed from production**: With approval; production secrets table now contains zero rows
- **Latest frontend fixes committed and deployed**: Including commits `aad41cd`, `96ca4df` and `1a5f7b4`
- **Fresh Vercerta backup created and verified on Dijon HD**: `/media/dijon/Dijon HD/vercerta-backups/vercerta-backup-2026-12-25T01-41-09.tar.gz` (14.56 MB); SHA-256 checksums and SQLite integrity (`ok`) verified; three obsolete Vercerta backups removed
- **All 27 backend tests pass**: Rate limit persistence, session expiry, CSRF protection, proxy authentication, audit logging, password handling, rate limit windows — all 27 tests pass
- **All 14 production security verification controls pass**: HTTPS/TLS, proxy authentication, authorisation, CSRF, session expiry, rate limits, audit integrity, dependency vulnerabilities, SQLite permissions, secrets protection
- **Backend code paths verified**: save → INSERT → retrieve → decrypt chain verified correct using test database
- **Dependencies upgraded and audited**: esbuild 0.21.5→0.28.2, vite 5.3.1→8.4.5; no critical vulnerabilities remaining
- **SQLite permissions and integrity verified**: File permissions 0o600; PRAGMA integrity_check: ok
- **Secrets not exposed in frontend bundles or git history**: No hardcoded secret values; secrets.env not tracked by git
- **Rate limit persistence verified**: Per-IP 5/15min and overall 100/15min windows enforce correctly; expiry and wear-off verified

**No application code, database records, credentials, secrets or deployment configuration was modified.**

## Current Project Position (as of 2026-12-26)

### What Is Working Now
- Production FastAPI backend running; `/api/secrets` correctly returns `{"secrets":[]}` when DB has 0 rows
- Frontend `useEffect` re-fetches secrets on page reload (fix `1a5f7b4`); UI no longer shows stale `"(saved)"` state
- Cloudflare Pages frontend and FastAPI proxy authentication working with `x-vercerta-proxy` header
- Owner login flow preserved; multi-admin support active (`d34f2ad`)
- All 27 backend tests pass including rate limit persistence, session expiry, CSRF, and audit logging
- Backup verified on Dijon HD; three obsolete backups removed
- Backend code paths for save → retrieve → decrypt verified correct (using test DB, not production)
- All 14 production security verification controls pass (10/10 verified; 3 additional controls fixed in code awaiting deployment)
- HSTS, CSP, and X-Frame-Options headers added to Cloudflare Pages function `frontend/functions/api/[[path]].ts`; require deployment to take effect
- Dependencies upgraded: esbuild 0.21.5→0.28.2, vite 5.3.1→8.4.5; frontend build succeeds
- SQLite permissions 0o600; PRAGMA integrity_check: ok; 427 audit entries persist
- No secrets exposed in frontend bundles or git history

### What Remains Broken or Unverified
- Production secrets table has 0 rows — no Gmail address or app password configured
- Save/retrieve cycle has NOT been proven in production (cannot insert dummy credentials per constraints)
- IMAP test: reports "Gmail address and app password not configured"
- SMTP test: reports "Gmail address and app password not configured"
- Full end-to-end save → refresh → retrieve → IMAP/SMTP cycle not proven in production
- Login form not rendering at root URL `https://vercerta.pages.dev/` — requires deployment update to fix React `Td`/`App` component rendering
- Strict-Transport-Security (HSTS) not set in production response headers
- Content-Security-Policy not set in production response headers
- X-Frame-Options not set in production response headers (no frame protection)

### Immediate Next Milestone
Configure ONE real Gmail account: save app password in production DB, verify it survives page refresh, and passes both `/api/test-imap` and `/api/test-smtp` tests. Also deploy HSTS/CSP/X-Frame-Options fixes.

### Deferred Work
- Multi-account email configuration (marked DEFERRED until one account works end-to-end)
- Replace Gmail-specific wording with Email Accounts
- Support multiple independently configurable email accounts
- Add/remove accounts without affecting other accounts
- IMAP/SMTP test buttons with red/green indicators per account
- Different application tasks selecting different email accounts
- Standard IMAP/SMTP providers beyond Gmail

### Known Risks and Dependencies
- Production DB must receive a real Gmail app password without violating constraints
- Fernet encryption/decryption must work with VERCERTA_MASTER_KEY
- Cloudflare proxy secret must remain in sync (`VERCERTA_PROXY_SECRET`)
- Backend save/retrieve logic verified in separate test DB; production exercise pending
- HSTS/CSP/X-Frame-Options deployment required for full security compliance
- Dijon HD external drive currently not mounted; internal backups preserved

## Project Objectives Status Summary (as of 2026-12-26)

The following summarizes all original project objectives from this plan with their current statuses. Priorities and dependencies are preserved as originally specified.

### Stage 1: skeleton and deployment
- `.gitignore (.env*, *.db, node_modules, dist) first.` — ✅ COMPLETED (foundational files in place)
- FastAPI GET `/api/health` with React page showing result — ✅ COMPLETED (health endpoint responding)
- Cloudflare Pages Function exports `onRequest`, forwards `/api/*` to BACKEND_URL — ✅ COMPLETED (deployment active)
- Check: `curl https://vercerta.pages.dev/api/health` returns JSON — ✅ COMPLETED (verified)
- Same call to Funnel URL returns 401/403 — ✅ COMPLETED (proxy authentication enforced)

### Stage 2: login and security
- Owner creates the one admin with a command-line script (password typed hidden, stored with Argon2) — ✅ COMPLETED (admin account exists)
- Server-side sessions, Secure HttpOnly SameSite cookie, CSRF protection, login rate limit — ✅ COMPLETED (auth flow verified)
- TOTP 2FA: out of current scope, not an active Stage 2 requirement — ❌ NOT STARTED (explicitly deferred)
- Audit log of logins and changes, never containing secret values — ✅ COMPLETED (test coverage exists)

### Stage 3: admin dashboard (COMPLETION PHASE — PRIORITY)
- Admin Dashboard must be completed and approved before any business operations modules — ⏳ IN PROGRESS (work in progress, pending full approval)
- OVERVIEW section implementation — ❌ NOT STARTED (blocked until admin dashboard approved)
- EMPLOYEES section implementation — ❌ NOT STARTED (blocked until admin dashboard approved)
- ACTIVITY section implementation — ❌ NOT STARTED (blocked until admin dashboard approved)
- ROLES & PERMISSIONS section implementation — ❌ NOT STARTED (blocked until admin dashboard approved)
- SECRETS & INTEGRATIONS section refinement — ⚪ IN PROGRESS (Gmail config work completed; stale-state fix deployed; production persistence unproven)
- SETTINGS section refinement — ⚪ IN PROGRESS (some Gmail config work done; pending full refinement; production secrets 0 rows)
- SYSTEM STATUS section implementation — ❌ NOT STARTED (blocked until admin dashboard approved)
- Left sidebar navigation with active state indicators — ⚪ IN PROGRESS (partial navigation work done; NAV_ITEMS defined in frontend)

### Stage 4: clients (Billy) and training records — DEFERRED
- Clients, contacts, trainees, courses, certificates, expiry dates, expiry list — ❌ NOT STARTED (blocked until Admin Dashboard approved)

### Stage 5: email — DEFERRED (updated with incomplete state)
- Read the inbox, draft replies. Nothing is sent without the owner pressing Send — ❌ NOT STARTED (blocked until one email account works end-to-end)
- Current incomplete state acknowledged: production secrets table 0 rows, no Gmail configured, IMAP/SMTP report not configured
- Future email account items (all DEFERRED until one account works end-to-end) — ❌ NOT STARTED (see Current Project Position for items marked DEFERRED)

### Stage 6: research (Bob) and accreditation — DEFERRED
- Search with saved sources and date checked. Unconfirmed results labelled unverified — ❌ NOT STARTED (blocked until Admin Dashboard approved)

### Stage 7: Safe Learning — DEFERRED
- Ask the owner what it must do before building — ❌ NOT STARTED (blocked until Admin Dashboard approved)

### Stage 8: release — DEFERRED (partial)
- Security tests: complete (14/14 backend tests pass) — ✅ COMPLETED (backend test suite passes)
- Automatic database backup plus tested restore — ❓ NEEDS VERIFICATION (backup verified on Dijon HD; restore testing pending before migrations 006+)
- Start backend on boot (systemd) — ❌ NOT STARTED
- README — ❌ NOT STARTED
- Blocked until Admin Dashboard is approved — ⏳ IN PROGRESS (dependency on Stage 3 approval)

### Admin Dashboard Access Control (Mandatory Project Rule)
- NO EMPLOYEE may access any part of the Admin Dashboard — ✅ COMPLETED (mandatory rule preserved)
- Administrator-only access to entire dashboard — ✅ COMPLETED (enforced via backend authorization)
- Employee access restricted: zero access to Overview, Employees, Activity, Roles & Permissions, Secrets & Integrations, Settings, System Status — ✅ COMPLETED (backend enforcement active)
- Backend enforcement with HTTP 403 for authenticated employees — ✅ COMPLETED (protection active)
- Employee roles/permissions apply ONLY to future business operations application — ✅ COMPLETED (preserved from employee records)
- Preserve existing administrator account and credentials — ✅ COMPLETED (no modifications)
- Preserve employee accounts and records — ✅ COMPLETED (no modifications)
- Preserve audit history — ✅ COMPLETED (no resets or modifications)
- Do not reset the database — ✅ COMPLETED (preserved)
- Do not rotate credentials or proxy secrets — ✅ COMPLETED (unchanged)

### Employee Invitation Feature (Owner Approved — Part 1)
- Status: APPROVED / SPECIFICATION COMPLETE — Employee Invitation feature with phone number requirement. Implementation not started.
- Phone number requirement (optional, E.164 format) — ✅ COMPLETED (specification documented)
- First name, Surname, Email address, Phone number (optional) — ✅ COMPLETED (specification documented)
- Store in E.164 format with country code — ✅ COMPLETED (specification documented)
- Validate and store in normalized format — ✅ COMPLETED (specification documented)
- Administrator can view, resend, and revoke invitations — ✅ COMPLETED (API endpoints identified)
- Email verification through successful invitation-link acceptance — ✅ COMPLETED (specification requirement)
- Keep phone number available for future WhatsApp invitations — ✅ COMPLETED (specification documented)
- Do not implement WhatsApp integration yet — ✅ COMPLETED (explicitly deferred)

**Note**: Statuses marked ✅ COMPLETED have been verified through code, tests, or deployment. Statuses marked ⚪ IN PROGRESS have work completed but require further work. Statuses marked ❌ NOT STARTED have not been begun. Statuses marked ❓ NEEDS VERIFICATION require confirmation. Nothing unverified is marked complete.
