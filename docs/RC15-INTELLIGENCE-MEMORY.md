# SARGULIS RC15 · Intelligence & Memory

Candidate 1.13.18-rc.15 based on RC14.1 (2b04f67). Candidate for controlled deployment. RC14.1 is included in main via PR #15.

## Changelog

- Chat history now links to Memory & Intelligence. The Memory tab in Knowledge Vault opens the same editor. Search, category and project filters, source details, importance, revision checks, deletion and a paged list apply to account-private app memories.
- Categories cover profile, personal and communication preferences, goals, projects, decisions, business, personal knowledge, summaries and instructions. Existing plain entries appear as legacy personal memories.
- Short first-person statements and explicit decisions in Polish and English can produce review suggestions after a successful response. Up to twelve pending suggestions sync via the private, revision-checked account snapshot. They are excluded from confirmed memory retrieval. Reload restores only the pending queue. Retrying an answer does not re-extract the original request. Rejecting a suggestion does not delete the original chat. The existing assistant memory draft opens an editable review with its origin marked. Only an explicit save or approval writes a memory.
- Possible conflicts use category, project and lexical overlap. Review an update to replace the displayed record or save a distinct fact. This heuristic can miss contradictions or flag compatible facts. There is no autonomous reconciliation.
- Review chat summary opens the last four user contributions as an editable extract. Project brief adds a description, objective and status to an existing chat folder. The brief follows the regular snapshot sync path.
- Context included expands beneath a completed streamed response. It reports categories, memory IDs and counts drawn from the final payload. It describes input supplied to Hermes, without attributing individual claims to the model. Old answers have no retroactive receipts.

## Context and data boundaries

The browser flushes the account snapshot before sending a conversation ID. The server resolves this ID against that session owner's saved chats. It selects at most three other conversations in the same folder (or unassigned group), up to two short user excerpts per match. A bare continuation request can select the most recent conversation in scope. Assistant messages do not establish historical facts. Extractive summaries are bounded heuristics, not a complete reconstruction. Unavailable history is skipped.

Project IDs take precedence for linked tasks, goals and project records. For older independent project namespaces a unique normalized title can match a record. Folder names also supply Vault search terms. Existing authorized workspace reads supply linked document metadata and tasks for project queries. Matching titles are not stable links or a permission grant. Shared project scope remains bounded to three spaces. Folder context is personal. It does not grant another user access. Project memory is omitted outside the selected folder. Removing a folder leaves its memories visible to the owner in Memory, where they can be reassigned. No new writes to Drive, shared records or Hermes memory are introduced.

Selection considers up to 500 memories, returns at most twelve and limits individual excerpts to 600 characters. New entries stop at 500. The model context data section is capped at 28,000 characters, separate from the existing prompt and message limits. Optional loaders have individual 2.2 s deadlines. A timeout does not cancel an already started database operation. The server logs timing and character counts, without logging the context. No extra model call is made for retrieval, summaries or suggestions.

## Data compatibility

No SQL migration. Existing memories retain plain content, integer ID and user ownership. The original creation time, category, source type, importance, project association and edit version live under memory-v15:<id> in the same user's storage table. The original memories.created column orders last changes. Both writes use one transaction. PostgreSQL uses a per-account row lock, SQLite uses the existing serialized transaction. Snapshot replacement cannot overwrite the separate metadata keys. There is no new external service or runtime package.

Legacy entries accept older unversioned edits. Structured updates and deletion require the current version. An outdated edit returns HTTP 409. Source type describes how an entry was submitted and is not independent proof of a claim. History and approved app memory are separate stores. Removing a memory does not erase source chat text, previous receipts, external documents or the Hermes service's own history. Reusing an old deployment can bypass project-aware ranking and leave stale metadata if it modifies records.

## Release and recovery

1. Review the complete candidate including untracked modules and the earlier engineering work. Run the PR workflow on isolated Linux, including the Unix socket and fake Drive tests. Verify the PostgreSQL join, transaction, permissions, concurrent updates and rollback on a disposable pre-provisioned database. Validate mobile behavior on a physical device. These checks are outstanding.
2. Build index.html with Python scripts/build.py and verify with Python scripts/check.py. Retain the previous UI artifact, image digest and recoverable database backup. Confirm that the backend image includes all new server modules.
3. After separate approval, update the API first. Confirm /health, /ready and CORS and test older client compatibility. Then publish the matching Pages artifact. Check memory CRUD, project scope, cross-account denial and streaming receipts with synthetic accounts on staging before production. No change to Hermes, Supabase schema or Vault mounts is required.
4. For rollback, restore the previous Pages artifact first. Prefer keeping the compatible RC15 API during diagnosis. If reverting the API too, pause memory edits and assess the loss of folder filtering before re-enabling chat. Restore the previous image and verify health, readiness and CORS. Keep all data and volumes. Do not automatically restore the database or delete metadata. Check entries edited by an older backend before returning to RC15.

## Local validation

Node 22.14, Python 3.12.10, Edge through offline Playwright. Run scripts/check.py, node --check on server modules, server/test-retrieval.mjs, server/test-memory.mjs, server/test-continuity.mjs, server/test-rc15.mjs and engineering/ui.py. The new HTTP test launches the real local API with temporary SQLite, two synthetic sessions and a loopback Hermes stub. Browser tests use mocked responses. The synthetic timing test measures context assembly with in-memory inputs, excluding network, SQL and generation.

The Windows interpreter lacks socketserver.UnixStreamServer and fcntl. The existing Python integration and knowledge-write suites stop before their assertions here. No production service, real Hermes endpoint, deployment or GitHub Actions run was used for validation.

### Results for this checkout

- Passed frontend byte comparison and JavaScript syntax, all four Node server test scripts, three Bridge tests and three simulated release tests. A synthetic run produced an 8,684-character JSON section with a median of 13.66 ms over 20 iterations for 500 candidates. This is a local observation, not an end-to-end latency target.
- Passed offline Edge scenarios for RC15 at 390 and 1440 px, RC14 desktop and mobile, RC13, RC12, RC11, RC10, RC9, RC7, RC6 and the original browser harness. Legacy screenshots were redirected to temporary storage. RC7 initially timed out because it toggled an already open history sidebar. After updating the test to open history only when hidden it passed.
- Blocked at startup on Windows: server/test-integration.py and scripts/test-knowledge-write.py. CI configuration parsed locally. See PR checks for Linux and disposable PostgreSQL results. Live services and physical mobile devices were not tested. scripts/test-compat.py passed against the original RC14.1 HTML from 2b04f67 and the new local API. It covers legacy memory create/edit, RC15 read, reload, rejection, deletion and a second account.

## Operator procedure after production approval

Use a protected shell on the existing VPS. Do not copy the repository example environment to the host. Require both PR jobs on the approved SHA, a maintenance window, a current recoverable Supabase backup and the existing Pages SHA before starting. Confirm the working directory, Compose project name, env files, profiles, network and exact ordered overlay list from the running deployment. Abort on configuration drift. No SQL, secrets rotation or Hermes changes.

1. In a separate clean checkout verify the approved commit and build the image from its Dockerfile. Retain the RC14.1 Pages artifact or its exact source SHA. Keep the current source, Compose and Caddy files plus the current environment in a root-only backup outside the checkout. Never print the environment or full inspect output. Retain volumes and the running image.
2. Example for the standard host below. Set SHA to the full reviewed commit, BUILD to its clean checkout and LIVE to the existing jarvis container ID. Set API to the existing HTTPS API origin and UI to the existing Pages origin. Use bash. If the deployment uses custom environment flags or profiles, keep them on every Compose invocation. Do not guess missing paths. Preserve existing startup configuration and build the candidate before changing containers.

```bash
set -euo pipefail
umask 077
cd /opt/jarvis
test "$(git -C "$BUILD" rev-parse HEAD)" = "$SHA"
test -z "$(git -C "$BUILD" status --porcelain)"
project=$(docker inspect -f '{{index .Config.Labels "com.docker.compose.project"}}' "$LIVE")
files=$(docker inspect -f '{{index .Config.Labels "com.docker.compose.project.config_files"}}' "$LIVE")
test -n "$project" && test -n "$files"
IFS=, read -ra active <<< "$files"
dc=(docker compose --project-directory "$PWD" -p "$project")
for f in "${active[@]}"; do test -f "$f"; dc+=(-f "$f"); done
test "$("${dc[@]}" ps -q jarvis)" = "$(docker inspect -f '{{.Id}}' "$LIVE")"
"${dc[@]}" config --quiet
backup=$(mktemp -d /root/jarvis-rc15.XXXXXXXX)
tar --exclude=.git --exclude=node_modules -czf "$backup/live.tgz" -C "$PWD" .
old=$(docker inspect -f '{{.Image}}' "$LIVE")
docker tag "$old" "jarvis-rollback:$SHA"
docker build -t "jarvis-candidate:$SHA" "$BUILD"
switch_image() {
  printf 'services:\n  jarvis:\n    image: %s\n' "$1" > "$backup/selected.yaml"
  "${dc[@]}" -f "$backup/selected.yaml" config --quiet
  "${dc[@]}" -f "$backup/selected.yaml" up -d --no-deps --no-build --pull never jarvis
  test "$(docker inspect -f '{{.Image}}' "$("${dc[@]}" ps -q jarvis)")" = "$(docker image inspect -f '{{.Id}}' "$1")"
}
check_api() { python3 -I "$BUILD/engineering/release.py" api --api "$API" --ui "$UI"; }
check_api
switch_image "jarvis-candidate:$SHA"
check_api
```

3. Keep the same shell variables for recovery. On command failure stop promotion. If the shell exits, restore the recorded values and functions from the session before recovery. Confirm only jarvis changed and Caddy still terminates TLS. The helper requires three consecutive successful /health and /ready responses and CORS acceptance for UI with rejection for an unrelated origin. Verify login and RC14.1 compatibility using an authorized test account. Keep the selected image override in the protected operational Compose invocation for future restarts. Do not rebuild from stale live sources. Include any external environment or overlay files not under /opt/jarvis in the protected backup separately.
4. Only after backend sign-off separately approve the main merge. The main push runs pages.yml. Check Actions, then run `python3 -I "$BUILD/engineering/release.py" ui --api "$API" --ui "$UI" --html "$BUILD/index.html"` against the approved HTML. Verify session, streaming and memory controls. Neither the PR nor a release branch push publishes Pages.
5. On UI regression publish the previously verified Pages files through an approved frontend-only revert on main, verify their HTML and keep the compatible API if possible. Before any backend downgrade freeze edits and chat because old code ignores project memory scope. Restore via `switch_image "jarvis-rollback:$SHA"` then `check_api`. Preserve the previous configuration, overlays, secrets, volumes and database. Do not use down -v, revert Supabase data or restart Hermes. Escalate failed recovery without repeated switches.
