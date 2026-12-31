## 3.9.10 – 2026-12-31 · DEV
Christian Köhler · Weather Station Premium. Linie `WSP-3.9.xx` auf Grundlage 3.9.9. Befund Christian 31.12.2026, 01:26 (Bilder vom Telefon).
- **Behoben: DWD-Radar blieb nach einiger Zeit leer**, nur OPERA rund um Deutschland war zu sehen. Ursache in 3.9.9: Der Kachelvorrat sortierte nach der Kacheladresse in der Annahme, sie enthalte die Radarzeit. Die DWD-Adressen enthalten keine Zeit, deshalb blieben alte oder leere DWD-Kacheln über neue Radarbilder hinweg stehen. Jetzt gilt Adresse plus Radarzeit (die Premium Map Engine ab 0.10.7 gibt sie mit), und kein Bild ist älter als 5 Minuten, auch mit älterer Engine. Derselbe Fehler steckte in der Premium Map Engine 0.10.5/0.10.6 und ist dort ebenfalls behoben (0.10.7).
- Tests: `frontend/tests/test-v399-radar-road-tools.mjs` um einen Fall ergänzt (neues Radarbild bei gleicher Adresse, Altern nach 5 Minuten). Node 300 bestanden / 15 wie vorher; Python 100 bestanden.
- Rückfall 3.9.9.

## 3.9.9 – 2026-12-30 · DEV
Christian Köhler · Weather Station Premium. Linie `WSP-3.9.xx` auf Grundlage 3.9.8 (`382fd1a`). Befunde Christian 30.12. (18:26–18:28).
- **Niederschlagsradar lädt vollständig:**
  - Ursache: Jede Kartenbewegung löste nach 240 ms eine neue Radaranfrage aus (WeatherRouter-Protokoll: 67 Anfragen in 2,5 min, teils doppelt je Sekunde). Jede Antwort mit neuem Kachelplan bricht in der Premium Map Engine alle laufenden Kacheldownloads ab; neue Bereiche blieben weiß, bis die nächste Antwort kam.
  - Jetzt: WeatherRouter plant 3 × 3 Ausschnitte (ein Ausschnitt Rand je Seite, innerhalb der 128 Kacheln je Anfrage). Neu angefragt wird erst, wenn der sichtbare Ausschnitt diesen Bereich verlässt, sich die Kachel-Zoomstufe ändert oder nach fünf Minuten neue Radardaten fällig sind. Bewegungen warten 450 ms auf Ruhe. Bei einer Fehlantwort neuer Versuch nach 45 s statt 5 min. Die Premium Map Engine bleibt unverändert.
- **Kachelladen wie in GewitterRadar:** Bisher brach jeder neue Kachelplan alle laufenden Radar-Downloads ab, und sie begannen von vorn. WSP lädt Radarkacheln jetzt selbst über einen gemeinsamen Vorrat (240 Kacheln): Laufende Downloads laufen weiter und gehen an den nächsten Plan über, bereits geladene Kacheln werden nicht erneut geholt (die Adressen enthalten die Radarzeit). Höchstens 6 gleichzeitig, 15 s Zeitlimit, zwei Wiederholungen bei Netz- oder Serverfehlern (nicht bei 4xx). Kacheln, auf die niemand mehr wartet, werden gar nicht erst gestartet. Nicht übernommen: das stückweise Anzeigen halbfertiger Kacheln, das bräuchte eine Änderung der Premium Map Engine.
- **Fahrbahnzustand antippbar:** Die Kachel öffnet „Grundlage“: jede DWD-Messstelle mit Name, Kennung, Entfernung, Zustand, Wasserfilm, Fahrbahntemperatur und Messzeit, dazu die eigene Station und die Regel. Die bisherige Zeile mit allen Messstellen entfällt.
- **Behoben:** Hatte das Browserfenster WeatherRouter beim Öffnen noch nicht erkannt, zeigte die Karte nur die Prognose (Fahrbahntemperatur „DWD-Prognose“), obwohl die WSP-Sensoren gemessene Werte hatten. Jetzt gelten dann die Messstellen der Sensoren (gleiche Regeln). Sensorattribut `messstellen` je Messstelle ergänzt um `name`, `zustand_code`, `fahrbahntemperatur`, `gemessen`.
- **Kartenwerkzeuge als Symbole:** Größe (Normal · Groß · Vollbild) und Radardarstellung (Präzise · Weich) sind runde Symbole auf der Karte. Kurz tippen öffnet die Auswahl, ziehen verschiebt; die Lage bleibt je Gerät. Im Vollbild stehen Radarzeit, Datenbasis und Kartenquellen nur noch hinter „ⓘ“ unten rechts. Die Quellen bleiben so mit einem Tipp erreichbar, ganz weglassen darf man sie nicht.
- **Behoben:** Die Fahrbahn- und Regensensoren luden das WeatherRouter-Modul im Event-Loop; Home Assistant meldete „Detected blocking call to import_module … inside the event loop“ (DEV-Log 30.12.). Der erste Import läuft jetzt im Import-Executor von Home Assistant (`road.async_bridge`).
- Tests: neu `frontend/tests/test-v399-radar-road-tools.mjs` (5); `tests/unit/test_dwd003_road_sensors.py` um die neuen Attribute ergänzt. Node 299 bestanden / 15 wie vorher; Python 106 / 14 wie vorher; neu `tests/unit/test_v399_bridge_import.py`. Die HA-Browsertests 3.9.4–3.9.6 finden die Größenknöpfe weiter unter `.wsp-map-size [data-map-size]`.
- Bilder: [Kartenwerkzeuge](docs/V3.9.9-RADAR-STRASSE-WERKZEUGE/kartenwerkzeuge.jpg), [Fahrbahnzustand – Grundlage](docs/V3.9.9-RADAR-STRASSE-WERKZEUGE/fahrbahnzustand-grundlage.jpg) (Testdaten). Keine neue YAML-Option.

## 3.9.8 – 2026-12-30 · DEV
Christian Köhler · Weather Station Premium. Linie `WSP-3.9.xx` auf Grundlage 3.9.7 (`5e68c20`).
- **Fahrbahnzustand aus mehreren Messstellen und der eigenen Station** (Befund Christian 30.12.: „Trocken“ bei ganztägigem Starkregen):
  - Ursache: Es wurde nur die nächste DWD-Straßenmessstelle gelesen. Deren Sensor meldete trocken (Code 0, Wasserfilm 0,0 mm); die Zuordnung der DWD-Codes war richtig. Eine Messstelle in 8,9 km meldete gleichzeitig nass.
  - Neu: bis zu 3 frische Messstellen in Reichweite (PRO „road_station_max_km“, höchstens 50 km) über WeatherRouter `road_ring` (ab WR 1.0.7.5). Glätte, Schnee, Eis oder Reif einer Messstelle zählt immer. Sonst entfernungsgewichtetes Mittel (1/d²) von trocken 0 · feucht 1 · nass 2: unter 0,5 Trocken, unter 1,5 Feucht, sonst Nass. Fahrbahntemperatur ebenso gewichtet.
  - Bestätigter Regen an der eigenen Station (Regenrate > 0, AIE leichter/mäßiger/starker Regen oder kürzlich Niederschlag) oder ein ansprechender Nässesensor ergibt „Nass“, mit Quelle „Eigene Station“. Nur „Niesel/Schnee möglich“ oder gesättigte Luft ändern den gemessenen Zustand nicht. Gemessene Glätte bleibt unberührt.
  - Karte Straßenverhältnisse: Herkunft des Zustands, neue Zeile mit allen Messstellen (Name, Entfernung, Zustand, Wasserfilm). Sensoren `sensor.wetterstation_fahrbahnzustand` u. a.: neue Attribute `zustand_quelle`, `messstellen`.
  - Ohne WR 1.0.7.5 bleibt es bei der nächsten Messstelle; ohne WeatherRouter unverändert.
- **Mond standardmäßig aus WeatherRouter** (Wunsch Christian). Abschalten weiter unter Einstellungen → WeatherRouter → „Mond · Moon Engine“; ein gespeichertes „Aus“ bleibt. Solange WeatherRouter nicht geantwortet hat oder fehlt, unverändert die lokale Berechnung.
- Tests: neu gemeinsame Fälle `tests/fixtures/dwd-road-ring-cases.json` (JS und Python), 4 neue Fälle in `dwd-road-cases.json`. Geänderte Prüfungen, mit Freigabe des neuen Verhaltens: `test-dwd-003-road.mjs` erwartete bei Messstelle trocken + Nieselregen/Regen „Trocken“, jetzt „Nass“ (zusätzlich: nur „möglich“ bleibt „Trocken“); `local` enthält jetzt `rain`, `wet_sensor`. `test-v3814-moon-view.mjs` erwartete Standard „aus“, jetzt „an“ (+ neuer Test). Versionsanker `?v=3.9.2` → `3.9.8` in `test-dwd-006-pro-mode.mjs` und zwei Szenariodateien. Node 294 bestanden / 15 wie vorher; Python 105 / 14 wie vorher.
- Bild: [Straßenverhältnisse](docs/V3.9.8-STRASSE-MEHRERE-MESSSTELLEN/strassenverhaeltnisse.jpg) (Testdaten, Messstellen anonymisiert). Keine neue YAML-Option.

## 3.9.7 – 2026-12-30 · DEV
Christian Köhler · Weather Station Premium. Linie `WSP-3.9.xx` auf Grundlage 3.9.6 (`a068b4f`).
- **Silvester-Taschenuhr größer** (Befund Christian: zu kleines Fenster, Details gehen beim Heranzoomen verloren):
  - Das Fenster nutzt die volle Bildschirmhöhe; auf Telefonen und in kleinen Fenstern den ganzen Bildschirm (Sicherheitsränder beachtet).
  - Die Titelzeile liegt jetzt über dem Bild statt darüber. Die Uhr wird dadurch am Desktop (1440×900) 369×695 statt 286×540 px groß, am iPad quer 336×632 px.
  - Die Schärfe beim Zoomen liegt in der eingebetteten Seite Silvester-countdown-pub (eigene Änderung dort, `watch-zoom.js`).
- Keine neue YAML-Option.

## 3.9.6 – 2026-12-30 · DEV
Christian Köhler · Weather Station Premium. Linie `WSP-3.9.xx` auf Grundlage 3.9.5 (`6db0ab8`).
- **One-Pager passt auf iPads ohne Scrollen.** Gemessen ragte er vorher je nach Modell 63–235 px (hoch) bzw. 69–160 px (quer) über den Bildschirm; nur das iPad Pro 13" quer passte.
  - Wenn das vorhandene Einpassen nicht reicht, werden Kopf und Instrumente gemeinsam gleichmäßig verkleinert (CSS `zoom`, neu umbrochen, keine Information entfällt), höchstens auf 78 %. Reicht auch das nicht, bleibt der Rest wie bisher scrollbar.
  - Nur ab 700 px Kartenbreite (Tablets, Desktop) und mit `one_pager.fit_screen` (Vorgabe an). Telefone unverändert; Detailansicht, Dialoge und Karten werden nicht verkleinert.
  - Schrittweise Annäherung mit Sperre gegen Hin- und Herspringen; neu bewertet bei Größen- oder Ausrichtungswechsel.
- Gemessene Verkleinerung (Chromium, HA-Kopfzeile abgezogen): iPad mini 0,81 · iPad 11" 0,92 hoch / 0,88 quer · iPad Pro 11" 0,94 / 0,91 · iPad Pro 13" 0,90 hoch, quer unverändert.
- `frontend/beispiel.yaml`: `fit_screen` beschreibt das Verhalten. Keine neue YAML-Option.
- Prüfungen: `test-v396-onepager-ipad.py` (Demo, 14 Prüfungen) und `ha-onepager-v396.py` (echtes HA, Dashboard und Seitenleisten-Panel, ohne Stationssensoren). Safari/WebKit und die Companion-App auf dem iPad prüft Christian. ([Prüfbericht](docs/V3.9.6-ONEPAGER-IPAD/PRUEFBERICHT.md))

## 3.9.5 – 2026-12-30 · DEV
Christian Köhler · Weather Station Premium. Linie `WSP-3.9.xx` auf Grundlage 3.9.4 (`b77e074`).
- **Himmel der Premiumkarte einzeln schaltbar** (Einstellungen → Kartenengine, unter „Gelände“):
  - „Sonne und Mond“: *Automatisch · Immer · Aus*. Automatisch blendet den Himmel bei Gefahrenlagen aus, wie die PME es vorsieht.
  - „Sterne“: *Sternbilder · Nur Sterne · Aus*. Sternbilder zeigen Linien und deutsche Namen (z. B. Orion, Zwillinge) und erscheinen nur bei dunklem Himmel.
  - „Funkeln“: *An · Aus*.
  - Vorgabe wie in der PME: Automatisch, Sternbilder, Funkeln an. Gespeichert je Browser (`wsp.dwd.map.sky.v1`). Wirkt sofort bei offener Karte.
- Umsetzung nur über die vorhandene Szene der PME (`celestial`, `stars`, `twinkle` per `setScene`); an der PME ist nichts geändert. Sonne und Mond lassen sich in der PME nur gemeinsam schalten.
- Interne Kartenengine: Optionen ausgeblendet, Karte wie bisher. Keine neue YAML-Option.
- Prüfungen: `test-v395-sky-options.mjs` (5) und `ha-sky-v395.py` im echten Home Assistant mit PME 0.11.7-dev ([Prüfbericht](docs/V3.9.5-HIMMEL-OPTIONEN/PRUEFBERICHT.md)). Leistung auf dem Telefon beurteilt nur Christian.

## 3.9.4 – 2026-12-30 · DEV
Christian Köhler · Weather Station Premium. Linie `WSP-3.9.xx` auf Grundlage 3.9.3 (`bc482e4`).
- **Echtes Himmelslicht auf der Premiumkarte:** Sonne und Mond werden aus Standort und Uhrzeit berechnet (`engine.sunAt`/`moonAt`) und mit `setLighting('auto', …)` an die PME gegeben. Bisher stand die Sonne fest im Stilprofil „Tag“ (40° hoch, WSW) – auch nachts.
  - Gesetzt beim Aufbau, nach jeder Kamerabewegung und einmal pro Minute; Zeitgeber wird beim Abbau gelöscht.
  - Optional angefragt: `core.lighting`, `celestial.sun_moon`, `celestial.stars`. Ohne Freigabe bleibt alles wie bisher.
- **Kartengröße Normal · Groß · Vollbild:** Bedienfeld oben links auf der Karte, für PME und interne Karte.
  - Groß wird je Browser gespeichert (`wsp.dwd.map.size.v1`), Vollbild nie.
  - Vollbild über die Vollbild-Schnittstelle des Browsers; ohne sie (iPhone, Companion-App) als eigene oberste Ebene über dem ganzen Bildschirm. Esc bzw. Verlassen führt auf die vorige Größe zurück, der Dialog bleibt offen.
  - Im Vollbild liegen Fußzeile und Quellenvermerk vollständig in der Kartenfläche; Knöpfe auf Touch-Geräten 44 px.
- Interne Kartenengine ohne PME wie bisher. Keine neue YAML-Option.
- Prüfungen: `test-v394-sky-size.mjs` (5) und `ha-map-v394.py` im echten Home Assistant mit PME 0.11.7-dev ([Prüfbericht](docs/V3.9.4-HIMMEL-GROESSE/PRUEFBERICHT.md)). Leistung auf dem Telefon beurteilt nur Christian.

## 3.9.3 – 2026-12-29 · DEV
Christian Köhler · Weather Station Premium. Linie `WSP-3.9.xx` auf Grundlage 3.9.2 (`53390c2`).
- **Gelände auf der Premiumkarte:** neue Einstellung „Gelände“ mit *Aus · Schattierung · Schattierung und 3D*, Vorgabe Schattierung.
  - Gespeichert je Browser wie der Kartenstil (`wsp.dwd.map.terrain.v1`).
  - Sichtbar nur bei gewählter Premium Map Engine, mit eigenen Knöpfen im Stil der Wetterstation.
- **Anfrage an die PME:** Die Funktion `terrain.relief3d` wird optional angefragt, nicht verlangt. Ohne Freigabe bleibt die Karte flach, und die Einstellung sagt das.
- **Szene beim Aufbau:** `link.mount` erhält die Szene immer mit `shading` und `terrain`, auch bei „Aus“, damit der Client die Höhenquelle lädt und ohne Neuaufbau umgeschaltet werden kann. Die Höhen werden nicht überhöht (`exaggeration: 1`).
- **Schattierungsstärke** folgt dem Kartenstil: dunkel 1,7, hell 0,8. Sie wird auch beim Stilwechsel neu gesetzt (`syncMapStyle`).
- **Fehlende Höhendaten:** Unter der Karte und in den Einstellungen steht dann „Höhendaten fehlen. In der Premium Map Engine unter ‚Speicher‘ laden, dann diese Ansicht neu öffnen.“ Es gibt keine Fehlermeldung und keinen Rückfall.
- **Quellenvermerk:** „© GeoBasis-DE / BKG (2026) dl-de/by-2-0 (Daten verändert)“ kommt vollständig über die Quellenzeile der Engine. Geprüft bei 360–412 px Hochformat: nicht abgeschnitten, kein Knopf verdeckt.
- Interne Kartenengine unverändert; ohne PME alles wie bisher. Keine neue YAML-Option.
- Prüfungen: `test-v393-terrain.mjs` (6) und `ha-terrain-v393.py` im echten Home Assistant mit PME 0.11.7-dev und Höhendaten. Das Update von PME 0.11.6-dev zeigt dabei, dass die Karte flach bleibt und einen Hinweis zeigt, bis die Profilrevision aktiviert ist.

## 3.9.2 – 2026-12-29 · DEV
Christian Köhler · Weather Station Premium. Auftrag WSP-LUNAR-ENGINE-001, Linie `WSP-3.9.xx` auf Grundlage 3.9.1 (`3a45e60`).
- **Dynamic Lunar Engine:** Der Mond wird nicht mehr aus 8 Phasen- und 8 Blutmondbildern ausgewählt, sondern aus zwei Originalen berechnet. Das sind der Silber-Vollmond und der auf ihn registrierte Blutmond.
  - Stufenlose Phasen mit Kugelbeleuchtung, weichem Terminator und phasenabhängigem Erdschein.
  - Echte Lage am Himmel über Hellrand-Positionswinkel und parallaktischen Winkel: Zenit oben, wenn der HA-Standort bekannt ist, sonst Nord oben; auf der Südhalbkugel gedreht.
- **Mondfinsternis-Engine:** gekrümmter Halb- und Kernschatten mit Kupferlicht aus dem registrierten Blutmond, ohne Doppelkrater und ohne Größensprung.
  - Die Vorschauen sind synthetisch und als Simulation gekennzeichnet.
  - Reale Finsternisse werden weiter angekündigt, aber ohne Kontaktzeiten nicht als Live-Verlauf vorgetäuscht.
- **Eine Engine für alle Mondansichten:** Mondfenster, Himmelskarte, Live-Himmel, Effekt- und Astro-Vorschauen (Blutmond, Super-/Mikromond) und WeatherRouter-Mondansicht.
  - Kein WebGL nötig, keine Dauer-Schleife, begrenzte Caches, Kacheln in Geräteauflösung.
  - Ohne WeatherRouter vollständig lokal.
- **Paket:** Marketplace-ZIP und entpackte Integration liegen weit unter 99 000 000 Byte (Werte im [Liefernachweis](docs/WSP-LUNAR-ENGINE-001/LIEFERNACHWEIS.json)). Mondgrafiken in der Laufzeit: 46,99 MB → 5,82 MB.
  - Extra-Stufe von Logo und Chevrons als verlustfreies WebP wie 3.8.67 FINAL.
  - Alle Originale unverändert unter `artwork/originals/`.
- Normal-Stufe der Mondmaster 768 px, damit auch Normal 4× für die größte Ansicht erreicht.
- Ausrichtungsregel (Entscheidung 29.12.2026): Mondphasenübersicht einheitlich; aktueller Mond, Live-Himmel und WeatherRouter-Mondansicht in tatsächlicher Ausrichtung nach Standort und Uhrzeit.
- [Bericht, Architektur, Galerie, Labor und Prüfungen](docs/WSP-LUNAR-ENGINE-001/BERICHT_CHATGPT.md). Keine neue YAML-Option. Keine Installation, keine FINAL-Freigabe.

## 3.9.1 – 2026-12-28 · DEV
- **„3-Finger-Joe“ auch auf der internen Karte behoben:** Nach einem Drei-Finger-Screenshot meldet die Home-Assistant-App unter Android Finger, die niemand auflegt. Die interne Karte (Regionale Wetterlage, Wetter-Meldungen, Warnungscenter) zählt sie nicht mehr; ein Finger verschiebt wieder, statt zu zoomen.
- Neue Datei `touch-guard.js`, unverändert übernommen aus der Premium Map Engine 0.11.4-dev, dort auf Christians Gerät bestätigt. Sie arbeitet ohne PME. Zeichnet die PME, bringt sie denselben Schutz selbst mit.
- Ohne Phantomfinger ändert sich kein Ereignis. Darstellung, Datenabrufe, Warnungsbewertung und WeatherRouter unverändert. Keine Installation, keine FINAL-Freigabe.

## 3.9.0 – 2026-12-28 · DEV
Christian Köhler · Weather Station Premium. Auftrag PME-01, neue Linie `WSP-3.9.xx` auf Grundlage 3.8.65 (`182ba4a`). 3.8 bleibt unverändert.
- **Kartenengine wählbar (Einstellungen):** „Premium Map Engine (PME) verwenden“, Vorgabe **Aus**, je Browser gespeichert. Umschalten wirkt sofort, ohne Neustart von Home Assistant. Anzeige von Wunsch, tatsächlich verwendeter Engine, PME-Version und neun unterscheidbaren Zuständen.
- **Pilot: DWD-Karte** (Fachkarte „Regionale Wetterlage“ und Wetter-Meldungen). Warnungscenter und Stilvorschau bleiben bei der internen Karte.
- Ohne PME arbeitet alles wie bisher. Fällt die PME aus, zeichnet die interne Karte weiter, mit Hinweis und „Erneut verbinden“; höchstens drei selbsttätige Versuche.
- Neue Datei `map-engine.js` als Schnittstelle; `dwd-map.js` ist unverändert. Datenabrufe, Bewertung und WeatherRouter unverändert.
- Behoben: Eine Karte hinter einem anderen Dialog lief weiter. Quellenzeile unter der Karte ohne grauen Kasten, wenn das MapLibre-Stylesheet zuletzt lädt.
- [Bericht, Architektur und Prüfungen](docs/WSP-V3.9.0-KARTENENGINE.md). Keine Installation, keine FINAL-Freigabe.

## 3.8.65 – 2026-12-26 · DEV
- Willkommensfenster mit WeatherRouter-Mehrwert, öffentlicher Projektseite und kopierbarer Repository-URL für HACS / Marketplace erweitert. Optionale separate Integration, manuelle Kopierauswahl bei verweigertem Clipboard-Zugriff; Bestätigung der Versionsfamilie bleibt unverändert.
- Verbindliche Release-Reihenfolge und offener Kompatibilitätsnachweis: WeatherRouter 1.0.5 FINAL vor WSP 3.8 FINAL. Keine PME-Integration; Kartenattribution, Warnungscenter und Dialogüberlauf-Korrekturen aus 3.8.64 erhalten. [Bericht und Prüfplan](docs/WSP-V3.8.65-WEATHERROUTER.md). Keine Installation oder FINAL-/PROD-Freigabe.

## 3.8.64 – 2026-12-25 · DEV
- Kartenquellen dauerhaft unter der Karte statt als verdeckende OpenFreeMap-Bubble. Native dynamische Quellenaggregation und Links erhalten; keine doppelte feste Zusatzattribution. Stilwechsel, Fallback und Lifecycle geprüft.
- Warnungscenter-Eintrag im Ansichtsmenü mit korrekter Icon-/Text-/Chevron-Spalte. Keine Änderung an Warnungsbewertung, Begrüßung, Über-Ansicht, Footer, WeatherRouter oder PME. [Bericht und gezielte QA](docs/WSP-V3.8.64-KARTENQUELLEN.md). Keine Installation oder FINAL-Freigabe.

## 3.8.63 – 2026-12-25 · DEV
- WSP-WELCOME-001: eigenständige Einführung der Versionsfamilie 3.8 und optionaler PRO-Funktionen; vier vorhandene Premium-Grafiken, vier vorhandene Consumer-Zustände, familienweite bewusste Bestätigung und manueller Aufruf über Einstellungen.
- Einrichtung und offene Dialoge haben Vorrang; Über-Ansicht, Logo-Klick, Footer, Warnungslogik, WeatherRouter und Originalgrafiken unverändert. 29 gezielte JS-Tests; [technische Übergabe und QA](docs/WSP-WELCOME-001-V3.8.63.md). Keine Installation oder FINAL-Freigabe.

## 3.8.62 – 2026-12-25 · DEV-Kandidat
- Kompakter saisonaler Smartphone-/Tablet-Kopfbereich: kurzer, nicht warnender Spruch und Wetter-Carousel rücken bei sichtbarer Silvester-Taschenuhr 18 CSS-Pixel nach oben. Originaluhr, Animation und Touchfläche bleiben unverändert. Lange Sprüche, Warntexte und Einzeilen-Desktop-Header bleiben unbeeinflusst.
- 74 gezielte JS-Tests bestanden; echte Browser-/VM109-Abnahme offen. [Übergabe](docs/dwd/WSP-V3.8.62-HEADER.md).

## 3.8.61 – 2026-12-25 · DEV-Kandidat
- Amtliche Warnungen und bestätigte Messhinweise im vorhandenen Wetter-Meldungen-Dropdown; keine zusätzliche Kopfzeile oder Möglichkeit-Plakette. Farbiger Status, persistente aktive Anzahl, einzelne Warnungs-ID im Detailcenter.
- AIE, DWD-Zuordnung, WeatherRouter und Originalgrafiken unverändert. 74 gezielte JS-Tests bestanden; echte Browser-/ZIP-/Geräteabnahme offen (Umgebungsbeschränkung). [Übergabe](docs/dwd/WARNCENTER-V3.8.61.md).

## 3.8.60 – 2026-12-24 · DEV
Christian Köhler · Weather Station Premium. DWD-Warngebietsreparatur auf Claudes V3.8.59-Grundlage.
- Keine Warnungsleiste und kein Leerplatz bei vollständig belegter warnungsfreier Lage; kompakte amtliche/regionale Warnungen, Quellenfehler getrennt und dezentes Statussymbol.
- Neues PRO-Warnungscenter mit unveränderten Originaltexten, belegter offizieller Stufe, Standort/Umgebung, Ankündigungen, Filtern, Einzelwarnung und begrenzter Pool-Historie. Bestehende MapLibre-Karte mit scharfen amtlichen Warngebieten, Auswahl/Überlappung und Hervorhebung; keine Radarabrufe im Center.
- Gemeinsame JS-/Python-Evidenz, angekündigt/historisch nicht als aktive örtliche Gefahr; LHP/NINA und WSV-Messung getrennt. Bestehende Gefahrenleiste mit Original-Premium-Grafiken statt Emoji.
- WR 1.0.7.3 / Loader 360 / Bridge 7 ergänzt amtliche Gebietstypen, Pool-Recovery und read-only Warnungskatalog; fünf echte polygonlose Küsten-/Seenmeldungen live aufgelöst. Konservative Unterstützung älterer WR.
- Versionsgleiche interaktive Szenariendemo; bestehender MapLibre-Worker lokal für file:// gebündelt, keine neue Engine/Abhängigkeit. 39 Grafikvarianten mindestens 4× nutzbare native Pixel. Keine Änderung der Original-/Mondgrafiken.
- Gezielte QA: 76 JS-, 44 reine Python- und 17 WR-Tests; tatsächliche simulierte Browserprüfungen und Live-DWD-Probe getrennt dokumentiert. [Bericht](docs/dwd/WARNCENTER-V3.8.60.md). Rückfall 3.8.59 `361601b`, Partner WR 1.0.7.2 `c421d7c5`.
- STOPP zur manuellen DEV-Abnahme; keine DRA-Installation oder VM109-/VM101-Änderung durchgeführt.

## 3.8.59 – 2026-12-24 · DEV
- **Amtliche Warnungen über den Zustandssymbolen.** Kasten „Amtliche Wetterwarnungen“ und die Gefahren-Plaketten stehen jetzt im Kopf direkt über „Hohe Luftfeuchte · Etwas diesig · Nacht“ (Handy: unter Logo und Kondensator/Batterie/Empfang; breite Karte: als erste Zeile). Die Zeile erscheint nur, wenn es etwas anzuzeigen gibt.
- Plaketten aus amtlichen Warnungen tragen keinen Zusatz „Amtliche Warnung“ mehr; „Gemessen“, „Vorhergesagt“ und „Möglich“ bleiben, weil sie die Herkunft unterscheiden.
- **Fehler behoben: Richtungsbogen am Windkompass blieb stehen.** Der Bogen (Streuung der Windrichtung in 10 Minuten) zählte nur Meldungen innerhalb des Fensters. Ein Sensor meldet bei gleichbleibender Richtung aber keinen neuen Wert – die aktuelle Richtung fiel heraus, der Bogen blieb auf alten Richtungen stehen. Außerdem wurde er bei aktivem Wind nur bei neuen Messwerten neu gezeichnet. Jetzt: zeitgewichtet (jeder Wert gilt bis zur nächsten Meldung), Neuzeichnen alle 20 s, gültiger Wert wird beim Aufräumen nicht verworfen.
- Neue Tests `test-wind-trail.mjs`. Browser-Tests (Kompass, AIE): unveränderte Altfehler wie in 3.8.58. Rückfall 3.8.58 (`cb16f81f`).

## 3.8.58 – 2026-12-24 · DEV
- **Radar DWD/OPERA wie in GewitterRadar.** WSP fordert bei WeatherRouter jetzt den räumlichen Vertrag an (`resolve_mosaic` mit `tile_zoom` und `raster_contract: 2`). WeatherRouter liefert damit für OPERA die Ausschlussflächen des DWD und für den DWD-Lauf die NoData-Maske (wo der DWD nachweislich nicht misst).
  - Im DWD-Gebiet zeigt die Karte ausschließlich DWD (5-Minuten-Stand).
  - Wo der DWD laut Maske nicht misst – praktisch jenseits der Landesgrenze –, füllt OPERA aus dem WeatherRouter-Ringpuffer auf. Gemischte Zellen bleiben DWD.
  - Ohne Maske (älterer WeatherRouter) bleibt das ganze DWD-Rechteck DWD; ohne DWD-Stand zeigt OPERA allein.
- Neues Modul `frontend/radar-composite.js`, übernommen aus GewitterRadar (`src/p7-010`, Stand `5798b534`, Autor Christian Köhler) – keine eigene Abdeckungslogik.
- Tests ergänzt; der in 3.8.57 neu hinzugekommene OPERA-Test wurde auf die WeatherRouter-Vorgaben umgestellt. Rückfall 3.8.57 (`3aa50df4`).

## 3.8.57 – 2026-12-24 · DEV
- **Radar: DWD zuerst, OPERA ergänzend – beides über WeatherRouter.** WeatherRouter wählt Zeitpunkt und Quellen (`resolve_mosaic`). Der DWD-Radarstand (alle 5 min) ist immer die Hauptebene. Die OPERA-Ebene aus dem WeatherRouter-Ringpuffer (Kacheln aus Home Assistant, nur mit Anmeldung, typisch 25–30 min alt) erscheint nur
  - außerhalb des DWD-Abdeckungsgebiets (innerhalb wird sie ausgeblendet, damit nie altes OPERA-Wetter unter aktuellem DWD durchscheint) oder
  - als Ersatz, wenn WeatherRouter keinen DWD-Stand liefert.
- Kartenzeile nennt die Quellen: „Radar 02:45 DWD · OPERA 02:15 außerhalb DWD“ bzw. „OPERA (DWD nicht verfügbar)“. Quellenangabe um „EUMETNET OPERA“ ergänzt.
- Neues Modul `frontend/radar-opera.js`; das Anmeldezeichen steht nie in einer Kachel-Adresse.
- Test ergänzt (`test-dwd-005-map.mjs`). Rückfall 3.8.56 (`e195fcbc`).

## 3.8.56 – 2026-12-24 · DEV
- **DWD-Radar auf der Karte lädt deutlich schneller.** Die Radarkacheln holt der Browser direkt beim DWD-Kartendienst (WeatherRouter liefert nur Adresse und Zeitpunkt). Bisher:
  - jede Kachel wurde in der Darstellung „Weich“ zweimal angefordert (Radar und weicher Rand mit unterschiedlichem Ausschnitt);
  - Kacheln mit 256 px, beim Herauszoomen sehr viele Einzelanfragen, die der DWD-Server jeweils neu zeichnet;
  - bei jedem neuen Radarzeitpunkt (alle 5 min) wurde die Ebene gelöscht und komplett neu geladen.
  Jetzt: eine Anfrage je Kachel für beide Ebenen, Kacheln mit 512 px (etwa ein Viertel der Anfragen), und ein neuer Zeitpunkt ersetzt die Kacheln, ohne dass die Karte zwischendurch leer wird.
- Test ergänzt (`test-dwd-005-map.mjs`). Rückfall 3.8.55 (`df85bc32`).

## 3.8.55 – 2026-12-24 · DEV
- **Fehler behoben (kritisch):** 3.8.53 und 3.8.54 starteten nicht („Error setting up entry“, `UnboundLocalError: Store` in `runtime.start`). Ursache: ein zusätzlicher lokaler Import für den Speicher der Prognose-Selbstkorrektur überdeckte den Modul-Import. 3.8.53 und 3.8.54 bitte nicht mehr installieren.
- Neuer Regressionstest `tests/unit/test_no_local_import_shadowing.py`: prüft alle Integrationsmodule auf Namen, die vor ihrem lokalen Import benutzt werden.
- Funktionsumfang sonst unverändert gegenüber 3.8.54. Rückfall ohne die neuen Funktionen: 3.8.52 (`1adbe220`).

## 3.8.54 – 2026-12-23 · DEV
- **Pegel (WSV PEGELONLINE, Opt-in):** Neue PRO-Option „Pegel einbeziehen“ (`pro.gauges_enabled`, Standard aus). Eingeschaltet zeigt die DWD-Karte die nächsten Pegel (blau, rot über mittlerem Hochwasser), die Regionale Wetterlage eine Zeile „Pegel (WSV)“ mit Wasserstand und Trend. Stuft die WSV einen Pegel über MHW bzw. Höchstem Schifffahrtswasserstand ein, entsteht die gemessene Gefahr „Hochwasser“ – auch im Sensor `sensor.wetterstation_gefahr`. Benötigt WeatherRouter 1.0.7.2.
- **Pollen:** Birke, Gräser, Erle ab 50, Beifuß ab 30, Ambrosia ab 20 Körner/m³ (CAMS-Modell über WeatherRouter) ergeben die Gefahr „Starker Pollenflug“ (niedrigste Stufe), Karte und Sensor gleich.
- Tests ergänzt (Gefahren, Pollen, Karte, Optionen); bestehende Prüfungen nur additiv um das neue Feld erweitert.
- Rückfall: 3.8.53 (`ac9bf145`).

## 3.8.53 – 2026-12-23 · DEV
- **Fehler behoben:** Fachkarten „Regionale Wetterlage“ und „Glätteentwicklung“ zeigten „Amtliche Warnungen: Nicht verfügbar“, obwohl die DWD-Abfrage erfolgreich war (falsche Statusnamen). Jetzt: „Keine“, „Eingeschränkt“ (mit Grund), „Wird geprüft …“, „Veraltet“ oder „Nicht verfügbar“ mit Ursache.
- **Sensor `sensor.wetterstation_gefahr`** berücksichtigt jetzt auch amtliche DWD-Warnungen (gleiche Zuordnung wie die Karte).
- **Stationsring:** DWD-Stationen im Beobachtungsraum mit Temperatur, Böe und 10-min-Niederschlag – Punkte auf der DWD-Karte, Zeile in der Regionalen Wetterlage, gemessene Gefahren (Böen nach DWD-Stufen, Niederschlag bei ≤ 0,5 °C). Benötigt WeatherRouter 1.0.7.1.
- **Weitere Gefahren:** Sturmflut und Hochwasser (LHP/NINA über WeatherRouter), Hitze ab 30 °C (MOSMIX), UV-Index ≥ 8 (Tageshöchstwert) bzw. AIE „UV hoch“.
- **Selbstkorrektur:** neuer Sensor `sensor.wetterstation_prognose_abweichung`; die gelernte Abweichung eigene Station − MOSMIX korrigiert Frost-, Glätte- und Hitzeprognosen (ab 8 Vergleichen, ±5 °C).
- Pollen: von WeatherRouter derzeit nicht angeboten – nicht umgesetzt.
- Gemeinsame Testfälle Frontend/Integration erweitert (Warnzuordnung, Stationsring, Hitze, Hochwasser).
- Rückfall: 3.8.52 (`1adbe22`).

## 3.8.52 – 2026-12-23 · DEV
- PRO-Kopf: „powered by · WeatherRouter“ steht mittig unter dem Weather-Station-Logo (nicht mehr unter Logo und Stempel zusammen). Im Browser nachgemessen: Textmitte = Logomitte bei 390 und 900 px.
- DWD-Karte (Wetter-Meldungen und Regionale Wetterlage): Radarzeit, Umschalter Präzise/Weich und Quellenangabe stehen unter der Kartenkachel; die Karte behält ihre volle Fläche.
- Rückfall: 3.8.51 (`8e322a8`).

## 3.8.51 – 2026-12-23 · DEV
- **Vorhergesagte Gefahren (DWD MOSMIX, 12 h):** Böen (FX1) nach DWD-Böenstufen, Wetter (ww: gefrierender Regen → Blitzeis, Schnee/Schneeregen, Gewitter, Starkregen, Nebel), Niederschlag bei ≤ 0,5 °C → überfrierende Nässe, Temperatur ≤ 0 °C → Frost. Erscheinen in der Gefahrenleiste als „Vorhergesagt“ mit Uhrzeit, in der Glätteentwicklung als Zeile „Modell 12 h (MOSMIX)“ und im Sensor `sensor.wetterstation_gefahr` (Abruf mit dem Straßenwetter alle 15 min). Amtliche Warnung und Messung haben Vorrang.
- Keine WeatherRouter-Änderung nötig (vorhandene `station_series`-Fähigkeiten `weather.point.wind_gusts`, `weather.point.weather_code`, `weather.point.temperature`, `weather.point.precipitation_1h`).
- Gemeinsame Testfälle `tests/fixtures/forecast-hazard-cases.json` (Frontend und Integration).
- Rückfall: 3.8.50 (`fdf9ef9`).

## 3.8.50 – 2026-12-23 · DEV
- **Ortsbefund statt „trocken“:** Nieselregen, Niederschlag, Nässesensor oder gesättigte Luft (≥ 97 % bei Taupunktabstand ≤ 1 K) der eigenen Station werden nie als trocken gezeigt. Straßenverhältnisse: „Trocken (Messstelle) · am Standort Nieselregen“. Niederschlagsentwicklung: „Aktuell am Standort: Nieselregen“, auch wenn das Radar kein Echo zeigt. Frontend und Integration nutzen dieselben Regeln (gemeinsame Testfälle).
- **Glätte aus der eigenen Station:** AIE-Zustände gefrierender Regen, Glätte, Schnee/Schneeregen und Reif ergeben „möglich“, wenn keine stärkere DWD-Messung/-Prognose vorliegt.
- **Priorisierte Gefahren:** Blitzeis/Glatteis, Orkanböen, Eisglätte, orkanartige Böen, Schnee, schwere Sturmböen, überfrierende Nässe, Frost, Sturmböen, Gewitter, Starkregen, Windböen, Nebel – aus amtlicher DWD-Warnung, DWD-Straßenwetter und eigener Station (Böenstufen nach DWD). Leiste über den Wetter-Meldungen, Meldung beim neuen Auftreten (ab Sturmböen), neuer Sensor `sensor.wetterstation_gefahr`.
- **Umgebung:** PRO-Option „Reichweite der Straßenmessstellen“ (5–100 km, Standard 30); weiter entfernte Messstellen werden nicht verwendet. Die Zugrichtung schaut so weit voraus wie der Beobachtungsraum.
- Bestehende Tests mit festen Standardwerten um das neue Feld ergänzt (freigegeben); neue gemeinsame Testfälle `tests/fixtures/local-evidence-cases.json`, `hazard-cases.json`.
- Passt zu WeatherRouter 1.0.7.0 (leere DWD-Antwort = Datenlücke statt trocken).
- Rückfall: 3.8.49 (`6959474`).

## 3.8.49 – 2026-12-23 · DEV
- PRO-Stempel als überlappender Bestandteil des gemeinsamen Wetterstationslogos. „powered by · WeatherRouter“ steht als gemeinsame Zeile darunter; die separate Stempelspalte entfällt.
- Originalgrafiken, About-Zugang, PRO-Diagnose und saisonale Taschenuhr bleiben erhalten.

## 3.8.48 – 2026-12-23 · DEV
- Die Signierung „wünschen Alkje & Christian“ folgt wieder der Originalanimation: ab 1. Januar, 00:00:10 Uhr, mit etwa drei Sekunden Einblendung. Der dauerhafte Dialogfuß entfällt.
- Die persönliche Live-Uhr unterstützt eigenen Zwei-Finger-Zoom und Verschieben im mobilen Dialog; die Korrektur liegt in der gemeinsam verwendeten Zoomsteuerung des Originalprojekts.

## 3.8.47 – 2026-12-23 · DEV
- Die silberne Taschenuhr springt und dreht sich als Miniatur unter dem Weather Station Premium Logo. Das antippbare Originalmotiv stammt von Christian Köhlers Silvester-Countdown.
- Ein Klick öffnet die Live-Taschenuhr in einem eigenen Dialog mit „wünschen Alkje & Christian“. Der Dialog lädt die Originalseite beim Öffnen und beendet sie beim Schließen.
- Die Miniatur berücksichtigt reduzierte Bewegung. Rückfall ist 3.8.46 (`d9e690f`).
- Die Uhr erscheint jährlich drei Tage vor dem ersten Advent und bleibt bis einschließlich 6. Januar vor den Wettereffekten sichtbar. Ab dem 27. Dezember ergänzt die eigene Feuerwerk-Engine gelegentliche kleine Einzeleffekte nahe der Miniatur.

## 3.8.46 – 2026-12-22 · DEV
- Mondfenster verwendet die originalen goldenen Schaltergrafiken in allen Qualitätsstufen. Der PRO-Stempel steht direkt neben dem Logo.
- Vier Fachkarten haben einen gemeinsamen Dialogkopf und ein responsives Layout. Straßenmesswerte und Fahrbahnmodell sind in der Rohwertansicht getrennt gruppiert.
- Das DWD-Radarmosaik folgt dem Kartenausschnitt. Präzise zeigt die scharf abgetastete Quelle, Weich ergänzt auf verfügbaren transparenten WMS-Kacheln einen Randverlauf. Aktive amtliche Warnflächen zum Standort werden mit ihrer gelieferten Geometrie dargestellt.
- Niederschlagsreihen zeigen Lücken und gemeldete Spuren. Lokales Feuchtesignal, Radarvorhersage und MOSMIX bleiben bei der Anzeige unterscheidbar.
- Rückfallstand ist 3.8.45 (`05bc7dd`).

## 3.8.45 – 2026-12-21 · DEV
- Zwei neue Sensoren für Automationen (z. B. Fenster-/Markisen-Hinweis aufs Handy):
  - `binary_sensor.wetterstation_regen_naehert_sich` – an, wenn laut Radar-Zugrichtung Regen in höchstens 60 Minuten eintrifft (Zuverlässigkeit mittel oder hoch).
  - `sensor.wetterstation_regen_ankunft` – Minuten bis Regenbeginn; Attribute Zugrichtung, Geschwindigkeit, Entfernung, Spitze, Zuverlässigkeit.
- Quelle WeatherRouter ab 1.0.6.9 (`precipitation_motion`, Python-Brücke v4), Abruf alle 5 min. Ohne WeatherRouter bleiben beide nicht verfügbar; WSP läuft unverändert.
- Rückfall: 3.8.44 (`9f16c93`).

## 3.8.44 – 2026-12-21 · DEV
- Kartenstil-Vorschaubilder: Ausschnitt etwas größer und leicht nach Süden verschoben, damit Ortsnamen (z. B. Hamburg) nicht am unteren Rand abgeschnitten werden.
- Rückfall: 3.8.43 (`c571efe`).

## 3.8.43 – 2026-12-21 · DEV
- Niederschlagsentwicklung: „Eigene Station jetzt“ zeigte „—“, weil keine optionale Regenrate-Entität zugeordnet ist (die WS90 liefert nur den kumulativen Zähler). Jetzt wird ersatzweise der von der AIE berechnete Wert genutzt (`rain_rate`, sonst 5-Minuten-Menge ×12).
- Rückfall: 3.8.42 (`df45704`).

## 3.8.42 – 2026-12-21 · DEV
- Fachkarte Regionale Wetterlage: Karte holt das Radar wie die DWD-Karte über `resolve_mosaic` (Rückfall `resolve`) und zeigt den Zugrichtungspfeil mit nächster Regenzone.
- Rückfall: 3.8.41 (`6b6dfa5`).

## 3.8.41 – 2026-12-21 · DEV
- Niederschlagsentwicklung: Fußzeile nennt fehlende Radarbilder (z. B. „· 2 Radarbilder fehlen“), damit eine kurze Kurve erklärbar ist (WeatherRouter ab 1.0.6.8 wiederholt fehlgeschlagene Bilder einmal).
- Rückfall: 3.8.40 (`ca70cea`).

## 3.8.40 – 2026-12-21 · DEV
- DWD-Karte: blauer Pfeil zeigt die Zugrichtung des Niederschlags (von stromaufwärts zum Standort), ein Punkt markiert die nächste Regenzone in Zugrichtung. Quelle: WeatherRouter `precipitation_motion` aus dem Fachkarten-Vorrat; ohne bewertbare Zugrichtung kein Pfeil.
- Rückfall: 3.8.39 (`005c144`).

## 3.8.39 – 2026-12-21 · DEV
- Korrektur zu 3.8.38: Fehler im Symbol-Ausdruck der Wetter-Meldungen behoben (ließ die Meldungsliste ausfallen). **3.8.38 nicht installieren.**
- Rückfall: 3.8.37 (`5122fae`).

## 3.8.38 – 2026-12-21 · DEV
- Wetter-Meldungen: neue Meldung „Regen nähert sich aus Südwest“ mit Entfernung, Ankunftszeit und Zuverlässigkeit, sobald die Zugrichtung (WeatherRouter ab 1.0.6.5) Regen mit mittlerer oder hoher Zuverlässigkeit ankündigt. Nur beim Übergang, kein zusätzlicher Abruf (nutzt den Fachkarten-Vorrat).
- Rückfall: 3.8.37 (`5122fae`).

## 3.8.37 – 2026-12-21 · DEV
- Niederschlagsentwicklung: Zeilen „Zugrichtung“ (z. B. „aus Südwest · 34 km/h“) und „Regen in Zugrichtung“ (z. B. „Regen 12 km südwestlich · Ankunft ca. 21:40 · Zuverlässigkeit hoch“) aus WeatherRouter `precipitation_motion` (ab 1.0.6.5, Radar bis 150 km). Ohne Daten bleibt „nicht bewertet“. Wird mit dem Fachkarten-Vorrat vorgeladen.
- Neu: `frontend/precip-motion.js` mit Test.
- Rückfall: 3.8.36 (`5fc63f5`).

## 3.8.36 – 2026-12-21 · DEV
- PRO: Beobachtungsraum jetzt 10–150 km (Regler in Schritten von 5 km, Standard bleibt 30 km). Vorbereitung für die Vorhersage aus Radarpunkten in Zugrichtung. Blitzstufen (Drittel) skalieren mit.
- Grenztests auf 150 km angepasst (freigegeben).
- Rückfall: 3.8.35 (`6144176`).

## 3.8.35 – 2026-12-20 · DEV
- DWD-Karte: vier eigene Premium-Kartenstile – Platin, Bronze (hell), Graphit, Mitternachtsblau (dunkel). Basis sind die OpenFreeMap-Karten, die Farben werden im Browser angepasst (kein eigener Kartenserver, keine Marken). Auswahl mit Live-Vorschau unter „Kartenstil · DWD-Karte“. Lädt ein Stil nicht, wird die unveränderte Basis gezeigt.
- Test der Stilliste auf 9 Stile erweitert (freigegeben).
- Rückfall: 3.8.34 (`c18862a`).

## 3.8.34 – 2026-12-20 · DEV
- DWD-Karte: Das Radarbild wird jetzt wie im GewitterRadar über WeatherRouter `resolve_mosaic` (V2, Kartenausschnitt um den Standort) angefordert; der bisherige Weg `resolve` bleibt als Rückfall. Nur https-Kachelquellen mit vollständigem Plan werden verwendet.
- Rückfall: 3.8.33 (`4772fe6`).

## 3.8.33 – 2026-12-20 · DEV
- Wetter-Meldungen: Das aufgeklappte Fenster schiebt den Inhalt darunter nach unten, statt die nächste Kachel halb zu verdecken.
- DWD-Karte: Kartenschild sitzt kleiner unten links und verdeckt keine Ortsnamen mehr oben.
- Rückfall: 3.8.32 (`e696e5f`).

## 3.8.32 – 2026-12-19 · DEV
- Diagramme der Fachkarten: Die letzte Zeitbeschriftung (z. B. „+120“, „+6h“, „+12“) wird nicht mehr am rechten Rand abgeschnitten.
- Niederschlagsentwicklung: Sehr kurzer Regen zeigt „kurz, etwa 5 min“ statt „0–10 min“.
- Passt zu WeatherRouter 1.0.6.3 (gepufferter Radar-Nowcast, Sofortantwort).
- Rückfall: 3.8.31 (`0d26d1c`).

## 3.8.31 – 2026-12-19 · DEV
- Fachkarten öffnen ohne Wartezeit: Im PRO-Modus lädt Weather Station Premium die WeatherRouter-Daten (Niederschlag, Wahrscheinlichkeit, Fahrbahnzustand und -temperatur, Radar-Nowcast) alle 5 Minuten im Hintergrund vor (nur bei sichtbarem Tab). Beim Öffnen wird sofort aus dem Vorrat angezeigt, ältere Daten (über 5 min) werden dabei im Hintergrund erneuert. Straßenwetter und Warnungen blockieren das Öffnen nicht mehr.
- Glätteentwicklung: Einstufung nutzt dieselben Stufen wie die Diagrammachse (Gering, Leicht, Mittel, Hoch, Akut); der Widerspruch „Erhöht“ neben „Keine erhöhte Glättegefahr“ ist behoben.
- Fachkarten-Überschriften passen auf schmalen Displays in eine Zeile.
- Straßenverhältnisse: Warnsymbol beim Fahrbahnzustand nur noch bei Glätte.
- Rückfall: 3.8.30 (`c47cbd7`).

## 3.8.30 – 2026-12-19 · DEV
- Fachkarte **Regionale Wetterlage**: eingebettete DWD-Karte mit Radar, Warnungen und Zusammenfassung (F4).
- Fachkarte **Niederschlagsentwicklung**: Radar-Nowcast am Standort für 120 Minuten in 5-Minuten-Schritten (DWD-Niederschlagsradar und Radarvorhersage über WeatherRouter ≥ 1.0.6.2) mit Regenbeginn als Zeitfenster, Dauer, Spitzenintensität, Menge und Entwicklung; MOSMIX bleibt als 12-h-Kontext und Rückfall ohne Nowcast (F5). Zugrichtung wird bewusst noch nicht bewertet.
- Rückfall: 3.8.29 (`1a8a703`).

# V3.8.29 DEV · Premium-Fachkarten und Radar in der DWD-Karte

Weather Station Premium by Christian Köhler. Benötigt WeatherRouter 1.0.6.1 (SWSMOS-Prognosefenster).

- **Fachkarten** (eigene Familie, die bestehende Wetterstation bleibt unverändert; im PRO-Ansichtsmenü unter „Fachkarten · DWD“): atmosphärischer Kopf, zwei Kennzahlen, Verlaufsgrafik, Detailzeilen, Quellenzeile.
  - **Straßenverhältnisse:** Fahrbahntemperatur/-zustand (Messstelle, sonst DWD-Prognose), 6-h-Verlauf der Fahrbahntemperatur mit Gefrierpunkt, eigene Station, Bewertung, Übergang über/unter 0 °C.
  - **Glätteentwicklung:** Einstufung und Tendenz, 12-h-Risikokurve aus der DWD-Fahrbahnprognose, möglicher Beginn, Höhepunkt, Faktoren, amtliche Glättewarnung, Quellenlage – Messung, Modell und Warnung getrennt.
  - **Niederschlagsentwicklung:** stündliche DWD-Modellprognose (MOSMIX) für 12 h: Beginn, Dauer, Menge, Wahrscheinlichkeit, Entwicklung, eigene Station. Ausdrücklich kein Radar-Nowcast (folgt mit WR-Bewegungsdaten).
- **DWD-Karte:** Radar-Ebene über WeatherRouter (`weather.precipitation.layer`, höchstens alle 5 min, nur bei geöffneter Karte), Umschalter „Präzise / Weich“, Bundesländergrenzen Gold und Landkreisgrenzen Bronze aus den Kartendaten, Radarzeit im Kartentitel.
- Bisherige Straßenwetter-Rohwerte bleiben als „Straßenwetter · Rohwerte“ erreichbar.

# V3.8.28 DEV · Glätte- und Straßensensoren in Home Assistant

Weather Station Premium by Christian Köhler.

- Neue Entitäten: `binary_sensor.wetterstation_glaette_moeglich`, `sensor.wetterstation_fahrbahnzustand`, `sensor.wetterstation_fahrbahntemperatur`, `sensor.wetterstation_glaette_prognose`. Gleiche Bewertung wie die Straßenmeldungen der Karte (Python-Port, gemeinsame Testfälle).
- Abruf im Hintergrund alle 15 Minuten über die WeatherRouter-Python-Brücke (ab WR 1.0.6.0), ohne offenen Browser. Ohne WeatherRouter oder ohne Straßendaten: nicht verfügbar, sonst keine Auswirkung.
- Dokumentiert in `frontend/beispiel.yaml`.

# V3.8.27 DEV · Straßenmeldungen (Glätte)

Weather Station Premium by Christian Köhler.

- **Glättebewertung** aus DWD-Straßenmessstelle (Fahrbahnzustand, Fahrbahntemperatur), DWD-Fahrbahnprognose (SWSMOS, bis 6 h) und eigener Station (Temperatur, Taupunkt, Regenrate, Regen-/Oberflächennässe). Stufen: gemessen (Eis/Glatteis, Schnee, Reif) > vorhergesagt > möglich (überfrierende Nässe, Blitzeis, Reif bei Fahrbahn unter 0 °C) > keine. Gemessenes wird nie aus Prognose oder lokalen Werten abgeleitet; Straßenmessungen älter als 60 min zählen nicht.
- **Straßenmeldungen** im Wetter-Meldungen-Drop-down (❄, Kennzeichnung Beobachtung/Prognose/Einschätzung, mit Messstelle und Entfernung), nur bei Wechsel. Ohne Straßenmessung und Prognose keine „keine Glätte“-Aussage.
- Straßenwerte werden in DWD-Ansichten mit PRO höchstens alle 15 Minuten über den vorhandenen Straßenwetter-Abruf geholt.
- DWD-Karte: Quellenangabe startet eingeklappt.

# V3.8.26 DEV · DWD-Karte mobil ein- und ausklappbar

Weather Station Premium by Christian Köhler.

- In schmalen Karten steht über der DWD-Karte eine Zeile „DWD-Karte“ mit Chevron zum Ein- und Ausklappen. Zugeklappt wird die Karte entladen (kein Kartenabruf); der Zustand wird pro Browser gemerkt (Standard: offen). Ab 900 px Kartenbreite ohne Schalter, Karte immer neben der Liste.

# V3.8.25 DEV · DWD-Karte auch mobil

Weather Station Premium by Christian Köhler.

- Die DWD-Karte erscheint jetzt auch in schmalen Karten (Handy): im geöffneten Wetter-Meldungen-Drop-down unter der Meldungsliste (230 px hoch, Liste darüber scrollbar). Ab 900 px Kartenbreite unverändert rechts neben der Liste.

# V3.8.24 DEV · DWD-Karte in den Wetter-Meldungen

Weather Station Premium by Christian Köhler.

- **DWD-Karte** (DWD-005 Stufe 2, erster Teil) im bisherigen Platzhalter rechts im Wetter-Meldungen-Drop-down (ab 900 px Kartenbreite): MapLibre GL 6.6.0, mitgeliefert und erst beim Öffnen geladen, mit OpenFreeMap-Vektorstilen wie im GewitterRadar-MapLibre-Labor V0.90. Darauf Beobachtungsraum (Gold) mit Stufenringen (Bronze), HA-Standort und nächster Blitz. Radar und Verwaltungsgrenzen folgen über WeatherRouter. Ohne WebGL oder Netz: „Karte zurzeit nicht verfügbar“, sonst keine Auswirkung.
- **Kartenstil** in den Einstellungen mit Vorschaubildern am HA-Standort: Hell (Positron, Standard), Farbig (Liberty), Kräftig (Bright), Dunkel (Dark), Nachtblau (Fiord). Speicherung pro Browser.
- Lizenzhinweise MapLibre/OpenFreeMap/OpenStreetMap in THIRD_PARTY_NOTICES; Quellenangabe in der Karte.

# V3.8.23 DEV · Ansichtsmenü im PRO-Modus

Weather Station Premium by Christian Köhler.

- Ansichtsmenü nach ENTSCHEIDUNGEN §6.3: im PRO-Modus nur die DWD-Ansichten mit „DWD · Wetterübersicht“ und „Straßenwetter · DWD“; ohne WeatherRouter nur die Standardansichten. Die gerade gewählte Ansicht bleibt immer im Menü. Standardansichten sind im PRO-Modus über den Umschalter „DWD / Standard“ erreichbar.

# V3.8.22 DEV · PRO-Einstellungen: Beobachtungsraum und Blitzquelle

Weather Station Premium by Christian Köhler.

- Neuer Punkt in den Integrationsoptionen: **„PRO: Beobachtungsraum und Blitzquelle“**. Beobachtungsraum 10–100 km (Schieberegler, Standard 30 km), Blitzquelle „Automatisch“ (Standard, lokale Blitzerkennung bevorzugt), „Nur lokale Blitzerkennung“ oder „Nur WeatherRouter“. Gespeichert im Abschnitt `pro` der nativen Konfiguration, geprüft in Integration und Karte; ältere Konfigurationen ohne `pro` gelten unverändert mit 30 km / automatisch.
- Wetter-Meldungen nutzen die gespeicherten Werte (Meldungsstufen in Dritteln des Beobachtungsraums).
- Quellenzeile neutral: „Lokale Blitzerkennung (Home Assistant)“ statt fest „Blitzortung“.
- Dokumentiert in `frontend/beispiel.yaml`.

# V3.8.21 DEV · Wetter-Meldungen (Gewitter)

Weather Station Premium by Christian Köhler.

- **Wetter-Meldungen** in den DWD-Ansichten (nur im PRO-Modus): Drop-down unter „Amtliche Wetterwarnungen“ mit Zähler neuer Meldungen, neueste oben, als Ebene ohne Verschieben der Kacheln. Meldungen nur bei echter Änderung: Gewitter beginnt, rückt näher, entfernt sich, wechselt die Richtung, endet. Stufen in Dritteln des Beobachtungsraums (30/20/10 km) mit Hysterese, Ablauf nach 3 h, nur für die laufende Kartensitzung.
- **Blitzquelle:** die lokalen Rollen „Blitzentfernung“/„Blitzazimut“ (z. B. Blitzortung) werden bevorzugt; WeatherRouter (`weather.lightning.observed.*`) nur als Rückfall, höchstens alle 2 Minuten.
- **DWD-Karte (Platzhalter):** in breiten Karten (ab 900 px) rechts neben der Liste reserviert für DWD-005 Stufe 2.
- Noch fest: Beobachtungsraum 30 km, Blitzquelle „automatisch“. Die Einstellungen folgen in den Integrationsoptionen (Schlachtplan S9).

# V3.8.20 DEV · PRO-Stempel im GewitterRadar-Look

Weather Station Premium by Christian Köhler.

- Der PRO-Stempel ist jetzt Christians Stempel aus GewitterRadar, bewusst mit dem unvollständigen, gestempelten Look des Originals (`assets/wsp-pro-stamp.webp`). Schmal und im Querformat am Bandende der Wortmarke, ab 1100 px Kartenbreite daneben mit „powered by · WeatherRouter“.
- Sonst keine Änderung gegenüber 3.8.19.

# V3.8.19 DEV · PRO-Modus mit WeatherRouter

Weather Station Premium by Christian Köhler.

- **PRO-Stempel:** erscheint nur, solange ein betriebsbereiter WeatherRouter mindestens eine von WSP genutzte DWD-Fähigkeit liefert (auch ein Warnfeed ohne Warnungen). Kurze Aussetzer werden 90 s überbrückt; fehlt WeatherRouter, endet PRO sofort. Antippen öffnet die PRO-Diagnose. Keine eigene Abfrage, keine eigene Edition.
- **Umschalter „DWD / Standard“** in der Statuszeile der Steuerleiste, nur im PRO-Modus und nur bei Ansichten mit Gegenstück. Kacheln und Aufteilung unverändert.
- **Ansichtstausch:** Beim Start von PRO wechselt eine Standardansicht zu ihrem DWD-Gegenstück, außer für diese Ansicht wurde „Standard“ gewählt (je Ansicht im Browser gemerkt). Ohne WeatherRouter fällt eine DWD-Ansicht auf die Standardansicht zurück.
- Standort-ID `home` intern vorbereitet (Mehrfachstandorte später), ohne sichtbare Änderung.

# V3.8.18 DEV · Premium-Diagnose-Cockpit

- Statusring, vier Statuskacheln und getrennte Fortschrittsanzeigen für Schnittstellen, Diagnoseschritte und Prüfgruppen.
- Die Fachprüfung übernimmt den belegten DWD-Warnstatus. Einschränkungen anderer Router-Quellen bleiben im Detail und im JSON sichtbar.
- Lokaler JSON-Download und Kopieren verwenden denselben Bericht. Bei fehlendem Clipboard-Zugriff kann der vollständige Text manuell ausgewählt werden.

# V3.7.13 DEV · WebKit-Layout und abgeschlossene Karussellbewegungen

Weather Station Premium by Christian Köhler.

- **One-Pager:** Instrumente und Himmelsfeld behalten im angepassten Grid ihre volle Zeilenhöhe, auch wenn WebKit beim SVG-Austausch die automatische Füllhöhe verliert.
- **Karussell:** Abgeschlossene FLIP-Bewegungen werden ausdrücklich entfernt; Feder, Bewegungsdauer, reduzierte Bewegung und Wetterwörter bleiben erhalten. Die geschützte Änderung ist als exaktes Gate-Paar dokumentiert.
- **Prüfung:** Mondfenster und Solar-Nachführung werden mit dem rAF-Vergleichsstand und beiden aktuellen Engines geprüft. Ausgeführte Ergebnisse und Freigabestand stehen in `docs/V3.7.13-WEBKIT-TESTREPORT.md`.
- Versions-/Cache-Marker 3.7.13; Frontend und installierte Runtime bytegleich. Keine neuen YAML-Optionen oder PKG-Änderung.

# V3.7.12 DEV · „möglich“ mit Regel statt überall

- **„möglich“ nur noch gezielt:** erlaubt ausschließlich in „Nebel möglich“, „Reif möglich“, „Bodenfrost möglich“, „Schnee möglich“, „Schneeregen möglich“ und „Glätte möglich“ – und nur in der untersten Stufe, solange die Messung unklar ist.
- **Höchstens eines im Karussell:** Nur ein Icon sagt „möglich“ (Gefahren zuerst, dann Karussell-Reihenfolge); bei mehr als drei Icons ist ein zweites erlaubt, aber nur an jedem zweiten Tag. Alle anderen zeigen ihr klares Wort (Trübe Luft, Bodenfrost, Winterluft, Nasskalt, Rutschige Stellen …).
- **Reif:** „Bodenfrost“ statt „Kalter Boden“.
- **Nebel mit Messwert-Untergrenze:** Ab 98 % Luftfeuchte und ≤ 0,5 K Taupunktabstand mindestens „Neblig“ (Nebel zieht auf, Neblig-trüb, Milchglas) – unabhängig von der AIE-Nebelstufe, nie „Nebel möglich“.
- Wort-Test: erlaubte „möglich“-Begriffe, höchstens eins bis drei Icons / zwei darüber, Nebel-Untergrenze (36 Prüfungen).

# V3.7.11 DEV · Klare Wetterwörter ohne „möglich“, Lichtphase ohne Flackern

- **Keine Absicherungswörter mehr:** Der Sprachkatalog sagt nie mehr „möglich“, „wahrscheinlich“, „vermutlich“ oder „Neigung“. Die erste Stufe beschreibt, was gemessen wird; Gefahren sind klare Warnungen:
  Feuchte Luft (statt Tau möglich) · Trübe Luft (statt Nebel möglich) · Leicht diesig (statt Dunst möglich) · Kalter Boden (statt Reif möglich) · Winterluft (statt Schnee möglich) · Nasskalt (statt Schneeregen möglich) · Vorsicht, rutschig (statt Glätte möglich) · Spiegelglatt / Vorsicht, Glatteis · Vorsicht, Blitzeis · Vorsicht, Eisregen.
- Wort-Test prüft den ganzen Katalog: kein Absicherungswort in irgendeinem angezeigten Wort.
- **Lichtphase:** Die Astronomie-Zeile übernimmt das Wort der Wetter-Icons vor dem nächsten Bildaufbau statt einen Frame später – kein kurzes Aufblitzen des Fachbegriffs mehr, auch nicht in Safari (WebKit-Befund `solar-dawn` aus CI 48898930148).
- Noch offen (zweiter Schritt): Grundnamen im geschützten Wetterkatalog (z. B. in Erklärtexten und Wetterjournal).

# V3.7.10 DEV · Wetter-Karussell: Namen immer mit Platz für zwei Zeilen

- **Kein Springen mehr:** Jeder Name über einem Wetter-Icon reserviert Platz für zwei Zeilen. Wechselt ein Tageswort zwischen ein- und zweizeiliger Darstellung (z. B. „Nebel / zieht auf“), bleiben Icons und Kopfzeile stehen. Kurze Namen stehen mittig in diesem Platz.
- **Safari/iPad:** Die Breitenmessung der Namen rechnet mit 3 % + 1 px Reserve, weil WebKit Text etwas breiter setzt als gemessen; benachbarte Namen überlappen nicht mehr.
- Behebt die WebKit-Befunde aus CI 48871069027 (One-Pager nach Rückkehr aus einem Instrument anders hoch, Namen überlappend), die an Tagen mit langen Tageswörtern auftraten.

# V3.7.9 DEV · Karussell-Prüfung kennt zweizeilige Tageswörter

- Keine sichtbare Änderung. Seit V3.7.2 darf ein Tageswort im Karussell bewusst zweizeilig stehen (z. B. „Nebel / zieht auf“). Die Layoutprüfung aus V3.5.1 verlangte immer eine Zeile und schlug an Tagen mit langen Wörtern fehl (CI 48856168426). Mit Freigabe des Betreibers: Namen im Zweizeilen-Modus dürfen höchstens zwei Zeilen haben; alle anderen bleiben einzeilig, Abschneiden und Überlappen bleiben verboten.

# V3.7.8 DEV · Schutz-Gate: Änderungen aus 3.7.6/3.7.7 sauber eingetragen

- Keine sichtbare Änderung gegenüber 3.7.7. Das CSS für Verfügbarkeit, Wertekacheln und Einstellungsreiter liegt jetzt in `glass-window.js` (Betreiber-CSS), `views.js` und `menu-elegance.js` sind wieder unverändert.
- Die zwei Logik-Änderungen (Logobreite beim Öffnen des Menüs, Verfügbarkeitstext) sind als exakte Paare im Schutz-Gate eingetragen (`tools/v351-exact-pairs.json`, `tools/test-v350.py`); das Gate bleibt sonst unverändert streng.
- Behoben: QA-Lauf 48853153992 brach im Gate ab, weil diese Änderungen nicht eingetragen waren.

# V3.7.7 DEV · Verfügbarkeit: Kurzform nur im Hochformat

- „16/16 ✓“ nur bei schmaler Karte (Handy hoch, bis 620 px); im Querformat, auf Tablet und Desktop wieder „● 16/16 verfügbar“. Rechtsbündig in beiden Fällen.

# V3.7.6 DEV · Mobile Feinschliff: Mondfenster, Logo, Verfügbarkeit, Wertekacheln, Reiter

- **Mondfenster (Auge aus):** Die Scheibe wird blickdicht dunkelblau; Silberrahmen, Glanz und Sterne bleiben, Weichzeichner und Durchsicht entfallen. Wettereffekte bleiben wie bisher draußen. Auge an = Glas wie bisher (bisher blieb das Fenster in beiden Stellungen glasig).
- **Logo „Weather Station“ auf dem Handy:** behält beim Öffnen des Steuerungsmenüs die Größe des geschlossenen Menüs (wuchs bisher um rund 45 %).
- **Verfügbarkeit:** Kurzform „16/16“ mit grünem Häkchen (bei fehlenden Entitäten „15/16“ mit gelbem Punkt), immer rechtsbündig; ab ca. 390 px Breite in einer Zeile mit Kondensator, Batterie und Empfang. Das Wort „verfügbar“ bleibt für Screenreader erhalten.
- **Untere Wertekacheln auf dem Handy:** in Clean, Climate, Wind, Rain und Astronomy wie in Ambient – Icon oben, Name und Wert zentriert. Tablet und Desktop unverändert.
- **Einstellungsdialog:** Reiter Aktuell · Analyse · Wetterjournal · Einstellungen zentriert; beim Wischen bleibt der erste Reiter erreichbar.

# V3.7.5 DEV · Portable Demo: Einstellungsmenü wieder vollständig

- Behoben (seit V3.7.1): In der portablen Einzeldatei-Demo fehlten die Funktionen für „Astronomische Hinweise“; das Einstellungsmenü brach dort still ab und zeigte die Einrichtung (CI 48615975463, `test-v350-demo.py`). Das Demo-Bauskript reicht sie jetzt weiter; alle Importe der gebündelten Module wurden gegen die Bündelliste geprüft – es fehlten genau diese zwei.
- Keine Änderung an Karte, Integration oder Verhalten im installierten Zustand.

# V3.7.4 DEV · Silvester-Feuerwerk live

- **Feuerwerk über die ganze Karte:** An Silvester läuft das Feuerwerk dort, wo auch Regen und Schnee erscheinen – auf dem Handy über die volle Kartenlänge. Neue Bomben starten bevorzugt im sichtbaren Bereich; die Welt hängt an der Karte, eine Kugel scrollt mit. Die Ebene liegt direkt unter dem Wetterglas und übernimmt dessen Maske: „Wetterglas-Überdeckung“, „Räumliche Wetterdarstellung“ und das Mondfenster gelten unverändert.
- **Dramaturgie:** 31.12. tagsüber selten, zur Dunkelheit mehr, ab 21 Uhr durchgehend, ab 23:30 deutlich mehr, letzte fünf Minuten immer mehr, Höhepunkt um Mitternacht, Ausklang bis zum Morgen des 01.01. Wind der WS90 treibt Rauch und Funken.
- **Schalter „Feuerwerk live“** (Standard: an) in der Kategorie Silvester der Effekt-Vorschau.
- **Live-Test:** „Live-Test 21:00 / 23:55 / 00:00“ stellt eine simulierte Silvester-Uhrzeit ein und schließt die Vorschau, damit das Feuerwerk auf der ganzen Karte verprobt werden kann; „Test beenden“ oder nach 20 Minuten automatisch zurück zur echten Uhrzeit.
- Sparsam: außerhalb von Silvester nur eine Datumsprüfung (Engine wird nicht geladen); nur der sichtbare Ausschnitt wird gezeichnet; bei geöffneter Effekt-Vorschau pausiert das Live-Feuerwerk (immer nur eine Engine).
- Tests: Effekt-Suite um das Live-Feuerwerk erweitert (nur an Silvester, gleiche Maske und Ebene wie das Wetterglas, keine Klicks, Schalter aus).
- Behoben (seit V3.7.2): Die portable Einzeldatei-Demo enthielt das Sprachsystem nicht und startete nicht (CI 48601865592, „EXTRA_STATES is not defined“). Chevron- und Info-Grafik der Effekt-Vorschau sind dort jetzt eingebettet; das Feuerwerk selbst braucht die installierten Moduldateien und steht in der Einzeldatei-Demo nicht zur Verfügung.

# V3.7.3 DEV · Effekt-Vorschau neu geordnet

- **Vorschaubild steht fest:** Auf Desktop und iPad quer bleibt das Vorschaubild links stehen, auf Handy und iPad hoch oben. Nur die Bedienung scrollt, jede Auswahl ist sofort im Bild zu sehen.
- **Kategorien mit Chevron:** Wetter · Himmel · Gimmicks · Silvester · Darstellung, jeweils mit dem silbernen Premium-Chevron ein- und ausklappbar. Untergruppen (Feinregler, Sternschnuppen, Finsternisse, Kometen, Himmelslichter, Mond/Planeten/Satelliten, Diagnose) klappen genauso. Beim ersten Öffnen ist nur „Wetter“ offen; danach merkt sich die Vorschau die offenen Bereiche.
- **Neue Kategorie „Silvester“:** das Feuerwerk als simulierte Vorschau im feststehenden Vorschaubild – acht Programme (Grand Show bis Mega-Bombardement), „Finale ▸“, „Ab 23:59“ (Silvester-Dramaturgie bis Mitternacht), Einzeleffekte zum Zünden und „Stopp“. Die Engine (`fireworks/`) lädt erst beim ersten Klick, zeichnet transparent unter der Beschriftung und fängt keine Klicks ab. Kein Live-Kalender (folgt nach gesonderter Freigabe).
- **Erklärtexte hinter dem Info-i:** Hinweise zur Vorschau, zur Überdeckung und zu den Himmelsereignissen liegen hinter einem kleinen goldenen Info-i (gleiche Grafik, kleiner).
- Inhalte und Funktionen unverändert: alle Knöpfe, Regler, Live-Schalter und Einstellungen sind dieselben, nur neu angeordnet. Die Kartendatei bleibt bis auf Versionsmarker unverändert.
- CI: Der Wort-Test rechnet fest in der Zeitzone seines Referenzorts (Europe/Berlin); bisher scheiterte er auf dem UTC-Runner (CI 48559703680).
- Test-Korrektur (freigegeben): „Mond unter dem Horizont“ prüft direkt nach dem Setzen auf −20°; bisher entschied die echte Mondposition zum Testzeitpunkt über das Ergebnis.
- Tests: Effekt-Suite um Kategorien, feststehendes Bild, gemerkte Bereiche und das Feuerwerk erweitert (bestehende Prüfungen unverändert); Gate erlaubt genau die elf neuen `fireworks/`-Module.

# V3.7.2 DEV · Sprachsystem: menschliche Wetterbegriffe, Leitspruch und Lichtphase

- **Wetterbegriffe folgen der Messung:** Statt immer „… möglich“ richtet sich das Wort nach der Eindeutigkeit der Werte („Tau möglich“ → „Taubildung“ → „Taunass“; „Nebel möglich“ → „Nebelwand“). Gemessenes (Regen, Wind, Temperatur, Blitz) sagt nie „möglich“. Je Stufe gibt es mehrere Begriffe; gewürfelt wird einmal pro Tag, alle Ansichten und Geräte zeigen dasselbe Wort.
- **Leitspruch über dem Karussell:** eine schmale, feste Zeile in Platin-Silber (kursiv) für lockere Sprüche („Flip-Flop-Wetter!“, „Das meiste fällt daneben“) und Anlässe („Endlich Freitag!“, „Weiße Weihnachten!“, „HAPPY NEW YEAR!“, bundeseinheitliche Feiertage). **Warnungen** („Achtung, Sturm!“, „Glätte wahrscheinlich!“) stehen dort in Bernstein und haben Vorrang. Die Zeile ist immer reserviert, die Titelleiste springt nicht.
- **Namen an den Icons:** schlichte Begriffe; passt ein Begriff nicht luftig, erscheint seine Kurzform (mit Hysterese). Namen gefährlicher Lagen in Bernstein.
- **Lichtphase:** Kopfzeile und Astronomie nutzen dieselbe Bestimmung aus Sonnenhöhe, Richtung und Messung: Sonnenaufgang/-untergang, Morgen-/Abenddämmerung (0° bis −6°), Erstes Morgenlicht/Einbrechende Nacht (−6° bis −12°), Nacht (unter −12°). Fachbegriff, Sonnenhöhe und Messung stehen im Tooltip der Astronomie-Zeile.
- **Neue Zustände (Backend, additiv):** Sommertag (25 bis unter 30 °C, nicht schwül), Schwül (Taupunkt ab 16 °C), Böig (Böen ab 30 km/h und ≥ 18 km/h über dem Mittel), UV erhöht (UV-Index ab 3, WHO-Stufen). Bestehende Kennungen, Entitäten und Automationen bleiben unverändert; die neuen Zustände sind wie alle anderen ausblendbar.
- **Einstellung „Lockere Sprüche“** (Standard: An) neben „Gläserne Instrumente“ und „Astronomische Hinweise“. Bei „Aus“ bleiben Wetterbegriffe und Warnungen.
- Behoben: Beim Abgleich der Wetter-Icons wurden geänderte Namensattribute nicht übernommen.
- Tests: Logik `tools/test-v372-words.mjs` (32), Layout-Suite erweitert (33), HA-Test für die neuen Zustände (18 gesamt). Diagnosewerte im Karussell-Test (Kriterium unverändert) für den WebKit-Befund aus CI 48519008459.

# V3.7.1 DEV · Darstellung und Zurücksetzen (erster Wurf V3.7)

- **Wetterzustände:** Bei genau zwei Zuständen stehen beide nebeneinander, der Hauptzustand deutlich größer. Das Karussell beginnt erst ab drei Zuständen; keine Pfeile bei zwei.
- **Windrichtung (NNO, WSW …):** dieselbe gealterte Gold-Serifenschrift wie „Windstill“/„Leiser Zug“, Großbuchstaben bleiben.
- **Statistikblöcke (Übersicht und Detail, alle Ansichten):** zentriert. Minimum/Maximum/Ø Tag/Ø Nacht stehen in einer Zeile, wenn sie passen, sonst zentriert 2 × 2; das Verhalten ergibt sich je Breite (Handy, iPad, Desktop). Die gesparte Höhe bekommt der Verlauf.
- **Außenklima (Klima-Ansicht):** Taupunkt, Luftfeuchte und Taupunktabstand größer und näher an der Skala; im Digital-Modus zentrierte Spalten mit Beschriftung darüber.
- **Kleine Kacheln:** Eine allein stehende letzte Kachel (bzw. eine unvollständige letzte Reihe) wird zentriert; Wert und Einheit brechen nicht mehr um.
- **Einstellungen:** „Astronomische Hinweise“ An/Aus neben „Gläserne Instrumente“ (Desktop/iPad zwei Spalten, Handy untereinander), Erklärungen zentriert darunter; auch der Erklärtext der „Wetter-Icon-Größe“ steht jetzt unter den Knöpfen. Der Schalter nutzt dieselbe Einstellung wie „Himmelsereignisse live“.
- **Zurücksetzen aufgeräumt:** In den HA-Integrationsoptionen heißen die Punkte jetzt „Einrichtung erneut durchlaufen“, „Sensorzuordnung zurücksetzen …“ und „Letzte Zuordnung wiederherstellen …“ (am Ende des Menüs, mit Erklärung). Dieselben Funktionen stehen im Zahnrad unter „Sicherung & Verwaltung → Zurücksetzen“. Beides erzeugt zuerst einen prüfbaren Entwurf; erst die Bestätigung übernimmt ihn, und der vorherige Stand wird dabei automatisch gesichert. Verlauf, Entitäts-IDs und Einstellungen bleiben erhalten. „Wiederherstellen“ ist gesperrt, solange keine Sicherung existiert.
- Tests: neue Suite `tools/test-v370-layout.py` (24 Prüfungen), neuer HA-Test für Menü, Sicherung und Identitätserhalt; der Karussell-Kantentest läuft jetzt mit drei Zuständen, für zwei Zustände prüft ein neuer Test das Nebeneinander.

# V3.7.0 DEV · Neuer Entwicklungszweig develop/v3.7

- Start der Version 3.7 auf dem eigenen Zweig `develop/v3.7`, abgezweigt von V3.6.20 DEV (`a21dc68`). Der Zweig `develop/v3.6` bleibt unverändert.
- DRA: als Installationszweig `develop/v3.7` eintragen. Die DEV-Pipeline läuft ab jetzt auf diesem Zweig.
- Funktional identisch mit V3.6.20; die geplanten Änderungen folgen in den nächsten Iterationen.

# V3.6.20 DEV · Statistik-Layout folgt spät eintreffenden Verlaufsdaten

- **Detailansicht (v. a. iPad/iPhone):** Statistikwerte und Verlauf werden erst gefüllt, wenn die Verlaufsdaten eintreffen. Kam das nach der letzten Kartenaktualisierung, blieb die Statistik zweizeilig und der Verlauf ohne Zusatzhöhe. Jetzt beobachtet die Ansicht Statistik und Verlauf und passt sich bei neuen Inhalten selbst an.
- Alle Verbesserungen aus V3.6.16–3.6.19 bleiben erhalten.

# V3.6.19 DEV · Statistik einzeilig auch auf iPad/iPhone

- **Detailansicht unter WebKit (iPad/iPhone):** Die vier Statistikwerte blieben dort zweizeilig, und der Verlauf bekam die gesparte Höhe nicht. Für die Sichtbarkeit der Werte wurde eine Layout-Eigenschaft (`offsetParent`) gelesen, die unter WebKit in dieser Ansicht leer war. Jetzt zählt der berechnete Stil. Ist die Ansicht beim ersten Aufbau noch nicht vermessen, wird im nächsten Bild erneut geprüft.
- Verlauf-Chevron (V3.6.18) und Karussell-Fix (V3.6.17) bleiben erhalten.

# V3.6.18 DEV · Verlauf-Chevron bleibt nach dem Laden der Verlaufsdaten erhalten

- **Ursache des WebKit-CI-Fehlers (V3.6.16/3.6.17):** Der Chevron zum Vergrößern des Verlaufs saß im Verlaufsbereich selbst. Sobald die Verlaufsdaten eintreffen oder der Zeitraum wechselt, zeichnet die Karte diesen Bereich neu. Sie vergleicht dabei den Inhalt mit ihrem eigenen Markup, und der zusätzliche Chevron machte beide verschieden. Dadurch wurde der Bereich neu geschrieben und der Chevron entfernt, bis zur nächsten Sensoraktualisierung. Unter WebKit (iPad/iPhone) kamen die Daten nach der letzten Aktualisierung an, deshalb erschien der Chevron dort nie. Auf jedem Gerät verschwand er außerdem nach einem Zeitraumwechsel kurz.
- **Jetzt:** Der Chevron steht neben dem Verlauf und liegt nur optisch über dessen rechter unterer Ecke. Er übersteht jedes Neuzeichnen. Optik und Funktion sind unverändert; der Karussell-Fix aus V3.6.17 bleibt erhalten.

# V3.6.17 DEV · Karussell mit zwei Zuständen ohne Flackern am Rand

- **Karussell (zwei Wetterzustände, z. B. „Tau möglich“ und „Dunkelheit“):** Das seitliche Icon lag in Ruhe genau auf der Nahtstelle des Rings, an der Icons die Seite wechseln und ausgeblendet werden. Beim leichten Nachfedern sprang es deshalb zwischen links und rechts hin und her und blinkte, besonders sichtbar auf Android. Bei zwei Zuständen liegt die Nahtstelle jetzt auf dem leeren rechten Platz. Beim Drehen blendet nur noch das Icon, das die Seite wechselt, einmal aus und wieder ein; in Ruhe ist alles ruhig. Ab drei Zuständen unverändert.
- **Verlauf vergrößern (WebKit/iPad):** Der Chevron erscheint auch dann zuverlässig, wenn die Detailansicht beim ersten Aufbau noch nicht vermessen ist.

# V3.6.16 DEV · Ruhige Wind-Kachel, Statistik in einer Zeile, größerer Verlauf auf Wunsch

- **Wind:** Wechselt der Wind zwischen Windstille und Wind (oder ändern sich Geschwindigkeit und Richtung), bleibt der Kompass gleich groß. Vorher passte sich die Wertespalte dem Text an, der Kompass wurde schmaler und die ganze Karte ein paar Pixel niedriger. Die Ansicht ruckte, und der Wassertropfen-Effekt baute sich mit neuem Muster auf. Die Windwerte haben jetzt eine feste Breite für den längsten Fall („88,8 km/h · WSW“).
- **Glas-Effekt:** Kleine Größenänderungen behalten Tropfenmuster, Sterne und Nebelstruktur; neu aufgebaut wird nur bei echter Größen- oder Auflösungsänderung.
- **Detailansichten:** Minimum, Maximum, Ø Tag und Ø Nacht stehen in einer Zeile (auf sehr schmalen Karten 2 × 2). Die gesparte Höhe bekommt der Verlauf.
- **Verlauf vergrößern:** Rechts über der letzten Uhrzeit sitzt der goldene Chevron aus dem Karussell. Ein Tipp lässt den Verlauf zusätzlich die freie Fläche neben dem aktuellen Wert nutzen; ein zweiter Tipp schaltet zurück. Die Wahl wird pro Browser gespeichert. Das gilt bei Temperatur, Luftdruck, Helligkeit und Niederschlag; bei Wind und Außenklima steht zwischen Wert und Verlauf ein Knopf, dort bleibt es wie bisher.

# V3.6.15 DEV · Karussell: Federbewegung auch bei langsamen Bildern in Echtzeit

- Die Federbewegung des Wetterkarussells rechnete pro Bild höchstens 0,1 s Zeit. Bei sehr langsamen Bildern (z. B. WebKit unter Last, rund 200 ms pro Bild) lief sie deshalb nur halb so schnell und brauchte über 3 s bis zum Stillstand. Jetzt zählt pro Bild bis zu 0,25 s, die Bewegung bleibt in Echtzeit. Bei normalen 16–33 ms pro Bild ändert sich nichts. Optik und Funktion sind sonst unverändert gegenüber V3.6.14.

# V3.6.14 DEV · Blitzortung: „deaktiviert“ in Schritt 4 war ein falscher Statustext

- **Ursache:** Die Prüfseite (Schritt 4/4) verlangte für „Gewitter“ einen aktuellen Messwert der Blitzentfernung. Blitzortung meldet Entfernung und Azimut bis zum ersten Blitz als `unknown`, deshalb stand dort „Keine bestätigbaren Ereignisdaten / deaktiviert: Blitzentfernung“. Die Gewittererkennung selbst war nicht deaktiviert: Das Backend war mit Zuordnung und Aktivierung bereits scharf geschaltet (Status „no_event“).
- **Jetzt:** Zuordnung, vorhandene Entität, erreichbare Quelle und Aktivierung werden getrennt bewertet. Ohne Blitzdaten heißt es „Bereit – wartet auf Blitzdaten“. Die Zeile wertet sich beim Anhaken der Aktivierung und bei eintreffenden Daten sofort neu aus.
- `unknown` wird nie als 0 km gewertet. „Vorübergehend nicht verfügbar“ (`unavailable`) und „Entität fehlt in HA“ werden getrennt gemeldet, auch im AIE-Detail.
- Zuordnungen, Radius, Nachlaufzeit und Einstellungen bleiben unverändert. Abweichende Blitzortung-Standorte funktionieren wie bisher.

# V3.6.13 DEV · One-Pager: größerer Kompass rechts, kräftige Außenklima-Werte

- **Wind (One-Pager):** Die Windwerte stehen jetzt links, der Kompass rechts. Der Kompass ist in jeder Größenstufe 25 % größer. Auf sehr schmalen Kacheln bleibt die gestapelte Anordnung.
- **Außenklima (One-Pager):** Taupunkt, relative Feuchte und Taupunktabstand sind so groß wie die Werte von Luftdruck, Helligkeit und Niederschlag; Einheiten klein daneben (auch „K“).

# V3.6.12 DEV · Einrichtungsassistent: Befunde der PROD-Abnahme behoben

- **Technische Diagnose** zeigt im Assistenten einen eigenen Bereich mit Backend, Frontend, Entitäten, Revision und gespeicherter Station; der Entwurf bleibt erhalten.
- **Geräteauswahl:** Erkannte Wetterstationen stehen zuerst, dann weitere geeignete Geräte. Telefone und andere HA-Geräte erscheinen nur über „Alle“. Der Gerätename auf der Schaltfläche wechselt sofort.
- **Herkunft:** „Manuell zugeordnet“ erscheint nur noch bei echter manueller Wahl. Übernommene Altzuordnungen heißen „Herkunft unbekannt“, Änderungen „Entwurf, noch nicht bestätigt“.
- **Blitzortung:** Der Zähler mit der Einheit ↯ ist wählbar. Für jeden Standort gibt es „Standort übernehmen“ (Entfernung, Zähler, Azimut gemeinsam). Einzelne Rollen bleiben manuell änderbar und werden nie still überschrieben.
- **Auswahllisten:** Zeilenlayout zentral gegen Überlagerung abgesichert; Optik unverändert.
- **Innenraum:** Gerätetemperaturen und Statistik-/Trendsensoren sind ausgeblendet und lassen sich einblenden. Wetterdienste sind bei Luftqualität als regionale Daten gekennzeichnet.
- **Innentaupunkt:** Wird aus Innentemperatur und -feuchte berechnet (Magnus, wie außen); ein gemessener Sensor hat Vorrang.
- **DWD-Straßenwetter:** Nur Machbarkeitsprüfung (Phase A), noch keine Funktion. Siehe docs/handoffs/2026-12-09-PROD-SETUP-WIZARD-RESULT-V3.6.12.md.

# V3.6.11 DEV · Außenklima: Werte in einer Zeile, Historie nur wo sinnvoll

- **Digital/Historie:** In Ansichten, die das Diagramm ohnehin immer zeigen (z. B. Master), sahen „Historie“ und „Digital“ gleich aus. Dort entfällt der Historie-Schritt: Digital → Edelstahl → Bronze. Wo das Diagramm sonst verborgen ist (z. B. Klar), bleibt er erhalten.
- **Edelstahl/Bronze:** Die relative Luftfeuchtigkeit steht nicht mehr über der Skala, sondern zwischen Taupunkt und Taupunktabstand. Alle drei Beschriftungen stehen über ihren Werten, Werte zentriert darunter. Bei schmalen Kacheln heißen sie „Rel. Feuchte“ und „ΔT“.

# V3.6.10 DEV · Platin-Marker, Feinskala, Edelstahl zurück

- **Außenklima-Instrument:** Ein Tipp schaltet weiter: Digital → Edelstahl → Bronze → Historie. Ein Doppeltipp auf das Spektrum wechselt den Marker zwischen **Lupen-Läufer** und **Doppelzeiger**. Der Lupen-Läufer ist ein Platinring mit Glaslinse, feiner 1-%-Skala und dem Messwert im Glas. Der Doppelzeiger hat zwei facettierte Platin-Spitzen, einen Lichtstrich und ein Wertschild. Rahmen und Marker werden pro Browser und Karte gespeichert.
- **Feinskala:** Die Röhre trägt eine eingravierte Skala mit Strichen alle 2/5/10 % und winzigen Ziffern alle 10 %.
- **Edelstahl-Rahmen:** Die originale Lünette ist zurück, jetzt vollständig: Ihr rechtes Ende war in der Grafik abgeschnitten und wirkte, als rage sie über den Rand. Sie passt in jede Breite; die Originaldatei bleibt unverändert.

# V3.6.9 DEV · Bronze-Rahmen fürs Spektrum, ehrlicher Nachtstatus

- **Außenklima-Spektrum:** Die Stahl-Lünette weicht einem Rahmen aus altem, massivem Bronze. Er hat Riefen und Einkerbungen, einen speckigen, ungleichmäßigen Glanz, Patina in den Vertiefungen, Lichtreflexe und tiefe Schatten. Gebaut ist er als Neun-Teile-Grafik, damit die Ecken auf jeder Breite erhalten bleiben. Er passt jetzt auch auf schmale Handys und bei vergrößerter Systemschrift in die Kachel. Die Originalgrafik bleibt im Projekt erhalten; das Generatorskript liegt unter `tools/generate-humidity-bronze-bezel.py`.
- **Sonnenstatus in der Nacht:** Nach dem Ende der bürgerlichen Abenddämmerung zeigt das hervorgehobene Ereignis nicht mehr bis Mitternacht „Es wird dunkel“, sondern „Nacht · seit 16:42“ (während der nautischen Dämmerung: „Dunkel · seit …“). Tagsüber und am Abend bleibt alles wie bisher.

# V3.6.8 DEV · Goldene Chevrons überall, Historie-Ansicht aufgeräumt

- Alle Chevrons der Kachel-Knöpfe (auch WINDVERLAUF) sind der goldene Karussell-Chevron, einheitlich groß und vom rechten Rand eingerückt.
- Historie & Statistik: „Böen-Historie“ ist ein kompakter goldgerahmter Knopf (nicht mehr über die volle Breite) mit goldenem Chevron; „Zurück“ hat einen größeren Rahmen und eine kleinere, luftigere Schrift.

# V3.6.7 DEV · Zeitraum-Knöpfe und -Fenster, kompaktere Kacheln, Außenklima

- **Zeitraum-Knöpfe:** Der goldene Karussell-Chevron zeigt nach unten. Eine große Tippfläche (rechtes Drittel) öffnet die Auswahl; ein Tipp auf den Rest schaltet wie bisher zum nächsten Zeitraum. Alle Knöpfe unter den Kacheln (auch WINDVERLAUF) haben jetzt das Maß des Wind-Knopfs (33 px, 12 px Schrift).
- **Zeitraum-Fenster:** Glas des Mondfensters, Überschrift eingerückt, alle Auswahlknöpfe in Höhe und Stil wie der Wind-Knopf.
- **Kompaktere Kacheln (Master u. a.):** Die Windwerte bleiben bis 280 px Breite neben dem Kompass, statt darunter zu rutschen; die obere Reihe wird dadurch deutlich niedriger (z. B. 761 → 556 px). Die reinen Linien-Legenden unter den Kachel-Diagrammen entfallen (Achsen und Farben zeigen es bereits; in der Detailansicht bleiben sie).
- **Außenklima:** Der Titel behält das ß auch in Großbuchstaben.

# V3.6.6 DEV · Gläserne Instrumente, Karussell überall

- **Gläserne Instrumente** (Einstellungen › Wetterdarstellung, Aus/An, pro Browser und Karte; YAML-Vorgabe `weather_effects: {glass_instruments: true}`): Alle Kacheln in allen Ansichten werden zu Glas nach Art des Mondfensters. Sterne, Sternschnuppen, Meteore, Polarlichter und Wolken laufen hinter den Instrumenten weiter, statt an der Kachelkante zu enden. Aus = die bisherigen Kacheln, unverändert.
- **Karussell überall:** Ab zwei Wetterzuständen lässt sich das Karussell auch dann drehen, wenn alle Zustände nebeneinander passen (iPad quer, Desktop). In Ruhe bleibt die originale AIE-Anordnung mit Größen und Deckkraft; ein Zustand, der die Seite wechselt, blendet weich aus und wieder ein. iOS/WebKit: kein Callout und keine Textauswahl beim Ziehen.

# V3.6.5 DEV · Gold-Lockup oben links

- Oben links steht jetzt das Gold-Lockup „Weather Station · Precision Instruments“ des Projektinhabers anstelle der gesetzten Wortmarke, Emblemzeile und Edition. Diese bleiben für Screenreader erhalten; der Produktname bleibt „Weather Station Premium“. Original archiviert unter `artwork/brand-lockup/`.

# V3.6.4 DEV · Sonne-&-Mond-Embleme, einheitliche Titel, eleganteres Beaufort, größerer One-Pager-Kompass

- Sonne & Mond: Der Kopf zeigt links das Sonnen- und rechts das Mond-Emblem mit den Spaltentiteln „Sonne“ und „Mond“, das Info-i sitzt mittig. Die Embleme stammen aus den Originalgrafiken des Projektinhabers im Goldring der übrigen Embleme (Originale archiviert unter `artwork/astronomy/emblems/`). Fehlen Sonnen- oder Monddaten, wird die betreffende Seite ausgeblendet.
- Panel-Titel: „Wind“ und „Außenklima“ haben jetzt dieselbe Titelgröße wie alle anderen Panels. Vorher war „Wind“ im Master kleiner (11 statt 15 px) und im One-Pager größer.
- Beaufort-Bezeichnung (z. B. „Windstill“, „Leiser Zug“): in der Serifenschrift der Titel als Kapitälchen mit feinem Goldverlauf statt der schweren Goldschrift mit hartem Schatten.
- One-Pager: Kompass in allen Größenstufen und im Anpassungsmodus rund ein Drittel größer.

# V3.6.3 DEV · Karussell ohne ungewollten Schwung

- Karussell: Wer beim Ziehen anhält und dann loslässt, löst keinen Schwung mehr aus. Die Geschwindigkeit zählt nur aus den letzten 100 ms vor dem Loslassen; vorher konnte so ungewollt ein Icon weitergedreht werden.
- Bereitstellung: Pushes liefern jetzt schnell (Gate, Node, DRA und nur die betroffenen Chromium-Prüfungen); die vollständige QA mit WebKit läuft auf Anforderung.

# V3.6.2 DEV · Kompass: Spitze deutlich sichtbar, Legende mit Bernstein

- Eisblaue Nadelspitze bei schwachem Wind deutlich kräftiger (Variante A nach Betreiberwahl): sattes Eisblau über gut die Hälfte der Herkunftshälfte, bis 20 km/h auf drei Viertel wachsend, weicher Übergang ins Silber. In V3.6.1 war sie auf dem Handy kaum zu erkennen.
- Die Kompass-Legende zeigt die Bernstein-Stufe (39+), die Stufe unter 20 km/h ist im Eisblau der Spitze markiert.

# V3.6.1 DEV · Kompass, frei drehbares Karussell, Mondfenster im Master nach oben

- Kompass, schwacher Wind: Unter 20 km/h färbt sich die Nadelspitze zur Herkunftsrichtung zart eisblau; die Tönung beginnt an der Spitze, läuft zur Mitte hin aus und wird mit dem Wind etwas länger. Die Originalnadel bleibt unverändert.
- Kompass, Streubogen: Lichtbogen und Ringmarkierung aus GewitterRadar zeigen die Richtungsschwankung der letzten 10 Minuten (Recorder-Historie plus Live-Werte) in der Nadelfarbe. Nach der letzten Böe glüht der Bogen 30 Minuten zart nach und blendet dann aus.
- Kompass, Bernstein: neue Farbstufe für 39–62 km/h (Beaufort 6–7) zwischen Blau und Rot; Blau, Rot und Violett bleiben an ihren Grenzen.
- Kompass, Böen-Flattern: Zwischen zwei Messwerten zittert die Nadel dezent mit dem Abstand zwischen Böe und Mittelwind; aus bei Windstille und bei reduzierter Bewegung.
- Kompass, Federphysik: feste Zwischenschritte; die Nadel schwingt auch auf schwachen oder ausgelasteten Geräten in Echtzeit statt in Zeitlupe.
- Wetter-Karussell: frei drehbar statt Slot-Sprüngen; folgt beim Ziehen dem Finger, läuft mit Schwung aus und rastet per Feder mit leichtem Nachschwingen immer auf einem Icon in der Mitte ein; Chevrons und Pfeiltasten drehen über dieselbe Feder. Alle Drehpositionen zeigen gleich viele Icons, damit die Leiste beim Drehen nicht springt. Reduzierte Bewegung: ruhiges Einrasten ohne Nachschwingen.
- Mondfenster im Preset Master: öffnet in voller Breite nach oben über den Sonne-&-Mond-Bereich, die Kartenhöhe bleibt gleich. Passt es dort nicht hinein, bleibt das bisherige Aufklappen.
- Neue optionale YAML-Optionen unter `compass:` (dokumentiert in `beispiel.yaml`): `light_wind_tip`, `gust_flutter`, `spread_arc`, `arc_threshold`, `color_thresholds.amber`.

# V3.5.6 DEV · Mondfenster-Maske synchron, Layoutprüfung zeitstabil

- Mondfenster mit Transparenz aus: Die wetterfreie Aussparung folgt dem Öffnen/Schließen jetzt synchron im selben Ablauf (vorher Zeitgeber, unter WebKit-Last erst nach ~300 ms). Auch in „Vollflächig“ wird die Aussparung beim Wiedereinschalten der Transparenz sofort entfernt (vorher blieb sie stehen), und sie erscheint beim Öffnen sofort statt erst nach dem Einblenden.
- Weniger Rechenlast: Der Fensterzustand wird nur noch bei echter Änderung geschrieben (vorher bei jedem Sensor-Update ein Masken-Neuaufbau).
- Transparenzschalter (Auge) wirkt sofort, auch auf Android/iPad unter Effektlast: Das klare Mondfenster wird jetzt geometrisch aus der Wetterebene ausgeschnitten (`clip-path`, gleiches Bild), statt die Bildmaske der ganzen Karte neu zu dekodieren und zu rastern (das dauerte auf Mobilgeräten bis zu ~3 s). Beim Einschieben deckt die Aussparung schon die Endlage ab. Fallback auf die bisherige Maske, falls ein Browser `clip-path: path()` nicht kann.
- Interaktive Demo (Standalone-HTML) lädt wieder: Seit V3.5.3 fehlten im Demo-Bündel die Mondfenster- und Hinweis-Symbol-Funktionen (`lunarDragCSS is not defined`); Augen-Symbole jetzt eingebettet.
- Layoutprüfung: Die One-Pager-Himmelsgrafik beschneidet sich am aktuellen Sonnen-/Mondstand und ändert ihre Höhe dadurch alle paar Minuten um 1 px; die Rückkehr-Prüfung friert dafür die Uhr ein und hat einen Negativtest.

# V3.5.5 DEV · Fix Mondfenster-Transparenz

- Nach dem Schließen des Mondfensters wird die Aussparung der Wettereffekte sofort aufgehoben (iPad/WebKit lieferte kein Animationsende).

# V3.5.4 DEV · Auswahl, Mondfenster, Hinweis-Symbol

- Auswahl-Optionen höher; gewählte Option dauerhaft erkennbar (Goldrahmen, blaue Fläche, Häkchen) – auch ohne Maus.
- Hinweis-Symbol: „Gesehen · ausblenden bis zum nächsten Ereignis“ oder „bis zum nächsten Start“.
- Wetterdarstellung bei neuer Installation „Automatisch (nach Geräteleistung)“.
- Mondfenster: Glanz bei jedem Öffnen (auch iPad); Transparenz-Schalter (goldenes Auge) – aus = Fenster bleibt frei von Wettereffekten.

# V3.5.3 DEV · Himmels-Effekte, Karussell, Feinschliff

- Wettericons: kein Hin- und Herklappen mehr; echtes Karussell (Mitte am größten, flüssiges Drehen, Ziehen folgt dem Finger).
- Mondphasen-Chevron in allen Ansichten direkt ziehbar (Maus und Touch, ohne Halten).
- „Niederschlag zuletzt“ heißt jetzt „Niederschlag erkannt“.
- Systemmenü: nur noch der feine Glasrand; Goldrahmen der Menüknöpfe rundum vollständig.
- Klick auf „Weather Station“ öffnet „Über Weather Station Premium“.
- Neuer Menüpunkt „Himmels-Effekte“: zufällige Himmels-Effekte (standardmäßig an, nur nachts bei klarem Himmel, echte Ereignisse haben Vorrang) und anstehende Himmelsereignisse.
- Metallisches Hinweis-Symbol unter dem Schriftzug bei anstehenden Himmelsereignissen (Farbwechsel, Gold oder Blau).

# V3.5.2 DEV · Betreiber-Verbesserungen

- Niederschlag: der nativ zugeordnete WS90-Zähler (meldet `measurement`) speist den Tagesverlauf direkt; Regenintensität wird berechnet statt „nicht zugeordnet“.
- Über Weather Station Premium: CK-Logo und Projekt-Icons laden lokal auch in HA-Clients, die `'self'` in srcdoc-Frames nicht auflösen.
- Kopf: Branding oben links; Original-Platintrenner zwischen Kondensator, Batterie, Empfang; Systemmenü in Glas-Optik.
- Wettericons: Titel einzeilig und vollständig; zusätzliche Zustände im Karussell mit goldenen Chevrons.
- Mondphasen-Chevron verschiebbar (halten und ziehen, pro Gerät gespeichert).
- Wolken weich und unbeschnitten.
- Start mit Laufzeitspeicher älterer Builds (entfernte Rolle solar_radiation) und sauberes Aufräumen nach Fehlstart.

# V3.5.1 DEV · Stabilisierung One-Pager, Kopf, Cache

- Cache-Invalidierung je Build: Integration liefert Panel, Karten-Loader und alle Module unter `/weather_station_premium_build/<inhaltshash>/` aus. Jede geänderte Runtime bekommt neue Modul-Adressen; veraltete Browser-/WebView-Caches (iPad-App) können keinen alten Stand mehr anzeigen, auch nicht innerhalb derselben Versionsnummer. Alter Pfad `/weather_station_premium/` bleibt für manuelle Ressourcen erhalten. Diagnose zeigt `frontend_build` (installierter Stand eindeutig prüfbar).
- Solarstrahlung vollständig entfernt: zusätzlich Options-Flow-Beschriftungen (strings/translations). Gespeicherte Altzuordnung wird beim Start von der nativen Integration verworfen; HA-Entität und Recorder unangetastet.
- One-Pager-Flackern (auch nach Rückkehr aus maximierten Instrumenten, Desktop/iPad): verfügbare Höhe jetzt scroll- und inhaltsunabhängig (Kartenversatz im Scrollcontainer, Container nur wenn er wirklich scrollt bzw. das Fenster füllt), Hysterese 12 px für alle höhenabhängigen Dichtestufen, Geometrie-Schlüssel nur aus äußeren Größen, Pendelsperre greift dadurch zuverlässig; Rückkehr ohne Zwischenblitz des natürlichen Layouts; Sensor-Updates prüfen den Fit (Kartenverschiebung ohne Größenänderung).
- Astronomie: Mondphasen-Schalter wieder mittig zwischen Mondaufgang/-untergang, keine Überlagerung der Ereignisse mehr. Ursache war Claudes Glasfenster (V3.5.0), das die One-Pager-Andockung des Mondfensters mit `position:relative` überschrieb.
- Kopf: Brandingblock links, Inhalt zentriert (unverändert); Wettersymbole in der Titelzeile jetzt ab 760 px Kartenbreite (iPad hochkant, Sections); Branding verschwand bei 600–720 px Kartenbreite (Breite 0) – behoben.
- Tests: neuer Layout-Regressionstest `tools/test-v351-layout.py` (Chromium und WebKit in der CI): Rückkehr aus fünf Instrumenten bei sechs Größen und drei Container-Arten, Scrollen, Astronomie-Überlappung, Mondfenster-Andockung, Branding und Titelzeile von 360 bis 1920 px.

# V3.5.0 DEV · Beginn der 3.5-Reihe

- Versionssprung von V3.0.17 auf V3.5.0. Die 3.0-Reihe ist abgeschlossen und eingefroren (Branch `frozen/v3.0`, cf52186 = FINAL v3.0.17 abgesehen von Release-Kennzeichnung).
- Neue Entwicklungsphase auf `develop/v3.5` (Claude, exklusiv) mit Schwerpunkt Wettereffekte, Wetterglas und atmosphärische Darstellung.
- Erster Stand (52d0741): ausschließlich Versions-/Cache-Marker und Dokumentationslink im Manifest.
- Wettereffekte (Claude), Living und Living+, Classic unverändert: Schneehauben mit Verwehung und Wechte, Nassschnee (Living+ mit abrutschenden Klumpen), Tau-/Wiedergefrierzyklus mit Eiszapfen an Kachel- und Symbol-Unterkanten (nur aus Schmelzwasser oder gefrierendem Regen, tiefer = länger), Bodenfrost an unteren Kachelkanten inkl. Blitzeis-Schimmer, Glatteis mit Kratz-Wischen, Hagel/Graupel (nur bei AIE-Zustand hail_possible/graupel_possible), Nachtglanz in Tropfen nur von fernen Lichtquellen, Mondkorona, seltener Halo mit Nebensonnen, Schneemann (Advent mit Mütze und Schal; kippt in einer Bewegung, Kopf löst sich) und Weihnachtsschlitten (1.12.–6.1.). Nur Living+: Diamantstaub, Sonnenstrahlen, Hitzeflimmern ausschließlich im Himmel.
- Neue Optionen `weather_effects.extended_effects`, `seasonal`, `distant_lights`; 15 neue Vorschau-Szenen, Schalter Schlitten und Lichter in der Ferne.
- Korrektur: Living+ importierte den Kern mit abweichendem Cache-Marker (doppelte Modulinstanz); jetzt einheitlich `?v=3.5.0`.
- Premium-Glasfenster für das Mondphasen-Fenster (neues Modul glass-window.js; leuchtender Silberrand, Milchglas, Reflexe, Eckenglanz, Glanzlauf beim Öffnen; Layout unverändert).
- Live-Mond im Himmel aus den vorhandenen Mondphasen-Bildern (Position aus Azimut/Höhe im freien Himmel oberhalb der Kacheln); Korona um Mond und helle Sterne auf beschlagener Scheibe, wird beim Wischen mit dem Beschlag entfernt.
- Astronomy Effect Engine (astro-catalog.js, weather-astro.js) nach ChatGPTs Spezifikation docs/DUE-DATES-FOR-ASTRONOMY-EFFECT.md (übernommen). Vorschau: 36 einzeln abrufbare Himmelsereignisse und alle 31 Meteorströme (Finsternisse, 9 Kometen-Stile, Polarlicht, Nachtwolken, Zodiakallicht, Gegenschein, grüner Blitz, Supermond/Mikromond, Planeten, ISS, Starlink, Apophis). Live streng getrennt: nur Sternschnuppen im Kalenderfenster bei Dunkelheit, klarem Himmel und Radiant über dem Horizont (Standort aus HA) sowie Mondgröße nach Erdabstand. Keine erfundenen Live-Ereignisse.
- Fun-Gimmicks: vier UFO-Varianten. Menü-Schalter „Himmelsereignisse live“ (Standard an) und „Fun-Gimmicks live“ (Standard aus), gespeichert im Browser.
- Mond am Himmel immer aus den Original-Mondphasenbildern, auch in der Vorschau. Die Mondfinsternis nutzt die Blutmond-Bildserie des Betreibers (frontend/assets/astronomy/blood-moon/, 8 Stufen, weich überblendet) statt gemalter Schattierung. In der Totalität gibt es dunkleren Himmel, zusätzliche Sterne, Kupferhalo und Randlicht. Korona und Glas-Korona werden rot getönt und schwächer. Bestehende Assets sind unverändert, nur hinzugefügt.
- Abnahme der Astronomie-Spezifikation: Kometen driften langsam mit sonnenabgewandtem Schweif, Sonnen-Korona nur in der Totalität. Neue Tests für Schaltjahr, Sommerzeit, TT-Zeiten, Wolken, abgeschaltete Effekte und reduzierte Bewegung (120 Effektprüfungen).
- Funktion, Design, AIE, Sensorlogik und Karten-Markup sonst unverändert.

# V3.0.17 DEV · FINAL quality gate

- Ausschließlich Kompatibilitätskorrektur für die Kopierfunktionen im Über-Dialog: WebKit Bug 218086, restriktive CSP verhindert eingebettete Skripte und externe Verbindungen, sandbox ermöglicht vertrauenswürdige Host-Listener. Chromium und WebKit je 162 Prüfungen am isolierten V3.0.16-Gegenversuch erfolgreich. Vollständige versionierte QA steht separat aus.
- Freigegebener V3.0.16-Kopfbereich, alle Grafiken, Sensorlogik, native Integration und übrige Oberfläche unverändert; Kartenquelltext nur Versions-/Cache-Marker angepasst. Kein FINAL veröffentlicht.

# V3.0.16 DEV

- Kompakte Wortmarke WEATHER STATION, transparentes Emblem nach freigegebener Vorlage statt Wolke, dezente seitliche Goldakzente. Editionsbezeichnung in feiner serifenloser Bronze-Schrift (#d0ba89, 400), weiterhin abhängig von gewählter Ansicht. Keine zusätzliche Kopfzeile. Diagnoseanzeigen und Originalgrafiken rechts bleiben unverändert.
- Native Dashboard-Tipps weiterhin ausschließlich drei Karten-/View-/Dashboard-Beispiele. Kopiersteuerung um abgesicherte Touch-Aktivierung ergänzt; erneut auf WebKit zu testen. Versionsmeldung im nativen Panel präzisiert.
- Keine Änderung an AIE, Sensorzuordnungen und Wettereffekten. Reale Geräteabnahme und vollständige QA offen.

# V3.0.15 DEV

- Dashboard-Tipps auf die native Integration reduziert: Einzelkarte, Panel-View und vollständiges Dashboard, drei goldene Copy-Schriftrollen. Hinweise zur manuellen JavaScript-/YAML-Ressourcenregistrierung entfernt.
- Native Integration registriert den versionierten Kartenloader selbst, unabhängig vom optionalen Seitenpanel. Loader wartet auf die HA-Frontend-Registry; keine Änderung an Dashboard-Speicher oder configuration.yaml. Browser nach Update neu laden.
- Wetterlogik, Zuordnungen, Projektansicht, Lizenz und alle Grafiken bleiben erhalten. Reale Kaltstart- und Clipboard-Abnahme offen.

# V3.0.14 DEV

- Über Weather Station Premium: eigener, standardmäßig eingeklappter Bereich „Home Assistant · Dashboard-Tipps“ im bewährten GewitterRadar-Stil. Fünf kopierbare Beispiele (Ressourcen-URL, optionale YAML-Ressourcenverwaltung, Einzelkarte, Panel-View, vollständiges Dashboard) mit dynamischer Versionskennung, Original-Schriftrolle, Codezeilen und Rückmeldung.
- Lokale Inhalte ohne Netzabhängigkeit, scriptfreies Project-Hub-iframe; Copy-Aktionen ausschließlich im bestehenden Host, Clipboard-API mit Fallback und manueller Auswahl bei Fehlern. Keine Konfigurationsschreibaktion und keine erneute Sensorzuordnung in Dashboard-YAML.
- V3.0.13-Design, Projektkacheln, Lizenz und alle Grafiken bleiben erhalten. Nur DEV, reale HA-/Clipboard-Abnahme offen.

# V3.0.13 DEV

- Über-Dialog: silbernen WSP-Dialograhmen durch den originalen dunklen GewitterRadar-RC14-Popup-Host mit dezenter Goldkontur ersetzt; reine Textnavigation und originale Info-i-/Close-X-Grafiken ohne zusätzliche Buttonflächen.
- Lokale Projekt-/Kontakt-Navigation auf den tatsächlich erreichbaren Scrollbereich begrenzt; einzeilige Kopfzeile mit responsive Abnahmekriterien (QA noch nicht ausgeführt).
- Originale Projektinhalte, Grafiken, Lizenz, Wetterlogik, Zuordnungen und übrige Menüs unverändert. Nur DEV, reale HA-Abnahme offen.

# V3.0.12 DEV

- Neuer Einstellungsbereich „Über Weather Station Premium“ mit unverändertem originalem By-C.K.-Logo, Versionsangaben, Erstnennung Christian Köhler, Kurzfassung und vollständigen Lizenzbedingungen.
- Einheitlicher offizieller Produktname; lediglich sichtbare alte Markenbezeichnungen normalisieren. Persönliche Kartentitel, Storage-Keys, Entitäts-IDs und Konfiguration bleiben unverändert.
- Gemeinsame Projektübersicht aus GewitterRadar mit Originalgestaltung, sechs aktuellen Projekten und lokalen Emblemen; offline verfügbar, erreichbar aus About.
- Gemeinschaftslizenz Modell B nach Gewitterradar-Vorlage; Rechte Dritter/historische Rechte unberührt. Lizenz-, Urheber-, Autoren- und Branding-Dokumente im Quellrepository und Installationspaket.
- Standalone-Demo mit echtem About-Dialog; neue Abnahmeprüfungen. Keine neue PKG, keine Änderung der Wetterlogik und keine FINAL-Veröffentlichung.

# V3.0.11 DEV

- Alltagssprache in Hauptansicht, Icon-Zuweisung und AIE; Fachtexte und Suchalias bleiben auffindbar.
- Sonne & Mond: Es wird hell/dunkel, Sonnenhöchststand, aktuelle berechnete Lichtphase, Richtzeiten eindeutig erläutert; Sonnenhöhe, Azimut und Richtung in Details.
- Keine neue Wetterzustands-ID, keine Änderung der AIE-Schwellen, Berechnungen, Motive, Rahmen oder gespeicherten Zuordnungen. Offizielles Emblem aus der bereits synchronisierten Branding-Vorbereitung enthalten.
- Keine neue PKG, keine Live-Installation oder FINAL-Veröffentlichung.

# V3.0.10 DEV

- Alle nicht zugeordneten Sensorrollen erhalten roten Status und Kategorie-Warndreieck mit Zähler; keine doppelte Statusmeldung.
- Auge zeigt effektive Sichtbarkeit; fehlende/deaktivierte Quelle erzwingt Ausblendung, persönliche Präferenz bleibt unverändert. Temporär nicht verfügbare Quellen bleiben entsprechend der Benutzerwahl sichtbar.
- Berechnet-Status und Taupunkt-Markierung metallisch blau; bei fehlender Berechnungsgrundlage Warnstatus.
- Initialisierung ohne gültige native Konfiguration korrigiert; keine neue PKG, keine Änderung der AIE-Fachlogik, Grafikbibliothek oder Writer.

# V3.0.9 DEV

- Alle 126 Eingänge/124 eindeutigen Grafikquellen nachvollzogen; Rahmenvarianten und bestehende IDs erhalten. Drei dokumentierte Zuordnungskonflikte bleiben archiviert.
- Eigener Sonnenaufgang-Blitzeis-Systemstandard; vollständige manuelle und stabile rubrikbezogene Automatik-Auswahl.
- Drei gezielt harmonisierte Premium-Formulare; bestehende Writer und AIE-Regeln unverändert.
- Vollständige native DEV-Installations-/DRA-Lieferung, keine neue PKG und keine Live-Installation.

# V3.0.8 DEV

Zusätzliche Wettergrafiken mit erhaltenen Originalen und Import-/Qualitätsnachweisen. Iconfilter Alle/gruppiert/einzeln; aktuelle Vorschau, System/manuell/stabile Rubrik-Automatik, lokaler Sicherungsexport/-import. Native additive sunrise_ice_possible-Risikoerkennung mit Frische, Feuchte-/Auskühlungsnachweisen und Hysterese; zwei optionale Oberflächenrollen. Bestehende 31 Rollen, 32 interne Entitäten und Premium-Stationsoptik erhalten. Reale Betreiberabnahme offen.

# V3.0.7 DEV · Hardwarediagnostik & Sensor Visibility

Aktive Hardwaremeter bei fehlendem Diagnoseflag wieder sichtbar, explizites false bleibt aus. Kategorieentscheidungen synchron und mit Laufzeit-Fallback speichern; vorhandene Präferenzen migrieren. Lokales Premium-Auge an allen drei Bedienorten mit unabhängigen Rollenpräferenzen. Abschnitt 5.1: Name/Aktionen oben, vollständige Entity-ID darunter ohne Aktionsspalte. Originale GewitterRadar-Augen unverändert, freigegebene rote Zustandsmarkierung als CSS-Overlay. Minimal erforderliche Anzeigefilter für Kombiinstrumente/Serien, ohne Quellen-, AIE-, Historien- oder Rendereränderung. [Analyse-Einstieg](docs/V3.0.7-DEV-HANDOFF.md).

# V3.0.6 DEV · Intelligent Sensor Workflow & Lunar Refinement

Bewusstes Zurück speichert über den vorhandenen Writer ausschließlich eine geänderte Sensorrolle. Kategorien, Scroll-/Fokusanker lokal erhalten; Warnzahl aus bestehendem Quellenstatus. Symmetrisches Info-i/Zahnrad. Mondphasen in bisherigen Astronomieansichten einklappbar, persistent und containerabhängig mit zweizeiligen Labels. Backend, Meteorologie, Renderer und Originalgrafiken unverändert. [Analyse-Einstieg](docs/V3.0.6-DEV-HANDOFF.md).

# V3.0.5 DEV · Premium Dropdowns & Mobile Consistency

Gemeinsame menügekapselte Premium-Optionsliste ersetzt native WSP-Auswahlfenster. Bestehende Werte und Handler bleiben erhalten. Original-Zahnrad und Info-i als getrennte Sensoraktionen, eingerückte Gruppenköpfe, Quellenmodus-Abstand und vier einzeilige Hauptreiter auch bei 320 CSS-px. Wetterstation, Renderer, Backend und Originalgrafiken unverändert. [Analyse-Einstieg](docs/V3.0.5-DEV-HANDOFF.md).

# V3.0.4 DEV · Menu Refinement & Interaction

Menüfeedback, dynamische Titel, kompaktere Dialogprofile und synchronisierte Demo-Helfer. Backend und Claude-Renderer unverändert. [Analyse-Einstieg](docs/V3.0.4-DEV-HANDOFF.md).

# V3.0.3 DEV · 05.12.2026

- Menüadapter mit filigranen Aktionen, erhaltenen Engine-Kacheln, zentrierten Heartbeat-Zeilen und aufgabenbezogener Navigation. Keine globalen Material-/Stationsänderungen.
- Deutsche Sensorübersicht mit unverfälschten IDs, originaler GR-Copy-Schriftrolle, kontrolliertem Fehlerfeedback und dezentem Text-Edit. Derselbe Rollen-Selektor mit Einzelvorschlag, Entwurf/Abbruch/Bestätigung und kontextueller Hilfe.
- 31 Rollen: acht optionale Innenklima-/Luftqualitätseingänge, nichtdestruktive Erweiterung alter Importe/Backups. Kein Einfluss auf Außenwetter, Heartbeat, Quoten oder Fenster. Keine neue Stationskachel/Entität oder Gesundheits-/Lüftungslogik.
- Neutraler Blitz-Ereignisstatus und additiver lokaler Kontext; bestätigte Meldung bleibt bei Sonnenschein/fehlenden Indikatoren gültig. Korrelation, Radius/Nachlauf/Replay/Priorität/Offline/Pause unverändert.
- Fokussierte HA-/Browser-/Modell-/Kontext-/DRA-Nachweise und tatsächliche Installationsvariante; V3.0.2-Rückfall benötigt passenden HA-Konfigurationsstand. Keine Live-Installation/FINAL-Freigabe.

# V3.0.2 DEV · 05.12.2026

- Explizite sichtbare Suchauswahl statt datalist; Rollenfilter, Teilstringsuche, A–Z/numerisch, Wettergeräte/alle Geräte, externe Quellen und markierte Metadatenlücken. Eine serverseitige Kandidatenlogik für WSP und native Optionen.
- Vierstufiger Premium-Wizard mit gruppierten Rollen, festem Header/Footer und internem Scrollen; automatische AIE-Ergebnisse und fehlende Grundlagen statt manueller interner Quellen.
- Erneute Einrichtung, frischer Quellenentwurf und Backup über beide Zugänge; Bestätigung/Revision/Admin-Grenze erhalten. Native Regenstatistik automatisch auflösen; externe Alternative bleibt möglich.
- Lokalzeit-Lebenszeichen/Rohzeitstempel und native Backend-/Referenzversion getrennt. AIE-Engine/Regeln, Renderer, Assets, Legacy-PKG und Instrumenten-CSS unverändert. Keine zusätzliche PKG, Abhängigkeit oder CI-Job.
- Fokussierte HA-Core-/Browser-/DRA-Nachweise und tatsächliche Installationsvariante; reale VM109-/Android-/iPad-/Recorder-Abnahme bleibt separat.

## V3.0.1 DEV - 2026-12-05

- Native Python-AIE statt PKG-Laufzeit: 32 abgeleitete Sensor-/Binary-Sensor-Verträge, vorhandene Messwert-/Attributstruktur, echte Reports, Zeitfenster, Prioritäten und Bestätigungen nach V2.4.0-Referenz. Keine Package-/Helfer-YAML-Installation.
- Ein zentraler ConfigEntry-Schreibweg mit Revision, Backup, Admin-WebSocket-/Service-Grenze; notwendige Laufzeitdaten über HA Store, gefilterte Ereignisse und sauberer Unload. Native Werte gewinnen; Legacy-Import einmalig, Registry-/Produzentenkonflikte vor Registrierung gesperrt.
- Premium-Assistent, Geräte-/Entity-Registry-Vorschläge, Mehrdeutigkeiten und manuelle 23-Rollen-Bearbeitung über beide Zugänge. Kein HA-Neustart nach Sensoränderung; bisherige Sidebar-/Darstellungsoptionen erhalten.
- Lokales 256/512-Branding aus bestehendem WSP-Logo im vollständigen DRA-Payload. Drei Renderer, Original-/Runtime-Assets, Legacy-PKG und Instrumenten-/Layout-CSS unverändert.
- Gezielte native HA-/Paritäts-/Browser-/DRA-Nachweise, Installations-/Migrationsmatrix, native PDF-Ergänzung und tatsächliche DEV-Lieferung. Reale Betreiber-/Recorder-Abnahme und nicht belegte plattformübergreifende Legacy-Identitätsübernahme bleiben explizit offen.

## V3.0.0 DEV - 2026-12-04

- Native HA-Integrationshülle, Config-/OptionsFlow, sauberes Panel-Setup/Unload und gemeinsame Sidebar-/Lovelace-Laufzeit. Keine neue AIE oder Sensorentitäten.
- Frontend, PKG, drei Renderer, Layout/CSS sowie sämtliche Original-/Runtime-Grafiken unverändert V2.4.0. Expliziter Karten-Bootstrap bewahrt bestehende Darstellung; zentrale PKG bleibt einziger fachlicher Speicher.
- Tatsächlicher DRA-DEV-Vertrag mit repository_contents, vorhandenem Katalogvorschlag, Commit-/Versionsentdeckung, Staging/Backup/Restore. Keine DRA-/GR-/WR-Änderungen und keine Main-Veröffentlichung.
- Gezielte HA-Core-/DRA-/Browserprüfung im vorhandenen Einzeljob, Installationsvariante, separate unveränderte PKG, Demo, Integrationsanhang zur bestehenden PDF und dokumentierter Rückfall. Reale VM109-/Geräteabnahme nach Betreiberfreigabe offen.

## V2.4.0 DEV - 2026-12-04

- Configuration Center im bestehenden Einstellungsdialog: 23 suchbare Datenquellen, Zustandsprüfung, Info-i, modularer Betrieb, Quellenmodi, vorhandene Gewittererkennung und sechs Einrichtungsschritte.
- Zentrale, wiederherstellbare HA-Konfiguration mit atomarer Übernahme, Admin-Event, Revision-Konflikten und vorheriger Sicherung; keine input_text-Trunkierung oder Dateischreibzugriffe aus dem Browser.
- Dynamische AIE-/Heartbeat-/Blitzquellen, gekennzeichnete Taupunktberechnung, Teilbetrieb und unveränderte Offline-/Ereignissicherungen. Bestehende Entitäts-/Unique-IDs und Helfer erhalten.
- Lokale idempotente PKG-Migration, validierter YAML-/JSON-Datenimport, Export und Wiederherstellungsentwurf. Vollständige aktuelle PKG und sechsseitige PDF-Anleitung.
- Alle drei Renderer, Original-/Runtime-Assets, eingebettete vorhandene Layout-CSS und Materialmodule unverändert. Gezielte Prüfung statt vollständiger historischer Rendererabnahme; reale HA-/Geräteabnahme offen.

# Changelog

## V2.3.2 DEV — 2026-12-04

- Kompakter Smartphone-Header: Branding, Stationslogo, Titel/Untertitel, ursprünglicher silberner Diagnostik-Separator und Systemsteuerung in einer Zeile; Wettergalerie darunter. Tablet/Desktop und Wetter-Engines, AIE, PKG unverändert.


## V2.3.1 DEV — 2026-12-04

- Optionale externe Blitzerkennung in der PKG (Radius 10 km, Nachlauf 30 min), bestätigte Zähleranstiege mit zeitnaher Entfernung, neue AIE-Gewitterlage und Diagnose. Vorhandene Living/Living+-Blitzanimationen angesteuert, Regen/Frost unabhängig; alle Rendererdateien unverändert.


## V2.3.0 DEV — 2026-12-04

- Neue Wetterdarstellung Living+ (Claude): gewachsener Frost mit Reifband, Farnwedeln und Eisblumen in drei Reifestufen, Tauen zu Perlen; vierstufiger Beschlag mit Laufspuren, Höfen, Perlenketten, Dichtegradient und Wischschlieren.
- Wetterdarstellung Automatisch mit Leistungsabstufung auf Living.
- Alle Stufen: Eisgedächtnis bis +0,5 °C, Frostdominanz bei Tau/Dunst unter 0 °C, weiches Auslaufen von Regen/Schnee, Classic-Überblendung. Vorschau mit Stufenwahl und fünf neuen Szenen. Classic-Renderer, AIE und PKG unverändert.


## V2.2.9 DEV — 2026-12-04

- Animierte goldene und platin-silberne Horizontindikatoren für Sonne und Mond; ±0,5° Übergangsbereich mit Metallbalken und Bewegungsrichtung. Keine Änderung der Auf-/Untergangszeiten.


## V2.2.8 DEV — 2026-12-04

- Zwei unabhängige räumliche Wettermodi: Gesamte Wetterstation / Header betont.
- Wischen und Klar auch bei Nebel/Schnee freigeben, Classic-Regeneration bei unverändert statischer Darstellung; echte Frontend-Versionsanzeige.


## V2.2.7 DEV — 2026-12-04

- Drei globale Wetterglas-Überdeckungsmodi in allen Ansichten, gemeinsame weiche Alpha-Maskierung für beide Renderer, auch in Living-Vorschau. Stationslogo immer vor dem Glas, Info-i immer darunter. Original-Renderer unverändert.


## V2.2.6 DEV — 2026-12-04

- Opaken Innenbalken der vorhandenen Metallrahmengrafik beim Rendern ausblenden; ursprüngliche metallische Struktur, Originaldatei und Wetter-Engines unverändert. Kachelfugen an sichtbarer Rahmenkante ausgerichtet.


## V2.2.5 DEV — 2026-12-04

- Vollflächiger Hintergrund und Wetterglas bis hinter den unveränderten Metallrahmen; Innenabstand der Kacheln entspricht der Fuge zwischen Kacheln.
- Alle Info-i unter dem Wetterglas, normal bedienbar; keine Änderung der beiden Wetter-Engines oder der PKG.


## V2.2.4 DEV — 2026-12-04

- Eigenständige Wetter-Icon-Größen, Langdruck, Beschriftung oberhalb, gewichtete Galerie und Gefahrenpriorisierung; Gewichte sind keine kalibrierten Wahrscheinlichkeiten.
- Effektzuordnung für Frost/Glätte und Niederschlag; beide Renderer und PKG unverändert.
- Reduzierte seitliche Einrückung, Branding, Windverlauf-Button, Journal-Datenlücken und lesender Hinweis auf Datenalter-Entitätskonflikt.
- Remote-DEV-Build mit zielgerichteten Browserprüfungen, ohne Main-Merge. Reale Geräteabnahme bleibt offen.


## V2.2.3 DEV — 2026-12-03

- Ursprüngliches V2.2.1-Buttonmaterial einschließlich blauem Active-State, Goldkontur und Reflexionen zentral in `premium-buttons.js`; gemeinsame CI für Drawer, sämtliche AIC-/Einstellungs-Untermenüs, Dialoge, Historien und Effekt-Prototyp. AN/AUS bildet den tatsächlichen Aktivierungszustand zugänglich ab.
- Tatsächliches transparentes, graviertes GewitterRadar-Raster-Chevron aus dem verwendeten Originalmodul statt des visuell abweichenden SVG-Motivs; bisherige SVG-Master und alle übrigen Originalgrafiken erhalten.
- Mobile Shell-Seiteneinrückung gezielt reduziert, Instrumentenkopf als Einheit mit 5 px mehr Luft bei unverändertem Icon-/Titelabstand, vollständige Mini-Statusbezeichnungen, ein einzelner Informationsdialog-Außenrahmen und deaktiviertes/unsichtbares Info-i bei geöffneten Mondphasen.
- Persönliche und allgemeine AIE-PKG sowie beide ursprünglichen Wetter-Engine-Dateien bleiben funktional unverändert. Separate lesende HA-Jinja-Diagnose für den gemeldeten unbekannten Heartbeat; echte HA-Ursache wird nicht aus gespeicherten Messwerten abgeleitet.
- Zwei reale Diagnoseausgaben bestätigen aktuelle Geräteberichte trotz defekter HA-Heartbeat-Kette; der zusätzlich gelieferte Vorlagenhinweis entspricht der allgemeinen statt der ausgelieferten persönlichen Variante. Gezielte Installationskorrektur mit vorhandener persönlicher V2.2.2-Datei empfohlen, ohne Helfer-/Registry-Löschung oder spekulativen Quellfix; Bestätigung nach HA-Neustart steht aus.
- V2.2.2 vollständig als Quell-/Asset-Rückfallstand gesichert. Laufende tatsächliche Chromium-/WebKit-Prüfungen werden im V2.2.3-Testbericht dokumentiert; reale HA-/Geräteabnahme bleibt getrennt.

## V2.2.2 DEV — 2026-12-03

- Zentrale WS90-Heartbeat-Prüfung mit persistenten 120/300-Sekunden-Grenzen, gültigen Nullwerten und getrennten Kommunikations-/Qualitätsdiagnosen. Unveränderte Einzelwerte bleiben nutzbar; historische Lücken werden nicht aufgefüllt.
- Lokale Dunkelheit mit Lux-Hysterese, getrennte Dämmerung/tiefer Sonnenstand, priorisierte Meteorologie und Zustandsbestätigung. Keine zweite Nebel-Verzögerung; Kondensation unabhängig von fertigen Messfenstern. Direkt beobachtete Niederschlagszunahme ohne erfundene Intensität.
- Permanenter horizontaler Steuer-/System-Drawer, separate goldene Einstellungsschaltfläche und Original-Silber-Chevron. Material aus der tatsächlich geprüften GR-Mondlegende und ihrem Konfigurationsfenster; verbindlicher visueller Master berücksichtigt.
- One-Pager nach verfügbarer Kartenbreite, Viewport-Höhe und Inhaltshöhen; vollständig sichtbare Astronomie ohne SVG-Verzerrung, kompakte Wettertexte ohne Worttrennung. Vier Icon-Größen und aufwärts öffnende Mondphasen bleiben erhalten.
- Gemeinsame Wetterscheibe über sieben Instrumenten, schmale Ziffernschutzbereiche und zusätzliche technische AIC-Diagnosen. Beide Original-Engine-Dateien, sämtliche 61 vorhandenen Runtime-/Premium-Assets und alle 38 Golden Masters erhalten.
- Reproduzierbarer vollständiger Installations-/Demo-Build und gezielte Jinja-/Browser-Regressionen. Die inzwischen übergebene persönliche V2.1.1-PKG wurde separat und ausschließlich lokal auf V2.2.2 aktualisiert: bestehende Identitäten, Quellzuordnungen und Helfer erhalten, ursprünglicher Gerätepräfix-Heartbeat und gespeicherte Grenzen übernommen, sieben zusätzliche Migrations-/Jinja-Prüfblöcke bestanden. Reale HA-/iPad-Abnahme bleibt offen; kein Main-Merge und keine Release-Veröffentlichung.

## V2.2.1 DEV — 2026-12-03

- Classic and Living Weather modes, immediate switch and browser/card persistence. Both renderer modules preserved byte-identically. Original AIE package unchanged; Heartbeat correction remains open.
- New dual-renderer browser tests and verified 64 layout combinations (effects disabled during layout sweep). Owner HA/device validation pending.


## V2.2.0 DEV — 2026-12-03

- Import Claude's delivered V2.2.0 source snapshot: living weather glass and animated sky, preview and optional effects configuration. No package or asset changes. Real-device acceptance pending.


## V2.1.0 DEV — 2026-12-03

- Restore the delivered V2.1.0 AIE runtime source snapshot: local HA template package, weather states, history journal, icon settings and 38 runtime artwork variants.
- Public example configuration only; exact private install ZIP retained separately. Golden Masters untouched. Local simulated tests documented in frontend/TESTS.md.


## V2.0.3 DEV — 2026-12-03

- Full-width undistorted One-Pager astronomy with 15% edge fades; upper azimuth readings and centered lunar overlay control.
- Metallic header diagnostics and Recorder history dialogs; Lux hysteresis, voltage trend evidence and optional explicit solar charging state.
- Shared overlay fixes clipped icon-size feedback. Commented YAML, private single-version ZIP, standalone demo and documented browser checks. See docs/V2.0.3.md. Owner real-device acceptance pending.

## Unreleased — V2.0.2 DEV
- Four synchronized responsive instrument-icon sizes, with a shared One-Pager compact scale.
- Separate icon and title actions, animated size feedback, optional local preference and YAML defaults.
- Original assets, compass, chart modules and rain package retained byte-identically.
- Browser checks passed in separate master and One-Pager runs; real HA acceptance pending.

## V2.0.1 DEV
- Stable toolbar control dimensions; metallic wind direction and Beaufort description, calm only once.
- Original premium close icon and isolated rain-setup status selectors.
- Eighth view, adaptive One-Pager, with compact history, detail navigation and responsive orientation.
- Lunar slide-up overlay with original engraved chevron, GR transition and no layout-height change.
- Commented YAML options, lossless 512px control artwork, protected sensor package. Local browser regressions passed; HA device acceptance pending.

## V2.0.0 DEV
- Hybrid C typography: gold serif instrument titles and wider tracking; platinum sans-serif controls.
- Original GewitterRadar location dialog gold gradient and masked edge, enhanced highlights and layered blue active glass.
- Outdoor climate humidity and dew point history on independent labeled axes, visible in detailed presets regardless of digital/spectrum mode.
- Shared line halo and gradient areas, separate valid runs without bridging gaps; blue rain bar gradients and subtle celestial curve glow.
- Existing configuration values and protected modules unchanged. Local browser regression tests passed; real HA acceptance pending.

## V1.3.9 DEV
- Availability below effect status; single-row controls retained.
- Wind measurement and unit kept together, full Windgeschwindigkeit label, responsive compass value layout, animated size feedback with reduced-motion support.
- Rain bar values inside/above bars; no zero-value labels; suppress narrow labels to avoid overlaps.
- Compact astronomy event rows, original GewitterRadar Standard gold and PRO blue metallic rules for active events, astronomy info dialog instead of technical footer legend.
- Personal installation ZIP includes unchanged sensor package, artwork, and fully commented YAML. Local browser regression tests passed; real HA acceptance pending.

## V1.3.8 DEV
- Four owner-selected premium instrument emblems and the original gold GewitterRadar info-i; normalize existing wind/rain emblem display sizes without replacing original assets.
- Center period summaries with instrument-colored values; move technical explanations into information dialogs; retain visible missing-coverage warnings and HA entity access.
- Wind direction beside speed, calm/unknown handling, Beaufort descriptions, consistent history unit.
- Fully commented manufacturer-independent example YAML; personal YAML and sensor package only in private ZIP.
- Local simulated browser and calculation regressions passed; no release or main merge.

## V1.3.7 DEV
- One-row responsive header controls and separate left solar / right lunar information.
- Active lunar tile halo with illumination-dependent strength, no new-moon halo, independent configuration.
- HA Moon phase integration with explicit calculated and moon_integration switches; preferred integration with automatic calculation fallback only if enabled.
- Existing history, compass, views, rain setup, and moon asset regressions passed locally.

## V1.3.6 DEV
- Larger original premium icons in header and instrument panels; responsive sizes.
- Complete eight-phase moon strip under astronomy with highlighted active phase, illumination and average synodic period.
- Existing rain setup, views and compass regression tests passed locally.

## V1.3.5 DEV
- Rain setup assistant: entity, unit, counter semantics and actual Recorder statistics checks; copyable package and card YAML.
- Generic ecowitt_ws90_pkg.yaml included; personalized sensor IDs remain in private local ZIP only.
- Existing view, compass, moon and effects regression tests passed locally.

## V1.3.4 DEV
- Sequential version numbering from V1.3.4 onward.
- Responsive Wind Focus with full-sized history beside compass on wide cards, stacked on narrow cards.
- Clean/Ambient atmospheric weather effects; optional HA weather entity; subtler glass, shared mood and original wiping.
- Full-width astronomy in Clean and Celestial, soft edge fade, original eight optimized lunar phase assets.
- Rain exterior-climate module: condensation potential, absolute humidity, temperature, humidity history.
- Updated demo, installation notes, local browser and calculation regressions. See docs/V1.3.4.md. No public release.

## V1.3.0 DEV 3
- Seven view presets and header selector, persisted preferences and detail density.
- Combined wind/gust and temperature/dew history, max gust; whole-glass clearing.
- Exact local runtime source and WebP assets imported; local browser and calculation tests.

## V1.3.0 DEV 2
- Three compass sizes, stacked wind values, stable spring and chart, history navigation.

## V1.3.0 DEV 1
- First generated steel bezel, humidity spectrum, calm-to-wind fix, horizontal astronomy and responsive layout.

## V1.2.0
- Wipeable weather effects, astronomy and historical instruments. Exact rollback ZIP remains local; not imported as a release.


**About-Darstellung (freigegebene Demo V2):** Direkter Project Hub aus den Einstellungen, Rechtliches hinter goldenem Info-i, dezenter Entwicklervermerk, vollständige Lizenz unverändert.
