# WSP-LUNAR-ENGINE-001 · Speicherbilanz

Weather Station Premium 3.9.2 DEV · Christian Köhler, ursprünglicher Schöpfer und Projektgründer.

Alle Werte sind gemessen, keine Schätzungen.
- Integration: Git-Baum `custom_components/weather_station_premium/` von 3.9.1 (`3a45e60`) und 3.9.2 (Integrationsstand `7aed80f`).
- ZIP: `tools/build-marketplace-zip.py`.

## Paket (Gate: strikt unter 99 000 000 Byte)

| | Bytes | Abstand zur Grenze |
|---|---:|---:|
| `weather_station_premium.zip` (Marketplace, Integrationswurzel) | **66 207 318** | 32 792 682 |
| entpackt (341 Dateien) | **68 471 496** | 30 528 504 |
| `Weather-Station-Premium-V3.9.2-DEV-Installation.zip` | 66 297 167 | 32 702 833 |
| entpackt (348 Dateien) | 68 626 541 | 30 373 459 |
| zum Vergleich: Integration 3.9.1 DEV entpackt | 113 638 403 | **über der Grenze** |

**Verprobung:**
- Das Marketplace-ZIP wurde entpackt: alle 341 Dateien sind byteidentisch zum Repository, und `manifest.json` liegt an der ZIP-Wurzel.
- Die 6 Master-Verweise in `lunar-masters.js` lösen sich alle auf.
- Das ZIP enthält keine abgelöste Mondgrafik.

## Kategorien der Integration

| Kategorie | 3.9.1 Dateien | 3.9.1 Bytes | 3.9.2 Dateien | 3.9.2 Bytes |
|---|---:|---:|---:|---:|
| Phasenbilder moon-0…7 (PNG + WebP root/normal/high) | 32 | 19 993 294 | – | – |
| Blutmondbilder (PNG + WebP root/normal/high) | 32 | 26 992 581 | – | – |
| Lunar-Master `assets/lunar/*.webp` | – | – | 6 | 5 815 786 |
| Engine-Code (`lunar-engine/*.js`, `lunar-view.js`) | – | – | 8 | 39 317 |
| Logo/Chevrons (alle Stufen) | 10 | 7 334 191 | 10 | 3 306 164 |
| Übrige Integration | 317 | 59 318 337 | 317 | 59 310 229 |
| **Summe** | **391** | **113 638 403** | **341** | **68 471 496** |

- **Mond:** 46 985 875 → 5 855 103 Byte inklusive Code, Einsparung **41 130 772 Byte (−87,5 %)**.
- **Logo und Chevrons:** Die Original-PNGs mit 6 297 073 Byte liegen nur noch im Archiv. Neu ist die Extra-Stufe als verlustfreies WebP mit 2 269 046 Byte, wie in 3.8.67 FINAL.
- **Gesamt:** −45 166 907 Byte entpackt.

Die Prognose des Auftrags lag bei ca. 69,77 MB entpackt und 67,55 MB ZIP. Gemessen sind 68,47 MB entpackt und 66,21 MB ZIP, obwohl die Normal-Stufe für den 4×-Nachweis auf 768 px angehoben wurde.

## Lunar-Master im Detail

| Stufe | Silber | Blut | Summe |
|---|---:|---:|---:|
| Normal | 666 052 | 390 586 | 1 056 638 |
| High | 1 188 152 | 663 328 | 1 851 480 |
| Extra High | 1 404 048 | 1 503 620 | 2 907 668 |
| **gesamt** | | | **5 815 786** |

## Arbeitsspeicher (dekodiert, RGBA)

Komprimierte Dateigröße und dekodierter Speicher sind getrennt angegeben.

| Zustand | 3.9.1 | 3.9.2 |
|---|---:|---:|
| Mondfenster offen, Stufe High | 8 Phasenbilder à 1024² · 4 B = 33,6 MB | 1 Master 1024² · 4 B = 4,2 MB + 9 Kacheln à ≈ 13–54 KB + Texturen ≈ 0,3 MB |
| Live-Himmel/Effekte | Phasenbild bzw. bis zu 8 Blutmond-PNG à 1254² · 4 B = 6,3 MB (Finsternis: bis 50 MB) | 1–2 Master der passenden Stufe (Normal 2,4 + 1,2 MB, Extra 6,3 + 5,4 MB) |

**Dauerlauf (PERFORMANCE.md):**
- 1 dekodierter Master, 3–6 Texturen
- Kachel-Cache ≤ 2,5 MB, Grenze 24 MB
- 40 Object-URLs (Grenze), davon nur die angezeigten referenziert
- Die obere Schranke aller Caches liegt bei 64 + 48 + 24 MB. Im Kartenbetrieb wird sie bei Weitem nicht erreicht.

## Repository (nicht im Paket)

| Inhalt | Bytes |
|---|---:|
| `artwork/originals/lunar-v3.9.1/` (Originale und bisherige Laufzeitvarianten) | 46 985 875 (byteidentisch zu den 64 abgelösten Dateien) |
| `artwork/originals/v3.8.66/` (Logo- und Chevron-PNGs) | 6 299 618 |
| `docs/WSP-LUNAR-ENGINE-001/galerie/` (JPEG 4:4:4, MP4) | ≈ 9,3 MB |
| Standalone-Labor (nicht eingecheckt, Lieferdatei) | 12,3 MB |
