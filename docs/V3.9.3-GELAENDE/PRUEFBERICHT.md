# Weather Station Premium 3.9.3 DEV · Gelände auf der Premiumkarte · Prüfbericht

Christian Köhler, ursprünglicher Schöpfer und Projektgründer.

Grundlage ist 3.9.2 DEV (`53390c2`, Zweig `WSP-3.9.xx`). Gebaut wurde gegen die Premium Map Engine 0.11.7-dev (Engine 0.10.4-dev), Zweig `PME-0.11.xx` `9ddf2f3`. Das Paket ist lokal aus diesem Stand gebaut.

**Unverändert:**
- PME, GewitterRadar, WeatherRouter und DRA
- die interne Kartenengine (`dwd-map.js`)

## Umsetzung (`frontend/map-engine.js`)

- **Anfrage:** `REQUEST.optional` enthält `terrain.relief3d`, `required` nicht.
- **Einstellung „Gelände“:**
  - Stellungen Aus · Schattierung · Schattierung und 3D, Vorgabe Schattierung.
  - Je Browser gespeichert unter `wsp.dwd.map.terrain.v1`, wie der Kartenstil.
  - Nur bei gewählter PME sichtbar; eigene Knöpfe im Stil der Wetterstation, kein Auswahlfeld des Betriebssystems.
- **Szene beim Aufbau:** `link.mount(canvas, { …, scene: terrainScene() })` mit `shading`, `shadingStrength`, `terrain` und `exaggeration: 1`. `shading` und `terrain` stehen immer drin, auch bei „Aus“.
- **Umschalten:** über `card.map.setScene()` ohne Neuaufbau. Die Stärke folgt dem Stil (dunkel 1,7, hell 0,8) und wird in `syncMapStyle()` neu gesetzt.
- **`terrainAvailable === false`:** Der vereinbarte Hinweis erscheint unter der Karte und in den Einstellungen. Es gibt keinen Fehler und keinen Rückfall.
- **Profil ohne `terrain.relief3d`** (ältere PME oder nicht aktivierte Revision): Die Karte bleibt flach. Die Einstellung sagt „Gelände ist in dieser Fassung der Premium Map Engine nicht freigegeben. Die Karte bleibt flach.“
- **Quellenvermerk:** kommt vollständig über die Quellenzeile der Engine (`slot._credits`). Am Aufbau der Zeile ist nichts geändert.

## Prüfungen

| Prüfung | Ergebnis |
|---|---|
| `node --test frontend/tests/test-v393-terrain.mjs` | 6/6 |
| `node --test frontend/tests/*.mjs` | 287 Tests: 272 bestanden, 15 fehlgeschlagen. Das sind genau die 15 Fehler, die schon vor 3.9.3 bestanden, Namen gleich |
| `pytest tests` (HA 2026.10.4, Python 3.14) | 104 bestanden, 4 fehlgeschlagen; 3.9.2 identisch |
| PME-Prüfstand `tests/ha/wsp.py <Wetterstation>` (echtes HA, beide Projekte) | **0 Fehler**, 63 Prüfungen. Der Lauf fand vor der letzten Anpassung der Einstellungszeile statt: Beschriftung links, Knöpfe rechts, nur Markup und CSS |
| `frontend/tests/ha-terrain-v393.py --alt premium_map_engine-0.11.6-dev.zip` (echtes HA, beide Projekte) | **0 Fehler**, 53 Prüfungen |

Der Geländelauf in einem echten Home Assistant 2026.10.4 hat ein frisches Konfigurationsverzeichnis, Chromium und SwiftShader. Die Pakete sind die Wetterstation 3.9.3 sowie PME 0.11.6 und 0.11.7. Nachgestellt sind der WeatherRouter (Werte erfunden), die DWD-Radarbilder und die Grundkarte (Natural-Earth-Ersatzkacheln, OpenFreeMap ist hier nicht erreichbar). Der Prüfort liegt am Harzrand im DGM200-Bereich.

| Nr. | Fall | Ergebnis |
|---|---|---|
| T0 | interne Karte gewählt | Einstellung verborgen, Vorgabe Schattierung, kein Auswahlfeld |
| T9 | **alte PME 0.11.6 ohne Funktion** | PME zeichnet flach, kein Höhendaten-Hinweis, Einstellung nennt die fehlende Freigabe |
| T9 | Aktualisierung auf 0.11.7, Revision 2 noch nicht aktiv | weiter flach mit Hinweis |
| T9 | Revision 2 unter „Updates“ aktiviert | Gelände verfügbar |
| T1 | **ohne Höhendaten** | PME zeichnet, `terrainAvailable` ist false, Hinweis unter der Karte und in den Einstellungen; bei „Aus“ kein Hinweis |
| T2 | **mit Höhendaten** (`fixtures/dem` nach `.cache/premium_map_engine/terrain`), Vorgabe Schattierung aus Höhenquelle | Quellenvermerk vollständig |
| T2 | alle drei Stellungen bei offener Karte | ohne Neuaufbau, gleiche Zeichenfläche |
| T2 | alle drei Stellungen über die Einstellungen | gespeichert und nach dem Wiederöffnen wirksam |
| T5 | Ansicht verlassen und wiedergekommen | 3D bleibt |
| T3 | **Stilwechsel bei 3D**: Hell, Mitternacht, Graphit | 3D bleibt, Stärke 0,8 bzw. 1,7, auch über `syncMapStyle` bei offener Karte |
| T4 | **drehen und neigen** (0°/0°, 60°/−35°, 45°/120°): innere Punkte der Warnflächen | 38/38, 97/97 und 77/77 am über das Gelände projizierten Ort getroffen |
| T4 | Messpunkte, Regenpunkt, Pegel | 5/5, 4/4, 9/9; Pegel in der gedrehten Ansicht 3/3 |
| T4 | Radar | vorhanden, Kamera ohne Nachlaufen |
| T6 | **Hochformat** 412, 390, 360 px | Vermerk „© GeoBasis-DE / BKG (2026) dl-de/by-2-0 (Daten verändert)“ vollständig, nicht abgeschnitten, kein Knopf verdeckt; Einstellungsknöpfe ganz im Bild |
| T7 | Aus | keine Schattierung, kein 3D |
| T8 | interne Karte | wie bisher, kein Höhenvermerk |
| – | Seiten- und HA-Protokoll | ohne eigene Fehler und Warnungen |

Bilder: [bilder/](bilder/)

## Nicht geprüft

- **Leistung, Wärme und Akku auf dem Telefon:** beurteilt Christian.
- **Echte OpenFreeMap-Kacheln:** im Prüfstand ersetzt.
- **Laden der Höhendaten über die PME-Verwaltung:** Der Lauf kopiert die Prüfdaten direkt, wie im Auftrag vorgegeben.
- **Installation auf VM101 und VM109:** nicht vorgenommen.
