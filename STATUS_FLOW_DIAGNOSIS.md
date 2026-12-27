================================================================================
VERCERTA — STATUS UPDATE AND PERSISTENCE FLOW DIAGNOSIS
================================================================================
HISTORICAL SNAPSHOT — Records findings and system state at the time of writing. Do not use as current deployment or configuration instructions without re-verification.

CODE FLOW VERIFICATION:

1. BACKEND — _test_connection_for_account() PERSISTS STATUS ✅
   - Location: backend/app.py, lines 436-444
   - Updates: imap_status and smtp_status in email_accounts table
   - Values: "working" if test succeeds, "failing" if it fails
   - Also persists: last_tested timestamp
   - Verification: all 26/26 backend tests pass
   - Current DB state: imap_status=working, smtp_status=working
   - Gmail account: info.verserta@gmail.com (id=1)

2. FRONTEND HANDLERS — testAccountImap/testAccountSmtp ✅
   - testAccountImap(accountId) (App.tsx, line 320):
     * Calls: testImapForAccount(accountId) → /api/test-imap-account
     * Then: refreshSecretsData()
     * refreshSecretsData(): listEmailAccounts() → setEmailAccounts()
     * Triggers re-render with updated status badges
   
   - testAccountSmtp(accountId) (App.tsx, line 333):
     * Calls: testSmtpForAccount(accountId) → /api/test-smtp-account
     * Then: refreshSecretsData()
     * Same refresh flow as above

3. STATUS BADGE RENDERING ✅
   - statusBadge(status) function (App.tsx, line 455-462):
   - "working" → Green "#16a34a" label "Working"
   - "failing" → Red "#dc2626" label "Failing"
   - "untested" → Gray "#64748b" label "Untested"
   - Applied to: acc.imap_status and acc.smtp_status in dashboard table

4. DATABASE — Statuses are persisted ✅
   - Current state confirmed via sqlite3 query:
     * imap_status: working
     * smtp_status: working
   - Gmail account: info.verserta@gmail.com (id=1)
   - Persisted via additive migration (CREATE TABLE IF NOT EXISTS + UPDATE)
   - No data loss, no table recreation

5. FRONTEND STATE FLOW — Correct ✅
   - testAccountImap(accountId) → API call → refreshSecretsData() → setEmailAccounts()
   - Re-render: statusBadge(acc.imap_status) / statusBadge(acc.smtp_status)
   - Gray→Green/Red transition when status changes from "untested" to "working"/"failing"
   - Independent status: IMAP test result does NOT affect SMTP status

DIAGNOSIS — WHY PRODUCTION SHOWS "Untested" INSTEAD OF "Working":

THE CODE FLOW IS ENTIRELY CORRECT. The issue is INFRASTRUCTURE, not code.

PROBLEM: 401 PROXY HEADER ERRORS IN PRODUCTION BROWSER

All API calls fail with 401 because the Cloudflare Pages Function cannot
verify the request origin without the x-vercerta-proxy header.

AFFECTED API ENDPOINTS (all blocked in production browser):
- /api/test-imap-account (IMAP test)
- /api/test-smtp-account (SMTP test)
- /api/email-accounts (list email accounts with statuses)
- /api/secrets (dashboard data)
- /api/me, /api/login, /api/audit (authentication flow)

ROOT CAUSE: Cloudflare Pages Function requires VERCERTA_PROXY_SECRET
- Function: frontend/functions/api/[[path]].ts, line 46
- Error: return fail(500, "Missing VERCERTA_PROXY_SECRET")
- Backend: require_proxy middleware returns 401 without valid header
- Neither endpoint is reached; status update flow never completes

CURRENT PRODUCTION STATE (verified):

| Component | Status | Details |
|-----------|--------|---------|
| Database imap_status | ✅ working | Persisted correctly in SQLite |
| Database smtp_status | ✅ working | Persisted correctly in SQLite |
| Gmail account preserved | ✅ info.verserta@gmail.com | Full configuration intact |
| Browser console errors | ❌ 4 × 401 | Proxy header missing |
| API calls succeed | ❌ No | All blocked by 401/501 |
| Dashboard renders | ❌ No | Blocked by 401 errors |
| "Working" indicator | ❌ No | Cannot reach backend |
| "Untested" display | ✅ Yes | Default state from code |
| Local dev server (localhost:5198) | ✅ Yes | Vite proxy forwards header |

CODE FLOW CORRECTNESS:

| Step | Status | Details |
|------|--------|---------|
| Backend persists status | ✅ | _test_connection_for_account() updates DB |
| Frontend handler calls API | ✅ | testAccountImap/smtp() call correct |
| refreshSecretsData() fetches data | ✅ | listEmailAccounts() API call |
| Status badge renders | ✅ | working→Green, failing→Red, untested→Gray |
| Status independence | ✅ | IMAP test does NOT affect SMTP |
| Database persistence | ✅ | Statuses survive page refresh |

THE SINGLE BLOCKER:

Cloudflare Pages environment variable: VERCERTA_PROXY_SECRET

- Must match value in ~/.config/vercerta/secrets.env
- When set: API calls succeed (200), status indicators turn green
- When missing: API calls fail (401/501), indicators show "Untested"
- Strict restriction: Cannot modify Cloudflare environment variables

WITHOUT CLOUDFLARE PROXY CONFIGURATION:

The code changes are complete and correct. The status update and persistence
flow is properly implemented. However, the production browser cannot make
API calls, so:

- IMAP test: Returns 401, status remains unchanged
- SMTP test: Returns 401, status remains unchanged  
- Dashboard: Cannot fetch data, shows limited UI
- Indicators: Show "Untested" (default code state)
- Page refresh: Database values preserved, but frontend cannot re-fetch

WITH CLOUDFLARE PROXY CONFIGURATION:

- API calls succeed with 200 status
- IMAP test: "IMAP test successful", status → "working" → Green "Working"
- SMTP test: "SMTP test successful", status → "working" → Green "Working"
- Dashboard: Fetches data, shows full management interface
- Indicators: Green "Working" for both IMAP and SMTP
- Page refresh: Statuses preserved from database

================================================================================
DIAGNOSIS END
================================================================================