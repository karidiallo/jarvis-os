# ATTERAX RC41 integration plan

The release branch feature/atterax-rc41-native-integration and main both started at c7c8e3d72951be784a1e4f508bfd0425d516fd8b (RC32, PR #40). Their initial diff was empty. The supplied Sonoma ZIP SHA-256 is e1cffcc6df0159b897e7fb69d8302bae691fad72259efaff656d061241fdb66e. preview/index.html matched the manifest at 791c6f68f7c336b610d74fcab67f08ee535f214fdf7e691a3ffa1f5f328f3036. The preview and screenshot stay outside the source tree. No preview storage, API simulation, or demo data may enter the app.

## Milestones

1. Preserve the baseline. Inventory production service boundaries, record dependency risks and capture the original desktop with synthetic data.
2. Connect Sonoma header, geometry, Quick Add, Next Actions and minimized window previews to the existing desktop. Verify keyboard interaction, scopes and native edits.
3. Integrate community discovery with authenticated membership and opt-in disclosure. Test authorization, role changes and stale requests.
4. Benchmark offline startup and voice routing. Run focused browser checks and full Engineering CI on the feature branch. Record exact gaps and changed files.
5. Require human Sonoma review and explicit release authorization before any merge or deployment. Review API compatibility first. Keep the prior Pages tree and API image as rollback points. Never downgrade CRM writes to RC29 or remove volumes.

## Feature parity matrix

“Retain” identifies an implementation already present in the baseline. A retained surface still needs regression coverage. “Adapt” and “Gap” are work items until closed in the verification log.

| Surface | Native owner | Disposition and gate |
|---|---|---|
| Login, logout, account changes | 11-entry, server/session routes | Retain origin, account and revision guards |
| Startup and identity | 08-boot-animation, 16-gateway | Adapt brand and live geometry |
| Desktop Tesseract, fibers, motion and reduced motion | 07-app, 15-cube-geometry | Adapt stable nested rotation, retain voice reuse |
| Appearance, dark and light, theme memory | appearance and palette handlers | Adapt default and verify persisted overrides |
| Search, quick capture, keyboard navigation | search, recordEditor, navigate | Adapt, native task editor only |
| Personal overview, next actions and priorities | currentScope105, state.tasks, summary111 | Adapt, edit, complete, restore and reload |
| Today, dependencies, blocks and calendar | dailyOS4, blocks16, eventForm | Retain scheduling and conflict guards |
| Focus, tracker and history | completeTimer, activeTrack111 | Retain owner context, never reset timers |
| Private company and shared company switch | business103, JarvisBusinessDesktop5 | Retain independent scopes |
| Dock, categories, window geometry, minimize and restore | windows, minimized111, categorySheet | Adapt, no previews of open windows |
| Profile, avatar, data controls | editPersonal120, login105, settings | Adapt; account and data operations remain separate |
| World intelligence, headlines | worldToggle, intelFeed | Retain separate world view. Exclude market background |
| Finance, accounts, capital, goals, statistics | Money, General, native ledger | Retain private and shared records separately |
| Reading, learning, health, fitness, routines | existing life editors and Today | Retain, visual review per module |
| Notes, documents, ideas and maps | note editors, 14-mindmap-library | Retain board persistence and scope |
| Community, contacts and conversations | chat114, shared membership and notes | Gap for discoverability, no global roster |
| Brand link and roles | spaces, members, workspace roles | Bind community to authorized space, no role escalation |
| CRM companies, contacts and archive | RC30 directory and sharedPOST | Retain version checks and linked opportunities |
| Pipeline, drag/drop, stage changes and estimates | RC30 revenue and stage board | Retain manual and source-based records |
| Shared projects, tasks, finance and receipts | workspaces, 13-shared-spaces | Retain role checks, currencies and linked receipts |
| Marketing, research, workforce and approvals | revenue, jobs, workforce, executive | Retain signed review and cancellation where present |
| AI text and streaming | 12-assistant, stream-chat | Retain configured owner restriction and cancellation |
| Neural Core, memory and retrieval | context, continuity, retrieval, memory | Retain account boundaries and context budgets |
| Knowledge Vault, Drive review | 17-context-vault, knowledge-actions | Retain versioned approvals and read-only defaults |
| Realtime speech, interruption, Academy | 18-voice, realtime, voice | Retain authenticated transport and bounded buffering |
| Initiative and reminders | initiative and daily preferences | Retain quiet hours and deduplication |
| Mobile, touch and responsive windows | mobile styles, native window controller | Verify viewport bounds and keyboard focus |
| Build, CI and release | inline manifest, build.py, pr.yml, pages.yml | Preserve source order. No Pages dispatch or production writes |

## Branch verification log

[PR #41](https://github.com/karidiallo/jarvis-os/pull/41) is integration work only. The original checkout and other worktrees are separate. No migration, Pages dispatch, service restart or release was performed.

- Desktop milestone 1dcf387 adapts the native canvas and header, Quick Add, Next Actions, window previews and category dock. Personal summary remains in Quick Add. Existing account themes and shapes override fresh defaults. The old ticker is hidden. Existing chat and World controls remain available.
- Directory milestone 27d7825 passed both jobs in [Engineering run 49441249682](https://github.com/karidiallo/jarvis-os/actions/runs/49441249682). This result predates subsequent commits. Check the PR head for current results. The Linux workflow covers syntax, engineering, retrieval, continuity, integration, knowledge writes, database adapters, browser compatibility, voice and interruption. Windows local checks use Node 22.14, Python 3.12 and offline Chrome. Unix socket tests run on Linux only.
- Browser checks in scripts/test-rc41.py use synthetic account and snapshot endpoints. They exercise native add, edit, literal markup handling, completion, snapshot submission, minimize/restore, theme change, discovery consent, avatar replacement/removal and mobile collapse. One local desktop readiness sample was 2153 ms from document time origin. The test includes login fixture and browser overhead.
- Context milestone 45789b4 overlaps eligible history and workspace list reads with the existing snapshot, knowledge and memory reads. Local node server/test-context41.mjs with 40 ms per synthetic adapter produced 161/124/125/121/121 ms before and 80/42/43/41/41 ms after. Median fell from 124 to 42 ms. The local 500-memory continuity test measured 13.25 ms median over 20 runs.
- The pre-optimization branch voice fixture reported 5 and 4 ms first PCM, 320 ms playback buffer and 329 and 320 ms PCM to render. Those numbers use synthetic audio. They cannot establish production TTFT, synthesis or audible latency. The updated PCM loop hoists gain conversion, skips repeated state changes and limits timing work to first chunks. The existing jitter buffer, acknowledgements, sequence validation, interruption and authenticated SSE/WebSocket paths remain intact.

## Security and dependencies

- Account-bound POSTs retain the existing session, origin and account checks. Directory opt-in defaults off. The database query runs after membership resolution, allows only owners and admins, accepts literal username prefixes of 3 to 40 characters, returns up to five handles and excludes members. A per-user 500 ms process-local throttle applies. The existing exact-username invitation route still distinguishes unknown usernames. Review invitation disclosure before broadening access.
- Owner-only brand links reference IDs in the owner's revisioned private snapshot. Members never receive the link in workspace details. Private navigation rechecks the current link and revision. It grants no permissions and performs no data import. The avatar menu rasterizes local input to a 128 px JPEG in the account snapshot. No public image host or directory profile was added.
- npm audit --omit=dev on a disposable lock resolution reported zero findings. pg 8.16.3 trails 8.23.1. ws and livekit-client matched registry latest. machina 7.0.1 declares Node >=22.22 while CI uses 22.14. Recheck before dependency refresh. No production npm lock was added.
- OSV batch query on 104 unique Python pins across voice/requirements.txt and both realtime locks flagged filelock 4.2.4, Pillow 12.3.0 and setuptools 78.1.0. Commit 208320a aligns filelock with the existing voice pin 4.5.1. A SHA-256 verified temporary wheel passed contention and release on Python 3.12. Rebuild and smoke-test both Linux environments before release. Pillow 13 and setuptools >=84.1 require separate compatibility checks with ASR, Torch and Pocket TTS. They remain open findings. No model or container image was downloaded.

## Changed files relative to c7c8e3d

- Source and generated shell — src/index.template.html, src/inline-manifest.json, src/css/35-sonoma.css, src/js/07-app.js, src/js/08-boot-animation.js, src/js/13-shared-spaces.js, src/js/16-gateway.js, src/js/18-voice.js, index.html.
- Services and dependency — server/context.mjs, server/server.mjs, server/workspaces.mjs, realtime/tts.lock.
- Verification and handoff — .github/workflows/pr.yml, scripts/test-rc41.py, server/test-context41.mjs, server/test-integration.py, server/test-memory.mjs, docs/ATTERAX_RC41_PLAN.md.

## Remaining release gate

The native shell still differs from the reference in dock order, header controls, workspace actions and module interiors. The green window control retains native pinning. Desktop visual checks used synthetic data at 1366 by 768 and 1280 by 800. The signed-out fixture showed the login form without mounting private tasks. Check narrow desktop bounds, authenticated brand navigation, saved themes, accessibility and reduced motion. Complete remaining Sonoma workspace styling and review community messaging separately. The branch does not implement the ZIP's simulated conversations. The synthetic desktop test also reloads the completed task, verifies viewport bounds, exercises member suggestions, saves a private brand link and opens the linked workspace after the busy guard clears. Verify Linux worker compatibility, address outstanding dependencies and repeat measured speech tests in a separately authorized environment.


Review the complete visual comparison in both themes and on a physical phone. Require owner acceptance of live speech, account switching and CRM workflows before publication. No direct tests against production accounts or private services in this worktree.
