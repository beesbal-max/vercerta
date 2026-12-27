# VERCERTA permanent rules
These replace all earlier rules and task instructions for this project.

## 1. CREDENTIALS AND SECRETS — HIGHEST PRIORITY

Existing passwords, Argon2 hashes, API keys, tokens, proxy credentials, master keys and encrypted secrets must NEVER be changed, reset, regenerated, rotated, overwritten or deleted without explicit, specific written approval.

- **Never** print credentials or hashes in reports, logs, screenshots or terminal output.
- **Never** silently replace credentials during startup, bootstrap, migrations, tests or administrator creation.
- **Do not access or modify** `~/.config/vercerta/secrets.env`.
- **Never** suggest credential rotation as a routine troubleshooting solution.

All existing credentials (admin Argon2id hash, `VERCERTA_PROXY_SECRET`, `VERCERTA_MASTER_KEY`, API keys, tokens) remain byte-for-byte identical across restarts, deployments and schema changes. The administrator account (`id=1`, `username='admin'`) is preserved forever unless the owner provides explicit written instruction to the contrary.

## 2. ONE LOCAL FRONTEND

The ONLY permitted Vercerta local frontend is:

    http://127.0.0.1:5198/

Project directory:
    /home/dijon/Desktop/ai-projects/vercerta

Use exactly one Vite instance.
- Keep port 5198 and `strictPort: true`.
- Never start another Vercerta frontend or select an alternative port.
- After PC restart, start the existing frontend on 5198 only.
- If that port is occupied, identify and reuse the existing Vercerta instance. Never silently start another server.

Current state: Single Vite instance on port 5198 (PID 33052) verified passing all layout fix checks.

## 3. LOCK THE EXISTING ARCHITECTURE

Preserve the working architecture exactly as it currently exists:

- One GitHub repository (`github.com/beesbal-max/vercerta`) and its established branch structure (`main` production, `development` preview).
- Cloudflare Pages and its existing Pages Functions integration (no Workers, no wrangler deploy).
- Existing Tailscale Funnel backend connectivity (FastAPI/Uvicorn at `127.0.0.1:8000`).
- Existing FastAPI/Uvicorn backend.
- Existing Vercerta database and storage locations (canonical runtime path: `~/.local/share/vercerta/vercerta.db`). Development isolation databases, when used, are separate local paths and not the production runtime database.
- Existing Billy and Bob applications communicating through their APIs.
- Existing Vite development arrangement (port 5198, proxy to backend).

No redesign, replacement, additional frontend, additional backend or architecture migration without explicit approval.

## 4. GITHUB AND CLOUDFLARE PROTECTION

- Do not change GitHub repository settings, remotes, branch protections, workflows or deployment configuration.
- Do not change Cloudflare Pages settings, routing, environment variables, secrets, Functions or deployment configuration.
- Never claim that a Cloudflare secret is faulty merely because an API request fails, returns 401 or times out.
- Never inspect, expose, replace or rotate existing Cloudflare secrets.
- If a genuine infrastructure problem is observed, report the actual evidence and stop before changing anything.
- **No commits, pushes, merges or deployments without explicit approval.**

## 5. DATABASE AND APPLICATION PROTECTION

- Never reset, recreate, delete or overwrite production databases or existing records without explicit approval.
- Use isolated temporary databases for tests. Preserve the existing Owner account and authentication.
- Never remove working application functionality when changing another feature.
- Never restore entire files where doing so would discard unrelated completed work.

## 6. BILLY AND BOB ARCHITECTURE

- **Billy** remains the sole email handler. Vercerta must communicate with Billy through its API and must not independently handle Gmail, IMAP or SMTP.
- **Bob** remains an independent research and lead-management application integrated through its API.
- Development and API integration are authorised work. Live email sending, automated research execution and other live operational actions require explicit approval.

## 7. HOW TO EXECUTE DEVELOPMENT WORK

- Follow the latest explicit instruction.
- Read only the files relevant to the requested task.
- Work on one clearly defined task at a time.
- Make the smallest necessary changes.
- Do not redesign, refactor, add features or change architecture unless requested.
- Do not repeat investigations already completed.
- Do not undo working changes.
- Do not invent explanations for failures.
- If something is blocked, explain the actual problem rather than trying unrelated changes.
- Do not stop after producing a plan or successful build when implementation was requested.

## 8. BROWSER VERIFICATION

- Use the existing OpenCode browser arrangement specified in the global rules.
- **ALL Vercerta browser verification MUST use** `http://127.0.0.1:5198/`.
- Verify actual rendered pages, API responses and user interactions.
- For visual changes, attach the actual browser screenshot. A file path or written description is not a screenshot.
- Never claim that a feature works based only on source inspection or a successful build.
- Clearly distinguish between completed, partially working and unverified functionality.

## 9. COMPLETION AND REPORTING

Report only:
- What was actually changed.
- Which files were changed.
- What was tested.
- Actual test results.
- Actual browser verification evidence.
- Anything that remains incomplete.

- Never claim completion without evidence.
- Do not produce repetitive reports, unnecessary investigations or speculative troubleshooting.

## 10. CLEAN UP THE INSTRUCTION FILES

- Separate global OpenCode rules from Vercerta-specific rules.
- Remove duplicate sections, outdated technical facts, contradictory instructions and obsolete project-specific material.
- Remove JAXTRAX-specific rules from the global instructions (see global AGENTS.md).
- Do not delete useful general OpenCode working rules.
- Do not remove important Vercerta architecture, security or development requirements.
- Make the instructions concise, authoritative and easy to follow.
- Ensure the latest explicit user instruction takes precedence over stale task instructions, while preserving the permanent credential and production-protection rules.

## 11. VERIFY THE INSTRUCTION SET

After editing, confirm:

1. Both complete updated instruction files are shown.
2. Every other instruction file automatically loaded for Vercerta is identified:
   - `/home/dijon/.config/opencode/AGENTS.md` — global OpenCode rules (displays, browsers, working rules)
   - `/home/dijon/.config/freellmapi/` — FreeLLMAPI session state and API key configuration
   - `/home/dijon/.config/vercerta/secrets.env` — active secrets (OFF-LIMITS)
   - `/home/dijon/Desktop/ai-projects/vercerta/.env` — active local development environment
   - The Cloudflare Pages build configuration was previously managed via a local `wrangler.toml` file that has been removed; the Pages Git integration now uses dashboard-configured build settings. Do not re-introduce a Wrangler deployment workflow.
   - `/home/dijon/Desktop/ai-projects/vercerta/.git` — Git repository
   - `/home/dijon/.local/bin/opencode-pin-hdmi` — HDMI-1 enforcement watcher
3. Any remaining conflicts are identified and resolved.
4. The one-frontend rule (`http://127.0.0.1:5198/`) is confirmed.
5. Credential protection rules are confirmed.
6. GitHub and Cloudflare protection rules are confirmed.
7. The existing architecture is locked — no redesign, replacement or migration without explicit approval.
8. OpenCode understands these rules for subsequent Vercerta tasks.

## Completion

1. Confirm the exact file path.
2. Report which existing instructions were preserved.
3. Confirm the new rules are present.
4. Confirm OpenCode recognises the file for this Vercerta project.

## 8. Permanent Architecture (verified production-ready)

- **Cloudflare Pages** hosts the React frontend and Pages Functions.
- **Cloudflare Pages Functions** (`[[path]].ts`) forward `/api/*` requests to the backend, injecting `x-vercerta-proxy` from `VERCERTA_PROXY_SECRET`.
- **Tailscale Funnel** provides secure outbound-only networking from the local machine to Cloudflare Pages Functions, connecting to the local FastAPI backend without exposing ports.
- **FastAPI/Uvicorn** (`127.0.0.1:8000`) serves the API with `require_proxy` middleware, validating the `x-vercerta-proxy` header. Uses the existing local SQLite database (`~/.local/share/vercerta/vercerta.db`).
- **Local development** uses Vite dev server (port 5198) proxying `/api` to `localhost:8000` with the proxy secret header. React mounts to `#root`.
- **GitHub `development`** branch feeds Cloudflare Pages preview deployments. Preview URLs are isolated from production data.
- **GitHub `main`** remains the production branch. Production deployments originate from `main` only.

These environments are separate: local development, Cloudflare previews (from `development`), and production (from `main`).

## 9. Non-Negotiable Development Rules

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

### Frontend Port Control (CRITICAL)

- The only permitted Vercerta frontend Vite server is `http://127.0.0.1:5198/`.
- Do not start additional Vite instances on any port.
- Do not change the Vite server port from 5198.
- Do not use `strictPort: false` or allow port falling back.
- If port 5198 is occupied, reuse the existing instance.
- **All OpenCode browser work and verification must use `http://127.0.0.1:5198/`.**
- Violating this rule blocks integration and production release.

## 10. Completion

1. Confirm the exact file path.
2. Report which existing instructions were preserved.
3. Confirm the new rules are present.
4. Confirm OpenCode recognises the file for this Vercerta project.