# Codex-Auftrag · WSP V3.7.12 DEV · WebKit 2405 – Korrekturen fertigstellen

Weather Station Premium by Christian Köhler. Repo `TheDaimos/EcoWitt_WS90_WeatherStation_Pub`, Branch `develop/v3.7`.
Ausgangsstand: `de327b0` (V3.7.12 DEV). Dieser Auftrag setzt deine erste Analyse vom 12.12.2026 fort.

## Verbindliche Regeln
- Commit und Push nur nach ausdrücklicher Bestätigung von Christian. Kein Force-Push. Keine neuen Branches oder Tags ohne Freigabe.
- Tests nie abschwächen, Erwartungen nicht lockern. Eine bestehende Prüfung zu ändern braucht Christians Freigabe.
- Geschützte Dateien (u. a. `aie.js`, `station-controls.js`, `menu-elegance.js`, `weather-station-premium.js`, `views.js`) ändern sich nur über exakte Paare im Gate (`tools/test-v350.py`, `tools/v351-exact-pairs.json`). Betreiber-CSS gehört nach `frontend/glass-window.js`, das ist ohne Gate-Eintrag erlaubt.
- `frontend/*.js` und `custom_components/weather_station_premium/www/runtime/*.js` müssen byte-identisch sein. Danach `www/runtime-manifest.json` (sha256, bytes) neu berechnen.
- Jede Auslieferung bekommt die nächste Patch-Version (hier **3.7.13 DEV**): `3.7.12` → `3.7.13` in Versions- und Cache-Markern (`?v=`, manifest, build_info, const, Tests mit Versionsstrings). Dazu je ein Eintrag oben in `CHANGELOG.md`, `frontend/CHANGELOG.md`, `frontend/beispiel.yaml` (Kopfzeile) und `docs/HANDOFF-CLAUDE-CHATGPT.md`. Historische Kommentare wie „V3.7.11 (operator …)“ bleiben unverändert.
- Sprachregel (Betreiber, verbindlich): kein „wahrscheinlich“, „vermutlich“ oder „Neigung“; „möglich“ nur in den sechs freigegebenen Begriffen, höchstens eines im Karussell (siehe `frontend/weather-words.js`, `tools/test-v372-words.mjs`). Nicht anfassen.

## Stand deiner Analyse
- Ursache ist der Engine-Sprung **WebKit 2388 → 2405**. Die CI-Protokolle bestätigen das: Lauf `48633397208` (V3.7.5, grün) lief mit webkit-2388, Lauf `48951800214` (V3.7.11, rot) mit webkit-2405. Auch V3.7.5 zeigt den Höhenfehler mit 2405.
- **One-Pager:** Beim SVG-Austausch geht die Grid-Füllhöhe verloren, Fit-Zustand und Zeilenhöhen bleiben gleich. Vorschlag: explizite Füllhöhe in `glass-window.js`.
- **Karussell:** Eine bereits beendete FLIP-Animation behält rund 50 px Restverschiebung (`carousel-titles-complete-1440`, `overlap`). Vorschlag: die abgeschlossene Animation ausdrücklich mit `cancel()` entfernen (exaktes Gate-Paar).
- Lokal mit WebKit 2405: Originaltest 251/271. Die Höhenprobe beseitigt die Rückkehrbefunde. Offen geblieben sind Karussellbefunde und ein **Mondfenster-Timeout**.
- Der kombinierte Patch (inkl. Gate-Paar, Runtime-Kopien, Manifest) ist vorbereitet, aber weder angewandt noch vollständig getestet.

## Auftrag
1. **Mondfenster-Timeout eingrenzen.** Verdacht von Claude: In V3.7.11 folgt `syncSolarPhase` (`glass-window.js`) jeder Änderung der Astronomie-Zeile per `queueMicrotask` statt `requestAnimationFrame`. Schreiben Karte (`_set` auf `[data-solar-phase]`) und `syncSolarPhase` abwechselnd, könnte das in WebKit eine Mikrotask-Schleife erzeugen und die Seite blockieren.
   - Den Timeout mit `8916f92` (V3.7.9) oder `26c97df` (V3.7.10) gegenprüfen, beide noch mit rAF.
   - Verschwindet er dort, die Nachführung begrenzen: höchstens ein Nachziehen pro Kartenaktualisierung, z. B. mit einem Merker für den zuletzt geschriebenen Kartentext, oder Microtask plus rAF-Fallback mit Zähler. Die Prüfung `solar-dawn` in `tools/test-v350-browser.py` muss in Chromium und WebKit grün bleiben (Icon-Wort = Astronomie-Zeile, kein Aufblitzen des Fachbegriffs).
   - Liegt die Ursache woanders (z. B. Mondfenster-CSS `[data-glass-clear]` aus 3.7.6), diese benennen und korrigieren.
2. **Patch anwenden** (Füllhöhe, FLIP-`cancel()` mit Gate-Paar, ggf. Punkt 1) als V3.7.13 DEV gemäß den Regeln oben.
3. **Vollständig lokal testen** mit WebKit 2405 und Chromium:
   - `tools/test-v351-layout.py`: 271/271 in beiden Engines
   - `tools/test-v350-browser.py`: alle Prüfungen in beiden Engines
   - `node tools/test-v372-words.mjs`: 36/36
   - `WSP_QA=quick WSP_BEFORE=de327b0 python3 -B tools/test-v350.py` (Gate; die DRA-Quellprüfung braucht ein GitHub-Token)
   - Zusätzlich gegenprüfen, dass alles auch mit WebKit 2388 grün bleibt.
4. **Optional, Christian entscheidet:** Playwright-Version in der CI festschreiben (`.github/workflows/wsp-dev-delivery.yml` bzw. die Requirements), damit die Engine nicht unbemerkt mitten in einer Testreihe wechselt. Nur als Vorschlag vorlegen, nicht ohne Freigabe umsetzen.
5. **Vorlegen statt committen.** Christian bekommt eine kurze Übersicht: Ursache je Befund, geänderte Dateien, Gate-Paare, Testergebnisse (Zahlen je Suite und Engine). Erst nach seinem Okay committen, pushen und den vollständigen CI-Lauf starten:
   `gh workflow run wsp-dev-delivery.yml -R TheDaimos/EcoWitt_WS90_WeatherStation_Pub --ref develop/v3.7 -f qa=full` (ca. 55 Minuten, läuft nur auf develop/v3.7).
6. Nach grünem CI-Lauf den Eintrag in `docs/HANDOFF-CLAUDE-CHATGPT.md` ergänzen (Befund, Ursache WebKit 2405, Korrekturen, Lauf-Nummer).

## Hilfreich
- Demo bauen: `python3 frontend/build-demo.py` → `frontend/demo-standalone.html`
- Rote Läufe zum Vergleich: `48871069027` (V3.7.9, zwei Versuche), `48898930148` (V3.7.10), `48951800214` (V3.7.11)
- Ablauf der Versionen seit V3.7.5: `dbf4857` 3.7.6 · `406141d` 3.7.7 · `033acb7` 3.7.8 · `8916f92` 3.7.9 · `26c97df` 3.7.10 · `92e6b64` 3.7.11 · `de327b0` 3.7.12
