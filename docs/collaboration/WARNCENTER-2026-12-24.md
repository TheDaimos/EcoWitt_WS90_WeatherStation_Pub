# DWD-Warngebietsreparatur und Premium-Warnungscenter · Arbeitsstand

Christian Köhler, ursprünglicher Schöpfer und Projektgründer. Auftrag 24.12.2026, Umsetzung Codex auf Claudes Entwicklungsgrundlage.

## Aktueller Abschluss · 3.8.60 DEV / WR 1.0.7.3

Implementierung, gezielte QA, echte Installations-ZIPs, versionsgleiche interaktive Demo und Quellen-/Grafik-/Prüfsummennachweise sind abgeschlossen. [Endbericht](../dwd/WARNCENTER-V3.8.60.md), [Bereitstellungsmanifest](../dwd/WARNCENTER-V3.8.60-DELIVERY.json). Paketierte Source-SHAs: WSP `117881706bf80571c1c54479a593e003b09c8b41`, WR `50443665cc0f023cabf033b39cb0308e3f6637d6`. 76 JS / 44 Python / 17 WR / 16 Browser-Szenarien bestanden. Native und portable Prüfung sind über denselben unveränderten Runtime-Manifesthash verbunden. Vorherige kombinierte/parallel ausgeführte Software-WebGL-Läufe hatten Timeouts; finale begrenzte isolierte Läufe sind erfolgreich, keine Dauerlast-/Geräteabnahme behauptet.

DWD live: fünf fehlende Küsten-/Seenpolygone aufgelöst, ungeklärt 5→0 am öffentlichen Beispielpunkt; ohne Abdeckungsbeweis weiterhin keine Entwarnung. NINA/LHP ignorierte Punktkoordinaten ebenfalls tatsächlich repariert, unabhängig vom DWD-Status. Kein neuer Provider, keine andere Kartenengine, keine privaten Standortdaten oder Betreiberbilder im öffentlichen Index.

**A–F zur DEV-Prüfung bereit. STOPP zur gemeinsamen manuellen VM109-Abnahme. Nichts installiert, keine Konfiguration/Neustarts/VM101-/FINAL-/develop-v3.7-Änderung.** Die folgenden Abschnitte sind die fortlaufenden historischen Zwischenstände, keine noch offenen Implementierungsschritte.

## Verifizierte Ausgangsstände

- WSP `develop/v3.8`: 3.8.59 DEV, `361601b1239563493ca0a30f904ee91d0bd4f90f`.
- WeatherRouter `deploy/dev`: 1.0.7.2, Loader 359, `c421d7c58992aef72fa3c07f351f93c8a1292f5d`.
- WSP-Arbeitsbaum: `C:/Git/Work/Staging/wsp-v38-polish`.
- Isolierter WR-Arbeitsbaum am aktuellen DEV-Stand: `C:/Git/Work/Staging/wr-warning-center-20261224` (detached; spätere Synchronisierung ausschließlich `HEAD:deploy/dev`). Der ältere WR-Arbeitsbaum und seine unversionierten Dateien werden nicht geändert.

## Checkpoints und Reihenfolge

| Checkpoint | Inhalt | Stand |
|---|---|---|
| A | WR: amtliche Kennungen/Geometrien, lokale Vollständigkeit, unabhängige Quellen, Pool/Recovery | Analyse läuft |
| B | WSP: gemeinsame JS-/Python-Warnbewertung, Diagnose-/Gefahrensensor-Parität | folgt A |
| C | Normale Ansichten: warnungsfrei ohne Fläche, aktive Warnungen kompakt, Einschränkung dezent | offen |
| D | Eigenständige PRO-View „Amtliche Wetterwarnungen“ mit bestehender Navigation | offen |
| E | Einzelwarnungen, amtliche Warnstufe, viewportbezogene Karte, regionale Relevanz, vorhandene Pool-Historie | offen |
| F | gezielte Tests, Grafikinventar ≥4×, interaktive Szenariendemo, DEV-Pakete/SHA-256, STOPP vor manueller Abnahme | offen |

Für diesen neuen Auftrag ist eine interaktive, versionsgleiche Warnungscenter-Demo ausdrücklich gefordert. Die frühere Demo-Ausnahme für die Logo-Zwischenversion gilt nicht für diesen Auftrag. Keine Gesamtsuite ohne konkreten Anlass, keine sachfremden Refactorings, keine neue Gefahrenleiste, keine neue Kartenengine. Bestehende Wetterstation, Sensoridentitäten, Gefahrenbewertung, lokale Meteorologie und Prognose-Selbstkorrektur schützen.

## Bereits am aktuellen Code bestätigt

- WR `providers/dwd.py`: nach der räumlichen Auswahl führt jeder positive `excluded_missing_geometry`-Zähler bei leerer Ergebnisliste zu `partial_geography`, noch vor der Auswertung einer bestätigten Gemeindeabdeckung.
- WR `storage_cap_query.py`: fehlende Polygone werden bisher nur für vollständig bekannte Gemeinde-WARNCELLIDs (8 + 8 Ziffern) ergänzt. Für jede sonstige noch gültige Meldung ohne Geometrie steigt der Ausschlusszähler unabhängig von tatsächlich belegbarer Ortsfremdheit. Eigene Standortabdeckung und Vollständigkeit der Meldungszuordnung sind verschieden.
- WR `dwd_warning_areas.py`: vorhandene gedrosselte, zusammengefasste Gemeinde-WFS-Abfragen und grobe Standortzellen; exakter Punkttest lokal. Noch keine nachhaltige Berücksichtigung weiterer tatsächlich gelieferter amtlicher Gebietstypen.
- WSP `normalizeDwdWarnings`: derselbe Zähler macht die Antwort pauschal unvollständig. WSP darf bestätigte Ortsfremdheit künftig nur auf belegte additive Router-Evidenz stützen; unbekannte alte Antworten bleiben konservativ.
- CAP-Originale und historische Generationen liegen bereits im zentralen WR-Speicherpool (`storage_cap.py` / `storage_cap_query.py`, konfigurierbare Aufbewahrung). Kein zweiter Warnungsspeicher in WSP.

Dies sind Codebefunde; noch keine abgeschlossene Ursachenreparatur oder erneute VM109-Realabnahme. Nächster Schritt: tatsächliche DWD-CAP-Geocodes/Gebietstypen und vorhandene Tests prüfen; räumliche Klassifikation um gesicherte Kennungszuordnung erweitern und ortsfremde gegen möglicherweise relevante unaufgelöste Meldungen unterscheiden. Danach gemeinsame quellenspezifische Zustandsbewertung und kompatible Consumer-V1-Ergänzung.

## Grenzen und Wiederaufnahme

- Kanonische WR-Entwicklung ausschließlich privat `TheDaimos/weather-router-dev@deploy/dev`; `weather-router-dev-pub` ist nur freigegebener öffentlicher Teststand, keine Installationsquelle.
- Private Actions absolut ausgeschlossen. Vor privatem Commit Trigger prüfen. Aktuelle Workflow-Dateien: `validate-m2.yml` nur Push `main`/`feature/**` und PR; Grafikworkflow nur Push `main` mit Assetpfad sowie Dispatch. Kein PR/Dispatch, nur `deploy/dev`-Push mit `[skip ci]`.
- Reale Diagnoseexporte ausschließlich privat `Project-Log-And-Export@main`; keine privaten Koordinaten/Bilder/Rohberichte im öffentlichen WSP-Repository.
- Wetterdaten/rekonstruierbare Indizes ausschließlich in WRs bestehendem backupausgeschlossenen Speicher unter `/config/.cache/weather_router/`, Pfade aus `storage_paths.py`, Limits/Aufbewahrung erhalten. Keine neuen Provider ohne Freigabe und keine WSP-DWD-Hintergrundabrufe.
- WSP-main/FINAL, WR-main/FINAL, PROD VM101 bleiben unverändert. Keine automatische Installation, Konfigurationsänderung oder Neustarts auf VM109. Abschluss ist STOPP zur manuellen DEV-Abnahme.
- Vor Fortsetzung aktuelle Remote-HEADs prüfen; diese Datei und beide HANDOVER-Einstiege mit Befunden, tatsächlichen Tests und nächstem Schritt fortschreiben. Versionsnummern erst nach Prüfung der nächsten freien DEV-Identitäten vergeben.

Relevante WSP-Basis: `docs/V3.8.53-UEBERGABE-GEFAHREN-UMGEBUNG.md`, CHANGELOG bis 3.8.59, DWD-Schlachtplan, FUTURE-MAP-001. WR: AGENTS, HANDOVER, Bootstrap/Provider-Isolation, Storage-Persistenzregel, Consumer-V1-Vertrag. Frühere Fehlerbehebungen (u. a. WSP 3.8.55 Store-Import, DWD-/OPERA-Komposit 3.8.58, Windbogen 3.8.59) nicht erneut implementieren oder zurücksetzen.

## Checkpoint B · 24.12.2026

WR Checkpoint A synchronisiert: `d1790d559cf7e7477cbf2078ae4c8d5d0d382f24`. Ursache an Live-CAP bestätigt: fünf Meldungen ohne Polygon für drei Küstenabschnitte und zwei Bodenseegebiete, bisher nicht durch Gemeindeauflösung erfasst. WFS-Capabilities erreichbar; Einzel-Features bei Recherche 502/Timeout, keine reale Polygon-Abnahme.

WSP: gemeinsame JS-/Python-Evidenzregel mit identischen Fixtures, strikte Trennung aktiv/angekündigt/abgelaufen/aufgehoben, amtliche Stufe nur aus explizitem Provider-Nachweis. Angekündigte oder historische Meldungen lösen keine aktuelle örtliche Gefahr aus. Bestehende meteorologische Mess-/Modellbewertung bleibt bestehen. Hochwasserherkunft im Quellcode: bestehender LHP/NINA-Warnfeed oder opt-in WSV-Pegel mit providerseitigem MHW/HSW-Status; keine DWD-Warnung aus einem Pegel ableiten. Gefahrenleiste verwendet vorhandene Premium-Grafiken statt Emoji; Quellenbezeichnung bleibt sichtbar.

Gezielt ausgeführt: `node --test frontend/tests/test-warning-center.mjs frontend/tests/test-dwd-004-warning-status.mjs frontend/tests/test-v3813-dwd-warnings.mjs frontend/tests/test-hazards.mjs` → 63 bestanden im Arbeitsbaum. Python-Parität separat via runpy: 2 Checks bestanden. Globales WSP-pytest ohne HA-Testumgebung scheitert bereits am fehlenden Plugin `pytest_homeassistant_custom_component`; nicht als fachlich fehlgeschlagen oder bestanden verbucht. Der aktuelle neue Center-/Normalansichten-Code ist noch in Bearbeitung; keine installierbare DEV-Abnahme in diesem Checkpoint.

Nächster Schritt: tatsächliche Browserdarstellung, Kartenlifecycle und neue read-only Pool-Consumer-Schnittstelle prüfen, Zwischenstand C/D/E sichern, danach konsistente Version/Runtime/Artefakte und abschließende gezielte QA. Keine Installation oder VM-Änderung.

## Checkpoints C/D/E · erste ausführbare Oberfläche

Normale Ansichten: bestätigte warnungsfreie Lage ohne Leiste und ohne Platzbedarf; aktive Warnung kompakt mit vorhandenem Premium-Emblem, regionale Warnungen ausdrücklich Umgebung; echte Einschränkung als dezentes Info-Symbol. Kein Emoji-Hochwasserknopf mehr. PRO-Menü erhält unabhängig von der Warnanzahl den Einstieg Amtliche Wetterwarnungen. Neue View verwendet vorhandenen Premium-Dialograhmen, Original-Close/Info/Chevrons, denselben Warnungszustand und dieselbe MapLibre-Instanzverwaltung. Keine Engine-Migration (FUTURE-MAP-001 bleibt FUTURE/PLANNED).

Read-only WR-Katalog bietet unveränderte Einzeltexte, explizite amtliche Stufen, aktuelle/angekündigte/regionale/historische Meldungen. Filter bleiben sichtbar gekennzeichnet. Karte: echte scharfe Warnpolygone, Standort/Radien, Auswahl und Hervorhebung; keine Radarabrufe im Warnungscenter. Originale CAP-/BKG-Hinweise werden aus den Daten übernommen. Keine zweite lokale Historie. Catalogue-Verfügbarkeit wird als additive Discovery-Erweiterung angekündigt; ältere WR behalten den konservativen Punktpfad. Normaler Hintergrundabruf fordert keine Historie an.

Browser: mobile Szenarien bereits durchlaufen; 768px und 1280px Mehrfachwarnung einzeln erfolgreich. Ein langer kombinierter Software-WebGL-Browserlauf blieb nach mehreren Kartenzyklen hängen; deshalb isolierte, begrenzte QA-Läufe pro Größe, keine behauptete Dauerlastabnahme. Gefundener mobiler Kartenrand-Überlauf und Wiederöffnungs-Lifecycle behoben. Vollständige finale Browser-/Standalone-/Artefaktprüfung steht noch aus. Simulierte QA bleibt von Live-DWD und realer VM109 getrennt.
