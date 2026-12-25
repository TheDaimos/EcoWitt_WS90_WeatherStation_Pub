# Schlachtplan DWD · Weather Station Premium (ab 3.8.18)

Aktive V3.8-Überarbeitung: [Masterauftrag Premium Polish](MASTER-PREMIUM-POLISH-MOBILE-MAPS.md). Die projektübergreifende Kartenidentität ist als [FUTURE-MAP-001](FUTURE-MAP-001-PREMIUM-MAP-BRANDING.md) in der zentralen Planung hinterlegt. Status **FUTURE / PLANNED**, nach den laufenden Korrekturen.

Christian Köhler · Weather Station Premium. Angelegt 2026-12-19 von Claude.
Zweck: kleine, einzeln gesicherte Schritte, damit jeder Bearbeiter (Claude, ChatGPT, Codex) nach einem Abbruch exakt am letzten Stand weitermacht.

## Grundregeln
- Arbeitszweig: `feature/v3.8-dwd-006-pro` (ab `develop/v3.8` `b574135`, 3.8.18 DEV). `develop/v3.8` erst nach Abnahme, kein Force-Push.
- Je Schritt: Status in der Tabelle auf `IN_PROGRESS` → umsetzen → gezielter Test → Commit `[skip ci]` → Push → Status `DONE` mit Commit. Höchstens ~15 min ungesicherte Arbeit.
- Keine Gesamtregression, keine privaten Actions. Bestandsschutz: 16 Ansichten + `dwd_overview`, Einstellungen, AIE, lokale Werte, Wortmarke/About unverändert, solange ein Schritt nichts anderes sagt.
- DWD nur über WeatherRouter (ENTSCHEIDUNGEN §6.1). Kein Opt-in-Pop-up (§6.5).
- Designentscheidungen nur mit Vorschau + STOPP (★ = Abnahme durch Christian/ChatGPT nötig).

## Wiederaufnahme
1. `git fetch`, Zweig auschecken, diese Datei lesen.
2. Ersten Schritt mit `IN_PROGRESS` oder `TODO` nehmen; bei `IN_PROGRESS` den Diff seit dem letzten `DONE`-Commit prüfen.
3. Nichts wiederholen, was `DONE` mit Commit ist.

## Schritte

| ID | Schritt | Status | Commit / Ergebnis |
|---|---|---|---|
| S0a | Testmarker `test-dwd-001-overview.mjs` 3.8.17→3.8.18 (Freigabe Christian 19.12.) | DONE | 4/4 grün |
| S0 | Plan anlegen, Aufgabenstatus bereinigen (DWD-004 geliefert als 3.8.17) | DONE | dieser Commit |
| **DWD-006 · PRO-Modus** | | | |
| S1 | `frontend/pro-mode.js`: reine Zustandslogik `proState` (WR bereit + ≥1 nutzbare DWD-Capability → PRO; Entprellung beim Abschalten; sofort aus bei fehlendem/deaktiviertem WR). Nicht eingebunden, keine sichtbare Änderung. Gezielte Node-Tests. | DONE | `frontend/pro-mode.js`, Lese-Export `routerCapabilityState` in `pro-diagnostics.js` (nur Frontend; Runtime-Spiegel erst in S6). `node --test frontend/tests/test-dwd-006-pro-mode.mjs` 4/4 + DWD-001/004/3813 grün. Halten 90 s. |
| S2 ★ | Designvorschau PRO-Stempel (CSS, metallisch tiefblau, leicht schräg, kein neues Bild-Asset) + Umschalter „DWD / Standard“ neben dem Ansichtstitel; Vorschau-HTML mit Szenarien, Bilder 390 px/Desktop. **STOPP Designabnahme.** | DONE – Layout abgenommen von Christian 19.12. 12:45 | `frontend/preview-dwd-006.html` (`?scenario=ready&view=master_dwd`, `&wide=1`, `scenario=absent`), Bilder `docs/collaboration/previews/DWD-006/`, Aufnahme `frontend/tests/capture-dwd-006-preview.py`. Stempel reines CSS in der Wortmarke (mobil klein rechts am Emblem, ab 760 px neben der Wortmarke mit „powered by · WeatherRouter“). Umschalter nach Vorgabe Christian 19.12.: in der Statuszeile der Steuerleiste, Kacheln und Aufteilung bleiben unverändert. Breit (ab 760 px): rechts in der Zeile Kondensator/Batterie/Empfang vor „15/15 verfügbar“, ohne Umbruch. Schmal: Umschalter und „15/15 verfügbar“ gemeinsam in einer eigenen Zeile. Wort „verfügbar“ in der Steuerleiste entfällt (nur „15/16“). Breit und Querformat (844 px) eine Zeile, schmal (390 px) Sensoren in einer Zeile, darunter Umschalter + 15/16. **Hinweis für S3:** `_update` schreibt über den Selektor `.status-row > [data-status]`; beim Einbau des Paar-Containers Selektor auf `.status-row [data-status]` umstellen. |
| S3 | Stempel + Umschalter in der Karte (Freigabe Christian 19.12.) | DONE | `pro-mode.js` (`proStampMarkup`, `paintPro`, `proClick`, `proCSS`), eingebunden in `weather-station-premium.js` (Kopf, `_paintDwdOverview`, `_click`, CSS); Selektor `.status-row [data-status]` in `weather-station-premium.js` und `diagnostics.js`. Umschalter wird erst bei PRO und vorhandenem Gegenstück erzeugt/gezeigt, dann wandert der Status-Knopf in `.dwd-status-pair`; ohne PRO DOM wie 3.8.18. Stempel öffnet die vorhandene PRO-Diagnose. Umschalter DWD↔Standard funktioniert bereits manuell (`_setPreset`). Geprüft: Node 8/8, Browser 390/844/1024/1440, Klicktest. Runtime-Spiegel/Manifest erst in S6. |
| S4 | Ansichtstausch mit Rückfall und Merken je Ansicht | DONE | `autoSwap`/`modePref`/`setModePref` in `pro-mode.js`, nur bei Übergängen (PRO an → DWD-Gegenstück, außer „Standard“ gemerkt; WR weg/verloren nach 90 s → Standard). Merken je Ansicht im Browser-Speicher `wsp.dwd.mode.v1` (try/catch). `_build` setzt den Übergangszustand zurück. Geprüft: Node 7/7 + DWD-001 4/4; Browser: ready+master→master_dwd, absent+master_dwd→master, Übersicht unverändert, Umschalter/Stempel-Klick. Menüfilterung §6.3 bleibt eigener späterer Schritt. |
| S5 | Standort-ID `home` (§6.7) | DONE | `HOME_LOCATION`, `locationContext(h,id)` in `pro-diagnostics.js`; `ctxFor` nimmt die Standort-ID (Standard `home`). WR-Anfrageform unverändert, keine sichtbare Änderung. Test `test-dwd-006-location.mjs`; gezielt 17/17 grün. |
| S6 | DEV-Lieferung 3.8.19 | DONE – **STOPP DEV-Abnahme VM109** | Build `4058efe` (Version in VERSION, manifest, const, build_info, Loader, Panel, alle `?v=`, Testmarker; Runtime-Spiegel inkl. neuer `pro-mode.js`, Manifest geprüft). `develop/v3.8` vorgespult. Gezielt: Node 19/19 (v381/386/387/388) + DWD-006/001 grün, Browser-Tausch/Rückfall. Rückfall: `b574135` (3.8.18). |
| **DWD-005 Stufe 1 · Wetter-Meldungen + Gewitter** (nach S6) | | | |
| S11 | Menüfilterung §6.3 + Lieferung 3.8.23 | DONE – STOPP Abnahme VM109 | `menuViewChoices` (pro-mode.js), `_openViewMenu`: PRO → nur `_dwd` + Übersicht + Straßenwetter, sonst nur Standard; aktuelle Ansicht bleibt. Test 1 neu; Browser ready/absent. Rückfall 3.8.22 `c974c2e`. |
| S12 | DWD-Karte Teil 1 + Kartenstil-Einstellung, Lieferung 3.8.24 | DONE – STOPP Abnahme VM109 | `dwd-map.js`: MapLibre 6.6.0 mitgeliefert (`vendor/maplibre`, BSD-3), OpenFreeMap-Stile wie GR-MapLibre-Labor V0.90 (positron Standard, liberty, bright, dark, fiord – Wunsch Christian: alle inkl. dunkel, mit Vorschaubild). Karte im Drop-down-Platz ab 900 px, lädt erst beim Öffnen; Ebenen Beobachtungsraum/Stufenringe/Standort/Blitz. Einstellung „Kartenstil · DWD-Karte“ in Einstellungen (AIE), Vorschaubilder live am HA-Standort gerendert (nur Speicher), Wahl pro Browser. Hinweis: hier keine Verbindung zu OpenFreeMap → echte Grundkarte und Vorschaubilder erst auf VM109 prüfbar. Rückfall 3.8.23 `2d7c490`. |
| S12b | DWD-Karte auch mobil (Christian 19.12.: „Mir wird keine Karte angezeigt“ – Handy), Lieferung 3.8.25 | DONE – STOPP Abnahme | Karte unter der Liste (230 px) in schmalen Karten, ab 900 px daneben. Vorschaubilder der Stile auf Christians Gerät bestätigt (OpenFreeMap erreichbar). Rückfall 3.8.24 `8278ae4`. |
| S12c | Karte mobil ein-/ausklappbar (Christian 19.12.), Lieferung 3.8.26 | DONE – STOPP Abnahme | Schalter „DWD-Karte“ nur unter 900 px, zugeklappt wird die Karte entladen, Zustand `wsp.dwd.map.open.v1` pro Browser (Standard offen). Rückfall 3.8.25 `0d0e817`. |
| **DWD-003 · Straßenmeldungen + HA-Sensoren** (Wunsch Christian 19.12.: „Bitte Sensoren mit erstellen“) | | | |
| R1 | Reine Glättebewertung `frontend/dwd-road.js`: GMA-Fahrbahnzustand (Code 0–7) + Fahrbahntemperatur, SWSMOS-Zustand/Temperatur (Prognose), lokale WS90 (Temperatur, Taupunkt, Regenrate/Nässe). Stufen none/possible/forecast/measured, Arten ice/snow/frost/freezing_wet/black_ice. Gemessen ≠ Prognose ≠ möglich. Tests mit festen Fällen (dieselben Fälle später für Python). | DONE | `tests/fixtures/dwd-road-cases.json` (12 Fälle), `frontend/tests/test-dwd-003-road.mjs`. |
| R2 | Straßenmeldungen im Wetter-Meldungen-Drop-down (Art „Straße“, nur bei Wechsel von Stufe/Art, Messstelle/Entfernung/Alter) + gedrosselter Hintergrundabruf der Straßenwerte in DWD-Ansichten (≥15 min) | DONE – geliefert 3.8.27, STOPP Abnahme | `roadInputs`/`updateRoad`/`roadAssessment` in dwd-messages.js, Abruf über vorhandenes `refreshRoadWeather`. Ohne Messung/Prognose keine Aussage. Rückfall 3.8.26 `a2ec597`. |
| R3 | WeatherRouter: Python-Brücke für Consumer V1 (Freigabe Christian 19.12.) | DONE – WR 1.0.6.0 DEV / Loader 347 auf `deploy/dev` (`1287a7bb`), STOPP Abnahme | `consumer_bridge.py` (`async_consumer_resolve`, `ConsumerBridgeError`), Doku INTERFACES §3, Test 3/3; versionsbezogene WR-Tests: dieselben 11 vorbestehenden Fehler wie 1.0.5.9. Rückfall WR 1.0.5.9 `2e306faa`. |
| R4 | WSP-Integration: Sensoren `binary_sensor.wetterstation_glaette_moeglich`, `sensor.wetterstation_fahrbahnzustand`, `sensor.wetterstation_fahrbahntemperatur`, `sensor.wetterstation_glaette_prognose` (Python-Port von R1, Abfrage alle 15 min über R3, ohne WR „nicht verfügbar“) | DONE – geliefert 3.8.28, STOPP Abnahme VM109 (benötigt WR 1.0.6.0) | `custom_components/weather_station_premium/road.py` (`assess_road`, `parse_resolution`, `RoadMonitor`), `runtime.py` (Takt 15 min, erster Lauf nach 60 s, `state()`), `catalog.json` (+4 Entitäten), `beispiel.yaml`. pytest `tests/unit` 22/22 (gemeinsame Fälle). Rückfall 3.8.27 `709a061`. |
| **Fachkarten-Familie** (Masterkonzept §10.8–10.10, Zusammenfassung des ChatGPT-Verlaufs vom 19.12. im privaten Log-Repo) | | | |
| F1 | WR: SWSMOS-Zeitreihe am Standort über Consumer V1 | DONE – WR 1.0.6.1 / Loader 348 (`aa3c3fb0`) | `station_series` liefert SWSMOS-Prognosefenster (vorher `history_not_supported`), Brücke `async_consumer_station_series`. Tests 4 neu, SWSMOS/Serien 99/99. Rückfall 1.0.6.0 `1287a7bb`. |
| F2 | WSP: Fachkarten-Rahmen + „Straßenverhältnisse“ | DONE – 3.8.29 | `frontend/fachkarten.js` (Dialog, Reiter, eigener Kopf-Motiv-SVG, SVG-Verlauf), Menü „Fachkarten · DWD“. |
| F3 | WSP: „Glätteentwicklung“ | DONE – 3.8.29 | 12-h-Risiko aus SWSMOS-Codes/-Temperatur (0 Gering … 4 Akut), Beginn, Höhepunkt, Tendenz, amtliche Glättewarnung, Quellenlage. |
| F4 | Radar-Ebene und Gold-/Bronze-Grenzen in der DWD-Karte | DONE – 3.8.29 (Teil) | Radar über `weather.precipitation.layer` (raster_tile, 5 min, nur offene Karte), Präzise/Weich, Grenzen admin_level 4/6 aus OpenFreeMap. Offen: eigene Fachkarte „Regionale Wetterlage“ mit Zusammenfassung (Glätte/Nebel/Niederschlag/Tendenz). |
| F5 | „Niederschlagsentwicklung“ | DONE als Modellstufe – 3.8.29 | MOSMIX stündlich 12 h (Beginn, Dauer, Menge, Wahrscheinlichkeit, Entwicklung), klar als Modell gekennzeichnet. **Offen (eigener WR-Baustein):** Radar-Nowcast mit Zugbewegung (RADVOR oder Bewegungsanalyse, §10.8/10.9) für minutengenaue Aussagen. |
| S13 | (nächster Schritt) Radar-Ebene und Gold-/Bronze-Grenzen aus WeatherRouter in der DWD-Karte (WR-Capabilities prüfen: `weather.radar.precipitation`/`weather.precipitation.layer`, DWD-Warngebiete) | TODO | |
| S7 ★ | Designvorschau Meldungsfenster | DONE – Drop-down abgenommen 19.12. | `frontend/preview-dwd-005.html`, Bilder `previews/DWD-005/`. |
| S8 | Meldungen in der Karte | DONE | `dwd-messages.js` (`updateDwdMessages`, `paintDwdMessages`, `dwdMessagesClick`), Host `[data-dwd-messages-host]` unter der Warnzeile, Aufruf aus `_paintDwdOverview`; nur DWD-Ansicht + PRO. Lokale Blitzrollen (Blitzortung) bevorzugt, WR-Rückfall über `resolveLatest` (pro-diagnostics) höchstens alle 2 min, nie parallel. Test 5/5. |
| S9 | Native PRO-Optionen + Lieferung 3.8.22 | DONE – **STOPP DEV-Abnahme VM109** | Abschnitt `pro` (`observation_radius_km` 10–100, Standard 30; `lightning_source` auto/local/router) in `model.py` (Default + Prüfung, alt ohne `pro` gültig), Optionsschritt `pro` in `config_flow.py` (Schieberegler + Auswahl), Übersetzungen de/en/strings, Frontend `validateConfiguration` + `proSettings`, Karte übergibt Radius/Quelle an `updateDwdMessages`; `beispiel.yaml`. Quellenzeile neutral „Lokale Blitzerkennung (Home Assistant)“. Tests: Node 22/22, pytest `tests/unit/test_dwd005_pro_options.py` 7/7 (`--noconftest`). Rückfall 3.8.21 `cf78883`. |
| S10 | DEV-Lieferung 3.8.21 | DONE – **STOPP DEV-Abnahme VM109** | Version/Runtime/Manifest (neu `dwd-messages.js`), gezielt Node 21/21, Browser 390/1440 mit/ohne WR. Rückfall 3.8.20 `0eeb46c`. |
| S7b | Karten-Platzhalter (Christian 19.12.: „direkt mit einbauen“) | DONE | `dwd-map-slot` ab 900 px Kartenbreite rechts im Drop-down, Reminder für DWD-005 Stufe 2. |
| **Später (eigene Freigaben)** | DWD-002 Prognose, DWD-003 Straßenwetter, DWD-005 Stufen 2–4 (Radar-Karte, Stationsring – braucht WR-Erweiterung, Annäherung), Menüfilterung §6.3 | QUEUED | |

| S6b ★ | PRO-Stempel im GewitterRadar-Look (Wunsch Christian 19.12.): Stempel aus `gewitterradar-pro-wordmark-v1.png` (GR `183c8fd1`) mit den Lücken des Originals freigestellt → `frontend/assets/wsp-pro-stamp.webp` (330×233). Mobil/Querformat über dem Bandende, ab 1100 px neben der Wortmarke mit „powered by“. Vorschau `previews/DWD-006/pro-stamp-gr-look.jpg`. | DONE – Variante „wie gezeigt“ freigegeben 19.12. 14:08, geliefert als 3.8.20 DEV; ohne WR kein Stempel (Browserprüfung `absent`) | **STOPP DEV-Abnahme VM109** |

## Befunde
- 2026-12-19: `frontend/tests/test-dwd-001-overview.mjs` hat schon auf `b574135` (3.8.18) 3 Fehler (Erkennung bleibt `not_checked` statt `optional`/`ready`; vermutlich geänderter Erkennungsablauf im Diagnose-Cockpit). Ursache: Test importierte `pro-diagnostics.js?v=3.8.17`, Laufzeit `?v=3.8.18` (zwei Modulinstanzen). Behoben in S0a, Prüfungen unverändert.

## Offene Abnahmen (nicht Teil dieses Plans)
- WR 1.0.5.9 DEV (WR-DWD-005/006): Diagnose vom 17.12. zeigt `municipality_coverage_proven`/`no_active_warnings`; CDC-Takt noch länger beobachten.
- WSP 3.8.17 (DWD-001/004) und 3.8.18 (Diagnose-Cockpit): Realabnahme VM109.

### Nachtrag 2026-12-19 · 3.8.30 / WR 1.0.6.2
- **F4 Regionale Wetterlage:** fertig (Karte mit Radar und Grenzen, Warnungen, Zusammenfassung).
- **F5 Radar-Nowcast:** fertig als Punktreihe am Standort: WR-Befehl `weather_router/consumer/precipitation_nowcast` (DWD-WMS „Niederschlagsradar“, RV/RADVOR, GetFeatureInfo, 5 min bis +120 min). WSP zeigt Beginn als Zeitfenster, Dauer, Spitze, Menge, Entwicklung; ohne Nowcast MOSMIX-Rückfall.
- **Offen:** Zugrichtung/Verlagerung („nicht bewertet“), eigene Premium-Kartenstile, PMTiles, Stationsring. GetFeatureInfo-Antwortformat am DWD-GeoServer nur auf VM109 prüfbar.
- **Einspielreihenfolge:** erst WR 1.0.6.2 (Loader 349), dann WSP 3.8.30.

### Stand 2026-12-19 21:10 · WSP 3.8.32 / WR 1.0.6.3 (Übergabe, Claude)
**Installiert und von Christian bestätigt:** WR 1.0.6.3 (Loader 350, `deploy/dev` `ed4aa123`) + WSP 3.8.32 (`develop/v3.8` `e696e5f8`). Radar-Nowcast funktioniert, Antwortzeit nach Puffer „deutlich besser“. DWD-Karte läuft in allen 5 OpenFreeMap-Stilen inkl. Vorschaubildern.

**Heute geliefert (nach 3.8.29):**
- 3.8.30: Fachkarte Regionale Wetterlage (F4); Niederschlagsentwicklung mit Radar-Nowcast 120 min/5 min (F5), MOSMIX als Rückfall.
- 3.8.31: Fachkarten-Datenvorrat (`prefetchFachkarten`, `cached` in `frontend/fachkarten.js`, 5 min frisch / 30 min Sofortanzeige); Glättestufen = Achsenstufen (Gering, Leicht, Mittel, Hoch, Akut); Überschriften einzeilig.
- 3.8.32: letzte X-Achsenbeschriftung nicht mehr abgeschnitten; „kurz, etwa 5 min“.
- WR 1.0.6.2: `weather_router/consumer/precipitation_nowcast` (DWD-WMS „Niederschlagsradar“, GetFeatureInfo). WR 1.0.6.3: Puffer + Hintergrundaktualisierung alle 5 min für angefragte Punkte.

**Befund/Fehler (behoben):** Seit WR 1.0.6.0 waren `__pycache__/*.pyc` eingecheckt → DRA `tree_path_invalid`, kein Update angeboten. Entfernt, `.gitignore` ergänzt. Vor jedem WR-Commit `git ls-files | grep -c pyc` = 0 prüfen.

**Offen, Reihenfolge:**
1. ~~erledigt 3.8.33~~ WSP-Layout: aufgeklapptes „Wetter-Meldungen“-Fenster überdeckt die Kachel darunter (Text „Ø im Zeitraum“ schaut hervor); Kartenschild „DWD-Karte · Beobachtungsraum“ liegt über Ortsnamen; Vorschaubilder Dunkel/Nachtblau Ausschnitt leicht nach unten.
2. (3.8.34: Radar jetzt über `resolve_mosaic` wie GR – auf VM109 bestätigen) Radar-Kartenebene fehlt (keine „Präzise/Weich“-Schalter ⇒ `resolveLatest` für `weather.precipitation.layer`/`weather.radar.precipitation` liefert kein `raster_tile`). Christian liefert Export2Git aus WR; Nowcast (gleiche DWD-Quelle) funktioniert.
3. (3.8.35 umgesetzt, Optik auf Gerät abnehmen) Eigene Premium-Kartenstile (Platin, Bronze, Graphit, Mitternachtsblau), später PMTiles.
4. Zugrichtung/Verlagerung des Niederschlags (derzeit „nicht bewertet“).
5. Warnungen „Gebiet nicht vollständig zuordenbar“ = WR-DWD-005 (WR-seitig).
6. Stationsring (WR-Erweiterung nötig); Abnahme aller Fachkarten auf VM109 bei echtem Wetter.

**Idee (nicht freigegeben):** DRA-Panel soll empfohlene Quelle aus `deploy-relay-channel.json` oben mit Versionsnummer anzeigen, Rest einklappen; optional Tags `wr-<Version>` je Lieferung. Christian fand die Quellenliste unverständlich.

**Rückfälle:** WSP 3.8.31 `0d26d1c` → 3.8.30 `c47cbd7` → 3.8.29 `1a8a703`. WR 1.0.6.2 `082c6301` → 1.0.5.9 `2e306faa`.

### Befund 2026-12-19 21:26 · Radar-Nowcast liefert falsche Werte (P0)
- Starkregen am Standort (GewitterRadar-Radar zeigt flächigen Niederschlag über HH/SH), WSP 3.8.32 zeigt „Kein Regen bis 21:55“, 0,0 mm; Kurve endet nach ca. 30 min.
- Vermutung: `parse_feature_value` in WR `dwd_radar_nowcast.py` liest das falsche Feld (erste numerische Property, evtl. Farbband/Index) oder falsche Einheit (RV evtl. mm/5 min bzw. 1/100 mm); späte Vorhersage-Frames liefern `None`.
- Nächster Schritt: echte GetFeatureInfo-Antwort bei Regen ansehen (Christian öffnet die URL im Browser), Feld + Einheit festlegen, Test mit echter Antwort, WR 1.0.6.4. Bis dahin Nowcast nicht vertrauen.
- Hinweis: GewitterRadar zeigt Radar-Kacheln korrekt ⇒ für die fehlende Radar-Ebene in der WSP-DWD-Karte prüfen, welche Capability/Quelle GR nutzt.

### Stand 2026-12-21 00:30 · WSP 3.8.36 / WR 1.0.6.4 (+ Vorbereitung)
- Ausgeliefert, noch nicht auf Gerät geprüft: WR 1.0.6.4 (`5a489587`, Nowcast liest `RV_ANALYSIS` ×12), WSP 3.8.33 (Layout), 3.8.34 (Radar über `resolve_mosaic`), 3.8.35 (Premium-Kartenstile Platin/Bronze/Graphit/Mitternachtsblau), 3.8.36 (Beobachtungsraum 10–150 km). Aktuell `develop/v3.8` = 3.8.36.
- Vorbereitet, NICHT ausgeliefert: WR-Branch `claude/wr-radar-motion` (`2977af33`) mit `dwd_radar_motion.py` (Zugrichtung per Kreuzkorrelation, Vorhersage entlang der Zugbahn bis 150 km) + 3 Tests. Nächste Schritte: Rasterbeschaffung klären (GetMap-Rohwerte?), WS-Befehl `precipitation_motion`, Puffer, WSP-Anzeige („Regen 12 km südwestlich · Ankunft ca. 21:40“), Zuverlässigkeit je Vorlaufzeit.
- Abnahme durch Christian offen: Nowcast bei Regen, Radar auf DWD-Karte, Optik der Premium-Stile, Regler 150 km.
- Vorbereitung ergänzt (00:45): WR-Branch `claude/wr-radar-motion` (`3c22add3`) jetzt auch mit Rasterabruf per GetMap-GeoTIFF + Parser (DWD-Format ungeprüft). WSP-Branch `claude/wsp-motion-prep` (`d194ac9d`): `frontend/precip-motion.js` (Texte „aus Südwest · 34 km/h“, „Regen 12 km südwestlich · Ankunft ca. 21:40“, Zuverlässigkeit je Vorlaufzeit) + Test, nicht eingebunden.
- 2026-12-21 01:00: ausgeliefert WR 1.0.6.5 (`dc6c9aab`, `precipitation_motion`) + WSP 3.8.37 (Zugrichtung/Regen in Zugrichtung in der Fachkarte). Rasterformat (GeoTIFF) am DWD ungeprüft – liefert WR `raster_format_unsupported`, bleibt Anzeige „nicht bewertet“.
- 2026-12-21 01:15: WR 1.0.6.6 (`1a330d63`): `precipitation_motion` probiert GeoTIFF und TIFF, meldet sonst in `detail`, was der DWD lieferte (png / xml-Fehlertext). Auf VM109: Befehl in den Entwicklerwerkzeugen bzw. WR-Export prüfen → bei `png` Legenden-Rückrechnung bauen.
- 2026-12-21 01:30: WSP 3.8.38 (fehlerhaft, ersetzt durch 3.8.39) – Meldung „Regen nähert sich aus …“ (dwd-messages `updateRainApproach`, Quelle Fachkarten-Vorrat `cachedMotionSummary`). Befund behoben in 3.8.43: „Eigene Station jetzt“ nutzt AIE-Messwerte (rain_rate bzw. rain5×12).
- 2026-12-21 01:45: WSP 3.8.40 – Pfeil der Zugrichtung + Regenzonen-Punkt auf der DWD-Karte (`mapFeatures({motion})`, Ebenen `wsp-motion-line`/`wsp-motion-rain`).
- 2026-12-21 02:00: WR 1.0.6.7 (`c0ff9008`) – `precipitation_motion` Rückfall farbiges PNG + DWD-Legende (`method: png_legend`). Damit sollte die Zugrichtung auch ohne Rohwert-TIFF laufen; Genauigkeit = Farbklassen.
- 2026-12-21 02:10: WR 1.0.6.8 (`5b9b0605`, Nowcast-Wiederholung, `missing_frames`) + WSP 3.8.41 (Hinweis fehlende Radarbilder).
- 2026-12-21 02:20: WSP 3.8.42 – Regionale Wetterlage: Radar über `resolve_mosaic` + Zugrichtungspfeil.
- 2026-12-21 02:40: WR 1.0.6.9 (`81b6ae99`, Brücke v4 mit `async_consumer_precipitation_motion`) + WSP 3.8.45: HA-Sensoren `binary_sensor.wetterstation_regen_naehert_sich`, `sensor.wetterstation_regen_ankunft` (rain_approach.py, alle 5 min). Vorbestehender Testfehler test-v3811-optional-router Nr. 14 unverändert.

### 2026-12-23 · WSP 3.8.50 / WR 1.0.7.0 (Claude, nach Codex-Übergabe 3.8.49)
- WR 1.0.7.0 (`dca998a2`): leere DWD-Nowcast-Antwort = Datenlücke (`null`), nicht 0 mm/h – Christian-Freigabe 23.12.
- WSP 3.8.50: Ortsbefund (`localEvidence` in dwd-road.js / `local_evidence` in road.py, gemeinsame Fälle), AIE-Glättezustände in der Straßenbewertung, priorisierte Gefahren (`frontend/hazards.js`, `hazards.py`, Sensor `sensor.wetterstation_gefahr`, Leiste + Meldungen), Umgebung: `pro.road_station_max_km` (5–100, Standard 30), Zugrichtung = Beobachtungsraum.
- Geprüft: gezielte Node-Tests (10 Dateien, 79 Tests) und `tests/unit` (49). Nicht geprüft: Browser-/Gerätedarstellung der Gefahrenleiste; echte DWD-Warntexte gegen die Zuordnung `warningHazard` (Regex auf Ereignis/Überschrift).
- Offen/Ideen: Böen-Prognose (MOSMIX FX) für vorhergesagte Sturmböen, Schnee-/Glätteprognose aus MOSMIX (Niederschlagsart), Warnungen auch für den HA-Sensor (bisher nur Frontend).
- 2026-12-23 abends: WSP 3.8.51 – vorhergesagte Gefahren aus MOSMIX (`forecastHazards` / `forecast_hazards`, gemeinsame Fälle), Leiste, Glättekarte, Sensor. Erledigt damit: Böen- und Schneeprognose. Ungeprüft: ob WR für `weather.point.wind_gusts`/`weather_code`/`temperature` den DWD-MOSMIX-Kandidaten liefert (Katalog freigegeben?) – sonst bleiben die Prognosegefahren leer.

### 2026-12-23 abends · WSP 3.8.53 / WR 1.0.7.1
Vollständige Übergabe: [`docs/V3.8.53-UEBERGABE-GEFAHREN-UMGEBUNG.md`](../V3.8.53-UEBERGABE-GEFAHREN-UMGEBUNG.md). Kurz: Warnstatus-Fehler behoben, Warnungen im Sensor, Stationsring, Hochwasser/Sturmflut (Warnungen), Hitze, UV, Selbstkorrektur. Offen: Pegel/BSH als WR-Provider (Freigabe nötig), Pollen, Realabnahme VM109.

### 2026-12-23 spät · WSP 3.8.54 / WR 1.0.7.2
Pegel (WSV PEGELONLINE, von Christian freigegeben, Opt-in) und Pollen (CAMS, über bestehenden WR-Provider) ergänzt; Nachtrag in der Übergabe. Einbau-Reihenfolge: WR 1.0.7.2 → WSP 3.8.54. Offen: BSH-Wasserstandsvorhersage (nicht freigegeben), Realabnahme VM109.


## DWD-Warnungscenter · V3.8.60 DEV (24.12.2026)

Christian Köhler · Live-belegte Warngebietsreparatur mit WR 1.0.7.3; ruhige normale Ansichten, PRO-Warnungscenter, offizielle Polygonkarte/Einzeltexte und begrenzte Pool-Historie. [Bericht und QA](../dwd/WARNCENTER-V3.8.60.md). DEV-Bereitstellung, danach gemeinsame manuelle VM109-Abnahme; keine Installation/FINAL-Freigabe. FUTURE-MAP-001 bleibt FUTURE / PLANNED, keine Engine-Migration in diesem Auftrag.
