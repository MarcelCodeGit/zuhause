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
  - `js/modules/kitchen/` – Küche (v1.5): `kitchen.js` (Unter-Tabs Rezepte | Ideen | Plan | Vorrat | Ernährung, `k`-Objekt mit Collections, `toShopping`, `logFood`, `logRecipe`), `recipes.js` (Liste, Ansicht, Editor, Link-Import über `backend.importRecipe`), `plan.js`, `pantry.js`, `nutrition.js` (Tagebuch `food_log` nur eigene Zeilen, Ziele in `user_settings.settings.goals`, Open Food Facts), `ingredients.js` (Zutatenzeile → Menge/Einheit/Gramm, Skalieren, Zusammenfassen), `foods.js` (BLS 4.0 aus `docs/data/foods.json`, lazy; `PREFER`-Tabelle Zutat → BLS-Code, `matchFood`, `searchFoods`, `recipeNutrition`), `common.js`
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
- **3.6 Wie viel kommt zurück?**
  - Lohn = Zeile in `tax_items` mit `category: 'lohn'`, `meta: { art: 'lstb'|'slip', von, bis, einzel, hoch, brutto, lst, soli, kist, rvAN, rvAG, kv, pv, av, ersatz, fahrt17, fahrt18 }`. „Trifft nicht zu“ = eine Zeile je Jahr `category: 'antworten'`, `meta: { punkt: 'nein' }`. Kein Schema-Schritt, RLS wie bei allen Steuer-Einträgen. `summarize()` überspringt beide.
  - `tax-calc.js` (rein): `TARIF`, `SOLI_FREI`, `SOZIAL` je Jahr, `jahresLohn()` (Hochrechnung, fehlende Beiträge geschätzt), `rechne()` (ganze Veranlagung), `ueberblick()` (Stand jetzt, Maximum, Wirkung je Punkt), `bringt()` (ein Eintrag). Neues Steuerjahr: die drei Tabellen, `LETZTER_TARIF`, `pauschbetrag()`, Pendlersatz und `CAT_BY_ID.handwerker.max` prüfen. **2027:** Reform (Grundfreibetrag 12.564 €, Pauschbetrag 1.430 €, Handwerker 15 %/900 €) war am 29.12.2026 nur Entwurf, Abstimmung im Januar geplant.
  - `tax-rules.js`: `art` (fehlt = Werbungskosten), `frage` und `typ()` je Kategorie für den Steuer-Check, `neben` (Ticket gehört zu Fahrten), `job`/`whatJob` für das Profil „Angestellt“.
  - `lohn-lesen.js`: PDF mit pdf.js (`pdfjs-dist` legacy von jsdelivr, nur bei Bedarf), Foto mit Tesseract nach `linienWeg()` (Tabellenlinien löschen, sonst liest es „45.210|12“). `leseLohn(words)` arbeitet mit Wortpositionen: amtlicher Ausdruck über Zeilennummer, Wortlaut (`ZEILE`) oder ähnlichsten Wortlaut (`WORTLAUT`), der Betrag geht an die nächstgelegene Beschriftung; Abrechnungen über Beschriftung und den größten Betrag (Jahreswert ≥ Monat). `leseLohnDateien()` liest ein Foto ein zweites Mal ohne Schattenausgleich, wenn Brutto, Lohnsteuer oder Jahr fehlen.
  - `steuer-rueck.js`: Oberfläche. `share.js` schickt Lohn-PDF und -Fotos über `ctx.handoff` (`steuer:dateien`) an `#/geld?tab=steuer&lohn=1`.
  - Tests: `steuer-test.mjs` (gegen unabhängige Nachrechnung `dev-tests/lohn/ref.py`), `lohn-test.mjs` (Muster aus `dev-tests/lohn/muster.py`), `ui_steuer_test.py`.

## Lernen (v1.9)

- Bereich ohne eigenen Tab: `MODULES`-Eintrag mit `hidden: true, parent: 'mehr'` (app.js überspringt ihn in der Tab-Leiste, markiert den parent-Tab). Einstieg über die Karte in „Mehr“ bzw. `#/lernen?lektion=w03`.
- `docs/js/modules/lernen/`: `curriculum.js` (TRACKS, ROADMAP mit 52 Wochen, READY, loadLesson), `srs.js` (Wochenlogik, Leitner, Score – rein), `blocks.js` (Mini-Markdown + Bausteine text/callout/figure/code/quiz/order/match/reveal/widget), `widgets.js` (sampler, trace, confusion, dfg, semsearch, kmeans, token), `lessons/wNN.js` (eine Datei je Lektion).
- Neue Lektion: Datei `lessons/wNN.js` nach Muster anlegen, in `READY` und `loaders` eintragen, in `sw.js` SHELL ergänzen. `dev-tests/js/lernen-test.mjs` prüft den Aufbau (≥ 4 Übungen, Praxisaufgabe, ≥ 6 Karten, https-Quellen).
- Tabelle `learn_progress` (schema_version 18, nur eigene Zeilen): answers (je Block-Index {ok,v} bzw. {seen,text}), cards ({idx: {box, due}}), score, status.
- Einstellungen: `user_settings.settings.learn.start` (Montag der Startwoche), `settings.push.learn`. Worker: `worker/src/learn.mjs` schickt montags (6–13 Uhr) das Thema der Woche.

## Flüge: Skyscanner bei flexiblen Daten (v1.9)

- `sourcesFor` gibt bei flex `['google_calendar', 'skyscanner']` zurück, wenn Skyscanner gewählt ist. `googleCalendar` legt den besten Termin in `ctx.flexBest`; `skyscanner()` prüft genau diesen Termin/diese Strecke. `ctx.flexBest` wird pro Wächter zurückgesetzt.
- Mit Trolley (`bags`) liefert Skyscanner `info: true` (ohne Gepäckgebühren) → zählt nicht für Bestpreis/Schwelle, App zeigt „ohne Gepäck“.

## Eigene Date-Ideen (v1.10)

- Tabelle `date_ideas` (schema_version 19, Haushalt): title, emoji, category (CATS ohne event), place, description, link (nur https), budget 0–3, hours, indoor, season (all/warm/summer/winter/advent), in_rotation.
- `ownIdea(row)` in `wir/date-ideas.js` macht daraus eine Idee im IDEAS-Format (key `own:<id>`, ll null = keine Fahrzeit). `pickWeek` gibt eigenen Ideen +0,15 und reserviert jede Woche einen Platz für die beste eigene Idee (nur `in_rotation`).
- Unter-Tab „Eigene“ in Date-Ideen; Gemerkt/Erlebt finden eigene Ideen über `findIdea`.

## v1.11: Anschaffungen, Bucket List, Sport, Beleg-Scan

- Tabellen (schema_version 20): `wishlist_items` (Haushalt; kind must/wish, room, price, link https, status open/bought, bought_at/price), `bucket_items` (Haushalt; steps jsonb [{t, done}], target_year, status open/done, done_on, done_note, rating), `sport_sessions` (alle im Haushalt lesen, nur eigene schreiben; day, type, minutes, distance_km, together).
- Anschaffungen: versteckter Bereich `anschaffungen` (parent einkauf), Umschalter `switcher(ctx, aktiv)` aus `anschaffungen.js` auch oben im Einkauf. `totals()` und `guessRoom()` sind rein.
- Wir-Reiter: Kalender | Dates | Bucket List | Sport (`wir/bucket.js`, `wir/sport.js`). Sportziele in `households.settings.sport` = { default, goals: {user_id: n}, together }. `weekSummary`, `goalMet`, `streak` sind rein; gemeinsame Einheit zählt je Tag+Sportart einmal.
- Beleg-Scan: `geld/receipt.js` (`parseReceipt`, `suggestCategory`, `prefillMeta`) + `recognize()` aus `wir/ocr.js` (Tesseract im Browser, Test-Hook `window.__ZUHAUSE_OCR_MOCK`). Foto wird nicht gespeichert.

## v1.12: Schritte & Kalorien

- `docs/js/modules/body/energy.js` (rein, Tests `dev-tests/js/energy-test.mjs`), `body/profile.js` (Dialoge). Körperdaten in `user_settings.settings.body` = {kg, cm, birth, sex, mode auto|fix, aim, share, stepGoal}. Ohne Körperdaten bleibt das alte feste Ziel.
- Tabelle `activity_days` (schema_version 21, nur eigene Zeilen): Begleit-App schreibt `steps*`, Web-App nur `steps_manual` (hat Vorrang). Trigger: `steps` wird nie kleiner. `sport_sessions` hat `external_id` (eindeutig je Person) und `steps`.
- `android/`: Kotlin ohne UI-Bibliothek. `Sources.kt` (Recording API + Health Connect), `Merge.kt` (je Stunde Maximum), `Sync.kt` (7 Tage, JobScheduler stündlich), `Api.kt` (Supabase REST). Build nur über `.github/workflows/sync-app.yml`; Adresse/Schlüssel kommen beim Bauen aus `docs/config.js`. Typprüfung: `dev-tests/android/check.sh`.

## v1.13: Eigene Produkte

- Tabelle `food_items` (schema_version 22, Haushalt): Werte je 100 g/ml, `aliases` = Zutaten, für die das Produkt in Rezepten gilt. Code im Tagebuch: `own:<id>`.
- `kitchen/label.js` (rein): OCR-Text → Nährwerte. Test `dev-tests/js/label-test.mjs`. „g“ wird oft als „9“ gelesen, daher mehrere Lesarten + Gegenrechnung. `recognize(..., { table: true })` nutzt Tesseract-Modus 6.
- `kitchen/products.js`: Dialoge. `foods.js` `setOwnFoods()` hält die Zuordnung; `foodsVersion()` macht den Nährwert-Cache ungültig.

## v2.0: Design „Licht“ und „Heute“

- `css/licht.css` liegt über `css/app.css` und legt alle Farben fest. Regel: Schwarz/Weiß/Grau und **nur** `--light` (Gelb) als Farbe, und die heißt immer „hier ist etwas offen/wichtig“. Keine neuen Bereichsfarben, Verläufe, Leuchtschatten, Versalien. Ausnahme seit 2.2 auf Wunsch: Emojis sind bunt, und die Einkaufsliste hat flache Kacheln in Kategorie-Farben (`[data-cat]`, kein Verlauf/Rand; gelber Rahmen = für heute).
- Hell/Dunkel über `<html data-theme>`, gesteuert von `js/theme-init.js` (klassisches Skript im `<head>`, `window.ZuhauseTheme`). Keine `prefers-color-scheme`-Regeln in CSS verwenden. Oberfläche: `settings/display.js`. `force('light')` im Einkaufsmodus.
- `modules/heute/`: `heute.js` (offene Dinge, Kacheln, Eingabezeile, „Meine Startseite“ → `user_settings.settings.home.tiles`), `quick.js` (rein, Test `dev-tests/js/quick-test.mjs`), `proposals.js` (Tabelle `proposals`, `votes` = {uid: yes|no}; sagen alle Ja → Kalendereintrag).
- „Mehr“ hat auf dem Handy keinen Tab, sondern den Kreis `.avatar-btn` im `.mod-head` (setzt `app.js`).
- `kitchen/plates.js`: Aufteilung je Person, Faktor in `households.settings.plates` (nur der Faktor ist geteilt, nie Körperdaten).
- schema_version 23: `proposals`, `calendar_events.done`. UI-Test: `dev-tests/ui/ui_v2_test.py`.

## v2.1: Blind Date

- `modules/heute/blind.js`, Karten auf „Heute“ und unter Dates. schema_version 24.
- `blind_dates` (für beide, live), `blind_secrets` (Titel, Ort), `blind_hints`, `blind_notes` (immer privat). Geheimhaltung steckt in den RLS-Regeln, nie nur in der Oberfläche. Die drei geheimen Tabellen gehören **nicht** in `supabase_realtime`; `app.js` legt sie mit `live: false` an, `refreshBlind()` lädt nach.
- Tests: `dev-tests/ui/ui_blind_test.py`, `dev-tests/sql/v24-rls.sql`.

## v2.3: Teilen an Zuhause, eigene Bilder

- `js/share.js`: `classify()` (rein, getestet in `dev-tests/js/share-test.mjs`), Fenster, Ziele. Eingang: `share_target` POST `./teilen` → `sw.js` `takeShare()` legt in den Cache `zuhause-share` → `?shared=1`. Alte GET-Parameter `share_*` gehen weiter. Heute-Zeile erkennt Links.
- Edge Function `recipe-import` mit `mode: 'any'` → `parsePage()`; ohne neue Fassung wird nur geraten.
- Seit 2.4 zweiter Satz in `js/art-food.js` (412 Lebensmittel, Regeln in `FOOD_RULES` je Emoji).
- `js/art.js`: 192 selbst gezeichnete SVG-Bilder. `picture(cls, name, emoji)` nutzt sie nur, wenn das Standard-Emoji gesetzt ist; selbst gewählte Emojis gewinnen. Neue Bilder: Eintrag in `ART` + Regel in `FOOD`/`ANY`/`HOME`.
- Reise-Einträge aus dem Teilen haben `category: 'geteilt'` und werden nicht automatisch auf Tage verteilt.

## v2.5: Preiswächter

- `params.flex.nights_max` (höchstens 5 mehr als `nights`). Kalender-Schlüssel dann `MUC-FNC:8`, `comboPlan()` nimmt die am längsten nicht geprüften, ab 5 Kombinationen 2 Kalender pro Prüfung. `flexPlan()` in der App rechnet dieselben Kosten.
- Genauer Preis wird in den Kalender zurückgeschrieben (ohne Gepäck), Termine ohne Flug fliegen raus, sonst gewinnt ein veralteter Lockpreis immer wieder.
- Alle Preise gelten für alle Reisenden; `perPerson()` zeigt zusätzlich pro Person.
- Ändern behält den Wächter (`params.since` = ab wann der Verlauf zählt), kein Löschen und Neuanlegen mehr.

## v2.6: Preiswächter neu
- `params.precision` (save/normal/deep, nur flex), `params.checked` (Anzahl Koffer), `params.link` (Flug per Link). `PRECISION` steht doppelt: docs/js/modules/travel/common.js und worker/src/sources/calendar.mjs, immer beide ändern.
- `threshold` bleibt der GESAMTpreis, bei Flügen gibt das Formular pro Person ein (× Reisende).
- Kofferpreis: worker/src/sources/bags.mjs (Google-Buchungsoptionen, 60 Tage gemerkt). Nichts gefunden → „Koffer unbekannt“, nie schätzen.
- `link.js`: `parseFlightLink` liest Skyscanner-Links, share.js öffnet sie direkt.

## v2.7: Weltkarte
- `modules/travel/world/`: `index.js` (Oberfläche, Verlauf-Ebenen über `history.pushState({wk})`), `map.js` (MapLibre, Kugel, Kamera, Gelände, Nadeln), `style.js` (Kartenstil, zwei Farbwelten), `data.js` (Inhalte, rein testbar), `geo.js`. Styles in `css/karte.css` (Präfix `wk-`). Wird erst beim Öffnen geladen.
- Quellen ohne Schlüssel: Kacheln OpenFreeMap, Höhen Mapterhorn, Orte Wikidata über QLever (Reserve: Wikidata selbst, höchstens 30 km), Wege OpenStreetMap über QLever, Tipps Wikivoyage, Bilder Wikimedia (`haswbstatement:P180` = zeigt den Ort, `P6731` = ausgezeichnet). QLever erlaubt 30 s Rechenzeit pro Minute: Abfragen klein halten, kein `wdt:P17/rdfs:label`.
- Edge Function `place-photos` (Unsplash, Pexels, Pixabay), Schlüssel nur als Supabase-Secret. Nicht eingerichtet → `backend.placePhotos()` gibt `[]`.
- Herzen: `trip_spots` mit `place: 'Weltkarte'`, `item_key: karte:<user>:<ort>`. Der Reiseziel-Guide blendet diesen Ort aus.
- `data/places.json`, `names.json`, `borders.json` und `data/earth/` sind erzeugt (gemeinfreie Quellen). Caches `zuhause-karte` (Inhalte) und `zuhause-erde` (Kugel) überleben Updates, siehe `KEEP` in `sw.js`.
- Beschriftung ohne `glyphs`: MapLibre zeichnet mit den Schriften „Geist Medium/Semibold/Italic“ aus `karte.css`.
- Test: `dev-tests/js/karte-test.mjs`.

## v2.8: Bucket List und Preiswächter
- `modules/travel/goals.js` (rein, ohne Oberfläche): `findGoal(titel)`, `themeOf`, `nearestAirport`, `goalHits`, `newHits`. Wird von App **und** `worker/src/run.mjs` importiert. Regionen und Länder stehen in `airports.js` (`REGIONS`).
- Verbindung: `travel_watches.params.bucket = <bucket_items.id>` (kein eigenes Feld, kein schema.sql). Ein bestehender Wächter zum selben Flughafen zählt auch.
- Worker: Bei `explore` werden alle Funde (`all`, nicht gespeichert) mit offenen Zielen verglichen, Treffer in `last_result.goals` (`said` = zuletzt gemeldeter Preis).
- Tests: `worker/test/goals.test.mjs`.

## v2.9: scharfe Karte und Ansichten
- `style.js`: vier Ansichten in `PALETTES` (`satellit` = Standard, `natur`, `schlicht` mit `flat: true`, `grau`). `photo` ist der Ton der Satellitenbilder unter der Karte (Farbe × gain + lift, siehe `tone()`), `flat` heißt: kein Relief, kein 3D, keine Gipfel, keine Bilder. `repaint(ansicht, photos)` liefert Sichtbarkeit, Zoombereich und Farben je Ebene, `setLook()` in `map.js` wendet sie an.
- Satellitenbilder: EOxCloudless 2025 (Sentinel-2, CC BY-NC-SA 4.0, nur private Nutzung, Quellenangabe Pflicht: kurz auf der Karte, vollständig unter „Ansicht“). Eigenes Protokoll `satellit://z/x/y` mit neuem Versuch (dritter Versuch mit den Bildern von 2024). Kommen gar keine an: `photos = false`, dann gezeichnete Karte und Hinweis. Reichweite Zoom 3,2 bis 13,8, danach nur noch Vektoren.
- Kachelgröße 128 (Satellit) und 256 (Weltbild) auf Handys mit hoher Pixeldichte, sonst doppelt; bei Datensparmodus grob.
- Schärfe: `pixelRatio` bis 3. Mittlere Bilddauer über 45 ms → `ratio` sinkt (2, 1.5, 1.25) und gilt nur in Bewegung, im Stand (`idle`) wieder voll. `setRatio()` umgeht `map.setPixelRatio()`, weil das eine laufende Fingerbewegung abbricht. Nutzt `_resizeCanvas` und `_overridePixelRatio` von MapLibre 5.24: bei einem Update der Bibliothek prüfen.
- Einstellungen in `zuhause:karte`: `look` (vorher `palette`; `natur` wird beim Umstieg `satellit`, `grau` bleibt), `ratio`.
- `placesQuery()` nimmt den gesuchten Ort über seinen Namen immer mit (Lissabon, Paris, Budapest haben in Wikidata keine der Klassen aus `TOWNS`). `FILTER(... || BOUND(?own))` war viermal so langsam, deshalb zwei Zweige mit `UNION`.

## v3.0: Prospekt, Angebote, Gerichte, Sofort-Nachrichten
- **Worker** `src/prospekt.mjs`: läuft in `run.mjs` vor den Preisen (kein SerpApi). `wantedWeeks()`: Mo–Fr diese Woche, Sa beide, So nur die nächste. Adresse `view.publitas.com/rewe-markt/rewe_<Jahr>_wk<KW>_<Markt>_v<n>/data.json` → `config.downloadPdfUrl` → PDF mit `unpdf` lesen. Einmal am Tag nach `_v<n+1>` sehen. Abgelaufenes und andere Märkte löschen. Stand der Prüfung in `leaflet_status`.
- `src/prospekt-lesen.mjs` (rein): `readPage()` nutzt Position und Schrift: Name fett, Kleingedrucktes dünn (dünn = Schrift der Zeilen mit „je …“), Preis aus zwei Teilen („1.“ + „59“). Preis und Text werden über den Grundpreis (`expected()`: Menge × Grundpreis) und den Abstand zugeordnet, Preise links vom Text sind praktisch ausgeschlossen. Passt der Grundpreis zu keinem Preis, bleibt `p` leer. `readText()` ist die Notlösung aus `spreads.json` und übernimmt nur bestätigte Preise.
- Zeile in `leaflets.offers`: `{n Name, d Kleingedrucktes, p Preis, o alter Preis, u Grundpreis, q Menge, b Bonus, pg Seite}`.
- Nachricht: Der Worker legt `leaflets.notice` ab, `push_leaflets()` (pg_cron, `0 6,7 * * 6` UTC, nur wenn es in Berlin 8 Uhr ist) verschickt sie. Fehlt pg_cron oder kommt der Prospekt später, schickt der Worker sie beim ersten Lauf nach 8 Uhr (`announced_at`).
- **App** `js/modules/angebote/`: `waren.js` (Warenkunde: Regeln Name → Grundartikel, `classify`, `canonical`, `fits`, `fitsDish`), `vorlieben.js` (Geschmack, `traits`, `badMeat`, `offerBlocked`, `matchList`, `dealFinder`; ohne Gerichteliste, wird von der Einkaufsliste nachgeladen), `gerichte.js` (Vorschläge `suggest`, `situation`, `noticeText`), `gerichte-liste.js` (eigene Texte, eine Zeile je Gericht für 2 Personen), `stand.js` (Daten, `addToList`, `saveTaste`), `gericht.js`, `geschmack.js`, `angebote.js`. Der Worker importiert `gerichte.js` direkt, also dort nichts mit DOM verwenden.
- Geschmack in `households.settings.essen`: `fleisch` ist eine **Erlaubnisliste** (`null` = noch nicht gefragt, `[]` = ohne Fleisch und Fisch), alles andere ist gesperrt. `hack` begrenzt Rinderhack-Gerichte je Auswahl. Markt in `households.settings.prospekt.market`. Beides nie in den Code oder ins Repo schreiben.
- **3.1:** `essen.oben` = Häkchen (`rabatt`, `bonus`, `beides`, siehe `OBEN`). `suggest()` sortiert dann streng nach `rank` (Zahl der Zutaten mit Preis bzw. Bonus), `even: true` hält zusätzlich die Hackfleisch-Regel ein (Woche füllen). `offersFor()` nimmt je Zutat ein Angebot, `NOT_FOR` in `waren.js` schließt Falsches aus (Celebrations sind keine Kochschokolade). Gewählte Wochen liegen nur auf dem Gerät (`zuhause:<Haushalt>:prospektwochen`). `kurs` je Gericht: `v` Vorspeise, `h` Hauptspeise, `n` Nachtisch; eigene Rezepte über `kursVon()` (Schlagwort vor Titel).
- **Mengen** `js/modules/shopping/mengen.js` (rein, ohne Katalog): `splitAmount()` trennt Name und Beschreibung, `tidySpec()` räumt von Hand Geschriebenes auf, `readAmount()` liest zurück, `addSpecs()` zählt zusammen. Brüche werden Kommazahlen, Einheiten Einzahl oder Mehrzahl. `parseEntry()` in `catalog.js` ist die einzige Tür dorthin. `shelfOf()`: Gemüse aus Dose oder Glas steht bei den Konserven. Neue Einheit: eine Zeile in `UNITS`.
- **3.2 Marken** `js/modules/angebote/marke.js` (rein): `brandOf()` erkennt die Marke am Anfang des Prospektnamens (Liste `BRANDS`, sonst einfache Regel mit `PLAIN` als Ausnahmen), `productFor(angebot, artikel)` nimmt bei „A oder B“ das passende Produkt und ergänzt die Marke. `dealFinder()` liefert `find(name, notiz)` und `state(notiz)`. In `shopping_items.spec` steht das Angebot als „Menge, Produkt 1,11 €“ (bei der nächsten Woche „ab Montag …“, ohne Preis „… mit Bonus“). `readNote()`/`withNote()` in `mengen.js` trennen und verbinden beides. Abgelaufene Notizen blendet `infoOf()` in `shopping.js` aus, beim erneuten Eintragen und im Vorrat fallen sie weg.
- **3.3 Mehrere Marken** `js/modules/angebote/auswahl.js` (`openAuswahl`, Auswahlblatt): `baseOf()` in `vorlieben.js` liest den Grundpreis aus dem Prospekt (`u`) oder rechnet ihn aus der Packung (`q`), `byPrice()` sortiert danach, ohne Vergleich nach dem Preis. `dealFinder().forItem(name, spec)` liefert `{ list, current, soon }`: `current` ist die notierte Marke, solange sie gilt, sonst das günstigste Angebot. Das günstigste dieser Woche steht **ohne** Notiz in `spec`, jede andere Marke mit Notiz, Angebote der nächsten Woche immer mit „ab Montag“. Stellen: Kachel `.t-more`, Einkaufsmodus `.now-more`, Bearbeiten, Gericht `.an-more`, Seite Angebote („Passt auch zu“). Kacheln einer Reihe sind gleich hoch: `align-self: stretch` braucht wegen `aspect-ratio` auch `width: 100%`, sonst überlappen sie (Test in `ui_marke_test.py`).
- **3.4 Coupons aus der REWE App** `js/modules/angebote/`: `coupon-bild.js` liest Screenshots mit Tesseract auf dem Gerät (Maße bezogen auf 1080 px Breite: Textspalte ab 52,5 %, Abzeichen auf Höhe von „… anwendbar“ per Farbe #2D837A, Knopf grün = aktiviert, lange Bilder in Stücken, sonst Rückfall auf das ganze Bild). `coupons.js` (rein): `cardsFrom()` Zeilen → Karten, `couponOf()`, `validity()` rechnet „Noch 5 Tage gültig“ ab dem Tag des Screenshots (`dayOf()`: Dateiname, dann Bildzeit, dann heute), `articlesOf()` ergänzt Abgeschnittenes nur, wenn es eindeutig ist, `couponFinder(list, tag, ich)` mit `forItem(name, produkt)`, `forDish(name)`, `totals`. `couponLabel(c, { item, offer })` nennt mit, was zu kaufen ist, wenn der Coupon enger ist als der Artikel oder das gezeigte Angebot („5 % auf Eisbergsalat“), `appliesTo(c, angebot)` entscheidet, ob Preis und Coupon zusammen stehen dürfen. Ändert REWE den Aufbau, sind diese beiden Dateien anzupassen. Gespeichert in `households.settings.coupons.list` (kein neues Schema), geschrieben über `speicher.js` (`createSettings`, `createCoupons`), Fenster in `coupon-blatt.js`. Gerichte: `suggest({ coupons })`, eine Zutat mit Coupon zählt wie eine mit REWE Bonus (`extra`). Einkauf: `.t-coupon`, `.coupon-note`, `.now-coupon`, `spendCoupons()` setzt `used` bei einmaligen, aktivierten Coupons. Teilen: `sw.js` legt bis zu 12 Bilder samt Namen ab, `share.js` erkennt sie am Namen („rewe“) oder am Text. `app.js` lädt die Haushalts-Einstellungen beim Zurückkehren neu, damit Coupons und Vorlieben der anderen Person ankommen. `toast()` zieht bei offenem Fenster als Popover in dieses ein, sonst läge die Meldung unsichtbar dahinter. Tests: `coupons-test.mjs`, `ui_coupons_test.py` (echter Screenshot nur lokal in `dev-tests/prospekt/`, nie ins Repo).
- **3.5 Rezeptideen in der Küche** `js/modules/kitchen/ideas.js` (`ideaList(k)`, Tab `ideen`, per `import()` nachgeladen, Link `#/kueche?tab=ideen`, `k.showTab(id, { q })`): zeigt `GERICHTE` direkt, nichts davon liegt in der Datenbank. Filter in `FILTER` = `[Beschriftung, Prüfung, Gruppe]`, aus einer Gruppe (`art`, `zeit`) gilt nur einer, jeder Knopf zeigt die Trefferzahl, die er brächte (`select()`). „Passt zu euch“ = `blocked()`, an, sobald `tasteSet()`. `state()` rechnet Angebote, Coupons und Geschmack nur neu, wenn sich davon etwas ändert. `openDish(…, { free: true })` plant für die nächsten sieben Tage statt für die Prospektwoche. „Zu euren Rezepten“ legt über `ensureRecipe()` ein normales Rezept an (erkannt am Titel), Schlagwörter „Idee“, Küche, Gang, „vegetarisch“.
  - `istVegetarisch(d)`, `istVegan(d)` in `gerichte.js` rechnen aus den Merkmalen und `UNVEGAN`. Neues Gericht mit Fertigware (Teig, Buns, Knödel, Brühe …): prüfen, ob die Regel sie kennt. Test `ideen-test.mjs`.
  - `NICHT_GRUPPEN` in `vorlieben.js`: Gruppen für „Mögen wir nicht“, jede Kennung braucht eine Regel in `MERKMALE` und einen Namen in `MERKMAL` und muss mindestens ein Gericht treffen. Zusammengelegte alte Kennungen übersetzt `FRUEHER`. Im Kleingedruckten der Angebote zählen nur Merkmale aus `KLEIN` (Fleisch, Käse, Pilze), sonst fiele „Feta, mit Petersilie oder Peperoni“ weg.
  - Nährwerte: `PREFER` in `foods.js` ordnet Zutatennamen direkt einem BLS-Eintrag zu, `CANNED` nimmt bei Dose/Glas die gegarte Hülsenfrucht, `PIECE_GRAMS` in `ingredients.js` wiegt Stücke (Schlüssel **ohne Umlaute**, Spezielles zuerst: „kirschtomate“ vor „tomate“). Der Test verlangt, dass in jedem Gericht jede Zutat erkannt wird.
- Neue Gerichte: Merkmal `v` = Vorspeise, `x` = Nachtisch, sonst Hauptspeise. Zutat eindeutig benennen („Rinderhackfleisch“, nicht „Hackfleisch“; „Serranoschinken“, nicht „Schinken“), genau drei Schritte, mindestens eine Hauptzutat (`*`).
- **Nachricht zur Einkaufsliste** (`schema.sql`, Abschnitt 16): Trigger auf `shopping_items` → `push_rounds` (eine Runde je Person, neue Runde nach 1 Stunde Ruhe) → `push_send()` schickt über pg_net eine **leere** Push-Nachricht mit fertig signiertem Ausweis aus `push_passes` (stellt `worker/src/push.mjs → issuePasses` alle 3 Stunden aus, 20 Stunden gültig). Der Service Worker holt den Text mit `push_fetch(endpoint)`. Der private VAPID-Schlüssel bleibt in GitHub. Fehler dürfen das Speichern eines Artikels nie verhindern.
- Tests: `worker/test/prospekt.test.mjs` (erfundene Seiten, kleine PDF), `worker/test/push.test.mjs`.
