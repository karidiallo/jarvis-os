# JARVIS OS — private VPS beta deployment

Target: admin.sitewarrior.eu, Ubuntu, 6 vCPU, 12 GB RAM, 20 GB disk. This is a private test release, not a production security certification. Test with synthetic data until PostgreSQL, HTTPS, isolation and live AI are verified. No existing data or accounts are imported automatically. Application-managed authentication, not Supabase Auth; private schema and backend authorization, not per-user database RLS. Back up the database independently before any migration.

## 1. GitHub
Create a private repository (e.g. jarvis-os). Extract this archive and upload its contents, not the enclosing directory. Include dotfiles and do not upload `.env`, passwords, keys, or actual personal records. The GitHub web UI is sufficient for upload; no Codespace required. For CLI use `git init -b main`, `git add .`, `git commit -m "JARVIS VPS beta"`, `git remote add origin git@github.com:OWNER/jarvis-os.git`, `git push -u origin main`. GitHub authentication must already be configured.

## 2. VPS and DNS
SSH into the existing server using the provider's SSH details. Run `cat /etc/os-release`, `df -h /`, `free -h`, `sudo ss -lntp`, `docker --version`, `docker compose version`. Confirm the server is empty and ports 80/443 are free. Install Docker Engine and Compose from the official Ubuntu instructions: https://docs.docker.com/engine/install/ubuntu/ . Do not remove packages from an occupied server. Use a non-root administrator with sudo, SSH keys, firewall and provider firewall. Allow inbound SSH from trusted addresses if possible, and 80/443 from the internet; do not expose 3000 or PostgreSQL. Verify the SSH port before changing firewall rules, and retain an existing SSH session. Docker published ports must also be considered when configuring firewall policy.

In your DNS dashboard add an A record `admin` to the VPS public IPv4. Check for conflicting A/AAAA/CNAME records first; do not change unrelated website records. Caddy requires DNS resolution and reachable ports 80/443 for normal automatic TLS. If an existing proxy or CDN handles TLS, adapt the configuration before running it.

On the VPS use a read-only GitHub deploy key: `ssh-keygen -t ed25519 -f ~/.ssh/jarvis_deploy -C jarvis-vps` (use a passphrase or secure unattended key according to your deployment needs). Copy only the `.pub` content into GitHub repo Settings > Deploy keys, leaving write access off. Verify GitHub's SSH host key fingerprint using official GitHub documentation. Clone with `GIT_SSH_COMMAND='ssh -i ~/.ssh/jarvis_deploy -o IdentitiesOnly=yes' git clone git@github.com:OWNER/jarvis-os.git ~/jarvis-os`. Never share private SSH keys.

## 3. Supabase
Create a separate project for JARVIS beta, preferably in an EU region. Check the plan under organization billing. Save the project database password securely. Run `supabase/001_jarvis.sql` in SQL Editor. Do not expose `jarvis_private` through Data API. For least privilege run `supabase/002_runtime_role.sql` in SQL Editor after replacing the placeholder with a unique random password (e.g. 32-byte hex). Keep this password only in your password manager and VPS .env. Do not rerun role creation if it already exists. The runtime role needs access only to JARVIS schema; do not use the project administrator credential in the deployed app. No Supabase API or service-role key is needed.

In Connect, select Session pooler (port 5432). Use the runtime role username `jarvis_app.PROJECT_REF` instead of `postgres.PROJECT_REF` for the shared pooler and the runtime role password, with the exact host from your dashboard. For a direct connection use `jarvis_app` as username if the VPS supports it. URL-encode password characters. Download the database CA certificate if needed; supply it using `DATABASE_CA_CERT` as a single-quoted dotenv value containing literal `\n` separators. TLS verification remains enabled. See https://supabase.com/docs/guides/database/connecting-to-postgres . Verify the actual runtime role connection on your project before relying on it; the custom role/pooler configuration has not been live-tested in this package.

## 4. Secrets and AI
On VPS: `cd ~/jarvis-os; umask 077; cp .env.example .env; chmod 600 .env; nano .env`. Set DATABASE_URL and JARVIS_DOMAIN. Initially leave JARVIS_AI_PROVIDER=disabled. Use single quotes for connection strings if necessary to avoid Compose interpolation; never commit .env or print it in shared logs.

For direct OpenAI, check https://platform.openai.com/settings/organization/billing/overview and create a restricted project API key at https://platform.openai.com/api-keys . ChatGPT subscriptions do not pay for API requests. Set JARVIS_AI_PROVIDER=openai, OPENAI_API_KEY and OPENAI_MODEL to an available model that supports strict structured outputs on Responses API.

For multi-provider routing, use https://openrouter.ai/keys and https://openrouter.ai/models . Configure JARVIS_AI_PROVIDER=openrouter, OPENROUTER_API_KEY and OPENROUTER_MODEL with a supported exact model ID. Choose explicit FAST and REASONING model IDs with JSON schema support and compatible privacy policy. With OPENROUTER_REQUIRE_ZDR=true, requests can fail if no eligible endpoint is available; do not silently weaken the privacy setting. The optional tier-specific provider variables in .env.example let fast/default/reasoning calls use different adapters. Routing is a deterministic heuristic, not learned optimization. No direct Anthropic or Mistral adapter yet; use supported models through OpenRouter. No silent fallback or auto purchasing. Daily limit is a count of API requests per user, not a currency cap. Set a separate provider budget/credit limit where supported and monitor consumption. AI requests send authorized context to the configured external provider; get users' consent and review provider retention terms before using real sensitive information.

## 5. Start
From repository root: `sudo docker compose config --quiet`, `sudo docker compose build`, `sudo docker compose up -d`, `sudo docker compose ps`, `sudo docker compose logs --tail=80 jarvis caddy`. Do not paste logs containing secrets. If healthy, open https://admin.sitewarrior.eu . The `/health` endpoint indicates server liveness; startup checks database connection, not ongoing DB readiness.

Create each account using a separate password (minimum 12 characters). On Bash:

```bash
read -rsp 'Account password: ' PW; echo
printf '%s\n' "$PW" | sudo docker compose exec -T jarvis node server/create-user.mjs adrian Adrian
unset PW
```

Repeat for Kari with her approval and her own password. `sudo` may need authentication before the pipe; run `sudo -v` first. Use a unique password for each account and share it only through a secure channel. No public registration, reset flow or MFA in this beta.

## 6. Acceptance tests
Use two private browser sessions and synthetic records. Check login/logout; private tasks and memory are not visible across accounts; shared notes are accessible only to members; non-members cannot read workspace endpoints; restart/reload preserves data; requests without allowed Origin are rejected; real model gives valid structured output; daily limits behave correctly; missing provider credentials give a controlled error. Test concurrent browser edits; current state sync can be last-write-wins. Do not use the app for irreplaceable records until backups and restore have been tested. Local integration tests do not establish production security. Consider restricting access at the network layer during testing.

## 7. Updates and rollback
After reviewing commits, on VPS: `cd ~/jarvis-os; GIT_SSH_COMMAND='ssh -i ~/.ssh/jarvis_deploy -o IdentitiesOnly=yes' git pull --ff-only; sudo docker compose build; sudo docker compose up -d; sudo docker compose ps`. Back up DB first and apply migrations explicitly. Keep the previous Git commit ID for rollback; reverting code does not revert database migrations. Do not run `docker compose down -v` or indiscriminate prune commands. Check disk with `df -h /` and `sudo docker system df`. Docker logs are size-limited in compose.yaml. Automated deployment is not enabled; manual updates are safer for the first beta.

## Known limitations
SQLite isolation tests and frontend source reproduction passed; Docker build, real PostgreSQL, CA, HTTPS, browser UX and real AI calls were not executed here. No advanced auto-memory, full shared task editing, external calendar, agent autonomy, MFA, password reset, per-user RLS or formal security review. Legacy offline sample data and UI labels are retained; this beta is not a fully generic production UI. Existing browser-only data and Alfred's personal data are not migrated. Docker image tags and npm transitive dependencies are not locked; generate and commit a lockfile and pin images before production. Provider access and billing are not verified. Do not deploy as an open public service.
