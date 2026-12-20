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

## A2. Kern: Vorhersage aus Radarpunkten in Zugrichtung (Christians Vorgabe 2026-12-20/21)
Ziel ist **Vorhersage**, nicht Bestätigung: „Weiter vorn in Zugrichtung regnet es schon → kommt bei mir an.“
- „Sensoren“ = Radarbildpunkte (1 km, alle 5 min). DWD-Bodenstationen sind dafür zu spät (Veröffentlichung verzögert, `now` laut DWD stündlich – vor Umsetzung prüfen) und dienen nur der Mengenkorrektur im Nachgang.
- **Beobachtungsradius bis 150 km** (bisher Regler 10–100 km; Erweiterung in `model.py`, `config_flow.py`, Frontend-Validierung, Tests). Bei 40 km/h Zuggeschwindigkeit deckt 150 km gut 3½ h Vorlauf ab; Aussagekraft nimmt nach ca. 1–2 h ab, weil Zellen entstehen und zerfallen → Zuverlässigkeit je Vorlaufzeit anzeigen.
- **Granularer:** statt Einzelpunkte ein Raster per WMS GetMap (ein Bild ~300×300 km, z. B. 2 km Auflösung) je Zeitschritt – ein Abruf statt hunderter GetFeatureInfo. Falls GetMap nur Farb-PNG liefert: Farbe über Legende in mm/h zurückrechnen.
- Ablauf je 5 min (WR, gepuffert wie Nowcast): 1) Verschiebung aus 2–3 Bildern (Phasenkorrelation) → Richtung/Tempo; 2) Strahl stromaufwärts vom Standort, Proben alle 2 km bis 150 km, jeweils Mittel über Korridor ±3 km quer zur Zugrichtung; 3) Probe in Abstand d ↦ Ankunft d/v; 4) Ergebnis: Beginn, Ende, Spitze, Menge, Zu-/Abnahme entlang des Wegs, Zuverlässigkeit.
- Anzeige WSP: „Regen 12 km südwestlich · Ankunft ca. 21:40“, Profil-Diagramm Entfernung↔Zeit, Pfeil auf DWD-Karte; Vergleich mit DWD-RADVOR-Kurve.
- WR-Befehl additiv `weather_router/consumer/precipitation_motion` (Kontrakt 1).
