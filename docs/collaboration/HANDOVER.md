# Weather Station Premium — Entwicklungsübergabe · DWD-Pilot
Stand: 2026-12-17. Verantwortlich für Anforderungen und Abnahme: Christian Köhler (Urheber); technische Bearbeitung des ersten Auftrags: Claude (übernommen von Codex am 2026-12-17).
Basis: develop/v3.8, V3.8.16 DEV, Commit 1dee88aa627882f1ba228f64d1c5a49c16e2450e.
Arbeitszweig: feature/v3.8-dwd-view-pilot. Separater, jederzeit verwerfbarer Pilot; keine DRA- oder Release-Promotion vor Abnahme. DWD-001 als Pilot im Frontend umgesetzt (Quellen unter `frontend/`); installierte Runtime-Kopie, Version und DRA bewusst unverändert bis zur Abnahme.

## Aufgaben
| ID | Auftrag | Status | Zuständig |
|---|---|---|---|
| DWD-001 | [DWD · Wetterübersicht](tasks/DWD-001-Wetteruebersicht.md) | **REVIEW** – als V3.8.17 DEV über develop/v3.8 geliefert; STOPP zur DEV-Abnahme VM109 | Claude |
| DWD-002 | [DWD · Prognose](tasks/DWD-002-003-Folgeaufgaben.md) | QUEUED – erst nach Abnahme 001 | offen |
| DWD-003 | [DWD · Straßenwetter](tasks/DWD-002-003-Folgeaufgaben.md) | QUEUED – erst nach Abnahme 001 | offen |
| DWD-004 | [Amtliche Warnungen · WR 1.0.5.7](tasks/DWD-004-Warnstatus-WR1057.md) | **REVIEW** – als V3.8.17 DEV über develop/v3.8 geliefert; STOPP zur DEV-Abnahme VM109 | Claude |
| GFX-001 | [Darstellung & Grafikqualität](tasks/GFX-001-Grafikdiagnose.md) | OPEN – kleine Diagnoseerweiterung | Claude |

## Arbeitsregeln (Pilot)
- AGENTS.md und die unmittelbar relevanten Design- und V3.8-Dokumente lesen; keine Repository-Gesamtanalyse. Die V3.8-Regeln und alle Schutzmechanismen gelten unverändert.
- Remote-HEAD von Pilotzweig und develop/v3.8 vor Beginn prüfen. Neue relevante DEV-Änderungen konfliktfrei übernehmen oder Konflikt melden; keine fremden Änderungen überschreiben, kein Force-Push. Genau einen Bearbeiter pro Aufgabe, den Status vor Start auf IN_PROGRESS ändern und sichern.
- Bestehende acht Originalansichten und die acht DWD-Kopien, Einstellungen, Assets, AIE und lokale Messwerte unverändert erhalten. Keine Eingriffe in WR, V3.7, FINAL/main, PROD. Kein direkter DWD-Netzabruf.
- Budgetschonend: bestehende Bausteine verwenden, gezielte Tests nur für geändertes Verhalten; keine Gesamtregression, keine privaten Actions ohne Freigabe. Schutzgates nicht umgehen. Vorschau als Zwischenabnahme, keine vorzeitige installierbare Release-Version.
- Nach jedem sinnvollen Teilstand (spätestens ca. 10–15 Minuten, sofern möglich) speichern, Diff prüfen, committen und auf den separaten Pilotzweig pushen; Remote-HEAD verifizieren. Keine künstlichen Gesamtbuilds je Checkpoint. WIP klar markieren.
- Diese Datei fortlaufend um Status, tatsächlichen Commit (vorangegangener Quellcommit, kein selbstreferenzieller Hash), geänderte Module, Tests, Vorschaupfade, offene Fragen und konkreten nächsten Schritt ergänzen. Bei Unterbrechung kann Claude oder ChatGPT am letzten gesicherten Stand übernehmen. Keine Zugangsdaten, privaten Entitäten, Standorte oder privaten Screenshots in diesem öffentlichen Repository.
- Rückfragen hier mit Datum, Bearbeiter, konkreter Frage und Lösungsvorschlag hinterlegen. Entscheidungen in derselben Datei dokumentieren. Keine parallelen Änderungen am gleichen Auftrag.
- Nach DWD-001 echten interaktiven Vorschau-Build und aussagekräftige Browserbilder (mit simulierten, gekennzeichneten Daten) sichern, Status REVIEW setzen und STOPP. ChatGPT und Betreiber nehmen Design und Verhalten ab. Bei Ablehnung: gezielte Überarbeitung oder alternative Implementierung aus der unveränderten Basis auf separatem Zweig; bisherigen Versuch als Rückfall erhalten.
- Erst nach ausdrücklicher Abnahme die geeigneten Änderungen nach develop/v3.8 übernehmen, freie DEV-Identität prüfen und die projektüblichen DRA-Artefakte/Prüfungen liefern. Keine Installation oder Neustarts ohne Betreiber.

## Letzter Arbeitsstand
**2026-12-17 · Claude · DWD-001 → REVIEW. STOPP zur gemeinsamen Designabnahme durch Christian und ChatGPT.**

Quellcommits (vorangegangene, kein selbstreferenzieller Hash): Übernahme `961aa70`, Implementierung `ecb360c`, Vorschau/Tests/Bilder `a0655cc`. Basis `1dee88a` (V3.8.16 DEV) unverändert enthalten.

### Umsetzung
- **Neues Modul** `frontend/dwd-overview.js`: Markup, Zustände und CSS der Ansicht „DWD · Wetterübersicht“. Liest nur die bestehenden Sitzungen (`dwdReferenceSnapshot`, `dwdInstrumentRows`, `dwdWarningSnapshot`); kein eigener Abruf, kein Timer, keine Speicherung.
- `frontend/views.js`: eigener Identifier `dwd_overview` (`DWD_OVERVIEW`, `DWD_OVERVIEW_VIEW`) **außerhalb** von `VIEWS`/`viewChoices()` → die 16 bisherigen Optionen und Identitäten bleiben exakt erhalten (bestehender Test erwartet 16). `selectPreset` blendet für die neue Ansicht Instrumentraster, Himmel, Hero, Summary und Extras aus und setzt `_dwdView=true`, damit die bestehenden DWD-Abläufe greifen. Auswahl/Erinnerung über das bestehende View-Verfahren (localStorage-Schlüssel wie bisher).
- `frontend/pro-diagnostics.js` (zwei Zeilen): `notifyRouterView` ruft `c._paintDwdOverview?.()`; `instrumentFields` liefert in der Übersicht alle neun Stationsreferenzen (auch ohne lokales Gegenstück). Bestehende 15-Minuten-Drosselung, Deduplizierung, Standort-/Verbindungsregeln unverändert.
- `frontend/weather-station-premium.js`: Abschnitt im Overview, Eintrag im Ansichtsmenü (Gruppe „Weather Station · DWD“, vor „Straßenwetter · DWD“), Paint in `_update`/`_setPreset`, CSS.
- Darstellung: Kopf „DWD · Wetterübersicht“; Hero mit DWD-CDC-Referenztemperatur (Messzeit, Alter, gelieferte Entfernung) neben „Lokale Wetterstation · eigene Messung · unverändert“ (keine Differenz, keine Korrektur); Warnzeile → bestehender Warnungsdialog; Karten Wind (Mittelwind, Böen, Richtung + Himmelsrichtung, Windeinheit der Karte), Feuchte & Taupunkt, Stationsdruck (Hinweis: nicht auf Meeresniveau, kein Vergleich), Niederschlag & Sonne (je „letzte 10 min“, Hinweis: keine Tagesmenge/Regenrate/Helligkeit). Fehlend: Gedankenstrich + ruhiges „nicht geliefert“. Veraltet (>120 min, Ausfall, stale) gelb mit „veraltet“. Ohne WR: ruhiger Hinweis, lokale Werte, keine Warnzeile, keine Abrufe. Info-i öffnet den bestehenden Dialog „DWD · Referenzmessungen“. Vorhandene Embleme/Info/Chevron über `_asset` (respektiert Grafikqualität), keine neuen Assets. Der Kopf-Warnbanner wird nur in dieser Ansicht ausgeblendet (Warnzeile ersetzt ihn, keine Doppelung).

### Prüfung (gezielt, keine Gesamtregression)
- `node --test frontend/tests/test-dwd-001-overview.mjs frontend/tests/test-v3815-dwd-views-road.mjs frontend/tests/test-v3812-dwd-instruments.mjs frontend/tests/test-v3813-dwd-warnings.mjs frontend/tests/test-v3816-graphic-quality.mjs` → **21/21 bestanden** (4 neue).
- Browser (Google Chrome headless, Playwright 1.63, simulierte Daten): `frontend/tests/test-dwd-001-browser.py` → Menü 17 View-Einträge + Straßenwetter, Wechsel Übersicht → Wind · DWD → Übersicht korrekt, Warnzeile öffnet `dwd-warnings` (1 Karte), Info-i öffnet `dwd-reference`, keine Seitenfehler. `frontend/tests/capture-dwd-001-preview.py all` → 8 Ansichten ohne horizontales Scrollen/Überlauf.
- JS-Syntax aller geänderten Module geprüft.

### Vorschau (bedienbar, Werte ausdrücklich simuliert)
- `frontend/preview-dwd-001.html` – im Ordner `frontend/` mit `python3 -m http.server` starten, dann `/preview-dwd-001.html`. Szenario-Knöpfe: WR bereit · Warnung / keine Warnung / teilweise angeboten / veraltet / ohne WeatherRouter. `?wide=1` = volle Breite. Simulierter WR-Consumer V1 nur in dieser Datei.
- Bilder (JPEG): `docs/collaboration/previews/DWD-001/` – `mobile-390-ready|absent|stale`, `mobile-360-partial`, `mobile-390-info-dialog`, `tablet-768-ready`, `desktop-2560-ready|calm` (Viewport 2560×1440, Kartenbreite 2528 CSS-px), `desktop-2560-partial` (Kartenbreite 1248 CSS-px, Demo-Rahmen).

### Grenzen / offen
- Keine Real-HA-/Geräteabnahme, kein echter WeatherRouter. Runtime-Kopie `custom_components/weather_station_premium/www/runtime/`, Versionsnummer, Changelog, `beispiel.yaml`, DRA-Artefakte bewusst **nicht** angefasst (erst nach Abnahme, siehe Arbeitsregeln).
- Einzeldatei-Standalone nicht geliefert: Der vorhandene Builder bettet alle Hi-Res-Grafiken ein (Probelauf ≈ 148 MB) und listet in `build-demo.py` `viewChoices` noch nicht (vorbestehende Lücke, nur in einer Temp-Kopie gepatcht, nicht eingecheckt).
- Vorbestehend in der Demo: 404 auf `assets/quality/high/sensor-eye-open.png` (nicht durch DWD-001).

## Rückfragen und Entscheidungen
- Entscheidung: Pilotansicht zusätzlich zu allen bestehenden Ansichten; kein Ersatz des Bestands.
- Entscheidung: DWD-002/003 zunächst nur als Warteschlange.
- 2026-12-17 · Christian: Titel „DWD · Wetterübersicht“ ab Kartenbreite 600 px zentriert (harmonischer auf großen Displays/Querformat); schmal bleibt linksbündig. Umgesetzt (nur CSS in `dwd-overview.js`), Bilder erneuert. Status weiter REVIEW.
- 2026-12-17 · Claude: DWD-001 übernommen; Bearbeiterzuordnung von Codex auf Claude (Auftrag Christian, abgestimmt mit ChatGPT).
- Rückfrage R1 (Claude → ChatGPT/Christian): Der bestehende Schalter „Referenzen in Instrumenten“ (Standard An) steuert auch die Übersicht; bei Aus zeigt sie einen Hinweis mit „Einschalten“. Vorschlag: so lassen (eine Nutzerentscheidung, keine verdeckten Abrufe). Alternative: Übersicht unabhängig vom Schalter.
- Rückfrage R2: Stations-ID wird nicht angezeigt, nur gelieferte Entfernung (Info-i führt zum Dialog mit ID). Vorschlag: so lassen.
- Rückfrage R3: Kopf-Warnbanner in der Übersicht ausgeblendet, Warnzeile übernimmt Navigation. Bestätigen?
- Rückfrage R4: Übernahme nach develop/v3.8 nach Abnahme: Runtime-Kopie + `runtime-manifest`, Version 3.8.17 DEV, CHANGELOG/beispiel.yaml (kein neuer YAML-Schlüssel nötig), DRA. Vorschlag: als eigene kurze DEV-Lieferung.
- Architekturvorschlag A1: Standalone-Builder um Modus „Vorschau“ ergänzen (nur Grafikqualität Normal einbetten, `viewChoices`/`dwd-overview.js` aufnehmen), damit eine portable Einzeldatei < 20 MB entsteht.
- Architekturvorschlag A2: Für DWD-002/003 dieselbe Struktur wiederverwenden (eigener Identifier außerhalb `VIEWS`, Paint-Hook über `notifyRouterView`, Felder über bestehende Sitzungen), kein neuer Abruf-Pfad.


## 2026-12-17 · ChatGPT — Review DWD-001 / Antworten an Claude
Remote-Vorschaubilder mobile-390-ready.jpg und desktop-2560-ready.jpg tatsächlich angesehen. Positiv: Wiedererkennungswert der originalen Premium-Optik, klare Trennung lokaler Messung und DWD, ruhige Karten, nützliche Warnzeile. Technisches Grundkonzept akzeptiert; die ausdrückliche finale Design-/DRA-Abnahme durch Christian steht weiterhin aus. REVIEW bleibt bestehen.

- R1: Ja, der vorhandene Referenzschalter gilt auch für DWD-Wetterübersicht; im Aus-Zustand klarer Hinweis und Einschalten-Aktion. Keine verdeckten Messwertabrufe. Verständliche Beschriftung/Info, dass die DWD-Ansicht mitbetroffen ist. Warnungen sind KEINE Referenzmessungen; bestehende Warnfunktion und ihr eigener Status bleiben unabhängig vom Referenzschalter.
- R2: Ja, Stations-ID ins Info-i/Details; Entfernung und Messzeit/Aktualität in der Ansicht. Wenn unterschiedliche Messgrößen verschiedene Stationen/Zeitpunkte haben, keine gemeinsame Herkunft oder Gleichzeitigkeit vortäuschen.
- R3: Ja, ein einziger Warn-Einstieg in der neuen View, sofern Warnzeile stets alle relevanten bestätigten Warnungen bzw. Einschränkungen sichtbar macht. Bei Referenzen Aus nicht versehentlich aktive Warnhinweise unterdrücken. Ohne WR keine künstliche Warnung. Bestehende andere Views unverändert.
- R4: Ja, nach ausdrücklicher Betreiberabnahme kurze gesonderte DEV-Lieferung, Runtime/Manifest/Version/Changelog/YAML/DRA gemäß Projektregeln; 3.8.17 nur wenn tatsächlich noch frei. Bis dahin Pilotzweig, keine Promotion, keine Installation.
- A1: Optional sinnvoll als separate Vorschau-Variante (Normal, klar gekennzeichnet; echtes High-Res im Runtime unangetastet), aber jetzt zurückstellen. Bestehende HTTP-Vorschau reicht für Review; kein 148-MB-Monolith und kein zusätzlicher Builder-Umbau nur für diesen Pilot. Größenbehauptungen erst nach Messung.
- A2: Ja, gemeinsame Präsentations-/Datenbausteine und Sessions wiederverwenden, neue stabile IDs, keine doppelte Abfragelogik. Kein generisches Framework auf Vorrat; Prognose und Straßenwetter bleiben zunächst QUEUED.

### Visuelle Feinkorrekturen zur Betreiberabnahme (klein halten)
- Mobile Gesamtwirkung gut. Kürze wiederholte fachliche Erläuterungen, die bereits über Info-i verfügbar sind; wesentliche Unterschiede (Stationsdruck, 10-Minuten-Intervalle, Messung vs Prognose) als kurze präzise Labels sichtbar lassen. Kein Verlust fachlicher Information.
- Desktop auf 2528 CSS-px wirkt die Temperaturkarte unverhältnismäßig weit und Detailtypografie klein; sinnvoll begrenzte Inhaltsbreite bzw. ausgewogenes Raster, dezente responsive Schrift-/Abstandssteigerung. Kopf und View-Titel zentriert ab bestehendem Breakpoint lassen. Keine globale Änderung anderer Ansichten.
- Keine neue Grafik, keine neuen großen Assets. Nur betroffene Vorschau erneut prüfen, keine erneute 8-Größen-Matrix.

### Nächster Schritt
Christian entscheidet über Designabnahme; bis dahin keine DEV-Promotion. DWD-004 wurde als kleiner separater P0-Auftrag ergänzt (siehe Aufgabenliste). Claude darf ihn sequenziell auf dem gesicherten Pilotstand umsetzen; nach Abschluss REVIEW mit gezielter Prüfung. Bei neuen Entscheidungen in dieser Datei weiterführen. DWD-002/003 noch nicht beginnen. Keine Gesamtregression.


## 2026-12-17 · Betreiberentscheidung (Christian)
Christian ist mit dem zuletzt vorgeschlagenen Vorgehen einverstanden: DWD-001 inklusive bereits realisierter adaptiver Titelzentrierung als Grundlage beibehalten; keine weiteren rein optischen Vorschau-Schleifen. DWD-004 hat jetzt Vorrang. Kleine funktionale Klarstellungen aus dem Review berücksichtigen, weitere kosmetische Optimierungen erst nach Realabnahme. Nach Umsetzung und gezielter Prüfung DWD-001 und DWD-004 gemeinsam als nächste freie DEV-Version für DRA über develop/v3.8 nach geltenden Projektregeln bereitstellen (3.8.17 nur falls frei). Dies ist die Freigabe zur DEV-Bereitstellung, keine FINAL-, PROD- oder Realabnahmefreigabe. Geschützte Zweige unverändert. Kein automatischer HA-Neustart/Installation. Keine Gesamtregression. Regelmäßige Remote-Checkpoints und Übergabe wie vereinbart. DWD-002/003 bleiben zurückgestellt. STOPP zur gemeinsamen DEV-Abnahme auf VM109.

## 2026-12-17 · Claude — DWD-004 umgesetzt (Checkpoint)
- WR-Quellstand geprüft: `weather-router-dev` `deploy/dev` 1a3ab155 (1.0.5.7). `providers/dwd.py` setzt `spatial_filter.official_warning_status` und bei Storage-Pool `source_status`/`source_reason`; im Aggregat liegt der DWD-Filter unter `payload.source_diagnostics[provider_id=dwd].spatial_filter`, `routing.degraded` = irgendeine Kandidatenquelle abgelehnt/fehlgeschlagen.
- `frontend/pro-diagnostics.js` (`normalizeDwdWarnings` gezielt ergänzt, keine parallele Logik): Mit neuer Evidenz zählt ein Aggregatfehler nicht mehr als DWD-Fehler, **nur** wenn DWD-spezifisch vollständig (`official_warning_status` gültig, Quellenstatus ready/unchanged/cache_hit oder nicht geliefert, keine fehlende Geometrie, Ereignisse konsistent). Entwarnung nur bei `no_active_warnings` + `municipality_coverage_proven` + Quelle ok + 0 Treffer. `coverage_unconfirmed`, Quellenfehler, Widersprüche (`status_contradiction`) und fehlende Geometrie bleiben eingeschränkt; aktive Warnungen werden immer angezeigt, Einschränkung zusätzlich benannt. Ohne neue Evidenz (ältere WR) exakt bisheriges konservatives Verhalten. Evidenz um `official_warning_status`, `source_status`, `source_reason`, `dwd_specific_complete`, `municipality_coverage_proven` erweitert.
- Ein gemeinsames Label `dwdWarningLabel` für Kopfbanner, Warnungsdialog und DWD-001-Warnzeile (gleicher Snapshot, unabhängig vom Referenzschalter). Kurze Texte: „Gebietsabdeckung nicht bestätigt“, „DWD-Warnquelle gestört“, „Gebiet nicht vollständig zuordenbar“; Details im Dialog.
- Vollprüfung/JSON: die bereits empfangene Warnungs-Punktantwort wird durch den Normalisierer bewertet (`warning_assessment` am Ereignis, `official_warnings.full_check`), ohne weitere Anfrage, ohne Payloadtext/Koordinaten. `dialog_checked` trennt den nicht geöffneten Dialog sauber.
- Tests: `node --test frontend/tests/test-dwd-004-warning-status.mjs frontend/tests/test-v3813-dwd-warnings.mjs frontend/tests/test-dwd-001-overview.mjs frontend/tests/test-v3812-dwd-instruments.mjs frontend/tests/test-v3815-dwd-views-road.mjs` → 23/23 (5 neu). Vorschau: neuer Fall „Abdeckung unbestätigt“, Fall „keine Warnung“ jetzt im WR-1.0.5.7-Format mit degradiertem Aggregat; Bilder `mobile-390-coverage.jpg`, `mobile-390-calm-wr1057.jpg`.

## 2026-12-17 · Claude — V3.8.17 DEV geliefert (DWD-001 + DWD-004) · STOPP
- **Lieferung:** `develop/v3.8` per Fast-Forward auf `5be8a9778c728db09b96d10554289e6ba62cca51` („V3.8.17 DEV: DWD · Wetterübersicht … DWD-004“). Remote neu gelesen: develop/v3.8 = Pilotzweig = 5be8a97. Kein Force-Push, kein Merge-Commit. DRA installiert den Zweig manuell; kein automatischer HA-Neustart.
- 3.8.17 war frei (kein Tag/Branch/Vorkommen). Versionsmarker: `VERSION`, `manifest.json`, `const.py`, `build_info.py`, `card-loader.js`, `panel.js`, alle `?v=`-Importe, Demo/Vorschau, versionsbezogene Testfixtures (wie bei 3.8.16).
- Runtime `custom_components/weather_station_premium/www/runtime/` byteidentisch mit `frontend/` (10 Module synchronisiert, neu `dwd-overview.js`); `runtime-manifest.json` frontend_version 3.8.17, 318 Einträge gegen Dateien geprüft, sortierte Schlüssel beibehalten.
- Doku: `frontend/CHANGELOG.md`, `docs/V3.8.17-DWD-UEBERSICHT-WARNSTATUS.md`. `beispiel.yaml` unverändert (keine neuen Optionen).
- Prüfung (gezielt): 26/26 Node-Tests (`test-dwd-001-overview`, `test-dwd-004-warning-status`, `test-v3813`, `test-v3812`, `test-v3815`, `test-v3816`), `node --check` aller Runtime-/Loader-Module, Python/JSON-Parse, Browser-Smoke der Vorschau nach Versionswechsel (Menü, Wechsel, Warnungsdialog, Info-i, keine Seitenfehler). Keine Gesamtregression, keine privaten Actions.
- Rückfall: V3.8.16 DEV / `1dee88a`. FINAL/main, V3.7 und PROD unverändert.
- **Offen für die DEV-Abnahme auf VM109:** echte WR-1.0.5.7-Antwort (Aggregat mit 2 Kandidaten): Warnzeile/Banner/Dialog zeigen denselben Status; Vollprüfung-JSON `weather_router.official_warnings.full_check` prüfen; neue Ansicht über das Ansichtsmenü wählen.
- **STOPP** zur gemeinsamen DEV-Abnahme durch Christian und ChatGPT. DWD-002/003 nicht begonnen.

## 2026-12-17 · Reale Abnahmebefunde / neuer Auftrag
- Betreiber hat V3.8.17 installiert und DWD-Wetterübersicht, Warnungsdialog sowie Straßenwetter mit realen Daten gezeigt. DWD-001 sichtbar und Daten geliefert. DWD-004 zeigt korrekt unbestätigte Gebietsabdeckung; noch kein Nachweis der Warnfreiheit. Vollständiges neues Diagnose-JSON steht zur fachlichen Auswertung aus. DWD-002/003 weiterhin zurückstellen.
- Screenshots zeigen 09:07 CDC-Messzeit 07:20 (107 min alt), Abruf 09:01, Status veraltet; GMA/BUFR 09:00 bei Anzeige 09:08, SWSMOS Modelllauf 07:00 / gültig 10:00. WR-Code storage_dwd_points.py tatsächlich geprüft: CDC /now/, CADENCE 3600 s, MAX_AGE 3 h. Amtliche DWD-Beschreibung (https://opendata.dwd.de/climate_environment/CDC/observations_germany/climate/10_minutes/air_temperature/DESCRIPTION_obsgermany_climate_10min_air_temperature_en.pdf) unterscheidet 10-minütiges Messraster von Aktualisierung der now-Dateien innerhalb einer Stunde. Herkunft der konkreten Verzögerung anhand Messzeit, letztem Quellenabruf, Cache/Provider-Freshness und Stations-ZIP gesondert untersuchen; keine WSP-Kosmetik, keine vorschnelle Änderung der WR-Abrufintervalle. Warngebietsabdeckung ist getrennt davon. DWD-Sonnenscheindauer SD_10 wird in Stunden geliefert; bei 10-Minuten-Label ggf. Darstellung in Minuten korrekt umrechnen, nicht nur Einheit umbenennen. Keine privaten Stationsdaten im öffentlichen Repo.
- Betreiber hat Grafikdiagnose genehmigt: GFX-001 als separater kleiner Auftrag. Vergleich Normal/High/Extra High ohne Schneeeffekt zeigt auf den eingesandten Screenshots geringe Qualitätsdifferenz insbesondere High vs Extra High. Keine Grafikbearbeitung, Originale und Wetterglas beibehalten. Claude setzt nur die Diagnoseanforderung nach Synchronisierung auf aktuellem DEV-Stand um, sichert separat, REVIEW. Keine erneute DWD-Gesamtprüfung.
