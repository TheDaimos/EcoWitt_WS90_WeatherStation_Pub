# Weather Station Premium 3.9.5 DEV · Prüfbericht Himmelsoptionen

Christian Köhler, ursprünglicher Schöpfer und Projektgründer.

Stand 30.12.2026, Linie `WSP-3.9.xx`, Grundlage 3.9.4 `b77e074`. Echter Home Assistant 2026.10.4 mit Premium Map Engine 0.11.7-dev, Ersatzkarte, erfundene Werte, öffentlicher Testort, Uhr auf 30.12.2026 02:00 MEZ gestellt.

| Prüfung | Ergebnis |
|---|---|
| `test-v395-sky-options.mjs` | 5/5 |
| `ha-sky-v395.py` (T14–T15) | 0 Fehler |
| `ha-map-v394.py` als Rückfallprüfung | 0 Fehler |
| Node-Gesamtlauf | 297 Tests, 15 Fehler wie Ausgangsstand, keiner davon neu |

- Vorgabe: Automatisch, Sternbilder, Funkeln; 35 Sternbilder über dem Horizont (z. B. Andromeda, Widder, Fuhrmann).
- Einstellungen: drei Gruppen, je genau eine Option gewählt; Wahl wirkt nach Wiederöffnen und sofort bei offener Karte.
- Sterne aus: keine Sterne, Mond bleibt. Sonne und Mond aus: Himmel leer.
- Nach Neuladen bleibt die Wahl erhalten. Interne Karte: Optionen ausgeblendet.

![Einstellung](bilder/t14-einstellung-himmel.jpg)
![Sternbilder](bilder/t14-sternbilder.jpg) ![Nur Sterne](bilder/t14-nur-sterne.jpg) ![Sterne aus](bilder/t14-sterne-aus.jpg)

Leistung auf dem Telefon beurteilt nur Christian.
