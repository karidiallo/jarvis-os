# Architektura JARVIS OS RC14.1

Opis wynika z kodu i deklaracji konfiguracji w 2b04f67. Nie potwierdza aktywacji usług na VPS.

## Przepływ żądania

1. scripts/build.py zastępuje znaczniki src/index.template.html zawartością 33 plików CSS i 18 JS według src/inline-manifest.json. Wynik to śledzony index.html. Kolejność skryptów i kaskady CSS ma znaczenie. Pages publikuje go z about.html, terms.html, privacy.html, CNAME i .nojekyll. Dockerfile niezależnie kopiuje index.html do obrazu.
2. CNAME wskazuje admin.sitewarrior.eu. src/js/11-entry.js wybiera lokalnie ten sam origin, poza nim api.sitewarrior.eu. Warstwy 00–06 obsługują m.in. magazyn lokalny, schemat, operacje i start. 07-app.js zawiera główną aplikację, 12-assistant.js czat i dokumenty, 13-shared-spaces.js przestrzenie, 17-context-vault.js kontekst wiedzy.
3. Caddy obsługuje porty 80/443 i przekazuje ruch do jarvis:3000. Node HTTP w server/server.mjs kontroluje host, origin i sesję. Tryb hostowany wymaga HTTPS dla obu originów, rozdzielnych hostów i DATABASE_URL. Zmiana domeny wymaga uzgodnienia z kodem UI i Compose.
4. server/db.mjs obsługuje uwierzytelnianie i sesje. Prywatny snapshot używa storage i rewizji. server/workspaces.mjs obsługuje współdzielone rekordy, członkostwo i role. Kontrola dostępu musi obejmować API niezależnie od widoczności kontrolek UI.

## Trwałość i gotowość

Bez DATABASE_URL lokalny adapter korzysta z node:sqlite i JARVIS_DB lub var/jarvis.sqlite. Z URL używa pg 8.16.3, puli do trzech połączeń i TLS z weryfikacją certyfikatu oraz opcjonalnym CA. Definicje Supabase są w repozytorium, faktycznego schematu nie odczytano.

| Plik w supabase | Zakres |
|---|---|
| 001_jarvis.sql | jarvis_private, users, sessions, storage, memories, messages, spaces, members, notes, ai_daily i ai_usage |
| 002_runtime_role.sql | Dostęp jarvis_app do schematu, tabel i sekwencji |
| 003_shared_workspaces.sql | Wspólne rekordy space_records oraz prawa dostępu |

Przed rozpoczęciem nasłuchu i dla GET /ready funkcja checkDB odczytuje users.id, members.role i space_records.id. GET /health zwraca stan procesu. Żaden z tych sygnałów nie potwierdza możliwości zapisu, działania Hermes ani synchronizacji wiedzy.

## Hermes i wiedza prywatna

server/server.mjs wymaga jawnego włączenia, właściciela, URL i klucza serwerowego. canChat porównuje nazwę użytkownika z właścicielem. Serwer ogranicza równoległe żądania użytkownika i rozlicza limit dzienny. context.mjs składa kontekst, retrieval.mjs dobiera fragmenty i pamięci, vault.mjs udostępnia dokumenty. stream-chat.mjs łączy się z /v1/chat/completions i przekazuje strumień do klienta. Foldery czatów grupują rozmowy, bez odrębnej izolacji AI.

Compose buduje usługę Node jako użytkownika node, usuwa capabilities i łączy ją z siecią domyślną oraz zewnętrzną jarvis-brain-net. Hermes pod hermes-kari:8642 jest zależnością zewnętrzną. Caddy ma własne wolumeny danych i konfiguracji. Compose nie uruchamia PostgreSQL ani Hermes.

Opcjonalny compose.knowledge.yaml montuje lustro tylko do odczytu, z przypisaniem właściciela. Timer systemd przewiduje odświeżanie co 15 minut po dezaktywacji usługi. Dodatkowy compose.knowledge-write.yaml udostępnia gniazdo Unix. server/knowledge-actions.mjs komunikuje się z scripts/knowledge-write-bridge.py. Montowanie katalogu gniazda tylko do odczytu nadal pozwala zlecać operacje zapisu przez usługę. Weryfikuj właściciela, zatwierdzenie dokumentu i historię operacji osobno.
