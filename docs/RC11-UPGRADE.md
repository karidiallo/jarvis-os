# RC.11 — Mobile chat isolation hotfix
Based on RC.10. Frontend-only changes; no database, Hermes or API changes. On compact/touch viewports opening personal chat hides the spatial stage, header and dock without deleting their state. The chat has an opaque themed background, viewport-aware height, independent message scrolling and does not auto-focus the mobile composer. Back restores the underlying module. Desktop behavior remains unchanged. Existing reminders are hidden only while chat is open.

Validation: `python scripts/build.py`, `python scripts/check.py`, `python scripts/test-rc11.py` (Chromium, mocked API). Tested Today -> Chat, 320/390/430px widths, reduced viewport height 420px, return to Today and desktop behavior. Actual iOS Safari keyboard and visual viewport must be tested on device; a resized Chromium viewport is not a real keyboard simulation.

Deployment: commit frontend sources and generated index.html, merge after review, wait for Pages deployment. Backend rebuild is not required for this frontend-only hotfix (backend remains RC.10). Roll back by reverting the merge commit and redeploying Pages. No private data included.
