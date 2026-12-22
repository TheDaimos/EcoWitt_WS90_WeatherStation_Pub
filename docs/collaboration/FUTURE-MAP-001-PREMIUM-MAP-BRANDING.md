# FUTURE-MAP-001 · Projektübergreifendes Premium Map Branding

Christian Köhler, ursprünglicher Schöpfer und Projektgründer. **FUTURE / PLANNED.**

GewitterRadar und Weather Station Premium erhalten in einem späteren Entwicklungsauftrag eine gemeinsame Premium-Kartenidentität auf Grundlage von OpenStreetMap, OpenFreeMap und MapLibre GL JS. Die laufende V3.8-Überarbeitung hat Vorrang.

## Verbindliche Ausgangspunkte

- Die Palette und Basisstile der vier Premium-Varianten Platin, Bronze, Graphit und Mitternachtsblau stammen aus [Christians Kartenstilkonzept](KONZEPT-ZUGRICHTUNG-UND-KARTENSTILE.md#b-eigene-premium-kartenstile-dwd-karte) und seiner Implementierung in `frontend/dwd-map.js` auf V3.8.45. Die vorhandenen fünf Grundstile dienen dem visuellen Vergleich und als weitere Auswahl.
- Die vereinbarten Konzepte aus [DWD-005](tasks/DWD-005-Wetter-Meldungen-Umgebung.md), [Schlachtplan F4/F5](SCHLACHTPLAN-DWD.md) und den Konzeptbildern 16/17 setzen goldene Beobachtungsringe und einen Premium-Standortmarker. Staatsgrenzen sind deutlich, Bundeslandgrenzen gold/bronze und Landkreisgrenzen in einer zweiten Farbe. Helligkeit und Strichstärken folgen der Kartenpalette. Diese Geometrien sitzen sichtbar über dem Wetter.
- Das GewitterRadar-MapLibre-Labor führt den Kartenrenderer über einen eigenen Vertrag. Der Referenzstand V0.90 definiert Referenzstandort, geodätische Radien, skalierende Aura und Zoom-/Fokuszustände getrennt von der Home-Assistant-Einbettung. Die gemeinsame Bibliothek übernimmt diese Trennung. Radiusstufen und Interaktionsregeln bleiben Produktentscheidungen. [GewitterRadar-Architektur V0.90](https://github.com/TheDaimos/gewitterradar-maplibre-dev/blob/10eb5b2614aa81443229e8254556b7c2af7cfece/docs/ARCHITEKTUR_V0_90.txt) · [Entscheidungen E-001 bis E-004](https://github.com/TheDaimos/gewitterradar-maplibre-dev/blob/10eb5b2614aa81443229e8254556b7c2af7cfece/docs/ENTSCHEIDUNGEN.md)
- Der Beobachtungsradius steuert fachliche Auswahl und Analyse. Die Kamera bestimmt die sichtbare Geografie. Zur Kartenintegration gilt das vorhandene WeatherRouter-Mosaik mit räumlichem Kontext, dem bereits in V3.8 dokumentierten GewitterRadar-Pfad.
- „Präzise“ zeigt Quelldaten in ihrer räumlichen Struktur. „Weich“ erhält den sichtbaren Kern und ergänzt außen eine sanfte Darstellung desselben Wettergebiets. Das betrifft die Grafik. Originalflächen, Warnbereich, Zeitstempel und Intensitätswerte bleiben als Quelle erhalten.
- Niederschlag, amtliche Warnflächen und andere belastbare räumliche Layer sollen gleichzeitig lesbar sein. Straßensensoren und Punktmodelle bleiben Punktdaten. Wetterfarben und Intensitäten folgen dem jeweiligen Produkt und seiner Legende.

## Geplanter Zuschnitt

Eine möglichst gemeinsam nutzbare Bibliothek soll versionierte Style-Definitionen, Typografie, Paletten, Verwaltungslayer, Standortmarker, Layer-Reihenfolge und die Präzise-/Weich-Darstellung enthalten. Projektspezifische Adapter binden die jeweiligen Karten, Navigation und Produktmarken an. WeatherRouter bleibt Datenlieferant. Kartenkamera und Beobachtungsbereich werden als eigenständige Eingänge geführt. Der laufende Polish verwendet diese Grenzen innerhalb der bestehenden Module.

Die spätere Arbeit beginnt mit einem abgeglichenen Inventar der GewitterRadar- und WSP-Varianten. Danach folgen ein Stil-Prototyp mit bestehender Engine, gemeinsame Prüfszenen für die vier Paletten, Lizenz-/Assetnachweise und schrittweise Übernahme nach Betreiberabnahme. Der aktuelle Auftrag umfasst die Planung und kompatible Modulgrenzen.

Die sichtbaren Quellenvermerke von OpenStreetMap, OpenMapTiles, OpenFreeMap und den Wetterprodukten gehören zur Kartenbibliothek und ihren Prüfszenen. Die bestehenden MapLibre-Lizenzhinweise und produktspezifischen Rechte bleiben Bestandteil der Lieferung. [OpenStreetMap Lizenz und Attribution](https://www.openstreetmap.org/copyright) · [OpenFreeMap Quick Start](https://openfreemap.org/quick_start/) · [MapLibre Style Specification](https://maplibre.org/maplibre-style-spec/layers/)
