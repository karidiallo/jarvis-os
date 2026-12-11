# SARGULIS RC.14 — Intelligent Workspace

Frontend release candidate. Base: the RC.13 repository after OAuth pages and Knowledge Actions. The deployed RC.13 API, Hermes, Google Drive sync, write bridge and database schema are unchanged. No VPS deployment is needed for this release.

## Workspace

- Always-visible desktop navigation when chat opens; collapsible conversation list on mobile.
- Private account projects: create, rename, remove grouping without deleting chats, filter conversations, move via the conversation menu or drag-and-drop on desktop. New chats in a selected project belong to that project. Ctrl/Cmd+K focuses conversation search.
- Project metadata and conversation assignments use the existing authenticated snapshot storage; no new localStorage, database schema or cross-account access. Projects are organizational folders, NOT isolated model context, project-specific memory or shared workspaces. The existing 20-chat limit, 40-message history per chat and snapshot capacity still apply; up to 30 projects. Empty conversations may not persist until an ordinary save. Existing conversations start unassigned.
- Document Studio is a nonmodal split workspace on desktop at 1100px or wider while chat is open, expandable to modal; smaller displays use the RC.12 native modal. The existing private vault, document CRUD, read-only mirror, Drive proposal API and history remain in place.
- Markdown preview, source view, full original rendered view, contiguous changed-region diff, copy and download. Private uploaded Markdown can be edited with live preview. The diff is deliberately a prefix/suffix line comparison, not a full sequence diff; review original and proposed text for complex changes. The Markdown renderer uses text nodes and restricted HTTP(S) links, not raw HTML or scripts.
- Local Artifact opener in sidebar: Markdown/TXT, JSON, CSV (comma-delimited, first 200 rows and 40 columns, sortable headers), PNG/JPEG/WebP, PDF via a separate native browser reader. Files stay local; no server uploads or AI ingestion. PDF reader behavior depends on the browser and OS. 20 MB file limit; text preview limited to 500,000 characters. DOCX/XLSX, remote PDF retrieval, PDF generation, project instruction/memory and binary AI processing are not implemented. No new CSP exceptions or third-party viewer dependencies.

## Verification

Run in repository root with Node 22.13+ and Python 3.12+:

```
python scripts/check.py
node server/test-retrieval.mjs
python scripts/test-knowledge-write.py
python server/test-integration.py
```

Optional Chromium/Playwright DOM tests (set CHROMIUM_PATH if necessary):

```
python scripts/test-rc12.py
python scripts/test-rc13.py
python scripts/test-rc14.py
python scripts/test-rc14-desktop.py
```

RC.14 browser tests mock the backend, Hermes and Drive. They do not prove actual production approval or physical iPhone/PDF behavior. Test production with the existing disposable 10-Inbox/RC13-Test.md; do not modify important private documents. Verify project creation, reload persistence, move/rename, chat history and desktop/mobile layout. Complete RC.13 rejection, edit, rollback and Adi API isolation acceptance tests. Verify the previously exposed OAuth grants and secret have been rotated, and the operator has reviewed data-use compliance.

## Deployment

Use a new branch from current main. Apply only the supplied overlay ZIP. No git rm, no new repository, no copying private data. Check staged changes and build, commit/push, open pull request, and wait for the existing GitHub Pages workflow on main to succeed. RC.13 backend stays deployed with all three Compose overlays; no SSH, database migration or container restart is required. Rollback: revert the RC.14 frontend merge and republish. Project metadata in private snapshots may be ignored/dropped by earlier clients when they persist chat history; export a private snapshot before rollback if needed.
