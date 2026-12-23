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

## Stage 3: admin dashboard
- Settings page for Gmail address, app password, AI provider API key.
- Values encrypted with VERCERTA_MASTER_KEY. Write-only: the page shows "saved" and a Replace button, never the value.
- Re-enter password to change a secret. "Test connection" buttons for IMAP (imap.gmail.com:993) and SMTP (smtp.gmail.com:465).
Check: database holds no readable secret; API never returns one.

## Stage 4: clients (Billy) and training records
Clients, contacts, trainees, courses, certificates, expiry dates, expiry list.

## Stage 5: email
Read the inbox, draft replies. Nothing is sent without the owner pressing Send.

## Stage 6: research (Bob) and accreditation
Search with saved sources and date checked. Unconfirmed results are labelled unverified.

## Stage 7: Safe Learning
Ask the owner what it must do before building.

## Stage 8: release
Security tests, automatic database backup plus a tested restore, start backend on boot (systemd), README.
