# Weryfikacja RC.1

Wykonano w środowisku roboczym:

- `python scripts/build.py` — PASS.
- `python scripts/check.py` — PASS; HTML zgodny ze źródłami, składnia wszystkich plików JS.
- `node --check server/server.mjs` — PASS.
- `python server/test-integration.py` — PASS; prawdziwy lokalny HTTP, tymczasowa SQLite, mock Hermes na lokalnym HTTP: logowanie, sesje, origin checks, zapis, konflikty rewizji, izolacja kont i pamięci, uprawnienia przestrzeni, wyłączony Hermes dla pozostałych kont, odpowiedź, quota i logout.
- `python scripts/test-browser.py` — PASS; offline DOM harness Chromium z test-only symulacją API i markera reload: logowanie, start aplikacji, czat, popup, zapis i ponowne odtworzenie historii, menu konta, logout, brak błędów JS. Test nie modyfikuje produkcyjnego HTML. Wymaga opcjonalnie Playwright i Chromium (`CHROMIUM_PATH`).

Nie wykonano: rzeczywisty E2E przez obie domeny (nawigacja zablokowana przez środowisko Chromium), produkcyjny PostgreSQL/Supabase, budowanie obrazu Docker, prawdziwy Hermes i mikrofon, audyt bezpieczeństwa całego kodu legacy, testy wszystkich modułów i testy wydajności. Nie testowano konta Kari ani nie kontaktowano się z jej prywatnym Hermesem. Weryfikację rzeczywistą wykonujemy według DEPLOY.md.
