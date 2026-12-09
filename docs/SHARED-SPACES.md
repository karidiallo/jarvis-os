# RC.3 — Business Spaces

Business → wybór przestrzeni. Nowe firmy są prywatne do czasu dodania członków po ich istniejącym loginie. Przycisk Private business desktop otwiera starszy, prywatny desktop z kostką i dotychczasowymi firmami. Nie kopiujemy tych danych do nowych przestrzeni automatycznie. Nazwa firmy nie jest identyfikatorem uprawnień; identyfikator server-side to `spaces.id`.

## Dostęp

- Owner: tworzy space, zarządza wszystkimi pozostałymi rolami, ma pełne uprawnienia do rekordów. Właściciela nie można usunąć ani zmienić jego roli. Nie ma jeszcze transferu własności ani usuwania całej przestrzeni.
- Admin: pełny odczyt i zapis, zmiana nazwy, zarządzanie Editor/Viewer. Nie może nadawać Admin/Owner, zmieniać Adminów ani własnej roli.
- Editor: odczyt, dodawanie, edycja i usuwanie rekordów. Bez zarządzania członkami.
- Viewer: wyłącznie odczyt, także finansów. Nie ma osobnej roli finansowej ani dostępu per projekt.
- Inny użytkownik: nie może odczytywać ani modyfikować przestrzeni, także znając jej ID.

Owner/Admin dodaje istniejący login bezpośrednio; nie ma publicznej rejestracji, linków zaproszeń ani akceptacji mailowej. Każdy zapis i odczyt używa cookie i przypiętego ID konta. PostgreSQL blokuje wiersz space na czas transakcji; SQLite serializuje operacje. Owner wynika z `spaces.owner_id`, pozostali z `members.role`. Stare członkostwa bez roli otrzymują Viewer. Nie ma dostępu do prywatnego snapshotu ani wspólnej pamięci Hermes.

## Rekordy

Projects: tytuł, status, opis. Tasks: tytuł, status, termin, przypisany członek, opcjonalny projekt. Documents: tekst i opcjonalny link HTTPS (bez uploadu plików; link nie zmienia uprawnień zewnętrznego dokumentu). Finance: wpływ/wydatek, kwota w jednostkach najmniejszych, waluta PLN/EUR/USD/GBP, data, kategoria, opis i opcjonalny projekt. Podsumowania nie mieszają walut. To rejestr operacyjny, nie księgowość.

Powiązania projektu sprawdzane w tej samej przestrzeni. Rekordy mają wersje; zmiana/usunięcie nieaktualnej wersji daje HTTP 409. Odśwież przed kolejną próbą; nie ma automatycznego scalania zmian. Dane współdzielone nie są zapisywane w prywatnym snapshotcie ani w localStorage. Odświeżanie po zapisie, otwarciu, zmianie space lub ręcznym Refresh. Brak live push/websocketów, współdzielonego Team Chat, audytu zdarzeń i uploadu plików. Limit 100 własnych space, 100 członków i 500 rekordów / 1,5 mln znaków danych na space. Dokument max 12 tys. znaków. Przy błędzie sieci po zapisie sprawdź stan po Refresh przed ponowieniem tworzenia, aby nie dublować rekordów.

## Wdrożenie z RC.1

1. Zabezpiecz kod i `.env` w `/opt/jarvis-rc1`, istniejący obraz Docker pod oddzielnym tagiem PRZED buildem i backup danych Supabase. Zachowaj Caddy, sieć Hermes i projekt Compose `jarvis`. Nie nadpisuj `.env`, nie używaj `down -v`.
2. W Supabase SQL Editor jako administrator wykonaj wyłącznie `supabase/003_shared_workspaces.sql`. Jest to addytywna migracja w transakcji, bez kasowania danych i bez zmiany osobistych snapshotów. Nie wykonuj ponownie 001/002. Zweryfikuj istnienie kolumny `members.role` i tabeli `space_records`, grant runtime `jarvis_app`. Dla nowej instalacji wykonaj 001, utwórz runtime role, 002, 003.
3. Na lokalnej kopii repo zsynchronizowanej z main nałóż komplet RC.3, utwórz gałąź release, test `python scripts/check.py` i `python server/test-integration.py`, sprawdź brak sekretów, commit i push. Nie publikuj jeszcze main.
4. Pobierz gałąź na VPS do nowego worktree (np. `/opt/jarvis-rc3`) i skopiuj zabezpieczony `.env` z aktywnego `/opt/jarvis-rc1`; nie umieszczaj `.env` w Git. Sprawdź `docker compose -p jarvis config --quiet`, zbuduj obraz, uruchom `docker compose -p jarvis up -d --no-build`, sprawdź logi, `/health` i `/ready`. `/ready` sprawdza również nową tabelę i kolumnę. Przy błędzie zachowaj bazę, wróć do poprzedniego obrazu i konfiguracji. Nie cofaj migracji przez DROP TABLE.
5. Dopiero po gotowości backendu scal gałąź do main i sprawdź Publish SARGULIS w GitHub Actions. CNAME pozostaje admin.sitewarrior.eu.
6. Test rzeczywisty z dwoma osobnymi kontami i profilami przeglądarki. Utwórz nieszkodliwą przestrzeń testową, projekt, zadanie i dokument, dodaj drugie konto jako Viewer, zweryfikuj widoczność i zakaz zapisu; zmień na Editor, zweryfikuj zapis i odśwież u Ownera. Usuń dostęp i potwierdź odmowę po Refresh. Potwierdź niezależność prywatnych danych i chatów. Nie używaj rzeczywistych poufnych finansów do testu. Hermes nadal domyślnie wyłączony, jeśli nie ukończono jego audytu.

RC.3 przeszło lokalne testy API na SQLite oraz Chromium z symulowanym API. Nie uruchomiono tej migracji na rzeczywistym Supabase i nie testowano z kontami Kari/Adiego. Weryfikacja PostgreSQL na VPS jest warunkiem przed użyciem do realnych danych. Nie jest to pełny audyt bezpieczeństwa całego legacy UI.
