# Stan JARVIS OS na 2026-12-11

## Zakres dowodów

Lokalny karidiallo/jarvis-os, release/sargulis-rc14.1, HEAD `2b04f670eaebc22f2c347652a474ca1de07d571f`. VERSION i package.json podają 1.13.18-rc.14.1. Początkowo czyste drzewo, lokalny wskaźnik origin dla gałęzi zgodny z HEAD. Bez fetch, odczytu ustawień GitHub, logów Actions ani połączeń z produkcją. Stan działających usług pozostaje nieznany.

Historia osiągalna z HEAD obejmuje 56 commitów, brak lokalnych tagów. RC12 (3717f09) zmienia mobilny czat, RC13 (e02fd06) dodaje akcje wiedzy, RC14 (69ea641) wprowadza Document Studio. Lokalny main b840367 zawiera merge PR #14. RC14.1 zmienia dziewięć plików względem main, w tym nawigację czatu, CSS, HTML i dwa testy UI. Brak zmian server, supabase, Compose i Dockerfile. Zgodnie z RC141-OBSIDIAN-WORKSPACE.md dla bazy RC14 wystarcza publikacja UI. Wersji na serwerze nie potwierdzono.

## Inwentaryzacja przed dodaniem dokumentacji

125 śledzonych plików. src zawiera 53 pliki, server 11, scripts 21, supabase 3, docs 19, .github jeden workflow. Pozostałe 17 plików w katalogu głównym obejmuje stronę, strony informacyjne, konfigurację domeny, wersję, manifest npm, konfigurację kontenerów i pliki pomocnicze. DEPLOY.md zachowuje instrukcje RC1 i uwagę RC3. TESTS.md opisuje RC3. Nie stanowią dowodu dla bieżącego wydania.

## Lokalna weryfikacja na Windows

| Kontrola | Wynik |
|---|---|
| Node 22.14.0, `node --permission --allow-fs-read=server server/test-retrieval.mjs` | Kod 0, oba komunikaty PASS. Dane syntetyczne, ranking sekcji, budżet kontekstu, tryby odpowiedzi i wybór starszej pamięci |
| `node --check` osobno dla src/js/*.js i server/*.mjs | 18 + 10 plików bez błędu składni |
| Niezależne odtworzenie scripts/build.py w pamięci przez Node | Wszystkie 51 znaczników pojedyncze. Dla danych z git show HEAD wynik zgodny bajtowo z index.html, 818707 bajtów |
| Ta sama kontrola w drzewie roboczym | Niezgodność 818800 wobec 818707 bajtów. Po zamianie CRLF na LF w pamięci pełna zgodność. git ls-files --eol wykazuje CRLF w src/js/11-entry.js i src/js/17-context-vault.js, oba w indeksie LF. core.autocrlf=true. Nie zmieniano plików |
| `py -3 -I -B scripts/check.py` | Launcher wskazuje brakujący C:\Python313\python.exe. Skrypt nie wystartował. Alias python nie udostępnia interpretera |

Nie wykonano testów integracyjnych, zapisu wiedzy ani Playwright z powodu braku działającego Pythona. Dwa pierwsze korzystają z gniazd Unix. Docker CLI niedostępny w PATH. Brak testu obrazu, PostgreSQL, fizycznego telefonu i usług zewnętrznych. Wyniki opisane przez autorów wydania nie są wynikami tej sesji.

## Ryzyka według priorytetu

1. **Rozjazd UI i API.** Pages nie weryfikuje wersji API ani gotowości VPS. Ręczne uruchomienie nie ma w YAML warunku ograniczającego ref do main. Ochrony środowiska w GitHub są nieznane.
2. **Dostęp do danych.** Rola aplikacji ma szerokie prawa DML w prywatnym schemacie. Błąd filtrowania kont lub członkostwa może naruszyć izolację. SQLite i atrapy nie sprawdzają uprawnień PostgreSQL ani prawdziwego mostu Drive. DEPLOY.md wspomina historyczne hasło SQL i rotację. Nie weryfikowano sekretów ani historii pod tym kątem.
3. **Powtarzalność.** Brak lockfile, npm install w obrazie, zmienne tagi obrazów i akcji. Lokalna kontrola bajtowa jest wrażliwa na EOL. Brak uruchomień dla PR i testów przeglądarkowych w workflow.
4. **Eksploatacja.** Brak healthcheck w Compose. Błędne domeny, brak sieci zewnętrznej, niedostępność DB, błędny certyfikat lub brak wymaganych montowań mogą zatrzymać start albo funkcje opcjonalne. Restart kontenera nie potwierdza gotowości.

To przegląd kodu i konfiguracji, bez pełnego audytu bezpieczeństwa. Kolejność prac opisuje [plan automatyzacji](AUTOMATION_PLAN.md).
