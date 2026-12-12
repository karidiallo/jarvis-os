# Plan automatyzacji wydań

Propozycja dla kolejnych zmian. W tej fazie nie zmieniono workflow, infrastruktury ani aplikacji.

## Punkt wyjścia

.github/workflows/pages.yml reaguje na push do main i workflow_dispatch. Ubuntu z Python 3.12 i Node 22 uruchamia scripts/check.py, server/test-retrieval.mjs, server/test-integration.py i scripts/test-knowledge-write.py. Następnie tworzy artefakt public i wdraża Pages. Grupa pages serializuje publikacje. Uprawnienia pages i id-token są zadeklarowane dla całego workflow. Brakuje zadania dla VPS, kontroli po publikacji oraz automatycznego wycofania. Historyczny DEPLOY.md opisuje ręczne wdrożenie Compose przed UI.

## 1. Kontrole przed scaleniem

- Dodać niezależny workflow pull_request z contents read, bez sekretów i uprawnień publikacji. Wymagać zielonego wyniku dla konkretnego SHA. Ograniczyć uprawnienia publikacyjne do zadania wdrożenia i chronić środowisko oraz dozwolone refy.
- Uzgodnić LF dla wejść i wyniku generatora w .gitattributes w osobnej zmianie. Sprawdzić świeży checkout Linux i Windows. Nie maskować rozbieżności przez przebudowanie przed kontrolą.
- Zachować cztery obecne kontrole, dodać składnię server/*.mjs i Playwright Chromium dla RC14 desktop/mobile. Na Linux używać jednorazowego SQLite, syntetycznych kont, atrap Hermes i Drive oraz lokalnego gniazda. Zablokować ruch zewnętrzny podczas testów. Sprawdzić odmowy między kontami, konflikt rewizji, utratę uprawnień oraz brak zapisu przed zatwierdzeniem.
- Dodać osobny test zgodności na jednorazowym PostgreSQL z przygotowanym syntetycznym schematem. Zweryfikować uprawnienia roli runtime i zapytania checkDB. Migracje pozostają poza pipeline wydania.

**Warunek zakończenia** — błędny HTML, regresja dostępu lub awaria testu blokują publikację. Raport zawiera SHA, wersje narzędzi i wyniki bez prywatnych danych.

## 2. Powtarzalne artefakty i staging

- Dodać zweryfikowany lockfile i npm ci, przypiąć akcje do SHA i obrazy do digestów. Zbudować raz na zatwierdzonym SHA. Zapisać sumy plików Pages, digest obrazu, wersję konfiguracji, wymagania schematu i identyfikator poprzedniego sprawnego zestawu. Przechowywać poza krótkotrwałym artefaktem zadania Pages.
- Sprawdzać Compose na syntetycznej konfiguracji przez config --quiet dla bazy i obu wariantów wiedzy. Uruchomić obraz na odizolowanym stagingu z testowym DNS, TLS, bazą i atrapami. Sprawdzić dostępność sieci, montowań i zgodność domen. Obecny frontend ma stałą domenę API, więc najpierw zapewnić izolowane mapowanie nazw lub kontrolowany adapter testowy. Zablokować wyjście do produkcji.
- Rozdzielić testy od promocji. Wymagać zgodności starego UI z nowym API oraz nowego UI z docelowym API. W razie niezgodności zatrzymać wydanie i przygotować zmianę kompatybilną wstecz.

## 3. Kontrolowana publikacja i obserwacja

Po osobnej autoryzacji produkcji zastąpić niezależny automatyczny deploy Pages jednym procesem z blokadą na środowisko. Przed przełączeniem potwierdzić dostępność poprzednich artefaktów i kopii zapasowej, zgodność schematu i brak równoległego wydania.

| Zakres | Kolejność |
|---|---|
| Tylko UI jak RC14.1 na RC14 | Potwierdzić zgodność API, opublikować zatwierdzony artefakt Pages, sprawdzić domenę i zawartość |
| API lub wydanie mieszane | Przełączyć wyłącznie wymaganą usługę na zatwierdzony digest, sprawdzić API przez Caddy, dopiero potem promować UI |
| Wymagana zmiana schematu | Zatrzymać promocję do osobnej oceny zgodności i planu odzyskiwania |

Proponowane progi początkowe do kalibracji na stagingu:

1. W ciągu 120 s uzyskać trzy kolejne odpowiedzi HTTP 200 z `{"ok":true}` dla /health i /ready, co 10 s z limitem 5 s na żądanie.
2. OPTIONS /api/login dla dozwolonego originu musi zwrócić 204, dokładny Access-Control-Allow-Origin i Allow-Credentials ustawione na true. Obcy origin nie może otrzymać zgody. Nie wysyłać danych logowania.
3. Po publikacji w ciągu 5 minut potwierdzić HTTPS, zgodność treści HTML z artefaktem po dekompresji i widok niezalogowany. Na stagingu dodatkowo sprawdzić sesję, zapis i odczyt syntetyczny, streaming oraz odmowę dla drugiego konta.
4. Rejestrować czasy, kody HTTP, SHA i digest. Wykluczyć nagłówki sesji, treść czatów, dane konfiguracyjne i pełne odpowiedzi API.

## 4. Wycofanie i próba awaryjna

Przed promocją błąd zatrzymuje proces. Po zmianie przekroczenie progów zatrzymuje kolejne kroki. Przy błędzie izolacji kont natychmiast wstrzymać publikację i eskalować incydent. Przy awarii zewnętrznej DB unikać pętli restartów.

- Dla UI ponownie opublikować poprzedni zweryfikowany pakiet Pages. W wydaniu mieszanym najpierw przywrócić kompatybilny frontend, potem poprzedni obraz API i zgodną konfigurację, jeśli zmiana API wymaga wycofania.
- Zezwolić na jedną automatyczną próbę tylko po potwierdzeniu zgodności danych i autoryzacji mechanizmu. Nie cofać bazy, usuwać wolumenów, nadpisywać sekretów ani restartować Hermes. Przy nieznanej zgodności zatrzymać proces i przekazać decyzję operatorowi.
- Powtórzyć kontrole i zapisać rezultat. Przed włączeniem automatyzacji przećwiczyć na stagingu niedostępność /ready, błędny CORS i niezgodną sumę HTML. Kryterium odbioru to odtworzenie poprzednich wersji z zachowaniem syntetycznych danych i pomiarem czasu odzyskania.
