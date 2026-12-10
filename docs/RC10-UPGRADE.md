# RC.10 — Mobile layout and communication

Base: RC.9. No database migration or Hermes configuration changes. Existing theme, cube geometry, task state, private knowledge, memory, account rules and notifications remain in place. Mobile-only layout changes apply to narrow or coarse-pointer screens. Desktop dock remains original. Chat formatting and response policy are shared by all screen sizes.

## Deployment

Create a release branch from the deployed RC.9 main branch; replace tracked files with the contents of the release archive, including dotfiles. Check VERSION, staged diff and secrets. Never commit `.env`, personal vault documents or backup files. Commit and push. On the VPS tag the currently running image `jarvis-backend:before-rc10`, save RC.9 configuration, fetch the branch, and create `/opt/jarvis-rc10` as a detached worktree. Copy the protected RC.9 `.env`. Run `docker compose -p jarvis config --quiet`, then `docker compose -p jarvis build jarvis`. Activate only on successful build with `docker compose -p jarvis up -d --no-deps --force-recreate jarvis`. Check health, ready, logs and Hermes model endpoint before merging the frontend PR. No need to reinstall knowledge or restart Hermes. If the optional Drive mirror was already active, retain both compose files as explained in KNOWLEDGE-VAULT.md. Back up the DB separately before production changes; configuration and image backup are not a database backup.

## Acceptance checks

- Real phone Safari: Personal/Business selector, Priority Brief, cube, scrolling dashboard, one-row dock, category menus, Today, Chat with keyboard, Knowledge Vault, settings, shared and private business modules.
- Desktop: existing spatial navigation and widgets.
- Ask for a 90-day plan in a new chat. Check headings, brief summary, phases and practical action; check that a simple question stays brief. Model formatting is instructed, not guaranteed.
- Verify task estimate 15, manual Save, persistence; verify reminders and account isolation. Remove test records.
- If synchronization conflict appears, export backup first; do not clear storage or overwrite another session blindly.

## Rollback

Before merging frontend: use `cd /opt/jarvis-rc9`, `docker tag jarvis-backend:before-rc10 jarvis-jarvis:latest`, `docker compose -p jarvis up -d --no-deps --force-recreate --no-build jarvis` and check health/ready. After merging, revert the release merge on main and allow Pages to redeploy. Do not restore or delete live data merely to revert application code.

## Scope and limits

The existing read-only Drive mirror from RC.8 is retained; follow KNOWLEDGE-VAULT.md to authorize and configure it separately. No new OAuth integration, background push, model effort switching, external embeddings or guaranteed latency improvement. Real iOS and production service tests are required. Checklist rendering represents the model output; it does not write tasks. All model output is rendered as text and constrained Markdown rather than arbitrary HTML.

## Local verification

`python scripts/check.py`, `node server/test-retrieval.mjs`, `python server/test-integration.py`, `python scripts/test-rc10.py` (Playwright with local Chromium and mocked API). Previous RC.9 browser suite: `python scripts/test-rc9.py`.
