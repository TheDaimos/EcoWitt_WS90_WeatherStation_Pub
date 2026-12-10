# Fireworks Simulation Engine – Umsetzung (Claude)

Stand: 10.12.2026 · Zweig `feature/fireworks-engine` · Standalone unter `labs/fireworks/` · **nicht** in Weather Station Premium integriert (erst nach Freigabe).

## Referenzmessungen (aus den Betreiber-Videos, Bild für Bild)
Gemessen an „Top 7 Shell Feuerwerke“ (Kugelbombe „Platz 4“, 10 fps-Auszug) und der Konosu-Show; Zahlen sind Bildschirm-Zeit, keine realen Flugdaten.

| Phase | gemessen | Umsetzung |
|---|---|---|
| Aufstieg | 2,5–3 s, dünne schwache Spur, kurz vor der Zerlegung fast erloschen (≈0,3 s dunkle Pause) | Aufstieg mit Luftwiderstand, Schweif blendet vor dem Scheitel aus |
| Zerlegung | ≈0,1 s kompakter weißgoldener Kern, lokaler farbiger Himmelsschein | lokaler Lichtimpuls (Punktlicht mit Abfall), keine Vollbildblende |
| Ausdehnung | erste 0,5 s rasant, ab ≈1,5 s fast fertig | Widerstandsmodell dv/dt = g + k(w−v): Radius ≈ v0/k, 95 % nach ≈3/k s |
| Leuchtphase | ≈3 s (Pistil-Kern + Radialschweife), dann Farbwechsel zu Gold | Farbstufen je Stern, individuell zeitversetzt |
| Fallphase | 5–6 s, Kugel sinkt und streckt sich nach unten | Endgeschwindigkeit g/k, Weiden mit kleinem k und langer Lebensdauer |
| Ausklang | Restfunken 4–5 s, gesamt ≈15 s bis dunkel | individuelle Lebensdauer, weiche Leuchtkurven, Glitzer |
| Show-Rhythmus | Salven alle 1,5–3 s (5–9 Kugeln), 3–5 s dunkle Pausen, Kamuro-Finale ≈30 s + 10 s Ausklang | Show Director mit Wellen, Pausen und Finale |
| Atmosphäre | Dunst färbt sich großflächig, gedämpft, in Salvenfarbe; Rauchbänke am Boden, angestrahlt | Dunst-/Rauchschicht wird von aktiven Lichtquellen beleuchtet, nie selbst leuchtend |

Weide: mindestens 10 s Hängezeit (Fachglossar), Horsetail: schwächere Zerlegung, große Sterne, freier Fall.

## Architektur (Module unter `labs/fireworks/engine/`)
- `rng.js` – deterministische, getrennte Zufallsströme (Show, Primärsterne, Sekundärfunken, Rauch, Qualität)
- `wind.js` – meteorologische Richtung → Weltvektor (Ost = −sin D, Nord = −cos D), Projektion auf Blickrichtung, Böen weich, Datenalter/Fallback
- `physics.js` – Partikel-Pool (Typed Arrays), Fixed-Step 1/120 s mit Akkumulator (in `engine.js`), begrenztes Aufholen (≤ 100 ms); kohärente Turbulenz; Schweif-Ringpuffer (32 Punkte: Ort, Zeit, abgestrahlte Helligkeit), Abtastung nach Zeit **und** Weg
- `effects.js` – Effekt-Registry (alle Profile aus EFFECTS.md), räumliche Verteilungen (Fibonacci-Kugel, Schichten, Ringe mit Orientierung)
- `director.js` – Show Director, 7 Programme, 90-s-Grand-Show, Bombardement mit getrennten Ebenen
- `calendar.js` – Silvester-Dramaturgie (CALENDAR.md)
- `render-common.js` – Kamera (fester Weltausschnitt, „contain“, keine Verzerrung) und Zeichenliste (Kapseln für Schweifstücke/Sternköpfe, Rauch-Instanzen); beide Renderer zeichnen dieselbe Liste
- `render-gl.js` – WebGL2: Fließkomma-Lichtpuffer (linear), additive Sterne und zeitgestempelte Schweife, Bloom, Tonemapping mit Belichtungsbudget, Rauch nur angestrahlt, transparenter Hintergrund (premultiplied)
- `render-2d.js` – Canvas2D-Ausweichweg mit gleicher Simulation
- `engine.js` – Lebenszyklus (Start/Pause/Stop, Sichtbarkeit, Kontextverlust), Qualitätsstufen mit Hysterese, Messung p50/p95/p99

## Begründete Abweichungen
- **Renderer:** Spezifikation nennt Canvas2D als Basis und WebGL2 „nach Profiling“. Weil lineare Farbmischung, Tonemapping und angestrahlter Rauch in Canvas2D nur eingeschränkt möglich sind, ist WebGL2 der Hauptweg; Canvas2D ist vollwertiger Ausweichweg mit derselben Simulation und Show. Profiling beider Wege steht in den Testberichten.
- **Geräteabnahme:** iPad/Android-Messungen sind ausstehend (Betreiber). WebKit läuft nur in der CI ohne GPU.
- **Keine Zwischenbild-Interpolation:** Bei 1/120 s Simulationsschritt liegt die Darstellung höchstens 8 ms hinter der Echtzeit; eine Interpolation brächte bei 60 Hz keinen sichtbaren Gewinn und kostet je Partikel Speicher. Bei Bedarf nachrüstbar.
- **Weltmaßstab:** Bildmeter, keine realen Steighöhen. Zerlegungshöhen 70–230 m, Radius ≈ 1,75·v/k (Konstante `GS`).

## Stand der Prüfungen (simuliert, kein echtes Gerät)
- `node labs/fireworks/tests/engine.test.mjs` – 73/73: P01–P08, V03 (alle 30 Profile zünden), V07 (Crossette genau einmal je Stern), S01–S05, L07.
- `python3 labs/fireworks/tests/browser.test.py --browser chromium` – 14/14: I01, V02, L01, L02, L03, L04, L08 (Kontextverlust → Canvas2D), A02, 2D-Renderer, S05-Vorschau. WebKit lokal nicht installiert → offen.
- `node labs/fireworks/tests/perf.mjs` – CPU je 60-Hz-Frame (Desktop, Node, ohne GPU), Grand Show Q3: bis 70 s p95 ≈ 1 ms Physik + 3 ms Zeichenliste; Finale 70–86 s p95 ≈ 4 ms + 9–11 ms, Peak ≈ 14 200 Partikel, ≤ 90 000 Kapseln. Q1-Finale ≈ 3 + 5,5 ms. GPU-Füllrate und echte Frame-Zeiten (D01–D05) sind ungemessen.

## Bekannte Grenzen (offen)
- Finale ist CPU-seitig der teuerste Abschnitt; auf Tablets greift die automatische Qualitätsstufe (Hysterese). Echte Messung auf iPad/Android ausstehend.
- Rauch im Finale noch eher präsent; Kamuro-Hängezeit kann länger werden.
- Kalender in der Demo nur als Simulation (Zeitpunkt wählbar); keine Aktivierung im Produkt.
