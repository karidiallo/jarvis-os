# JARVIS OS — OSIRIS

**Alpha 1.12.0 · frontend-first**

A spatial personal and business operating system. This repository packages the latest standalone HTML without altering its runtime behavior.

## Run

Open root `index.html` in a browser. No installation, build, Node.js or server required. For a stable browser origin, optionally serve the root folder using `python3 -m http.server 8080` and visit `http://localhost:8080`. Use local serving only for development. Export existing records before changing browser origins or file paths; localStorage is origin-dependent, and file URL behavior varies.

## Edit

Edit `src/index.template.html`, `src/css/` or `src/js/`. The large application script remains intact to preserve closure scope, ordering and compatibility. Run `python3 scripts/build.py` to regenerate the portable root HTML. Run `python3 scripts/check.py` to check exact build reproduction and, if Node is installed, JavaScript syntax. No external Python dependencies.

## Repository

- `index.html` — ready-to-open release
- `src/` — editable markup template, ordered stylesheet and JavaScript blocks
- `scripts/` — dependency-free build and validation
- `docs/` — architecture, data, testing, roadmap and release notes
- `experimental/` — historical backend prototypes, not connected to the release
- `media/` — product showcase video

## Current limitations

Local profiles, team permissions, invitations and chat are frontend prototypes; they are not secure authentication or cross-device collaboration. Financial records are manually entered. Optional AI calls require an endpoint; book search and news feeds require network access and may be limited by browser CORS. Browser runtime regression testing is still needed.

Keep this repository private until sample content, third-party assets and rights have been reviewed. No license is assigned by this package.

## Connected JARVIS Core alpha

See [setup, architecture and limitations](docs/JARVIS-CORE.md). Run `node server/server.mjs` after creating an account using the documented CLI. This is a local integration, not production SaaS.

## VPS connected beta — 0.1.1

For the private Ubuntu deployment use [the VPS deployment guide](docs/DEPLOY-VPS.md). Docker Compose serves the app through Caddy HTTPS; Supabase PostgreSQL stores account data and private memory. AI can be disabled or configured with OpenAI and/or OpenRouter, with server-side task-tier routing. Run SQL migrations explicitly and keep .env outside Git. This is a private beta, not production-ready.
