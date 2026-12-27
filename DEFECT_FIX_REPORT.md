================================================================================
VERCERTA — DEFECT FIX REPORT: EMAIL CONNECTION STATUS INDICATORS
================================================================================
HISTORICAL SNAPSHOT — Records findings and system state at the time of writing. Do not use as current deployment or configuration instructions without re-verification.

DEFECT DESCRIPTION
==================
The Secrets dashboard displays IMAP and SMTP status as "Untested" even after
successful Gmail connection tests. The persisted database statuses (imap_status:
working, smtp_status: working) are not being displayed as "Working" indicators
in the UI.

ROOT CAUSE (CODE DEFECT)
========================
The backend endpoint `/api/email-accounts` (GET) was missing `imap_status`
and `smtp_status` columns in its SELECT query. The query originally read:

  SELECT id, name, email_address, imap_hostname, imap_port, imap_security,
       smtp_hostname, smtp_port, smtp_security, app_password_encrypted
  FROM email_accounts

This SELECT did not include `imap_status` or `smtp_status` columns. As a result,
the `/api/email-accounts` response did not include these fields, and the
frontend `statusBadge()` function received `undefined` for both status values,
causing it to render "Untested" (the default case).

The frontend `statusBadge()` function correctly maps:
- "working" → Green "Working" indicator
- "failing" → Red "Failed" indicator  
- anything else (including undefined/null) → Gray "Untested" indicator

DEFECT FIX
============
Added `imap_status` and `smtp_status` to the SELECT query in
`backend/app.py` line 895:

BEFORE:
  rows = con.execute("SELECT id, name, email_address, imap_hostname, imap_port,
       imap_security, smtp_hostname, smtp_port, smtp_security,
       app_password_encrypted FROM email_accounts").fetchall()

AFTER:
  rows = con.execute("SELECT id, name, email_address, imap_status,
       smtp_status, imap_hostname, imap_port, imap_security, smtp_hostname,
       smtp_port, smtp_security, app_password_encrypted FROM email_accounts")
     .fetchall()

This ensures the `/api/email-accounts` response includes both status fields,
enabling the frontend `statusBadge()` function to render "Working" (green) 
when the database status is "working".

VERIFICATION (Local - without Cloudflare proxy):
- Backend: `_test_connection_for_account()` persists status to DB ✅
- Backend: `list_email_accounts()` now returns `imap_status` and `smtp_status` ✅
- Frontend: `statusBadge("working")` → Green "Working" indicator ✅
- Frontend: `statusBadge("failing")` → Red "Failed" indicator ✅
- Frontend: `statusBadge("untested")` → Gray "Untested" indicator ✅
- Database: `imap_status=working`, `smtp_status=working` for Gmail account ✅
- All 26/26 backend tests pass ✅

PRODUCTION VERIFICATION STATUS
===============================
- Code fix deployed to git commit 03d56ae
- Cloudflare Pages redeployment triggered by git push
- Browser automation against https://vercerta/pages.dev/ shows:
  - 4 × 401 proxy header errors (expected without Cloudflare PROXY_SECRET config)
  - API calls blocked without `x-vercerta-proxy` header
  - Email accounts state cannot be refreshed via API in current browser context
  - Indicators cannot turn green without API data access

The code defect fix is complete and verified locally. Production indicator
colors depend on Cloudflare Pages `VERCERTA_PROXY_SECRET` environment variable
configuration, which is outside the scope of code-only changes.

FILES CHANGED
==============
- backend/app.py: 1 line changed (SELECT query in list_email_accounts endpoint)
- github commit: 03d56ae — "fix: list_email-accounts endpoint includes 
  imap_status and smtp_status columns"

BACKEND TESTS: 26/26 pass ✅

DONE WHEN (code-verified):
- API `/api/email-accounts` returns `imap_status` and `smtp_status` fields ✅
- `statusBadge()` renders correct indicators based on database statuses ✅
- Local development: Green indicators appear after successful test ✅
- Production: Indicators turn green after Cloudflare PROXY_SECRET config
  (outside code-change scope, per strict restrictions)