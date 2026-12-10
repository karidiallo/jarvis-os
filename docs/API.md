# API RC.3

Wszystkie API oprócz health, ready i login wymagają cookie sesji. POST (poza login) dodatkowo `X-Jarvis-Account` równy `user.id` zwróconemu przez `/api/session`, `Content-Type: application/json`, dokładny Origin. Błędy: `{ "error": "..." }`.

| Method | Path | Purpose |
|---|---|---|
| GET | `/health` | Liveness |
| GET | `/ready` | Check DB connectivity |
| POST | `/api/login` | `{username,password}` -> cookie |
| GET | `/api/session` | `{user:{id,username,name},assistantEnabled,snapshot:{revision,entries}}` |
| POST | `/api/snapshot` | `{revision,entries}`; `{revision}`; 409 on stale state |
| POST | `/api/chat` | `{messages:[{role,content}],conversationId}` -> `{content}`; conversationId is client-side metadata, not an authorization key |
| POST | `/api/logout` | `{}` -> invalidates session |
| GET/POST | `/api/memories` | list/add private memory records |
| POST | `/api/memories/delete` | `{id}`; scoped to user |
| GET/POST | `/api/spaces` | list/create accessible spaces; POST `{name}`; private on creation |
| GET | `/api/spaces/:id` | `{space,members,records,notes}`; membership and account checked |
| POST | `/api/spaces/member` | Owner/Admin, subject to role hierarchy; `{id,username,role,mode}` (`mode`: add/change) |
| POST | `/api/spaces/member/remove` | Owner/Admin, subject to role hierarchy; `{id,username}` |
| POST | `/api/spaces/rename` | Owner/Admin; `{id,name}` |
| POST | `/api/spaces/record` | Owner/Admin/Editor; `{id,kind,data,recordId?,version?}`; version required for updates |
| POST | `/api/spaces/record/delete` | Owner/Admin/Editor; `{id,recordId,version}` |
| POST | `/api/spaces/note` | Owner/Admin/Editor; `{id,content}` (legacy note) |
| POST | `/api/agent`, `/api/finance` | 501 intentionally disabled; legacy actions and automatic finance analysis not integrated |

Snapshot key: `jarvis-sargulis-production-v1`. Entries map permits keys beginning jarvis, human-sargulis, sargulis. Current revision starts at 0. No automatic import of earlier `jarvis-v04` data. Conversation history saved in snapshot, not separately in messages table. The chat transport only sends message history, not all private data. Owner-only access to Hermes, configurable daily limit and per-account single in-flight request. No server tool for modifying SARGULIS state via Hermes is connected yet. Chat output is plain text; no streaming. UI sends recent history capped at 40 messages and 79k characters; server enforces limits. Existing memories API is separate from Hermes' own memory; no automatic ingestion.

All GET `/api/spaces` routes also require `X-Jarvis-Account` to pin reads to the active UI account. See `server/workspaces.mjs` for validation and `docs/SHARED-SPACES.md` for roles, data schemas, quotas and isolation. All project relationships must resolve within the same space. For shared mutations, `id` is the integer space ID, `recordId` is the UUID of an existing record, and `version` is its last observed version. Records support project/task/document/finance. `data` contains title, details, projectId and kind-specific fields. Finance uses integer amountMinor; task uses status, due, assignee; project uses status; document uses url.

### RC.7: POST /api/chat/stream

Same authenticated account, origin, role validation, request body (`messages`, optional `conversationId` for UI bookkeeping), owner gate and daily quota as `/api/chat`. Successful HTTP response is `text/event-stream` with JSON `data:` events: `{type:"status",message}`, `{type:"delta",text}`, `{type:"done"}` or `{type:"error",message}`. Comments are heartbeat frames. Errors before headers retain ordinary JSON HTTP status responses. `done` is required for a completed assistant reply; EOF without it is interrupted. Closing the response aborts the upstream HTTP request and releases the server-side per-user lock, but does not establish that underlying Hermes tools or model inference stopped. The client must preserve partial output separately. Maximum 40 messages, 16,000 characters per message and 80,000 input characters total; response text capped at 16,000 characters. Legacy `/api/chat` remains available for RC.6.
