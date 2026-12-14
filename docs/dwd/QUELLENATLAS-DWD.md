# DWD-Quellenatlas – Deutschland, Länder, Regionen und Messstellen

Stand: 14.12.2026. Dokumentationsstand; keine Produktfreigabe. Ergänzt das [Konzept](KONZEPT-V3.8.md), die [Entscheidungen](ENTSCHEIDUNGEN-V3.8.md) und den [projektübergreifenden Master](MASTER-HANDOFF-DWD.md).

## 1. Geografische Abdeckung und amtliche Schlüssel

Alle 16 Bundesländer sind als Zielgebiete vorgesehen, nicht als Garantie für Messstellenabdeckung. AGS-Länderschlüssel sind zweistellige Strings (Amtlicher Gemeindeschlüssel); WarnCellID, ISO-Länderkürzel, BUFR-Kennung und CDC-/MOSMIX-/SWSMOS-IDs sind getrennte Namensräume. Für alle Länder gelten dieselben bundesweiten DWD-Quellen (Abschnitt 2), jeweils mit lokalem Filter. Die letzte Spalte enthält nur anhand der Dateinamen ermittelte SWIS-BUFR-Feed-Kandidaten, keine nachgewiesene Stationsabdeckung.

| AGS-Land | ISO 3166-2 | Bundesland | SWIS-Kandidaten |
|---|---|---|---|
| 01 | DE-SH | Schleswig-Holstein | KK, SH |
| 02 | DE-HH | Hamburg | HJ |
| 03 | DE-NI | Niedersachsen | HV, NI |
| 04 | DE-HB | Bremen | kein eindeutig identifizierter eigener Feed |
| 05 | DE-NW | Nordrhein-Westfalen | KA, KM, LV |
| 06 | DE-HE | Hessen | RH |
| 07 | DE-RP | Rheinland-Pfalz | KO, RP |
| 08 | DE-BW | Baden-Württemberg | SD |
| 09 | DE-BY | Bayern | FN (BY; NB als zusätzlicher Kandidat) |
| 10 | DE-SL | Saarland | RB |
| 11 | DE-BE | Berlin | kein eindeutig identifizierter eigener Feed |
| 12 | DE-BB | Brandenburg | SP |
| 13 | DE-MV | Mecklenburg-Vorpommern | MC, MK |
| 14 | DE-SN | Sachsen | DD als regionaler Kandidat |
| 15 | DE-ST | Sachsen-Anhalt | HL |
| 16 | DE-TH | Thüringen | ER |

**Bremen, Berlin:** kein eindeutiger eigener regionaler BUFR-Dateiname im geprüften Verzeichnis; nicht als datenlos oder durch ein Nachbarland abgedeckt behaupten. Landeszuordnung anhand dekodierter Metadaten/Koordinaten nachweisen. DD, NB, SO, LH sind regionale Dateisuffixe, keine belastbare amtliche Länderzuordnung. Historische Verzeichnisbezeichnungen können weiterbestehen.

### Region, Landkreis, Gemeinde, Warngebiet, Freifläche
- Warnungen: [DWD WarnCellID-Katalog](https://www.dwd.de/DE/leistungen/opendata/help/warnungen/cap_warncellids_csv.csv?__blob=publicationFile), [CAP-Profil](https://www.dwd.de/DE/leistungen/opendata/help/warnungen/cap_dwd_profile_de_pdf_2_1_14.pdf?__blob=publicationFile&v=3), aktuelle CAP-Geometrien einschließlich EXCLUDE_POLYGON und Höhenbegrenzungen. Katalogalter prüfen; kein vollständiger aktueller Gebietsnachweis allein aus Zellliste. Warngebiete sind nicht zwingend Verwaltungsgebiete.
- Stations-/Straßenpunktfilter: [BKG VG250 Stand 31.12.](https://gdz.bkg.bund.de/index.php/default/open-data/verwaltungsgebiete-1-250-000-stand-31-12-vg250-31-12.html), [Stand 01.01.](https://gdz.bkg.bund.de/index.php/default/open-data/verwaltungsgebiete-1-250-000-stand-01-01-vg250-01-01.html), [WFS](https://gdz.bkg.bund.de/index.php/default/open-data/wfs-verwaltungsgebiete-1-250-000-stand-01-01-wfs-vg250.html), [Lizenz dl-de/by-2-0](https://www.govdata.de/dl-de/by-2-0). Geopackage/Shapefile; Staat, Land, Regierungsbezirk, Kreis, Verwaltungsgemeinschaft, Gemeinde. BKG, Bezugsstand und Lizenz sichtbar angeben; keine Behauptung einer exakten Straßen-/Parzellengrenze. Lizenz/Geometrie vor Produktfreigabe prüfen.
- Verwaltungsregionen dynamisch nach amtlichem Schlüssel und Datenstand auflösen; niemals alle Landkreise als statische handgepflegte Liste oder nach Namen/BBox vortäuschen. Verwaltungsreformen und Mehrfachgeometrien beachten. Punkt mit Radius, bbox, polygon, administrative_area, country und global als Kernentwurf; neue öffentliche WR-Kontexte nur nach eigenem Vertragsgate. WSP ausschließlich HA-Standort. Global ist nicht synonym Deutschland.
- CAP: tatsächliche Warnzellen/Geometrie; Stationsprodukte: tatsächliche Stations-/Prognosepunktkoordinaten, Grenzübertritt im Suchradius möglich und transparent. Keine Standortwarnung allein aufgrund einer benachbarten Gemeinde. Keine private Position in öffentliche Logs. Abdeckung und leere Trefferliste getrennt.

## 2. Bundesweite Produktquellen (für jedes Land/jede Region)

| Produkt | Datenart | Kanonischer Einstieg |
|---|---|---|
| CAP | warning | [Statusfeed DE](https://opendata.dwd.de/weather/alerts/cap/COMMUNEUNION_CELLS_STAT/Z_CAP_C_EDZW_LATEST_PVW_STATUS_PREMIUMCELLS_COMMUNEUNION_DE.zip) |
| CDC 10 min Luft 2m/5cm, Feuchte/Taupunkt | observation | [Dateien](https://opendata.dwd.de/climate_environment/CDC/observations_germany/climate/10_minutes/air_temperature/now/) · [Stationsliste](https://opendata.dwd.de/climate_environment/CDC/observations_germany/climate/10_minutes/air_temperature/now/zehn_now_tu_Beschreibung_Stationen.txt) |
| CDC 10 min Niederschlag | observation | [Dateien und Stationsliste](https://opendata.dwd.de/climate_environment/CDC/observations_germany/climate/10_minutes/precipitation/now/) |
| CDC Erdboden | observation, Vortag | [Dateien](https://opendata.dwd.de/climate_environment/CDC/observations_germany/climate/hourly/soil_temperature/recent/) · [Stationsliste](https://opendata.dwd.de/climate_environment/CDC/observations_germany/climate/hourly/soil_temperature/recent/EB_Stundenwerte_Beschreibung_Stationen.txt) |
| CDC Tageswerte/Schneehöhe | observation, Vortag | [Dateien](https://opendata.dwd.de/climate_environment/CDC/observations_germany/climate/daily/kl/recent/) · [Stationsliste](https://opendata.dwd.de/climate_environment/CDC/observations_germany/climate/daily/kl/recent/KL_Tageswerte_Beschreibung_Stationen.txt) |
| MOSMIX_L Einzelpunkte | model | [Verzeichnis](https://opendata.dwd.de/weather/local_forecasts/mos/MOSMIX_L/single_stations/) · [Stationskatalog](https://opendata.dwd.de/weather/local_forecasts/mos/MOSMIX_L/mosmix_stationskatalog.cfg) · [Elementdefinitionen](https://opendata.dwd.de/weather/lib/MetElementDefinition.xml) |
| MOSMIX Sammelprodukte | model | [MOSMIX-Verzeichnis](https://opendata.dwd.de/weather/local_forecasts/mos/) · [MOSMIX_S Sammelprodukt](https://opendata.dwd.de/weather/local_forecasts/mos/MOSMIX_S/all_stations/kml/) – Laufzeit-/Speichervergleich in Phase 2a.3, kein automatischer Fallback |
| SWSMOS | model | [Prognosedaten](https://opendata.dwd.de/weather/local_forecasts/swsmos/swsmos_LATEST_opendata.csv.bz2) · [Straßenstationskatalog](https://opendata.dwd.de/weather/local_forecasts/swsmos/swsKatalog.csv.bz2) |
| SWIS/GMA | observation, späteres Gate | [Regionalverzeichnis](https://opendata.dwd.de/weather/weather_reports/road_weather_stations/) · [BUFR-Tabellen](https://opendata.dwd.de/weather/lib/bufr/) · [qualitätsgesicherter Bereich](https://opendata.dwd.de/weather/weather_reports/road_weather_stations/quality-assured/) – Format/Verfügbarkeit separat prüfen |

Alle tatsächlichen Abrufzeiten, Beispielbytes, Hashes, Fehler und Produktbeschreibungen vom 12.12.2026 stehen im [Live-Beleg](LIVE-CHECK-2026-12-12.json); aktuelle Kataloge sind nicht dauerhaft statisch. Produkte und Stationen jeweils einzeln nach Eignung und Aktualität auswählen. 50 km Suchradius und max. drei Kandidaten sind akzeptierte Startparameter, keine Garantie lokaler Repräsentativität. Daten je Produkt einmal laden, nicht pro Nutzer/Region; Einzelpunkt-MOSMIX und Sammelprodukt bewusst getrennt benchmarken.

## 3. Vollständiger regionaler SWIS-Verzeichnis-Snapshot

Webprüfung am 14.12.2026: 30 regionale Unterverzeichnisse und quality-assured im offiziellen [DWD-Hauptindex](https://opendata.dwd.de/weather/weather_reports/road_weather_stations/) gesehen. 24 regionale Verzeichnisse mit insgesamt 25 gefundenen LATEST-Dateinamen; sechs ohne LATEST-Treffer. Index-/Dateinamenprüfung ist **kein binärer Download, keine Stationsdekodierung und kein Aktualitätsnachweis für alle Feeds**. Suchindex-Stände können unterschiedlich alt sein. Bei Laufzeit immer tatsächliche Verzeichnisliste, Datei- und Messzeit prüfen; keine feste Zuordnung aus Verzeichnisname allein.

| Ordner | LATEST-Datei im Index | Länder-/Regionskandidat |
|---|---|---|
| [DD](https://opendata.dwd.de/weather/weather_reports/road_weather_stations/DD/) | [DWDD_LATEST-DD](https://opendata.dwd.de/weather/weather_reports/road_weather_stations/DD/swis2-ISXD70_DWDD_LATEST-DD---bin) | SN (regional, nur Kandidat) |
| [ER](https://opendata.dwd.de/weather/weather_reports/road_weather_stations/ER/) | [DWER_LATEST-TH](https://opendata.dwd.de/weather/weather_reports/road_weather_stations/ER/swis2-ISXD70_DWER_LATEST-TH---bin) | TH |
| [FN](https://opendata.dwd.de/weather/weather_reports/road_weather_stations/FN/) | [DWFN_LATEST-BY](https://opendata.dwd.de/weather/weather_reports/road_weather_stations/FN/swis2-ISXD70_DWFN_LATEST-BY---bin) | BY |
| [FN](https://opendata.dwd.de/weather/weather_reports/road_weather_stations/FN/) | [DWNB_LATEST-NB](https://opendata.dwd.de/weather/weather_reports/road_weather_stations/FN/swis2-ISXD70_DWNB_LATEST-NB---bin) | BY (regional, nur Kandidat) |
| [HJ](https://opendata.dwd.de/weather/weather_reports/road_weather_stations/HJ/) | [DWKK_LATEST-HH](https://opendata.dwd.de/weather/weather_reports/road_weather_stations/HJ/swis2-ISXD70_DWKK_LATEST-HH---bin) | HH |
| [HL](https://opendata.dwd.de/weather/weather_reports/road_weather_stations/HL/) | [DWHL_LATEST-ST](https://opendata.dwd.de/weather/weather_reports/road_weather_stations/HL/swis2-ISXD70_DWHL_LATEST-ST---bin) | ST |
| [HS](https://opendata.dwd.de/weather/weather_reports/road_weather_stations/HS/) | kein LATEST gefunden | offen |
| [HV](https://opendata.dwd.de/weather/weather_reports/road_weather_stations/HV/) | [DWHV_LATEST-NI](https://opendata.dwd.de/weather/weather_reports/road_weather_stations/HV/swis2-ISXD70_DWHV_LATEST-NI---bin) | NI |
| [JA](https://opendata.dwd.de/weather/weather_reports/road_weather_stations/JA/) | [DWJA_LATEST-SO](https://opendata.dwd.de/weather/weather_reports/road_weather_stations/JA/swis2-ISXD70_DWJA_LATEST-SO---bin) | offen (SO ist keine amtliche Länder-ID) |
| [JH](https://opendata.dwd.de/weather/weather_reports/road_weather_stations/JH/) | kein LATEST gefunden | offen |
| [JO](https://opendata.dwd.de/weather/weather_reports/road_weather_stations/JO/) | [DWJO_LATEST-SO](https://opendata.dwd.de/weather/weather_reports/road_weather_stations/JO/swis2-ISXD70_DWJO_LATEST-SO---bin) | offen |
| [JS](https://opendata.dwd.de/weather/weather_reports/road_weather_stations/JS/) | kein LATEST gefunden | offen |
| [KA](https://opendata.dwd.de/weather/weather_reports/road_weather_stations/KA/) | [DWKA_LATEST-NW](https://opendata.dwd.de/weather/weather_reports/road_weather_stations/KA/swis2-ISXD70_DWKA_LATEST-NW---bin) | NW |
| [KK](https://opendata.dwd.de/weather/weather_reports/road_weather_stations/KK/) | [DWKK_LATEST-SH](https://opendata.dwd.de/weather/weather_reports/road_weather_stations/KK/swis2-ISXD70_DWKK_LATEST-SH---bin) | SH |
| [KM](https://opendata.dwd.de/weather/weather_reports/road_weather_stations/KM/) | [DWKM_LATEST-NW](https://opendata.dwd.de/weather/weather_reports/road_weather_stations/KM/swis2-ISXD70_DWKM_LATEST-NW---bin) | NW |
| [KO](https://opendata.dwd.de/weather/weather_reports/road_weather_stations/KO/) | [DWKO_LATEST-RP](https://opendata.dwd.de/weather/weather_reports/road_weather_stations/KO/swis2-ISXD70_DWKO_LATEST-RP---bin) | RP |
| [LH](https://opendata.dwd.de/weather/weather_reports/road_weather_stations/LH/) | [DWLH_LATEST-LH](https://opendata.dwd.de/weather/weather_reports/road_weather_stations/LH/swis2-ISXD70_DWLH_LATEST-LH---bin) | offen (LH ist keine amtliche Länder-ID) |
| [LV](https://opendata.dwd.de/weather/weather_reports/road_weather_stations/LV/) | [DWLV_LATEST-NW](https://opendata.dwd.de/weather/weather_reports/road_weather_stations/LV/swis2-ISXD70_DWLV_LATEST-NW---bin) | NW |
| [LW](https://opendata.dwd.de/weather/weather_reports/road_weather_stations/LW/) | kein LATEST gefunden | offen |
| [MC](https://opendata.dwd.de/weather/weather_reports/road_weather_stations/MC/) | [DWMC_LATEST-MV](https://opendata.dwd.de/weather/weather_reports/road_weather_stations/MC/swis2-ISXD70_DWMC_LATEST-MV---bin) | MV |
| [MK](https://opendata.dwd.de/weather/weather_reports/road_weather_stations/MK/) | [DWMK_LATEST-MV](https://opendata.dwd.de/weather/weather_reports/road_weather_stations/MK/swis2-ISXD70_DWMK_LATEST-MV---bin) | MV |
| [NC](https://opendata.dwd.de/weather/weather_reports/road_weather_stations/NC/) | kein LATEST gefunden | offen |
| [ND](https://opendata.dwd.de/weather/weather_reports/road_weather_stations/ND/) | kein LATEST gefunden | offen |
| [NI](https://opendata.dwd.de/weather/weather_reports/road_weather_stations/NI/) | [DWNI_LATEST-NI](https://opendata.dwd.de/weather/weather_reports/road_weather_stations/NI/swis2-ISXD70_DWNI_LATEST-NI---bin) | NI |
| [RB](https://opendata.dwd.de/weather/weather_reports/road_weather_stations/RB/) | [DWRB_LATEST-SL](https://opendata.dwd.de/weather/weather_reports/road_weather_stations/RB/swis2-ISXD70_DWRB_LATEST-SL---bin) | SL |
| [RH](https://opendata.dwd.de/weather/weather_reports/road_weather_stations/RH/) | [DWRH_LATEST-HE](https://opendata.dwd.de/weather/weather_reports/road_weather_stations/RH/swis2-ISXD70_DWRH_LATEST-HE---bin) | HE |
| [RP](https://opendata.dwd.de/weather/weather_reports/road_weather_stations/RP/) | [DWRP_LATEST-RP](https://opendata.dwd.de/weather/weather_reports/road_weather_stations/RP/swis2-ISXD70_DWRP_LATEST-RP---bin) | RP |
| [SD](https://opendata.dwd.de/weather/weather_reports/road_weather_stations/SD/) | [DWSD_LATEST-BW](https://opendata.dwd.de/weather/weather_reports/road_weather_stations/SD/swis2-ISXD70_DWSD_LATEST-BW---bin) | BW |
| [SH](https://opendata.dwd.de/weather/weather_reports/road_weather_stations/SH/) | [DWSH_LATEST-SH](https://opendata.dwd.de/weather/weather_reports/road_weather_stations/SH/swis2-ISXD70_DWSH_LATEST-SH---bin) | SH |
| [SP](https://opendata.dwd.de/weather/weather_reports/road_weather_stations/SP/) | [DWSP_LATEST-BB](https://opendata.dwd.de/weather/weather_reports/road_weather_stations/SP/swis2-ISXD70_DWSP_LATEST-BB---bin) | BB |
| [WW](https://opendata.dwd.de/weather/weather_reports/road_weather_stations/WW/) | [DWWW_LATEST-SO](https://opendata.dwd.de/weather/weather_reports/road_weather_stations/WW/swis2-ISXD70_DWWW_LATEST-SO---bin) | offen |

Alle 30 Verzeichnisse sind in der maschinenlesbaren [REGIONALQUELLEN.json](REGIONALQUELLEN.json) enthalten. Kein Feed wird allein wegen fehlendem LATEST dauerhaft deaktiviert. Dynamische Discovery, Dateimuster mit Zeitstempel, explizite verifizierte Pfade, Freshness, Deduplikation über Stations-ID/Beobachtungszeit und kein stiller Ersatz einer Messung durch ein Modell. Der Bereich quality-assured ist gelistet, aber fachlich/zeitlich noch nicht qualifiziert.
- [Nationales BUFR-Template](https://www.dwd.de/DE/leistungen/opendata/help/schluessel_datenformate/bufr/bufr_templates_sws_national_pdf.pdf?__blob=publicationFile&v=3), [internationales Template](https://www.dwd.de/DE/leistungen/opendata/help/schluessel_datenformate/bufr/bufr_templates_sws_international_pdf.pdf?__blob=publicationFile&v=5), [SH10/GMA](https://www.dwd.de/DE/leistungen/opendata/help/schluessel_datenformate/bufr/sws_sh10_code_pdf.pdf?__blob=publicationFile&v=4). Erst nach Decoder-/Qualitäts-/Lizenzgate: tatsächliche Oberflächentemperatur, Nässe, Eis-/Schneezustand, Salz-/Gefrierpunktfelder soweit vorhanden und definiert; keine Werte aus fehlenden Feldern ableiten. Nationaler Deskriptor 0 01 241 für Länderidentifikation als Prüfhinweis, keine selbst erfundene Codetabelle.
- Quellenvermerk der GMA: „BMVBS und Straßenbauverwaltungen der Länder.“ Zusätzlich DWD als Bereitsteller; Rechtevermerk vor Freigabe erneut prüfen. Ungeprüfte Einzelmessungen und fehlende Liefergarantie sichtbar kennzeichnen.

## 4. Vollständiges URL-Inventar der Phase-1-Abrufe

Originale 60 Versuche, einschließlich negativer Befunde; siehe JSON für exakte Zeit/Hash/Weiterleitung. Keine 404-URL als Produktiv-Endpunkt verwenden.

| Abrufkennung | URL | HTTP/Fehler | Bytes |
|---|---|---|---:|
| copyright.html | [Quelle](https://www.dwd.de/DE/service/copyright/copyright_node.html) | HTTP Error 404: Not Found | – |
| copyright-short.html | [Quelle](https://www.dwd.de/copyright) | 200 | 51805 |
| opendata-readme.txt | [Quelle](https://opendata.dwd.de/README.txt) | 200 | 1280 |
| cdc-terms.txt | [Quelle](https://opendata.dwd.de/climate_environment/CDC/Nutzungsbedingungen_German.txt) | 200 | 149 |
| cap-index.html | [Quelle](https://opendata.dwd.de/weather/alerts/cap/COMMUNEUNION_DWD_STAT/) | 200 | 347963 |
| alerts-root.html | [Quelle](https://opendata.dwd.de/weather/alerts/) | 200 | 512 |
| air-index.html | [Quelle](https://opendata.dwd.de/climate_environment/CDC/observations_germany/climate/hourly/air_temperature/now/) | HTTP Error 404: Not Found | – |
| soil-index.html | [Quelle](https://opendata.dwd.de/climate_environment/CDC/observations_germany/climate/hourly/soil_temperature/recent/) | 200 | 44430 |
| daily-index.html | [Quelle](https://opendata.dwd.de/climate_environment/CDC/observations_germany/climate/daily/kl/recent/) | 200 | 77911 |
| precip-index.html | [Quelle](https://opendata.dwd.de/climate_environment/CDC/observations_germany/climate/10_minutes/precipitation/now/) | 200 | 196355 |
| mosmix-index.html | [Quelle](https://opendata.dwd.de/weather/local_forecasts/mos/MOSMIX_L/single_stations/10381/kml/) | 200 | 1490 |
| road-root.html | [Quelle](https://opendata.dwd.de/weather/weather_reports/road_weather_stations/) | 200 | 3681 |
| road-index.html | [Quelle](https://opendata.dwd.de/weather/weather_reports/road_weather_stations/SD/) | 200 | 29558 |
| swsmos-index.html | [Quelle](https://opendata.dwd.de/weather/local_forecasts/swsmos/) | 200 | 7469 |
| license-templates.html | [Quelle](https://www.dwd.de/DE/service/rechtliche_hinweise/vorlagen_quellenangabe.html) | 200 | 50410 |
| air-recent-index.html | [Quelle](https://opendata.dwd.de/climate_environment/CDC/observations_germany/climate/hourly/air_temperature/recent/) | 200 | 69499 |
| temp10-index.html | [Quelle](https://opendata.dwd.de/climate_environment/CDC/observations_germany/climate/10_minutes/air_temperature/now/) | 200 | 65084 |
| air-desc.html | [Quelle](https://opendata.dwd.de/climate_environment/CDC/observations_germany/climate/hourly/air_temperature/) | 200 | 992 |
| soil-desc.html | [Quelle](https://opendata.dwd.de/climate_environment/CDC/observations_germany/climate/hourly/soil_temperature/) | 200 | 996 |
| kl-desc.html | [Quelle](https://opendata.dwd.de/climate_environment/CDC/observations_germany/climate/daily/kl/) | 200 | 930 |
| cap-root.html | [Quelle](https://opendata.dwd.de/weather/alerts/cap/) | 200 | 1725 |
| cap-notes.pdf | [Quelle](https://www.dwd.de/DE/leistungen/opendata/help/warnungen/cap_dwd_implementation_notes_de_pdf.pdf?__blob=publicationFile) | 200 | 733257 |
| mosmix-lib.xml | [Quelle](https://opendata.dwd.de/weather/lib/MetElementDefinition.xml) | 200 | 26484 |
| mosmix-stations.txt | [Quelle](https://opendata.dwd.de/weather/local_forecasts/mos/MOSMIX_L/single_stations/mosmix_stationskatalog.cfg) | HTTP Error 404: Not Found | – |
| mosmix-s-index.html | [Quelle](https://opendata.dwd.de/weather/local_forecasts/mos/MOSMIX_S/all_stations/kml/) | 200 | 6854 |
| road-report-latest.bin | [Quelle](https://opendata.dwd.de/weather/weather_reports/road_weather_stations/SD/swis2-ISXD70_DWSD_LATEST-BW---bin) | 200 | 5530 |
| swsmos-catalog.bz2 | [Quelle](https://opendata.dwd.de/weather/local_forecasts/swsmos/swsKatalog.csv.bz2) | 200 | 31975 |
| swsmos-latest.bz2 | [Quelle](https://opendata.dwd.de/weather/local_forecasts/swsmos/swsmos_LATEST_opendata.csv.bz2) | 200 | 2312698 |
| swsmos-description.pdf | [Quelle](https://www.dwd.de/DE/leistungen/swis_swsmos/swis_swsmos_beschreibung.pdf?__blob=publicationFile) | 200 | 62319 |
| mosmix-latest.kmz | [Quelle](https://opendata.dwd.de/weather/local_forecasts/mos/MOSMIX_L/single_stations/10381/kml/MOSMIX_L_LATEST_10381.kmz) | 200 | 19257 |
| road-service.html | [Quelle](https://www.dwd.de/DE/leistungen/swis/swis.html) | HTTP Error 404: Not Found | – |
| cap-latest.zip | [Quelle](https://opendata.dwd.de/weather/alerts/cap/COMMUNEUNION_DWD_STAT/Z_CAP_C_EDZW_LATEST_PVW_STATUS_PREMIUMDWD_COMMUNEUNION_DE.zip) | 200 | 636405 |
| temp10-now.zip | [Quelle](https://opendata.dwd.de/climate_environment/CDC/observations_germany/climate/10_minutes/air_temperature/now/10minutenwerte_TU_00433_now.zip) | 200 | 1485 |
| precip10-now.zip | [Quelle](https://opendata.dwd.de/climate_environment/CDC/observations_germany/climate/10_minutes/precipitation/now/10minutenwerte_nieder_00433_now.zip) | 200 | 702 |
| soil-recent.zip | [Quelle](https://opendata.dwd.de/climate_environment/CDC/observations_germany/climate/hourly/soil_temperature/recent/stundenwerte_EB_00433_akt.zip) | 200 | 116214 |
| daily-recent.zip | [Quelle](https://opendata.dwd.de/climate_environment/CDC/observations_germany/climate/daily/kl/recent/tageswerte_KL_00433_akt.zip) | 200 | 41783 |
| temp10-stations.txt | [Quelle](https://opendata.dwd.de/climate_environment/CDC/observations_germany/climate/10_minutes/air_temperature/now/zehn_now_tu_Beschreibung_Stationen.txt) | 200 | 467157 |
| soil-stations.txt | [Quelle](https://opendata.dwd.de/climate_environment/CDC/observations_germany/climate/hourly/soil_temperature/recent/EB_Stundenwerte_Beschreibung_Stationen.txt) | 200 | 498219 |
| daily-stations.txt | [Quelle](https://opendata.dwd.de/climate_environment/CDC/observations_germany/climate/daily/kl/recent/KL_Tageswerte_Beschreibung_Stationen.txt) | 200 | 1388997 |
| temp10-description.pdf | [Quelle](https://opendata.dwd.de/climate_environment/CDC/observations_germany/climate/10_minutes/air_temperature/BESCHREIBUNG_obsgermany_climate_10min_air_temperature_de.pdf) | 200 | 32719 |
| soil-description.pdf | [Quelle](https://opendata.dwd.de/climate_environment/CDC/observations_germany/climate/hourly/soil_temperature/BESCHREIBUNG_obsgermany_climate_hourly_soil_temperature_de.pdf) | 200 | 34083 |
| daily-description.pdf | [Quelle](https://opendata.dwd.de/climate_environment/CDC/observations_germany/climate/daily/kl/BESCHREIBUNG_obsgermany-climate-daily-kl_de.pdf) | 200 | 34789 |
| mosmix-description.pdf | [Quelle](https://www.dwd.de/DE/leistungen/met_verfahren_mosmix/mosmix_verfahrenbeschreibung_gesamt.pdf?__blob=publicationFile&v=6) | 200 | 2108107 |
| weather-lib-index.html | [Quelle](https://opendata.dwd.de/weather/lib/) | 200 | 1034 |
| mosmix-root.html | [Quelle](https://opendata.dwd.de/weather/local_forecasts/mos/) | 200 | 547 |
| warn-json.js | [Quelle](https://www.dwd.de/DWD/warnungen/warnapp/json/warnings.json) | 200 | 539599 |
| warnings-dwd-license.html | [Quelle](https://www.dwd.de/DE/leistungen/opendata/opendata.html) | 200 | 59064 |
| sws-product.html | [Quelle](https://www.dwd.de/DE/leistungen/swis_swsmos/swis_swsmos.html) | 200 | 53416 |
| warn-cells.csv | [Quelle](https://www.dwd.de/DE/leistungen/opendata/help/warnungen/cap_warncellids_csv.csv?__blob=publicationFile) | 200 | 581608 |
| cap-profile.pdf | [Quelle](https://www.dwd.de/DE/leistungen/opendata/help/warnungen/cap_dwd_profile_de_pdf.pdf?__blob=publicationFile) | HTTP Error 404: Not Found | – |
| opendata-help.html | [Quelle](https://www.dwd.de/DE/leistungen/opendata/hilfe.html) | 200 | 106354 |
| mosmix-catalog.txt | [Quelle](https://opendata.dwd.de/weather/local_forecasts/mos/MOSMIX_L/mosmix_stationskatalog.cfg) | HTTP Error 404: Not Found | – |
| road-bufr-index.html | [Quelle](https://opendata.dwd.de/weather/lib/bufr/) | 200 | 2706 |
| mosmix-s-now.kmz | [Quelle](https://opendata.dwd.de/weather/local_forecasts/mos/MOSMIX_S/all_stations/kml/MOSMIX_S_LATEST_240.kmz) | 30 MB research download limit exceeded | – |
| road-specific-index.html | [Quelle](https://opendata.dwd.de/weather/weather_reports/road_weather_stations/SH/) | 200 | 29558 |
| cap-profile-current.pdf | [Quelle](https://www.dwd.de/DE/leistungen/opendata/help/warnungen/cap_dwd_profile_de_pdf_2_1_14.pdf?__blob=publicationFile&v=3) | 200 | 1112794 |
| mosmix-catalog-live.txt | [Quelle](https://www.dwd.de/DE/leistungen/met_verfahren_mosmix/mosmix_stationskatalog.cfg?view=nasPublication) | 200 | 299502 |
| road-bufr-template.pdf | [Quelle](https://www.dwd.de/DE/leistungen/opendata/help/schluessel_datenformate/bufr/bufr_templates_sws_national_pdf.pdf?__blob=publicationFile&v=3) | 200 | 366695 |
| road-sh10.pdf | [Quelle](https://www.dwd.de/DE/leistungen/opendata/help/schluessel_datenformate/bufr/sws_sh10_code_pdf.pdf?__blob=publicationFile&v=4) | 200 | 132374 |
| cap-cells-latest.zip | [Quelle](https://opendata.dwd.de/weather/alerts/cap/COMMUNEUNION_CELLS_STAT/Z_CAP_C_EDZW_LATEST_PVW_STATUS_PREMIUMCELLS_COMMUNEUNION_DE.zip) | 200 | 636424 |

## 5. Freigabegrenzen und nächste Quellenarbeit

Vollständiger Codekatalog der amtlichen Winterwarnarten und WarnCellID-/Gebietsnachweis erforderlich. Alle Länder sowie Inseln, Exklaven, Ländergrenzen, Kreise, Gemeinden, Löcher und fehlende Abdeckung mit synthetischen/öffentlichen Fixtures prüfen. Aktuelle Stationslisten je Parameter, SWSMOS-Punktliste, dekodierte BUFR-Messstellen pro Land und tatsächliche Lieferlatenz erst in den freigegebenen Phasen inventarisieren. Keine landesweite Vollabdeckung aus einem Feed behaupten. Quellenatlas ist keine Liste sämtlicher Einzelstationen; diese werden reproduzierbar aus amtlichen Katalogen gewonnen.
