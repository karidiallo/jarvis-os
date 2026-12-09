# Weryfikacja RC.3

- PASS `python scripts/build.py`, `python scripts/check.py`: zgodność wygenerowanego HTML, składnia wszystkich skryptów frontendowych.
- PASS `node --check server/db.mjs`, `server/server.mjs`, `server/workspaces.mjs`.
- PASS `python server/test-integration.py`: lokalne HTTP i SQLite, trzy rzeczywiste sesje testowe; cztery role sprawdzane przez API, odmowy zapisu Viewerowi, nadawania roli admin przez Admina, ingerencji w Ownera, dostępu obcym kontom, błędnego ID konta, powiązań projektów między space, konfliktów wersji, niepoprawnego URL i kwoty; tworzenie, zmiana i odczyt czterech rodzajów rekordów, revocation, prywatny snapshot, login/logout, CORS i mock Hermes.
- PASS `python scripts/test-browser.py`: Chromium offline DOM harness z symulowanym API, nowy space, cztery zakładki rekordów, przypisanie członka, kwoty dziesiętne, Viewer bez przycisków zapisu, zachowany prywatny desktop, attention, chat, voice popup, odtwarzanie historii, logout. Brak błędów JS.

Nie testowano rzeczywistego PostgreSQL/Supabase, migracji na VPS, prawdziwego Hermes ani live deploymentu. Testy SQLite nie zastępują testów PostgreSQL. Brak pełnego audytu bezpieczeństwa, testów wydajności i wszystkich rozmiarów ekranu. Wymagany test z dwóch kont po wdrożeniu.
