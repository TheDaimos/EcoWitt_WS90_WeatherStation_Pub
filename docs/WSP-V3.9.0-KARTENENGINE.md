# Weather Station Premium 3.9.0 DEV · Kartenengine und optionale Premium Map Engine

Christian Köhler · Auftrag PME-01 vom 28.12.2026 · Zweig `WSP-3.9.xx` · Grundlage und Rückfall: 3.8.65, `182ba4a` (`WSP-3.8.xx`, FINAL `v3.8.65`)

**Status: REVIEW.** Abnahme nur durch Christian. Keine FINAL-Veröffentlichung, keine Installation durch Claude.

## Was neu ist
Einstellungen → **Kartenengine** → „Premium Map Engine (PME) verwenden“: Aus oder An, Vorgabe Aus. Die Wahl gilt je Browser, wie der Kartenstil: Ein Tablet kann die interne Karte behalten, während der Desktop die PME benutzt.

| Zustand | Bedeutung |
|---|---|
| Nicht installiert | Home Assistant kennt die PME nicht |
| Installiert, aber nicht aktiviert | Schalter steht auf Aus; es gibt keine Anmeldung bei der PME |
| Verfügbar und betriebsbereit | gewünscht, geprüft, gerade keine Karte offen |
| Wird initialisiert | Verbindung oder Karte startet |
| Aktiv und in Verwendung | die offene Karte zeichnet die PME |
| Teilweise verfügbar | zeichnet, aber eine Kartenfunktion fehlt im Profil |
| Nicht erreichbar | vorübergehend: PME antwortet nicht |
| Inkompatibel | dauerhaft: Fassungen passen nicht; kein selbsttätiger neuer Versuch |
| PME-Fehler – interne Kartenengine aktiv | Module, Start oder Grafik fehlgeschlagen |

„Gewünscht“ und „Verwendet“ stehen immer getrennt darunter.

## Architektur
```
Ansichten (weather-station-premium.js, fachkarten.js, warning-center.js)
        → map-engine.js   Schnittstelle: mountMap · updateMap · refreshRadar · destroyMap
             → dwd-map.js            interne Kartenengine, unverändert
             → PME über Home Assistant  Handshake, Karte, Rückmeldung
```
- **Eine Karte je Platz.** Beim Wechsel weicht die interne Karte erst, wenn die PME angemeldet und geladen ist.
- **Inhalte bleiben hier.** Die PME bekommt fertige Angaben und holt nichts selbst. Radarkacheln lädt weiter die Wetterstation; das Anmeldezeichen steht nur im Kopf der Anfrage und geht nur an Home Assistant.
- **WeatherRouter unverändert:** dieselben Anfragen, dieselben Verträge.
- **Verbindung:** nur über die vorhandene Verbindung zu Home Assistant, keine Adressen, kein Dienst im Internet. Der Client der PME wird erst geladen, wenn er gebraucht wird.
- **Speicher:** `localStorage`, Schlüssel `wsp.map.engine.v1` (`own` oder `pme`).

### Rückfall
| Ereignis | Verhalten |
|---|---|
| PME fehlt, antwortet nicht, passt nicht | interne Karte, Hinweis darunter |
| Grafik des Geräts fällt aus und kommt 12 s nicht zurück | interne Karte am selben Ausschnitt |
| PME verschwindet, während ihre Karte läuft | Bild bleibt stehen; nach 45 s ohne Antwort interne Karte |
| Home Assistant startet neu | Bild bleibt stehen, danach neue Anmeldung |
| Wiederverbindung | vorübergehende Fehler: nach 15 s, 1 min und 5 min je ein Versuch, dann nur über „Erneut verbinden“. Nach einem Grafikausfall frühestens nach 1 min, und nie, bevor die interne Karte fertig aufgebaut ist |

Der Wunsch bleibt in jedem Fall gespeichert.

### Pilot
Die **DWD-Karte** wurde gewählt, weil sie die meisten Inhalte bündelt: Radar DWD/OPERA, Warnflächen, Beobachtungsraum mit Stufen, Messstellen, Pegel, Zugrichtung, nächster Regen, nächster Blitz. Beide Engines bekommen dieselben Angaben.

Bewusste Unterschiede: Die PME schreibt Werte und Entfernungen an die Karte, zeigt die Zugrichtung als Strecke einer Stunde und Niederschlag der Messstellen je 10 Minuten statt je Stunde. Stile: Platin, Bronze, Graphit und Mitternachtsblau heißen gleich; Hell → Meteo Light, Farbig → Aurora Color, Kräftig → Aurora Light, Dunkel → Meteo Dark, Nachtblau → Aurora Dark.

Warnungen ohne amtliche Stufe zeichnet die PME ab Engine 0.10.1 grau mit „ohne Stufenangabe“. Mit Engine 0.10.0 nennt die Fußzeile sie als nicht darstellbar.

## Geänderte Dateien
`frontend/map-engine.js` neu · `weather-station-premium.js`, `fachkarten.js`, `warning-center.js` (Aufrufe über die Schnittstelle) · `aie.js` (Einstellungen) · `tools/build-current-runtime.py` · Versionsangaben · `deploy-relay-channel.json` (Zweig `WSP-3.9.xx`) · `frontend/tests/test-map-engine.mjs` neu. Grafiken unverändert.

## Prüfungen
| Art | Prüfung | Ergebnis |
|---|---|---|
| automatisch | `node --test frontend/tests/*.mjs` | 246 von 261; dieselben 15 Fehlschläge wie in 3.8.65 (veraltete Erwartungen) |
| automatisch | davon neu: `test-map-engine.mjs` | 10/10 |
| automatisch | `tests/unit` | 88/88 |
| automatisch | `tests/integration` | 14 bestanden, 4 Fehlschläge wie in 3.8.65 |
| echtes Home Assistant 2026.10.4 mit Browser im Testsystem | `tests/ha/wsp.py` im PME-Repository, 13 Fälle des Auftrags | 59 Einzelprüfungen und 7 zur Aktualisierung, 0 Fehler, [Abnahmematrix](https://github.com/TheDaimos/premium-map-engine-dev/blob/main/docs/ABNAHME_PME-01.md) |
| **nicht geprüft** | VM109, echte Wetterdaten, echte Geräte, Safari | Christian |

Im Testsystem war der WeatherRouter nachgestellt, seine Werte waren erfunden.

## Bilder
Testsystem, Wetterdaten erfunden, Grundkarte ohne Orte und Straßen: [intern](bilder-3.9.0/03-karte-intern.webp) · [mit PME](bilder-3.9.0/05-karte-pme.webp) · [Wetter-Meldungen](bilder-3.9.0/05b-wetter-meldungen.webp) · [Einstellungen](bilder-3.9.0/02-installiert-aus.webp) · [Rückfall](bilder-3.9.0/06-rueckfall-grafik.webp) · [nicht erreichbar](bilder-3.9.0/07-nicht-erreichbar.webp) · [iPad](bilder-3.9.0/08-ipad-pme.webp) · [Android](bilder-3.9.0/10-android-pme.webp)

## Grenzen
- Die Wahl gilt je Browser, nicht für alle Geräte zugleich.
- Nach einem Neustart baut Home Assistant das Dashboard neu auf; eine offene Fachkarte schließt sich dabei, wie in 3.8.
- Warnungscenter, Vorschaubilder und weitere Ansichten folgen erst nach Christians Sichtprüfung.

## Nächste Schritte
1. Christian: Sichtprüfung auf VM109, [Anleitung](https://github.com/TheDaimos/premium-map-engine-dev/blob/main/docs/ABNAHMEANLEITUNG_VM109.md).
2. Danach mit eigenem Auftrag: Warnungscenter als zweite Ansicht.
