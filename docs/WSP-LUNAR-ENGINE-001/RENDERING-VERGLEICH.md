# WSP-LUNAR-ENGINE-001 · Vergleich der Rendering-Verfahren

Weather Station Premium 3.9.2 DEV · Christian Köhler, ursprünglicher Schöpfer und Projektgründer.

**Reproduzierbar:**
- Labor: `docs/WSP-LUNAR-ENGINE-001/lab/bench.html?reps=7`. Messdaten: [messwerte/prototypen-benchmark.json](messwerte/prototypen-benchmark.json), Bild: [galerie/prototypen-vergleich-512.jpg](galerie/prototypen-vergleich-512.jpg).
- Alle vier Verfahren lesen exakt dieselben abgetasteten Texturen (`engine.assets.texture`).
- Quellcode der Prototypen: [lab/prototypes.js](lab/prototypes.js). Ausgeliefert wird nur der CPU-Shader.

**Messumgebung:**
- Headless Chromium (Playwright) auf einem 2-Kern-Linux-Container ohne GPU.
- WebGL läuft dort über **SwiftShader**, also Software-Rendering. WebGL-Zeiten sind deshalb keine GPU-Werte.
- Realgeräte-Messungen bleiben Christian vorbehalten.

## Verfahren

| Kürzel | Verfahren | Kern |
|---|---|---|
| cpu | **CPU-Shader je Pixel (ausgeliefert)** | analytische Kugelbeleuchtung im linearen Licht, Lommel-Seeliger-Anteil, Erdschein, Halb-/Kernschatten mit registriertem Blutmaster |
| canvas | Canvas 2D | Halbscheibe + Terminator-Ellipse als Pfad, `blur()`-Filter für die Kante, `multiply` für die Nachtseite, radialer Verlauf und Clip für den Schatten |
| mask | gecachte Masken | analytische Alpha-Masken je 1°-Phasenwinkel (≤ 96 im Cache), Komposition durch den Browser, Finsternis als zweite gecachte Maske je Schattenposition |
| webgl | WebGL-Fragment-Shader | dasselbe Modell wie cpu, Texturen hochgeladen, Ergebnis per `readPixels` |
| kombiniert | WebGL mit CPU-Rückfall | nicht separat gebaut: Bildgleichheit (unten) und Zeiten zeigen keinen Gewinn, der die zweite Codebahn rechtfertigt |

## Bildqualität gegenüber dem ausgelieferten Shader

Kachel 512 px. Gemessen ist die absolute sRGB-Abweichung (vormultipliziert) auf allen Pixeln mit Alpha > 0.

| Szenario | canvas Mittel / P99 / Max | mask Mittel / P99 / Max | webgl Mittel / P99 / Max |
|---|---|---|---|
| Sichel i = 155° | 20,1 / 242 / 252 | 19,7 / 244 / 253 | 0,33 / 2 / 14 |
| Viertel | 17,6 / 223 / 252 | 16,5 / 227 / 253 | 0,87 / 13 / 14 |
| Dreiviertel | 13,0 / 173 / 251 | 12,2 / 180 / 252 | 1,11 / 13 / 14 |
| geneigte Sichel | 19,0 / 227 / 252 | 19,4 / 231 / 255 | 0,41 / 12 / 14 |
| Vollmond | 2,9 / 16 / 18 | 7,5 / 63 / 64 | **0 / 0 / 0** |
| partielle Finsternis | 22,2 / 167 / 247 | 17,9 / 167 / 247 | 0,20 / 1 / 2 |
| totale Finsternis | 16,6 / 166 / 190 | 21,9 / 166 / 192 | 0,20 / 1 / 2 |

**Befund:**
- WebGL ist bildgleich zum CPU-Shader. Die Reste stammen aus der Rundung von `pow()` gegen die sRGB-Tabellen; P99 liegt bei 1–13 Stufen.
- Canvas 2D und Masken weichen sichtbar ab:
  - Der Glanz außerhalb der Scheibe bleibt auf der Nachtseite stehen (heller Ring, siehe Vergleichsbild).
  - Die Kante wird durch Unschärfe statt durch Kugelgeometrie weich.
  - Ohne Lommel-Seeliger-Abfall wirkt die Fläche flach.
  - Bei Finsternissen fehlen die Belichtungsanpassung und der zur Mitte dunkler werdende Kernschatten.
- Eine Komposition im sRGB-Raum kann das lineare Mischen nicht nachbilden.

## Renderzeiten (ms, Median aus 7 neuen Phasenwinkeln; „kalt“ = erster Aufruf)

| Kachel | Stufe | cpu kalt / warm / Finst. | canvas kalt / warm / Finst. | mask kalt / warm / Finst. | webgl kalt / warm / Finst. |
|---:|---|---|---|---|---|
| 96 | Normal | 5,3 / **0,3** / 4,2 | 4,0 / 0,3 / 0,4 | 3,0 / 0,7 / 1,3 | 47,7 / 0,6 / 0,6 |
| 192 | Normal | 0,9 / **0,8** / 2,0 | 1,0 / 1,3 / 1,1 | 3,6 / 2,7 / 3,4 | 3,9 / 1,1 / 1,3 |
| 384 | Normal | 2,4 / **2,6** / 4,3 | 3,5 / 4,2 / 4,4 | 5,6 / 4,7 / 12,1 | 9,4 / 3,0 / 3,9 |
| 512 | Normal | 4,4 / **5,1** / 7,7 | 6,2 / 6,3 / 6,1 | 7,9 / 8,5 / 13,3 | 12,9 / 5,0 / 5,9 |
| 768 | Normal | 10,1 / **11,5** / 21,8 | 15,6 / 15,5 / 16,1 | 19,8 / 19,0 / 29,5 | 24,6 / 11,7 / 13,3 |
| 1024 | High | 23,6 / **17,5** / 33,7 | 28,1 / 28,3 / 28,6 | 30,0 / 32,2 / 52,9 | 40,0 / 18,5 / 21,7 |
| 1254 | Extra | 40,3 / **28,4** / 45,5 | 38,0 / 38,4 / 39,5 | 43,7 / 51,4 / 77,8 | 53,8 / 29,7 / 36,2 |

**Befund:**
- In den Kartengrößen von 30 bis 250 Gerätepixeln braucht der CPU-Shader unter 3 ms je neuer Kachel.
- Gleiche Zustände kommen aus dem Kachel-Cache. Im Kartenbetrieb liegt der Median bei 0,3–0,5 ms (PERFORMANCE.md).
- WebGL ist in Software nicht schneller und hat eine teure Erstinitialisierung (47 ms). Auf echter GPU wäre der Shader selbst schneller, die Rückleseoperation (`readPixels`) bliebe aber, da die Kacheln als `<img>` und Canvas-Quelle weiterverwendet werden.
- Masken lohnen sich nur bei sehr vielen Wiederholungen. Speicher: 96 Masken × N² × 4 B, also bei 768 px also bis 226 MB; der Prototyp begrenzt auf 96 Einträge. Dazu kommt die geringere Bildqualität.

## Entscheidung

**Ausgeliefert: CPU-Shader je Pixel (cpu).** Die Gründe:

1. **Qualität:** bildgleich zum WebGL-Modell und klar besser als Canvas 2D und Masken.
2. **Kompatibilität:**
   - läuft überall mit Canvas 2D: Chromium, WebKit, Software-Rendering, HA-Companion-App
   - kein WebGL-Kontextverlust und keine GPU-Sperrlisten
   - keine Treiberunterschiede, deterministische Pixel (Tests A4/A6 prüfen pixelgenau)
3. **Ressourcen:**
   - kein dauerhafter GL-Kontext
   - begrenzte Caches, keine Schleife
   - pro Zustandswechsel eine Kachel in Gerätegröße
4. **Einfachheit:** eine Codebahn, 500 Zeilen ESM, ohne Abhängigkeiten.

WebGL bleibt als **dokumentierter Prototyp** im Labor (gleiches Modell). Eine optionale GPU-Bahn ist nur sinnvoll, wenn künftig große animierte Ansichten mit über 1000 px bei 60 fps gewünscht sind (FUTURE). Sie dürfte nie Voraussetzung sein.
