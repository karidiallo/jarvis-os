# UWAGA — RC.3

Dla aktualizacji z uruchomionego RC.1 obowiązuje procedura [SHARED-SPACES.md](SHARED-SPACES.md), w szczególności migracja 003 przed backendem. Poniżej historyczna instrukcja RC.1, zachowana wyłącznie jako kontekst infrastruktury.

# Wdrożenie RC.1 — istniejący JARVIS

Najpierw sprawdź stan VPS i GitHub. Nie wykonuj wszystkich kroków w ciemno. Dane z istniejącej bazy nie wymagają migracji strukturalnej; nowy snapshot używa istniejącej tabeli `storage`.

## 1. Inwentaryzacja (nic nie zmienia)

Na VPS, w `/opt/jarvis`:

```bash
git status --short --branch
git log -1 --oneline
docker compose ps
curl -fsS --max-time 15 https://api.sitewarrior.eu/health
```

Nie wyświetlaj `.env`, kluczy API ani pełnego `docker inspect` w czacie. Sprawdź również, czy aktualny folder jest rzeczywiście klonem repozytorium. Jeżeli nie jest, zatrzymaj procedurę gitową i przygotuj wdrożenie z kopii źródeł.

## 2. Kopia bezpieczeństwa i rollback

Zapisz bieżący kod, pliki Compose/Caddy i `.env` w katalogu dostępnym tylko dla root. Zrób również niezależną kopię bazy lub zweryfikuj dostępność backupu Supabase przed wdrożeniem. Przykład bez wyświetlania danych:

```bash
cd /opt/jarvis
umask 077
backup="/root/jarvis-backup-$(date +%Y%m%d-%H%M%S)"
mkdir -p "$backup"
tar --exclude=.git --exclude=node_modules -czf "$backup/source-and-config.tar.gz" -C /opt/jarvis .
chmod 600 "$backup/source-and-config.tar.gz"
docker compose ps
```

Zachowaj kopię na serwerze. Nie uploaduj jej na GitHuba. Utrzymaj ten sam katalog projektu i nazwy wolumenów. Nie usuwaj kontenerów Hermes ani wolumenu `hermes_kari_data`. Nie kasuj bazy i nie uruchamiaj `down -v`.

## 3. Integracja repozytorium GitHub

Na komputerze przygotuj osobną gałąź z aktualnego `main` (nie modyfikuj obecnego VPS w tym momencie). Nałóż zawartość ZIP w katalogu głównym gałęzi, przejrzyj `git diff` i usuń stare, nieużywane pliki backendu `server/browser.js`, `server/core.mjs`, `server/router.mjs`, `server/test-router.mjs`, `server/test-isolation.py` oraz przestarzałe instrukcje, jeśli występują. Upewnij się, że nie ma konfliktów z bieżącym stanem repozytorium.

```bash
python scripts/check.py
python server/test-integration.py
git status --short
```

Przejrzyj listę zmienionych plików. Stage tylko oczekiwane pliki; nie stosuj automatycznie `git add .` na serwerze. Nie commituj `.env`, certyfikatów prywatnych, kopii bazy ani starego hasła SQL. Poprzednie hasło było rotowane; usunięcie go z aktualnego kodu nie usuwa go z historii Git. Ewentualne czyszczenie historii jest odrębnym, świadomym działaniem.

## 4. Backend przed frontendem

Wdróż zatwierdzoną kopię kodu do istniejącego `/opt/jarvis`, z zachowaniem `.env`, istniejących danych i lokalnych zmian infrastruktury. Porównaj Compose z aktualnym; pakiet zakłada sieć `jarvis-brain-net`, IPv6 i host `hermes-kari:8642`. Sprawdź, czy istnieje:

```bash
docker network inspect jarvis-brain-net --format '{{.Name}}'
docker compose config --quiet
```

W istniejącym `.env` powinny pozostać aktualne `JARVIS_DOMAIN`, `DATABASE_URL`, `DATABASE_CA_CERT`, `HERMES_API_KEY`. Dodaj (lub edytuj istniejące wpisy, bez duplikatów):

```dotenv
HERMES_OWNER_USERNAME=kari
HERMES_ENABLED=false
JARVIS_AI_DAILY_LIMIT=50
```

Nie zamieniaj istniejącego `.env` na `.env.example`. `FRONTEND_ORIGIN` i wewnętrzny Hermes URL są podane w Compose. Na tym etapie uruchamiamy bez AI, aby potwierdzić logowanie i storage. Po zatwierdzeniu zakresu narzędzi Hermes i izolacji kont można włączyć `HERMES_ENABLED=true` wyłącznie dla Kari.

```bash
chmod 600 .env
docker compose config --quiet
docker compose up -d --build
docker compose ps
curl -fsS --max-time 15 https://api.sitewarrior.eu/health
curl -fsS --max-time 15 https://api.sitewarrior.eu/ready
curl -i --max-time 15 -X OPTIONS https://api.sitewarrior.eu/api/login \
  -H 'Origin: https://admin.sitewarrior.eu' \
  -H 'Access-Control-Request-Method: POST' \
  -H 'Access-Control-Request-Headers: content-type'
```

Oczekiwane: health i ready `{"ok":true}`, OPTIONS 204 i dokładny `Access-Control-Allow-Origin: https://admin.sitewarrior.eu` oraz `Access-Control-Allow-Credentials: true`. Nie wykonuj kroków publikacji, jeśli te testy nie przejdą.

## 5. GitHub Pages

Po poprawnym backendzie: opublikuj zatwierdzony kod przez merge do `main`; w Settings → Pages wybierz `GitHub Actions` jako źródło, zachowaj `admin.sitewarrior.eu` i wymuś HTTPS. Workflow publikuje tylko artefakt statyczny. Upewnij się, że akcja zakończyła się sukcesem. Stara wersja UI może być niekompatybilna z nowym API podczas krótkiego okna przełączenia; traktuj je jako przerwę serwisową.

## 6. Test rzeczywisty

1. Otwórz `https://admin.sitewarrior.eu` w prywatnym oknie. Przed logowaniem ma być tylko formularz.
2. Zaloguj się istniejącym `kari` i dotychczasowym hasłem. Nie wpisuj hasła do czatu ani logów. Nie twórz ponownie użytkownika. Jeśli go nie pamiętasz, potrzebna będzie osobna bezpieczna procedura resetu.
3. Dodaj jedno nieszkodliwe testowe zadanie. Odczekaj na zapis, odśwież. Sesja i zadanie powinny zostać zachowane.
4. Zaloguj się drugim kontem w osobnym profilu przeglądarki po jego utworzeniu. Nie powinno zobaczyć zadania Kari. Sprawdź, że Hermes jest dla niego niedostępny.
5. Wyloguj się. Odśwież i sprawdź blokadę dostępu.
6. Po audycie Hermes ustaw `HERMES_ENABLED=true`, odtwórz tylko usługę backendu (`docker compose up -d jarvis`), odśwież UI. W JARVIS Chat wyślij prosty, nieszkodliwy prompt. Sprawdź odpowiedź i historię po odświeżeniu. W Voice Mode sprawdź uprawnienia mikrofonu i odpowiedź głosową.
7. Sprawdź błędy konsoli i Network w DevTools; nie kopiuj ciasteczek ani treści prywatnych.

Rollback: przy błędzie przywróć wcześniej zatwierdzony kod i konfigurację z chronionej kopii, odtwórz usługi bez kasowania wolumenów i przywróć poprzedni frontend. Nie przywracaj starej bazy automatycznie (mogłoby to usunąć nowe dane). Nowe rekordy snapshotu pozostaną w tabeli storage, stara wersja może ich nie interpretować.
