# Weather Station Premium V3.8 · Premium Polish

Christian Köhler, ursprünglicher Schöpfer und Projektgründer. Technische Bearbeitung durch Codex.

Der Betreiberauftrag vom 22.12.2026 gilt für `develop/v3.8`. Geprüfter Ausgangsstand ist V3.8.45 DEV bei `05bc7dd4042216520fded7522f007aacb5dabc02`. Die vollständige Quell-Rückfallreferenz wurde vor der Umsetzung als ZIP unter `C:/Git/Work/Artifacts/WSP-3.8-Premium-Polish/` gesichert. SHA-256 `3a49881de01515933ad719bc8a8af20e13f881948f8a36b0dca7d86f260d3ec0`. Die Installationsquelle für den Rückfall bleibt dieser exakte Commit.

Die 17 Betreiberbilder sind privat. Ihre Nummern bezeichnen die Reihenfolge im Auftrag. Umsetzung und Nachweise werden je Arbeitspaket hier ergänzt.

| Auftrag | Priorität | Referenz | Abnahme und zuständiges Modul |
|---|---|---|---|
| ARCH-001 | P0 | 1–3 | Automatischer PRO-Ansichtstausch und manuelle Wahl, lokale Station/AIE ohne WR. `pro-mode.js`, `pro-diagnostics.js`. |
| GFX-001/002 | P0 | Mondfenster und 1 | Originale Augen in allen Stufen, verbindliche Motivauflösung 4×, Grafikinventar. `glass-window.js`, `graphic-quality.js`, AGENTS. |
| UI-001 | P1 | 1 | PRO-Stempel und Powered-by direkt am Logo auf allen Größen. `pro-mode.js`. |
| UI-002–004, UI-007/008 | P1 | 4–12 | Ein gemeinsamer Fachkartendialog, Kopfgrafik im Titelbereich, Navigation, Karte/Graph neben vollständigen Werten ab Tabletbreite. `fachkarten.js`. |
| UI-005/006/010 | P1 | 2–3, 5, 13, 16–17 | Undurchsichtiger Titel, platzsparende Ansichtsauswahl, Kartenfuß mit Beschriftung und Renderingwahl. `weather-station-premium.js`, `dwd-map.js`. |
| UI-009 | P1 | 14–15 | Gruppierte Werte mit individueller Provenienz, Rückweg und Aktualisierung. `pro-diagnostics.js`. |
| MAP-001–007 | P1 | 4–5, 13, 16–17 | Viewport, Radar, Warnungen, Weichzeichnung, Grenzen, neun Stilvarianten, Zustände und Ressourcen. `dwd-map.js`, WR-Consumer-V2. |
| FUNC-001 | P1 | 5, 7–12, 14–15 | Capability und Datenstatus prüfen, diagramm- und darstellungsbezogene Fehler korrigieren. |
| MET-001–006 | P2 | Betreiberbeobachtungen 21./22.12. | Nachweise für Niederschlag, Fahrbahn, Warnungen, WS90/AIE und Sensorparität. Fachliche Schwellen benötigen eine eigene Betreiberentscheidung. |
| [FUTURE-MAP-001](FUTURE-MAP-001-PREMIUM-MAP-BRANDING.md) | FUTURE / PLANNED | 13, 16–17 | Gemeinsame Kartenidentität als Folgeauftrag, berücksichtigt bei den Modulgrenzen. |

Die aktuell gültige Entscheidung für ARCH-001 steht in [DWD-006](tasks/DWD-006-PRO-Modus-Ansichtstausch.md). Die Pilotregeln und älteren Statusangaben in der früheren Übergabe sind historisch. Die Quellen, Schlüssel und Bedienwege der installierten V3.8 bleiben die Basis für die Überarbeitung.

## Übernahme · Phase A

- Geprüft wurden AGENTS, CHANGELOG, DESIGN, ROADMAP, die Zusammenarbeitshandoffs, der DWD-Schlachtplan und das Konzept zu Zugrichtung und Kartenstilen. Die Originalkonzepte der Karten sind in FUTURE-MAP-001 zusammengeführt.
- V3.7 liegt bei `c550f19a05b1b34a32057b232a868121248a1636`, main bei `2677778c0cfeea24d6c31261d37a51d3a1a5d459`. Der Arbeitsstand liegt in einem eigenen Worktree auf `develop/v3.8`.
- Die Anhänge sind inhaltlich identische Ausfertigungen desselben Masterauftrags. Die Screenshots werden ausschließlich zur Befundzuordnung verwendet.
- Nächster Schritt ist Phase B mit Augenpfad, 4×-Inventar und PRO-Logo. Die Korrektur des Pfads setzt bei der Qualitätsstufe der Mondbilder an, deren Verzeichnis bisher zugleich als Basis für die Augen verwendet wurde.
