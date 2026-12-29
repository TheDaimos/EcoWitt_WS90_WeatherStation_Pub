# WSP-LUNAR-ENGINE-001 · Abschlussbericht für ChatGPT

Weather Station Premium 3.9.2 DEV · Dynamic Lunar Engine 1.0.0
Christian Köhler, ursprünglicher Schöpfer und Projektgründer. Umsetzung: Claude, autonom über Nacht (28./29.12.2026), Zweig `WSP-3.9.xx`.

**Statuskennzeichnung in diesem Bericht:**

| Kennzeichen | Bedeutung |
|---|---|
| **[I]** | implementiert |
| **[V]** | tatsächlich verprobt (Messung/Test hier ausgeführt) |
| **[S]** | simuliert (Browser mit simulierten HA-Daten) |
| **[H]** | reale Hardware-/HA-Abnahme durch Christian, ausstehend |
| **[O]** | offen |
| **[F]** | FUTURE |

## 1. Ausgangsstand, Ziel, Rückfall

| | |
|---|---|
| Ausgangsstand | 3.9.1 DEV, Commit `3a45e6026d406bb0cc5ed1ea8547586009ba4932` |
| Zweigkopf vor Arbeitsbeginn | `1e89880` (nur Master-Prompt) |
| Ziel | 3.9.2 DEV |
| Integrationscommit | `6e1931281e13c1531f073acdee8de7729047a3b6` (Engine `7aed80f`, Ausrichtungsregel `6e19312`) |
| Dokumentations- und Galeriecommit | unmittelbar danach; Hash in der Abschlussmeldung |
| Rückfall | `3a45e60` über DRA/Zweig. Als Marketplace-Paket nicht möglich, da 3.9.1 entpackt 113 638 403 B misst. |

## 2. Ausgewählte Originale

**Silber:** `moon-4.png`, SHA-256 c209dd8c…0f20, 1254 px. Begründung:
- voll beleuchtet
- die Phasen 0–3 und 5–7 sind pixelgenau daraus abgeleitet (SIFT-Identität), tragen also keine zusätzliche Information

**Blut:** `blood-moon-04-total-bright.png`, SHA-256 1dbc042a…54be0, 1254 px. Begründung:
- hellste vollständige Kupferoberfläche
- die anderen Schlüsselbilder sind versetzt und abgedunkelt

**Herkunft:** eigene Projektoriginale, Nachweis in `docs/V3.8.15-HIRES-WR-ANSICHTEN.md`. Gesucht wurde ein größeres Original, es gibt keines über 1254 px. [V] Details: [GRAFIKQUALITAET.md](GRAFIKQUALITAET.md), [GRAFIKINVENTAR.json](GRAFIKINVENTAR.json).

## 3. Auflösung und 4×-Nachweis

**Native Motivscheiben:**
- Silber 883 px (Extra, pixelidentisch zum Original), 721 px (High), 541 px (Normal, neu 768-px-Stufe)
- Blut 1153/721/541 px

**4× in jeder Ansicht und Stufe [V]:**
- Minimum 4,15× bei Normal für die größten Ansichten: Umgebungsmond und Effekt-Himmel mit bis zu 185 CSS-px Kachel
- Legende 10–16×, WR-Ansicht 7–12×
- Grenze: Ab etwa 220 CSS-px Scheibe (nur Labor) fehlt der 4×-Nachweis, weil kein größeres Original existiert. [O]

**Gerenderte Kacheln** sind geräteexakt; das prüft der Browsertest für alle Profile. [V][S]

## 4. Rendering-Verfahren

**Ausgeliefert ist der CPU-Shader je Pixel** (linearer Farbraum). Verglichen wurde mit Canvas 2D (Pfad + Blur), gecachten Masken und WebGL [V]:
- WebGL ist bildgleich (Mittel 0,2–1,1 sRGB-Stufen) und hier in Software nicht schneller; erste Initialisierung 47 ms.
- Canvas 2D und Masken weichen sichtbar ab, im Mittel 12–22 Stufen, P99 bis 244: Glanzring auf der Nachtseite, Blur statt Kugelkante, flache Fläche.
- CPU-Zeiten: 0,3 ms (96 px), 2,6 ms (384 px), 11,5 ms (768 px), 28 ms (1254 px).

**Gründe für die Wahl:** keine WebGL-Pflicht, deterministisch, eine Codebahn. Ein kombinierter Renderer wurde nicht gebaut, weil es keinen messbaren Gewinn gab. [F]: optionale GPU-Bahn für große Animationen. Details: [RENDERING-VERGLEICH.md](RENDERING-VERGLEICH.md).

## 5. Schattengeometrie und Orientierung

**Beleuchtung:**
- Orthografische Kugel, n = (u, v, √(1 − u² − v²)), Sonnenvektor s = (−sin χ sin i, cos χ sin i, cos i).
- Terminator smoothstep auf μ₀/μ, Lommel-Seeliger-Anteil relativ zum Vollmond.
- Der Vollmond ist byteidentisch zum Master.

**Orientierung:**
- Phasenwinkel nach Meeus 48.3, Hellrand-PA χ nach Meeus 48.5, parallaktischer Winkel q nach Meeus 14.1.
- Mit HA-Standort Zenit oben (Drehung q). Ohne Standort Nord oben, gekennzeichnet; Südhalbkugel 180°.
- Ausrichtungsregel nach Christians Entscheidung: Phasenübersicht einheitlich; aktueller Mond, Live-Himmel und WeatherRouter-Ansicht tatsächlich.

Tests A1–A11 [V]. Details: [ASTRONOMISCHE-GRUNDLAGEN.md](ASTRONOMISCHE-GRUNDLAGEN.md).

## 6. Finsternis und reale Daten

- **Schattengeometrie:** Halbschatten 4,662 R☾, Kernschatten 2,648 R☾ mit weicher Kante.
- **Kupferlicht:** aus dem **registrierten** Blutmaster. Registrierung über Ähnlichkeitstransformation plus geglätteten optischen Fluss, NCC 0,751 → 0,875. Ergebnis: keine Doppelkrater und kein Durchmessersprung; bis 3.9.1 sprang die Scheibe um 12 %.
- **Belichtung:** folgt der Kernschattenbedeckung. [I][V]
- **Reale Finsternisse:** Der Katalog hat Datum, Maximum und Typ, aber keine Kontakte (`contacts: null`). Sie werden angekündigt, nicht als Live-Verlauf animiert.
- **Vorschauen:** `lunar.total/partial/penumbral` sind synthetische Szenarien, markiert mit `synthetic: true` und „(Simulation)“.
- [F]: validierte Kontakte und Schattenachsen in `eclipseAt()` übernehmen.

## 7. Erdlicht, Libration, Quellen

- **Erdschein:** phasenabhängig e·(1 − cos i)/2, leicht blau, kalibriert an der dunklen Seite der alten Bilder (≈ 2 %). Im Labor einstellbar. [I][V]
- **Libration:** bewusst feste Perspektive; der Master hat keine Librationsdaten und keine Rückseite. [F]
- **Quellen:**
  - lokale Ephemeride, immer verfügbar
  - WeatherRouter `illumination_percent` optional, verfeinert nur den Anteil
  - WR `phase_angle_deg` ist eine Elongation und wird nicht als Phasenwinkel verwendet
- Quelle am Element: `data-lunar-source`. Ohne WR vollständig lokal. [V][S]

## 8. Aus der Laufzeit entfernt

Insgesamt 134 Dateien aus `frontend/assets` und `www/runtime/assets`:
- `moon-0…7.png/.webp`
- `quality/{normal,high}/moon-*.webp`
- `astronomy/blood-moon/*` mit allen 8 Schlüsselbildern als PNG und WebP in allen Stufen
- die Logo- und Chevron-PNGs

Neu sind 6 Master plus 3 Extra-WebP (Logo/Chevrons wie FINAL 3.8.67). [V]

## 9. Originale erhalten

- `artwork/originals/lunar-v3.9.1/` mit PNG-Originalen und `legacy-runtime/{root,normal,high}`
- `artwork/originals/v3.8.66/` mit Logo und Chevrons, plus INVENTORY.json

Jede entfernte Datei ist Blob für Blob byteidentisch im Repository (`retired_all_archived: true`). Augen-Assets, Mondfenster-Chevron und By-C.K.-Signatur sind unverändert. [V]

## 10. Speicherersparnis und Codec

- **Mond:** 46 985 875 → 5 855 906 Byte inklusive Code, also −87,5 %.
- **Integration gesamt:** 113 638 403 → 68 472 352 Byte.
- **Codec:** Alle Master sind verlustfreies WebP (VP8L, Alpha), mit Rundlauf geprüft.
- **Resampling:**
  - `silver-extra` ist pixelidentisch
  - Normal und High sind Lanczos-verkleinert (vormultipliziert)
  - Blut ist in allen Stufen geometrisch registriert, also nie pixelidentisch; das Original liegt im Archiv
- **Dekodierter RAM** beim offenen Mondfenster (High): ≈ 4,5 MB statt 33,6 MB. [V]

Details: [SPEICHERBILANZ.md](SPEICHERBILANZ.md).

## 11. ZIP-Größe

`weather_station_premium.zip` (Marketplace, Integrationswurzel): **66 207 571 Byte**, SHA-256 `416ac3a2993c73a84771ae5223974df720cd5cceaf7a97c4f2f9a11864fb96c6`. [V]
Installations-ZIP: 66 297 488 Byte, SHA-256 `c9dba0933d696fce1b2faaff3e58b0b815d8b8d963b82d6a491d8170db744d3b`.

## 12. Entpackte Größe

**68 472 352 Byte** (341 Dateien); Installations-ZIP 68 627 593 Byte. Beide Grenzen < 99 000 000 Byte sind automatisch geprüft. [V]

## 13. Performance, RAM, Energie

**Karte** [V][S]:
- Render-Median 0,3–0,4 ms, P90 1,7–5,1 ms
- 1 dekodierter Master
- Kachel-Cache 0,5–2,1 MB

**Dauerlauf** über 125 min (5,2 simulierte Tage, 3 150 Zyklen) [V][S]:
- Heap 8,74 → 8,87 MB
- URLs ≤ 40, Kacheln ≤ 64
- 0 Fehler: PASS

**Software-Rendering:** Alle Messungen laufen ohne GPU.

**Nicht messbar:** Watt und Akku. [O] Aus der Architektur folgt: im Ruhezustand keine Arbeit (kein Loop, kein Timer). Details: [PERFORMANCE.md](PERFORMANCE.md).

## 14. Geprüfte Bestandsschutzpunkte

**Geprüft [V][S]:**
- Mondfenster ändert Karten- und Seitenhöhe nicht (10 Profile × 2 DPR)
- nach dem Schließen nichts sichtbar
- schnelles Öffnen und Schließen (12×)
- Original-Augen und -Chevron unverändert
- Reduced Motion
- keine Überläufe
- Effekt-Glas, Blutmond- und Phasen-Vorschau (`test-v350-effects`, 129 Prüfungen)
- WR-Mondansicht
- Standalone-Demo
- Grafikqualität Normal/High/Extra mit persistiertem Schlüssel
- WSP ohne WR
- unverändert: PME-Anbindung und Touch-Guard (kein Code berührt), Karten, DWD, AIE, Storage Keys, Entitäten

**Nicht geprüft:** HA Panel/Sections im echten HA. [H]

## 15. Tests

| Suite | Kommando | Ergebnis |
|---|---|---|
| Engine | `node --test frontend/tests/test-lunar-engine.mjs` | 17/17 |
| Node gesamt | `node --test frontend/tests/*.mjs` | 281: 266 bestanden / 15 fehlgeschlagen, Fehlernamen identisch zu 3.9.1 |
| Python Unit | `python3 -m pytest -q --noconftest tests/unit tests/test_warning_assessment.py` | 90/90 |
| Python HA-Harness | `python3 -m pytest -q tests` | 94/14, identisch zu 3.9.1 (Umgebung: `DependencyError brands, frontend`) |
| Lunar-Browsertest | `python3 frontend/tests/test-v392-lunar.py --out <dir>` | PASS, 15 Prüfungen |
| Effekte | `python3 frontend/tests/test-v350-effects.py --out <dir>` | PASS 129; 3.9.1 bricht vorbestehend ab |
| Dauerlauf | `python3 frontend/tests/soak-v392-lunar.py --minutes 125 --out <dir>` | PASS |
| Grafik-Audit | `python3 tools/audit-lunar-graphics.py` | alle Kriterien erfüllt |
| Prototypen | `lab/bench.html?reps=7` | siehe RENDERING-VERGLEICH |
| Paket | `python3 tools/build-marketplace-zip.py` | Gates erfüllt |

Sieben bestehende Tests wurden angepasst, dokumentiert und nicht abgeschwächt (Liste in [TESTBERICHT.md](TESTBERICHT.md)). Messdaten liegen in `messwerte/`, Ergebnisse in [TESTERGEBNISSE.json](TESTERGEBNISSE.json).

## 16. Einschränkungen und offene Gates

- **[O] WebKit nicht geprüft:** Playwright-WebKit ist hier durch die Netzrichtlinie nicht herunterladbar.
- **[O] Ältere Demo-Browsertests** (`test-aie`, `test-v13x`, `test-v20x`, `test-v222/223`):
  - In 3.9.2 brechen sie mit Erwartungen früherer Versionen ab, ohne Mondbezug.
  - Auf 3.9.1 sind sie hier nicht vergleichbar lauffähig, weil die 150-MB-Demo das Ladelimit überschreitet.
  - Die Gleichheit der Fehlbilder ist deshalb nicht nachgewiesen.
- **[O]** Kein natives Original über 1254 px, daher kein 4× über ~220 CSS-px Scheibe.
- **Entschieden (Christian, 29.12.2026):** Die Mondphasenübersicht ist einheitlich ausgerichtet. Der aktuelle Mond, der Live-Himmel und die WeatherRouter-Mondansicht zeigen die tatsächliche Ausrichtung nach Standort und Uhrzeit. Die WR-Ansicht ist dafür von `phase:` auf `sky:` umgestellt [I][V], geprüft mit Test A17 und im Browser.
- **[O] Helligkeit der Totalität:** Das Maximum ist mit umbraGain 1,0 heller als das alte Bild „total-deep“. Das ist im Labor einstellbar und gehört zur Geschmacksabnahme.
- **[F]** Libration, reale Finsterniskontakte, optionale GPU-Bahn, Höhen- oder Normal-Map (nur mit autorisiertem Relief).

## 17. Manuelle Prüfungen durch Christian

**VM109 (DEV):**
1. Installation über DRA vom Zweig `WSP-3.9.xx` bzw. mit dem Installations-ZIP.
2. HA-Neustart und Browser-Cache leeren; Version 3.9.2 im Info-Dialog prüfen.
3. Mondfenster öffnen und schließen: Höhe, Augen, kein Rest.
4. Aktuelle Phase und Lage gegen den echten Himmel vergleichen, besonders die Sichelneigung am Abend und am Morgen.
5. Live-Himmel nachts (Umgebungsmond).
6. Effekt-Vorschau Blutmond, Supermond und Mikromond.
7. Mit und ohne WeatherRouter (PRO-Mondansicht).
8. Qualität Normal/High/Extra.
9. Panel- und Sections-Ansicht.

**Android, iPhone, iPad (Companion-App und Browser):**
- Schärfe der Mondbilder bei DPR 2–3
- Flüssigkeit beim Öffnen des Mondfensters
- keine Hänger bei der ersten Masterdekodierung
- Akku im Dauerbetrieb über Nacht

**Marketplace/HACS:** Download und Installation aus einem späteren Release. Das ist erst bei FINAL vorgesehen und hier nicht erfolgt.

## Artefakte

| Artefakt | Ort | SHA-256 |
|---|---|---|
| Marketplace-ZIP | `deliveries/V3.9.2/weather_station_premium.zip` (lokal, reproduzierbar) | 416ac3a2993c73a84771ae5223974df720cd5cceaf7a97c4f2f9a11864fb96c6 |
| Installations-ZIP | `deliveries/V3.9.2/Weather-Station-Premium-V3.9.2-DEV-Installation.zip` | c9dba0933d696fce1b2faaff3e58b0b815d8b8d963b82d6a491d8170db744d3b |
| Interaktive Standalone-Demo | `deliveries/V3.9.2/Weather-Station-Premium-V3.9.2-DEV-Demo.html` | bef9c18088896f6d2380818fb55ade74b09fdc86f4c0ee18a630c904d5f41d3e |
| Lunar Engine Laboratory (Standalone) | `deliveries/V3.9.2/Lunar-Engine-Laboratory-V3.9.2.html` | 221833c9d4fb718a626cac030bd2243e29151374428eb2f9bdb5462c05f686d6 |
| Galerie (ZIP) | `deliveries/V3.9.2/WSP-LUNAR-ENGINE-001-Galerie.zip` | 5c7aed1cdb9bb3d9cf995d116bd39760c41a63c226b56f6eef81db199877d08c |
| Labor im Repository | [lab/index.html](lab/index.html) | – |
| Galerie im Repository | [galerie/index.html](galerie/index.html) | – |
| Liefernachweis | [LIEFERNACHWEIS.json](LIEFERNACHWEIS.json) | – |

Keine FINAL-Freigabe, kein Release, keine Installation auf VM109 oder PROD.
