# Weather Station Premium 3.9.4 DEV · Prüfbericht Himmelslicht und Kartengröße

Christian Köhler, ursprünglicher Schöpfer und Projektgründer.

Stand 30.12.2026, Linie `WSP-3.9.xx`, Grundlage 3.9.3 `bc482e4`. Geprüft in einem echten Home Assistant 2026.10.4 mit Premium Map Engine 0.11.7-dev, Ersatzkarte und erfundenen Werten an einem öffentlichen Testort.

## Ergebnis
| Prüfung | Ergebnis |
|---|---|
| `test-v394-sky-size.mjs` | 5/5 |
| `ha-map-v394.py` (T10–T13) | 0 Fehler |
| `ha-terrain-v393.py` als Rückfallprüfung | 0 Fehler |
| Node-Gesamtlauf | 292 Tests, 15 Fehler wie Ausgangsstand, keiner davon neu |

## T10 Himmelslicht (30.12.2026, Ortszeit)
- 02:00: keine Sonne; Mond 18° hoch, Azimut 121°, Quelle `caller`.
- 12:00: Sonne 15° hoch, Azimut 175° (Süden).
- 16:30: Sonne untergegangen.

![Nacht](bilder/t10-himmel-nacht-0200.jpg) ![Mittag](bilder/t10-himmel-mittag-1200.jpg) ![Dämmerung](bilder/t10-himmel-daemmerung-1630.jpg)

## T11–T13 Kartengröße
- Desktop: Normal 300 px, Groß 680 px (gespeichert), Vollbild 1280×1000; Zeichenfläche passt jeweils.
- Android 412×915: Browser-Vollbild. iPhone 390×844 ohne Vollbild-Schnittstelle: eigene oberste Ebene, alle vier Bildschirmecken zeigen die Karte, Esc schließt nur das Vollbild.
- Interne Karte: Groß 680 px, Vollbild 1280×1000.

![Groß](bilder/t11-gross.jpg) ![Vollbild](bilder/t11-vollbild.jpg) ![iPhone Vollbild](bilder/t12-iphone-hoch-vollbild.jpg) ![Intern Vollbild](bilder/t13-intern-vollbild.jpg)

## Hinweise
- Im echten Browser-Vollbild beendet der Browser selbst das Vollbild mit Esc; die Karte kehrt dann auf die vorige Größe zurück.
- Leistung auf dem Telefon beurteilt nur Christian.
