# Zuhause – Hinweise für Claude Code

Gemeinsame Haushalts-App für zwei Personen (PWA). Sprache der Oberfläche und Kommentare: Deutsch.

## Aufbau

- `docs/` – die App (statisch, **kein Build-Schritt**, wird von GitHub Pages aus `/docs` ausgeliefert)
  - `index.html`, `manifest.webmanifest`, `sw.js` (Service Worker: Offline-Cache, Push-Empfang)
  - `config.js` – öffentliche Einstellungen (Supabase-URL, Publishable Key, VAPID Public Key). Leer = Demo-Modus.
  - `js/app.js` – Start, Anmeldung, Haushalt anlegen/beitreten, Tabs, Routing (`#/einkauf`, `#/reisen?watch=ID`, `#/mehr`)
  - `js/ui.js` – DOM-Helfer `h()`, `icon()`, `toast()`, `openSheet()`, `confirmDialog()`, Formatierung, `store` (localStorage)
  - `js/backend.js` – `SupabaseBackend` und `DemoBackend` mit gleicher Schnittstelle (`select/insert/upsert/update/remove/subscribe/rpc`, Auth, Haushalt)
  - `js/sync.js` – `SyncedCollection`: lokale Kopie einer Haushalts-Tabelle, optimistische Änderungen, Offline-Warteschlange (localStorage), Realtime
  - `js/push.js` – Push-Abo (VAPID), App-Badge; `js/install.js` – Installieren-Knopf / Anleitung
  - `js/modules/index.js` – **Liste der Tabs**. Neues Modul = Ordner + eine Zeile hier. Vorlage: `js/modules/vorlage/`
  - `js/modules/shopping/` – Einkaufsliste: `shopping.js` (Oberfläche), `catalog.js` (~1.200 Artikel als Textzeilen `Name|Emoji|Abteilung|Suchbegriffe`, `#` = Überschrift; jeder Name/Suchbegriff nur einmal; `resolveItem`: exakt → Produkt vor Sorte („Pizza Salami“) → Wortendung ab 4 Buchstaben, `NO_SUFFIX` für Fehlgriffe; `parseEntry` mit Rezept-Einheiten), `bulk.js` (Rezept/Liste/Sprache → Einträge, Spracherkennung), `trip.js` (Einkaufsmodus: `learnOrder`, Wake Lock, Liste als Text, `shareText`)
  - `js/modules/travel/` – Preiswächter: `travel.js` (Karten, Archiv), `common.js` (Arten, Quellen, Untertitel, Google-Einschätzung, Ziele), `form.js` (Formular, Schnellwahl der Heimatflughäfen), `airports.js` (`HOME_AIRPORTS` = MUC, STR, FMM, FDH; `placeLabel`: ab 3 Codes kurz „MUC/STR/FMM/FDH“), `detail.js` (Detailansicht mit Verlauf); `js/modules/settings/` – „Mehr“ (u. a. Wochenrückblick-Schalter)
  - `js/modules/kitchen/` – Küche (v1.5): `kitchen.js` (Unter-Tabs Rezepte | Plan | Vorrat | Ernährung, `k`-Objekt mit Collections, `toShopping`, `logFood`, `logRecipe`), `recipes.js` (Liste, Ansicht, Editor, Link-Import über `backend.importRecipe`), `plan.js`, `pantry.js`, `nutrition.js` (Tagebuch `food_log` nur eigene Zeilen, Ziele in `user_settings.settings.goals`, Open Food Facts), `ingredients.js` (Zutatenzeile → Menge/Einheit/Gramm, Skalieren, Zusammenfassen), `foods.js` (BLS 4.0 aus `docs/data/foods.json`, lazy; `PREFER`-Tabelle Zutat → BLS-Code, `matchFood`, `searchFoods`, `recipeNutrition`), `common.js`
  - Übergabe Küche → Einkauf: `ctx.handoff.set('shopping:bulk', {text,title,source})` + `#/einkauf?bulk=1` → `openBulk` (Vorrat abgewählt). Gemeinsame Tabellen über `ctx.collection(table)` (eine `SyncedCollection` pro Tabelle für alle Module). Android-Teilen: `share_target` im Manifest → `app.js` liest `share_url/share_text` → `#/kueche?share=1` bzw. `#/einkauf?share=1` (Daten in `sessionStorage['zuhause:share']`)
  - `js/modules/wir/` – „Wir“ (v1.7): `calendar.js` (Monatsraster, Serien über `series_id`, Foto-/Listen-Import, Erinnerungs-Schalter in `user_settings.settings.push.muell`/`termine`), `ocr.js` (Tesseract.js von jsdelivr, im Browser; `parseWastePlan` = Listenform oder `parseGridPlan` = Monatsspalten mit Kürzeln, Monat über Wochentag erraten; Testhaken `window.__ZUHAUSE_OCR_MOCK`), `costs.js` (`cost_items`, Split/Kontostand in `households.settings.cost`, reine Rechenfunktionen `projection`/`advice`), `dates.js` + `date-ideas.js` (Ideen-Katalog, `pickWeek` deterministisch je KW, Open-Meteo-Wetter, `date_log`, `date_events` vom Worker; Wohnort in `households.settings.dates`)
  - Worker `src/wir.mjs`: Müll-Erinnerung am Vorabend (Berlin 18–22 Uhr, Merker `remind:<user>:<tag>`), montags `google_events` je Haushalt → `date_events` und Push (`push.dates`), Merker `dates:<haushalt>:<KW>`
  - `js/modules/travel/guide.js` – Reiseziel-Guide: Wikidata-Suche, SPARQL `wikibase:around` + `P31` in festen Klassenlisten, sortiert nach `wikibase:sitelinks`; Overpass für Wanderwege; Wikipedia-REST-Kurztext; Cache 7 Tage in localStorage; Plan in `trip_spots` (`day`, `position`), `splitIntoDays` (k-means), `mapsLinks` (max. 5 Orte je Link); Leaflet von cdnjs, nur wenn erreichbar
  - `supabase/functions/recipe-import/index.ts` – Edge Function (JSON-LD `Recipe` parsen, SSRF-Schutz, 10 s, 3 MB). Node-Test: `dev-tests` (Datei als .mjs importierbar)
  - `vendor/supabase.js` – gebündeltes supabase-js 2.120.1 (ESM). Neu bauen: `npx esbuild` mit `export { createClient } from "@supabase/supabase-js"`, `--bundle --format=esm --minify`.
- `supabase/schema.sql` – komplette Datenbank inkl. Row Level Security, idempotent (mehrfach ausführbar)
- `worker/` – Node-Job für GitHub Actions: `src/run.mjs` (Ablauf, Budget, Cache), `src/serpapi.mjs` (SerpApi-Aufruf, Fehler, Helfer), `src/sources/*.mjs` (je Preisquelle: Parameter bauen + Antwort auswerten; Register in `sources/index.mjs`), `src/evaluate.mjs` (Entscheidungen, Texte), `src/push.mjs` (web-push). Tests: `npm test` (node:test, ohne Netz, Fixtures in `test/fixtures/`)
- Quellen eines Wächters stehen in `params.sources` (z. B. `["google_flights","skyscanner"]`); Ergebnis je Quelle in `last_result.sources`, das günstigste in `last_result.title/detail/link/source/via`, Googles Flug-Einschätzung in `last_result.insight` (`{level: low|typical|high, low, high}`), Ziele von „Überall hin“ in `last_result.destinations`. Jede SerpApi-Anfrage läuft über `ctx.call` (zählt das Budget). Skyscanner-Orts-IDs und der Merker „Wochenrückblick schon gesendet“ (`digest:<haushalt>:<KW>`) liegen in der Tabelle `provider_cache` (nur service_role).
- Wächter-Arten (`kind`): `flight`, `explore` („Überall hin“, Quelle `google_explore` = SerpApi `google_travel_explore`), `hotel`, `rental`, `villa`. Filter in `params`: Flug `out_from/out_to/back_from/back_to` (volle Stunden, 0–24), `max_hours`; Unterkunft `pool`, `aircon`, `free_cancel`; Explore `from`, `ym`, `month`, `until` (Ablaufdatum), `duration` (weekend|week|two_weeks), `interest`, `stops`, `max_hours`; alle: `alert_low` (Tiefstpreis-Alarm). Filter, die eine Quelle nicht als Parameter kennt, werden in deren Parser auf die Antwort angewendet.
- Einkaufsliste: `shopping_items.added_by` (wer eingetragen hat, für Initiale und „neu“), `buy_count` (für „Oft gekauft“); `shopping_lists.shopper_name/shopping_since` (Einkaufsmodus läuft), `learn_order`. Haushalts-Einstellungen in `households.settings` (jsonb, z. B. `weekly_digest`).
- `.github/workflows/preiswaechter.yml` – alle 3 Std. + manuell; Secrets: SUPABASE_URL, SUPABASE_SECRET_KEY, SERPAPI_KEY, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY

## Design (v1.6)

- `docs/css/app.css` ist ein durchgängiges Designsystem (Abschnitte 1–10 oben in der Datei). Farben, Schatten, Rundungen und Bewegung nur über die Tokens in `:root` (Hell/Dunkel). Schrift: Plus Jakarta Sans (variabel, `docs/fonts/`, OFL).
- Jeder Bereich hat eine Stimmungsfarbe: `.shell[data-active="…"]` setzt `--aura-*` (Lichtschein oben, `.aurora`) und `--section` (Unterzeile `.eyebrow`, aus `tagline` in `modules/index.js`). Aktionen bleiben im Marken-Grün (`--brand-grad`).
- Einkaufskacheln bekommen ihren Farbton über `data-cat` (Hue `--h` je Abteilung).

## Regeln

- Jede Haushalts-Tabelle hat `household_id` und RLS mit `public.is_member(household_id)`. Neue Tabellen nach demselben Muster anlegen, `grant` für `authenticated` ergänzen und bei Bedarf zur Publication `supabase_realtime` hinzufügen (siehe Ende von schema.sql). Tabellen, die über `SyncedCollection` laufen, brauchen `id uuid`, `created_at`, `updated_at`.
- Nutzer-/Fremddaten nie per `innerHTML` einsetzen – immer `h()` mit `text:`. `html:` nur für eigene feste Strings (Icons).
- Nach Änderungen an Dateien in `docs/`: `VERSION` in `docs/sw.js` hochzählen; neue Dateien optional in `SHELL` eintragen (sonst werden sie beim ersten Laden gecacht).
- Neue Spalten/Tabellen: in `schema.sql` sowohl im `create table` als auch als `alter table … add column if not exists` (für bestehende Datenbanken) ergänzen und `schema_version()` in `schema.sql` **und** `SCHEMA_VERSION` in `docs/js/backend.js` hochzählen – dann zeigt die App bei alten Datenbanken „Datenbank-Update nötig“.
- Neue Felder auch im Demo-Datenbestand (`demoSeed` in `backend.js`) ergänzen und dann `DEMO_KEY` hochzählen.
- Keine Geheimnisse in `docs/` (öffentlich!). Secret Key und VAPID Private Key nur in GitHub Secrets.
- Testen: `cd docs && python3 -m http.server` (Demo-Modus), `cd worker && npm test`.
- Preise: Flug = Gesamtpreis aller Reisenden; Unterkünfte = Gesamtpreis des Aufenthalts. Alle Quellen mit deutschem Markt (Google: `gl=de` + `geo_search`, Skyscanner: `gl=de`, Airbnb: `airbnb.de`). Booking.com wird absichtlich nicht direkt abgefragt (SerpApi kann das Land für Booking nicht festlegen) – Google Hotels liefert Booking-Preise für Deutschland und das günstigste Portal (`via`). Budget: 250 SerpApi-Suchen/Monat, 1 Suche je Quelle und Prüfung; Limit im Worker 240 (`MONTHLY_SEARCH_LIMIT`). Neue Quelle in App (`SOURCES` in `travel/common.js`) und Worker (`sources/index.mjs`) eintragen. Mehrere Abflughäfen: Google Flights/Explore bekommen alle als Komma-Liste (1 Suche), Skyscanner nimmt pro Prüfung eine Kombination (`pickRoute`, reihum nach `check_every_hours`).

## Geld (v1.8)

- `docs/js/modules/geld/`: `geld.js` (Tabs Konto | Sparen | Steuer), Konto = `costsView` aus `wir/costs.js` (ein `g`-Objekt mit `ctx`, `costs`).
- `calc.js`: reine Rechner (sparplan, monthlyNeeded, monthsToGoal, avZulage, goalStatus) – Tests `dev-tests/js/geld-test.mjs`.
- `tax-rules.js`: Profile, Kategorien (what/how/wiso/fields/calc), Sätze je Jahr (Pendler, Homeoffice, Pauschbetrag), `summarize`. Bei neuen Steuerjahren hier die Sätze ergänzen.
- Tabellen (schema_version 17): `tax_items` (nur eigene Zeilen, wie food_log), `savings_goals` (Haushalt; owner_id null = gemeinsam, history = [{d, v}]).
- Profil je Jahr in `user_settings.settings.tax.profiles[jahr]`.
