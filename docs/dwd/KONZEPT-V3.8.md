# DWD-Modul für Weather Station Premium V3.8

**Christian Köhler – ursprünglicher Schöpfer und Projektgründer.**

Phase 1: Recherche und Konzept, Stand 12.12.2026. **Entscheidungsvorlage, keine Umsetzungsfreigabe.** Alle Architektur-, UI-, Konfigurations- und Ableitungsangaben sind Vorschläge. Der installierte Produktstand wird nicht geändert.

## 1. Empfehlung und wichtigste Befunde

Weather Station Premium (WSP) erhält nach gesonderter Freigabe eine optionale Ergänzung für **amtliche Warnungen, Messwerte aus der Umgebung und ausdrücklich gekennzeichnete Vorhersagen**. Sie nutzt zunächst den Standort des HA-Servers. DWD-spezifische Dateiformate gehören in serverseitige Adapter; WSP-Views erhalten normalisierte Daten einschließlich Quelle, Ort, Zeit und Datenart.

Empfohlener Umfang der ersten Umsetzung: CAP-Warnungen, CDC-Lufttemperatur in 2 m und 5 cm Höhe, Niederschlag, Erdbodentemperatur und Schneehöhe als zeitlich eingeordnete Stationsdaten sowie MOSMIX_L. SWSMOS ist eine sinnvolle, separat aktivierbare Straßenwetter-Vorhersage. Die tatsächlichen Straßenoberflächenmessungen erhalten zunächst ein eigenes Decoder-/Qualitätsgate.

Die Live-Recherche widerlegt die Annahme, Straßenwetter sei grundsätzlich geschlossen: **SWSMOS und Straßenwetter-BUFR sind öffentlich abrufbar.** Das DWD-Dokument zu Glättemeldeanlagen erlaubt die Nutzung und verlangt einen zusätzlichen Herkunftsvermerk. Die geprüfte BUFR-Datei ist strukturell gültig; ihre Sensorwerte wurden in Phase 1 **nicht vollständig dekodiert**. Eine einsatzbereite Oberflächensensor-Integration ist damit nicht bewiesen. [G1, G2, S1]

Entscheidende Grenzen:

- 5-cm-Lufttemperatur, Temperatur im Erdboden und Temperatur der Fahrbahnoberfläche sind drei verschiedene Größen.
- Die geprüften CDC-Erdboden- und Tagesdaten enden am Vortag. Sie sind Hintergrundinformationen, keine Echtzeitbestätigung lokaler Glätte.
- MOSMIX und SWSMOS sind Vorhersagen. Eine amtliche Warnung beschreibt eine Warnlage; sie bestätigt kein Ereignis am eigenen Sensor.
- Auch eine gemessene glatte Straßenmessstelle beweist keine Glätte auf einer ganzen Straße oder am HA-Standort. Das DWD-Original warnt ausdrücklich vor dieser Übertragung. [G1]
- Die aktuellen DWD-Rechtshinweise nennen **CC BY 4.0**. Die Quellenvermerk-Vorlage formuliert für veränderte amtliche Warnungen die Entfernung des beigegebenen Quellvermerks. Ein allgemeines, unverändert fortgeltendes rechtliches Änderungsverbot lässt sich daraus nicht behaupten. **WSP legt als strengere Produktregel fest: amtliche Warninhalte unverändert anzeigen.** Eigene Hinweise stehen getrennt daneben. [L1–L3]

## 2. Prüfstand und gelesene Projektgrundlagen

WSP-Basis ist `review/v3.8-dwd-konzept` bei `236396506a7287310cacea47027733db431c0209`, abgezweigt von `develop/v3.7` bei `c550f19a05b1b34a32057b232a868121248a1636`. `VERSION` bleibt `3.7.13 DEV`. Der lokale ursprüngliche Arbeitsstand auf `feature/v1.3-premium-redesign` war älter und wurde deshalb nicht als V3.8-Basis verwendet.

Gelesen/geprüft wurden WSP `AGENTS.md`, `docs/DESIGN.md`, `docs/ROADMAP.md`, `docs/QA-ERKENNTNISSE.md`, die neuesten Einträge in `docs/HANDOFF-CLAUDE-CHATGPT.md`, der Phase-1-Auftrag sowie das tatsächliche `frontend/weather-words.js`. Für die Anbindung wurden `__init__.py`, Config Flow und vorhandene Runtime-/API-Struktur gesichtet. Es gibt dort noch keinen implementierten DWD-Abrufpfad; die Nennung von `dwd_weather_warnings` in der Discovery-Ausschlussliste ist kein solcher Adapter.

Die zentralen Referenzen bleiben kanonisch in ihren eigenen Repositories; keine privaten Quelltexte oder Wissensbestände werden hier dupliziert:

| Referenz | Geprüfter Stand und Bedeutung |
|---|---|
| [HA Dev Toolkit](https://github.com/TheDaimos/home-assistant-dev-toolkit/tree/7b205c3bdcca3801b67500fd6d09a58c1b811397) | `7b205c3…`: `AGENTS.md`, `knowledge/weather/` und `knowledge/apis/`, insbesondere Routerarchitektur, Providerkatalog §4, Cache/Fehler/Tests, Standortsuche, Credentials; `docs/HOME_ASSISTANT_CUSTOM_INTEGRATION_STANDARD.md`. Referenzwissen, keine Runtime-Abhängigkeit. |
| [WeatherRouter DEV](https://github.com/TheDaimos/weather-router-dev/tree/850c3542a8b3b181edc5837205bbeb374ed72eab) | Kanonisches `deploy/dev`, `850c354…`: `AGENTS.md`, `AI_CONTEXT`, `INTERFACES`, `PROVIDER_ADAPTERS`, `INTEGRATION_CONTRACT`, `NETWORK_FIREWALL_TRANSPARENCY`; tatsächlicher DWD-Provider. |
| WeatherRouter `main` | `b3150ac3da235b8bafb700603d24f5cef13aedf7` enthält ältere V0.10-Dokumente. Deren Aussage „Consumer API noch nicht implementiert“ beschreibt nicht den aktuellen DEV-Code. Auch `AI_CONTEXT` und frühe Abschnitte der DEV-Dokumente enthalten historische Angaben. |

**Konkreter Wiederverwendungsbefund:** WeatherRouter implementiert schon `weather.warning.official` als Consumer-Fähigkeit und intern `official_weather_warnings` als DWD-`hazard_feed`. Der geprüfte DWD-Provider verwendet `COMMUNEUNION_CELLS_STAT`, verarbeitet `EXCLUDE_POLYGON` und trennt Nulltreffer von einem Coverage-Nachweis. Diese Prinzipien und der aktuelle Vertrag sind die Referenz; keine WSP-seitigen Python-Imports aus dem privaten WeatherRouter und keine Kopie seiner internen Lab-API. Die bloße Existenz des Codes ist keine neue HA-Abnahme.

Die Freigabe aus `CODEX-AUFTRAG-PHASE1.md` gilt ausschließlich für Dokumentation unter `docs/dwd/` und deren Commit/Push auf diesem Review-Branch. Keine Änderungen an Produktdateien, Tests, Workflows, anderen Repositories oder HA; keine private Actions-Auslösung, keine Veröffentlichung und kein Merge. Phase 2 beginnt erst nach Christians Entscheidung und nach der 3.7-Finalisierung auf einem neuen `develop/v3.8` vom dann akzeptierten Stand.

## 3. Live-Prüfung: Methode und Belege

Die repräsentativen Abrufe erfolgten am **12.12.2026, 19:42–19:49 UTC**. Sie verwenden ausschließlich öffentliche bundesweite Produkte und öffentliche Beispielstationen, keinen aus HA gelesenen Standort. Quellenkoordinaten und CAP-Geometrien sind aus den Ergebnisauszügen weggelassen.

[LIVE-CHECK-2026-12-12.json](LIVE-CHECK-2026-12-12.json) enthält für alle 60 Abrufversuche URL, UTC-Zeit, Status/Fehler sowie bei Erfolg Antwortgröße, SHA-256 und relevante HTTP-Header. **53 HTTP-200-Abrufe und 70 bestandene Analyseprüfungen**: gespeicherte Länge/Hash, ZIP-CRC, CAP-Namespace, MOSMIX-Reihenlängen, BUFR-Signatur/Länge/Endmarke, CSV-Struktur, Fehlwerte und Kelvin-Umrechnung. Das sind Rechercheprüfungen, keine Tests eines neuen WSP-Moduls.

TLS blieb aktiv. Nach einem lokalen Zertifikatskettenfehler wurde der vorhandene Windows-Zertifikatsspeicher mit `truststore` verwendet, keine unsichere TLS-Ausnahme. Lokale Git-DNS-Probleme und ein zwischenzeitliches Credit-Limit waren Umgebungsprobleme, keine DWD- oder GitHub-Berechtigungsdiagnose. Die Abrufe wurden anschließend erfolgreich fortgesetzt.

Die Größen sind **gemessene Einzelbeispiele**, keine Obergrenzen. Auflösungs-/Lieferintervalle sind von Messzeit, Modelllauf und HTTP-Dateizeit zu unterscheiden. Ein einmaliger Abruf beweist keine Ausfallquote oder dauerhafte Latenz.

### 3.1 Quellenmatrix

| Quelle / Zweck | Format und räumliche Abdeckung | Auflösung / Lieferung | Größe im Live-Beispiel | Bewertung |
|---|---|---|---|---|
| [W1 CAP-Status](https://opendata.dwd.de/weather/alerts/cap/COMMUNEUNION_CELLS_STAT/Z_CAP_C_EDZW_LATEST_PVW_STATUS_PREMIUMCELLS_COMMUNEUNION_DE.zip) | ZIP mit CAP-1.2-XML, DWD-Profil 2.1.14; deutsche Warngebiete, Gemeinde-/Gebietsvereinigungen, Polygone und WarnCellIDs | Ereignisgesteuert; keine feste Garantie eines neuen Warntextes alle n Minuten. WSP-Vorschlag: bedingte Prüfung alle 60 s | 636.424 B ZIP; 5.763.160 B XML; 76 Meldungen | Primärer Warnpfad, passend zum aktuellen WR-Adapter. |
| [W2 alternative CAP-Strategie](https://opendata.dwd.de/weather/alerts/cap/COMMUNEUNION_DWD_STAT/Z_CAP_C_EDZW_LATEST_PVW_STATUS_PREMIUMDWD_COMMUNEUNION_DE.zip) | Dasselbe Grundformat, DWD-Aktualisierungsstrategie; nicht mit CELLS-Identifiern mischen | Ereignisgesteuert | 636.405 B; ebenfalls 76 Meldungen im zweiten Snapshot | Vergleich geprüft; nur eine Produktstrategie als kanonischen Zustandsfeed verwenden. |
| [W3 Warn-Webdaten](https://www.dwd.de/DWD/warnungen/warnapp/json/warnings.json) | **JSONP**, trotz `application/json`; `warnWetter.loadWarnings(…)`; 401 Gebietsschlüssel im Beispiel | Aktuelle Warnlage, ereignisabhängige Dateiaktualisierung; keine hier nachgewiesene SLA | 539.599 B | Offizieller Host und live lesbar, aber kein bevorzugter Vertrag: kein `eval`, eingeschränkter Geometrie-/Vertragsnachweis. Kein stiller Fallback, der andere Warnstände vermischt. |
| [O1 CDC 10-Minuten-Temperatur](https://opendata.dwd.de/climate_environment/CDC/observations_germany/climate/10_minutes/air_temperature/now/) | Stations-ZIP, Semikolontext: `TT_10`, `TM5_10`, Feuchte, Taupunkt; deutsches DWD-/gleichgestelltes Partnernetz, punktuell | Messabstand 10 min; `now` rollierend, laut Beschreibung Aktualisierung <1 h; Live-Datei hatte ca. 55 min Abstand zur letzten Messung | Station `00433`: 1.485 B ZIP, 8.272 B Produkttext | Für Luft in 2 m / 5 cm; Qualitätsprüfung noch nicht abgeschlossen. |
| [O2 CDC 10-Minuten-Niederschlag](https://opendata.dwd.de/climate_environment/CDC/observations_germany/climate/10_minutes/precipitation/now/) | Stations-ZIP, Semikolontext; `RWS_10`, Dauer, Indikator; deutsches Stationsnetz | Messabstand 10 min, jüngste verfügbare Meldung beachten; beobachtete Dateizeit 19:40, Messzeit 19:20 UTC | `00433`: 702 B ZIP, 6.380 B Produkttext | Intervallhöhe in mm, kein fortlaufender Gerätezähler. |
| [O3 CDC Erdboden](https://opendata.dwd.de/climate_environment/CDC/observations_germany/climate/hourly/soil_temperature/recent/) | Stations-ZIP, Semikolontext; Tiefen 2/5/10/20/50/100 cm; eigenes, dünneres Stationsnetz | Stündliche Werte, **tägliche Lieferung bis gestern**; keine stündliche Live-Lieferung aus diesem `recent`-Produkt | `00433`: 116.214 B ZIP, 996.517 B Produkttext; Ende 11.12.23 UTC | Für Verlauf/Hintergrund, keine aktuelle Straßenoberfläche. |
| [O4 CDC Tageswerte KL](https://opendata.dwd.de/climate_environment/CDC/observations_germany/climate/daily/kl/recent/) | Stations-ZIP, Semikolontext; u. a. `SHK_TAG` cm, `RSK` mm, `TGK` °C; deutsches Stationsnetz | Tagesprodukte, täglich rollierend bis gestern. Bezugstag/Beobachtungstermin pro Parameter erhalten | `00433`: 41.783 B ZIP, 75.989 B Produkttext; Ende 11.12. | Schneehöhe ist Bestand, keine Neuschneesumme; `TGK` ist Minimum der Lufttemperatur in 5 cm Höhe. |
| [F1 MOSMIX_L Einzelpunkt](https://opendata.dwd.de/weather/local_forecasts/mos/MOSMIX_L/single_stations/10381/kml/MOSMIX_L_LATEST_10381.kmz) | KMZ/ZIP mit KML und DWD-Namespace; ca. 5.400 weltweite Prognosepunkte einschließlich Interpolationspunkten laut Verfahrensbeschreibung | Läufe 03/09/15/21 UTC; Bereitstellung ungefähr 04:20/10:15/16:20/22:15 UTC; nominell bis ca. 240 h, tatsächliche Zeitachse aus Datei | 19.257 B KMZ, 344.439 B KML; 114 Elemente, 247 Zeitpunkte | Empfohlener Start: sehr klein pro Punkt. Punktprognose, kein beliebiges lokales Oberflächenmodell. |
| [F2 MOSMIX_S Sammelprodukt](https://opendata.dwd.de/weather/local_forecasts/mos/MOSMIX_S/all_stations/kml/) | KMZ/KML für alle Punkte, weniger Elemente | Stündliche Läufe; neue Nahfrist bis ca. 24 h, lange Horizonte nur mit den Hauptläufen aktualisiert. Aktuell angebotenes `_240` nicht mit stündlich neu gerechneten 240 h gleichsetzen | Index: 35.783.242 B für `_LATEST_240`; Download bei 30 MB Recherchelimit gestoppt | Nicht als fertiger Decoder-Nachweis ausgegeben. Gegenüber Einzelpunkt-L zu schwer für den ersten WSP-Pfad. |
| [S1 SWSMOS](https://opendata.dwd.de/weather/local_forecasts/swsmos/swsmos_LATEST_opendata.csv.bz2) | BZIP2, CSV; deutsche Straßenwetter-Prognosepunkte; `TL`, `TS`, `RC`, Niederschlagsgrößen | Stündlicher Lauf; stündliche Vorhersage bis 167 h; Beispiel Lauf 18 UTC, Datei 18:57 UTC | 2.312.698 B komprimiert; 26.260.234 B Text; 310.119 Zeilen = 1.857 Punkte × 167 Zeiten | Offen und praktisch lesbar. Fahrbahnzustand/-temperatur **vorhergesagt**, nicht gemessen. |
| [S2 SWS-Katalog](https://opendata.dwd.de/weather/local_forecasts/swsmos/swsKatalog.csv.bz2) | BZIP2, CSV; Kennung, Straßen-/Brückentyp, Belag, Position/Höhe, Inaktivfeld | Metadaten; per Validator täglich prüfen, nicht pro Messabruf. Dateiablage aktualisiert im Live-Beispiel mit dem Lauf | 31.975 B; 91.520 B entpackt; 1.884 Zeilen einschließlich inaktiver Einträge | Kataloggröße ist nicht Zahl aktuell liefernder Stationen. Aktivität und vorhandene Prognose getrennt prüfen. |
| [G1/G2 Straßenwetter-Beobachtungen](https://opendata.dwd.de/weather/weather_reports/road_weather_stations/SD/swis2-ISXD70_DWSD_LATEST-BW---bin) | Öffentliches BUFR, Edition 4; regionale Sammeldateien, punktuelle Glättemeldeanlagen; kein flächendeckender Sensor je Adresse | Viertelstündliche Meldungen laut SH10-Beschreibung und Live-Dateifolge; keine Garantie regelmäßiger/vollständiger Lieferung | Beispiel `SD`: 5.530 B, 54 BUFR-Subsets, Sequenz `3-07-102`, Datei 19:30 UTC | Offener Zugang und Oberflächenfelder dokumentiert. Vollständiger Decoder-/Stationszuordnungs-/Qualitätsnachweis offen. |

Die nächstgelegene Station wird **je Fähigkeit** ermittelt. Es gibt keinen universellen DWD-Standortschlüssel: CDC `00433`, MOSMIX `10381`, SWSMOS `A006` und WarnCellID gehören zu verschiedenen Namensräumen. Beispielkennungen sind öffentliche Quellenkennungen und keine fest verdrahteten Benutzerstationen.

### 3.2 Reproduzierbare Beispielabrufe und Ergebnisse

Alle folgenden Ergebnisse sind echte öffentliche DWD-Beispieldaten, keine Messwerte des Betreibers. Neue Abrufe liefern naturgemäß andere Werte/Hashes. Vollständige URLs und die tatsächlich empfangenen Hashes stehen im JSON-Protokoll.

```powershell
# In einem temporären Verzeichnis; TLS-Prüfung nicht abschalten.
curl.exe --fail --location --output cap.zip 'https://opendata.dwd.de/weather/alerts/cap/COMMUNEUNION_CELLS_STAT/Z_CAP_C_EDZW_LATEST_PVW_STATUS_PREMIUMCELLS_COMMUNEUNION_DE.zip'
curl.exe --fail --location --output temperatur.zip 'https://opendata.dwd.de/climate_environment/CDC/observations_germany/climate/10_minutes/air_temperature/now/10minutenwerte_TU_00433_now.zip'
curl.exe --fail --location --output regen.zip 'https://opendata.dwd.de/climate_environment/CDC/observations_germany/climate/10_minutes/precipitation/now/10minutenwerte_nieder_00433_now.zip'
curl.exe --fail --location --output erdboden.zip 'https://opendata.dwd.de/climate_environment/CDC/observations_germany/climate/hourly/soil_temperature/recent/stundenwerte_EB_00433_akt.zip'
curl.exe --fail --location --output tag.zip 'https://opendata.dwd.de/climate_environment/CDC/observations_germany/climate/daily/kl/recent/tageswerte_KL_00433_akt.zip'
curl.exe --fail --location --output mosmix.kmz 'https://opendata.dwd.de/weather/local_forecasts/mos/MOSMIX_L/single_stations/10381/kml/MOSMIX_L_LATEST_10381.kmz'
curl.exe --fail --location --output swsmos.csv.bz2 'https://opendata.dwd.de/weather/local_forecasts/swsmos/swsmos_LATEST_opendata.csv.bz2'
curl.exe --fail --location --output sws.bin 'https://opendata.dwd.de/weather/weather_reports/road_weather_stations/SD/swis2-ISXD70_DWSD_LATEST-BW---bin'
Get-FileHash -Algorithm SHA256 cap.zip,temperatur.zip,regen.zip,erdboden.zip,tag.zip,mosmix.kmz,swsmos.csv.bz2,sws.bin
```

Die ausgeführten automatisierten Abrufe benutzten äquivalente Python-GETs mit maximal vier gleichzeitigen Anfragen, 40-s-Timeout, 30-MB-Limit und SHA-256. ZIP-Dateien wurden mit `zipfile`, KML/CAP mit `ElementTree`, SWSMOS mit `bz2`/`csv` tatsächlich geöffnet. Produktdeskriptionen wurden aus den DWD-PDFs extrahiert; die zwei SWSMOS-Seiten und die GMA-Rechtsseite zusätzlich gerendert und visuell gelesen. Eine installierbare Integration wurde nicht erzeugt.

| Auszug | Live-Ergebnis / fachliche Bedeutung |
|---|---|
| CAP | 76 deutsche Meldungen; u. a. Frost, Glätte, Schnee und Wind; **251 Polygone und 56 Aussparungen**. Profil `2.1.14`. Keine aktuelle Gewitter-/Glatteiswarnung in diesem Snapshot; deren Parserfälle müssen Fixtures abdecken. |
| Temperatur `00433` | `202612121850`: `TT_10=0.7`, `TM5_10=-0.4`, `QN=2`. Messzeit UTC; 2-m-Luft über null und 5-cm-Luft unter null können gleichzeitig korrekt sein. Kein Fahrbahnbefund. |
| Niederschlag `00433` | `202612121920`: `RWS_10=0.00`, `RWS_DAU_10=0`. Null ist ein Messwert, kein Fehlwert. |
| Erdboden `00433` | `2026121123`: `V_TE002=-999`, `V_TE005=1.8`, `V_TE010=2.3`. 2-cm-Wert fehlt, 5-/10-cm-Tiefen sind verfügbar. Fehlwert nicht als extreme Kälte verwenden. |
| Tageswerte `00433` | `20261211`: `SHK_TAG=0 cm`, `RSK=6.2 mm`, `TGK=-1.5 °C`. Keine Aussage über die heutige Schneedecke oder eine lokale Regenmenge. |
| MOSMIX `10381` | Ausgabe `2026-12-12T15:00Z`, erstes Ziel `16:00Z`: `TTT=276.15 K` → `3.0 °C`, `T5cm=275.95 K` → `2.8 °C`, `TG=-` fehlt, `RR1c=0.10 kg/m²`. Letzter Zeitschritt am 22.12.22 UTC; Dateiinhalt ist maßgeblich. |
| SWSMOS `A006`, Koordinaten ausgelassen | Ziel `202612121900`, `TL=-1.3 °C`, `TS=-1.5 °C`, `RC=1`. Das Modell zeigt trotz negativer Temperatur **trocken**, keinen automatisch bestätigten Glättefall. Header enthält zusätzliche `Lat`/`Lon`-Spalten gegenüber dem alten PDF-Beispiel: nach Namen statt Spaltenposition parsen. |
| Straßenwetter BUFR | `BUFR` am Anfang, kodierte Gesamtlänge 5.530 B, `7777` am Ende; 54 Subsets, Sequenz `3-07-102`. Kein dekodierter Temperaturwert behauptet. |

**Niederschlagssemantik:** `RWS_10` sind Intervallhöhen; MOSMIX `RR1c` beschreibt die vorhergehende Stunde relativ zum Vorhersagezeitpunkt. `RSK` ist ein Tagesprodukt. `RR6`/`RR6c` sind überlappende Sechsstundenfenster und dürfen nicht stündlich aufaddiert werden. Wassermasse `1 kg/m²` entspricht `1 mm` Wasseräquivalent; Schneewasseräquivalent ist keine Schneehöhe in cm. Summen nur über disjunkte, vollständig belegte Intervalle derselben Station/Quelle bilden; Lücken, Stationswechsel und Tagesgrenzen offenlegen. WSP-Gerätezähler und bestehende Statistikidentitäten bleiben unangetastet.

Die zusätzlich direkt geprüfte [CDC-Niederschlagsbeschreibung](https://opendata.dwd.de/climate_environment/CDC/observations_germany/climate/10_minutes/precipitation/BESCHREIBUNG_obsgermany-climate-10min-precipitation_de.pdf), S.2–3, nennt geräteabhängige Zeitstempel/Latenzen: bei rain[e]H3 das Intervallende, bei Pluvio Ott im Mittel etwa fünf Minuten Versatz. Für eine kombinierte Nässe-/Frostregel daher Metadaten berücksichtigen und keine pauschale Zeitverschiebung für alle Stationen erfinden. Auch die Bedeutung des Niederschlagsindikators hängt vom QN ab; der DWD beschreibt einen bekannten Widerspruch bei Indikator 2 und positiver Menge in ungeprüften Daten. Solche Fälle als Qualitätskonflikt behandeln.

### 3.3 Standort und Warngebietszuordnung

Ein Standortabruf ist kein „nächster Warnkreis“: Ein Punkt muss in einer gültigen Warngeometrie bzw. nachgewiesen zugehörigen Warnzelle liegen. Eine entfernte Nachbargemeinde darf nicht warnend auf den eigenen Standort übertragen werden.

1. HA-Serverkoordinaten lokal validieren; WGS84, endliche Zahlen, gültige Grenzen. Null ist ein gültiger Zahlenwert, kein Missing-Sentinel.
2. CAP-Gebiete gegen den Punkt prüfen: CAP-Reihenfolge `lat,lon` korrekt in Geometrieverarbeitung überführen, Mehrfachpolygone und `EXCLUDE_POLYGON` berücksichtigen; definierte Randbehandlung. Keine reine Bounding-Box-Heuristik.
3. Höhenangaben gesondert beachten: CAP `altitude`/`ceiling` sind in Fuß; DWD kann weitere Höheninformationen liefern. Fehlende Standort-/Gebietshöhe bedeutet ungeklärte Höhenrelevanz, nicht automatisch erfüllt oder nicht betroffen.
4. Bei CAP ohne brauchbare Geometrie nur mit separat nachgewiesener Warnzellenzuordnung lokalisieren. Sonst „Gebiet nicht zugeordnet“, keine pauschale Standortwarnung.
5. Ein erfolgreicher Statusabruf ohne Treffer bedeutet „Keine passende aktive Warnung im geprüften Stand“. Das beweist allein weder „außerhalb Deutschlands“ noch „kein Gebiet“ oder eine sichere Wetterlage. Zuständigkeitsabdeckung unabhängig ermitteln; solange sie nicht belegt ist, `coverage=unknown` erhalten.

Die ebenfalls abgerufene [WarnCellID-Tabelle](https://www.dwd.de/DE/leistungen/opendata/help/warnungen/cap_warncellids_csv.csv?__blob=publicationFile) ist 581.608 B groß, im HTTP-Header auf 31.01.2023 datiert und kein ausreichend frischer, vollständiger Punkt-in-Gemeinde-Nachweis. Nicht aus Regionsnamen oder alten Zelllisten auf aktuelle Verwaltungsgrenzen schließen. Der minimale Startpfad nutzt aktuelle CAP-Ereignisgeometrie; eine vollständige unabhängige Gebietskarte mit Änderungsmonitor bleibt ein gesondertes Gate, falls „kein Gebiet“ präziser angeboten werden soll. [W4, W5]

## 4. Lizenz und sichtbare Quellenangaben

### 4.1 Direkt beim DWD verifiziert

- [L1: `dwd.de/copyright`](https://www.dwd.de/copyright) leitete live zu [Rechtliche Hinweise](https://www.dwd.de/DE/service/rechtliche_hinweise/rechtliche_hinweise_node.html) weiter: Nutzung unter CC BY 4.0 mit ordnungsgemäßer Quellenkennzeichnung; abweichend gekennzeichnete Drittrechte beachten. Die alte URL `/DE/service/copyright/copyright_node.html` liefert 404.
- [L2: Quellenvermerk-Vorlagen](https://www.dwd.de/DE/service/rechtliche_hinweise/vorlagen_quellenangabe.html): Vermerk unmittelbar an der verwendeten Information; Text oder offizielles Logo. Auszug und Formatwechsel beseitigen die Pflicht nicht. Für weitergehende Bearbeitungen mindestens zentrale Herkunftsnennung und transparente Bearbeitungshinweise.
- [L3: CDC-Nutzungsbedingungen](https://opendata.dwd.de/climate_environment/CDC/Nutzungsbedingungen_German.txt): ausdrücklich CC BY 4.0, Verweis auf DWD-Copyright. [Open-Data-README](https://opendata.dwd.de/README.txt): ohne Registrierung; IP-Adresse wird laut DWD bis zu sieben Tage für den Serverbetrieb gespeichert.
- CAP führt eigene `LICENSE`-Metadaten. Beide Live-Archive enthielten `© GeoBasis-DE / BKG 2021 (Daten modifiziert)`. Diese Metadaten erhalten; bei verwendeter Geometrie passende Drittattribution ergänzen, nicht durch einen allgemeinen DWD-Vermerk ersetzen.
- [G1: GMA/SH10-Regel](https://www.dwd.de/DE/leistungen/opendata/help/schluessel_datenformate/bufr/sws_sh10_code_pdf.pdf?__blob=publicationFile&v=4), Seite 1: nutzungsentgeltfrei/offen, aber ungeprüfte Punktmessungen ohne Liefergarantie; **eigene Datenquelle vorgeschrieben: „BMVBS und Straßenbauverwaltungen der Länder.“** Der historische Wortlaut wird nicht eigenmächtig durch eine aktuelle Ministeriumsabkürzung ersetzt. DWD ist hier Bereitsteller, nicht alleiniger Urheber sämtlicher Messdaten.

Keine Übernahme der Stockfotos von DWD-Leistungsseiten. Das SWSMOS-Seitenbild trägt beispielsweise einen PantherMedia-Vermerk. Es wird für WSP nicht benötigt und nicht übernommen. Ein öffentlicher Zugriff auf eine Seite ist keine pauschale Bildlizenz.

### 4.2 Verbindliches Darstellungskonzept

| Inhalt | Sichtbarer Vermerk | Ergänzung |
|---|---|---|
| Unverändert dargestellte DWD-Warnung oder unveränderte Einzelwerte | **Quelle: Deutscher Wetterdienst** | DWD-Quelllink, Lizenzlink, Produkt/Stand; weitere mitgelieferte Rechtevermerke erhalten. |
| WSP-Auswertung, Kombination, Umrechnung oder eigene Grafik aus DWD-Daten | **Datenbasis: Deutscher Wetterdienst, eigene Bearbeitung** | Bearbeitung konkret benennen, z. B. Kelvin in Celsius, Stationsauswahl, eigene Glättehinweisregel; WSP als Bearbeiter. |
| GMA-/Straßenoberflächenmessung | **Datenquelle: BMVBS und Straßenbauverwaltungen der Länder.** | „Bereitgestellt über Deutscher Wetterdienst“; Punktmessung/Qualitätsgrenze und Stand sichtbar. Bei eigener Auswertung zusätzlich Bearbeitung erklären. |

Der erste DWD-Text ist der exakte offizielle Textvermerk. **„Datenbasis: Deutscher Wetterdienst, eigene Bearbeitung“ ist die für WSP gewählte Kennzeichnung nach dem Muster der offiziellen Bearbeitungsbeispiele, kein wörtliches DWD-Pflichtzitat.** „Quelle: DWD“ allein ist nicht der ausgeschriebene Textvermerk aus der Vorlage.

Zum CC-BY-Nachweis im Quelldialog/About gehören [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), DWD-Quellseite, Produktkennung, vorhandene Copyright-/Lizenzangaben und die konkrete Bearbeitung. WSP-eigene Quellcode-/Assetlizenz bleibt unverändert; offene Eingangsdaten lizenzieren den Produktcode nicht um. Keine DWD-Unterstützung/Zertifizierung suggerieren.

**Amtliche Warnungen:** Aktuelle Vorlage und ältere pauschale Copyright-Texte nicht vermischen. Die aktuelle Vorlage fordert bei inhaltlich veränderten amtlichen Warnungen die Entfernung ihres beigegebenen Quellvermerks. WSP vermeidet diesen problematischen Pfad: Originalüberschrift, Beschreibung, Handlungshinweise, Gültigkeit, Schwere und betroffene Gebiete werden unverändert in einem klar als Original erkennbaren Bereich angezeigt. Keine Übersetzung, sprachliche Würfelung, automatische Kürzung des Originalinhalts oder eingefügte WSP-Sätze. Falls Platz fehlt, gesamte Warnung im scrollbaren Detail öffnen; eine eigenständige Navigation zu einer Warnkategorie bleibt getrennt vom Originaltext. Sichere Textausgabe/Escaping ändert keine Wörter. Zeitumrechnung zusätzlich zum erhaltenen Originalzeitstempel kennzeichnen.

Vollständige aktuelle Statusdatei atomar übernehmen; keine alte aufgehobene Warnung mit einem neuen Stand mischen. Filterung nach nachgewiesener Ortsrelevanz ist keine Aussage, der verbleibende Ausschnitt sei der vollständige Deutschland-Warnbestand. Originalwarnungen einschließlich ihrer amtlichen Modalwörter unterliegen **nicht** der WSP-Wortwahlregel. Die WSP-Sprachregel darf einen amtlichen Satz nicht verändern.

### 4.3 Drei Ebenen der Sichtbarkeit

1. **DWD-Kachel / eigene View:** ausblendbar. Voller Quelltext direkt an jeder Warnungs-/Datenartengruppe; Zeilen für Messort, Messzeit/Modelllauf, Gültigkeit und Aktualisierungsstatus. Ansicht ausblenden schaltet die Datenquelle nicht aus.
2. **Jedes DWD-gestützte Icon und jeder DWD-gestützte Hinweis in anderen Views:** eine dauerhaft sichtbare, fokussierbare **DWD-Bubble**. Sie öffnet Produkt, Quelle, Datenart, Ort/Entfernung, Stand und Regel. Der ausgeschriebene passende Quellen-/Datenbasisvermerk bleibt **direkt am zugehörigen Hinweis oder dessen unmittelbar zugeordneter Quellenzeile sichtbar**, auch bei geschlossener Bubble. Reines Hover, ein winziges „DWD“ oder ausschließlich About genügen dem gewählten Konzept nicht. Bei gemischter Datenbasis kennzeichnet die Bubble den DWD-Anteil; GMA erhält seinen eigenen Datenquellenvermerk.
3. **About → Datenquellen:** dauerhafter DWD-Eintrag, Lizenzlink, Bearbeitungen und Drittrechte; Christian Köhler weiterhin sichtbar zuerst. About ersetzt die lokale Zuordnung nicht.

Die Bubble nutzt WSP-eigenen Text, **kein verkleinertes DWD-Logo**. Für ein offizielles Logo nennt die Vorlage 127 × 34 Pixel bei 72 dpi als Mindestgröße; das passt nicht als winziges Icon-Abzeichen. Die ursprünglichen Premium-/By-C.K.-Grafiken bleiben unverändert. Kein Quellen-Ausblendschalter, solange daraus abgeleitete Inhalte sichtbar sind.

## 5. Architektur

```mermaid
flowchart TD
  H[HA-Serverstandort] --> L[Providerneutraler LocationContext]
  L --> Q[Capability-Anfrage mit Ort und Zeit]
  Q --> P[Serverseitige optionale Datenfassade]
  P --> D[DWD-Adapter: CAP / CDC / MOSMIX / SWSMOS]
  P -. später expliziter Betriebsweg .-> W[WeatherRouter Consumer API]
  D --> C[Geteilter Produktcache und Normalisierung]
  W --> N[Normierte Ergebnisse mit Provenienz]
  C --> N
  N --> U[WSP-Views / Bubble / Quelldialog]
  N --> E[Eigene Ableitung mit separat sichtbarer Evidenz]
  E --> U
```

### 5.1 Standortbaustein

`LocationContext` ist ein eigener, providerneutraler Wert: logische Standortidentität, Revision, WGS84-Koordinaten, optionale Höhe, IANA-Zeitzone, Herkunft und Verfügbarkeit. Keine DWD-Station oder WarnCellID ist seine Identität.

WSP befüllt ihn aus **`hass.config.latitude`, `longitude`, `elevation`, `time_zone`**. Kein heimlicher Wechsel auf `zone.home`, eine Person, Tracker oder den WeatherRouter-Referenzstandort. Änderung der HA-Konfiguration erzeugt eine neue Revision, invalidiert räumliche Zuordnungen und verhindert, dass späte Antworten für den alten Standort sichtbar werden. Ein fehlender/ungültiger Standort führt zu einem eigenen Status; keine erfundene Ersatzstadt.

Der Kern benötigt keine HA-Objekte. Eine spätere WeatherRouter-Anbindung kann denselben Typ aus manuell gewählten oder gespeicherten Orten befüllen. Standortsuche ist kein Teil der ersten WSP-Ausbaustufe. Falls später benötigt, die im Toolkit belegte Geocoder-/Fallbackgrenze prüfen statt einen neuen Geocoder zu erfinden. Rohkoordinaten weder loggen noch in Recorder-Attribute/Exporte aufnehmen. DWD-Produktdownloads und lokale Stationsauswahl können ohne Übermittlung des HA-Punktes an DWD erfolgen.

### 5.2 Fähigkeiten statt globaler Anbieterwahl

| Fähigkeit | Datenart | Transport im Entwurf | Stand |
|---|---|---|---|
| `weather.warning.official` | `warning` | `hazard_feed` | Bereits WR-Consumerbegriff; Originalinhalt und strukturierte Felder gemeinsam erhalten. |
| `weather.station.air_temperature` / `.near_ground_temperature` | `observation` | `value` / Stationsreihe | WSP-Arbeitsnamen; keine bestehenden WR-IDs behaupten. |
| `weather.station.soil_temperature` / `.snow_depth` / `.precipitation` | `observation` | `value` / Stationsreihe | Tiefe, Intervall und Qualitätsniveau gehören in den Vertrag. |
| `weather.forecast.point` | `forecast` | Punkt-Zeitreihe | MOSMIX; neues Vertragsmapping in Phase 2 gegen aktuellen Router prüfen. |
| `weather.road.forecast` | `forecast` | Punkt-Zeitreihe | SWSMOS; separat opt-in. |
| `weather.road.surface_observation` | `observation` | Messstellenwerte | Erst nach BUFR-Decoder-/Rechte-/Qualitätsgate anbieten. |
| WSP-Glättehinweis | `derived` | Hinweis mit Evidenzliste | WSP-Produktlogik, keine amtliche Warnfähigkeit und keine DWD-Warnung. |

Die Arbeitsnamen werden vor API-Freeze mit dem aktuellen WeatherRouter-Katalog abgeglichen. Der Router-Core erhält keine WSP-Icon-/AIE-Logik.

**Empfohlener erster Betriebsweg:** WSP-eigene optionale Datenfassade mit einem DWD-Adapter, ohne WeatherRouter-Pflicht. Keine vollständige zweite Routerplattform bauen. Die Adaptergrenze und Provenienz sind später verwendbar; konkrete private WR-Interna bleiben unangetastet. Alternative nach gesonderter Freigabe: WSP nutzt die öffentliche authentifizierte Consumer API (`discovery → compatible → ready → capabilities → resolve`) und fragt seinen expliziten Standort an. Kein `weather_router/hazard_feed`-Lab-/Altweg als neuer Consumervertrag, keine direkten Python-Imports, kein privater `hass.data`-Zugriff.

Pro Fähigkeit genau **ein Abrufbesitzer**. Ein späterer Router-Betriebsmodus darf bei deaktivierter Routerquelle nicht automatisch über einen lokalen DWD-Abruf ausweichen. Providerwahl und globale Freigaben bleiben beim Router; Provider-ID nur für Quellenanzeige/Diagnose. Bestehende WSP-Funktionen arbeiten ohne Router oder DWD weiter.

Vor Verwendung des WR-Warnpfades gesondert nachweisen, dass dessen öffentliche Nutzlast sämtliche benötigten Originaltexte, Höhen-/Gültigkeitsinformationen und produktbezogenen Rechtevermerke erhält. Der geprüfte Adapter liefert bereits normalisierte Warnungen, seine allgemeine Attribution allein beweist diese Vollständigkeit nicht. Falls der Vertrag dafür nicht ausreicht: additive Vertragserweiterung separat abstimmen oder diese Fähigkeit als nicht verwendbar melden; keine private Nebenabfrage und keine stillschweigende Quellenverkürzung.

### 5.3 Serverseitiger Abruf, Cache und Lifecycle

Integration/`entry.runtime_data` besitzt Clients, produktbezogene Coordinatoren, Tasks und Cache. Native HA-HTTP-Session verwenden, keine Frontend-DWD-Poller und keine Anfrage je Icon/Entity. CPU-/Datei-/Dekompressionsarbeit begrenzt in den Executor. Offizielle HA-Hinweise zu [Fetching data](https://developers.home-assistant.io/docs/integration_fetching_data/) und [Runtime data](https://developers.home-assistant.io/docs/core/integration-quality-scale/rules/runtime-data/) wurden als aktuelle Plattformreferenzen nachgeschlagen.

| Produkt | Vorgeschlagene Anfrage-/Cachepolitik, keine DWD-SLA |
|---|---|
| CAP | Alle 60 s bedingter GET mit ETag/Last-Modified und leichtem Jitter; ein Statusfeed pro Sprache/Produktstrategie für alle WSP-Clients. Nur vollständig validierten Snapshot ersetzen. `304` ist erfolgreich überprüfte Aktualität, kein Fehler. |
| 10-Minuten-Messwerte | Pro ausgewählter Station gemeinsam alle 10 min, Jitter; Zeitstempel entscheidet Freshness. Nach 60 min als alt kennzeichnen; für neue aktuelle Glätteableitungen dann sperren. Grenze vor Freigabe an realer Lieferlatenz validieren. |
| Erdboden / KL | Täglich neue Datei erwarten, etwa alle 6 h bedingt prüfen. Bezugstag sichtbar; als Hintergrund ab Start so kennzeichnen. Nach >48 h ab Datenende als zusätzlich veraltet markieren. Keine Live-Glätteableitung hieraus. |
| MOSMIX_L | Bedingte Prüfung z. B. alle 30 min; neue Läufe zu den Veröffentlichungsfenstern erwarten. IssueTime und Zielzeiten getrennt führen. Vorläufig ab >8 h Laufalter als alt, ab >12 h keine neuen eigenen Hinweise; reale Abnahme der Grenzen offen. |
| SWSMOS | Nach stündlicher Veröffentlichung abrufen; ein bundesweiter Download für alle gewählten Punkte, keine Kopie je Punkt. Ab >2 h Laufalter alt, ab >3 h keine neuen Ableitungen; Grenzen vor Freigabe prüfen. |
| Straßenwetter-BUFR | Falls später freigegeben: nur relevante regionale Sammelprodukte, frühestens alle 15 min; individuelle Messzeiten und Qualitäts-/Funktionsflags prüfen. Kein pauschales „aktuell“ aus Dateizeit. |
| Stationskataloge | Täglich bedingt prüfen, IDs als Strings erhalten; aktive Verfügbarkeit je Fähigkeit statt bloßer Listennennung. Keine ständigen Komplettverzeichnis-Downloads. |

Für CAP ist das Alter des **Warntextes** keine Fehleruhr: Eine unveränderte lang laufende Warnung kann nach einem erfolgreichen Feedabruf aktuell sein. Bei >5 min ohne erfolgreiche Prüfung Verbindung als verzögert kennzeichnen, bei >15 min ohne Prüfung keine aktuelle Entwarnung behaupten. Letzten bekannten Warntext bis zu seinem Ende als **ungeprüften letzten Stand** erhalten, nicht als frisch bestätigt. Ablauf strikt nach `expires`; ein neuer erfolgreich leerer Snapshot hebt den alten Bestand auf. Diese 5-/15-min-Werte sind WSP-Vorschläge, keine DWD-Verfügbarkeitspflicht.

Cache-Schlüssel: Produkt, Produktstrategie/Sprache, Stations-ID, Run-/Snapshotkennung und Parser-/Schema-Version. Punktauflösung zusätzlich an Standortrevision binden. Download-Singleflight verhindert doppelte Abrufe. LRU/Bytegrenzen; historische Daten nicht unbegrenzt sammeln. Vorgeschlagene Startbudgets: CAP 16 MiB komprimiert/64 MiB entpackt/5.000 Einträge, CDC-Einzeldatei 8/32 MiB, MOSMIX-Einzelpunkt 2/16 MiB, SWSMOS 16/128 MiB. Wachstum oberhalb des Budgets ist `payload_too_large`, kein leerer Datensatz; Budgets vor Umsetzung mit Extremfällen abgleichen. BZIP2/ZIP-Streaming, CRC, vollständiges Lesen und Abbruchlimits prüfen; nie unkontrolliert Pfade aus ZIP extrahieren, keine externen XML-Entitäten auflösen.

Netz-/TLS-/Timeout-/5xx-Fehler, 429 mit `Retry-After`, fehlendes Produkt und Parserfehler getrennt behandeln; begrenzter Backoff statt Abrufschleifen. Keine Secrets/API-Keys/Registrierung für diese öffentlichen Daten. FQDN-Netzwerkmetadaten: `opendata.dwd.de:443`; `www.dwd.de:443` für Dokumente/Kataloge, ggf. den bewusst gewählten Webdatenweg. Keine wildcardweiten oder statischen IP-Freigaben verlangen. TLS-Prüfung bleibt auch im Produkt aktiv.

**Quelle aus = keine Requests, Timer oder aktiven Ableitungen dieser Quelle.** Ausblenden der Kachel beendet nur deren Darstellung; aktivierte Warnhinweise in anderen Views können den Backend-Bedarf erhalten. Unload/Reload/fehlgeschlagenes Setup muss alle eigenen Tasks/Subscriptions/Timer beenden; HA-geteilte Session nicht schließen. Neustart darf keinen alten Cache als neu gemessen ausgeben. Browser-Mehrfachinstanzen erzeugen keine Mehrfachpoller.

### 5.4 Getrennte Statusdimensionen

| Maschinenzustand | Alltagstext / Verhalten |
|---|---|
| `disabled_by_user` | „DWD ausgeschaltet“; keine Quellabrufe. Nicht „keine Warnung“. |
| `invalid_location` | „HA-Standort fehlt oder ist ungültig“; keine Ersatzkoordinate. |
| `area_unresolved` | „Warngebiet nicht zugeordnet“; keine lokale Warnzuordnung behaupten. |
| `unsupported_region` | „Für diesen Ort nicht abgedeckt“, nur bei unabhängig bewiesener Coverage. Nicht aus Nulltreffern ableiten. |
| `no_matching_warning` | „Keine passende aktive Warnung im geprüften Stand“ mit Prüfzeit; bei ungeklärter Coverage entsprechend ergänzen. |
| `no_suitable_station` | „Keine passende Station im Suchbereich“; keine ferne Station als lokale Messung tarnen. |
| `network_error` / `tls_error` / `timeout` | „Verbindung zum DWD gestört“; normalisierte technische Ursache in Details. |
| `upstream_unavailable` / `product_missing` / `rate_limited` | „Quelle derzeit nicht verfügbar“ / „Abruf begrenzt“; pro Produkt statt global. |
| `invalid_payload` / `payload_too_large` | „Daten konnten nicht gelesen werden“; kein falscher leerer Warnbestand. |
| `stale` / `partial` | „Letzter Stand …“ / „Werte unvollständig“; letzte gute Daten, Fehler und Lücken gleichzeitig sichtbar. |

Status nicht in ein einziges „online“-Boolean pressen. Beispielsweise können CAP aktuell, MOSMIX veraltet und Bodenwerte regulär vom Vortag sein. Fehler der optionalen DWD-Ergänzung dürfen weder die lokale Wetterstation noch die komplette WSP-Integration deaktivieren.

## 6. Datenmodell (Entwurf, kein eingefrorener API-Vertrag)

Gemeinsamer Ergebnisumschlag, mit gesonderten Nutzlasten:

```text
schema_version
capability
location_ref, location_revision        # keine privaten Koordinaten im Export
source_class                          # observation | forecast | warning | derived
status, coverage_status, error_code, retryable
provider_id, product_id, source_url
fetched_at, last_checked_at            # Abruf vs erfolgreiche Prüfung
observed_at | issued_at                # gemessen vs Modell/Warnausgabe
valid_from, valid_until, interval_start, interval_end
station {id_namespace, id, name, distance_m, elevation_m, height_or_depth_cm}
quality {source_code, preliminary, missing, stale, completeness}
attribution[] {role, text, license_url, copyright, modification_note}
payload
```

Keine Felder zusammenwerfen: `issued_at` ist keine Messzeit; `fetched_at` macht alte Werte nicht aktuell. Datumswerte in UTC mit Offset normalisieren, in der HA-Zeitzone anzeigen; Originalzeiten erhalten. Tiefen unter der Oberfläche getrennt von Sensorhöhe über Grund halten.

| Nutzlast | Erforderliche fachliche Felder |
|---|---|
| Messwert | Zahl oder `null`, kanonische Einheit, Rohwert/Roheinheit optional intern; echte Messstelle, Zeit, Höhe/Tiefe, QN/Flags. `0` erhalten, `-999`/leer als Missing, keine String-zu-null-zu-0-Kette. |
| Vorhersagereihe | IssueTime, Punkt/Modellprodukt, explizite Zielzeit je Wert, Intervallstatistik, Missing je Parameter. MOSMIX `-` und SWSMOS `---` nicht numerisch erzwingen. Keine Interpolation über nicht freigegebene Lücken. |
| Amtliche Warnung | CAP-Identifier, Produktstrategie, `sent`, `status`, `msgType`, Referenzen, Sprache, EventCode/Group, Severity/Urgency/Certainty, Beginn/Ende, Geometrie inkl. Löcher/Höhen, Zellen, **Originalüberschrift/-text/-Handlungshinweise**, Quell-/Lizenzfelder. Normalisierte Sortierung zusätzlich, Original unverändert. |
| Eigener Hinweis | Stabile WSP-State-ID, Regel-ID/-Version, `source_class=derived`, `official=false`, Bezugsort/-zeit, Evidenzreferenzen inkl. Datenart/Alter, Gegenbelege, Ableitungsgrenzen, DWD-Anteil und eigener Bearbeitungsvermerk. |

Entwurf eines rein **simulierten** Hinweises, ohne Koordinaten:

```json
{
  "schema_version": 1,
  "capability": "wsp.surface_hint",
  "source_class": "derived",
  "official": false,
  "label": "Glätte möglich",
  "location_ref": "synthetic-site-a",
  "rule_id": "surface-wet-freezing-review-draft",
  "rule_approved": false,
  "evidence": [
    {"kind": "forecast", "product": "dwd_swsmos", "field": "RC", "value": 5}
  ],
  "attribution": "Datenbasis: Deutscher Wetterdienst, eigene Bearbeitung"
}
```

Dies ist eine Modellvorhersage mit eigener WSP-Zusammenfassung und **keine DWD-Warnung**. Ein unfreigegebener Regelentwurf darf im realen Produkt noch kein aktives Icon erzeugen.

## 7. Produktkonzept und Sprache

### 7.1 DWD-Kachel und Detail-View

Vorschlag: kompakte optionale Kachel „Wetterdienst“ / „DWD“ mit Originalemblem der bestehenden WSP-Instrumentfamilie nur nach Assetfreigabe; zunächst reine Texteinbindung ohne neue Grafikproduktion. „Details öffnen“ führt in eine eigene scrollbare View:

```text
DWD · Wetter für den HA-Standort                 [Info-i] [Premium-Schließen]
Stand geprüft: …                Quelle: Deutscher Wetterdienst

Amtliche Warnungen
  [Originalüberschrift]       Beginn … / Ende …
  [Vollständige Originalwarnung öffnen]

Messwerte aus der Umgebung
  Luft 2 m | Luft 5 cm | Boden in 5 cm Tiefe | Schneehöhe
  Messstelle … · Entfernung … · Messzeit … · vorläufig

Vorhersage
  Temperatur / Niederschlag · Zeitpunkt … · Lauf …
  Datenbasis: Deutscher Wetterdienst, eigene Bearbeitung

Straßenwetter [nur wenn aktiviert]
  Messstelle … · Vorhersage Fahrbahn … · kein lokaler Sensorbefund

Quellen, Lizenz, Bearbeitung und Datenlücken
```

Auf 360 px umbrechende Quellenzeilen und normale vertikale Navigation; kein Verkleinern der Grundschrift. Originaler Premium-Schließen-Knopf, sticky Dialogtitel und bestehendes About/Info-i erhalten. Technische Parser-/Regeldetails hinter dem Info-i, relevante Orts-/Zeit-/Vorhersagekennzeichnung und Warnungen bleiben sichtbar. Kein Layoutsprung des One-Pagers durch einen überlagerten Quelldialog.

### 7.2 Andere Views und vorhandene Wettericons

Eigene vorhandene Wettericons können eine DWD-Warnkategorie oder einen eigenen Hinweis repräsentieren, aber Datenart und Originalzugang bleiben sichtbar. Beispiel: **„DWD-Warnung“ + unveränderte Originalüberschrift** mit Bubble; separat **„Vorhersage: Glätte möglich“** mit eigenem Datenbasisvermerk. Kein amtliches DWD-Warndreieck aus einem WSP-Score erzeugen. Eigene Verkehrsicons erst nach Christians Auswahl und Rechteprüfung, keine kopierten Verkehrszeichen-/Stockgrafiken.

Ein Icon darf mehrere Evidenzen haben. Bei lokal gemessener Temperatur plus DWD-Modell braucht es eine gemischte Evidenzliste; die DWD-Bubble darf nicht suggerieren, der örtliche Sensorwert komme vom DWD. Anzeigen und Quellenhinweise beziehen sich auf das tatsächlich ausgewählte Ergebnis, auch bei späterem Providerwechsel.

### 7.3 WSP-Sprachregel und Evidenzgrenze

Maßgeblich ist die präzisierte Betreiberregel vom 12.12. in der Übergabe, zusammen mit `weather-words.js`; die ältere allgemeinere 3.7.11-Notiz ist überholt:

- Eigene UI-Texte ohne „wahrscheinlich“, „vermutlich“ oder „Neigung“.
- „möglich“ ausschließlich in den Grundstufen **Nebel möglich, Reif möglich, Bodenfrost möglich, Schnee möglich, Schneeregen möglich, Glätte möglich**.
- Im Karussell höchstens einmal; bei mehr als drei Icons ein zweites nur jeden zweiten Tag, Gefahr zuerst. Derselbe Tageskontext in allen Views; kein unabhängiger zweiter Würfel für DWD.
- Wenn ein eigener unsicherer Hinweis nur mit einer solchen Kennzeichnung korrekt ist und das Kontingent ausgeschöpft ist: Hinweis im Detail erhalten und das zusätzliche Icon weglassen. **Nie „möglich“ entfernen und dadurch eine bestätigte Beobachtung vortäuschen.**
- Aktuelle Beobachtung an einer fremden Station als „an Messstelle …“; prognostizierter Frost als „Vorhersage: Frost …“ mit Zeitpunkt; Originalwarnung als amtliche Warnung mit unverändertem Text. Keine Modalwortregel in den DWD-Originaltext anwenden.

Für die erste Freigabe empfiehlt sich **Evidenzanzeige vor komplexem eigenem Glättealgorithmus**. Fachlich prüfbare Kandidaten für spätere Regeln:

| Eingänge | Zulässige Aussage / Grenze |
|---|---|
| Gültige CAP-Glätte-/Glatteiswarnung für den Punkt | Amtliche Warnung anzeigen, keine Aussage „hier gemessen“. |
| Frische 5-cm-Luft <0 °C an benannter Station | Frost an dieser Messhöhe/Messstelle; kein automatischer Glatteis-/Blitzeisbeweis. |
| MOSMIX `TTT`/`T5cm` unter 273,15 K | Frostvorhersage am Prognosepunkt. Taupunkt, Regen, Schneewasseräquivalent und Wettercode sind getrennte Evidenzen; Schwellen nicht als amtliche DWD-Regel darstellen. |
| SWSMOS `RC=3/4/5/6` und gültige Zeit | Modellierter Schnee/Reif/überfrierende Nässe/Glatteis an der Straßenmessstelle; in WSP höchstens getrennte Vorhersage bzw. eigener Hinweis. `TS<0` bei `RC=1` allein reicht nicht. |
| Nässe und Frosthinweise aus unterschiedlichen Zeitfenstern/Stationen | Keine ungeprüfte Verknüpfung. Überlappung, Repräsentativität und Gegenbelege verlangen; andernfalls nur Einzelinformationen. |
| Sonnenaufgang, niedrige Lufttemperatur oder gestriger Bodenwert allein | Kein bestätigtes Blitzeis. Bestehende AIE-State-/Asset-/Storage-IDs erhalten; DWD-Anbindung aktiviert keine neue Beweiskraft der alten Namen. |

Keine eigenen Glättewahrscheinlichkeiten in Prozent oder konstruierte Risikoskala. Eine von DWD tatsächlich gelieferte Ereigniswahrscheinlichkeit bleibt als Modellparameter mit ihrer Definition im Detail lesbar, nicht als lokale Glättewahrscheinlichkeit umetikettiert. AIE-Logik, Wettereffekte, astronomische Berechnung und lokale Regenstatistik werden durch dieses Konzept nicht geändert.

### 7.4 Konfiguration für Phase 2

Arbeitsvorschläge, noch keine gültigen neuen YAML-Schlüssel:

| Option / Zuständigkeit | Vorschlag für Startwert und Bedeutung |
|---|---|
| DWD-Daten aktiv, serverseitig | `false` bei bestehenden Installationen; ausdrückliches Opt-in. `false` beendet Abruf und neue DWD-Ableitungen. |
| DWD-Kachel/View anzeigen, Frontend | `true` nach Aktivierung; `false` blendet nur die Kachel aus, lässt notwendige Quellenbubbles in anderen Views sichtbar. |
| CAP / Stationswerte / MOSMIX | Bei bewusst eingeschaltetem DWD-Modul einzeln abwählbar, Startprofil alle drei an; kein Zwang zur Warnungsnutzung. |
| Straßen-Vorhersage / BUFR-Messungen | Separat `false`; BUFR-Schalter erst nach bestandenem Decoder-/Rechtegate verfügbar. |
| Eigene DWD-gestützte Hinweise | Zunächst `false` bis Regelabnahme; Daten-/Warnungsansicht unabhängig nutzbar. |
| Suchbereich für Stations-/Prognosepunkte | Vorschlag 50 km, zulässige Einstellgrenze vor Fachfreigabe festlegen; das ist ein Suchlimit, keine wissenschaftliche Repräsentativitätsgarantie. Maximal drei Kandidaten je Fähigkeit, erst aktuelle gültige Daten berücksichtigen. Entfernung/Höhe sichtbar. Straßenmessstellen gesondert prüfen. |
| Standortquelle | Erste WSP-Stufe ausschließlich HA-Serverstandort, keine neue Karte/Personenwahl. |

Native Aktivierungs-/Datenoptionen in `ConfigEntry.options`, Runtime in `runtime_data`; keine zweite widersprechende Wahrheit in Helpern/LocalStorage. Anzeigepräferenzen nach bestehendem WSP-Modell, keine Änderung bestehender Identitäten. Jede tatsächlich eingeführte Option in Phase 2 im selben Schritt vollständig deutsch in `frontend/beispiel.yaml` dokumentieren: Werte, Standard, Einheit, true/false, Abhängigkeit und Fallback. Native Optionen und Karten-YAML explizit auseinanderhalten. Kein neues privates PKG ohne nachgewiesene funktionale Notwendigkeit.

## 8. Test- und Abnahmeplan für Phase 2

Die nachfolgende Matrix ist **geplant, nicht ausgeführt**. Ausgeführt wurde nur die Rechercheprüfung in Abschnitt 3 und der separate Dokumentationsprüfbericht.

| Ebene | Mindestfälle und erwartete Ergebnisse |
|---|---|
| Standort | Fehlend, Null, NaN/Inf, bool statt Zahl, Grenzen; HA-Konfigurationsänderung, Zeitzone/DST, Höhenunterschied; neue Standortrevision gewinnt gegen verspätete Antwort. Nur synthetische Fixtures. |
| Stationsauswahl | Unterschiedliche Netze pro Parameter; ID mit führender Null; inaktive/temporär leere Station, identische Distanz, keine Station im Radius, fehlende Tiefe, Höhenunterschied und Stabilität der Auswahl. Kein globaler Stationszwang. |
| CAP | Schema 1.2/Profil 2.1.14, DE-Auswahl; echte Kopie eines freigegebenen Musters plus synthetische Fixtures für Frost, Glätte, Glatteis, Gewitter, Schnee und Sturm. `Actual` vs `Test`/`Exercise`, Alert/Update/Cancel/AllClear/Silent-Update, Vorabinformation, abgelaufen/zukünftig, Referenzen, Identität je Produktstrategie; kompletter Statusaustausch. |
| Warngeometrie | Polygon, mehrere Polygone, Inseln, **Löcher**, Randpunkt, fehlerhafte Koordinaten, fehlende Geometrie, Höhenbereich/Fußumrechnung; leerer Treffer ist keine Coverage-Aussage. Unknown/kein Gebiet/kein Treffer getrennt. |
| Originaltreue | Originalüberschrift/-beschreibung/-Handlungshinweis und Rechtevermerke byte-/textgetreu ausgeben; kein Tageswort/Übersetzungs-/Kürzungszugriff darauf; XSS sicher als Text. Eigene Ableitung niemals `official=true`. |
| Messwerte | `-999`, `-`, `---`, leer, fehlende Spalte, Null vs Missing, Einheiten/Höhe/Tiefe, QN, unvollständige Reihe; UTC/Datumskonvention; fremde Station nie als lokaler Sensor. |
| Regen/Schnee | Disjunkte und überlappende Intervalle; Lücken, doppelte Zeitstempel, Stationswechsel, Tages-/DST-Grenzen, Wasseräquivalent vs cm; keine erfundenen Summen und kein Eingriff in WSP-Gerätezähler/Statistiken. |
| MOSMIX/SWSMOS | Namespace, IssueTime, Zielzeiten, unterschiedliche Reihenlängen, Fehlwerte, Kelvin/Celsius; neue Lauf-ID ohne Datenzeitverfälschung; Header mit `Lat`/`Lon`; Dezimalpunkt im Forecast vs Dezimalkomma/CRCRLF/cp1252 im SWS-Katalog; RC-Definition, inaktive Punkte. |
| BUFR-Gate | Master-/lokale Tabellen und Sequenz 3-07-102, Replikationen, mehrere Oberflächenfühler/Tiefen, Funktions-/Qualitätsflags, Missing, Unklarheit von Position/Stationskennung, gekürzte Datei; unabhängig dekodierten DWD-Vergleichswert verlangen. Ohne diesen Nachweis keine Capability aktivieren. |
| Abruf/Cache | Lokaler kontrollierter HTTP-Server: 200/304/404/429/5xx, DNS/TLS/Timeout, Retry-After, abgeschnittene/zu große Antwort, ZIP-Bombe/Pfadtraversal/CRC-Fehler, BZIP2-Limit, fehlerhaftes XML. Atomare Übernahme; keine falsche Entwarnung. Stale-Policy getrennt je Produkt. |
| Lifecycle | Kein Netzwerk vor Opt-in; Quelle aus = 0 Quellrequests und 0 zugehörige Timer, Kachel aus ≠ Quelle aus; eine/mehrere Karten, Reload/Unload/Startfehler/Neustart; kein Leck und keine Duplikatpoller. Quellenwechsel ohne veraltete Antwort. |
| WeatherRouter optional | Fehlt, inkompatibel, nicht bereit, Capability fehlt, Provider deaktiviert, Profil verweigert, `unavailable`, anderer Provider. Kein direkter Ersatzabruf nach globaler Deaktivierung und keine Providerlogik im Consumer. |
| UI/Quellen/Sprache | Kachel ein/aus; Bubble **an jedem** DWD-gestützten Icon/Hinweis in jeder View; ausgeschriebener Quellen-/Datenbasistext auch auf schmaler Karte; getrennte GMA-Attribution, About/Lizenz, Tastatur/Screenreader, Touch ohne Hover, Long-Press/Scroll. Tageswort-/„möglich“-Kontingent und mehrere DWD-/lokale Hinweise; kein Hochstufen wegen Textplatzmangel. |
| Browser/Regression | Tatsächlich installiertes ESM **und** portable Demo unabhängig; Chromium/WebKit, feste bekannte Engine-Versionen laut QA-Erkenntnissen. Breiten 360/390/480/768/900/1024/1440, Hoch-/Querformat, Panel/Sections, normal/Effekte. One-Pager-Höhe, Lunaroverlay, Lesbarkeit, Historiennavigation, Touch/Scroll, Reduced Motion. |
| Geschütztes Verhalten | Kompass original SVG/Rahmen/Feder/Farben unverändert; 359→1, 1→359, gleiche Ziele, Disconnect/Reattach, ca. 8-s-Updates mit fremden HA-Updates dazwischen, Zwischenbilder und Ausschwingen. Historie, Taupunkt/Feuchte, Glasschicht, Effektbedienung und YAML-Kompatibilität bewahren. |
| Reale HA-Abnahme | Christian prüft installierte DEV-Integration nach Neustart/Update/Rollback sowie Companion/iPad/Android und echte Zuordnung am privaten Serverstandort. Private Nachweise bleiben privat. Simulierte Browserdaten separat beschriften. |

Öffentliche CI/Artefakte dürfen nur public-safe Fixtures enthalten. Aktuelle DWD-Warnlage ist ein separater Live-Smoke und keine Voraussetzung für deterministisch grüne Unit-Tests; heute fehlende Warnarten synthetisch prüfen. Kein Anpassen geschützter Tests/Federgrenzen wegen langsamer lokaler Umgebung. Belege, Befehle und tatsächliche Engines in jeder UI-Lieferung; vollständiges Installations-ZIP und versiongleiche interaktive Standalone-Demo erst zur Implementierungslieferung.

## 9. Offene Entscheidungen für Christian

> **Stand 12.12.2026:** Christians Entscheidungen stehen in [ENTSCHEIDUNGEN-V3.8.md](ENTSCHEIDUNGEN-V3.8.md) und gehen diesem Abschnitt vor. Kurz gesagt: eigenständiges Modul in WSP, Erweiterung des DWD-Providers in WeatherRouter, gemeinsamer Python-Kern im öffentlichen Repo `weather-router-dev-pub`, Gebiete von Punkt bis Deutschland, Opt-in per Pop-up mit drei Schaltern.

1. **Ausbaustufen:** Empfehlung CAP + CDC + MOSMIX zuerst, SWSMOS separat opt-in; echte BUFR-Sensorwerte nach eigenem Gate. Soll SWSMOS bereits in die erste Phase-2-Lieferung?
2. **Einbindung:** Empfehlung WSP kann DWD eigenständig nutzen, providerneutrale Adaptergrenze; WeatherRouter-Consumerkopplung später bewusst ergänzen. Soll die erste Umsetzung stattdessen schon optional über WR laufen? Dann erweitert sich der Vertrags-/Abnahmeumfang.
3. **Darstellung:** Kachel als kompakter Einstieg plus eigene scrollbare View; Bubble mit sichtbarer direkt zugeordneter Vollattribution. Keine verkleinerten offiziellen Logos. Freigabe dieser Quellen-UX und der standardmäßig ausgeschalteten externen Quelle?
4. **Eigene Hinweise:** Empfehlung erst Evidenzen anzeigen, Ableitungen separat abnehmen. Insbesondere keine Bestätigung von Blitzeis/Glatteis allein aus Luft/Boden/Modellwerten. Welche eigenen Hinweise sollen nach messbarer fachlicher Validierung zugelassen werden?
5. **Entfernung und Grenzen:** 50-km-Suchbereich und genannte Freshness-/Bytebudgets sind technische Startvorschläge. Sind sie für die gewünschten Einsatzregionen passend? Repräsentativität bei Höhenunterschieden und Straßenmessstellen fachlich gesondert abnehmen.
6. **Weitere Grafik:** Vorhandene Wettericons bevorzugen. Sollen zusätzliche eigene Straßenverkehrs-Icons erst nach funktionierender Datenansicht gestaltet werden? Quelle/Rechte und Originalmasters vor öffentlicher Auslieferung prüfen.

Das aktuelle GMA-Herkunftsdokument ist historisch formuliert. Vor öffentlicher BUFR-Sensorfreigabe den Quellenvermerk und lokale Tabellenstände beim DWD erneut bestätigen; kein Kontakt wurde in Phase 1 versandt. Kein API-Key ist erforderlich.

## 10. Aufwandsschätzung und Reihenfolge

Schätzung für einen Entwickler, **Arbeitstage mit etwa 6 produktiven Stunden**, keine Terminzusage. Reale Betreiberabnahme, Wartezeiten auf DWD-Auskunft und Fehler außerhalb dieses Moduls sind zusätzlich.

| Schritt | Aufwand | Ergebnis / Gate |
|---|---:|---|
| Entscheidung, Datenvertrag, Standortadapter, Optionen | 1–2 Tage | Akzeptierter Scope und belastbarer HA-Lifecycle. |
| CAP-Client, Gebiet/Originaltext, Cache, Fehlerfälle | 2–3 Tage | Amtliche Warnungen korrekt und ohne falsche Entwarnung. |
| CDC-Stationswahl, Messwerte/Zeit/Qualität | 1,5–2,5 Tage | Trennung Messhöhe/Tiefe und Niederschlagsintervalle. |
| MOSMIX_L-Adapter und Zeitreihen | 1–2 Tage | Prognose mit Einheiten und Missing-Fällen. |
| Kachel/View/Bubbles/About/YAML | 2–3 Tage | Zugängliche, quellenrichtige Darstellung in allen Views. |
| Regression, Browser/portable Demo, Paket/Report | 2–3 Tage | ESM und Demo unabhängig geprüft, DEV-Artefakt/Hashes. |
| **Kernumfang gesamt** | **9,5–15,5 Tage** | Ohne neue Glätteheuristik und ohne komplette WR-Kopplung. |
| SWSMOS zusätzlich | +1–2 Tage | Geteilter Decoder/Cache, Straßenpunktprognose. |
| BUFR-Sensoren zusätzlich | +3–5 Tage | Lokale Tabellen/Decoder/Qualität/Vergleich und GMA-Lizenzgate. |
| Fachliche eigene Glättehinweise zusätzlich | +2–4 Tage | Regeln, Gegenbelege und Falschpositiv-/Ausfalltests; Realbeobachtung kann länger dauern. |
| WR-Consumerweg zusätzlich | +2–4 Tage | Aktueller Capability-Vertrag, optionale Kopplung, keine privaten Imports; separate WR-Änderungen nur nach Auftrag. |

Umsetzung in kleinen überprüfbaren Schritten, keine parallele Produktlinienänderung. Nach Freigabe zuerst endgültige 3.7-Basis pinnen, dann `develop/v3.8`; bestehende Rollbacks/Originalassets erhalten. Phase-2-Lieferung mit Quellcommit, ausgeführter QA, vollständiger kommentierter Konfiguration, echtem Installations-ZIP, technischer Übergabe, SHA-256, installierter ESM-Prüfung und aktueller portabler Demo. Kein automatischer Merge nach FINAL/main und keine öffentliche DEV-Release.

## 11. Quellenregister

Alle DWD-URLs wurden direkt geprüft; Status und Hash im [Live-Protokoll](LIVE-CHECK-2026-12-12.json). Die folgenden Fundstellen erklären über die Downloadtabelle hinaus die Semantik:

- **L1/L2/L3:** [DWD-Rechtshinweise](https://www.dwd.de/copyright), [Quellenvermerk-Vorlagen](https://www.dwd.de/DE/service/rechtliche_hinweise/vorlagen_quellenangabe.html), [CDC-Nutzungsbedingungen](https://opendata.dwd.de/climate_environment/CDC/Nutzungsbedingungen_German.txt), [Open-Data-README](https://opendata.dwd.de/README.txt).
- **W4:** [CAP-DWD-Profil 2.1.14](https://www.dwd.de/DE/leistungen/opendata/help/warnungen/cap_dwd_profile_de_pdf_2_1_14.pdf?__blob=publicationFile&v=3), insbesondere Gebiete/EXCLUDE_POLYGON, Lizenz-EventCode, Höhen und Ereigniscodes; Frost 22, strenger Frost 82, Glätte 84, Glatteis 85. Das vollständige Codeverzeichnis verwenden, kein Mapping ausschließlich nach Großbuchstaben-Text.
- **W5:** [CAP-Verarbeitungshinweise](https://www.dwd.de/DE/leistungen/opendata/help/warnungen/cap_dwd_implementation_notes_de_pdf.pdf?__blob=publicationFile), §§5.2–5.3 Status/Differenzen, §5.7 Polygone/Warnzellen; Dokumentstand v2.1.8 ist älter als das aktuelle Profil. [DWD-Hilfeseite](https://www.dwd.de/DE/leistungen/opendata/hilfe.html) als Einstieg zu aktuellen Dateien.
- **O1:** [CDC-Temperaturbeschreibung v24.03](https://opendata.dwd.de/climate_environment/CDC/observations_germany/climate/10_minutes/air_temperature/BESCHREIBUNG_obsgermany_climate_10min_air_temperature_de.pdf), S.2–3 Messhöhe, UTC, Missing/QN und Aktualisierung.
- **O3:** [CDC-Erdbodenbeschreibung v24.03](https://opendata.dwd.de/climate_environment/CDC/observations_germany/climate/hourly/soil_temperature/BESCHREIBUNG_obsgermany_climate_hourly_soil_temperature_de.pdf), S.2–3 Tiefen und tägliches `recent`-Update.
- **O4:** [CDC-Tageswertebeschreibung v24.03](https://opendata.dwd.de/climate_environment/CDC/observations_germany/climate/daily/kl/BESCHREIBUNG_obsgermany-climate-daily-kl_de.pdf), Schneehöhe, Tagesniederschlag und 5-cm-Minimum. Stationsmetadaten aus dem jeweils gleichen Produktverzeichnis verwenden, nicht nur den allgemeinen Stationskatalog.
- **F1/F2:** [MOSMIX-Verfahrensbeschreibung, Juni 2025](https://www.dwd.de/DE/leistungen/met_verfahren_mosmix/mosmix_verfahrenbeschreibung_gesamt.pdf?__blob=publicationFile&v=6), §§2.1.3–2.1.6 und 6.1; [Elementdefinitionen](https://opendata.dwd.de/weather/lib/MetElementDefinition.xml); [aktueller Stationskatalog](https://www.dwd.de/DE/leistungen/met_verfahren_mosmix/mosmix_stationskatalog.cfg?view=nasPublication), 299.502 B im Abruf. Prognosepunkte enthalten Interpolationspunkte; die Katalog-ID ist keine Messwertgarantie.
- **S1/S2:** [SWSMOS-Leistungsbeschreibung](https://www.dwd.de/DE/leistungen/swis_swsmos/swis_swsmos.html) und [Variablenbeschreibung](https://www.dwd.de/DE/leistungen/swis_swsmos/swis_swsmos_beschreibung.pdf?__blob=publicationFile), 2 Seiten, HTTP-Stand 03.12.2026. **Aktuelle PDF bezeichnet alle Variablen als MOS-Ergebnis**; ältere Such-/Dokumentstände nennen METRo für einzelne Felder. Daraus keine bestätigte aktuelle interne Modellkette ableiten. Sicher belegt ist Vorhersage, keine Messung.
- **G1:** [GMA-Datennutzung und SH10-Schlüssel](https://www.dwd.de/DE/leistungen/opendata/help/schluessel_datenformate/bufr/sws_sh10_code_pdf.pdf?__blob=publicationFile&v=4), S.1 Rechte/Herkunft und Punktmessungsgrenze, S.2 Viertelstundentakt.
- **G2:** [nationales BUFR-Straßenwettertemplate](https://www.dwd.de/DE/leistungen/opendata/help/schluessel_datenformate/bufr/bufr_templates_sws_national_pdf.pdf?__blob=publicationFile&v=3), Oberflächentemperatur/Untergrund/Wasserfilm und lokale Tabellen; [BUFR-Verzeichnis](https://opendata.dwd.de/weather/lib/bufr/) und [regionale Meldungen](https://opendata.dwd.de/weather/weather_reports/road_weather_stations/). Ein öffentliches Verzeichnis allein beweist weder kontinuierliche Qualität noch vollständige Sensorabdeckung.

**Phase-1-Abschluss:** Konzept und Live-Belege sind reviewfähig. Die dokumentierten Decoder-, Fach-, Coverage- und Realtestgrenzen sind offen ausgewiesen. Es gibt keine Produktänderung, neue installierbare V3.8-Version oder Phase-2-Freigabe. Ergebnisprüfung und Synchronisationsnachweis: [PRUEFBERICHT-PHASE1.md](PRUEFBERICHT-PHASE1.md).
