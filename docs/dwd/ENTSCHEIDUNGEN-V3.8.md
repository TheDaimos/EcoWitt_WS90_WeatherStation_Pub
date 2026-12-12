# DWD für V3.8 – Entscheidungen von Christian Köhler

Stand: 12.12.2026. Ergänzt `KONZEPT-V3.8.md` (Codex, Phase 1) und geht ihm bei Widerspruch vor.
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
