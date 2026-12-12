# SARGULIS RC16 · Personal Command Center

Wersja robocza 1.13.18-rc.16 rozwija RC15 z c73be8e. Wejdź w Today na pulpicie osobistym. Zmiana daty aktualizuje przegląd. Sekcja centrum obejmuje rekordy osobiste. Filtr Workspace dotyczy dotychczasowego planera poniżej.

## Praca z planem

- W zadaniu ustaw priorytet, czas w minutach i datę. W More details wpisz następny krok i opcjonalnie wybierz jedno zadanie poprzedzające. Edytor wyklucza zależności cykliczne. Brakująca zależność wymaga ponownego wyboru lub usunięcia. Blokada dotyczy sugestii, bloków i uruchamiania skupienia z centrum. Nadal można ręcznie oznaczyć zadanie jako wykonane.
- Termin zadania uwzględnia najbliższy otwarty kamień milowy powiązanego celu i terminy zadań zależnych. Pierwszeństwo mają zaległości, potem terminy wybranego dnia i zaplanowane zadania. W grupie liczy się gotowość, termin i priorytet. Rekomendacja preferuje pracę mieszczącą się w wolnym czasie. Rekomendacja pomija zadania oczekujące. Cele korzystają z istniejących kamieni milowych i trybu liczbowego.
- Proponowana godzina to pierwsze wolne miejsce między 09 i 18 czasu lokalnego. Brak dodatniej estymacji albo końca wydarzenia oznacza 30 minut. Block time zatwierdza jeden blok na zadanie w danym dniu. Możesz zmienić godzinę. Kolidujące zapisy, nieistniejące godziny i bloki przechodzące przez zmianę czasu są odrzucane. Harmonogram używa lokalnej godziny zegarowej. Zmiana długości lub dodanie wydarzenia później może wywołać ostrzeżenie Conflict. Bloki są widoczne w Today. Usunięcie bloku pozostawia zadanie w planie.
- Focus uruchamia pojedynczy licznik 25 minut. Finish zapisuje sesję od jednej sekundy. Historia obejmuje ostatnich 500 sesji, z czego panel pokazuje pięć ostatnich z wybranego dnia. Dzień wynika z chwili zakończenia. Start, pauza, wznowienie i zakończenie inicjują zapis na koncie. Po synchronizacji można zamknąć przeglądarkę. Po powrocie licznik uwzględnia czas poza aplikacją. Jeżeli upłynęło 25 minut pracy, sesja trafia do historii z datą faktycznego końca według lokalnej strefy urządzenia. Pauza nie zużywa czasu. Powtórne rozliczenie blokuje identyfikator sesji oraz kontrola rewizji snapshotu. Przy błędzie zapisu użyj ponowienia przed zamknięciem strony.
- Nawyk może powtarzać się codziennie lub od poniedziałku do piątku. Statystyka obejmuje siedem dni do wskazanej daty włącznie i zlicza także obowiązki domowe oraz zadania cykliczne.
- Review plan with AI jest dostępne przy aktywnym asystencie. Przed wysłaniem sprawdź szkic w czacie. Zawiera do 12 zadań, 16 wpisów harmonogramu i 6 celów. Po wysłaniu działa standardowy dobór zatwierdzonej pamięci i kontekstu RC15. Odpowiedź nie modyfikuje planu automatycznie.

## Dane i weryfikacja

Nowe pola opcjonalne w prywatnym snapshocie to next16, after16 i blocks16 w zadaniach, schedule16 w rutynach oraz dailyOS4.focus16 i dailyOS4.focusHistory16. Bez zmian API i migracji SQL. Powrót do interfejsu RC15 ukrywa nowe funkcje. Przed powrotem zachowaj eksport danych.

Uruchom python3 scripts/check.py i CHROMIUM_PATH=/usr/bin/chromium python3 engineering/ui.py. Test scripts/test-rc16.py korzysta z syntetycznego konta i atrapy API. Sprawdza zależności, zatwierdzenie i konflikt bloków, sesję skupienia, nawyk, zapis snapshotu oraz szkic czatu.

Test scripts/test-compat.py uruchamia lokalny serwer SQLite i dwie niezależne sesje kont. Sprawdza też wznowienie po restarcie Chromium i jednokrotny zapis po upływie czasu. Test mobilny obejmuje niedzielę zmiany czasu w Los Angeles, konflikty, zależności celu, powtarzalność i postęp.
