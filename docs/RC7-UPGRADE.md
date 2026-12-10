# RC.7 — AI Experience & Performance

## Scope

Based on the RC.6 archive. No modifications to database schema, credentials, login gateway, desktop, cube geometry, tasks or business modules. Existing `/api/chat` remains compatible with RC.6. RC.7 uses authenticated POST `/api/chat/stream` with SSE. Only the configured owner may invoke the existing private Hermes profile; Adi remains excluded. No new access to personal or business data is granted to the agent. Keep the existing restricted Hermes API tool configuration and private network.

## Behavior

- True transport-level SSE: upstream requests use `stream: true`. Text deltas are forwarded incrementally. JSON response fallback is supported if upstream returns a complete response. Status and heartbeat events are separate from answer text. Tool-progress metadata is reduced to a generic message, not raw tool arguments or internal reasoning. The gateway closes the upstream HTTP request when the browser disconnects; a five-minute total deadline prevents indefinite waits. Provider authentication, HTTP status, quota, network failure and interrupted output receive distinct or bounded error messages. The older non-streaming route is unchanged.
- Stop interrupts the client stream, preserves any received text and marks the reply stopped. The local integration test verifies closure of a mocked upstream connection and release of the account busy lock. **The exact installed Hermes version and proxy must still be tested to determine whether the underlying model or any agent work actually stops.** Stopping a request does not refund its quota. Never assume a disconnected external side effect was undone.
- One active generation and one queued message per browser account view; a failed/stopped response returns queued text to the draft instead of submitting it automatically. Queue and unsent drafts are transient. Independent conversation history, switching, rename/delete, edit (confirmation before replacing later messages), retry and copy. A maximum of 20 nonempty conversations and the existing 40-message persistence limit per conversation are retained. The existing workspace snapshot size limit still applies. Editing replaces later replies, rather than preserving alternate branches. Chat history remains in the authenticated snapshot and uses caller-supplied conversation history; no new native Hermes session-ID mechanism or memory synchronization is introduced. Deleting a chat does not delete Hermes internal memory/session logs.
- Safe limited Markdown on completed messages: headings, emphasis, links with HTTP(S) only, flat lists, quotes, fenced code and simple pipe tables. Text during streaming is plain text. No raw HTML execution, external rendering dependency, file upload or syntax-highlighting library.
- The 12k-token profile is not shortened or changed; real total latency and time to first token must be measured on production. Faster perceived response through streaming is not proof of faster inference. Fast Chat/Agent Mode, attachments, full tool event UX, System Tools and separate Hermes for Adi are not delivered in this release.

## Deployment — backend first

1. On Windows, import the archive into a clean branch based on `main` (`release/sargulis-rc7`). Check `VERSION`, staged diff, secret scan, commit and push. Do not merge yet. Do not upload `.env`, private knowledge, credentials, or database files.
2. On VPS, verify that `/opt/jarvis-rc3` is still the active backend worktree. Tag the current **running** image for rollback before building:

```bash
cd /opt/jarvis-rc3
docker compose -p jarvis ps
old_image=$(docker inspect -f '{{.Image}}' jarvis-jarvis-1)
docker tag "$old_image" jarvis-backend:before-rc7
```

3. Fetch the pushed branch in the existing git clone and create a new worktree (do not reset the dirty original directory):

```bash
cd /opt/jarvis
git fetch origin
git worktree add --detach /opt/jarvis-rc7 origin/release/sargulis-rc7
cd /opt/jarvis-rc7
cat VERSION
install -m 600 /opt/jarvis-rc3/.env .env
```

Verify the correct version and configuration before continuing. Preserve the active DB credentials, CA, Hermes key and `HERMES_ENABLED=true`. Do not print `.env`. Check only a nonsecret subset:

```bash
docker compose -p jarvis config | grep -E 'HERMES_ENABLED:|HERMES_OWNER_USERNAME:'
```

4. Build and recreate only the JARVIS service:

```bash
docker compose -p jarvis build jarvis
docker compose -p jarvis up -d --no-deps --force-recreate jarvis
docker compose -p jarvis logs --tail=30 jarvis
curl -fsS https://api.sitewarrior.eu/health
curl -fsS https://api.sitewarrior.eu/ready
```

Do not restart Docker, Hermes or Caddy, run SQL migrations, delete volumes, or create accounts again. Use `/opt/jarvis-rc7` for subsequent compose commands if the deployment is successful. Validate the running backend before merging the PR. If anything fails, stop and inspect logs before proceeding.

5. Merge the reviewed branch into `main` and wait for the existing GitHub Pages workflow to succeed. Refresh `https://admin.sitewarrior.eu`. Open **New chat** to avoid stale history from the previous identity test. Verify incremental text, stop, immediate next chat, queue, retry, history, persistence after reload and both accounts. Verify Adi cannot invoke Kari's Brain. Test a long benign answer, record time to first text and total time, and inspect Hermes activity after stop. Do not enable terminal or code execution for the test. Verify proxy does not buffer SSE. The old UI will still use the legacy endpoint until Pages is deployed.

## Rollback

If backend deployment fails before Pages merge, tag the saved image back as the compose image and use the original active worktree:

```bash
docker tag jarvis-backend:before-rc7 jarvis-jarvis:latest
cd /opt/jarvis-rc3
docker compose -p jarvis up -d --no-deps --no-build --force-recreate jarvis
curl -fsS https://api.sitewarrior.eu/health
curl -fsS https://api.sitewarrior.eu/ready
```

If RC.7 Pages is already live, first revert the release commit using the ordinary reviewed GitHub PR/revert process and wait for Pages to restore RC.6, then restore the backend image if needed. RC.7 UI requires the new streaming route and will display an upgrade-pending error against RC.3. No database rollback is expected; never restore a stale backup over current data just to downgrade UI/backend code. Keep backups private.

## Local verification

- `python scripts/check.py`
- `python server/test-integration.py` — temporary SQLite and mock HTTP Hermes, tests auth, origin/account guards, snapshot conflicts, workspace isolation, SSE fragments, owner permissions, quota, provider HTTP 429 and disconnect propagation.
- `python scripts/test-rc7.py` — Playwright + Chromium offline browser fixture. Tests streaming, Stop, drafts, one-message queue, Markdown rendering without raw HTML execution, history, edit/cancel, retry and snapshot persistence.
- `python scripts/test-browser.py`, `python scripts/test-rc6.py` — existing browser regression harnesses.

Tests do not access production Supabase, Hermes OAuth or the actual VPS. Production tests are still required. No credentials or knowledge files are shipped in this archive.
