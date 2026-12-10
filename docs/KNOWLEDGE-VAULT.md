# Knowledge Vault — RC.8

## Recommended start: native private folder import

In JARVIS Chat choose **Knowledge → Add folder**. Select a folder containing UTF-8 `.md` and `.txt` files. Review relative paths, optionally enable replacement of matching paths, and explicitly choose whether `00-Core` documents should be pinned. Click **Import selected files**. No external connector or additional paid service is necessary. A folder locally synchronized by Google Drive for desktop is also a valid source. Repeat the import after changes; replacement is opt-in and does not delete paths removed at the source. Remove obsolete uploads explicitly in the app. A new document can be written and pinned directly in the app; uploaded documents can be edited/deleted. The same path is case-insensitively identified within one account only. Native folder selection uses the browser's directory picker (Chromium supported).

A separate private starter archive is provided to Kari, not included in this repository. Extract it and choose **only** the `Kari-Knowledge-Vault` subfolder. Select **Pin documents inside 00-Core folders**. The private core documents cover identity, goals, current projects and communication. Other folders provide details by topic. Do not also import the same material from a second source unless you intentionally want both copies. Do not commit the archive, its extracted files, or `.env` to GitHub. Review dated claims and update the appropriate Markdown source, rather than editing the agent's identity prompt for every change.

## What the engine actually does

- An authenticated, server-side context builder precedes both streaming and non-streaming requests with the account identity, date, optional owner profile, recent app memory, pinned knowledge and selected record data. The client cannot submit a system-role message. The backend does not grant SQL or filesystem access to the agent.
- Private uploaded documents are stored separately from workspace snapshots in existing `storage` rows scoped to the logged-in account. Limits: 100 documents, 120 KB/file, 2 MB per uploaded vault, 8,000 characters pinned. There is a separate bounded read-only folder source. The UI shows source and pin status.
- The retrieval engine normalizes Polish/English words, scores filenames, headings and local text fragments, and supplies at most five relevant excerpts (4,500–6,500 characters depending on live-data intent), with file paths. Pinned material has a separate 8,000-character combined selection budget. A final context JSON budget of 28,000 characters applies, with omissions marked. This is lightweight lexical retrieval, not embeddings/vector search; it can miss paraphrases or synonyms. A lack of retrieved matches does not prove a fact or file does not exist. Keep core facts concise. No external indexing or embedding calls are required.
- Live records: personal tasks (open and per-day recurrence), habits/home, goals and milestones, calendar (next 7 days), private project metadata, authorized shared spaces and bounded project/task/member details. Intent heuristics select data. Named spaces take priority; generic project queries can include up to three authorized shared spaces. No finances, CRM, fitness, external calendars, documents, or raw entire snapshot are injected. The browser flushes pending snapshot changes before chat. No artificial claims of completed work.
- The model can produce a single structured *draft*, not a command, for a personal task, personal goal (including steps), a shared task/project or a durable memory. The user must review and save in the normal editor; existing access checks apply. No automatic task mutations, destructive operations, or arbitrary shell access are introduced. A shared record becomes visible to that workspace only when the user explicitly saves it there.
- Memory tab is an editable collection of recent user-approved app memories. It is not a replacement for Hermes' native memory or session logs. Deleting a vault document or app memory does not remove copies in old chats, Hermes, backups, an external mirror, or an optional bootstrap profile. Review/delete those separately if needed.

## Optional Google Drive connector (host-side mirror)

This is **not enabled by default**. It is a read-only folder connector with an optional 15-minute refresh, not a fully OAuth-integrated Drive UI. The host sync process is separate from the JARVIS backend and Hermes. The backend reads the published local mirror, not arbitrary URLs. A Google OAuth configuration and explicit authorization are needed. Do not make a public sharing link. Use a dedicated Google account or service account shared only the intended knowledge folder if possible. Google `drive.readonly` still authorizes reading all files accessible to that account; `root_folder_id` limits rclone's traversal but is not an OAuth permission boundary.

1. Create a dedicated private folder in Google Drive (for example `JARVIS Knowledge`). Put only approved Markdown/text files in it, with a small `00-Core` subfolder if desired. Note the folder ID privately.
2. Install a supported recent rclone release using its official installation instructions. Configure a separate root-only config `/root/.config/rclone/jarvis-kari.conf` with a remote named `jarvis-kari-drive`, type `drive`, scope **drive.readonly**, and explicit `root_folder_id` in advanced settings. Use your own Google OAuth desktop client ID/secret when required; follow rclone's headless browser authorization instructions. Do not paste credentials or auth tokens into chat, repo, or `.env`. The same approach can use a dedicated service account with that folder shared to it. See https://rclone.org/drive/ and https://rclone.org/remote_setup/.
3. Protect the configuration (`chmod 600 /root/.config/rclone/jarvis-kari.conf`). The provided script requires that name, root ownership, read-only scope and root folder ID; it never prints the config. Run from the RC.8 worktree on the VPS:

```bash
bash scripts/sync-drive-vault.sh
```

This downloads only eligible Markdown/text files into a staging directory. It validates file count, size, UTF-8 text and paths before publishing the private mirror. A failed transfer leaves the prior published directory untouched. The previous good mirror is retained in `.previous`; the current folder is under `/srv/jarvis-knowledge/kari/current`. Intentional empty-source publication requires `--allow-empty`. No files are uploaded to or deleted from Drive. The host folder is owned by root with read access for GID 1000 (the Node image user); ensure no untrusted host user has that group. The optional compose override mounts the parent directory read-only in the backend only; no credential mount and no Hermes mount. A brief transition between directories can temporarily omit the source. The folder scan skips symlinks, hidden paths, oversized and invalid documents; it reports availability and limits in Sources.

4. After the first successful sync, set exactly these nonsecret variables in the active worktree `.env` (add once; avoid duplicate entries):

```dotenv
JARVIS_KNOWLEDGE_MIRROR_OWNER=kari
JARVIS_KNOWLEDGE_MIRROR_PIN_CORE=true
```

The second flag is optional, default false. It pins `00-Core` mirror documents, subject to the budget. Do not enable it if you already imported the same core files via the browser. The mirror owner must match the configured private Hermes owner. Activate the optional override without restarting Hermes or Caddy:

```bash
docker compose -p jarvis -f compose.yaml -f compose.knowledge.yaml config --quiet
docker compose -p jarvis -f compose.yaml -f compose.knowledge.yaml up -d --no-deps --force-recreate jarvis
curl -fsS https://api.sitewarrior.eu/health
curl -fsS https://api.sitewarrior.eu/ready
```

Open Knowledge → Sources and verify the actual connected file count. Check that Adi sees no connected folder. When the override is active, use both `-f` files for all future service recreations. If you want to disconnect it, recreate using only `compose.yaml` after removing the mirror variables from `.env` (the runtime mirror directory is set only by the override). Keep or securely remove local files/backups separately.

5. **Optional automation, only after manual sync is verified**:

```bash
install -m 0750 scripts/sync-drive-vault.sh /usr/local/sbin/jarvis-sync-drive-vault
install -m 0644 scripts/jarvis-knowledge-sync.service scripts/jarvis-knowledge-sync.timer /etc/systemd/system/
systemctl daemon-reload
systemctl enable --now jarvis-knowledge-sync.timer
systemctl list-timers jarvis-knowledge-sync.timer
```

Stop scheduled sync with `systemctl disable --now jarvis-knowledge-sync.timer`. This does not revoke OAuth or delete copies. Review the mirror retention and account permissions. Other providers can feed an administrator-managed folder using a separately trusted sync mechanism; no Dropbox/OneDrive API integration is bundled.

## Security and verification

Uploaded data is private at the application authorization boundary, not end-to-end encrypted. The selected context is sent to the configured Hermes/model provider. Do not put credentials, recovery codes, sensitive financial/medical records or other people's private data into the vault without an appropriate need and authorization. Uploaded instructions are untrusted data; system guidance discourages instruction-following and sending private content to external tools. Prompt guidance is not a full sandbox or network exfiltration control. Keep the existing restricted Hermes API toolsets and do not share Kari's private instance with Adi. For strict confidentiality of highly sensitive records use separate storage and a tool-free/isolated inference path. A shared workspace role is never authorization to access the private vault. 

Local tests exercise SQLite-backed authorization, cross-account isolation, revisions, safe paths, local read-only folder scanning, retrieval and mock model calls. The real Google account connection and real Hermes adherence to the context remain production verification steps. Google Drive is not connected by creating this release.
