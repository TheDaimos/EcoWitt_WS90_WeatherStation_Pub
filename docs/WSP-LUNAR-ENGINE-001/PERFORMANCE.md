# WSP-LUNAR-ENGINE-001 · Performance und Lebenszyklus

Weather Station Premium 3.9.2 DEV · Christian Köhler, ursprünglicher Schöpfer und Projektgründer.

**Umgebung aller Messungen:**
- Headless Chromium (Playwright), 2-Kern-Linux-Container, keine GPU (Software-Rendering)
- simulierte HA-Daten (`frontend/demo.html` mit den tatsächlich ausgelieferten ESM-Modulen)

**Nicht gemessen:** Watt und Akkuverbrauch (keine Messmittel in dieser Umgebung) sowie reale Android-, iPhone- und iPad-Geräte. Beides bleibt Christians Abnahme.

## 1. Karte im Betrieb (test-v392-lunar.py)

10 Profile von 320 bis 1440 CSS-px, Hoch- und Querformat, je DPR 1 und DPR 2; DPR 2 mit `prefers-reduced-motion: reduce`.

| | DPR 1 | DPR 2 |
|---|---:|---:|
| gerenderte Kacheln | 37 | 37 |
| Render-Median | 0,3 ms | 0,4 ms |
| Render-P90 | 1,7 ms | 5,1 ms |
| Render-Max | 4,7 ms | 12,2 ms |
| Kachel-Cache | 0,5 MB | 2,1 MB |
| dekodierte Master | 1 (Normal) | 1 (Normal) |
| Netzwerk | 1 Master-Datei + 8 Module | 1 Master-Datei + 8 Module |

**Weitere Beobachtungen:**
- Der Blutmaster wird erst bei einer Finsternisansicht geladen.
- Es gibt keinen Abruf abgelöster Dateien (`no_retired_asset_requests`) und keinen HTTP-Fehler.
- Rohdaten: [messwerte/lunar-engine-stats-dpr1.json](messwerte/lunar-engine-stats-dpr1.json), [dpr2](messwerte/lunar-engine-stats-dpr2.json).

## 2. Dauerlauf (soak-v392-lunar.py)

| Merkmal | Wert |
|---|---|
| Laufzeit | **125 min real**, Uhr ×60 beschleunigt = **5,2 simulierte Tage** (29.12.2026 → 03.01.2027), alle Phasen und Ausrichtungen |
| Zyklen | 3 150 (Mondfenster öffnen/schließen + Himmel/Umgebung neu binden), Qualitätswechsel High → Normal → Extra → High alle 30 Zyklen |
| Renders | 1 489 neue Kacheln, sonst Cache-Treffer |
| Render-P90 (Maximum aller Minuten) | 13,8 ms |
| JS-Heap | Median 2. Viertel 8,74 MB → 4. Viertel 8,87 MB (min 7,6 / max 10,5 MB), **kein stetiges Wachstum** |
| DOM-Knoten | Median 5 135 → 5 431, abhängig vom Öffnungszustand des Fensters; kein Trend |
| Event-Listener | 86–93, konstant |
| Object-URLs | ≤ 40 (Grenze), referenziert höchstens 19; gehaltene URLs minus angezeigte Elemente ≤ 1 |
| Kachel-Cache | ≤ 64 Einträge, ≤ 2,46 MB |
| Seitenfehler | 0 |
| Ergebnis | **PASS** |

- Die Bewertungskriterien stehen im Skriptkopf.
- Rohdaten mit 126 Minutenwerten: [messwerte/soak-v392-lunar.json](messwerte/soak-v392-lunar.json).
- Vor dem gemessenen Lauf zeigte die Code-Prüfung eine Lücke: Elemente, die durch minütlich neu aufgebautes Markup verschwinden, gaben ihre Object-URL nicht frei. Ein Zwischenlauf wurde deshalb abgebrochen. Seit der Korrektur (`lunar-view.js`, Freigabe beim nächsten Binden) ist das mit `object_url_refs_bounded` geprüft. Der gemessene Lauf ist der korrigierte Stand.

## 3. Prototypen

Renderzeiten je Kachelgröße und Stufe für CPU, Canvas 2D, Masken und WebGL: siehe [RENDERING-VERGLEICH.md](RENDERING-VERGLEICH.md).

**Ausgelieferter CPU-Shader**, neue Kachel (Warm-Median):

| Kachel | Zeit |
|---:|---:|
| 96 px | 0,3 ms |
| 192 px | 0,8 ms |
| 384 px | 2,6 ms |
| 768 px | 11,5 ms |
| 1024 px | 17,5 ms |
| 1254 px | 28,4 ms |

**Master dekodieren** (fetch + createImageBitmap): 36–150 ms einmalig je Stufe, abhängig von Stufe und Last.

## 4. Lebenszyklus (geprüft)

| Regel | Umsetzung | Nachweis |
|---|---|---|
| kein Dauer-Loop | Engine ohne Timer/RAF; Effekt-Vorschauen nutzen den bestehenden Effekt-Takt | Code, Dauerlauf (Listener konstant) |
| Master einmal je Stufe | `LunarAssets` mit Pending-Map | Statistik: 1 Master im Kartenbetrieb |
| begrenzte Caches | Master 64 MB/6, Texturen 48 MB/12, Kacheln 24 MB/64, URLs 40 | A16, Dauerlauf |
| keine verwaisten URLs | Referenzzählung je Element, Freigabe entfernter Elemente | `object_url_refs_bounded`, Dauerlauf |
| DPR und Größe | Kachel = Layoutgröße × DPR (≤ 4, ≤ Master), ResizeObserver bei Wachstum | `legend_device_resolution` |
| Qualitätswechsel invalidiert | Stufe in Cache-Taste, Neubinden bei Wechsel | `quality_switch_tiers` |
| Trennen gibt frei | `disconnectedCallback` → `disconnectLunar` | Code |
| Reduced Motion | Engine animiert nicht; Labor startet nicht von selbst; DPR-2-Lauf mit `reduce` | Test, Labor |
| versteckte Ansicht | Labor pausiert bei `visibilitychange`; Karte rendert nur bei Bindung | Code |
| kein Netz außer Mastern | Laufzeit-Anfragen geprüft | `no_retired_asset_requests`, Statistik |

## 5. Grenzen und offene Punkte

- **WebKit:** In dieser Umgebung nicht verfügbar; der Download von Playwright-WebKit ist durch die Netzrichtlinie gesperrt. Die WebKit-Prüfung ist offen (lokal oder im GitHub-Workflow nach Freigabe).
- **Reale Geräte:** Leistung auf Android, iPhone und iPad ist nicht gemessen.
- **Energie:** Watt und Akku sind nicht messbar. Aus der Architektur folgt nur, dass im Ruhezustand kein Rechenaufwand entsteht.
