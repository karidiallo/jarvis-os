# RC18 — Neural Voice

Baza produkcyjna RC17 to `940efacd1815557859c80a4a85757b65e5ad5747`. Wersja do przeglądu, bez publikacji. Poniższe zrzuty pochodzą z Chromium z kontem testowym i syntetycznym wejściem.

![Nasłuch na pulpicie](rc18/listening.png)
![Pierwsze zdanie w trakcie generowania](rc18/conversation.png)
<img src="rc18/mobile.png" width="300" alt="Rozmowa na telefonie">

## Obsługa

Kliknij Voice i zezwól na mikrofon. W ustawieniach wybierz język rozmowy i głosu. Padające po sobie wypowiedzi są automatycznie rozpoznawane i wysyłane do bieżącego czatu. Jeżeli w RC17 zapisano „Review before sending”, transkrypcja nadal czeka na zatwierdzenie. Odznacz tę opcję i włącz mikrofon, aby przejść na obsługę bez rąk. Po 120 s bezczynności włącz go ponownie. Przycisk kwadratu zatrzymuje odpowiedź i mikrofon. Wyjście przywraca pulpit. Ustawienia zawierają też Academy, testy urządzeń i opcjonalne rozpoznawanie przeglądarki.

## Mechanizm

- Płótno pulpitu #cube i ta sama pętla rysowania używają projekcji Orbital bez zapisu zmiany kształtu. Limit 30 kl./s, profil oszczędny i ograniczenie ruchu. Wejście steruje promieniem przez RMS, domyślne wyjście przez Web Audio AnalyserNode. Przy niestandardowym urządzeniu wyjściowym i głosie przeglądarki pozostaje animacja stanu bez analizy dźwięku.
- Zdarzenia SSE już docierały do czatu. RC17 czekał na koniec strumienia przed syntezą. Teraz kolejne zdania z tego samego strumienia trafiają do kolejki Piper. Odtwarzanie i generowanie tekstu nakładają się. Synteza kolejnego fragmentu czeka na poprzednie odtworzenie, więc możliwe są pauzy. Limit 16 fragmentów, heurystyka interpunkcji może rozdzielić skróty. Model zachowuje tryb i uprawnienia. Prośba o zwięzłość trafia tylko do promptu głosowego poza lekcjami.
- Worker zachowuje w pamięci Whisper i ostatni głos Piper. Opcjonalne engineMs mierzy obsługę wywołania w workerze wraz z VAD, kodowaniem lub inicjalizacją. Stary worker nadal działa. Ustawienia pokazują tylko czasy ostatniej tury w pamięci strony.
- HTTPS przesyła zamknięte wypowiedzi PCM. LiveKit również buforuje całą wypowiedź. Częściowe wyniki daje opcjonalne rozpoznawanie przeglądarki. Wielokrotne dekodowanie nakładających się okien Whisper zajmowałoby pojedynczy worker i wymagałoby uzgadniania hipotez. Bez zmian transportu, modeli ani kosztów.
- Domyślnie odrzucamy wejście podczas odtwarzania i przez 350 ms po nim. Przy słuchawkach można włączyć głosowe przerywanie przez cztery głośne ramki. AEC i próg RMS nie gwarantują odrzucenia echa z głośników. Przerwanie unieważnia turę, zatrzymuje audio, anuluje fetch i SSE. Już zlecona inferencja może jeszcze chwilę zajmować worker.

## Pomiary w izolacji

Chromium, lokalne API i SQLite, syntetyczny mikrofon z tym samym angielskim nagraniem Piper, Faster Whisper tiny INT8, Piper en-us-libritts-high, dwa wątki CPU. Do wygenerowania wejścia użyto tego samego workera, więc Piper był rozgrzany. Atrapa Hermes wysłała „The meeting starts tomorrow morning.”, po 2 s „Bring your notes.”. Jedna próba porównawcza na wersję, bez wniosków statystycznych. RC17 miał wyłączony przegląd i ten sam strumień testowy. Granice etapów w RC17 zarejestrowano obserwatorem zmian data-state. RC18 mierzy performance.now().

| Etap w ms | RC17 | RC18 |
|---|---:|---:|
| Od ostatniej głośnej ramki do wysłania | brak pomiaru | 453 |
| Żądanie STT | 1970 | 1030 |
| W tym worker Whisper | — | 982 |
| Czat do pierwszej delty | — | 79 |
| Pełny czat | 2066 | 2093 |
| Pierwszy WAV od zlecenia | — | 898 |
| W tym worker Piper | — | 821 |
| Od WAV do startu odtwarzania | — | 47 |
| Od rozpoczęcia STT do startu odtwarzania | 4856 | 2062 |
| Od ostatniej głośnej ramki do startu odtwarzania | — | 2515 |

Osobny test lokalnego LiveKit z tymi modelami dał 2552 ms i 2124 ms. WebRTC przenosiło PCM, odpowiedź audio wróciła przez API. Obie tury i anulowanie przeszły. Brak podstaw do zmiany domyślnego HTTPS.

Narzut żądań STT i TTS wyniósł 48 i 77 ms. Obejmuje serializację, API i transport lokalny. Log jarvis_chat_timing wskazał 10 ms przygotowania kontekstu, pierwszą deltę po 15 ms oraz zakończenie po 2020 ms od startu serwera. Druga tura RC18 osiągnęła 2140 ms do odtwarzania, następnie została przerwana. Zmienność STT wpływa na różnicę między wersjami. Start audio oznacza spełnienie obietnicy play(), bez pomiaru akustycznego. Nie mierzono produkcyjnego Hermes, sprzętu użytkowniczki, Chrome 116 ani fizycznego echa. Wynik nie wyjaśnia jeszcze zgłoszonych 30 s.

## Weryfikacja i wdrożenie po osobnej zgodzie

1. Uruchom scripts/check.py, testy serwera, engineering/ui.py, scripts/test-compat.py oraz scripts/test-rc17.py. Zmienna REAL_VOICE=1 wymaga lokalnego workera na 127.0.0.1:8787 z modelami RC17. VOICE_SHOTS wskazuje istniejący katalog zrzutów. Używaj wyłącznie izolowanych usług testowych.
2. Przed scaleniem sprawdź oba zadania CI, zachowaj artefakt Pages RC17 i identyfikator bieżącego obrazu voice. Potwierdź dostępność /ready oraz prywatnego /health z czterema głosami. Nie zmieniaj Supabase, Caddy, Compose, sekretów ani modeli.
3. Dla pełnych pomiarów przebuduj i wymień wyłącznie usługę voice z istniejącymi nakładkami i wolumenami. Sprawdź health i próbę STT/TTS na RC17. Przy braku gotowości przywróć poprzedni obraz i wstrzymaj publikację. API Node pozostaje zgodne.
4. Dopiero po akceptacji scal PR i śledź istniejący Publish JARVIS OS. Sprawdź na admin.sitewarrior.eu po zalogowaniu dwie tury w PL, EN, FR i ES, odmowę mikrofonu, Stop, wyjście i czat. Porównaj Last turn z jarvis_chat_timing bez eksportowania treści. Jeżeli pierwsza delta Hermes przekracza cel, sama kolejka Piper tego nie usunie.
5. Przy regresji wycofaj zmianę RC18 przez revert PR i istniejące Pages. W razie potrzeby przywróć poprzedni obraz voice bez usuwania wolumenów. Powtórz próbę na RC17. Nie cofaj danych kont ani historii.
