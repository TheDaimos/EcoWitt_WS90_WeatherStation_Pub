# WSP-LUNAR-ENGINE-001 · Testbericht

Weather Station Premium 3.9.2 DEV · Christian Köhler, ursprünglicher Schöpfer und Projektgründer.

| | |
|---|---|
| Geprüfter Integrationsstand | `6e19312` (Engine `7aed80f` + Ausrichtungsregel) |
| Vergleichsbasis | 3.9.1 DEV `3a45e60` (Worktree), ausgeführt in derselben Umgebung |
| Maschinenlesbar | [TESTERGEBNISSE.json](TESTERGEBNISSE.json) |

**Alle Browserprüfungen** laufen mit simulierten HA-Daten in Headless Chromium. Sie sind **keine** reale Geräte- oder HA-Abnahme.

## A · Mathematik und Geometrie

`node --test frontend/tests/test-lunar-engine.mjs` → **17/17 bestanden**.

| Test | Inhalt |
|---|---|
| A1 | Phasenwinkel ↔ Anteil (Neu, Viertel, Voll) |
| A2 | Zunehmend und abnehmend mit gleichem Prozentwert, unterschieden über die Seite |
| A3 | Kontinuität bei 0/100 % und 359° → 0° |
| A4 | Gerenderte Fläche gegen (1 + cos i)/2, Toleranz ±1,5 % |
| A5 | Neumond, 0,1 %, Vollmond |
| A6 | Vollmond byteidentisch zum Master |
| A7 | Hellrand-PA dreht die beleuchtete Seite (Nord oben, Ost links) |
| A8 | NaN, Extreme und fehlende Eingaben mit dokumentiertem Rückfall |
| A9 | Ephemeride gegen 6 veröffentlichte Phasenzeiten 2025/2026 |
| A10 | Parallaktischer Winkel bei Kulmination (52° N ≈ 0°, 35° S ≈ 180°) |
| A11 | Halbkugel |
| A12 | Erdschein phasenabhängig |
| A13 | Finsterniskontakte und Stufen; Halbschattenfinsternis erreicht nie den Kernschatten |
| A14 | Finsternis-Schattierung ohne NaN, außerhalb pixelgleich |
| A15 | Schattenterme monoton und stetig |
| A16 | Cache verdrängt, beachtet Pins, gibt frei |
| A17 | Ausrichtungsregel: Übersicht einheitlich; aktuell und WeatherRouter tatsächlich; Rückfall ohne Standort |

## B · Grafik

| Prüfung | Ergebnis |
|---|---|
| verlustfreies WebP aller 6 Master, dekodiert mit Rundlauf | bestanden (`tools/audit-lunar-graphics.py`) |
| `silver-extra.webp` pixelidentisch zu `moon-4.png` | bestanden |
| Laufzeitparität frontend ↔ custom_components | bestanden (6/6 Master, 298 verwaltete Dateien) |
| alle 134 entfernten Dateien byteidentisch archiviert | bestanden |
| 4× je Ansicht und Stufe | bestanden (minimal 4,15× bei Normal, 185 CSS-px) |
| Extra-Stufe Logo/Chevrons = 3.8.67 FINAL | bestanden (byteidentisch) |
| Registrierung Blut → Silber | NCC σ3 0,751 → 0,875; Sichtprüfung der Galerie: keine Doppelkrater, kein Durchmessersprung |
| Prototypenvergleich (4 Verfahren, 7 Szenarien) | WebGL bildgleich, Canvas/Masken sichtbar schlechter ([RENDERING-VERGLEICH.md](RENDERING-VERGLEICH.md)) |
| Galerie | 97 Standbilder, 3 Filme, 11 Kartenansichten, frisch aus dem versionierten Stand `7aed80f` |

## C · Browser und Interaktion

`python3 frontend/tests/test-v392-lunar.py --out <dir>` (neu) → **PASS, 15 Prüfungen**.

**Profile** (je DPR 1 und DPR 2; DPR 2 mit Reduced Motion und Touch):
- Hochformat: 320×640, 360×800, 390×844, 480×900, 768×1024, 1024×1366
- Querformat: 900×700, 1024×768, 1440×900, 844×390

**Geprüft:**
- Mondfenster ändert Karten- und Seitenhöhe nicht
- 8 Phasen + Titel von der Engine gerendert, Kacheln in Geräteauflösung
- aktuelle Phase = „now“
- Original-Augen- und Chevron-Artwork
- Fenster geschlossen ohne Rest
- Himmelskarte über die Engine
- Qualitätswechsel Normal/Extra/High wählt die Stufe
- Caches begrenzt
- Object-URL-Referenzen begrenzt nach 30 Minuten-Neuaufbauten
- kein Abruf abgelöster Dateien, keine HTTP-Fehler, keine Seitenfehler
- kein horizontaler Überlauf
- 12 schnelle Öffnen/Schließen-Wechsel

**Weitere Prüfungen:**

| Prüfung | 3.9.2 | 3.9.1 (Basis) |
|---|---|---|
| `test-v350-effects.py` (Effekte inkl. Blutmond, Phasen-Vorschau, Mondfenster-Glas) | **PASS 129** | bricht bei `preview_sky_uses_phase_artwork` ab (vorbestehend) |
| WeatherRouter-Mondansicht (Moon Engine · Vergleich) im Browser | Mond von der Engine in tatsächlicher Ausrichtung (`sky:`), 216 px Kachel für 108 CSS-px bei DPR 2 ([Bild](galerie/responsiv/wr-mondansicht-900-dpr2.jpg)) | – |
| Standalone-Demo (portabel, `build-demo.py`) | Mondfenster mit Engine-URLs, keine Fehler | – |
| Lunar Engine Laboratory (Repository und Standalone) | alle Modi, Prototypen, Qualitäten, keine Konsolenfehler, kein Überlauf bei 390 und 1440 px | – |

**Ältere Browsertests** (`test-aie`, `test-v136`, `test-v137`, `test-v139`, `test-v201`…`test-v203`, `test-v222`, `test-v223`):
- In 3.9.2 brechen sie mit Erwartungen früherer Versionen ab, ohne Mondbezug. Beispiele: „Nebel zieht auf“, Kopfbreite 1920, `landscape fit missing`.
- Auf der Basis 3.9.1 laufen sie hier nicht bis zum gleichen Punkt: Die eingebettete Standalone-Demo der Basis ist 150 MB groß und überschreitet das 30-s-Ladelimit (`set_content` Timeout).
- Die Gleichheit der Fehlbilder ist damit **nicht nachgewiesen**. Sie bleibt als offener Punkt für den GitHub-Workflow bzw. Christians Umgebung.

**Nicht ausgeführt:**
- WebKit: Playwright-WebKit lässt sich hier nicht herunterladen (Netzrichtlinie)
- Panel/Sections im echten HA
- PME vorhanden: Die Mond-Engine hat keine PME-Berührung; die Kartenengine ist unverändert

## Bestehende Suiten

| Suite | Kommando | 3.9.2 | 3.9.1 |
|---|---|---|---|
| Node, alle | `node --test frontend/tests/*.mjs` | 281 Tests, 266 bestanden, 15 fehlgeschlagen | 264 Tests, 15 fehlgeschlagen; **identische Namen** |
| Python Unit | `python3 -m pytest -q --noconftest tests/unit tests/test_warning_assessment.py` | 90/90 | 90/90 |
| Python HA-Harness | `python3 -m pytest -q tests` | 94 bestanden, 14 fehlgeschlagen | 94/14, **identische Namen** (Ursache Umgebung: `DependencyError: brands, frontend`) |

**Geänderte Prüfungen** (dokumentiert, nicht abgeschwächt):
- `test-dwd-006-pro-mode.mjs`, `warning-scenarios.js`, `welcome-scenarios.js`, `test-dwd-001-overview.mjs`: Modul-Query `?v=3.8.62` → `?v=3.9.2`, damit die Instanzen nicht auseinanderfallen.
- `test-v3814-moon-view.mjs`: `/moon-0/` → `/data-lunar="sky:0:n"/` (Neumond über die Engine, tatsächliche Ausrichtung nach Christians Entscheidung vom 29.12.2026).
- `test-v3816-graphic-quality.mjs`:
  - Anzahl verwalteter Grafiken 19 → 3, weil die Mondbilder entfallen.
  - Pfad der Extra-Stufe `quality/extra/*.webp`.
  - Malprobe mit dem Chevron statt dem Mond.
- `test-v350-effects.py`:
  - Mondbild der Effekte muss exakt die Engine-URL der aktuellen Legendenphase sein, statt `moon-*.png`.
  - Blutmond-Prüfungen auf Engine-Stufen umgestellt: Totalität rot und dunkel, Beginn unverfinstert, synthetisch markiert, Blutmaster geladen.
  - Phasen-Vorschau prüft beleuchtete Pixel statt Dateinamen.
  - Die Absicht ist jeweils gleich, die Prüfungen sind teils strenger.

## D · Dauerlauf

`python3 frontend/tests/soak-v392-lunar.py --minutes 125 --out <dir>` → **PASS**:
- 125 min, 5,2 simulierte Tage, 3 150 Zyklen
- Heap 8,74 → 8,87 MB, kein Trend
- URLs ≤ 40, Kacheln ≤ 64
- 0 Fehler

Siehe [PERFORMANCE.md](PERFORMANCE.md).

## E · Paket

`python3 tools/build-marketplace-zip.py`:

| Datei | ZIP | entpackt | Grenze |
|---|---:|---:|---|
| `weather_station_premium.zip` | 66 207 571 B | 68 472 352 B | < 99 000 000 B: bestanden |
| `Weather-Station-Premium-V3.9.2-DEV-Installation.zip` | 66 297 488 B | 68 627 593 B | bestanden |

**Strukturprüfungen:**
- CRC, Pfadsicherheit, Eintragsliste, Inhaltsgleichheit
- Runtime-Manifest stimmt mit allen Dateien und Hashes der Laufzeit überein
- Marketplace-ZIP entpackt und mit dem Repository verglichen: 341/341 gleich, `manifest.json` an der Wurzel, alle Master-Verweise aufgelöst, keine Altgrafik

**Rückfall:** 3.9.1 DEV `3a45e60`. Über DRA oder Zweig möglich; als Marketplace-Paket nicht, da 113 638 403 B > Grenze.

Hashes stehen in [LIEFERNACHWEIS.json](LIEFERNACHWEIS.json).

**Nicht verprobt:** HACS-Download und Installation aus einem echten Release (kein Release erlaubt) sowie die Installation auf VM109.
