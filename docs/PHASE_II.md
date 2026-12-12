# OMEGA PRIME · Phase II · 2026-12-12

Stan lokalny na bazie 2b04f67. PROJECT_STATE.md i AUTOMATION_PLAN.md zachowują audyt z 11 grudnia. Poniższe konfiguracje wymagają przeglądu przed aktywacją. Żaden krok nie zmienia uprawnień GitHub.

## Windows i CI

Launcher py wskazuje HKLM\SOFTWARE\Python\PythonCore\3.13\InstallPath i brakujący C:\Python313\python.exe. Polecenie python trafia w alias WindowsApps. Nie zmieniaj rejestru dla tego projektu. W PowerShell x64 uruchom z katalogu repozytorium:

```powershell
.\engineering\python.ps1
.\.private\python312\python.exe -I -B engineering/test_release.py
node --test engineering/bridge.test.mjs
node server/test-retrieval.mjs
```

Skrypt pobiera przy pierwszym uruchomieniu osadzony Python 3.12.10 do ignorowanego .private, sprawdza SHA256 archiwum i podpis PSF programu, a następnie uruchamia scripts/check.py. Jest przeznaczony do kontroli lokalnych. W bieżącej kopii osobno dołożono lokalne koła Playwright 1.55.0, pyee 13.0.0, greenlet 3.2.4 i typing_extensions 4.15.0 z weryfikacją skrótów PyPI. Sam bootstrap ich nie instaluje. Dla tej kopii:

```powershell
$env:CHROMIUM_PATH='C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
.\.private\python312\python.exe -I -B engineering/ui.py
```

Na świeżym Linux z Pythonem 3.12 i Node 22.14 wykonaj kroki z [.github/workflows/pr.yml](../.github/workflows/pr.yml). Testy integracji wymagają UnixStreamServer, most zapisu także fcntl. Testy mobilne i desktopowe działają na izolowanych stronach offline. Uruchamiaj na jednorazowym runnerze bez dostępu do prywatnych usług. Fixture wyłącza sandbox Chromium. Nie używaj runnera wdrożeniowego do PR.

.gitattributes wymusza LF dla źródeł i index.html. Nie trzeba zmieniać globalnego core.autocrlf. Na tym Windows dwa pliki JS po usunięciu CRLF są bajtowo identyczne z HEAD. Przy nieodświeżonym indeksie status może wskazywać M. Porównaj git diff HEAD i git ls-files --eol. Nie wykonuj masowej renormalizacji.

Po zatwierdzeniu zmian uruchom próbny PR i ustaw kontrolę checks jako wymaganą na main. CI nie otrzymuje sekretów wdrożeniowych. Chronić zmiany .github, engineering i AGENTS.md wymaganym przeglądem właściciela. Przed aktywacją produkcji przypiąć zewnętrzne akcje do sprawdzonych SHA.

## Engineering Bridge

Bridge działa lokalnie na żądanie operatora. Pobiera wskazany numer z GitHub REST. Nie wymaga webhooka, otwartego portu ani usługi nasłuchującej. Obsługuje wyłącznie repozytorium karidiallo/jarvis-os i Issue użytkownika z relacją OWNER. Dla repozytorium organizacji z inną relacją odmówi działania.

1. Pracuj ze sprawdzonej kopii kodu Bridge i zatwierdzonego HEAD. Użyj dedykowanego konta systemowego bez dostępu do produkcji i bez dodatkowych serwerów MCP. Nie uruchamiaj Bridge z gałęzi pochodzącej od autora niezaufanego PR. Na Windows obsługiwany jest Codex CLI z npm w domyślnym katalogu użytkownika. Zweryfikowany lokalnie CLI 0.177.1. Sprawdź `codex.cmd login status`. Wymagany wynik `Logged in using ChatGPT`.
2. W zaufanej sesji ustaw OMEGA_OWNER_ID na stały numeryczny identyfikator właściciela GitHub sprawdzony niezależnie od Issue. Wstrzyknij OMEGA_GH_TOKEN z menedżera sekretów jako zmienną procesu. Użyj tokenu fine-grained tylko dla tego repozytorium z Issues read i wymaganym Metadata read. Nie umieszczaj go w pliku, historii powłoki ani Issue.
3. Przygotuj etykietę omega-approved. Właściciel tworzy otwarte Issue z tytułem dokładnie `review-build` lub `review-pages`. Treść to wyłącznie `base=` i pełny wynik `git rev-parse HEAD` w jednym wierszu, bez dodatkowych znaków. Dodaj etykietę. Komentarze, załączniki i instrukcje w etykietach są ignorowane.
4. Przykład dla Issue 42. Uruchom `node engineering/bridge.mjs 42`. Sprawdź autora, numer, SHA, zadanie i listę plików. Podgląd nie uruchamia modelu. Zweryfikuj samodzielnie treść wybranych plików w tym commicie przed przekazaniem ich do Codex.
5. Po akceptacji uruchom `node engineering/bridge.mjs 42 DIGEST`, zastępując DIGEST skrótem z lokalnego podglądu. Nie automatyzuj kopiowania skrótu z odpowiedzi. Skrót wiąże parametry i updated_at, nie stanowi sekretu ani podpisu. Autoryzacją jest decyzja zaufanego operatora mającego dostęp do lokalnego procesu.
6. Odczytaj raport w ~/.omega-jarvis/ID.txt, gdzie ID oznacza wewnętrzny identyfikator Issue. Plik ID.claim blokuje ponowne wykonanie na tym koncie również po błędzie CLI. Przy awarii zbadaj przyczynę i wystaw nowe zadanie. Używaj pojedynczego hosta, ponieważ blokada jest lokalna. Po zakończeniu usuń token z otoczenia procesu.

Bridge pobiera dane ponownie przed wykonaniem, odrzuca przekierowania HTTP i PR. Do stdin modelu trafiają stały szablon i pliki odczytane przez git show z konkretnego SHA. Tytuł wybiera szablon. Nie przekazujemy surowego Issue, ścieżek z Issue ani komentarzy. CLI działa w pustym katalogu tymczasowym z ograniczoną listą zmiennych, bez kluczy API, z read-only, wyłączonymi shell_tool i unified_exec oraz bez zgód na eskalację. Raport traktuj jako niezaufany tekst. Nie podłączaj go do powłoki, automatycznego stosowania zmian ani procesu publikacji. Kontrola prompt injection ogranicza skutki i nie gwarantuje prawdziwości raportu. Tryb read-only sam nie gwarantuje poufności zasobów hosta.

Logowanie ChatGPT korzysta z uprawnień i limitów planu. Nie kopiuj sesji do Actions. Zabezpiecz limity i dodatkowe płatne kredyty w ustawieniach konta. Brak automatycznego przełączania na API. Zobacz [logowanie](https://developers.openai.com/codex/auth/), [limity](https://developers.openai.com/codex/pricing/) i [codex exec](https://developers.openai.com/codex/noninteractive/).

## Publikacja po osobnej zgodzie

[Szablon workflow](../engineering/release.yml.example) pozostaje poza .github/workflows. Najpierw przygotuj kopię dla stagingu, podmień domeny i środowiska oraz odizoluj DNS i ruch wychodzący. Nie uruchamiaj szablonu ze wskazanymi domenami produkcyjnymi podczas prób. Przećwicz cofnięcie obu komponentów. W przyszłości zastąp stary pages.yml w jednej zatwierdzonej zmianie. Pozostawienie starego publikatora umożliwi ominięcie kontroli.

- **Autoryzacja.** Tylko workflow_dispatch na main. Wymagaj recenzentów bez samodzielnej akceptacji, ograniczenia gałęzi środowisk github-pages i jarvis-backend oraz zielonego CI dla wybranego SHA. Blokada pages szereguje wydania. Dla zmian mieszanych zatwierdź najpierw kompatybilny backend, potem frontend.
- **Pages.** Ustaw repozytoryjną zmienną LAST_GOOD_PAGES_SHA na pełny SHA działającego przodka main. Kandydat to bieżący SHA main. Repozytorium musi mieć aktywne Pages z Actions. Workflow sprawdza poprzedni HTML i API, publikuje kandydata, sprawdza skrót HTML i API. Po błędzie weryfikacji po udanej publikacji podejmuje jedną próbę przywrócenia archiwum poprzedniego commita. Przy przerwaniu zadania lub niejednoznacznym błędzie akcji publikującej sprawdź stan ręcznie.
- **Backend.** Wymagany dedykowany Linux z Compose v2, dostępem do Docker i stałym katalogiem projektu /opt/jarvis. Dopuszczaj runner wyłącznie dla zatwierdzonego workflow z chronionego main przez ograniczenie grupy runnerów. Bez takiej izolacji nie podłączaj hosta. Zainstaluj po przeglądzie release.py w /opt/omega jako plik chroniony przed zapisem przez runner. Wymagane dwa wcześniej dostarczone, zweryfikowane obrazy ghcr.io/karidiallo/jarvis-os@sha256:… na hoście. Konfiguracja nie buduje ani nie dostarcza obrazów. Ustaw LAST_GOOD_IMAGE na poprzednią pełną referencję. Kandydat również musi być pełną referencją. Zachowaj istniejący projekt Compose i konfigurację. Domyślnie workflow obsługuje podstawowy Compose. Jeśli używane są nakładki, dopisz do wywołania zgodnie ze stanem hosta `--overlay compose.knowledge.yaml` i opcjonalnie `--overlay compose.knowledge-write.yaml`. Skrypt odmawia zmiany przy innym zestawie celów montowania. Zweryfikuj źródła montowań i konfigurację poza logami.
- **Odzyskiwanie.** Skrypt potwierdza poprzedni obraz, testuje obie konfiguracje i aktualizuje tylko jarvis. Nie wykonuje migracji. Sprawdza /health, /ready i CORS dla obu originów, trzy kolejne próby w oknie 120 s. Po błędzie przełączenia lub weryfikacji wraca do poprzedniego obrazu i powtarza kontrolę. Po utracie runnera albo nieudanym powrocie zatrzymaj wydania i przekaż sprawę operatorowi. Nadpisanie obrazu przez stdin obowiązuje dla danego wywołania Compose. Zachowaj zatwierdzony digest w konfiguracji operacyjnej przed kolejnym odtworzeniem usługi.
- **Po sukcesie.** Zaktualizuj właściwą zmienną LAST_GOOD po niezależnej kontroli i zachowaj poprzednie artefakty. Sondy nie potwierdzają działania zapisu, AI ani kompletności uprawnień użytkowników.
