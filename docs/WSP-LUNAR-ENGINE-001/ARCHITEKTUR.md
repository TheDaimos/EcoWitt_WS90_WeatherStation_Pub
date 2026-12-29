# WSP-LUNAR-ENGINE-001 · Architektur der Dynamic Lunar Engine

Weather Station Premium 3.9.2 DEV · Lunar Engine 1.0.0
Christian Köhler, ursprünglicher Schöpfer und Projektgründer.

## Überblick

Bis 3.9.1 zeigte Weather Station Premium den Mond mit 8 festen Phasenbildern und 8 Blutmond-Schlüsselbildern in drei Qualitätsstufen (48 Laufzeitdateien, 46,99 MB). Ab 3.9.2 rechnet **ein** gemeinsamer Renderer jede Phase und jede Finsternis aus **zwei** Mastern:

- **Silber-Vollmond** aus dem Original `moon-4.png`
- **Blutmond** aus dem Original `blood-moon-04-total-bright.png`, auf die Silbergeometrie registriert

Licht und Schatten entstehen analytisch auf der Kugel. In der Installation liegen keine Schattenmasken als Rasterbilder.

```
frontend/lunar-engine/            gemeinsamer Renderer (ESM, keine Abhängigkeiten)
  lunar-geometry.js   Ephemeride, Phasenwinkel, Hellrand-PA χ, parallaktischer Winkel q, Licht-Zustand
  lunar-eclipse.js    Erdschatten (Halb-/Kernschatten), synthetische Szenarien, Kontakte, Bedeckung
  lunar-renderer.js   CPU-Shader je Pixel (linearer Farbraum, sRGB-Tabellen)
  lunar-assets.js     Master laden/dekodieren (einmal je Stufe), Texturen je Kachelgröße
  lunar-cache.js      LRU-Cache mit Byte- und Eintragsgrenze, Freigabe-Hook
  lunar-engine.js     Fassade: tile(), draw(), url(), peekURL(), retain()/release(), stats(), dispose()
  lunar-masters.js    generiert (tools/build-lunar-assets.py): Stufen, Pixelgrößen, Scheibengeometrie
frontend/lunar-view.js            Karten-Adapter für <img>/<image> mit data-lunar
frontend/assets/lunar/            silver-{normal,high,extra}.webp · blood-{normal,high,extra}.webp
```

## Datenfluss

```
HA-Zeit/Ort ──► lunarGeometry(t, lat, lon) ──► Zustand {phaseAngle, brightLimbPA, parallactic, …}
WR-Beleuchtung (optional) ─┘                         │
                                                     ▼
                               lightingFromState() → Sonnenvektor s, Drehung, Anteil
                                                     │
 LunarAssets: Master (Stufe) ─► Textur N×N ─► shadeTile(out, silver, blood, N, disc, light, look, eclipse)
                                                     │
                          Kachel-Cache (≤ 64 Einträge, ≤ 24 MB) ─► draw(ctx) / url() → Object-URL (≤ 40)
```

## Verbraucher

Alle Mondansichten nutzen dieselbe Instanz, `sharedLunarEngine()`:

| Ansicht | Modul | Anbindung |
|---|---|---|
| Mondfenster: Legende mit 8 benannten Phasen, Titel, aktuelle Phase | weather-station-premium.js | `data-lunar="canon:i"` bzw. `"now"` → `bindLunarImages` |
| Himmelskarte: Mondmarke als SVG `<image>` | astronomy.js, weather-station-premium.js | `data-lunar="now"`, sofort `lunarPeek`, danach `bind` |
| Live-Wetter: Umgebungsmond | weather-station-premium.js | `data-lunar="now"`, neu gebunden bei Minuten-/Qualitätswechsel |
| Effekt-Himmel: Phasenmond, Super-/Mikromond, Konjunktion | weather-astro.js | `drawLunar()` → `engine.draw()` |
| Finsternis-Vorschauen `lunar.total`, `lunar.partial`, `lunar.penumbral` | weather-astro.js | `eclipseAt()` + `diskCoverage()` → `draw(…, {eclipse})` |
| WeatherRouter-Mondansicht (PRO) | pro-diagnostics.js | `data-lunar="sky:<%>:<w/n>"`: Beleuchtung der Quelle, tatsächliche Lage (Zeit + HA-Standort) |
| Glasflächen-Mond der Effekte | weather-effects.js | übernimmt die Object-URL der aktuellen Legendenphase |
| Lunar Engine Laboratory, Galerie | docs/…/lab | dieselben Module, unverändert |

## Lebenszyklus und Ressourcen

- **Keine eigene Schleife, kein Timer.** Neu gerendert wird nur, wenn der Zustand eine Cache-Taste wechselt. Die Taste quantisiert Phasenwinkel (0,0015 rad), Hellrand-PA (0,008 rad), Schattenposition (0,004 R☾) und die Optik. Bewegung gibt es nur in den Effekt-Vorschauen; deren Takt kommt aus dem bestehenden Effekt-Renderer.
- **Master:** je Stufe und Art höchstens einmal geladen, über `fetch` (`force-cache`) und `createImageBitmap`. Der Blutmaster wird erst geladen, wenn tatsächlich eine Finsternis gezeichnet wird.
- **Cache-Grenzen:**

  | Cache | Größe | Einträge |
  |---|---:|---:|
  | Master | 64 MB | 6 |
  | Texturen | 48 MB | 12 |
  | Kacheln | 24 MB | 64 |
  | Object-URLs | – | 40 |

  Beim Verdrängen werden Canvas-Puffer auf 1×1 gesetzt, ImageBitmaps geschlossen und URLs widerrufen, sobald niemand sie mehr anzeigt.
- **Referenzen:** Jedes DOM-Element hält eine Referenz auf seine URL. Elemente, die durch neu aufgebautes Markup verschwinden, geben ihre Referenz beim nächsten Binden zurück; das passiert minütlich, etwa beim Neuaufbau der Himmelskarte. `disconnectedCallback` gibt alles frei. Der Dauerlauf prüft diese Grenzen (siehe PERFORMANCE.md).
- **Kachelgröße:** Sie folgt der tatsächlich gelayouteten Elementgröße × DPR, höchstens DPR 4 und höchstens die Mastergröße. Ein ResizeObserver je Karte rendert neu, sobald das Element wächst; erst unter 70 % Schrumpfung entsteht eine leichtere Kachel. Kacheln werden nie hochskaliert.
- **Stufe:** Gewählt wird die kleinste Masterstufe, die die Kachel ohne Hochskalierung abdeckt, begrenzt durch die gewählte Grafikqualität (Normal/High/Extra High, unverändert gespeichert).
- **Reduzierte Bewegung:** Die Engine selbst animiert nicht. Das Labor startet unter `prefers-reduced-motion` nicht von allein und pausiert, wenn der Tab versteckt ist.

## Optik-Parameter (`DEFAULT_LOOK`)

| Parameter | Standard | Bedeutung |
|---|---:|---|
| terminator | 0,06 | Weichheit der Schattengrenze (in μ₀/μ) |
| surfaceLaw | 0,55 | Anteil Lommel-Seeliger-Abfall zum Terminator (0 = flache Maske) |
| earthshine | 0,022 | Erdschein bei Neumond, linear relativ zum Vollmond, kalibriert an der alten Grafik |
| earthshineTint | [0,78, 0,9, 1,25] | leicht bläuliches Erdlicht |
| night | 0,006 | Restboden der Nachtseite |
| glow | 1 | Gewicht des Original-Glanzes außerhalb der Scheibe |
| umbraEdge | 0,09 R☾ | weiche Kernschattenkante (Refraktion) |
| umbraGain / umbraDim | 1,0 / 0,16 | Belichtung des Kupferlichts in Totalität bzw. bei noch großem Sonnenanteil |
| umbraDepth | 0,55 | Abdunklung zur Kernschattenmitte |

Die Parameter sind im Labor einstellbar. In der Karte sind sie bewusst **keine** YAML-Option: Es gibt keine neue Konfiguration, `beispiel.yaml` hat nur den Versionsvermerk erhalten.

## Unabhängigkeit

- Kein WebGL, keine Netzwerkzugriffe außer den zwei lokalen Mastern, keine neue HA-Abhängigkeit.
- WeatherRouter bleibt optional: `illumination_percent` darf den Anteil verfeinern, die Ausrichtung bleibt lokal berechnet.
- PME und GewitterRadar bleiben unverändert. Die Engine ist so geschnitten, dass sie später ohne Kartenbezug wiederverwendet werden kann: reine ESM-Module, eine Fassade, keine DOM-Pflicht außer Canvas.
- Für den künftigen Premium Graphics Manager bleiben Master, Stufen und Hashes in `lunar-masters.json` versionierbar getrennt.

## Werkzeuge

| Werkzeug | Zweck |
|---|---|
| `tools/build-lunar-assets.py` | Kreisanpassung, Registrierung Blut→Silber, verlustfreie WebP-Stufen, `lunar-masters.{js,json}` |
| `tools/build-current-runtime.py` | Laufzeitabgleich frontend → custom_components, Runtime-Manifest, entfernt die abgelösten Dateien |
| `tools/build-marketplace-zip.py` | Marketplace-ZIP und Installations-ZIP mit Größen- und Strukturprüfung |
| `tools/audit-lunar-graphics.py` | GRAFIKINVENTAR.json: verlustfrei, pixelgleich, Archivvollständigkeit, 4×-Audit |
| `tools/render-lunar-gallery.py` | Galerie und Filme aus dem versionierten Stand |
| `tools/build-lunar-lab.py` | Standalone-Labor (eine HTML-Datei, offline) |
| `frontend/build-demo.py` | interaktive Standalone-Demo; die Master kommen eingebettet aus der Asset-Tabelle |
