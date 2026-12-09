# Ergebnis WSP-PROD-001…010 · Einrichtungsassistent · V3.6.12 DEV

Auftrag: `docs/handoffs/2026-12-09-PROD-SETUP-WIZARD-CLAUDE.md` (Referenzcommit 721eff6). Arbeitsstand ist `develop/v3.6`, nicht V3.5.6 FINAL.
Rollback-Referenz: V3.6.11 DEV = Commit `bc49aec` auf `develop/v3.6`. Es gibt kein neues Tag und keinen Release. FINAL, `main`, PROD sowie Releases und Tags sind unverändert.
Simulation und Realität sind getrennt: Alle Browserprüfungen laufen gegen die native Demo mit anonymisierten Mock-Metadaten. Die HA-Prüfungen nutzen den HA-Core-Testharness (HA 2026.9.0) mit synthetischen Registry-Einträgen. Die reale Geräteabnahme (Desktop, iPad, Android, echte Registry) und die FINAL-Freigabe macht der Betreiber.

## 1. Bestandsaufnahme

FINAL `frozen/v3.5.6` und DEV V3.6.11 waren in `discovery.py`, `configuration-center.js`, `sensor-ui.js`, `model.py`, `catalog.json` und `engine.py` bis auf Versionsmarker gleich. Daraus folgt: **Keiner der zehn Befunde war in DEV schon behoben.**

| ID | Befund (PROD 3.5.6) | Ursache | Dateien |
|---|---|---|---|
| 001 | Die Diagnose im Assistenten zeigte keine sichtbare Reaktion. | `say()` schrieb in ein verstecktes Feedback-Element außerhalb des Assistenten, und es gab keine eigene Anzeige. | configuration-center.js |
| 002 | Die Geräteauswahl mischte Telefone, Taster und Stationen. | Es gab nur ein grobes Merkmal `weather` und keine Kategorien; mobile_app-Geräte galten als geeignet. | discovery.py, configuration-center.js |
| 003 | Die Geräteschaltfläche behielt nach der Auswahl den alten Namen. | Das Label wurde erst beim Seitenwechsel neu gezeichnet, und `aria-pressed` folgte dem gespeicherten statt dem Entwurfsgerät. | configuration-center.js |
| 004 | „Manuell zugeordnet“ erschien bei unveränderten bzw. automatisch erkannten Quellen. | Die Herkunft wurde gegen die gespeicherte Konfiguration verglichen. Übernommene Altzuordnungen ohne `origin` (Backend `dict(previous)`) fielen auf „manuell“ zurück, und die Zeilen wurden nach der Picker-Auswahl nicht neu gezeichnet. | configuration-center.js |
| 005 | Der Blitzortung-Zähler (Einheit `↯`) war nicht wählbar. | `↯` fehlte in der Zähler-Einheitenliste, ebenso `state_class` `total`. | discovery.py |
| 006 | Blitzquellen zweier Standorte wurden vermischt. | Es gab keine Gruppierung nach Standort; jede Rolle wurde einzeln vorgeschlagen. | discovery.py, configuration-center.js |
| 007 | Zeilen in Auswahllisten überlagerten sich (iPad). | In Chromium ließ sich das nicht nachstellen (1–500 Einträge). Vermutete Ursache: Grid- bzw. Höhenberechnung in WebKit/HA bei `button`-Zeilen mit fester Höhe. | configuration-center.js (zentrales CSS) |
| 008 | Gerätetemperaturen und Statistik-/Trendsensoren standen gleichrangig unter Innentemperatur. | Es gab keine semantische Unterscheidung technischer Messungen. | discovery.py, configuration-center.js |
| 009 | Der Innentaupunkt war nur messbar, nicht berechenbar. | Katalog: „keine neue Berechnung“; es gab keine Engine-Logik. | catalog.json, engine.py, sensor-ui.js |
| 010 | DWD-Straßenwetter | Neue Anforderung, im Code nicht vorhanden. | – |

## 2. Änderungen

- **001:** Die Schaltfläche „Technische Diagnose“ ruft `weather_station_premium/setup` neu ab und zeigt im Assistenten den Bereich `#cc-diagnosis` (Backend, Frontend-Version aus der Modul-URL, native Entitäten, Revision/Einrichtung, gespeicherte Station, Zeitpunkt). Der Bereich bekommt den Fokus. „Diagnose schließen“ schließt ihn wieder. Entwurf und Schritt bleiben erhalten. `say()` schreibt im Assistenten in dessen eigenes Feedback.
- **002:** Das Backend liefert je Gerät `category`:
  - `station`: Profil erkannt oder mindestens 4 Stationsrollen inklusive Wind/Regen.
  - `suitable`: plausible Wettermessung mit Rang ≥ 60, kein Dienst, keine mobile_app.
  - `other`
  Dazu kommt `integration`. Das Frontend sortiert nach diesen Kategorien und setzt Überschriften. „Weitere HA-Geräte“ erscheinen nur über die vorhandene „Alle“-Auswahl.
- **003:** Nach der Geräteauswahl wird der Assistent neu gezeichnet. Label und `aria-pressed` folgen dem Entwurf (`_ccDevice`).
- **004:**
  - `assignmentOrigin()` bestimmt die Herkunft so:
    - Für den Vorschlag gilt der Ursprung des Vorschlags.
    - Für Unverändertes gilt der gespeicherte Ursprung.
    - Für eine übernommene Altzuordnung gilt „Übernommene Zuordnung · Herkunft unbekannt“.
    - Für eine geänderte Zuordnung wird die Herkunft abgeleitet: deaktiviert, berechnet oder manuell.
  - Ein Entwurf ist als „Entwurf, noch nicht bestätigt“ gekennzeichnet.
  - Nach dem Schließen des Pickers werden die Zeilen neu gezeichnet.
- **005:**
  - Die Zählereinheiten sind jetzt `None`, `''`, `count`, `strikes` und `↯`. Als `state_class` zählen fehlend, `total`, `total_increasing` und `measurement`.
  - `unknown` bei Entfernung und Azimut bleibt wählbar; der Status ist „temporär nicht verfügbar“.
- **006:**
  - `lightning_groups` bildet die Gruppen aus dem echten Config-Entry, nicht aus ID-Präfixen. Jede Gruppe hat Titel, Rollen, `complete` und `missing`. Mehrdeutige Rollen fallen heraus.
  - Unter „Externe Blitze“ gibt es je Standort eine Schaltfläche, die die Rollen gemeinsam übernimmt.
  - Weicht eine Rolle als manuelle Zuordnung vom Standort ab, ist ein zweiter Tipp zur Bestätigung nötig.
  - Wird eine Rolle einzeln gewählt, ergänzen sich die automatisch gesetzten Rollen desselben Standorts. Manuelle Rollen bleiben unberührt; gemischte manuelle Zuordnungen bleiben also möglich.
  - Bei zwei gleichwertigen Standorten wählt WSP nicht selbst.
- **007:** Zentral in `configurationCSS` für alle Auswahlergebnisse: `.cc-results` ist ein Flex-Column, Kinder haben `flex:none; min-height:min-content`, Buttons `height:auto; max-height:none`. Gestaltung, Farben, Rahmen und Gold bleiben unverändert. Referenz ist die gefilterte Wohnzimmerliste.
- **008:**
  - `technical()` erkennt diagnostische Entitäten, Geräte-/CPU-Temperatur und die Plattformen statistics/derivative/min_max/trend. Außerdem erkennt es Wörter wie Trend, Min, Max, Mittel und Gerätetemperatur.
  - Diese Messungen bekommen Rang 25, sind standardmäßig ausgeblendet und lassen sich mit „Technische/statistische Messungen anzeigen (n) · nicht empfohlen“ einblenden. Bewusst manuell zugeordnet bleiben sie möglich.
  - Wetterdienste (Tomorrow.io u. a.) bei Luftqualität haben Rang 50 und die Kennzeichnung „regionale Daten, keine lokale Messung“.
  - Deaktivierte HA-Entitäten bleiben ausgegraut mit „in HA deaktiviert“ (Sollreferenz).
- **009:**
  - `Engine.indoor()` berechnet den Taupunkt nach Magnus (17,625/243,04, gültig für −45…60 °C und 0 < rF ≤ 100 %).
  - Eine gemessene Entität hat Vorrang.
  - Ausgegeben wird `aie_eingangswerte.innenraum`: Temperatur, Feuchte, Taupunkt und `taupunkt_quelle` (entität, berechnet, deaktiviert, grundlage_fehlt, entität_nicht_verfügbar, unplausibel).
  - Im Katalog ist `computed: true` gesetzt.
  - Der Vorschlag lautet `auto/calculated`. Ein leerer Altvorgabewert gilt nicht als bewusste Entscheidung; ein bewusstes „Deaktiviert“ bleibt erhalten.
  - Statusanzeige: „Wird vom System berechnet · manuelle Zuweisung möglich“ bzw. „Automatische Berechnung möglich“.
  - Die 32 Entitätsverträge sind unverändert. Der Wert steht als Attribut der bestehenden Entität bereit; eine neue Entität gibt es nicht.

## 3. WSP-PROD-010 · DWD-Straßenwetter · Phase A (Machbarkeit)

Was geprüft wurde und wie:
- Die Workspace-Shell erreicht `opendata.dwd.de` nicht (Proxy 403).
- Verzeichnislisten und Lizenzhinweise wurden am 2026-12-09 gegen 13:00 MEZ per Web-Abruf gelesen.

**Belegt:**
- Die öffentliche Verfügbarkeit ohne Registrierung.
- `weather/weather_reports/road_weather_stations/` hat 30 regionale Zweibuchstaben-Ordner und `quality-assured/`. Die meisten waren aktuell, einzelne veraltet (z. B. ein Ordner mit Stand 01/2024).
- Je Region gibt es alle 15 Minuten eine Binärdatei (`swis2-ISXD70_DWDD_<TTHHMM>-…-bin`, z. B. 2777 Byte) plus `…LATEST…`. Der WMO-Kopf ISXD70 deutet auf BUFR hin; die Seite selbst nennt das Format nicht.
- `weather/local_forecasts/swsmos/` hat stündlich `swsmos_<JJJJMMTTHH0000>_opendata.csv.bz2` (≈ 2,7 MB, rund 48 h vorgehalten), `swsmos_LATEST_opendata.csv.bz2` und `swsKatalog.csv.bz2` (≈ 32 kB).
- Lizenz: DWD-Nutzungsbedingungen (dwd.de/copyright, GeoNutzV bzw. CC BY 4.0). Pflicht ist der Quellenvermerk „Quelle: Deutscher Wetterdienst“, bei veränderten Daten mit Hinweis auf die Veränderung. Der DWD speichert die IP-Adresse bis zu 7 Tage.

**Nicht belegt, daher offen:**
- Inhalt der Dateien: Messparameter (Fahrbahntemperatur, Nässe/Zustand), Einheiten, Zeitstempel, Lücken, Stationskoordinaten und Katalogfelder. Binär- und bz2-Inhalte waren hier nicht abrufbar und nicht dekodierbar.
- Decoder-Kompatibilität: BUFR braucht ecCodes (nativ) oder einen rein Python-basierten Decoder (z. B. pybufrkit). Installierbarkeit auf HA OS (aarch64/amd64), Laufzeit und Lizenz sind ungeprüft.
- Ob die Prognose-CSV Straßenzustand enthält oder nur Temperaturen.

**Entscheidung gemäß Auftrag:**
- Keine produktive Einbindung, keine UI-Option, kein Netzabruf in V3.6.12.
- Die Rollen Oberflächentemperatur und -nässe bleiben manuell zuordenbar wie bisher.
- Nächster Schritt in Phase A: isolierter Prototyp außerhalb der Integration (tools/), der LATEST-Datei und Katalog lädt, mit reinem Python dekodiert und anonymisierte Feldlisten belegt. Er braucht Netzzugang in CI oder beim Betreiber.
- Phase B (native Anbindung, Assistentenoption, Stationswahl nach HA-Koordinaten lokal) und Phase C (AIE als regionale Zusatzindikation) sind nicht begonnen.

## 4. Tests

**HA-Core, `tests/integration/test_shell.py`: 13 bestanden.** Das sind 9 bestehende und 4 neue:
- `test_prod_005_006_blitzortung_counter_unit_and_location_groups`: zwei Config-Entries, umbenannte IDs, `↯`, `unknown`, Validierung und Übernahme, Einheit km abgelehnt, deaktivierte Entität, Teilstandort.
- `test_prod_005_counter_runtime_reset_and_unknown`: Zähler-Reset und `unknown` ohne Phantomereignis.
- `test_prod_009_indoor_dew_point_backend`: 21,76 °C / 50,69 % ≈ 11,09 °C; Grenzwerte 0/101 %, `unknown`/`unavailable`; °F; gemessen hat Vorrang; deaktiviert; Altvorgabe vs. bewusst deaktiviert.
- `test_prod_002_008_device_categories_and_semantic_filter`: Station, geeignet, Telefon; Gerätetemperatur und Statistik technisch; Dienst-CO gekennzeichnet; Innen nie außen.

**Browser, `tools/test-v3612-wizard.py`: 42/42 lokal in Chromium.** Geprüft werden:
- Diagnose sichtbar, fokussiert, im Assistenten, schließbar.
- Gerätekategorien und Label A→B→manuell→A.
- Herkunftstexte; Innentaupunkt berechnet.
- Technischer Filter.
- Deaktiviert ausgegraut.
- Blitz: Gruppe übernehmen, Folgeauswahl, gemischt manuell, Konfliktbestätigung; kein `apply` vor Bestätigung.
- Zeilengeometrie bei 390/768/1180 px × 1/5/20/100/500 Einträgen ohne Überlappung.

WebKit läuft in der CI. Neue Gate-Gruppe: `wizard-v3612-<browser>`.

**Gate:**
- `tools/test-v350.py check()` ist grün.
- Die Katalogprüfung ist exakt um `indoor_dew_point.computed` und dessen `uses`-Text erweitert.
- `native-demo.js` ist in die exakten V3.5.1-Paare aufgenommen.
- Keine bestehende Prüfung wurde abgeschwächt.

**Lokal grün in Chromium:**
- Node-Suiten (7)
- sensor-intelligence-profile
- test-v350-browser
- test-v351-layout
- test-v361-instruments
- test-v350-effects

Die Standalone-Demo (braucht WebKit) und alle WebKit-Läufe laufen in der CI.

## 5. Offen / Risiken

- **007** ist in Chromium nicht reproduziert. Den Nachweis bringen der WebKit-CI-Lauf und die iPad-Abnahme.
- Die Gerätekategorie beruht auf Metadaten-Heuristik. Exotische Stationen ohne Profil und mit weniger als 4 Rollen erscheinen als „geeignet“ statt als „Station“.
- Die Blitz-Folgeauswahl ersetzt automatisch gesetzte Rollen desselben Standorts. Wer gezielt mischen will, wählt jede Rolle einzeln.
- Assistent Ende-zu-Ende in echter HA ist noch nicht bestätigt: Schritt 4, Persistenz, Reload/Neustart und Historie. Das ist Betreiberabnahme.
- DWD: siehe Abschnitt 3.
