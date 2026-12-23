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
