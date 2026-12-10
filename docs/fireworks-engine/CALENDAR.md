# Silvester-Dramaturgie (Betreiber-Vorgabe, 10.12.2026)

Quelle: Christian Köhler, Chat vom 10.12.2026, 14:43. Gilt für die kalendergesteuerte Live-Anzeige (erst nach Freigabe aktiv).

Begründung des Betreibers: Silvester wird weltweit in 24 Zeitzonen gefeiert. Die Karte zeigt deshalb über den ganzen 31.12. Feuerwerk, mit wachsender Intensität bis Mitternacht in der lokalen Zeitzone des HA-Systems.

| Zeitraum (lokal) | Intensität | Charakter |
|---|---|---|
| 31.12. ab 00:00 bis Nachmittag | sehr gering | vereinzelt „immer mal ein bisschen“ |
| jede volle Stunde (ganzer Tag) | kurzer Anstieg | zur vollen Stunde etwas mehr, danach wieder weniger (Gruß an die Zeitzone, die gerade Mitternacht hat) |
| Nachmittag bis Dunkelheit | steigend | je näher die Dunkelheit (Sonnenuntergang / Dämmerung), desto mehr |
| ab 21:00 | durchgehend, mittel | fortwährendes Feuerwerk, mehr als in den früheren Stunden, aber noch lange nicht der Höhepunkt |
| 23:30–23:55 | deutlich | „durchaus Effekte“ |
| 23:55–00:00 | stark steigend | in den letzten 5 Minuten immer mehr |
| 00:00 | absoluter Höhepunkt | Grand Finale |
| 01.01. 00:00 bis frühe Morgenstunden | abklingend | „genauso wieder verebben“ (spiegelbildlich zum Anstieg) |

Umsetzung (Engine): `calendar.js` liefert eine stetige Intensitätskurve `I(t) ∈ [0,1]` plus Stundenspitzen; der Show Director wählt daraus Programm, Dichte und Pausen. Ereignisschlüssel pro Jahr und Zeitzone, kein doppeltes Finale nach Neuladen, Pause bei verborgener Seite ohne Nachhol-Flut. Abschaltbar, `prefers-reduced-motion` respektiert.
