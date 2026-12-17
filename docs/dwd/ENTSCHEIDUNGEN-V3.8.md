# DWD für V3.8 – Entscheidungen von Christian Köhler

Stand: 12.12.2026, Nachtrag 17.12.2026 (Abschnitt 6). Ergänzt `KONZEPT-V3.8.md` (Codex, Phase 1) und geht ihm bei Widerspruch vor. **Abschnitt 6 geht den Abschnitten 1, 4 und 5 bei Widerspruch vor.**
Phase 2 beginnt erst nach der 3.7-Finalisierung auf `develop/v3.8`.

## 1. Grundsatz: ein DWD-Kern, zwei Einbindungen

- **Weather Station Premium:** eigenständiges DWD-Modul. WSP verarbeitet alles allein und hängt nicht von WeatherRouter ab.
- **WeatherRouter:** **Erweiterung** des vorhandenen DWD-Providers, kein zweites Modul daneben. Die Routerregeln bleiben gültig: WeatherRouter entscheidet allein über Quelle, Abdeckung, Aktualität und Fallback. Consumer wie GewitterRadar fragen nur Fähigkeiten ab.
- **Gemeinsamer Kern:** reines Python-Paket ohne Home-Assistant-Logik. Es holt, entschlüsselt und filtert Daten. Ort bzw. Gebiet rein, normalisierte Daten mit Quellenvermerk raus.
- **Ort des Kerns (Korrektur 12.12.2026, ersetzt den Vorschlag eines eigenen Repos):** Der Kern wird **direkt im öffentlichen WeatherRouter-Repo `TheDaimos/weather-router-dev-pub`** entwickelt, als Teil des WeatherRouter-Kerns neben bzw. unter `providers/dwd.py`. Er bekommt einen eigenen Unterordner ohne Home-Assistant-Imports, damit er herauskopiert werden kann. Basis ist `main` (1.0.0); dessen `providers/dwd.py` ist identisch mit dem privaten `weather-router-dev` `deploy/dev`. Gearbeitet wird auf einem Feature-Branch, nicht direkt auf `main`.
- **Nicht** in `weather-router-extensions-dev`: Das Repo ist nur für Provider gedacht, die bewusst außerhalb des Kerns liegen. DWD ist eine offene Quelle und gehört in den Kern.
- **WSP übernimmt den Kern** als Kopie eines **getaggten** öffentlichen WeatherRouter-Stands und vermerkt Herkunft (Repo, Tag, Commit) in README und CHANGELOG. Keine Python-Imports zwischen WSP und WeatherRouter.
- **Daten:** Öffentliche Repos enthalten nur künstliche oder öffentliche DWD-Beispieldaten ohne privaten Standort. Echte Abrufe und Diagnosen mit Standortbezug gehen ausschließlich nach `TheDaimos/Project-Log-And-Export` (`exports/weather-router/…`).
- **Reihenfolge:** zuerst WSP. Die WeatherRouter-Erweiterung folgt, wenn das Modul funktioniert, als eigene WeatherRouter-Änderung mit dessen Regressionsregeln.

## 2. Weichen für die WeatherRouter-Erweiterung (Befund 12.12.2026)

Geprüft: `weather-router-dev` `deploy/dev` (0.10.330) und `gewitterradar` `deploy/dev`, nur lesend.

- WeatherRouter hat bereits einen DWD-Provider mit amtlichen Warnungen (CAP `COMMUNEUNION_CELLS_STAT`). Er lädt bundesweit und filtert nach Punkt oder Rechteck. Öffentlich heißt die Fähigkeit `weather.warning.official`, Glätte und Schnee laufen als Gefahrenart `snow_ice`. GewitterRadar nutzt sie über Consumer V1.
- **Ein Warnungsparser:** Der Kern übernimmt die WeatherRouter-Warnungslogik als Ausgangsbasis, z. B. `EXCLUDE_POLYGON` und die Trennung von Nulltreffer und Abdeckung. WeatherRouter stellt später auf den Kern um.
- **Ausgabe im WeatherRouter-Format:**
  - Datenart `observation` / `model` / `warning`
  - Warnungsschema `hazard_event_types.v1` (Gefahrenart, Stufe, Gültigkeit)
  - Datenzeit und Abdeckungsstatus
  - Quellenvermerk an jedem Wert
- **Zeitsteuerung und Cache gehören dem Host.** Der Kern hat keine eigenen Timer. WSP bekommt einen kleinen Taktgeber, WeatherRouter nutzt seinen vorhandenen Lebenszyklus mit Zeitlimits und Kontaktbegrenzung.
- **Netzziele:** Der Kern meldet seine Hosts (z. B. `opendata.dwd.de`) wie die `network_targets` der WeatherRouter-Provider. Das WSP-Pop-up und die WeatherRouter-Netzwerktransparenz zeigen sie an.
- **Neue Fähigkeiten für WeatherRouter** (nur Namensvorschläge, die Festlegung erfolgt dort in `docs/ENTSCHEIDUNGEN.md`):
  - Fahrbahnzustand und Fahrbahntemperatur aus SWSMOS (Datenart `model`)
  - Temperatur 5 cm über dem Boden, Erdbodentemperatur, Schneehöhe (`observation`)
  - GewitterRadar erhält Straßenverhältnisse dann über WeatherRouter ohne eigenen DWD-Code.

## 3. Gebiete

- Der Kern unterstützt **Punkt mit Umkreis**, **Rechteck**, **Region** (Warngebiet/Landkreis, frei gezogener Bereich), **Bundesland** und **Deutschland gesamt**.
- Prinzip: Jedes bundesweite Paket (Warnungen, SWSMOS, MOSMIX) wird **einmal** geladen und zwischengespeichert, danach lokal gefiltert. Stationsmesswerte werden nur für Stationen im Gebiet geladen. Eine größere Karte bedeutet keine stärkere Last beim DWD.
- WSP nutzt nur den Punktmodus (HA-Serverstandort).
- WeatherRouter kennt heute die Gebietsarten `point`, `bbox` und `global`. Eine neue Gebietsart (Region/Bundesland) ist eine **Vertragsänderung** und braucht dort Christians ausdrückliche Freigabe nach dem Breaking-Change-Gate.

## 4. Einschalten per Pop-up (ersetzt „standardmäßig aus/an“)

> **Überholt am 17.12.2026:** Das Pop-up entfällt ersatzlos, siehe Abschnitt 6. Der folgende Text bleibt nur als Verlauf erhalten.

- Erscheint einmalig beim Start bzw. nach dem Update auf 3.8, mit dem Hinweis „Neu in 3.8“, einer kurzen Erklärung und dem Quellenvermerk „Deutscher Wetterdienst“.
- Drei getrennte Schalter:
  1. Amtliche Warnungen (Glätte, Glatteis, Frost, Schnee, Gewitter …)
  2. Straßenverhältnisse (SWSMOS)
  3. Offiziell gemessene Daten der nächsten DWD-Station
- Buttons: „Aktivieren“ / „Nicht jetzt“. Die Wahl ist jederzeit in den Einstellungen änderbar.
- Ohne Zustimmung erfolgt **kein** Abruf beim DWD.
- Annahme, bis Christian widerspricht: Nur ein HA-Admin sieht das Pop-up, und die Wahl gilt für die ganze Installation.

## 5. Antworten auf Abschnitt 9 des Konzepts

| Punkt | Entscheidung |
|---|---|
| 1 Ausbaustufen | Warnungen, Stationswerte und MOSMIX als Kern; **SWSMOS (Straßenverhältnisse) gleich in der ersten Phase-2-Lieferung**, per Pop-up wählbar. Echte Glättemeldeanlagen-Messwerte (BUFR) später nach eigenem Gate. |
| 2 Einbindung | WSP eigenständig; WeatherRouter als Erweiterung des DWD-Providers mit gemeinsamem Kern (Abschnitte 1–3). |
| 3 Darstellung | Noch offen. Empfehlung: kompakte Kachel plus eigene scrollbare DWD-Ansicht, Bubble mit sichtbarer Quellenzeile. Der Standard wird durch das Pop-up ersetzt (Abschnitt 4). |
| 4 Eigene Hinweise | Noch offen. Empfehlung: Unsere Icons (Glatteis, Blitzeis, Schnee) zuerst nur bei amtlicher DWD-Warnung, gekennzeichnet als „DWD-Warnung“. Eigene Schlüsse erst nach fachlicher Prüfung. |
| 5 Entfernung/Grenzen | Noch offen; Startwerte aus dem Konzept. |
| 6 Grafik | Noch offen. Empfehlung: eigene Straßenverkehrs-Icons erst, wenn die Daten laufen. |

## 6. Nachtrag 17.12.2026 – PRO-Modus über WeatherRouter

Entscheidung von Christian Köhler. Geht den Abschnitten 1, 4 und 5 sowie `MASTER-HANDOFF-DWD.md` §2, §4, §8.3 und §10.1 bei Widerspruch vor. Dokumentierte Produktentscheidung; keine FINAL-, PROD-, Release- oder Vertragsfreigabe.

### 6.1 Architektur: WeatherRouter-only für DWD (endgültig)
- Die Architekturpräferenz „WeatherRouter zuerst“ (`MASTER-HANDOFF-DWD.md` §9) ist **endgültig**. Alle DWD-Beschaffung, Verarbeitung, Normalisierung, Caches und Quellenprüfung liegen in WeatherRouter. WSP bezieht DWD-Daten ausschließlich über den Consumer-Vertrag.
- **Keine Kernkopie in WSP** und kein direkter DWD-Abruf aus WSP. Die Kernkopie aus Abschnitt 1 entfällt.
- **Ohne WeatherRouter arbeitet WSP ganz normal** mit allem, was heute implementiert ist (lokale WS90, AIE, Karussell, Effekte, Historie, Astronomie, Instrumente), nur ohne die erweiterten PRO-Funktionen und -Ansichten.

### 6.2 PRO-Modus
- Wird ein kompatibler, betriebsbereiter WeatherRouter erkannt, wechselt WSP in den **PRO-Modus**, analog zu GewitterRadar PRO. Sichtbar über den dynamischen PRO-Stempel nach `MASTER-HANDOFF-DWD.md` §10.7 (Zustandslogik dort). Der Produktname bleibt „Weather Station Premium“; PRO ist ein Statusmerkmal, keine eigene Edition, Lizenz oder Installation.
- Der PRO-Modus schaltet die DWD-Ansichten und deren zusätzliche Funktionen frei. Neue DWD-gestützte Funktionen (z. B. erweitertes Karussell mit Umgebung und Straßenverhältnissen, sobald fachlich freigegeben) gehören in die DWD-Ansichten.
- Fällt WeatherRouter weg, kehrt WSP ohne veraltete PRO-Daten zum normalen Modus zurück.

### 6.3 Ansichten: DWD-Ansichten ersetzen die Standardansichten
- Im PRO-Modus werden die Standardansichten **vorrangig durch ihre DWD-Gegenstücke ersetzt** (z. B. `master` → `master_dwd`).
- Das Ansichtsmenü zeigt im PRO-Modus nur **eine Liste**: die DWD-Ansichten einschließlich „DWD · Wetterübersicht“. Die Standardansichten werden dort ausgeblendet.
- Jede DWD-Ansicht mit Standard-Gegenstück erhält einen **Umschalter „DWD / Standard“**, der direkt in dieselbe Ansicht ohne DWD-Inhalte wechselt und zurück. Die Wahl wird **pro Ansicht** gemerkt. „DWD · Wetterübersicht“ hat kein Gegenstück und damit keinen Umschalter.
- Position des Umschalters: Vorschlag klein neben dem Ansichtstitel im Stil der vorhandenen Premium-Bedienelemente (Chevron/Info-i), ohne zusätzliche Zeile. Endgültig erst nach Vorschau.
- Ohne WeatherRouter: Menü nur mit Standardansichten, kein Umschalter; gemerkte DWD-Ansichten fallen automatisch auf ihr Standard-Gegenstück zurück.
- **Entwicklungsphase:** Bis zur späteren Filterung bleiben alle Ansichten (Standard und DWD) wie in 3.8.x auch ohne WeatherRouter sichtbar. Die Filterung nach 6.3 folgt als eigener Schritt.

### 6.4 DWD-Darstellung nur in DWD-Ansichten
- DWD-Inhalte erscheinen ausschließlich in DWD-Ansichten (bereits so umgesetzt über `_dwdView`). Die DWD-Bubble an Icons der Standardansichten aus `MASTER-HANDOFF-DWD.md` §10.1 gilt nur noch innerhalb der DWD-Ansichten.

### 6.5 Kein Opt-in-Pop-up
- Das Pop-up aus Abschnitt 4 und `MASTER-HANDOFF-DWD.md` §4 (vier Schalter, „★ empfohlen“) **entfällt ersatzlos**. Es war für das eigenständige Abrufmodell gedacht; die Quellenfreigabe liegt jetzt bei WeatherRouter.

### 6.6 Stand der Umsetzung (17.12.2026, `develop/v3.8` 3.8.18 DEV)
- Vorhanden: optionale WR-Erkennung, acht `_dwd`-Ansichten plus „DWD · Wetterübersicht“, Referenzwerte, amtliche Warnungen, Straßenwetter-Ansicht, Diagnose.
- Offen: PRO-Stempel und PRO-Modus, automatischer Ansichtstausch mit Rückfall, Umschalter „DWD / Standard“, Menüfilterung, erweitertes Karussell in den DWD-Ansichten.

### 6.7 Mehrfachstandorte vorbereiten (Nachtrag 17.12.2026)
Weitere Standorte (Heimatort, Handy, beliebige andere Orte, ähnlich GewitterRadar) folgen in einer späteren Version. Jetzt nicht umsetzen, aber so bauen, dass sie nahtlos ergänzt werden können:
- **Standort-ID statt „dem“ Standort:** DWD-/WR-Abfragen, Sitzungen, Caches, Meldungen (DWD-005) und Kartenmarker werden je Standort-ID geführt. Heute genau ein Eintrag `home` (HA-Serverstandort). Grundlage ist der `LocationContext` aus `KONZEPT-V3.8.md` §5.1 (ID, Revision, Koordinaten, Zeitzone, Herkunft). Bei der nächsten Arbeit an Stellen mit festem „HA-Bezugsstandort“ den Standort als Parameter durchreichen, ohne sichtbare Funktionsänderung.
- **Standortarten später:** HA-Heimatort, Zone, Handy/Person (`device_tracker`/`person`), manuell gewählte Orte. Jeder zusätzliche Ort nur durch ausdrückliche Auswahl, nie automatisch.
- **Bewegliche Standorte (Handy):** neue Revision nur bei echter Ortsänderung (Mindestdistanz) und gedrosselt; veraltete Position kennzeichnen; späte Antworten für einen alten Ort verwerfen.
- **Lokale WS90 bleibt am Heimatort.** Für andere Orte nur WR-/DWD-Daten, kein Vergleich mit der eigenen Station.
- **Darstellung später:** Ortsname an Meldungen („Handy · Gewitter 18 km Nord“), mehrere Marker auf der DWD-Karte, Ortsauswahl in den DWD-Ansichten.
- **Vorbild GewitterRadar:** Muster aus GR (V4.14 „monitored areas“) und denselben WR-Standortkontext prüfen und wiederverwenden, nichts Eigenes erfinden.
- **Standortdaten im Diagnoseexport:** Auswahlfeld „Standortdaten an/aus“ beim manuellen Export, Standard **aus**. Aus: Standort-ID, Art, Revision und Datenalter ohne Koordinaten. An: zusätzlich Koordinaten. Es gibt keinen automatischen Export (kein Export2Git) aus WSP. **Standortdaten dürfen nie im Repository hinterlegt werden.** In den HA-Logs keine Koordinaten.
- **Position des Schalters (17.12.2026):** WSP exportiert ausschließlich manuell über den Kasten „Diagnosereport · JSON“ („JSON herunterladen“, „JSON kopieren“). Der Schalter sitzt als dezente Zeile in diesem Kasten direkt über den beiden Buttons: „Standortdaten einschließen ○ ⓘ“, Standard aus, gilt für beide Buttons. Info-i: „Fügt die Koordinaten deiner Standorte in den Report ein. Nur einschalten, wenn sie für die Fehlersuche gebraucht werden. Den Report nicht öffentlich teilen.“ Der Report vermerkt den Zustand im vorhandenen Feld `privacy.includes_coordinates`. Umsetzung erst zusammen mit den Mehrfachstandorten.

### 6.8 Beobachtungsraum (Nachtrag 17.12.2026)
- Ein Eingabefeld „Beobachtungsraum“ in den PRO-Einstellungen: Umkreis in km, Bereich 10–100 km, Standard 30 km. Gilt einheitlich für Gewitter, Stationsring, Radar-Ring und Meldungsstufen; kein separates Gewitterfeld.
- Meldungsstufen automatisch in Dritteln (30 → 20 → 10 km); je Standort-ID (§6.7); gespeichert in den nativen Integrationsoptionen, dokumentiert in `frontend/beispiel.yaml`.
- Erklärung: eine Zeile am Feld plus Info-i; Wortlaut in `docs/collaboration/tasks/DWD-005-Wetter-Meldungen-Umgebung.md` (`develop/v3.8`).
