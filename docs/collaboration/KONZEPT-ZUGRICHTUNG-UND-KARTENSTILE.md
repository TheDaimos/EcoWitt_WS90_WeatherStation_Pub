# Konzept: Zugrichtung des Niederschlags und eigene Kartenstile
Autor: Christian Köhler · Ausarbeitung: Claude · Stand 2026-12-20 · Status: Entwurf, nicht umgesetzt

## A. Zugrichtung / Verlagerung (Fachkarte Niederschlagsentwicklung)
Ziel: „Zugrichtung: nicht bewertet“ ersetzen durch z. B. „aus Südwest · ca. 35 km/h“ – nur wenn belastbar.

- Quelle (WR, keine neue): DWD-WMS „Niederschlagsradar“ (`RV_ANALYSIS`, mm je 5 min), kleines Raster statt Punkt.
- WR-Befehl additiv: `weather_router/consumer/precipitation_motion` (Kontrakt 1, Punktkontext).
- Zwei Beobachtungsbilder (t−10 min, t), 64×64 px über ±40 km per GetMap (falls Rohwertformat verfügbar), sonst 7×7-Gitter aus GetFeatureInfo.
- Verfahren: Phasenkorrelation → Verschiebung (dx, dy) → Richtung (woher, 16-teilig) und km/h.
- Güte: Echo-Anteil < 5 % oder Spitzenverhältnis < 1,3 → `not_assessable`.
- Puffer wie Nowcast (Hintergrund alle 5 min nur für angefragte Punkte).
- WSP: „aus SW · 35 km/h“, Unterzeile „Radarverlagerung der letzten 10 min“; optional Pfeil auf der DWD-Karte.
- Tests: verschobener Gauß-Fleck → bekannte Richtung/Geschwindigkeit; leeres Bild → not_assessable.
- Offene Frage: liefert der DWD-GeoServer Rohwerte per GetMap (`image/tiff`, `application/bil`)?

## B. Eigene Premium-Kartenstile (DWD-Karte)
| Stil | Land | Wasser | Straßen | Grenzen | Schrift |
|---|---|---|---|---|---|
| Platin (hell) | #e9ebee | #c9d3dc | #ffffff / #b9c0c8 | #c9a765 | #4a5260 |
| Bronze (hell, warm) | #efe6d8 | #c8d4d8 | #f8f1e6 / #c8a882 | #9c6b3a | #5a4632 |
| Graphit (dunkel) | #22262b | #151a20 | #3a4048 | #c9a765 | #b8bec6 |
| Mitternachtsblau (dunkel) | #101c2a | #0a1320 | #26394b | #c9a765 | #a9b8c8 |

- Basis OpenFreeMap „positron“/„dark“, Farben im Browser per `setPaintProperty` je Ebenentyp; kein eigener Kachelserver, keine Marken/Logos, Attribution bleibt.
- Vier weitere Kacheln in „Kartenstil · DWD-Karte“ mit Live-Vorschau. PMTiles später nur mit Freigabe.

## Reihenfolge
1. Nowcast (WR 1.0.6.4) bei Regen und Radar auf der Karte (WSP 3.8.34) bestätigen.
2. Premium-Kartenstile (nur WSP, geringes Risiko). 3. Zugrichtung (WR + WSP).
