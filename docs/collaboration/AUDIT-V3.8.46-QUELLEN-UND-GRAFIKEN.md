# V3.8.46 DEV · Quellen- und Grafikaudit

Christian Köhler, ursprünglicher Schöpfer und Projektgründer. Prüfstand 22.12.2026.

## Wetterdaten und Verarbeitung

| Eingabe | Vertrag und Verarbeitung | Aussage in Weather Station Premium |
|---|---|---|
| DWD Straßenmessung | GMA/BUFR. WeatherRouter nimmt bekannte DWD-/WMO-Vorlagen an und prüft Zeit, Station und Werte. GMA-Zustand `0` ist trocken und `2` ist nass. Quelle liefert Fahrbahnoberfläche und Luft als eigene Felder. Abruf und Aufbereitung laufen über die DWD-Punktdatenablage von WeatherRouter. | Aussage für die ausgewählte Messstelle mit Messzeit und Distanz. WSP bewertet frische Messungen separat von Modell und eigener Station. [DWD-Dateien](https://opendata.dwd.de/weather/weather_reports/road_weather_stations/) · [WR-BUFR-Decoder](https://github.com/TheDaimos/weather-router-dev/blob/81b6ae990f974c3967c3231f7d546451d2616245/custom_components/weather_router/dwd_core/road_bufr.py) |
| DWD Modell für Straßenwetter | SWSMOS stündlich, BZ2/CSV. Der DWD beschreibt bis zu 167 Stunden. `RC=1` heißt trocken, `RC=5` überfrierende Nässe, `TS` ist Fahrbahnoberflächentemperatur in °C, `TL` Lufttemperatur in °C. WeatherRouter validiert den Lauf und legt ihn im StoragePool ab. | Modelllauf und Gültigkeit an der Modellstation. WSP zeigt die Reihe getrennt von der GMA-Beobachtung. [DWD-Produktbeschreibung](https://www.dwd.de/DE/leistungen/swis_swsmos/swis_swsmos_beschreibung.pdf?__blob=publicationFile) · [DWD-Läufe](https://opendata.dwd.de/weather/local_forecasts/swsmos/) · [WR-SWSMOS-Parser](https://github.com/TheDaimos/weather-router-dev/blob/81b6ae990f974c3967c3231f7d546451d2616245/custom_components/weather_router/dwd_core/swsmos.py) |
| Niederschlag für einen Modellpunkt | MOSMIX-L als KMZ/KML. `weather.point.precipitation_1h` ist eine Stundenmenge. `weather.point.precipitation_probability` ist eine eigene Prozentreihe. | Eine berechnete Menge von 0,0 mm und eine Wahrscheinlichkeit von 4 % können gleichzeitig zutreffen. Die Stunde und der Standortbezug gehören zur Modellinformation. [DWD MOSMIX-L](https://opendata.dwd.de/weather/local_forecasts/mos/MOSMIX_L/single_stations/) |
| Radar und Radarvorhersage | DWD RV/RADVOR verwendet 5-Minuten-Schritte für bis zu zwei Stunden. WeatherRouter liest am Punkt `RV_ANALYSIS` und multipliziert mm/5 min mit 12 für mm/h. WSP verwendet mm/h und integriert die 5-Minuten-Schritte zur Menge. RADOLAN-Produkte mit 10-Minuten-Akkumulation folgen einer anderen Zeitbasis und gehen hier nicht ein. WeatherRouter puffert die Zeitreihe, WSP hält sie kurz im Kartenspeicher. | Letzte Radarbeobachtung, Vorhersagezeitpunkte, Lücken und Modellfallback sind getrennt. Das Kartenraster ist ein Visualisierungsprodukt und liefert keine zusätzliche Punktmessung. [DWD RADVOR](https://www.dwd.de/DE/leistungen/radvor/radvor_info/radvor_kurzbeschreibung_pdf.pdf?__blob=publicationFile&v=8) · [WR-Nowcast-Decoder](https://github.com/TheDaimos/weather-router-dev/blob/81b6ae990f974c3967c3231f7d546451d2616245/custom_components/weather_router/dwd_radar_nowcast.py) |
| Amtliche Warnungen | Consumer V1 `weather.warning.official` mit räumlich nachgewiesenem Treffer am HA-Standort. Mitgelieferte aktive CAP-Geometrien können auf der Karte dargestellt werden. Radar und Auswertung laufen über getrennte Quellen. | Orange Umrisse zeigen die Originalfläche der Warnungen zum Standort. Amtlicher Warntext, Quellenstatus und die eigene Glättebewertung haben eigene Anzeigen. [DWD-CAP](https://opendata.dwd.de/weather/alerts/cap/) |
| Eigene Station und AIE | Rain-Rate-Entität oder native AIE. Dort wird ein Regenfenster aus zeitgültigen Differenzen des kumulativen Zählers gebildet. Bei fehlender Rate nutzt die Fachkarte `rain5 × 12`, sofern das 5-Minuten-Fenster vorhanden ist. Das örtliche Feuchtesignal ist ein eigener Eingang. | Regenrate und Feuchtesignal bleiben getrennt sichtbar. Feuchtesignal kann bei 0,0 mm/h vorliegen. Nässe kann auch nach Niederschlagsende anhalten. [`engine.py`](../../custom_components/weather_station_premium/engine.py) · [`fachkarten.js`](../../frontend/fachkarten.js) |

## Befunde 21. und 22. Dezember

- Am 21.12. meldete der Betreiber örtlichen Nieselregen bei trocken angezeigter Wetterlage. Die Übersicht stützte das Wort „Trocken“ auf Stundenwerte des Modells. Die vorherige Summierung machte fehlende Werte zu null. V3.8.46 unterscheidet modellierte Null, Niederschlagsspuren und Datenlücke und zeigt das lokale Feuchtesignal separat. Für die damalige Abweichung fehlen zeitgleiche Punktantworten, DWD-Radarframes und der lokale Zeitverlauf.
- Am 22.12. zeigte die Straßenmessstelle trocken und eine Fahrbahntemperatur oberhalb des Gefrierpunkts. Das Straßenmodell zeigte ebenfalls trocken. Die private Entfernung, ID und genaue Zeit werden hier ausgelassen. Die Werte beziehen sich auf die Mess-/Modellstation. Lokale Feuchte oder Nieselregen lassen sich damit nicht widerlegen. Messzeit, Modelllauf und Gültigkeit werden separat angezeigt.
- WeatherRouter `deploy/dev` wurde bei `81b6ae990f974c3967c3231f7d546451d2616245` geprüft. Dieser Commit weist Version 1.0.6.9 aus. Der Endpunkt `precipitation_nowcast` existiert seit 1.0.6.2 und erfordert einen freigegebenen DWD-Radardienst sowie Punktabdeckung. Ob die damalige Installation auf VM109 den Endpunkt mit verwertbarer Gebietsevidenz beantwortete, bleibt offen. Der frühere Hinweis auf die Mindestversion allein erklärte den Ausfall nicht.
- Der WR-Decoder interpretiert eine leere WMS-FeatureCollection aktuell als Radar-Null. DWD-Originalraster und WMS-Antwort müssen für Randabdeckung, NoData und Null gemeinsam verifiziert werden. WSP kann diese Fälle bei einer vom Router bereits ausgegebenen numerischen Null nicht unterscheiden. Die Umrechnung bei expliziten RV-Werten und die bestehende AIE-/Glättelogik wurden nicht geändert.

## Regressionsfälle

| Fall | Sollbeobachtung |
|---|---|
| Explizite Null | Null-Reihe erscheint als Linie. Wetterwort nur bei ausreichenden Zeitpunkten. |
| Positive Spur unter 0,1 | Hinweis auf Niederschlagsspuren, vorhandene fachliche Regenschwelle bleibt wirksam. |
| Örtlicher Nieselregen, Radar ohne Echo | Lokaler Messwert oder Feuchtesignal sichtbar. Radarquelle als solche beschriftet. |
| Regen vorbei, Straße nass | Zeit und Quellenbezug für fortbestehende Nässe. |
| GMA trocken, Modell Glätte | Messung und Prognose in verschiedenen Feldern, vorhandene Einstufungsregeln. |
| GMA nass bei Frost | Geeignete lokale Interpretation, getrennt von amtlicher Warnung. |
| GMA Eis, Schnee oder Reif | Beobachtungstyp und Codezuordnung aus BUFR. |
| SWSMOS RC 5/6 | Gefrierende Nässe bzw. Glatteis als Modellwert. |
| Leere oder lückenhafte Serie | Keine Trocken-Aussage aus fehlenden Werten. Kein Linienzug durch Lücken. |
| Veraltete Messung | Alter berücksichtigen, Modell und lokale Daten getrennt behandeln. |
| Warnstatus unbekannt oder Teilantwort | Warnstatus und vorhandene gültige Meldungen getrennt; belegte Entwarnung als eigener Zustand. |
| WeatherRouter fehlt oder meldet Einzelproduktfehler | Lokale Station bleibt bedienbar. PRO folgt dem vorhandenen Router-Verfügbarkeits- und Auswahlvertrag. |
| HA-Sensorparität | Bestehende Python-Werte, Zeitstempel und Einheiten separat von den visuellen Fachkartenansichten prüfen. Zeitgleiche Geräteprotokolle stehen aus. |

## Grafikauflösung

Die nutzbare Motivbox ergibt sich aus Alpha ≥ 16 von 255. Der Faktor ist der kleinere der Breiten- und Höhenfaktoren. CSS-Werte bezeichnen das größte vorgesehene Darstellungsmaß des jeweils geprüften Einsatzes.

| Nutzung | Qualitätsstufe | Datei und native Größe | Nutzbares Motiv | Max. CSS | Min. Faktor |
|---|---|---|---|---|---:|
| Goldauge offen | Alle | `sensor-eye-open.png`, 512 × 512 | 457 × 450 | 28 × 28 | 16,07 |
| Goldauge geschlossen | Alle | `sensor-eye-closed.png`, 512 × 512 | 452 × 447 | 28 × 28 | 15,96 |
| PRO-Stempel | Alle | `wsp-pro-stamp.webp`, 330 × 233 | 326 × 230 | 74 × 52,25 | 4,40 |
| Logo | Normal und High | `quality/high/wsp-brand-lockup.webp`, 1280 × 442 | 1242 × 415 | 214 × 74 | 5,60 |
| Logo | Extra High | `wsp-brand-lockup.png`, 2134 × 737 | 2071 × 692 | 214 × 74 | 9,35 |

Augen, Logo und PRO-Stempel stammen aus dem überprüften Git-Ausgangsstand. In Normal wird für das Logo das vorhandene High-Motiv verwendet. Der neue Fachkartenkopf benutzt bereits vorhandene vollständig skalierbare Vektoren. Die 4×-Prüfung für die gesamte Bestandsbibliothek erfordert noch die größten CSS-Einsätze je Motiv und bestätigte Originalmaster für die zu kleinen Assets. Der DEV-Stand enthält keine hochgerechneten Ersatzoriginale. Eine vollständige Konformität der Altbestände ist offen.
