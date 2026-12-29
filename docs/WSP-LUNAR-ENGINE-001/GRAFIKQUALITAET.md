# WSP-LUNAR-ENGINE-001 · Grafikqualität und 4×-Nachweis

Weather Station Premium 3.9.2 DEV · Christian Köhler, ursprünglicher Schöpfer und Projektgründer.
Maschinenlesbare Fassung: [GRAFIKINVENTAR.json](GRAFIKINVENTAR.json), erzeugt mit `python3 tools/audit-lunar-graphics.py`. Das Skript prüft die Werte, statt sie nur zu übernehmen.

## 1. Auswahl der Master

**Gesichtete Kandidaten:**
- 8 Phasenbilder `moon-0…7.png`, je 1254 px
- 8 Blutmond-Schlüsselbilder, je 1254 px
- die Laufzeitstufen 320/512/1024 px
- der FINAL-Klon 3.8.67
- die GewitterRadar-Quelle (Herkunftsnachweis in `docs/V3.8.15-HIRES-WR-ANSICHTEN.md`)

**Kein Original ist größer als 1254 × 1254 px.**

| Master | Original | SHA-256 | Native Größe | Scheibe | Begründung |
|---|---|---|---|---|---|
| Silber | `artwork/originals/lunar-v3.9.1/moon-4.png` | c209dd8c2b34dbab640efa0d40e06781e26a7199ade75fff8f7cd06059a20f20 | 1254 px RGBA | Ø 883 px | voll beleuchtet; die übrigen Phasen sind pixelgenau daraus abgeleitet (SIFT: Identitätstransformation, > 2000 Inlier) und enthalten keine zusätzliche Information |
| Blut | `artwork/originals/lunar-v3.9.1/blood-moon/blood-moon-04-total-bright.png` | 1dbc042a0898c5288b47e835b8859e490a597ebb4ca855ee9331ece259a54be0 | 1254 px RGBA | Ø 1152 px | hellste Totalität mit vollständig sichtbarer Kupferoberfläche; die Bilder 01–08 sind gegeneinander um bis zu ~5 px versetzt und teils stark abgedunkelt |

Die Scheibengeometrie ist am scharfen Rand von `moon-2.png` per Kreisanpassung vermessen: Mittelpunkt (625,49 / 627,06), r = 441,5 px.

## 2. Registrierung Blut → Silber

Der Blutmond ist eine eigene Zeichnung, nicht dieselbe Aufnahme: Skalierung, Drehung und Lage weichen ab, die Blutscheibe ist 30 % größer im Bild. Ein bloßes Übereinanderlegen ergäbe Doppelkrater. Das Vorgehen:

1. **Ähnlichkeitstransformation:** Gitter- und Powell-Suche auf bandpassgefilterter Luminanz (σ 6 → 3 → 1,5 px bei 512).
   - Ergebnis: Maßstab 0,98197, Drehung 6,673°, Versatz (−11,99 / −9,92) px@512.
2. **Verfeinerung:** dichter optischer Fluss (DIS), geglättet mit σ = 16 px@512 und über die äußeren 30 % des Radius zu einer randgenauen Abbildung ausgeblendet. Der Fluss hat einen RMS-Wert von 4,28 px@512.
3. **Korrelation gegen Silber (NCC):**

   | Bandpass | nur Ähnlichkeit | registriert |
   |---|---:|---:|
   | σ 3 | 0,751 | **0,875** |
   | σ 1,5 | 0,475 | **0,758** |

4. **Sichtprüfung:**
   - Überlagerungen (Galerie `stufen/crop-eclipse-edge`) und die Filme zeigen keine Doppelkrater.
   - Die Scheibe springt beim Eintritt in die Totalität weder im Durchmesser noch in der Lage. Bis 3.9.1 sprang sie um 12 %, weil PHASE_DISC 0,803 und BLOOD_DISC 0,92 verschieden waren.

## 3. Laufzeitstufen

Alle Stufen sind verlustfreies WebP (VP8L, mit Alpha), im Audit dekodiert und mit Rundlauf geprüft. Es gibt keine Hochskalierung.

| Datei | Pixel | Scheibe | Bytes | Herstellung |
|---|---:|---:|---:|---|
| silver-normal.webp | 768 | 540,8 | 666 052 | Lanczos 1254→768, vormultipliziertes Alpha |
| silver-high.webp | 1024 | 721,1 | 1 188 152 | Lanczos 1254→1024 |
| silver-extra.webp | 1254 | 883,0 | 1 404 048 | **pixelidentisch** zu moon-4.png (geprüft) |
| blood-normal.webp | 550 | 540,8 | 390 586 | registriert, bikubisch; Scheibe = Silberstufe |
| blood-high.webp | 730 | 721,1 | 663 328 | registriert; Scheibe = Silberstufe |
| blood-extra.webp | 1162 | 1152,6 | 1 503 620 | registriert, native Scheibengröße (keine Verkleinerung) |

Die Normal-Stufe ist von 512 auf **768 px** angehoben. Damit erfüllt auch Normal den 4×-Nachweis für die größte Normal-Ansicht, den Umgebungsmond mit bis zu 185 CSS-px. In 3.9.1 deckte Normal mit 512 px nur 2,8× ab; seit V3.8.16 war das als „High deckt bis 256 CSS-px“ dokumentiert.

## 4. 4×-Audit nach Ansicht

Gemessen wird die native Motivscheibe des Masters gegen die maximale CSS-Scheibe (Kachel × 0,704). Die Maximalgrößen stammen aus den Stylesheets und dem Code und sind in `test-v392-lunar.py` im Browser gemessen.

| Ansicht | max. Kachel CSS | max. Scheibe CSS | Normal | High | Extra |
|---|---:|---:|---:|---:|---:|
| Mondfenster-Legende | 76 | 53,5 | 10,1× | 13,5× | 16,5× |
| Mondfenster-Titel | 32 | 22,5 | 24,0× | 32,0× | 39,2× |
| Himmelskarte, Mondmarke | 38 | 26,8 | 20,2× | 27,0× | 33,0× |
| Live-Wetter, Umgebungsmond | 185 | 130,3 | **4,15×** | 5,54× | 6,78× |
| WeatherRouter-Mondansicht | 108 | 76,1 | 7,1× | 9,5× | 11,6× |
| Effekt-Himmel inkl. Supermond (1440 px Höhe) | 185 | 130,3 | **4,15×** | 5,54× | 6,78× |

**Ergebnis:** In jeder Ansicht und jeder Stufe gilt ≥ 4×.

**Grenze:** Größer als etwa 220 CSS-px Scheibe (Extra) gibt es keinen 4×-Nachweis. Das kommt nur im Labor mit dem Regler bis 440 px vor, nicht in der Karte. Für mehr fehlt ein natives Original über 1254 px (offen, siehe Bericht).

**Gerenderte Kacheln** sind geräteexakt: ein Kachelpixel je Gerätepixel, höchstens DPR 4 und höchstens die Mastergröße. Ein ResizeObserver rendert neu, sobald das Element wächst. Der Browsertest prüft für alle Profile `naturalWidth ≥ CSS × DPR` (`legend_device_resolution`).

## 5. Weitere Grafiken

- **Extra-Stufe von Logo und Chevrons** wie 3.8.67 FINAL: `wsp-brand-lockup`, `system-chevron-left`, `system-chevron-right` als verlustfreies WebP, byteidentisch zu FINAL 3.8.67 (geprüft).
  - Die Original-PNGs liegen unter `artwork/originals/v3.8.66/` (lockup 43cc7f0a…, chevron-left 589afa6c…, chevron-right fe94746c…).
  - Normal und High sind unverändert.
- **Unverändert:**
  - Augen des Mondfensters (`sensor-eye-open.png`, `sensor-eye-closed.png`), Mondfenster-Chevron (`lunar-chevron.webp`), By-C.K.-Signatur (Blob a90b34ba…). `git diff 3a45e60` ist für diese Dateien leer; der Browsertest prüft, dass das Mondfenster genau diese Dateien verwendet.
  - Alle übrigen Grafiken.

## 6. Originale und Archiv

- Alle 134 Dateien, die aus `frontend/assets` und der Laufzeit entfernt wurden, liegen byteidentisch im Repository. Das Audit prüft es Blob für Blob (`retired_all_archived: true`):
  - `artwork/originals/lunar-v3.9.1/` mit den PNG-Originalen der Phasen und Blutmonde
  - `artwork/originals/lunar-v3.9.1/legacy-runtime/{root,normal,high}` mit den bisherigen WebP-Laufzeitvarianten
  - `artwork/originals/v3.8.66/` mit den Logo- und Chevron-PNGs
- Diese Ordner gehören nicht zum Installationspaket. Das Labor nutzt sie ausschließlich für den Alt-Neu-Vergleich.

## 7. Codec- und Resampling-Unterschiede

- Die Normal- und High-Stufen sind bewusst verkleinert (Lanczos bzw. bikubisch in der Registrierung). Gekennzeichnet sind sie im Feld `processing` des Inventars.
- Pixelidentisch ist nur `silver-extra`.
- Der Blutmaster ist in allen Stufen geometrisch umgerechnet. Er ist also nie pixelidentisch zum Original, das unverändert im Archiv liegt.
