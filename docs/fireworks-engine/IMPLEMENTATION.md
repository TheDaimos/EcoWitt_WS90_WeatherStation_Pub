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
- `physics.js` – Partikel-Pool (Typed Arrays), Fixed-Step 1/120 s mit Akkumulator, Interpolation, begrenztes Aufholen; kohärente Turbulenz
- `effects.js` – Effekt-Registry (alle Profile aus EFFECTS.md), räumliche Verteilungen (Fibonacci-Kugel, Schichten, Ringe mit Orientierung)
- `director.js` – Show Director, 7 Programme, 90-s-Grand-Show, Bombardement mit getrennten Ebenen
- `calendar.js` – Silvester-Dramaturgie (CALENDAR.md)
- `render-gl.js` – WebGL2: Fließkomma-Lichtpuffer (linear), additive Sterne und zeitgestempelte Schweife, Bloom, Tonemapping mit Belichtungsbudget, Rauch nur angestrahlt, transparenter Hintergrund (premultiplied)
- `render-2d.js` – Canvas2D-Ausweichweg mit gleicher Simulation
- `engine.js` – Lebenszyklus (Start/Pause/Stop, Sichtbarkeit, Kontextverlust), Qualitätsstufen mit Hysterese, Messung p50/p95/p99

## Begründete Abweichungen
- **Renderer:** Spezifikation nennt Canvas2D als Basis und WebGL2 „nach Profiling“. Weil lineare Farbmischung, Tonemapping und angestrahlter Rauch in Canvas2D nur eingeschränkt möglich sind, ist WebGL2 der Hauptweg; Canvas2D ist vollwertiger Ausweichweg mit derselben Simulation und Show. Profiling beider Wege steht in den Testberichten.
- **Geräteabnahme:** iPad/Android-Messungen sind ausstehend (Betreiber). WebKit läuft nur in der CI ohne GPU.
