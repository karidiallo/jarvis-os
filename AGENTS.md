# JARVIS OS · OMEGA PRIME

## Początek zadania

- Sprawdź `git status --short --branch`, `git rev-parse HEAD` i różnicę względem właściwej bazy. Porównaj z zakresem zlecenia. RC14.1 to punkt odniesienia w docs/PROJECT_STATE.md, nie stała gałąź robocza.
- Zachowaj lokalne zmiany, również nieśledzone. Nie wykonuj automatycznego resetu, czyszczenia ani normalizacji całego drzewa. Przejrzyj instrukcję właściwego wydania przed użyciem starszych poradników.
- Oddziel analizę i testy od zmian aplikacji, migracji, publikacji i operacji Git na zdalnym repozytorium. Wykonuj tylko zlecony zakres. Push na main i ręczne wywołanie pages.yml mogą opublikować stronę.

## Granice systemu

- Edytuj źródła w src. Zachowaj kolejność w inline-manifest.json. Przy zleconej zmianie UI generuj index.html przez `python scripts/build.py` i sprawdź różnicę. Do samej kontroli używaj `python scripts/build.py --check`. Przy rozbieżności najpierw sprawdź `git ls-files --eol src index.html`.
- Zachowaj zgodność zapisanych snapshotów, kontrolę rewizji, izolację kont i uprawnienia przestrzeni po stronie serwera. Folder projektu nie wyznacza granicy dostępu do kontekstu AI.
- Nie odczytuj ani nie wypisuj sekretów produkcyjnych, plików .env, prywatnych profili, cookies, kopii baz ani zawartości Vault. Nie drukuj pełnej konfiguracji Compose. Nie podłączaj testów do Supabase, Hermes, Drive ani gniazd hosta.
- Zmiany SQL, roli aplikacji, domen, sieci, właściciela Hermes i opcjonalnego zapisu wiedzy wymagają osobnego zakresu. Nie uruchamiaj usług instalacyjnych ani synchronizacji jako testów. Zachowaj wolumeny.

## Weryfikacja

W izolowanym checkout z czystym środowiskiem i danymi syntetycznymi użyj Node >=22.13 i Python 3.12 jak w CI. Dla testów gniazd Unix wybierz Linux.

1. Uruchom `python scripts/check.py`, następnie `node --check` dla każdego server/*.mjs i `node server/test-retrieval.mjs`.
2. W jednorazowym środowisku bez dostępu do usług zewnętrznych, z działającym loopback, uruchom `python server/test-integration.py` oraz `python scripts/test-knowledge-write.py`. Samo npm test obejmuje tylko pierwszy skrypt.
3. Dla UI sprawdź także scripts/test-rc14.py i scripts/test-rc14-desktop.py w Playwright z Chromium i atrapą API. Sprawdź aktualność scenariuszy względem zmiany.
4. Porównaj końcowy status z początkowym. Raportuj polecenia, wyniki, pominięcia i przyczyny. Oddziel stan repozytorium od działania usług. Nie uznawaj SQLite za dowód zgodności PostgreSQL.

Opis komponentów znajduje się w docs/ARCHITECTURE.md. Propozycje w docs/AUTOMATION_PLAN.md nie są aktywnymi procedurami wdrożeniowymi.
