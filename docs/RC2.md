# RC.2 — UI update

Frontend only; no database or backend changes. Publish via existing GitHub Pages workflow. The Node backend's bundled HTML remains RC.1 until a future backend deployment; the supported UI is admin.sitewarrior.eu.

- Browser title JARVIS OS; removed static core label and drag/pinch hint.
- Attention center shows actual overdue/due-today tasks, overdue CRM follow-ups, calendar conflicts and user-configured daily checkboxes. Daily checks use local calendar day. No fabricated unread notifications; a real notification delivery/read model is not implemented.
- Empty Business mode opens business manager. Creating a company enters its workspace. Rejected transitions no longer overwrite personal summary. Businesses remain private to authenticated account; local team/invitation UI is a prototype, not authorization. Real sharing needs backend membership and per-workspace storage/access control.
- Modal overlays hide dock; desktop floating widgets are constrained above dock.
- Offline Chromium mock API test: title, daily checklist, first business creation, mode switching, profile overlay, assistant chat, voice window, reload and logout. No live production browser test or exhaustive layout audit.
