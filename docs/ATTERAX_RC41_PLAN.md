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

## Remaining release gate

Review the complete visual comparison in both themes and on a physical phone. Require owner acceptance of live speech, account switching and CRM workflows before publication. No direct tests against production accounts or private services in this worktree.
