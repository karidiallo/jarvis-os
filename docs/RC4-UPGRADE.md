# RC.4 — aktualizacja z RC.3

## Zakres
- Today: wybór daty, plan dnia, przenoszenie zadań, dostępne zadania, agenda, 25-minutowy focus timer, dzienne checklisty, home reset i etapy celów.
- Home Tasks: powtarzalne elementy z niezależnym stanem na dzień. Usunięcie zatrzymuje powtarzanie od wybranej daty i zachowuje historię. Stare rekordy nadal są dostępne.
- Goals: podzadania z terminem, dodawanie/edycja/usuwanie, zmiana kolejności, progres liczony z wykonanych etapów lub wartości liczbowej. Stare cele bez etapów zachowują dawny progres do zmiany metody.
- Fitness: ręczne kroki i cel, wizyta na siłowni, sesje z timerem/pauzą, ćwiczenia, serie/powtórzenia, ciężar, cardio, oznaczany ręcznie PR i kalorie, historia. Poprzednie rekordy zachowano w zwijanej sekcji. Podsumowanie AI na żądanie wysyła dane treningu do osobistego asystenta po potwierdzeniu. AI pozostaje niedostępne, dopóki administrator nie włączy i nie zabezpieczy Hermes. Nie ma automatycznego wykrywania PR, pomiaru kalorii ani HealthKit.
- Mindmaps: biblioteka osobnych drzew z edytowalnymi gałęziami, oryginalna mapa systemowa nadal dostępna. Udostępnianie tworzy niezależną kopię prywatnej mapy w wybranym Business Space. Współdzieloną mapę edytują członkowie z rolą Owner/Admin/Editor; Viewer tylko odczytuje. Odświeżanie ręczne, nie live multiplayer. Limit 100 węzłów i 12000 znaków dokumentu. Bez swobodnego przeciągania węzłów w nowej bibliotece.
- Tracker: zmiana nazwy aktywnej sesji, edycja tytułu, daty i czasu zapisanej sesji oraz usuwanie logu. Ręczna zmiana daty/czasu usuwa niezgodne szczegółowe timestampy i oznacza zapis jako przybliżony.
- Tasks: podstawowe pola na wierzchu, pozostałe w More details. Zapis korzysta z istniejącego modelu i walidacji powiązań.
- Jobs: aplikacje, pipeline, zadania Career & Finance z folderem Career, follow-upy, dokumenty jako tekst/linki i statystyki. Metryki liczą aktualne statusy, nie pełną historię przejść. Bez uploadu CV i automatycznego pobierania ofert.

## Wdrożenie
1. Zapisz/wyeksportuj ewentualne niezapisane zmiany w otwartej aplikacji, zamknij dodatkowe karty. Nie przeładowuj karty z ostrzeżeniem o niezapisanych zmianach bez kopii. Aktualizacja nie usuwa konfliktów rewizji ani nie scala automatycznie rozbieżnych snapshotów.
2. Zsynchronizuj lokalne repo z `origin/main`, utwórz `release/sargulis-rc4`, nałóż komplet plików RC.4 (bez `.git`, `.env` i sekretów), sprawdź diff. Upewnij się, że działający workflow rozdziela build i deploy.
3. `python scripts/check.py` i `python server/test-integration.py` (Node >=22.13). Opcjonalny harness: `python scripts/test-browser.py` (Playwright i Chromium).
4. Commit, push, PR. Jeśli dotychczasowe środowisko jest RC.3 i API /ready odpowiada, nie trzeba uruchamiać migracji ani przebudowywać kontenerów. Merge do main uruchomi workflow Pages. Backend może pozostać RC.3, ponieważ `server/`, SQL i konfiguracja Docker są niezmienione. Nie publikuj plików innych niż statyczny artefakt Pages.
5. Po zielonym statusie workflow otwórz aplikację, sprawdź wersję i zapis testowego rekordu po odświeżeniu. Sprawdź mapę wspólną z drugim kontem o roli Viewer, Editor i po odebraniu dostępu, zanim użyjesz realnych danych. AI testuj dopiero po osobnej aktywacji i audycie Hermes.
6. Rollback: revert commita frontendowego na main; nie przywracaj automatycznie bazy ani nie usuwaj nowych danych. Starszy UI może nie pokazać nowych pól.

## Weryfikacja
Kompilacja, składnia wszystkich JS, lokalny test API na SQLite oraz Chromium z symulowanym API przeszły. Harness korzysta z bypass_csp wyłącznie w kontekście testowym z powodu ewaluacji Playwright; polityka CSP produkcyjnego HTML pozostaje bez zmian. Testy obejmują nowy task, checklistę w kolejnych dniach, trening, milestone, edycję i usunięcie logu, aplikację i zadanie career, udostępnienie mapy oraz brak przycisków edycji dla Viewera. Nie wykonano testów na realnym VPS, realnych kontach ani pełnego audytu bezpieczeństwa, urządzeń i rozmiarów okien. RC.4 jest release candidate, nie potwierdzoną finalną produkcją.
