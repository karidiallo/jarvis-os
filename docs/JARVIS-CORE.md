# JARVIS Core — connected alpha 0.1

This is a non-destructive integration of OSIRIS 1.12.0 with a generalized core inspired by Alfred's instructions, memory classification, context and OpenAI Responses API pattern. It is not a full port of Alfred's original workers or database. No original Alfred bootstrap files, private user data, credentials or migrations are included. Review permission to reuse the original project before distributing.

## Run locally
Requires Node.js 22.13+ (built-in SQLite), Python 3 only for build/tests, no npm dependencies. On macOS/Linux, in the repo root:

```sh
python3 scripts/check.py
read -rs 'PW?New account password: ' # zsh; use read -rs PW in bash
printf '%s\n' "$PW" | node server/create-user.mjs adrian Adrian
unset PW
# repeat with the second user's chosen username/display name and their own password
export OPENAI_API_KEY='YOUR_SERVER_SIDE_KEY'
export OPENAI_MODEL='YOUR_RESPONSES_COMPATIBLE_MODEL'
node server/server.mjs
```

Open http://127.0.0.1:3000. You can create accounts and use storage and shared notes without an AI key. Use separate browser profiles for simultaneous accounts. The server binds to loopback only, validates Host and POST Origin and has no public signup. Set `JARVIS_DB` to an absolute path for a different DB; default is `var/jarvis.sqlite`. Set `PORT` if needed. Do not expose this alpha to the internet or use `python -m http.server` for the connected service. Opening index.html directly preserves the old standalone mode and browser storage.

## Use
- Sign in with an account created by the CLI. Click the username or Connected status button to access private memory and shared workspaces.
- Ask questions in the existing JARVIS corner. A request beginning `Remember that ...` or `Zapamiętaj, że ...` saves private memory. The account panel lists and deletes memories. Deleting a memory does not delete historical conversations that contain it.
- AI context includes server-derived account identity, latest 30 memories, latest 12 chat messages and selected task/event/time/goal/profile data; no other user's private context. Ordinary chats send that context to the configured OpenAI API; shared-workspace questions send shared notes only. Finance uses supplied aggregates. `store:false` is not a guarantee of zero provider retention.
- The existing action approval UI applies proposed actions to the private OS state. The shared workspace panel supports member addition by its owner and shared notes. Membership is not tied to existing simulated Teams controls. Shared tasks/calendar/CRM are not synchronized yet.
- Existing standalone user data is not automatically imported. Export the backup from the original application; review it before importing through the existing backup interface while signed in. Never import another person's data without authorization.

## Architecture
`server/core.mjs`: shared instructions and model adapter, bounded context, action validation. `server/db.mjs`: SQLite users, hashed passwords, opaque hashed session tokens, private storage/memory/messages, shared spaces/membership/notes. `server/server.mjs`: authenticated endpoints, server-side membership checks and HTML bootstrap. `server/browser.js`: connected storage shim and account UI. Private state is stored as per-account key/value snapshots to preserve OSIRIS compatibility; no private state is written by the shim to browser localStorage. Shared records have separate tables. No Supabase credentials required. SQLite is the local alpha decision, not a production database migration.

## Verification
`python3 scripts/check.py` and `python3 server/test-isolation.py`. The latter runs three test accounts and an injected mock provider with a temporary SQLite DB. It checks login/logout, state and memory isolation, cross-account deletion attempts, membership and owner checks, and AI input scope. It does not call OpenAI. Browser visual/runtime regression testing, live model verification, and production security audit remain outstanding.

## Known limitations / next phase
- Single local server, no TLS, recovery, MFA, public registration, account deletion, full audit trail, invitation acceptance/revocation, granular roles, database-level RLS or production backup/restore. Local administrator can access database. Do not expose remotely. Move to PostgreSQL/Supabase Auth and RLS before public rollout.
- Last writer wins on private snapshot keys; simultaneous tabs/devices can overwrite changes. Save status is best effort; closing before sync can lose changes. Need revisions, conflict resolution, retry/backoff, and normalized entities.
- Memory is explicit and bounded by recency; no embeddings, automatic memory extraction/merging or migration of Kari's private records. Conversation history does not have a dedicated management UI. No automatic external actions, calendar integration, reminder workers or Hermes runtime. Legacy local-only collaboration UI remains a prototype.
- Model provider configuration is global. No spending quota; basic per-account request pacing is not a budget control. Add token accounting, quotas and provider adapter tests before enabling other users.
