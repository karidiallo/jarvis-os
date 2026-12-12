# JARVIS OS / SARGULIS — 1.13.18-rc.18

## RC18 — Neural Voice

[Raport, pomiary i plan wycofania](docs/RC18-VOICE.md). Voice uruchamia mikrofon od razu. Ustawienie Review before sending pozostaje zachowane.

## RC17 — Voice, initiative and Language Academy

[Instrukcja, licencje i ograniczenia RC17](docs/RC17-VOICE.md). Wersja robocza wymaga aktualizacji API. Głos jest opcjonalny.

## RC16 — Personal Command Center

[Zakres, testy i ograniczenia wersji roboczej](docs/RC16-PERSONAL-COMMAND-CENTER.md). Centrum dowodzenia jest dostępne w module Today.

## RC15 — Intelligence & Memory

[Zmiany, zgodność, testy i rollback](docs/RC15-INTELLIGENCE-MEMORY.md). Wydanie rozszerza pamięć konta, kontekst projektów i ciągłość rozmów. Wymaga aktualizacji API przed publikacją interfejsu. Nie wymaga nowej migracji względem RC14.1. Kandydat lokalny, bez wdrożenia produkcyjnego.

## Wcześniejsze wydania

Zintegrowane repozytorium (release candidate), bazujące na RC.2 (UI) i RC.1 (backend), rozszerzone o współdzielone Business Spaces. **Historia aktualizacji RC.6: [docs/RC6-UPGRADE.md](docs/RC6-UPGRADE.md). Aktualizując z RC.7 do RC.8, użyj instrukcji RC.8 poniżej. Nie uruchamiaj ponownie migracji.** Przy nowej instalacji obowiązują instrukcje Shared Spaces. Nie jest to jeszcze potwierdzone wdrożenie produkcyjne. Nie zmieniono serwera, repozytorium GitHub ani istniejących danych Supabase podczas tworzenia pakietu.

## RC.8 — Context & System Intelligence / Knowledge Vault

Update instructions: [RC8-UPGRADE](docs/RC8-UPGRADE.md). Private Markdown folder uploads, optional read-only folder mirror (Google Drive via a separate authorized host-side sync), account-scoped bounded context, live tasks/goals/calendar/project reads, explicit review of proposed records, and editable app memory. See [Knowledge Vault](docs/KNOWLEDGE-VAULT.md). No migrations, no new public endpoints outside the existing authenticated API, no new model subscription. The private starter knowledge archive is separate; never commit personal documents. Backend first, frontend second. Production acceptance is still required.

## RC.7 — AI Experience & Performance (streaming foundation)

**Aktualizacja frontendu i backendu. Najpierw wdrażamy backend, później GitHub Pages.** Zobacz [docs/RC7-UPGRADE.md](docs/RC7-UPGRADE.md). Bez nowych migracji, bez zmian kont, bez ponownej instalacji Hermesa i bez przenoszenia prywatnego pakietu wiedzy do repozytorium. Nowy `/api/chat/stream` zachowuje kontrolę właściciela, autoryzację, origin checks, limit dzienny oraz starszy `/api/chat` dla RC.6.

Nowy chat: SSE, Stop (anulowanie połączenia HTTP), jedna kolejka, edycja i retry, rozmowy i bezpieczne podstawowe Markdown. Nie jest to jeszcze potwierdzony pełny mechanizm anulowania zadań modelu na produkcyjnym Hermesie. Prawdziwy Fast Chat/Agent Mode, załączniki, System Tools i osobny Brain Adiego pozostają w backlogu.

## Architektura

- **Frontend:** `https://admin.sitewarrior.eu` — statyczny HTML, publikowany przez GitHub Pages. Zachowany design SARGULIS, pełnoekranowy JARVIS Chat i pływająca kostka Voice Mode.
- **API:** `https://api.sitewarrior.eu` — Node.js 22 za Caddy na obecnym VPS, Docker Compose.
- **Dane:** istniejąca baza PostgreSQL Supabase, prywatny schemat `jarvis_private`, istniejący runtime `jarvis_app`. Uwierzytelnianie aplikacyjne (nie Supabase Auth), hasła scrypt, losowy token sesji w cookie HttpOnly/Secure/SameSite=Strict, hash tokenu w bazie. Sesja 7 dni.
- **Brain:** istniejący `hermes-kari` w prywatnej sieci Docker `jarvis-brain-net`, przez OpenAI-compatible chat completions. Dostęp wyłącznie dla jawnie wskazanego właściciela, domyślnie wyłączony do sprawdzenia uprawnień narzędzi.

## Co jest zaimplementowane

- Rzeczywiste logowanie, weryfikacja sesji przed inicjalizacją interfejsu, wylogowanie; brak ścieżki obejścia przez przycisk preview lub lokalną rejestrację.
- Osobiste dane UI i historia czatu zapisywane jako wersjonowany snapshot przypisany do zalogowanego użytkownika. Nie używamy localStorage do danych prywatnych. Zapisy z opóźnieniem 450 ms, blokada nadpisania nowszego snapshotu, ostrzeżenie o niezapisanych zmianach i eksport awaryjny.
- Prywatny transport `/api/chat`, limity wywołań, kontrola użytkownika, brak klucza Hermes we frontendzie.
- Voice Mode w RC17 używa lokalnego Whisper i Pipera. Buforowany dźwięk wejściowy przechodzi przez LiveKit lub HTTPS. Opcjonalne rozpoznawanie przeglądarkowe może korzystać z usług zewnętrznych.
- Business Spaces: serwerowe role Owner/Admin/Editor/Viewer, niezależne członkostwa, projekty, zadania, dokumenty tekstowe/linki i rejestr finansowy. Nowe space prywatne do nadania dostępu. Starszy desktop biznesowy pozostaje prywatny; nie importujemy jego danych automatycznie. Team Chat pozostaje prywatnym prototypem.

## Uruchomienie lokalne (bez Supabase, bez prawdziwych danych)

Wymagania: Node.js >=22.13 i Python 3. Uruchom w katalogu repozytorium:

```powershell
py scripts/check.py
py server/test-integration.py
```

Lokalna baza SQLite do testów jest tworzona automatycznie. Możesz utworzyć konto testowe i uruchomić aplikację:

```powershell
'local-test-password-123' | node server/create-user.mjs preview Preview
node server/server.mjs
```

Otwórz `http://localhost:3000`, zaloguj się `preview` / `local-test-password-123`. To wyłącznie przykładowe hasło lokalnej bazy testowej; nie używaj go na VPS. Nie ustawiaj produkcyjnych zmiennych `.env` w tej sesji testowej. AI będzie wyłączone, jeśli nie skonfigurujesz osobnego testowego agenta. Samo otwarcie `index.html` jako `file://` celowo nie umożliwia logowania.

## Struktura

- `src/index.template.html`, `src/inline-manifest.json`, `src/css/`, `src/js/` — źródła UI. Zmiany wprowadzaj w źródłach, nie w wygenerowanym HTML.
- `src/js/11-entry.js` — logowanie, sesja, inicjalizacja po auth.
- `src/js/00-preview-storage.js` — adapter zapisu serwerowego (historyczna nazwa pliku zachowana dla manifestu).
- `src/js/12-assistant.js` — czat, historia, voice popup.
- `index.html` — wygenerowany build. `python scripts/build.py` regeneruje.
- `server/server.mjs` — API; `server/db.mjs` — adapter SQLite/PostgreSQL; `server/create-user.mjs` — tworzenie użytkownika bez publicznej rejestracji.
- `supabase/` — 001/002 dla nowych instalacji, **003_shared_workspaces.sql dla istniejącej bazy przed RC.3**. Nie uruchamiaj ponownie 001/002 na istniejącej bazie.
- `compose.yaml`, `Dockerfile`, `Caddyfile`, `.env.example` — konfiguracja obecnego VPS. Zachować istniejący `.env` i certyfikat CA.
- `.github/workflows/pages.yml` — workflow publikuje wyłącznie `index.html`, `CNAME`, `.nojekyll` po testach. Ustawienie Pages: GitHub Actions. Repozytorium publiczne nie może zawierać sekretów.
- `docs/DEPLOY.md`, `docs/SECURITY.md`, `docs/API.md` — procedury wdrożenia i ograniczenia.

## RC.4 — aktualizacja z działającej RC.3

Przeczytaj **docs/RC4-UPGRADE.md** przed wdrożeniem. Nie uruchamiaj ponownie migracji. Backend i schema są identyczne z RC.3; aktualizacja frontendowa przez GitHub Pages wystarcza dla `admin.sitewarrior.eu`. Zachowano poprawiony workflow build/deploy. Nowe pola są w istniejącym prywatnym snapshotcie, a udostępnione mapy w wersjonowanych dokumentach shared spaces. Nie ma synchronizacji Apple Health. Fitness Coach wymaga aktywnego Hermes i zgody na przekazanie treningu.

## Ważne przed produkcją

Nie zastępuj obecnego katalogu `/opt/jarvis` ani nie nadpisuj `.env`. Nie uruchamiaj `docker compose down -v`. Nie twórz ponownie konta `kari` ani Supabase. Przeczytaj procedurę wdrożenia. Stary `jarvis-v04` pozostaje w bazie, ale nie jest automatycznie importowany do nowego snapshotu (konieczne świadome mapowanie wersji danych). Nowe konto startuje bez przykładowych zadań.

Potrzebne są rzeczywiste testy HTTPS na obu domenach, PostgreSQL, rzeczywistego Hermes API, uprawnień agenta i mikrofonu. Współdzielony Team Chat, agentowe akcje na danych aplikacji, finance AI, LiveKit, upload dokumentów, live push i osobny Hermes Adriana są poza tą wersją. Współdzielenie space działa przez osobny model serwerowy opisany w SHARED-SPACES.md. Wbudowane wyszukiwanie książek i RSS mogą wykonywać żądania do zewnętrznych usług. Frontend legacy pozostaje dużym prototypem wymagającym pełnego audytu bezpieczeństwa.

## RC.5

See [docs/RC5-UPGRADE.md](docs/RC5-UPGRADE.md). Frontend-only upgrade from RC.4; existing API and database unchanged. Recurring tasks, graphical mindmaps and shared business cube navigation. See the upgrade note for testing limitations.

## RC.6 — Authentication Gateway, Business Navigation & Attention

Frontend-only update for existing RC.5. See [docs/RC6-UPGRADE.md](docs/RC6-UPGRADE.md). Existing authentication, session, storage and role enforcement are unchanged.

## RC.9 deployment

See [RC.9 upgrade and rollback](docs/RC9-UPGRADE.md) for verified scope, deployment steps, smoke tests and limits.

## RC.10 deployment

See [RC.10 upgrade](docs/RC10-UPGRADE.md).


### RC.13 optional controlled Drive actions

See [RC.13 deployment, security boundaries, tests and rollback](docs/RC13-KNOWLEDGE-ACTIONS.md). The host write bridge is opt-in and not enabled by the existing mirror Compose overlay.

### RC.14 Intelligent Workspace

See [RC.14 frontend deployment, capabilities and limitations](docs/RC14-INTELLIGENT-WORKSPACE.md). Existing RC.13 API and host services remain unchanged.

### RC.14.1 Obsidian Glass Workspace

Nested project navigation, three recent unassigned chats by default, full conversation search, and scoped glass styling. See [RC.14.1 deployment and validation](docs/RC141-OBSIDIAN-WORKSPACE.md). Frontend only; keep the RC.13 backend and all three existing Compose overlays unchanged.
