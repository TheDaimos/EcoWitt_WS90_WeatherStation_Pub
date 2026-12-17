# DWD-001 — Neue Fachansicht „DWD · Wetterübersicht“
Status: REVIEW · geliefert als V3.8.17 DEV (5be8a97), STOPP zur DEV-Abnahme (2026-12-17). Bearbeiter: Claude (übernommen von Codex). Ergebnisse, Vorschau und Rückfragen: [HANDOVER.md](../HANDOVER.md). Ziel: kleine, eigenständige und visuell hochwertige Pilotansicht; kein Umbau bestehender Ansichten.

## Ausgangslage
V3.8.16 DEV besitzt bereits acht Originalansichten und acht DWD-Kopien. Sie bleiben vollständig erhalten. Relevante Quellen: frontend/views.js, frontend/weather-station-premium.js, frontend/pro-diagnostics.js, docs/V3.8.12-DWD-INSTRUMENTE.md, docs/V3.8.13-DWD-WARNANSICHT.md, docs/V3.8.15-HIRES-WR-ANSICHTEN.md, docs/V3.8.16-GRAFIKQUALITAET.md. Nur relevante Stellen lesen.

## Gestaltung
Eine zusätzliche View im bestehenden Ansichtsmenü, sichtbar als „DWD · Wetterübersicht“, eigener stabiler Preset-Identifier (nicht kollidierend mit den acht _dwd-Kopien). Kein neuer Menübaukasten. Auswahl und Erinnerung nach bestehendem View-Verfahren. Originale Premium-Optik: dunkelblaues Glas, Gold/Platin, reale vorhandene Embleme, originaler Chevron, Info-i und hochwertige Typografie. Bestehende Grafikqualitätswahl respektieren, keine generierten Ersatzgrafiken, keine neuen großen Assets. Kompakt und klar, nicht wie eine Diagnose-Tabelle.

- Oben: aktuelle DWD-Referenztemperatur als primärer Wert, darunter Messzeit/Alter, gelieferte Stationsentfernung (falls vorhanden) und klar erkennbare Quelle „DWD · CDC“.
- Daneben/unterhalb: lokaler WSP-Temperaturwert eindeutig als lokale Messung, ohne automatische Korrektur oder Substitution. Vergleichspaar statt unnötiger Differenzberechnung.
- Weitere Instrumentbereiche: Wind/Böen/Richtung; Luftfeuchte/Taupunkt; Stationsdruck; Niederschlag und Sonnenscheindauer mit tatsächlich gelieferten Intervallen und Einheiten. Nur vorhandene unterstützte Daten; keine Gleichsetzung von Stationsdruck und MSLP, 10-Minuten-Niederschlag und Tagesmenge oder Sonnenscheindauer und Lux. Fehlende Werte mit Gedankenstrich und ruhigem Status.
- Kleine Warnstatus-Zeile mit Navigation zum bestehenden DWD-Warnungsdialog. Keine parallele Warnlogik oder irreführende Entwarnung; Einschränkung korrekt wiedergeben. Kein neuer Warnabruf nur für die Vorschau; bestehenden Zustand nutzen oder manuelle Prüfung anbieten.
- Responsiv: einspaltig auf Mobilgerät, sinnvoll mehrspaltig auf Desktop; keine horizontale Scrollbar, abgeschnittene Werte oder überlappende Info-i. Details über bestehende Info-i-Methode, keine Texttapete.
- Keine Chart-Historie erfinden. Nur echte Zeitreihen darstellen, falls der bestehende Consumer-Vertrag diese bereits sinnvoll liefert; ansonsten in diesem Pilot weglassen.

## Daten / Architektur
Ausschließlich existierende optionale WR-Erkennung, V1-Consumer, Referenzabfragen und Session nutzen. Keine direkten DWD-Abfragen, neuen Provider-Adapter, persistenten Wetterdatenkopien oder zusätzliche Hintergrundpoller. Kein Abruf aller Fähigkeiten. Nur aktive sichtbare View und unterstützte passende Fähigkeiten; deduplizieren, bestehende Intervalle beibehalten. Ohne WR weiter funktionsfähige lokale WSP; DWD-View zeigt ruhig „WeatherRouter nicht verfügbar“ beziehungsweise „nicht eingerichtet“, lokale Werte soweit vorhanden; kein Fehlerbanner für normales Fehlen. Bei Ausfall keine veralteten Werte als frisch zeigen. Nie lokale AIE-Eingänge oder Messhistorie verändern.

## Abnahme
1. Alle 16 vorhandenen Ansichtsoptionen und Identitäten bleiben erhalten; neue View separat auswählbar und reversibel.
2. Mit WR: richtige Quellen, Einheiten, Status, keine erfundenen Daten. Ohne WR: lokale Anwendung uneingeschränkt nutzbar.
3. Gezielt Auswahl/Rückkehr, fehlende/veraltete Referenz und responsive Darstellung prüfen; vorhandene passende Tests wiederverwenden. Keine Gesamtregression; verbindliche Projektgates respektieren.
4. Eine tatsächlich bedienbare, versionstreue Standalone-Vorschau mit ausdrücklich als simuliert gekennzeichneten Werten sowie echte Browser-Screenshots bei ca. 390 CSS-px und Desktop (idealerweise 2560×1440 Viewport, tatsächliche Kartenbreite dokumentieren) hinterlegen, soweit ausführbar. Fehlende Browserfähigkeit ehrlich melden, keine erfundene Abnahme. Keine privaten Daten.
5. Betroffene Quellmodule, Testresultate, Vorschau und limitations in HANDOVER.md verlinken; Remote sichern; Status REVIEW. STOPP für gemeinsame Designabnahme.
Keine DRA-Promotion in dieser ersten Vorschauetappe; nach Abnahme separate kurze DEV-Lieferung nach geltenden Regeln.
