# SARGULIS RC.14.1 — Obsidian Glass Workspace

Frontend hotfix based on RC.14. Apply to a clean main checkout containing RC.14, in a new branch. No database migration, backend rebuild, OAuth change, or Docker restart is required.

## Navigation

- Project folders expand and collapse in place, with a rotating chevron and a short disclosure animation. A project's conversations appear only beneath that project. Folder expansion never switches the active conversation.
- New chat in project explicitly creates a conversation in that folder; the sidebar's global New chat creates an unassigned conversation. The existing top-bar New chat retains the active conversation's project context.
- Recent chats shows at most three unassigned conversations by default. Show all / Show less exposes the rest. Search checks titles and message content across all stored chats, not just the visible recent subset, and expands matching projects. Conversation grouping, renaming, deletion and drag/drop use existing persistence.
- New `lastActiveAt` metadata orders recent and project conversations by message activity; legacy records without this field retain their prior relative ordering. Existing account storage keys and project IDs are unchanged. Expanded/collapsed state is session UI state, not server-side project memory. Existing 20-conversation and 30-project limits remain.
- Neutral graphite glass surfaces, inline SVG navigation icons, restrained motion, keyboard focus rings, compact contextual actions, a mobile drawer scrim and reduced-motion support. The assistant intentionally uses its own dark palette so the dashboard's colorway cannot overwrite it. Document Studio receives matching surface styling, without changes to its approval mechanism or format support.

## Verification

Run `python scripts/build.py`, `python scripts/check.py`, and `node server/test-retrieval.mjs`. Optional browser checks: `python scripts/test-rc12.py`, `python scripts/test-rc13.py`, `python scripts/test-rc14.py`, `python scripts/test-rc14-desktop.py` (Playwright and Chromium required). All of these passed during package creation. The browser tests use mocked API responses, not production credentials or real cloud writes. The extended desktop test covers project nesting, collapse/expand, five unassigned chats with three visible by default, show all/less, search of hidden older conversations, and document review/approval. The mobile test covers nested navigation and document review; a physical iPhone production test is still required. Existing projects are grouping only, not isolated AI contexts.

Deploy via the existing GitHub Pages workflow after reviewing the diff. Confirm green Actions, hard-refresh the browser, and verify project folders, recents and the disposable Drive test document. Rollback by reverting the frontend merge if needed; no backend restart is needed.
