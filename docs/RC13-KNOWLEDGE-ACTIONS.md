# SARGULIS RC.13 — controlled knowledge actions

Release candidate, based on RC.12 and the public OAuth pages already merged in main. The active application database schema does not change. The new history SQLite database lives on the VPS, outside the container and repository.

## What is implemented

- Chat produces one `jarvis-draft` document proposal. The client calls the authenticated preview API only when the owner opens Review document. The host service reads the current remote file, creates an expiring proposal, and returns complete before/after text and its SHA-256 digest. The owner must explicitly click Approve & write. No automatic AI execution.
- Operations: create in an existing approved top-level folder, append, exact unique text replacement, and rollback of a confirmed edit. Rollback itself is another proposal; no delete, rename, move, directory creation, sharing or credential access. Paths are limited to one Markdown/TXT file directly within 00-Core, 01-Personal, 02-Business, 03-Finance or 10-Inbox. No arbitrary command execution.
- Host Unix socket is not published to the network. Only the JARVIS application container receives the socket directory mount, not Hermes. Backend authenticates the session, requires the existing account/origin checks, and permits access only for the configured private mirror owner. The host uses the configured readonly remote's root folder ID as the write remote's root restriction. The OAuth scope itself remains broad. Both rclone remotes share a protected credential file, with synchronization and the bridge coordinating through the existing mirror lock. Never mount the credential file in Docker or share it with an agent.
- Preflight compares current raw content, remote file ID and parent ID with the preview. Creation uses rclone immutable mode; writes are verified by rereading. Failed/uncertain operations are not automatically retried. A restart during an applying state marks it unknown. The local mirror is refreshed after confirmed writes and independently verified by hash. A successful cloud write can still have mirror refresh pending.
- Audit history contains before/after text, hashes, operation state and timestamps. Pending proposals expire after ten minutes. The history DB is root-only; up to 500 records (including rejected/expired/unknown). It refuses new proposals at capacity until an administrator implements archival. UI shows latest 100. No automatic purge; operator is responsible for backups and retention. Rollback can restore an edited file only while the current content/identity matches the prior successful operation. Creation rollback/delete is intentionally unsupported.
- The read-only mirror records content-change metadata in a hidden manifest, carrying observed-change timestamps across subsequent unchanged syncs. Retrieved documents now include source modification and observed change metadata, and the model receives recent verified operation outcomes when the bridge is enabled. External edits before the first observed snapshot cannot be reconstructed; external history stores only the most recent prior hash/timestamp, not full old external contents. Source mtime and observation time are not the effective date of a fact. Model guidance distinguishes stale information and conflicting facts, but there is no automated semantic memory merge or deletion.

## Important release limitations

This is not a production security certification. The rclone read/check/write sequence is serialized locally but not an atomic Google Drive compare-and-swap. A simultaneous remote edit between preflight and write may still be overwritten; do not edit the same document elsewhere during approval. Do not enable unattended writes. Keep independent backups. Initial cloud acceptance must use a disposable file only. The rclone OAuth credentials previously exposed in chat must be revoked/reissued privately before enabling the write bridge. A refreshed grant may invalidate both remotes; reauthorize and test both, then restore the timer. Verify the AI provider's Google data-use compliance and actual retention before enabling private data processing. Public legal pages include the proposed opt-in audit behavior; operator must verify their accuracy.

## Local verification

Run in the repository with Node 22.13+ and Python 3.12+:

```bash
python scripts/check.py
node server/test-retrieval.mjs
python scripts/test-knowledge-write.py
python server/test-integration.py
```

Optional offline browser tests with Python Playwright and Chromium:

```bash
python scripts/test-rc12.py
python scripts/test-rc13.py
```

The host tests use an in-memory fake Drive and temporary SQLite; API tests use mock Unix socket and mock Hermes; browser tests use simulated network. No production credentials, real Drive mutations, actual PostgreSQL migration, or deployed infrastructure validation are performed by these tests.

## Deployment sequence (do not skip the backup and credential steps)

1. Apply the release overlay to a new branch based on the latest main, not directly to main. Run the normal checks. Verify no private files, `.env`, secrets or extracted knowledge documents are staged. Push branch. Keep current RC.12 frontend and RC.10 backend unchanged until the backend candidate is tested.
2. Take fresh PostgreSQL backup and retain the current running backend image and `.env`/Compose/Caddy configuration outside Git. Backup/restore verification is an administrator task. Stop/restart the mirror timer only as needed for credential rotation. Revoke exposed Google OAuth grants, reauthorize both configured remotes using the same account privately; do not paste tokens or secrets into chat. Rotate exposed OAuth client credentials if possible.
3. On VPS create a new worktree from the release branch. Copy `.env` from the active `/opt/jarvis-rc10`, permission 600. Preserve the existing mirror overlay. Check `/usr/bin/rclone` and current timer. Run `bash scripts/install-knowledge-write.sh` as root. This installs the timeline + bridge files, backs up the old mirror script and validates synchronization, but does NOT start the write service or alter Docker.
4. First build/deploy candidate with `compose.yaml` and `compose.knowledge.yaml` ONLY. This keeps Drive writes disabled. Verify `/health`, `/ready`, private retrieval and owner scope. The frontend remains compatible with write-disabled backend.
5. After verification, enable host bridge with `systemctl enable --now jarvis-knowledge-write.service`; check `systemctl is-active jarvis-knowledge-write.service` and `test -S /run/jarvis-knowledge-write/bridge.sock`. Then validate Compose with all three files and recreate only the JARVIS container:

```bash
docker compose -p jarvis -f compose.yaml -f compose.knowledge.yaml -f compose.knowledge-write.yaml config --quiet
docker compose -p jarvis -f compose.yaml -f compose.knowledge.yaml -f compose.knowledge-write.yaml up -d --no-deps --force-recreate jarvis
```

Check health/ready, socket availability inside the JARVIS container (node UID 1000), and no credential mount in JARVIS or Hermes. Do not restart Hermes or Caddy. Future deployments that enable the bridge must include all three Compose files.

6. Merge the reviewed release branch and allow GitHub Pages to deploy the RC.13 frontend. Test in Kari's account with a new disposable file `10-Inbox/RC13-Test.md`, starting with ALPHA. Reject a proposal; verify no change. Create the file after review; check Drive content and immediate retrieval. Replace ALPHA with OMEGA; check actual Drive file and source timestamps. Test version rollback from Vault > Drive history; verify prior text returns. Do not test by changing important strategy or finance documents. Verify owner API denies Adi even without a Hermes instance. Test mobile chat and logout. If a cloud write reports unknown, inspect the remote file and audit history before attempting any new proposal.

## Rollback

Disable writes immediately with `systemctl disable --now jarvis-knowledge-write.service`. Recreate JARVIS using only `compose.yaml` and `compose.knowledge.yaml` (no write overlay; remove any manually added write socket env). Restore the previous backend image and worktree configuration if necessary. Revert the frontend release if required. The existing timer/mirror can keep running; if timeline sync itself fails, use the backup path printed by the host installer to restore `/usr/local/sbin/jarvis-sync-drive-vault`, then restart the sync service and confirm the timer. Keep the audit database private for investigation; do not delete it during rollback. Rolling back application code does not revert files already written to Drive.
