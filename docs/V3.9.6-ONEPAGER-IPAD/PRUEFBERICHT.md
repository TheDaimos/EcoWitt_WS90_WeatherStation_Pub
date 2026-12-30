# Weather Station Premium 3.9.6 DEV · Prüfbericht One-Pager auf iPads

Christian Köhler, ursprünglicher Schöpfer und Projektgründer.

Stand 30.12.2026, Grundlage 3.9.5 `6db0ab8`. Chromium; iPad-Größen in CSS-Pixeln, 56 px HA-Kopfzeile abgezogen. Simulierte Demowerte.

| Gerät | Ausrichtung | vorher Überstand | jetzt | Verkleinerung |
|---|---|---|---|---|
| iPad mini | hoch / quer | +235 / +160 px | passt / passt | 0,81 / 0,81 |
| iPad 11" | hoch / quer | +74 / +83 px | passt / passt | 0,92 / 0,88 |
| iPad Pro 11" | hoch / quer | +63 / +69 px | passt / passt | 0,94 / 0,91 |
| iPad Pro 13" | hoch / quer | +113 / 0 px | passt / passt | 0,90 / unverändert |

Weitere Prüfungen: ruhig ohne Größenänderung, Detailansicht mit Kopf in voller Größe, Rückkehr wieder eingepasst, Telefon 390 px unverändert, `fit_screen: false` schaltet ab, keine Seitenfehler.
Echtes Home Assistant (Dashboard und Seitenleisten-Panel, iPad 11" hoch/quer, iPad mini quer): kein Scrollen, keine Seitenfehler. Dort ohne Stationssensoren, die Verkleinerung selbst wird deshalb mit der Demo geprüft.
Node-Gesamtlauf: 297 Tests, 15 Fehler wie Ausgangsstand.

Offen für Christian: Safari/WebKit und Companion-App auf dem echten iPad, Lesbarkeit beim iPad mini (0,81).

![iPad 11 quer](bilder/v396-ipad-11-quer.jpg) ![iPad 11 hoch](bilder/v396-ipad-11-hoch.jpg) ![iPad mini hoch](bilder/v396-ipad-mini-hoch.jpg)
