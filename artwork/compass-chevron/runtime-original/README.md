# Tatsächliche GewitterRadar-Runtime-Chevrons

Quelle: `TheDaimos/gewitterradar-pro-dev`, `deploy/dev`, Commit `2e0aea85db7ce8c2724bd49bf55e21af91047292`.

Die unveränderten WebP-Bilddaten stammen aus den tatsächlich verwendeten Modulen:

- `frontend/modules/fullscreen/compass-picker-chevron-left-silver.js`, Git-Blob `ed7ac751376e2a070562c788f80bc4946d62f257`.
- `frontend/modules/fullscreen/compass-picker-chevron-right-silver.js`, Git-Blob `0eb093e58161e0fd7259350e737b762eaa19c56e`.

| Original | Abmessungen | SHA-256 |
| --- | --- | --- |
| links | 104 × 104 px, RGBA | `5d33f353ac0c3310d50e4b137a0e0eab297d765350522e5fdd93989feb0c9623` |
| rechts | 104 × 104 px, RGBA | `af2b2e392721eb5bcc7af92ef4749cb0d5a291434e3295006cfcc8dff79f2822` |

Die tatsächliche Raster-Runtime zeigt ein anderes, detailliertes Metall-/Gravurmotiv als die SVG-Master unter `../hires/`. Beide SVG-Master und die bisherigen Runtime-SVGs bleiben unverändert erhalten. Eine erneute Übernahme desselben SVGs würde den im Smartphone-Befund beanstandeten Motiv-/Hintergrundunterschied nicht beheben.

V2.2.3 verwendet links als byteidentische Kopie `frontend/assets/system-chevron-silver.webp`. Kein Neuzeichnen, kein Hochskalieren der Quelldatei und kein neu erzeugtes KI-Motiv. Das native 104-px-Bild hat bei 42 CSS-Pixeln 2,48 Bildpixel pro CSS-Pixel; die tatsächliche Qualität bei DPR 1/2/3 wird in Browserausschnitten geprüft. Die Dateiecken und die Bereiche außerhalb des Chevrons sind transparent. Das Bild wurde auf dunklem Hintergrund visuell mit der bisherigen SVG-Ausgabe verglichen. Rechts bleibt als originale Familienreferenz erhalten.

Am GewitterRadar-Repository wurden keine Änderungen vorgenommen. Die ursprüngliche Provenienz nennt die Runtime-Derivate und den dauerhaften Schutz der separaten SVG-Master; Abmessungen oben beschreiben die tatsächlich im aktuellen Modul enthaltenen Bilddaten.
