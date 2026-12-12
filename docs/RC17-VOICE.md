# SARGULIS RC17 · Voice, initiative and Language Academy

Kandydat do przeglądu oparty na RC16 (7a2ffcd). Wymaga aktualizacji API przed publikacją interfejsu. Nie wymaga nowej tabeli. Zachowaj dotychczasowe nakładki Compose, sekrety, użytkowników, domeny i wolumeny. Nie uruchamiaj usług instalacyjnych ani synchronizacji Vault do testów.

## Korzystanie

W osobistym czacie otwórz Voice. Sprawdź Engine, wybierz wejście, uruchom Mic test (10 s) i Preview voice. Samo otwarcie okna nie włącza mikrofonu. Wskaźnik pokazuje amplitudę, a kostka jest elementem wizualnym interfejsu czatu. Domyślna kontrola transkrypcji zatrzymuje mikrofon po rozpoznaniu. Wyłącz ją świadomie, aby prowadzić kolejne tury bez klikania. Interrupt anuluje generowanie lub odtwarzanie. Automatyczne przerwanie głosem wymaga aktywnego mikrofonu i osobnej zgody. Użyj słuchawek. Bramka amplitudy może reagować na szum lub echo. Cisza przez dwie minuty wyłącza wejście. Po wygaśnięciu pokoju uruchom je ponownie.

Wybór głosu jest odrębny dla każdego języka. Zestaw testowy zawiera po jednym modelu na język. PL, EN-US, EN-GB, FR i ES kierują do odpowiedniego języka Whisper. Obie odmiany angielskiego mają w tym zestawie ten sam głos amerykański. Dodanie głosów wymaga dopuszczonych modeli w plikach o nazwach rozpoczynających się kodem języka i łącznikiem. Selektor języka sterowania tłumaczy główne przyciski. Pozostałe opisy i część alertów są po angielsku.

Opcjonalne przyciski przeglądarkowe uruchamiają pojedynczą operację Web Speech po wyraźnym wyborze. Dostawca przeglądarki może otrzymać dźwięk lub tekst. Brak automatycznego przełączania na usługi zewnętrzne. Tekst działa bez procesu głosowego. Nowy tor korzysta z istniejącego strumienia Hermes i jego limitów, pamięci, uprawnień, projektów i zatwierdzeń. Przerwanie nie cofa zapisanego tekstu ani wykonanej wcześniej pracy. Status odtwarzania jest odrębny od treści pełnej odpowiedzi. Po anulowaniu serwer może dokończyć bieżącą inferencję lokalną, klient odrzuca spóźniony wynik.

## Kontrakty

- AudioTransportProvider w src/js/18-voice.js i server/voice.mjs używa POST /api/voice/open, room, stt, tts i close. Wymaga sesji, zaufanego Origin i X-Jarvis-Account. Identyfikator sesji jest losowy, ważny 10 minut i wiązany na serwerze z kontem. Kolejny numer żądania musi rosnąć. Maksymalnie 64 sesje procesu. Wymagany jeden proces API lub przywiązanie sesji do instancji.
- LiveKit używa krótkich JWT HS256 (60 s na wejście, losowy pokój, tylko dane). Klucze administracyjne pozostają na serwerze. Browser SDK 2.26.3 jest podawany z zależności npm przez API i sprawdzany przez SRI. Python RTC 1.3.0 uruchamia ograniczonego uczestnika worker na maksymalnie 300 s, do czterech pokoi. Uczestnik browser wysyła uporządkowane pakiety PCM do 12 kB przez niezawodny kanał danych WebRTC. Wynik wraca na temat result z numerem tury. Nie ma ścieżki RTP, natywnej transkrypcji strumieniowej ani LiveKit Inference. Alternatywny transport przesyła tę samą turę jako base64 przez HTTPS. Po błędzie WebRTC można ręcznie wybrać HTTPS. Bez skonfigurowanego adresu LiveKit używany jest HTTPS.
- SpeechRecognitionProvider przyjmuje mono signed PCM16 LE, 16 kHz, do 30 sekund (klient ogranicza do około 25 s). Zwraca tekst końcowy, język i prawdopodobieństwo języka, które nie mierzy jakości transkrypcji. VoiceActivityDetector stosuje bramkę RMS i około 640 ms ciszy w kliencie, następnie Silero VAD v6 w procesie roboczym i filtry Whisper. Własny próg serwera przez VAD_THRESHOLD. Obsługiwane dodatkowe języki modelu można dodać w VOICE_LANGS i na liście languages klienta.
- SpeechSynthesisProvider przyjmuje tekst do 280 znaków, nazwę dozwolonego głosu i tempo 0,65–1,6. Piper generuje WAV w pamięci, maksymalnie 2 MB. Odtwarzanie kolejnych fragmentów po pełnej odpowiedzi Hermes, maksymalnie 16 fragmentów. Normalizacja dat ISO, podstawowych czasów, kilku symboli, skrótów i walut jest częściowa. Liczby czyta również mechanizm językowy Pipera. Nie ma klonowania, oceny emocji ani gwarancji konkretnej wymowy.
- VoiceSessionManager w createVoice17 zarządza stanami, odłączaniem, identyfikatorem generacji i limitem czasu. ConversationEngine korzysta z send w 12-assistant.js. VoiceSettingsManager zapisuje jarvis-voice17 w istniejącym prywatnym snapshocie z kontrolą rewizji. Surowe audio nie jest zapisywane. Transkrypcja po wysłaniu staje się częścią historii. Ochrona dostępu opiera się na zalogowanym koncie, nie na brzmieniu głosu.

## Inicjatywa

Włącz poziom 1–4, wybierz strefę IANA, godziny, kategorie i limity. Identyczne granice ciszy wyłączają okno ciszy. Poziom 0 jest domyślny. Check now sprawdza realne zdarzenia. Wybierz Enable spoken alerts i odsłuchaj próbkę, aby zezwolić na mowę w aktualnie otwartym panelu. Brak zgody, zamknięty panel lub błąd audio pozostawiają powiadomienie tekstowe. Mikrofon nie jest wymagany. Nie ma gwarancji działania w tle, po zamknięciu, uśpieniu lub zablokowaniu urządzenia.

POST /api/initiative odczytuje stan zalogowanego użytkownika. Widoczna karta odpytuje serwer co 45 s. Detekcja nie wywołuje modelu. Poziom 1 obejmuje własne przypomnienie i bliskie spotkanie, 2 dodaje kalendarz, zadania, cele, Focus, poranny i wieczorny przegląd oraz opcjonalną lekcję, 3 dodaje blokady i powtórki, 4 dodaje wyzwanie. Planowane przeglądy mają godzinne okno, aby tolerować opóźnienie karty. Nieistniejąca godzina lokalna może zostać pominięta, powtórzona ma ten sam klucz dnia. Dane są filtrowane do zakresu osobistego. Focus, DND, cisza, zajęta rozmowa, cooldown i limit dzienny blokują nowe dostawy.

ProactiveSpeechController przydziela jedną pozycję według priorytetu. Deterministyczny klucz konta, rekordu i dnia, losowa dzierżawa 90 s oraz atomowe porównanie poprzedniej wartości w storage oddzielają karty. Statusy QUEUED, DELIVERED, ACKNOWLEDGED, DISMISSED i DEFERRED są utrwalane w initiative17. Odroczenie trwa 10 minut pod warunkiem dalszej aktualności zdarzenia. Historia zawiera metadane do 512 wpisów, przy kolejnym zapisie usuwa rekordy starsze niż osiem dni. Nie ma stale pracującego planisty, Web Push ani gwarancji dokładnie jednej dostawy po awarii przed potwierdzeniem.

## Akademia

Wybierz francuski lub hiszpański. Presety Kari i Adi są opcjonalne. Poziom A1–C2, cele, czas, preferencje korekty i tryb są wskazówkami do osobnej rozmowy Hermes dla każdego języka. Brak automatycznego certyfikowania. Kontekst academy- pomija prywatne wyszukiwanie i nie trafia do zwykłych podpowiedzi kontynuacji. Zakończenie ćwiczenia wymaga samooceny. Dwie trudne próby z trzech upraszczają następne zadanie, trzy łatwe podnoszą poziom złożoności instrukcji.

Własne fiszki zawierają wyrażenie, znaczenie i przykład. Reveal odsłania odpowiedź. Algorytm autorski, bez zewnętrznej biblioteki. Again oznacza 10 minut i błąd, Hard mnoży poprzedni odstęp przez 1,2 z zaokrągleniem w dół i minimum jednego dnia, Good daje kolejno 1 dzień, 6 dni i mnożnik 2,5. Maksimum 365 dni, dzień powtórki trwa 24 h. Zachowywanych jest do 300 fiszek, 60 ocen na fiszkę i 150 samoocen. Mastered oznacza odstęp od 21 dni. Listen i Repeat aloud porównują słowa transkrypcji z wzorcem według pozycji. Nie stanowi to oceny akcentu ani fonemów. Przesunięcie słowa może powodować kolejne różnice.

## Przygotowanie poza produkcją

Linux x86-64, Python 3.12, Node zgodny z package.json. Modele trzymaj poza repozytorium i kontekstem budowania. Wymagane osobne zatwierdzenie praw do konkretnego wdrożenia. W pustym katalogu modeli wykonaj poniższe polecenia z REPO wskazującym checkout. Katalog konwertera i środowisko procesu muszą być oddzielne.

```bash
set -eu
python3 -m venv ../convert-env
../convert-env/bin/pip install torch==2.8.0+cpu --index-url https://download.pytorch.org/whl/cpu
../convert-env/bin/pip install transformers==4.57.3 ctranslate2==4.6.3 tokenizers==0.22.2
curl -fLSs https://openaipublic.azureedge.net/main/whisper/models/65147644a518d12f04e32d6f3b26facc3f8dd46e5390956a9424a650c0ce22b9/tiny.pt -o tiny.pt
curl -fLSs https://raw.githubusercontent.com/openai/whisper/v20250625/whisper/assets/multilingual.tiktoken -o vocab
HF_HUB_OFFLINE=1 OMP_NUM_THREADS=2 ../convert-env/bin/python "$REPO/voice/convert_tiny.py"
python3 "$REPO/voice/models.py"
python3 -m venv ../speech-env
../speech-env/bin/pip install --only-binary=:all: -r "$REPO/voice/requirements.txt"
MODEL_DIR="$PWD" ../speech-env/bin/python "$REPO/voice/benchmark.py"
MODEL_DIR="$PWD" ../speech-env/bin/python "$REPO/voice/worker.py"
```

Konwerter przed wczytaniem sprawdza SHA-256 checkpointu OpenAI i słownika, następnie stosuje ścisłe ładowanie wag. W Cloud użyto kopii tiny.pt z publicznego repozytorium anruijie749-alt/whisper-tiny-model, pliku models_tiny.pt o identycznej sumie z [OpenAI](https://github.com/openai/whisper/blob/v20250625/whisper/__init__.py). Obsługiwany jest też lokalny katalog zgodnego modelu CTranslate2 przez WHISPER_MODEL. Skrypt głosów sprawdza przypięte sumy pobranych archiwów przed odczytem i zachowuje karty modeli. Zadbaj o prawa odczytu dla UID 65534 w kontenerze. Nie udostępniaj portu 8787 poza sieć prywatną. Nie włączaj debugowania treści, nagłówków autoryzacji ani parametrów sygnalizacji.

W katalogu repozytorium zainstaluj zależności przez npm install --ignore-scripts --no-package-lock --no-audit --no-fund. Dla lokalnej aplikacji ustaw JARVIS_VOICE_URL=http://127.0.0.1:8787 i użyj istniejącego konta testowego. Test CI uruchamia własną atrapę na wolnym porcie 8787. Przy działającym procesie rzeczywistym użyj REAL_VOICE=1 oraz CHROMIUM_PATH=/usr/bin/chromium dla python3 scripts/test-rc17.py. Dodanie TEST_LIVEKIT=1 wymaga izolowanego lokalnego serwera na 127.0.0.1:7880 z kluczem fixture i wyłącznie syntetycznym sekretem z testu oraz LIVEKIT_INTERNAL_URL=ws://127.0.0.1:7880 po stronie workera. Nigdy nie używaj tych wartości poza testem. Ustaw RTC node_ip na 127.0.0.1 i enable_loopback_candidate na true dla testu. Worker i browser testowy muszą mieć bezpośrednią łączność na loopback.

## Wymagania ewentualnego wdrożenia po osobnej zgodzie

1. Zweryfikuj karty modeli, warunki licencji, zasoby oraz kopię zapasową. Utrzymaj istniejącą konfigurację TLS i logowania. Dodaj compose.voice.yaml do używanych nakładek, ustaw JARVIS_MODEL_DIR na bezwzględną ścieżkę. API musi mieć zainstalowany livekit-client z package.json. Worker ma limit 2 CPU, 2 GiB i pojedynczą inferencję, drugi równoczesny wniosek otrzyma odmowę. Większy model wymaga ponownego pomiaru. Sprawdzenie /health bada obecność plików. Wykonaj też próbę rzeczywistej inferencji.
2. Bez profilu rtc działa prywatny worker i transport HTTPS. Dla LiveKit włącz profil rtc po przygotowaniu prywatnego pliku JARVIS_LIVEKIT_CONFIG. Użyj niezależnego losowego klucza i sekretu minimum 32 znaki w konfiguracji LiveKit i wyłącznie na backendzie jako LIVEKIT_API_KEY oraz LIVEKIT_API_SECRET. Ustaw LIVEKIT_PUBLIC_URL=wss://voice.sitewarrior.eu po stronie API, LIVEKIT_INTERNAL_URL=ws://livekit:7880 po stronie workera. Nazwa publiczna jest proponowana i wymaga oddzielnej konfiguracji DNS, TLS i akceptacji. Zmiana hosta wymaga dopasowania listy w server/voice.mjs i CSP.
3. Nakładka nie otwiera portów. Zapewnij reverse proxy HTTPS/WSS 443 do sygnalizacji 7880, bez logowania zapytań z tokenami. Zaprojektuj osiągalne kandydaty ICE dla klientów i izolowanej sieci workera. Zgodnie z [konfiguracją LiveKit 1.14.0](https://github.com/livekit/livekit/blob/v1.14.0/config-sample.yaml) przewidź ICE/TCP 7881 oraz UDP 50000–60000 albo osobny mux UDP 7882 bez zakresu. Za restrykcyjnymi NAT rozważ TURN/UDP 3478 i TURN/TLS 5349 lub dedykowany 443 z własnym certyfikatem. Skonfiguruj własne STUN/TURN i zweryfikuj trasę, reguły firewalla, limity danych i brak ekspozycji workera. [Dokumentacja portów](https://docs.livekit.io/home/self-hosting/ports-firewall/). Nie wdrażano ani nie testowano publicznej konfiguracji ICE/TURN.
4. Najpierw przetestuj nowe API w izolacji, uwzględniając starszy frontend, następnie UI. Po akceptacji wydania osobno zaplanuj aktualizację API przed publikacją Pages. Rollback do 7a2ffcd przywraca RC16. Najpierw wycofaj frontend i zatrzymaj sesje głosowe, następnie opcjonalne usługi i API. Nie usuwaj storage ani wolumenów.

## Licencje i pomiary

OpenAI Whisper (kod i wagi), Faster Whisper, CTranslate2, Silero VAD i ONNX Runtime mają licencje MIT. LiveKit Server, klient, Python RTC i Transformers używają Apache-2.0, PyTorch BSD-3-Clause. Piper 1.3.0 jest GPL-3.0-or-later i korzysta z eSpeak NG. Przy dystrybucji zapewnij wymagane informacje i odpowiednie źródła. [Archiwa Piper v0.0.2](https://github.com/rhasspy/piper/releases/tag/v0.0.2) podają CC BY 4.0 dla zbiorów LibriTTS (Zen i in., OpenSLR 60), MLS (Pratap i in., OpenSLR 94, PL 6892 oraz ES 10246) i SIWIS (University of Edinburgh). Karty opisują zbiory, a prawa do wynikowych wag i głosów wymagają niezależnego potwierdzenia. SIWIS wskazuje dostrojenie z Ryan, którego karta wskazuje ograniczenie NC-SA dla danych. Nie zakładaj uprawnień komercyjnych. Żadnych wag ani nagrań w repozytorium.

Cloud, CPU, dwa wątki, dwie krótkie syntetyczne wypowiedzi na język w tej samej sesji benchmarku. Druga próba w sekundach, STT liczone po zebraniu całej tury.

| Język | Piper | STT z VAD |
|---|---:|---:|
| EN | 0,853 | 0,407 |
| PL | 0,179 | 0,578 |
| FR | 0,105 | 0,363 |
| ES | 0,251 | 0,505 |

Szczyt RSS procesu benchmarku 634,1 MiB. Czas CPU drugich prób 1,18–2,70 s na syntezę i transkrypcję. Jedna próba Chromium z LiveKit, sztucznym mikrofonem Piper i symulowanym Hermesem dała 5,24 s do transkrypcji od kliknięcia, 0,28 s do odpowiedzi tekstowej po transkrypcji, 6,37 s łącznie do odtwarzania i 0,083 s dla kliknięcia przerwania. To nie jest pomiar opóźnienia produkcyjnego Hermesa ani rzeczywistego zaniku sygnału na głośniku. Tiny popełniał błędy również w krótkich zdaniach, szczególnie PL i ES. Piper zgłosił brak symbolu fonetycznego dla FR. Wymagana ocena odsłuchowa na rzeczywistych urządzeniach.

Odłożono Kokoro (dodatkowy koszt pamięci i weryfikacja głosów), wymuszone dopasowanie fonemów, pełną lokalizację, niezależny harmonogram w tle, automatyczną ocenę błędów gramatycznych i testy jakości w realnym hałasie. Nie ma obowiązkowych usług płatnych. Pozostają koszty VPS, ruchu i istniejącego Hermesa.
