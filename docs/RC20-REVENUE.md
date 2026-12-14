# RC20 · Revenue workspace

The baseline is f9cc959 (PR #24). RC20 uses the shared workspace membership lock and versioned document rows from migration 003. It does not import private CRM data. Only administrators and the owner can change the company profile or decide on saved copy. Editors can capture, edit, check and export leads. Viewers can inspect and export. No operation sends mail or grants contact eligibility.

## Operator walkthrough

1. Open a shared company in Business HQ, open Company briefing and choose Revenue. Save the offer and indicative price before importing. If both are blank the sprint suggests Website Quick Fix at USD 50. The workspace name supplies the sign-off.
2. Expand Cash Sprint and inspect both dated observations. Import once. Repeating the import skips existing domains. Add other sources manually with a clean HTTPS URL, a complete observation and a proposed fix starting with a verb. These are labeled unverified.
3. For either catalog source run Recheck. Read the newest check separately from the original note. A positive match means a phrase appeared in HTML. Check the visible page and commercial relevance yourself. A stale notice on a secondary page may have little impact. The GET never follows redirects, runs scripts or submits forms.
4. Save the owner, follow-up, next action, history and copy. Review the saved version. Edits and new checks reset review. Decisions expire after seven days. Copy review never authorizes sending. Receipts retain the last 30 events per lead and the five most recent HTTP checks.
5. Export the workspace CSV for a controlled handoff. Treat source data as untrusted. No independent integration, scheduler, CRM sync, model call or prospect outreach runs in the background.

## Deploy and recover

Append /opt/jarvis-rc20/compose.rc20.yaml after compose.rc192.yaml in the existing jarvis project. The only override is the jarvis image. Deploy only jarvis with --no-deps --no-build. Keep jarvis-candidate:rc19 and jarvis-realtime:rc19.1 as rollback images. Revert Pages first. After accepting protected records, preserve the RC20 workspace guards when rolling back other API changes. Older APIs would treat extension records as ordinary documents. For a full emergency downgrade suspend workspace writes until the guards are restored. No destructive data cleanup is required.

## RC21 · Company briefing

RC20 shipped in PR #25 (cccb65e), with API image jarvis-candidate:rc20 at 96439daad550. The RC21 follow-up is frontend only. Expand Company briefing in Revenue. The question box selects a fixed report from current workspace data. Finance shows manual entries for seven calendar days in separate currencies. Pipeline stages do not contribute to income. The report download contains shared information.

From an opportunity choose Prepare or open shared task, review the assignee and due date, then save in the normal Tasks editor. The opportunity marker reopens an existing task in loaded records. Refresh before working with another editor. From RC26.1, the workspace lock protects one linked handoff per opportunity. Earlier tasks use their text marker until re-saved.

The existing Hermes restriction remains. The deployed agent exposes Runs and Responses interfaces, but shared execution needs independently verified session, memory and credential isolation. No email sender or automated discovery is enabled. RC22 exposes an isolated task tool and restricted catalog metadata. RC24 adds a bounded evidence workflow for reviewed URLs.
