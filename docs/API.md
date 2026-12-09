# API RC.1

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
| GET/POST | `/api/spaces` | list/create accessible shared spaces |
| GET | `/api/spaces/:id` | membership checked |
| POST | `/api/spaces/member` | owner only; `{id,username}` |
| POST | `/api/spaces/note` | membership checked; `{id,content}` |
| POST | `/api/agent`, `/api/finance` | 501 intentionally disabled; legacy actions and automatic finance analysis not integrated |

Snapshot key: `jarvis-sargulis-production-v1`. Entries map permits keys beginning jarvis, human-sargulis, sargulis. Current revision starts at 0. No automatic import of earlier `jarvis-v04` data. Conversation history saved in snapshot, not separately in messages table. The chat transport only sends message history, not all private data. Owner-only access to Hermes, configurable daily limit and per-account single in-flight request. No server tool for modifying SARGULIS state via Hermes is connected yet. Chat output is plain text; no streaming. UI sends recent history capped at 40 messages and 79k characters; server enforces limits. Existing memories API is separate from Hermes' own memory; no automatic ingestion.
