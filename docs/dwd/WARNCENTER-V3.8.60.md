# Weather Station Premium 3.8.60 DEV · Warnungscenter

Christian Köhler, ursprünglicher Schöpfer und Projektgründer. Umsetzung auf Claudes V3.8.59-Grundlage; 24.12.2026. **Nur DEV, STOPP zur gemeinsamen manuellen Abnahme auf VM109. Keine Installation, Konfigurationsänderung, Neustarts oder FINAL-Freigabe ausgeführt.**

## Ausgang und Reparatur

WSP: `develop/v3.8`, V3.8.59, `361601b1239563493ca0a30f904ee91d0bd4f90f`. WeatherRouter: `deploy/dev`, 1.0.7.2 / Loader 359, `c421d7c58992aef72fa3c07f351f93c8a1292f5d`. Neue freie DEV-Versionen nach Remote-Prüfung: WSP **3.8.60**, WR **1.0.7.3 / Loader 360 / Python-Bridge 7**. Bestehende Entity-IDs, PKG/AIE 2.4.0, Konfiguration und persönliche Pakete bleiben bestehen.

Die Einschränkung wurde nicht durch schönere Texte behoben. Der tatsächlich verwendete CAP-Feed enthält neben Gemeinden auch Stadtteile, Küsten- und Seenkennungen. Fünf aktuelle Meldungen für Küstenabschnitte und Bodensee besaßen kein eigenes CAP-Polygon; die bisherige WR-Auflösung kannte nur Gemeinden und belastete deshalb pauschal den örtlichen DWD-Status.

Live-Nachweis mit öffentlichen DWD-Originalen und dem tatsächlichen Router-Selektor an einem ausdrücklich öffentlichen Beispielpunkt: 45 aktuelle Meldungen; vorher **5 ungeklärt**, nach Auflösung durch amtliche WFS-Polygone **0 ungeklärt, 45 nachweislich außerhalb, 5 über WARNCELLID aufgelöst**. Im Probeaufbau wurde keine Standortabdeckung erfunden: Sie blieb `unknown`, folglich trotz null Treffern keine Entwarnung. [Maschinenlesbarer Primärnachweis im WR-Repo](https://github.com/TheDaimos/weather-router-dev/blob/deploy/dev/docs/WARNING_AREA_LIVE_2026-12-24.json).

WFS 1.0-Einzelabfragen lieferten zunächst 502/Timeout. Verifiziert und eingesetzt wurde WFS 2.0 mit explizitem EPSG:4326: Küste drei Features / 16431 Bytes, Binnenseen zwei Features / 2541 Bytes. Die öffentliche 0,1°-Standortzelle lieferte acht echte Gemeinde-/Stadtteilfeatures einschließlich Frankfurt-Nord/-Süd; Koordinatenreihenfolge und Typ 7 wurden damit zusätzlich geprüft. Kein Ortsnamenraten, kein künstliches Polygon.

Zusätzlich nachgewiesen: Der bisherige NINA/LHP-Hochwasserkanal verwarf Punktkoordinaten und konnte damit nationale Meldungen als örtliche Gefahr liefern. Nur dieser Kanal filtert Punktantworten nun tatsächlich gegen seine vorhandenen Originalgeometrien. Fehlende Geometrie bleibt ungeklärt. Bbox-/globale Antworten anderer Kanäle bleiben unverändert. Die Hochwasser-Plakette konnte außerdem aus dem bereits freigegebenen opt-in WSV-Pegelpfad stammen; ein erhöhter Pegel wird weiterhin als **Messung**, nicht als amtliche Warnung, bezeichnet.

## Gemeinsame fachliche Grundlage

- DWD-Erreichbarkeit, Aktualität, Integrität, amtliche Gebietsabdeckung, Auswertungsvollständigkeit, örtliche/regionale Relevanz und ungeklärte Meldungen bleiben getrennt.
- Fehlendes Ereignispolygon ist kein automatischer Beweis fehlender Standortabdeckung. Exakte amtliche Gemeindeidentität oder tatsächlich gelieferte amtliche Gebietsgeometrie können die Zuordnung belegen. Unterschiedliche Typen werden nicht als identische Gemeindeschlüssel behandelt. Unbekannte Typen/IDs, unaufgelöste Ausschlüsse und fehlende WFS-Features bleiben konservativ ungeklärt.
- Kein örtlicher Nulltrefferstatus ohne bekannten Standort, belegte Abdeckung, frische gesunde Quelle und vollständige Auswertung. Ältere WR-Antworten ohne Abdeckungsnachweis bleiben ebenfalls konservativ.
- Unabhängige Quellenfehler verschlechtern den belegten DWD-Status nicht. Eine zusätzliche Quellenprüfung bleibt separat erkennbar. Bekannte noch gültige Warnungen bleiben bei fehlgeschlagenem Abruf als letzter bekannter Bestand sichtbar.
- Aktiv, angekündigt, abgelaufen, aufgehoben und früherer Bestand bleiben verschieden. Angekündigte und historische Meldungen lösen keine aktuelle örtliche Gefahr aus.
- Offizielle DWD-Stufen nur aus explizitem `AREA_COLOR` des CAP-DWD-Profils 2.1.14. CAP-Severity alleine ergibt keine erfundene offizielle Stufe. Nicht belegte Stufen heißen „Warnstufe nicht angegeben/offen“.
- Gemeinsame JS-/Python-Evidenzfixtures; native Gefahrenattribute enthalten `warnungspruefung`. Eigene Glättebewertung, Messung, Modellprognose, Pollen, Selbstkorrektur und offizielle Meldung werden nicht zusammengeworfen. „Keine“ im bestehenden Gefahrensensor bezeichnet fehlende erkannte Gefahrensignale, keine allgemeine amtliche Entwarnung.

## Oberfläche und Bedienung

Das PRO-Ansichtsmenü enthält **Amtliche Wetterwarnungen** auch ohne aktive Warnung, sobald WR vorhanden ist. Die vorhandene Premium-Dialoghülle mit Original-Close, Info-i und Chevrons wird wiederverwendet; keine zweite Warnungsarchitektur und keine zusätzliche Kartenengine.

Normale Ansichten: Bei vollständig bestätigter warnungsfreier Lage verschwinden Warnungsleiste und deren Layoutplatz vollständig. Aktive örtliche Warnungen erscheinen kompakt mit Premium-Emblem, Anzahl und belegter Warnstufe. Meldungen nur für die Umgebung heißen ausdrücklich „Umgebung“. Eine echte Einschränkung erscheint als dezentes verständlich beschriftetes Statussymbol. Abruf-/Wartezeiten stehen im Center; kein permanenter Countdown im Kopf. Ohne WR bleibt die Wetterstation eigenständig nutzbar.

Die bestehende Gefahrenleiste bleibt die einzige Gefahrenleiste. Vorhandene Premium-Grafiken ersetzen die Emoji-Plaketten; Messung, Vorhersage, mögliche Gefahr und amtliche Meldung behalten ihre Quellenbezeichnung. Amtliche Gefahren öffnen das Center mit passender Einzelauswahl. WSV-Messungen werden dabei nicht zu Warnungsdetails umgedeutet.

Im Center: örtliche und regionale aktive Meldungen, angekündigte Meldungen, höchste belegte Stufe, erfolgreiche Quellenabfrage, getrennte Quelleninformationen, kompakte aufklappbare Filter und ein eigener Detailbereich. Aktive Filter sind sichtbar; Schließen/Öffnen erhält sie in der Kartensitzung. Kein zusätzlicher YAML-Schalter eingeführt. Fehlende NINA/LHP-Originaltexte oder Empfehlungen werden nicht ergänzt; Daten aus dem bereits vorhandenen autorisierten Vorrat werden mit ihrer eigenen Quelle angezeigt.

Amtliche Einzeltexte/Empfehlungen werden HTML-sicher und ohne inhaltliche Kürzung angezeigt. Veröffentlichung, Gültigkeit und Abruf sind getrennt. Lange Texte scrollen vertikal. Historie wird als unvollständig aus begrenzt aufbewahrten Originalbeständen gekennzeichnet; verschwundene IDs sind keine erfundene Aufhebung. Tatsächliche CAP-Cancel-/Update-Referenzen werden ausgewertet.

## Karte, Datenhaltung und FUTURE-MAP-001

Die bestehende MapLibre-/OpenFreeMap-Architektur bleibt erhalten. Warnflächen sind eine eigene GeoJSON-Schicht: scharfe amtliche Grenzen, offizielle Farben und textliche Stufen, Standort/Radien, Auswahl über Karte/Liste, überlappende Warnungen und Hervorhebung. Vorhandene Polygone außerhalb des Beobachtungsradius bleiben im sichtbaren Ausschnitt verfügbar. Entfernungen beziehen sich auf den nächsten sphärischen Polygonrand, nicht auf Gebietsmittelpunkte. Historische Flächen sind ausdrücklich als historisch bezeichnet. Der Radar-Präzise-/Weich-Modus bleibt davon unabhängig; das Center löst keine Radarabrufe aus.

Bei HA-Updates bleiben Karteninstanz und Ausschnitt bestehen; Schließen/Wechseln räumt Karte und zugehörige Ressourcen auf. Keine neuen permanenten Timer. Amtliche Originale und Historie leben ausschließlich im vorhandenen WR-Speicherpool. WFS-Originalpakete: Produkt `dwd/warning_areas`, maximal 4 MiB pro Original, 24 h Standardaufbewahrung, bestehendes Poolbudget/Retention/Prüfsummen/Recovery; begrenzter rekonstruierbarer Index aus höchstens 32 frischen Paketen, 128 Warngebieten und acht groben Standortzellen. Keine exakten Standortkoordinaten persistiert. Keine WSP-eigene Warnhistorie und keine WSP-DWD-Hintergrunddownloads.

Additive Consumer-V1-Erweiterung: Discovery `extensions.warning_center=true`, read-only `weather_router/consumer/warning_center`, Python-Bridge 7. `include_history=false` für normale Aktualisierungen; begrenzter Verlauf nur beim Center. Maximal 250 aktuelle Meldungen, 100 historische Versionen aus höchstens zwölf gespeicherten Beständen und 4 MiB Antwort, gemeinsam begrenzte CAP-Executorabfragen. Alte Consumer bleiben kompatibel. [WR-Vertrag](https://github.com/TheDaimos/weather-router-dev/blob/deploy/dev/docs/INTEGRATION_CONTRACT.md).

**FUTURE-MAP-001 bleibt FUTURE / PLANNED.** Warnungsdaten und Warnungsschicht hängen nicht von einer neuen Basiskarte ab. Keine Migration und keine großen neuen Abhängigkeiten. Gemeinsames Branding/Style-Bibliothek für WSP und GewitterRadar bleibt ein nachgelagerter Auftrag.

## Grafik und Quellen

[Grafikinventar](WARNCENTER-GRAFIKINVENTAR.json): 39 tatsächliche Normal-/High-/Extra-Pfade, native Maße und nutzbare Alphagrenzen geprüft; Mindestfaktor **5,88×** bei größter vorgesehenen CSS-Darstellung. Keine neue Grafik, keine Hochskalierung und keine Änderung bestehender Mond-/Originalassets. Für Hochwasser/Sturmflut dient ein neutrales vorhandenes Premium-Wetteremblem; ein eigenständiges neues Hochwasserbild wurde nicht erfunden.

Amtlicher Text/amtliche unveränderte Geometrie: **Quelle: Deutscher Wetterdienst**. Eigene Zuordnung/Entfernungen: **Datenbasis: Deutscher Wetterdienst, eigene Bearbeitung**. Übernommene CAP-/WFS-Hinweise wie **© GeoBasis-DE / BKG 2021 (Daten modifiziert)** bleiben sichtbar. OpenFreeMap/OpenMapTiles/OpenStreetMap-Attribution und MapLibre-BSD-Lizenz bleiben erhalten. NINA/LHP und WSV werden nicht DWD zugeschrieben. Eigenbewertungen werden nicht als DWD-Warnung bezeichnet.

Primärquellen: [DWD CAP-Originale](https://opendata.dwd.de/weather/alerts/cap/COMMUNEUNION_CELLS_STAT/Z_CAP_C_EDZW_LATEST_PVW_STATUS_PREMIUMCELLS_COMMUNEUNION_DE.zip), [DWD WFS](https://maps.dwd.de/geoserver/dwd/ows?service=WFS&version=2.0.0&request=GetCapabilities), [CAP-DWD Profil 2.1.14, insbesondere §3.5/3.6](https://www.dwd.de/DE/leistungen/opendata/help/warnungen/cap_dwd_profile_en_pdf_2_1_14.pdf?__blob=publicationFile&v=2), [DWD Copyright](https://www.dwd.de/copyright), [DWD-Verarbeitungshinweise](https://www.dwd.de/DE/leistungen/opendata/help/warnungen/cap_dwd_implementation_notes_de_pdf.pdf?__blob=publicationFile&v=5).

## Ausgeführte gezielte Prüfungen

| Prüfung | Tatsächliches Ergebnis |
|---|---|
| WR `python -m pytest tests/test_wr_dwd_005_warning_coverage.py -q --tb=line --basetemp=C:/Git/Work/Artifacts/wr-warning-test-20261224-regional` | 17 bestanden, einschließlich ID-/Polygonauflösung, fehlender Geometrie, angekündigt, CAP-Update/Cancel, Pool-Recovery/Historie und NINA/LHP-Punktfilter |
| WSP `node --test frontend/tests/test-warning-center.mjs frontend/tests/test-dwd-004-warning-status.mjs frontend/tests/test-v3813-dwd-warnings.mjs frontend/tests/test-hazards.mjs frontend/tests/test-dwd-005-map.mjs` | 76 bestanden |
| WSP `python -m pytest --confcutdir=tests/unit tests/unit/test_hazards.py tests/test_warning_assessment.py -q --tb=line` | 44 bestanden; lokale Warnung zur ungenutzten pytest-Konfiguration `asyncio_mode`, kein HA-Integrationstest |
| `python tools/warning-graphic-inventory.py` | 39 Qualitätsvarianten, alle mindestens 4× nutzbare native Pixel |
| Python-Kompilierung betroffener Komponenten, Runtime-Manifest | Syntax und 345 verwaltete Frontenddateien geprüft |
| Live-DWD-Probe | Fünf echte fehlende Polygone aufgelöst; keine erfundene Standortabdeckung/Entwarnung |
| Tatsächlicher Browser mit simuliertem HA | Native ESM bei 390, 768, 1280 px; Warnungsnavigation, lange Texte, schmale Darstellung, Warnkarte/Überlappung und unveränderte Canvasinstanz bei 20 HA-Updates |
| Versionsgleiche interaktive Einzel-HTML-Demo | Sieben Szenarien: leer, lokal, mehrfach, regional, angekündigt, eingeschränkt, historisch; echte Produktmodule und MapLibre, dauerhaft als Simulation bezeichnet |

Die Mindestfälle werden durch diese gezielten bestehenden/ergänzten Tests abgedeckt: bestätigter Nulltreffer; aktive lokale/regionale Warnung; fehlende Geometrie ortsfremd; amtliche Kennung ohne eigenes Polygon; möglicherweise relevante ungeklärte Meldung; DWD-Fehler; unabhängiger Quellenfehler; veralteter Bestand; Update/Cancel; angekündigt/abgelaufen; JS-/Python-Parität; normale Ansicht leer/aktiv; Menü/Center/Einzelwarnung; WR optional mit null Warnungsabrufen; amtlich versus Messung/Modell/Eigenbewertung.

Anfangsfehler sind nachvollziehbar geblieben: globaler pytest-Temp auf Windows gesperrt (separater QA-Temp verwendet); lokales HA-pytest-Plugin nicht installiert (gezielte reine Tests isoliert ausgeführt); ältere Python-Fixtures lasen UTF-8 ohne Encoding und waren auf Windows verfälscht (nur Testloader korrigiert). Mobile Kartenrand-/Wiederöffnungsfehler wurden im tatsächlichen Browser gefunden und behoben. Ein langer kombinierter Software-WebGL-Lauf hing; finale gezielte Läufe pro Größe sind begrenzt, eine Dauerlastabnahme wird nicht behauptet.

Die portable Demo musste den vorhandenen MapLibre-Worker als geschlossenen lokalen Classic-Worker bündeln: Edge verweigert Modul-Blob-Worker beim direkten `file://`-Öffnen. Keine Änderung der installierten Engine oder ihrer Vendor-Dateien. Vollständige Drittanbieterhinweise sind in der Demo eingebettet. Die produktive OpenFreeMap-Basiskarte benötigt Internet; automatisierte Kartenprüfung nutzt einen ausdrücklich synthetischen Offline-Hintergrund mit echter Engine/Geometrie/Interaktion, keine behauptete Live-Karten-/DWD-Verfügbarkeit.

## Grenzen und manuelle DEV-Abnahme

Keine reale HA-/Companion-/Android-/iPad-/Safari-Abnahme ausgeführt. Reale Standortabdeckung, Quellenerreichbarkeit im Heimnetz, Nacht-/Dauerbetrieb, DRA-Versionsanzeige und Gerätebedienung auf VM109 gemeinsam prüfen. Die automatisierten Screenshots enthalten ausschließlich Simulation, keine privaten Screenshots oder realen Betreiberkoordinaten.

Die Historie ist auf tatsächlich vorhandene Poolbestände begrenzt. Ohne amtliche Geometrie ist eine Kartenfläche nicht verfügbar. Fehlende NINA/LHP-Originaltexte/-Empfehlungen bleiben fehlend. Bei älteren WR-Versionen fehlt der erweiterte Katalog; örtliche Warnungen bleiben über den konservativen bestehenden Punktvertrag verfügbar. Ein eigenes Hochwasseremblem ist eine spätere Grafikentscheidung.

Rückfallreferenzen: WSP V3.8.59 `361601b1239563493ca0a30f904ee91d0bd4f90f`, WR 1.0.7.2 `c421d7c58992aef72fa3c07f351f93c8a1292f5d`. Kein Quellarchiv wird als bereits erzeugtes persönliches Installationspaket ausgegeben. Tatsächliche neue Installationspakete, Source-SHAs, Größen und SHA-256 werden separat in der Bereitstellungsdatei erfasst. Kein neues persönliches PKG erforderlich.

**STOPP zur manuellen DEV-Abnahme auf VM109. Keine DRA-Installation ohne separate Benutzerfreigabe. main/FINAL/PROD und develop/v3.7 bleiben unverändert.**
