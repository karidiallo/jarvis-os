# RC41 — Adaptive Workspace / UGC Travel / ATTERAX

Punkt wyjścia `c7c8e3d72951be784a1e4f508bfd0425d516fd8b`. Gałąź robocza `codex/rc41-adaptive-ca9fce`.

## Zmiany

- `server/db.mjs`, `server/workspace-types.mjs`, `server/workspaces.mjs`, `supabase/004_rc41_ugc.sql` — cztery tabele, indeksy, konfiguracja typu na istniejącym ID, ścieżki GET i POST, powiązania z natywnymi zadaniami.
- `server/ugc.mjs` — siedem rodzajów rekordów, kontrola wersji, archiwizacja, historia i korekty, potwierdzanie udostępnienia propozycji, zmiana etapu, limity, potwierdzenia żądań i obsługa follow-upów. Brak mechanizmu wysyłki.
- `server/workforce.mjs`, `server/ugc-scout.mjs`, `server/bridge.mjs`, `.env.example` — kontekst UGC, zatwierdzanie misji, dzienny limit wyszukiwania, obsługa Brave i zapytań do JARVIS.
- `src/js/19-workspace-registry.js`, `src/js/07-app.js`, `src/js/13-shared-spaces.js` — grupy desktopu, wybór i zmiana typu, Next Actions, powrót do istniejących zadań i odczyt archiwum.
- `src/js/20-ugc.js`, `src/js/12-assistant.js` — Overview, Discovery, Properties, Outreach, Collaborations, Proposals, Content Studio, Travel Planner i AI Workforce. Formularze, ręczny import, filtry i eksport CSV.
- `src/js/11-entry.js`, `src/css/35-atterax-rc41.css`, `src/index.template.html`, `src/inline-manifest.json`, `index.html` — ATTERAX, style modułów i build przez `python scripts/build.py`. Bez zmian geometrii i przekazania canvasu.

## Konfiguracja na później

Przed uruchomieniem nowego backendu z PostgreSQL trzeba zastosować `supabase/004_rc41_ugc.sql`. Migracja nie została uruchomiona. Domyślne `JARVIS_UGC_SEARCH_ENABLED=false` oraz puste `JARVIS_BRAVE_SEARCH_API_KEY` pozostawiają dostępny import ręczny. Włączenie wymaga wartości `true` i klucza po stronie serwera. Dostęp do zespołu nadal zależy od istniejącego ustawienia team29.

## Ograniczenia

- API list stosuje kursor updated/id i limit 100. Filtrowanie po stronie serwera odbywa się w pamięci w granicach limitu przestrzeni. Dla globalnego sortowania osi czasu i kalendarza klient pobiera kolejne strony wybranego rodzaju. Podsumowania bridge zachowują limit 30 pozycji.
- Ręczne zatwierdzanie źródła należy do członka zespołu. Brave zwraca niezweryfikowane odnośniki. JACKIE tworzy szkic szablonowy. Integracja nie loguje się do poczty, nie wysyła wiadomości, nie wykonuje rezerwacji i nie produkuje PDF.
- Lokalna powłoka nie miała możliwości sklonowania GitHub. Źródła pobrano integracją GitHub, a build wykonano w katalogu tymczasowym na podstawie manifestu.
