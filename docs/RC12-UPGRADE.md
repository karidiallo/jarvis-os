# RC.12 — Native mobile chat isolation

Frontend-only hotfix based on RC.11. Backend remains RC.10. No database or Hermes changes. The compact chat now uses a native modal dialog in the browser top layer, with an opaque backdrop and explicit background suspension/restoration. The original conversation DOM, transport, cube renderer, voice controls and review forms are retained. The task editor and voice panel are temporarily moved into the modal; the native Knowledge Vault dialog can open above it. The mobile chat does not autofocus the textarea. The visual viewport controls the modal dimensions and position; the message log scrolls independently. Desktop continues to use the original chat section without the mobile modal. A small RC.12 marker in the mobile chat header helps confirm the deployed build.

## Test scope

- `python scripts/build.py`, `python scripts/check.py`
- `python scripts/test-rc11.py`: previous viewport and desktop regression checks
- `python scripts/test-rc12.py`: cold-start touch viewport, modal top layer, suspended desktop, keyboard-sized synthetic visual viewport with offset, task review, Knowledge Vault, return to Today and Home. Chromium and mocked API. Optional `BROWSER_ENGINE=webkit python scripts/test-rc12.py` requires installed Playwright WebKit. Neither resized Chromium nor desktop WebKit is proof of real iPhone compatibility.

## Deploy

Commit and push the source and rebuilt index.html to a release branch, review the diff, merge and verify the Pages deployment. No VPS rebuild. Open `https://admin.sitewarrior.eu/?v=rc12` on iPhone and confirm the RC.12 marker in the chat header. Test Home → Chat, Today → Chat, typing and sending, scrolling, voice, task review, Vault, back navigation and rotation. If the device test fails, preserve data and revert the frontend release if needed. Do not clear storage or reimport knowledge.
