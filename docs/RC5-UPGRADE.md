# RC.5 — spatial business desktop, recurring tasks, map canvas

Upgrade from RC.4 through GitHub Pages only. Existing RC.3 API and schema are unchanged. Keep the existing .env and database. Do not rerun SQL or restart Docker. Export any unsaved browser changes before updating. Merge a release branch after reviewing staged changes and run the existing Build → Deploy workflow.

- General Tasks is a Personal module. Schedule options: no date, today, specific date, everyday, selected weekdays. Recurring tasks retain independent completion per calendar date and appear in Today without duplicate records.
- Mindmaps use a bounded graphical canvas, draggable nodes, parent connections, colors and zoom. Earlier tree maps retain their content and receive initial positions. Shared maps remain versioned documents in Business Spaces; sharing a private map creates a separate copy. Not live collaboration; no arbitrary graph edges, freehand drawing or infinite canvas. Existing document limits apply.
- Business spaces can open a dedicated desktop with the existing cube, company-specific pins and dock. Shared Projects, Tasks, Documents, Finance, Team and Mindmaps use the existing server permissions. The old private business desktop is still available; no automatic migration or merging of private records.
- No changes to Hermes, health integrations or mobile app.

Validation: generated HTML matches source; JS syntax checks passed. Earlier full Chromium regression passed on mocked API. Extended Chromium checks exercised recurring tasks across two dates, dragging a newly created map node and entering a business desktop/opening shared tasks/returning to Personal. Extended run reached snapshot save, then exceeded execution timeout during final session/reload checks; full extended suite not certified. Real PostgreSQL/browser production and concurrent multi-account tests remain required. Do not treat this release candidate as a security audit.
