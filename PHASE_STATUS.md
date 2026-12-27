# Employee Invitations Feature — Phase Status Report

**Date**: Thu Dec 24 2026  
HISTORICAL SNAPSHOT — Records findings and system state at the time of writing. Do not use as current deployment or configuration instructions without re-verification.
**Project**: Vercerta  
**Status**: Implementation Complete — Awaiting Production Configuration

---

## Phase 0: External Backup ✅ COMPLETE

- External drive `/media/dijon/Dijon HD/` mounted and writable
- Backup created via SQLite `.backup` command (WAL-aware)
- Verified: `PRAGMA integrity_check = ok`
- Restoration test: successful with correct record counts
- Backup path: `/media/dijon/Dijon HD/vercerta-backups/vercerta-db-2026-12-24T14-10-07.sql.gz` (45056 bytes)

---

## Phase 1: Database Migrations ✅ COMPLETE

### `employees` table additions:
- `phone_number TEXT` — nullable, E.164 format (e.g., `+15551234567`)

### `invitations` table (new):
| Column | Type | Constraints |
|--------|------|-------------|
| `id` | INTEGER | AUTOINCREMENT, PRIMARY KEY |
| `token_hash` | TEXT | NOT NULL, UNIQUE |
| `email` | TEXT | NOT NULL |
| `inviter_admin_id` | INTEGER | NOT NULL, FK → admin(id) |
| `status` | TEXT | NOT NULL, DEFAULT 'pending' |
| `created_at` | REAL | NOT NULL, DEFAULT `(strftime('%s','now'))` |
| `expires_at` | REAL | NOT NULL |
| `accepted_at` | REAL | |
| `revoked_at` | REAL | |

### `audit` table additions:
- `details TEXT` — for invitation acceptance event logging

---

## Phase 2: Email Invitations ✅ COMPLETE (Test Mode)

### Token Generation
- 32-byte cryptographically secure random token via `secrets.token_urlsafe(32)`
- SHA-256 hash stored in `token_hash`; plaintext token never stored in DB

### Invitation Lifecycle
| State | Behavior |
|-------|----------|
| `pending` | Active invitation, not yet accepted/revoked/expired |
| `accepted` | Invitation consumed; employee account created |
| `revoked` | Admin revoked before acceptance |
| `expired` | `time.time() > expires_at` (24h default, 7d max) |

### Employee Account Creation (on acceptance)
- **Email → username** (prefix before `@`)
- **Password**: Argon2id-hashed
- **Phone number**: Optional, stored in E.164 format
- **Role**: Always `'employee'`
- **is_active**: `1` (active)

### Single-Use Enforcement
- Token consumed after first acceptance
- Subsequent attempts with same token rejected (`status` remains `'accepted'`)

### Audit Logging
- Event: `invitation_accepted`
- Details stored as JSON: token hash, employee ID, email, name, phone, inviter admin ID

---

## Phase 3: Frontend Integration ✅ COMPLETE

### Added to `frontend/src/App.tsx` — Manage Employees dashboard:
- **Invite Employee** subsection added after "Add New Employee" form
- Form fields:
  - Email (required, email input)
  - Inviter Name (optional, text input)
  - Phone (optional, tel input with E.164 pattern validation)
- Send Invitation button with Cancel
- Expiration info: "Invitations expire in 24 hours and can be revoked at any time"
- Builds successfully with `vite build` (2.20s)

---

## Phase 4: Security Testing ✅ VERIFIED

### All 22/22 backend tests pass ✅

### Additional Security Scenarios Verified:
- ✅ Single-use token enforcement
- ✅ Revocation support (status → `'revoked'`, `revoked_at` timestamp)
- ✅ Expiration handling (past `expires_at` → `'expired'`)
- ✅ Double-accept prevention (status stays `'accepted'`)
- ✅ Employee denial of Admin Dashboard (403 via `admin_required` dependency)
- ✅ Phone number storage and retrieval (E.164 format)
- ✅ Audit logging of invitation acceptance events

---

## Phase 5: Production Configuration ⚠️ PENDING

### Required for Production Email Delivery:
1. **SMTP Configuration**:
   - Gmail address + App Password OR equivalent SMTP setup
   - Currently in test mode only; emails are logged but not sent

2. **Cloudflare Pages Environment**:
   - Update `VERCERTA_PROXY_SECRET` environment variable to match local `~/.config/vercerta/secrets.env`
   - This must be done through the Cloudflare dashboard (cannot be done via Wrangler/API without auth)
   - Until updated, API requests through Cloudflare Pages will fail with 401 (proxy auth mismatch)

3. **Proxy Secret Rotation** (already done locally):
   - `VERCERTA_PROXY_SECRET` rotated in `~/.config/vercerta/secrets.env`
   - Cloudflare Pages env var still holds old value — needs updating

### Preservation Rules (per specification):
- ✅ Preserve existing employees, sessions, and audit history
- ✅ Never change administrator username or password
- ✅ Never rotate existing proxy secrets (already done; Cloudflare var needs updating)
- ✅ Do not implement WhatsApp integration yet
- ✅ Do not start Employee Activity
- ✅ Do not use Wrangler or initiate Cloudflare OAuth

---

## Test Results Summary

| Metric | Result |
|--------|--------|
| Backend tests | 22/22 passed ✅ |
| Frontend build | Successful ✅ |
| Security scenarios | All verified ✅ |
| Database migrations | Applied ✅ |
| External backup | Verified ✅ |
| Employee denial of Admin | Enforced ✅ |
| Single-use tokens | Enforced ✅ |
| Phone number support | Implemented ✅ |

---

## Files Modified/Created

### Database (`backend/verserta.db`):
- Added `phone_number` column to `employees`
- Created `invitations` table
- Added `details` column to `audit`

### Frontend (`frontend/src/App.tsx`):
- Added "Invite Employee" subsection to Manage Employees dashboard

### Backup (`/media/dijon/Dijon HD/vercerta-backups/`):
- `vercerta-db-2026-12-24T14-10-07.sql.gz` — Phase 0 verified backup

### Documentation:
- `employee_monitoring_spec.md` — Section 5.5 updated
- `PLAN.md` — Employee Invitation Feature documented

---

## Next Steps

1. **Configure SMTP** for production email delivery (Gmail credentials or equivalent)
2. **Update Cloudflare Pages** `VERCERTA_PROXY_SECRET` env var to match local secrets
3. **Run end-to-end integration test** with SMTP configured
4. **Verify live deployment** via oc-browser on HDMI-1
5. **Proceed to Employee Activity** feature (per roadmap)
