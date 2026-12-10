# RC.8 — Context & System Intelligence / Knowledge Vault

Base: RC.7 archive. Streaming chat and existing desktop, login, attention, workspace permissions and Hermes OAuth are retained. New server-side context, private Markdown/text vault, approved app memory panel, reviewed record drafts, optional folder mirror. No Supabase migration, new SQL privilege, Docker socket mount, external embedding service or new public port. No actual Drive authorization is performed by this release. See `KNOWLEDGE-VAULT.md` for limits and privacy.

## Deployment — backend first

1. Windows: import this archive into a clean `release/sargulis-rc8` branch from current `main`. Verify `VERSION`, staged diff and secret scan. Commit and push, but do not merge. The separate private knowledge archive must never enter the git worktree.
2. VPS: verify active worktree is still `/opt/jarvis-rc7`. Back up `.env` and tag the running backend image before rebuilding. Preserve all existing secrets and the owner gate.

```bash
cd /opt/jarvis-rc7
umask 077
backup="/root/jarvis-before-rc8-$(date +%Y%m%d-%H%M%S)"
mkdir -p "$backup"
cp -p .env compose.yaml Caddyfile "$backup/"
docker tag "$(docker inspect -f '{{.Image}}' jarvis-jarvis-1)" jarvis-backend:before-rc8
cd /opt/jarvis
git fetch origin release/sargulis-rc8 && git worktree add --detach /opt/jarvis-rc8 FETCH_HEAD
cd /opt/jarvis-rc8
cat VERSION
install -m 600 /opt/jarvis-rc7/.env .env
```

Check version `1.13.18-rc.8`. Set `JARVIS_CONTEXT_TIMEZONE=Europe/Warsaw` once in `.env`, if not already present. Keep `HERMES_ENABLED=true` and `HERMES_OWNER_USERNAME=kari`. The optional legacy seed importer `scripts/import-private-profile.py` can bootstrap a private owner-only core from the previously installed seed directory if needed. Prefer the editable pinned Markdown vault instead, and do not maintain two competing copies. If using the importer, run it against the private unpacked `JARVIS-Kari/seed` directory and this worktree `.env` with `--owner kari`; it writes no private text to stdout. Never print `.env` or commit it.

3. Build and recreate only the backend. No restart of Hermes, Caddy or the Docker daemon. Do not enable the optional Drive mirror until separately configured.

```bash
docker compose -p jarvis config --quiet && docker compose -p jarvis build jarvis
docker compose -p jarvis up -d --no-deps --force-recreate jarvis
docker compose -p jarvis logs --tail=30 jarvis
curl -fsS https://api.sitewarrior.eu/health; echo
curl -fsS https://api.sitewarrior.eu/ready; echo
```

4. After successful backend checks, merge the reviewed branch and wait for GitHub Pages. Hard refresh. Open Chat → Knowledge, import the separate private starter folder, pin `00-Core`, and start a fresh chat. No need to modify the installed SOUL or restart Hermes.
5. Production acceptance: ask about identity and SiteWarrior normally (without saying SOUL), then ask for actual tasks/agenda and an existing project. Compare the answer with the real dashboard. Ask to create a harmless test task and verify that nothing changes until Review → Save; remove the test task manually. Ask to remember a harmless test fact, review/save, open a fresh conversation, then delete the test memory and verify the app memory list. Verify Adi sees only his private vault, cannot see Kari's files or invoke Kari's Brain. Test streaming, Stop and existing shared-space permissions. Real model adherence, latency and production DB behavior are not proven by local mock tests. Hermes may retain independent memories and history.

## Rollback

If backend fails, restore tagged image and previous worktree without restoring old data over current data:

```bash
docker tag jarvis-backend:before-rc8 jarvis-jarvis:latest
cd /opt/jarvis-rc7
docker compose -p jarvis up -d --no-deps --no-build --force-recreate jarvis
curl -fsS https://api.sitewarrior.eu/health; echo
curl -fsS https://api.sitewarrior.eu/ready; echo
```

If RC.8 frontend is already live, revert the release through an ordinary reviewed GitHub PR and wait for Pages to restore RC.7. Vault entries remain in the database; RC.7 does not expose them. No SQL rollback needed. Keep the original tagged image and private backups. If mirror automation was separately enabled, disable its timer before disconnecting. Do not reset the original dirty git checkout or delete volumes.
