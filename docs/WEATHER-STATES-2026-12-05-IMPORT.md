# Weather Station Premium – neue Wetterzustandsbibliothek (05.12.2026)

Status: lokales Importarchiv erzeugt und geprüft; Bild-Binärdateien noch NICHT im Repository. Keine Runtime-Änderung, keine Veröffentlichung, keine Änderung am V3.0.7 DEV-Branch.

Referenz: `fb11ce23d319726a555a95eea2d4da153993510e`, Runtime `cdfbf8042a841a6ce4154934f9fe6991d57fbf38`.

## Importlieferung

Datei: `WSP-Wetterzustandsbibliothek-124-4xRetina.zip` (198687138 Bytes)
SHA-256: `cb8a32e5552f12723cb0134cf8ff03a276aa4918a04e223d53740f5d84dff8d5`
Download aus dem Chat; lokalen Pfad nicht voraussetzen. ZIP enthält ausschließlich den neuen Unterbaum artwork/weather-states/, 124 unveränderte verfügbare Quellen, 124 getrennte WebP-Derivate (1024×1024, RGBA, 4x für maximal 256 CSS px), manifest.json, README.md, SHA256SUMS.txt. 8 Starkregen-Quellen sind bereits vorhandene 2048px-Derivate. Nichtquadratische Originale wurden nur in den Derivaten proportional eingepasst. Keine kreative Veränderung oder Außenrandbereinigung.

## Inventur

131 verfügbare Dateien, davon 5 HA-Screenshots (ausgeschlossen). 126 Motivdateien, 2 byte-/pixelidentische Duplikate entfernt, 124 eindeutig. Vorherige Gesprächszahl 127 nicht vollständig durch die verfügbaren Dateien belegt.

| Kategorie | Anzahl |
|---|---:|
| Starkregen | 8 |
| Mäßiger Regen | 13 |
| Schneeregen | 2 |
| Sonne wolkenlos | 8 |
| Windstill | 4 |
| Stürmisch | 4 |
| Sturm | 4 |
| Bedeckt | 8 |
| Dunst | 14 |
| Gefrierender Regen | 14 |
| Glatteis ohne Schneebedeckung | 12 |
| Reif | 18 |
| Blitzeis | 15 |

Ausgeschlossen: Gefrierregen über vereister Landschaft-7.webp (identisch zu -4.webp); Gefrorener Regen im Sturmring-3.webp (identisch zu -2.webp). SHA-256 im Manifest. Rahmenvarianten absichtlich erhalten.

Vergleich mit vollständigem Referenzbaum: kein Treffer bei 12-stelligen Git-Blob-SHA-1-Präfixen der gelieferten Quellen. Bildähnlichkeitsvergleich innerhalb der lokalen Sammlung durchgeführt; nicht alle Repository-Bilder visuell verglichen. Kategorien sind eine Arbeitszuordnung, insbesondere Dunst, Glatteis, Blitzeis fachlich vor Aktivierung prüfen.

## Codex-Auftrag – ausschließlich Artwork

1. ZIP SHA-256 und CRC prüfen, nur den neuen Unterbaum entpacken; keine vorhandenen Dateien überschreiben.
2. Alle 248 Dateien anhand manifest.json und SHA256SUMS.txt prüfen. Quelldateien unverändert erhalten. Bilddateien dekodieren; WebP 1024×1024 RGBA prüfen.
3. Gegen vorhandene 38 AIE Golden Masters und Runtime-Assets exakte und visuelle Duplikatprüfung abschließen. Unterschiedliche Rahmen sind keine Duplikate. Bei fachlich zweifelhaften Zuordnungen oder Randartefakten dokumentieren, nicht kreativ neu gestalten oder vorhandene Masters löschen.
4. Artwork isoliert auf diesem Branch committen. Kein Merge in feature/v1.3-premium-redesign ohne gesonderte Freigabe. Kein Import in frontend/assets oder custom_components, keine AIE-Logik, keine Versionserhöhung, kein DRA-/PROD-/FINAL-/HACS-Release.
5. Abschlussbericht mit Anzahl, Dateiliste, Hashes, Commit und offenen visuellen Fragen. V3.0.7 DEV bleibt exakt erhalten; reale HA-Abnahme separat.

