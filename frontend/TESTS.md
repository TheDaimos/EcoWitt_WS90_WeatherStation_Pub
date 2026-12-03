# Weather Station Premium V2.2.3 DEV — technischer Prüfnachweis

Stand: 2026-12-03. Geprüft wurde der tatsächliche Quellcode mit tatsächlichen lokalen Assets und echten Browserprozessen. Die HA-Zustände in den automatisierten Tests sind simuliert. Die zwei separat vom Eigentümer ausgeführten HA-Jinja-Abfragen werden als externe reale Diagnosebelege ausgewiesen; sie sind keine von uns durchgeführte Geräteabnahme.

## Ergebnis

**41 von 41 Prüfläufen bestanden.** Die Prüfläufe enthalten jeweils zahlreiche Einzelassertionen; die Zahl bezeichnet weder 41 Screenshots noch 41 reale Geräteprüfungen. Maschinenlesbare Ergebnisse und 84 Laufzeitprüfsummen liegen in `docs/V2.2.3-VALIDATION.json`.

Umgebung: Python 3.12.10, Node v24.20.0, PyYAML 6.0.4, Jinja2 3.1.6, Playwright 1.65.3, Pillow 13.0.0. Chromium-Prüfung mit Chrome 158.0.8127.107, zusätzliche WebKit-Prüfung mit Engine 27.2 unter Windows. Frontend-Version **2.2.3 DEV**, unveränderte AIE-/Package-Version **2.2.2**.

Reproduktion im Repository:

```powershell
python -m pip install -r frontend/tests/requirements.txt
python -m playwright install webkit
python tools/test-v223.py --output deliveries/V2.2.3/qa
```

Chromium wird über den vorhandenen Browserpfad beziehungsweise `WSP_BROWSER_PATH` gestartet. Einzelne betroffene Prüfungen können mit `--only` erneut ausgeführt werden; die Ergebnisdatei behält die übrigen tatsächlich ausgeführten Ergebnisse bei. Nach einer Quelländerung wurden die jeweils betroffenen Syntax-, HTTP-, Geometrie- und Browserprüfungen erneut ausgeführt.

## Prüfumfang

| Prüfgruppe | Tatsächlich verifiziert |
| --- | --- |
| Standalone-Build und 14 JS-Syntaxprüfungen | Vollständige lokale Demo, konsistente Imports einschließlich `premium-buttons.js` und `sky-evidence.js` |
| Sieben Node-Suites | Diagnosen/Solar-Hysterese, Wettereffekte/Astronomie, Historie/DST/Zählerrückgänge, Mondquellen, Regeneinrichtung, Journal und neue Trennung zwischen astronomischem Nachthimmel und meteorologischer Aussage |
| `test-aie-pkg.py`, `test-aie-heartbeat.py` | Tatsächliche unveränderte Package-Jinja: Einheiten, Wertebereiche, gültige Nullwerte, unveränderte Einzelwerte, 120/300-Sekunden-Grenzen, online/eingeschränkt/offline/Wiederkehr, Lücken und echter Fensteraufbau, Tau/Nebel/Dunkelheit, Profile, Niederschlag und Prioritäten |
| `test-preserved-assets.py` | 38 Golden Masters und 38 Retina-Icons, sämtliche 61 bisherigen Premium-/Runtime-Assets, beide ursprünglichen Engine-Quellen und exakte bisherige Silber-SVGs per Hash erhalten |
| `test-v223-assets.py` | Vier ursprüngliche V2.2.1-Button-Deklarationsblöcke einschließlich aktivem Blau, Goldkontur und Reflexionen unverändert; tatsächliche originale Raster-Chevrons und byteidentische Live-Kopie; native Abmessungen, RGBA und transparente Außenbereiche |
| `test-v222-modules.py` | Tatsächliche versionierte ES-Module über HTTP, einschließlich neuer Module und Rasterdatei; 38 dekodierte Galeriebilder, keine fehlgeschlagenen Requests/JS-Fehler, kein Ressourcen-Neuaufbau bei identischer HA-Konfiguration |
| Bisherige Chromium-/WebKit-Regressionen | Gemeinsames Wetterglas über sieben Instrumenten, Wischen/Klar, unabhängige Classic-/Living-Lifecycle, 64 Engine-/Layoutkombinationen, 35 Ansichts-/Breitenkombinationen, alle Ansichten, AIC/Journal, Persistenz, vier Icongrößen, Mond-Overlay und responsive Geometrien |
| Kompass-Regressionen | Kürzester Weg 359°↔1°, echte Zwischenframes, Reports im Acht-Sekunden-Abstand, unveränderte Winkelgeschwindigkeit bei fremdem HA-Update, vier Originalfarben, Disconnect/Reattach und Reduced Motion |
| `test-heartbeat-diagnostic.py` | Lesende HA-Diagnose trennt fehlende Präfixquellen, fehlende Heartbeat-Entität, aktuelle Reports, echte Alterung und unverfügbare Quellen; sämtliche Jinja-Ausdrücke geparst und ausgewertet |
| Anonymisierte Migrationsregression | Sieben Prüfblöcke der V2.1.1→V2.2.2-Migration erneut bestanden; persönliche Rohzuordnungen bleiben lokal, bestehende Identitäten/Helfer/Schwellenlogik unverändert |
| `test-v223.py` — Chromium und WebKit | Zehn Profile je Browser, rekursive Menü-/Dialoginventare, source-exakte aktive Fläche/Schatten/Reflexionen, AN/AUS/Fokus/Disabled, alle vier Icongrößen, vollständige Mini-Status-Texte und Werte einschließlich −102 dBm innerhalb ihrer Touchfläche, symmetrische mobile Instrumentenränder, Drawer-Persistenz, Mond-Info-i unsichtbar/inert/deaktiviert, ein Dialog-Außenrahmen, nächtlicher Offline-Hinweis und DPR-1/2/3-Chevrons |

Die vorherigen 33 öffentlichen Prüfläufe bleiben Bestandteil des erweiterten Laufs. Zwei alte Verfügbarkeitsassertionen prüfen weiter exakt denselben Textinhalt und dieselben Zählerwerte; sie verwenden jetzt `text_content()` statt des durch die neue gemeinsame CSS-Großschreibung veränderten `inner_text()`. Keine Verhaltensprüfung wurde hierfür entfernt.

## Responsive Profile

Die Browserdaten berücksichtigen einen simulierten 56-px-HA-Kopfbereich und gegebenenfalls Sidebar. Es wurde die tatsächliche Kartenfläche geprüft, nicht allein eine Gerätekennung.

| Profil | Viewport | Sidebar | Kartenbreite |
| --- | --- | --- | --- |
| schmales Smartphone | 320 × 640 | 0 | 304 px |
| Android-360-Profil | 360 × 800 | 0 | 344 px |
| iPhone-390-Profil | 390 × 844 | 0 | 374 px |
| Android-414-Profil | 414 × 896 | 0 | 398 px |
| kleines Tablet | 480 × 900 | 0 | 464 px |
| iPad-Hochformatprofil | 820 × 1180 | 56 | 748 px |
| iPad-1024-Querformatprofil | 1024 × 768 | 56 | 952 px |
| iPad mit breiter Sidebar | 1024 × 768 | 256 | 752 px |
| iPad-1180-Querformatprofil | 1180 × 820 | 56 | 1108 px |
| Desktop | 1440 × 900 | 256 | 1168 px |

Kein horizontaler Seitenüberlauf; alle sieben Instrumente innerhalb des Rahmens. Querformat-Fit bleibt dort aktiv, wo die tatsächlichen Mindestinhalte passen. Auf Smartphone/Hochformat bleibt normaler vertikaler Fluss erhalten. Drawer-Öffnen erzeugt keinen Reflow und baut weder Glasscheibe noch Kompass neu auf.

## Tatsächlicher Vorher-/Nachher-Vergleich

`capture-v223-comparison.py` lädt den vollständig gesicherten V2.2.2-Quellstand und den aktuellen Stand in getrennte echte Browserkontexte mit identischem Viewport, DPR, Uhrzeit und simulierten Eingangsdaten. Die Vergleichsbilder sind keine neu gezeichneten Mockups.

- Alle vier Instrumenten-Icons behalten ihre ursprünglichen 32/40/44/48 CSS-Pixel im untersuchten Smartphoneprofil. Icon und Titel verschieben sich gemeinsam exakt **5 px nach unten und 5 px zur Seite**; der interne Abstand bleibt **7 px**. Beide Browser liefern denselben Befund. Im Querformat-Fit wird die zusätzliche obere Einrückung am unteren Panelpadding zurückgewonnen.
- Mobile Instrumenten-Außenkanten stehen jetzt symmetrisch 13 px statt 19 px innerhalb der Kartenaußenkante. Der eigentliche Nine-Slice-Premiumrahmen bleibt erhalten.
- Aktive und inaktive Haupttasten, Einstellungen, Chevron, Informationsdialoge, Instrumentenköpfe und Mond-Overlay wurden mit identischen Ansichten aufgenommen. Die ursprüngliche aktive V2.2.1-Fläche wird zusätzlich in einem isolierten tatsächlichen Browserreferenzelement verglichen; Hintergrund, Schatten, Farbe, Gewicht und beide Reflexions-/Rahmen-Pseudoelemente stimmen überein.
- Das Raster-Chevron stammt unverändert aus dem tatsächlich eingesetzten GewitterRadar-Modul. Seine native Größe ist 104 × 104 px, Live-Anzeige 42 CSS-Pixel. Die sichtbare Alpha-Höhe beträgt damit rund 38 CSS-Pixel, praktisch gleich der sichtbaren Zahnrad-Höhe. Originaldetail und Alpha werden nicht durch ein erfundenes größeres Raster ersetzt; tatsächliche DPR-1/2/3-Ausschnitte liegen bei.

Messungen stehen unter `docs/qa/v2_2_3/`, ausgewählte unveränderte Demo-Screenshots direkt im Repository unter `docs/previews/v2_2_3/`. Das zusätzliche Vorschauarchiv enthält die vollständigen relevanten Browseransichten und Vergleichspaare. Sämtliche veröffentlichten Screenshots verwenden simulierte Daten, keine persönliche HA-Konfiguration.

## Heartbeat: Live-Beleg und offene konkrete Ursache

Die zwei vom Eigentümer gelieferten echten HA-Abfragen belegen 14 gültige Rohquellen und aktuelle Reports mit etwa 1 beziehungsweise 10,5 Sekunden Alter. Trotzdem sind der erwartete Heartbeat `unknown`, das erwartete Datenalter `unavailable` und eine zusätzliche Datenalter-Entität `_2` vorhanden. Die Störung der HA-Heartbeat-Kette ist damit belegt; ein tatsächlicher Funk-Ausfall zu diesen beiden Zeitpunkten erklärt sie nicht.

Der zusätzlich vom Eigentümer ausgelesene Vorlagenhinweis entspricht exakt dem allgemeinen Package und nicht der ausgelieferten persönlichen Präfixvorlage. Die aktive Installationsabweichung ist damit belegt. Die vorgeschlagene Korrektur ist die ausschließliche Verwendung der vorhandenen persönlichen V2.2.2-PKG nach Sicherung allgemeiner/älterer Parallelvarianten, HA-Konfigurationsprüfung und Neustart. Die Bestätigung danach steht noch aus. Es werden weder Registry-Einträge gelöscht noch eine bestimmte zusätzliche Dateikollision oder erfolgreiche Wiederherstellung vorweggenommen. Die allgemeine und persönliche V2.2.2-PKG sind funktional unverändert. Es wird keine neue persönliche PKG als angeblicher Fix ausgeliefert.

Der vollständige anonymisierte Befund und die nächsten lesenden Diagnosepunkte stehen im [Heartbeat-Audit](https://github.com/TheDaimos/EcoWitt_WS90_WeatherStation_Pub/blob/feature/v1.3-premium-redesign/docs/V2.2.3-HEARTBEAT-AUDIT.md). Die neue sichtbare Himmelskennzeichnung bezieht sich auf den fehlenden AIE-Kommunikationsnachweis und bestätigt keine klare Wetterlage.

## Auslieferungsprüfung und Grenzen

Die aktuelle Installations-ZIP wird aus einem sauberen dokumentierten Quellcommit gebaut, einschließlich aller Module, Assets, kommentierter Karten-YAML, unveränderter allgemeiner V2.2.2-PKG, Demo, Testdateien/-bericht und allgemeiner Diagnose. ZIP-CRC, interne Dateiprüfsummen und sämtliche 84 geprüften Laufzeitdateien werden nochmals mit den entpackten Dateien verglichen. Die HTTP-Modulprüfung und tatsächlichen Package-/Asset-/Diagnoseprüfungen werden aus dem entpackten Installationssatz erneut ausgeführt; der konkrete Abschluss steht im Auslieferungsnachweis.

Der vollständige V2.2.2-Quell-/Asset-Rückfallstand sowie die bisherige tatsächliche Installations-ZIP und die persönliche PKG bleiben separat erhalten. Keine alten Versionen sind in der neuen Installation eingebettet. Die 38 Golden Masters bleiben zusätzlich unverändert im Repository und werden nicht unnötig in das HA-www-Laufzeitverzeichnis kopiert.

**Nicht durchgeführt:** eigene echte HA-Core-/Scheduler-/Recorder-/Entity-Registry-/Restore-State-Prüfung, eigene reale Funkunterbrechung/Wiederkehr, reale Android-/iPhone-/iPad-/Safari-/Companion-Abnahme und GPU-/Akkumessungen. Mobile Browserprofile und WebKit unter Windows sind Simulationen. Die reale Diagnose des Eigentümers ersetzt diese Geräteabnahme nicht. Die aktive allgemeine Vorlagenvariante ist durch den nachgereichten Hinweis belegt; offen bleibt die Bestätigung der Wiederherstellung nach der gezielten HA-Installationskorrektur sowie gegebenenfalls die genaue Parallel-Dateikonstellation.
