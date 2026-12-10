# JARVIS OS 1.13.18-rc.9 — Adaptive Intelligence & Mobile Experience

Base: RC.8 Context Knowledge source distribution (the deployment's RC.8 version). No new migration, no schema reset, no OAuth or Hermes volume change. Do not import private knowledge again. This archive is source code only; no personal Knowledge Vault, SOUL, API credentials or runtime `.env` are included.

## Changes

- Multilingual local retrieval: generic Polish/English aliases and inflections, real section bodies instead of empty heading chunks, ranking on meaningful headings and content, diversified term coverage, up to 7 excerpts, exact uploaded filename expansion when it fits the budget. This is deterministic lexical/alias retrieval, **not vector embeddings or a model-controlled second retrieval call**.
- Natural conversation: backend instruction no longer requires internal file citations; it discourages paths and technical provenance except when requested or material. External references remain appropriate. Actual model compliance must be checked live.
- Auto / Instant / Intelligence / Agent are bounded **context and response profiles**. Auto uses local intent rules. The profiles do not switch the upstream model, change Hermes reasoning effort or grant tool permissions. Agent mode still requires existing review/save for writes.
- Streaming sends actual context/loading/upstream/generating states, with elapsed time in the interface and aggregate server-only timing metrics (`jarvis_chat_timing`). No text, usernames, credentials or private document content is included in timing logs. Context budgets are smaller for routine questions. Real provider latency must be measured after deploy.
- Personal task drafts include estimate (0–1440 minutes), start date, folder, tags, subtasks, notes and document text. Existing manual save and field validation remain. Estimate is visible in the compact editor. Shared workspace record schema is unchanged.
- Memory selection includes recent and query-relevant older approved entries, bounded to 12 items from up to 100 latest records. No autonomous consolidation/deletion.
- In-app reminders cover undated/open tasks, overdue tasks, daily checklist items, scheduled reminders and existing update prompts. A card is marked seen when shown, once per category/record per day. Dismiss and Review actions remain local to the authenticated workspace. Resolved categories disappear on subsequent scans. Not a background scheduler or push service.
- Compact touch CSS: bounded header, scrollable overview, separated summary and cube, stacked module windows, touch-sized controls, dialogs/chat/vault/shared panels, viewport-height handling. Desktop spatial layout retained. Real mobile Safari/Android device testing is still needed.

## Deployment — Windows PowerShell

Use the existing repo. First confirm main is RC.8 and clean. Stop if unexpected local changes are present.

```powershell
cd "$HOME\jarvis-deploy"
git switch main
git pull --ff-only origin main
Get-Content VERSION
git status --short --branch
Expand-Archive -LiteralPath "$HOME\Downloads\JARVIS-OS-1.13.18-rc.9-ADAPTIVE-MOBILE.zip" -DestinationPath "$HOME\jarvis-rc9" -Force
git switch -c release/sargulis-rc9
```

Only after confirming clean RC.8 and a new release branch, replace tracked release files with the source distribution. Preserve `.git`. Do not copy runtime `.env`, private documents or personal knowledge archives into the repository.

```powershell
git rm -r -- .
Copy-Item -Path "$HOME\jarvis-rc9\*" -Destination . -Recurse -Force
git add -A
Get-Content VERSION
git diff --cached --stat
Test-Path .env
git grep --cached -I -l -E '(sk-[A-Za-z0-9_-]{20,}|ghp_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{20,}|postgres(ql)?://[^[:space:]]+:[^[:space:]]+@|BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY)'
```

Expected `.env`: False; inspect every staged change and unexpected grep hit. Commit and push separately. Do not merge until the backend is healthy.

```powershell
git commit -m "Release JARVIS OS RC.9 - Adaptive Intelligence and Mobile Experience"
git push -u origin release/sargulis-rc9
git ls-remote --heads origin release/sargulis-rc9
```

## Deployment — VPS SSH

Back up live RC.8 config and current image before building. Prefer a fresh database backup using the established PostgreSQL 17 procedure; do not dump secrets into Git. This release has no migration. Existing database snapshots and Hermes data are not replaced.

```bash
cd /opt/jarvis-rc8
umask 077
BACKUP="/root/jarvis-before-rc9-$(date +%Y%m%d-%H%M%S)"
mkdir -p "$BACKUP"
cp -p .env compose.yaml Caddyfile "$BACKUP/"
docker tag "$(docker inspect jarvis-jarvis-1 --format '{{.Image}}')" jarvis-backend:before-rc9
cd /opt/jarvis
git fetch origin release/sargulis-rc9 && git worktree add --detach /opt/jarvis-rc9 FETCH_HEAD
cd /opt/jarvis-rc9
cat VERSION
cp -p /opt/jarvis-rc8/.env .env
chmod 600 .env
docker compose -p jarvis config --quiet && docker compose -p jarvis build jarvis
```

Activate only after successful build. Do not restart Caddy or Hermes.

```bash
docker compose -p jarvis up -d --no-deps --force-recreate jarvis
docker compose -p jarvis ps
curl -fsS https://api.sitewarrior.eu/health; echo
curl -fsS https://api.sitewarrior.eu/ready; echo
docker compose -p jarvis logs --tail=40 jarvis
```

Confirm health/ready and owner-only assistant access before merging the release PR. Wait for GitHub Actions to finish, then hard refresh. On the first test use new conversations rather than relying on earlier replies.

## Smoke tests after deployment

1. Ask a detailed personal knowledge question previously failing in RC.8, in a new chat. Verify correct specifics without internal filenames.
2. Ask a multi-domain question and compare actual data; check Auto and Instant. Do not expect true upstream reasoning-effort switching.
3. Create a test personal task with estimate 15, P3 and no deadline. Verify prefilled field, manually Save, reload and verify persistence; delete test item afterward.
4. Check an existing daily checklist and an open undated task. When on the visible dashboard, allow a scan (15 seconds); verify a reminder card or Attention entry and review action. Cards are deduplicated for the day; browser must be open.
5. Check phone layout, navigation, task editor, chat with keyboard, Knowledge Vault, Business and shared spaces. Check desktop separately. Test the second account in an independent browser session.
6. View non-content timing logs: `docker compose -p jarvis logs --tail=100 jarvis | grep jarvis_chat_timing`. `firstTokenMs` includes context preparation and upstream wait; `contextMs` is local context assembly, `headersMs` is time to upstream headers, `totalMs` is server stream duration. Client elapsed may include snapshot sync. Use several requests; mock timings are not real model timings.

## Rollback

If backend fails, do not merge. Use saved RC.8 image without rebuilding it:

```bash
cd /opt/jarvis-rc8
docker tag jarvis-backend:before-rc9 jarvis-jarvis:latest
docker compose -p jarvis up -d --no-deps --force-recreate --no-build jarvis
curl -fsS https://api.sitewarrior.eu/health; echo
curl -fsS https://api.sitewarrior.eu/ready; echo
```

If frontend already merged, revert that merge on main and allow Pages to redeploy RC.8. The new reminder keys and task fields are stored in the existing snapshot; rollback does not automatically undo user changes. Preserve backups. No destructive DB restoration unless specifically needed and approved.

## Local verification commands

```bash
python scripts/check.py
node server/test-retrieval.mjs
python server/test-integration.py
python scripts/test-rc6.py
python scripts/test-rc7.py
python scripts/test-rc9.py
```

Server tests use SQLite and mock Hermes; browser tests use Chromium and mock API. Real Supabase, deployed Hermes, mobile Safari and Android devices remain production smoke-test gates. No push notification service, external embeddings or proactive scheduled intelligence in this release.
