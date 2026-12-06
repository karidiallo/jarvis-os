# Changelog

## 1.12.0 — OSIRIS alpha

Latest frontend snapshot: personal profile editor and display-name heading, building on the existing spatial desktops, company workspaces and local collaboration interfaces. Repository packaging introduces reproducible inline-source build, documentation and archived backend prototypes. No functional runtime changes were made.

## Connected Core alpha 0.1 (OSIRIS 1.12.0 base)

- Added authenticated local SQLite backend, isolated private state and explicit memory, context-aware OpenAI adapter, shared notes and membership.
- Preserved standalone build; added integration isolation test.

## Core 0.1.1 — VPS beta
- Docker Compose, Caddy, HTTPS origin checks, private PostgreSQL schema and restricted runtime role setup.
- Optional OpenAI/OpenRouter task-tier model selection, request quota and usage records.
- Removed environment-based account bootstrap; create accounts using server CLI.
- Local isolation tests pass. Live deployment and provider integration remain unverified.
