# Schlachtplan DWD · Weather Station Premium (ab 3.8.18)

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
| S7 ★ | Designvorschau Meldungsfenster | REVIEW – wartet auf Designabnahme | `frontend/preview-dwd-005.html` (`?scenario=ready&view=master_dwd&open=1`, `&msgs=0`, `&wide=1`), Bilder `previews/DWD-005/`, Aufnahme `tests/capture-dwd-005-preview.py`. Drop-down nach Vorgabe Christian 19.12.: Knopf „Wetter-Meldungen · N neu“ mit Silber-Chevron (wie Premium-Dropdown) unter der Warnzeile; das Fenster liegt als Ebene darunter und verschiebt keine Kacheln. Meldungen aus simulierten Blitzwerten mit der echten Logik. |
| S8 | Meldungslogik | IN_PROGRESS – Logik fertig, Einbindung nach S7 | `frontend/dwd-messages.js`: Stufen in Dritteln, Hysterese 5 % (≥1 km), Meldung nur bei Beginn/näher/entfernt/Richtungswechsel/Ende, Ablauf 3 h, max. 40, nur Sitzung, Standort-ID `home`. **Blitzquelle (Christian 19.12.):** lokale Rollen `lightning_distance`/`lightning_azimuth` (z. B. Blitzortung, auf beiden HAs vorhanden) werden bevorzugt (`chooseLightning`, Modus `auto`/`local`/`router`), WeatherRouter (FMI) nur Rückfall. Frisch = Entfernung ≤20 min aktualisiert. Test `test-dwd-005-messages.mjs` 4/4. Offen: WR-Abruf nur in DWD-Ansichten/gedrosselt, Einbindung. |
| S9 | Native Optionen: „Beobachtungsraum“ 10–100 km (Standard 30) **und „Blitzquelle“ automatisch (Standard) / nur lokal / nur WeatherRouter**, dokumentiert in `beispiel.yaml` | BLOCKED (S7) | |
| S10 | DEV-Lieferung. **STOPP.** | BLOCKED | |
| S7b | **Reminder (Christian 19.12.):** rechte Hälfte des breiten Drop-downs ist für die DWD-Karte (Stufe 2: Radar, Blitze, Beobachtungsraum) reserviert; im Entwurf als gestrichelter Platzhalter `dwd-map-slot` (Option `mapSlot`, erst ab 900 px Kartenbreite). Ob der Platzhalter auch in der DEV-Lieferung sichtbar sein soll, entscheidet Christian. | OFFEN | |
| **Später (eigene Freigaben)** | DWD-002 Prognose, DWD-003 Straßenwetter, DWD-005 Stufen 2–4 (Radar-Karte, Stationsring – braucht WR-Erweiterung, Annäherung), Menüfilterung §6.3 | QUEUED | |

| S6b ★ | PRO-Stempel im GewitterRadar-Look (Wunsch Christian 19.12.): Stempel aus `gewitterradar-pro-wordmark-v1.png` (GR `183c8fd1`) mit den Lücken des Originals freigestellt → `frontend/assets/wsp-pro-stamp.webp` (330×233). Mobil/Querformat über dem Bandende, ab 1100 px neben der Wortmarke mit „powered by“. Vorschau `previews/DWD-006/pro-stamp-gr-look.jpg`. | DONE – Variante „wie gezeigt“ freigegeben 19.12. 14:08, geliefert als 3.8.20 DEV; ohne WR kein Stempel (Browserprüfung `absent`) | **STOPP DEV-Abnahme VM109** |

## Befunde
- 2026-12-19: `frontend/tests/test-dwd-001-overview.mjs` hat schon auf `b574135` (3.8.18) 3 Fehler (Erkennung bleibt `not_checked` statt `optional`/`ready`; vermutlich geänderter Erkennungsablauf im Diagnose-Cockpit). Ursache: Test importierte `pro-diagnostics.js?v=3.8.17`, Laufzeit `?v=3.8.18` (zwei Modulinstanzen). Behoben in S0a, Prüfungen unverändert.

## Offene Abnahmen (nicht Teil dieses Plans)
- WR 1.0.5.9 DEV (WR-DWD-005/006): Diagnose vom 17.12. zeigt `municipality_coverage_proven`/`no_active_warnings`; CDC-Takt noch länger beobachten.
- WSP 3.8.17 (DWD-001/004) und 3.8.18 (Diagnose-Cockpit): Realabnahme VM109.
