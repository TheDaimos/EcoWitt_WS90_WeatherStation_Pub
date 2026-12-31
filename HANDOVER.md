**V3.9.10 DEV · DWD-Radar blieb leer (31.12.2026).** `frontend/map-engine.js` `makeTileStore`: Schlüssel Adresse + `frame` (Radarzeit von der Engine), `maxAge` 5 min, geladen wird `e.url`; `loadTile` reicht `frame` durch. Rückfall 3.9.9.

---

**V3.9.9 DEV · Radar vollständig, Fahrbahnzustand antippbar, Kartenwerkzeuge (30.12.2026).** `frontend/map-engine.js`: `radarArea()`, `radarAreaCovers()` und `refreshPmeRadar` (Rand 3 × 3, neue Anfrage nur bei Verlassen, anderer Kachel-Zoomstufe oder nach 5 min, Fehlversuch nach 45 s); Abschnitt „Kartenwerkzeuge“ (`makeTool`, `toolPlacement`, `readToolPositions`, Speicher `wsp.dwd.map.tools.v1`), `paintRadarTool`, Präzise/Weich nicht mehr in der Fußzeile; Vollbild-CSS mit `wsp-credits-open`; `makeTileStore` (gemeinsamer Kachelvorrat, 6 parallel, 2 Wiederholungen) hinter `loadTile`. `frontend/fachkarten.js`: `kpiMarkup` (Kennzahl mit `details` als `<details>`), `roadStationDetails`. `frontend/dwd-messages.js` `roadInputs`: Rückgriff auf `sensor.wetterstation_fahrbahnzustand`.`messstellen`. `road.py`: Attribut `messstellen` erweitert, `observed_at` je Messstelle.

Rückfall 3.9.8 `382fd1a`.

---

**V3.9.8 DEV · Fahrbahnzustand aus mehreren Messstellen, Mond aus WeatherRouter (30.12.2026).** `frontend/dwd-road.js`: `combineRoadStations()`, `assessRoad()` als Hülle um `assessRoadCore()` (eigene Station → Nass, `road_condition_source`, `stations`), `localEvidence().rainConfirmed`. `frontend/pro-diagnostics.js`: `refreshRoadWeather` holt zusätzlich `weather_router/consumer/road_ring` (nur wenn `weather.observation.road_surface_condition` angeboten wird), `normalizeRoadRing`, `roadRingRadius`, Snapshot-Feld `ring`; `moonRouterEnabled` Standard an. `frontend/dwd-messages.js` `roadInputs`: Ring vor Einzelmessstelle. `frontend/fachkarten.js` `roadConditionSub`, Messstellenzeile. Python `road.py`: `combine_road_stations`, `assess_road`/`_assess_road_core`, `build_inputs(…, ring, max_km)`, Abruf `async_consumer_road_ring`.

Abhängigkeit: WeatherRouter 1.0.7.5 (`road_ring`, Stationsring-Fix). Ältere WR: nächste Messstelle wie bisher.

Rückfall 3.9.7 `5e68c20`.

---

**V3.9.7 DEV · Taschenuhr-Fenster (30.12.2026).** `frontend/silvester-watch.js`: Dialog in voller Höhe (Telefon: ganzer Bildschirm), Titelzeile als Überlagerung. Die Unschärfe beim Zoomen behebt Silvester-countdown-pub (`watch-zoom.js`, Klasse `moving`). Rückfall 3.9.6 `a068b4f`.

---

**V3.9.6 DEV · One-Pager auf iPads (30.12.2026).** `frontend/weather-station-premium.js`: `_syncOneZoom()` am Ende von `_syncAdaptive()`, Konstanten `ONE_ZOOM_MIN=.78`, `ONE_ZOOM_WIDTH=700`; CSS `.shell[data-one-zoom=true]>header|.overview{zoom:var(--one-zoom)}`. Während verkleinert wird, bleibt das Einpassen (`oneFit`) aus.

Prüfen: `python3 tools/build-demo.py` dann `python3 frontend/tests/test-v396-onepager-ipad.py [Bilder]` · echtes HA `python frontend/tests/ha-onepager-v396.py --pme <PME mit dist/>`.

Rückfall 3.9.5 `6db0ab8`.

---

**V3.9.5 DEV · Himmelsoptionen (30.12.2026).** `frontend/map-engine.js`: `SKY_OPTIONS`, `readSky()`/`saveSky()`, `skyScene()`, `applySky()` (nach Mount), `chooseSky()`; Einstellung `skyMarkup()` in `mapEngineSetting()`, Klick über `data-aie-map-sky`/`data-sky-value`.

Prüfen: `node --test frontend/tests/test-v395-sky-options.mjs` · echtes HA `python frontend/tests/ha-sky-v395.py --pme <PME mit dist/> --shots …`.

Rückfall 3.9.4 `b77e074`.

---

**V3.9.4 DEV · Himmelslicht und Kartengröße (30.12.2026).** Alles in `frontend/map-engine.js`:
- `skyLight(s)` setzt Sonne/Mond über `setLighting('auto', sun, moon, {time, lngLat})`; Aufruf nach Mount, Kamerabewegung, Minutentakt (`s.skyTimer`).
- `MAP_SIZES`, `chooseMapSize()`, `ensureSize()`, `enterFull()`/`leaveFull()`; Ersatz-Vollbild als `dialog.wsp-map-layer` (Kartenfläche zieht um und kehrt über einen Kommentar-Marker zurück).

Prüfen:
- `node --test frontend/tests/test-v394-sky-size.mjs`
- echtes HA: `python frontend/tests/ha-map-v394.py --pme <premium-map-engine-dev mit dist/> --shots …` (Voraussetzungen wie 3.9.3)

Leistung auf dem Telefon beurteilt nur Christian. Rückfall 3.9.3 `bc482e4`.

---

**V3.9.3 DEV · Gelände auf der Premiumkarte (29.12.2026).** Alles in `frontend/map-engine.js`:
- `TERRAIN_*`, `terrainScene()`, `chooseTerrain()`, `terrainState()`; Einstellung in `mapEngineSetting()`.
- PME-Funktion `terrain.relief3d` optional.
- Szene immer mit `shading`/`terrain` an `link.mount`; Umschalten über `card.map.setScene`.

Prüfen:
- `node --test frontend/tests/test-v393-terrain.mjs`
- echtes HA: `python frontend/tests/ha-terrain-v393.py --pme <premium-map-engine-dev mit dist/> [--alt <älteres PME-Paket>] --shots …`
  - Python 3.14 mit `<PME>/tests/ha/requirements.txt` und `mapbox-vector-tile`
  - Höhendaten aus `<PME>/fixtures/dem`

Leistung auf dem Telefon beurteilt nur Christian. Rückfall 3.9.2 `53390c2`.

---

# Weather Station Premium · aktuelle Entwicklungsübergabe

Christian Köhler, ursprünglicher Schöpfer und Projektgründer.

**V3.9.2 DEV · Dynamic Lunar Engine (Auftrag WSP-LUNAR-ENGINE-001, 29.12.2026).** Alle Mondansichten rendern über `frontend/lunar-engine/` (eine Instanz, `sharedLunarEngine()`); Karten-Adapter `frontend/lunar-view.js` (`data-lunar`-Attribute). Master nur über `tools/build-lunar-assets.py` erzeugen; Laufzeit mit `tools/build-current-runtime.py` abgleichen; Pakete mit `tools/build-marketplace-zip.py` (Gate < 99 000 000 Byte komprimiert und entpackt). Originale: `artwork/originals/lunar-v3.9.1/`, `artwork/originals/v3.8.66/` – nie überschreiben. Prüfungen: `node --test frontend/tests/test-lunar-engine.mjs`, `python3 frontend/tests/test-v392-lunar.py --out …`, Dauerlauf `soak-v392-lunar.py`. Labor: `docs/WSP-LUNAR-ENGINE-001/lab/` (mit `python3 -m http.server` im Repository-Wurzelordner). Rückfall 3.9.1 `3a45e60`. [Bericht](docs/WSP-LUNAR-ENGINE-001/BERICHT_CHATGPT.md)

---

Vorheriger Stand:

**V3.9.1 DEV · Schutz vor Phantomfingern auf der internen Karte (Christian, 28.12.2026, 18:43).** `frontend/touch-guard.js` ist eine unveränderte Kopie von `platform/client/touch-guard.js` der Premium Map Engine; Änderungen nur dort vornehmen und dann übernehmen. Rückfall 3.9.0 `c5c5767`. Offen: Sichtprüfung auf dem Android-Gerät.

**V3.9.0 DEV · Kartenengine wählbar, optionale Premium Map Engine (Auftrag PME-01).** Linie `WSP-3.9.xx`, Grundlage und Rückfall 3.8.65 `182ba4a` (`WSP-3.8.xx`, FINAL `v3.8.65`). Alle Kartenansichten sprechen mit `frontend/map-engine.js`; dahinter die unveränderte interne Karte oder die PME. Pilot ist die DWD-Karte, Vorgabe Aus. [Architektur, Prüfungen, Grenzen und nächste Schritte](docs/WSP-V3.9.0-KARTENENGINE.md). Offen: Christians Sichtprüfung auf VM109 mit echten Wetterdaten und Geräten.

---

Vorheriger Stand:

**V3.8.65 DEV · verbindlicher WeatherRouter-Nachtrag zur Begrüßung.** Mehrwert, autorisierte öffentliche Projektseite und Repository-URL zum Kopieren; optionale separate HA-Integration. [Technische Übergabe und verbindlicher Prüfplan](docs/WSP-V3.8.65-WEATHERROUTER.md). **Release-Reihenfolge: WeatherRouter 1.0.5 FINAL vor WSP 3.8 FINAL. Kompatibilität mit dem tatsächlichen öffentlichen FINAL-Build bleibt ungeprüft und vor WSP-Finalisierung verpflichtend.** Die 3.8.64-Karten-/Warnungscenter-/Überlaufkorrekturen bleiben erhalten. Keine PME-Integration in diesem Releasezyklus. 13 gezielte Tests, sieben Breiten, native Kopier-/Rückwegprüfung, separate Portable-Datei und Kartenregression bei 320px bestanden. [QA-Nachweis](docs/WSP-V3.8.65-QA.json); [Liefernachweis](docs/WSP-V3.8.65-DELIVERY.json). Rückfall `8c6757ff2bc426d1b1772700fc5b4a50e277a38f`. Keine VM-/FINAL-/PROD-Freigabe.

---

Vorheriger Stand:

**V3.8.64 DEV · Kartenquellen und Warnungsmenü korrigiert.** OpenFreeMap-/OpenMapTiles-/OpenStreetMap-Quellen dauerhaft unter der Karte, keine verdeckende Bubble oder doppelte Attribution. Warnungscenter-Menüeintrag mit korrekter Textspalte. [Ursache, Module, QA und Grenzen](docs/WSP-V3.8.64-KARTENQUELLEN.md); [Liefernachweis](docs/WSP-V3.8.64-DELIVERY.json). 28 gezielte Tests, vier native Browserbreiten und die separat geladene Portable-Datei bestanden. [QA-Nachweis](docs/WSP-V3.8.64-QA.json); Paket- und Remote-Nachweise im Liefernachweis. Rückfall `25ebb0a788296c5e038ef8d4f51165a6470910b2`. Willkommen/Über/Footer/AIE/WR/PME unverändert. Keine VM-/FINAL-Freigabe.

---

Vorheriger Stand:

**V3.8.63 DEV · WSP-WELCOME-001: Umsetzung und gezielte QA abgeschlossen.** Eigenständige Begrüßung, optionale PRO-Statusanzeige, familienweiter Browser-Schlüssel und zusätzlicher Einstellungsmenüpunkt implementiert. [Technische Übergabe und ausgeführte QA](docs/WSP-WELCOME-001-V3.8.63.md). 29 gezielte JS-Tests, sieben Browserbreiten, vier Vorher-Nachher-Paare, native Interaktionen und separat geprüfte Portable-Demo bestanden. [QA-Nachweis](docs/WSP-WELCOME-001-QA.json), [Grafikinventar](docs/WSP-WELCOME-001-GRAFIKINVENTAR.json). Paketierung/abschließender Remote-Abgleich werden im [Liefernachweis](docs/WSP-WELCOME-001-DELIVERY.json) dokumentiert. Rückfall `f8271ed28a8270b8ee8e4294f92867a4f7d7dbee`. WeatherRouter unverändert; keine VM-/FINAL-Freigabe.

---

Vorheriger Stand:

25.12.2026 · **V3.8.62 DEV-Kandidat – kompakter saisonaler Header**.
[Layoutänderung, Prüfnachweis und Abnahme](docs/dwd/WSP-V3.8.62-HEADER.md). Rückfall 3.8.61: bb6b4c089c45e442c050118bc91225b576f4c00f. Warnungsdropdown und WR unverändert. Keine FINAL-/PROD-Freigabe.

---

## Vorheriger Stand


Christian Köhler, ursprünglicher Schöpfer und Projektgründer.

25.12.2026 · **V3.8.61 DEV-Kandidat: Wetter-Meldungen als zentraler Warnungsbereich**.
[Befund, Umsetzung, 74 gezielte JS-Tests und offene Browser-/Paket-/VM109-Abnahme](docs/dwd/WARNCENTER-V3.8.61.md). Basis/Rückfall c3acc7ac381d48b7608dac489828422367e3ac74. WR 1.0.7.3 bleibt unverändert. Keine FINAL-/PROD-Freigabe.

---

## Vorheriger Stand 3.8.60


Christian Köhler, ursprünglicher Schöpfer und Projektgründer.

24.12.2026 · **V3.8.60 DEV – DWD-Warngebietsreparatur und Premium-Warnungscenter.** Ausgang V3.8.59 / `361601b1239563493ca0a30f904ee91d0bd4f90f`, ausschließlich `develop/v3.8`. Partner WR 1.0.7.3 / Loader 360 / Bridge 7 auf `deploy/dev`, Ausgang 1.0.7.2 / `c421d7c58992aef72fa3c07f351f93c8a1292f5d`.

[Technischer Bericht und tatsächliche QA](docs/dwd/WARNCENTER-V3.8.60.md), [Grafikinventar](docs/dwd/WARNCENTER-GRAFIKINVENTAR.json), [fortlaufende Checkpoints](docs/collaboration/WARNCENTER-2026-12-24.md). Claudes Sensorik, Selbstkorrektur, Radar und Premium-Assets bleiben die Entwicklungsgrundlage. Zwischenstände sind separat gesichert; keine Neuimplementierung dieser Bereiche.

**Bereitstellung abgeschlossen, manuelle DEV-Abnahme ausstehend.** [Artefakte, Source-SHAs und SHA-256](docs/dwd/WARNCENTER-V3.8.60-DELIVERY.json). Paketierter WSP-Source `117881706bf80571c1c54479a593e003b09c8b41`, WR-Source `50443665cc0f023cabf033b39cb0308e3f6637d6`. Nachfolgender Übergabecommit ändert nur Dokumentation; Runtime und Paketierungsinputs bleiben unverändert.

76 JS-, 44 reine Python- und 17 WR-Tests bestanden. 16 abschließende Browser-Szenarien mit identischem Runtime-Manifest: native ESM 390/768/1280px sowie sieben Szenarien in der tatsächlichen Einzel-HTML-Datei. 39 Grafikvarianten mindestens 4× nutzbare native Pixel. Installations-ZIPs vollständig wieder eingelesen, Dateien/Manifeste/Hashes geprüft; WSP 388 verwaltete Dateien / 113569006 Bytes innerhalb des bestehenden DRA-Limits. Keine HA-/Geräte-/FINAL-Abnahme behauptet. Keine Installation oder VM-Änderung ausgeführt.

**Nächster Schritt: gemeinsame manuelle DEV-Abnahme auf VM109. Keine Installation, Konfiguration, Neustarts oder FINAL-/PROD-/develop-v3.7-Änderung ohne separate Freigabe.** Historische Übergabe: [docs/collaboration/HANDOVER.md](docs/collaboration/HANDOVER.md).
