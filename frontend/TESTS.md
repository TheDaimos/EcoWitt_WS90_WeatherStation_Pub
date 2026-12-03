# Weather Station Premium · V2.2.2 DEV — Testbericht

Stand: 03.12.2026. **33 ausgeführte Prüfläufe, alle bestanden.** Die Zahl enthält zwölf Syntaxprüfungen; die nachstehenden Funktions-, Jinja-, Asset- und Browserprüfungen wurden zusätzlich tatsächlich ausgeführt. Simulierte HA-Daten und Browserprofile sind keine realen HA-/iPad-Gerätetests.

## Umgebung und Reproduktion

Windows, Python 3.12.10, Node 24.20.0, Playwright 1.65.3, Chrome 158.0.8127.107 und Playwright-WebKit 27.2 (Build 2388). PyYAML 6.0.4, Jinja2 3.1.6 und Pillow 13.0.0. Die Browserläufe wurden seriell ausgeführt, damit sich die Software-Renderer nicht gegenseitig die festen Prüffenster nehmen.

Aus dem Repository:

```console
python -m pip install -r frontend/tests/requirements.txt
python -m playwright install chromium webkit
python tools/test-v222.py --output deliveries/V2.2.2/qa
python tools/build-delivery.py --output deliveries/V2.2.2 --qa deliveries/V2.2.2/qa
```

Ein vorhandenes Chrome/Chromium wird automatisch gefunden; `WSP_BROWSER_PATH` kann den Chromium-Pfad vorgeben. WebKit wird unabhängig davon über Playwright gestartet. `tools/test-v222.py --only TESTNAME --output AUSGABE` wiederholt gezielt einen Prüflauf und aktualisiert dessen Ergebnis. `results.json` enthält die tatsächlichen Rückgabecodes, Laufzeiten und SHA-256 des validierten Runtime-Dateisatzes. Der ZIP-Build prüft diesen Dateisatz gegen die Ergebnisse, bevor er ihn verpackt.

## Ausgeführt und bestanden

| Prüfung | Nachweis |
| --- | --- |
| Build und zwölf JS-Syntaxprüfungen | Standalone-Demo gebaut; alle zwölf Runtime-Module von Node geprüft |
| Sechs bestehende Node-Suites | Diagnosen/Solar-Hysterese, Wettereffekte/Astronomie, Historie einschließlich DST und Zählerrückgang, Mondquellen, Regen-Setup und Journal |
| `test-aie-pkg.py` | Tatsächliche PKG-Jinja: Profile/Parametergrenzen, m/s-Umrechnung, unveränderte gültige Messwerte, Einheiten/Verfügbarkeit, Zählerrückgänge/Lücken, Nebel/Tau, Intensität und mögliche Phase, Tag/Nacht/tiefer Sonnenstand, Gefahren, Filter und Pause |
| `test-aie-heartbeat.py` | Exakte 120/300-Sekunden-Grenzen, online/eingeschränkt/offline/Wiederkehr, alte unveränderte Einzelwerte, alle gültigen Nullwerte, getrennte Datenqualität, kein Auffüllen ohne neuen Report, Wiederaufbau echter Messfenster, Licht-Hysterese/Bestätigung, einzelne Nebel-Persistenz, sofortiger gemessener Niederschlagsbeginn und physikalische Taupunktkonsistenz |
| `test-preserved-assets.py` | Alle 38 Golden Masters: SHA-256, Dekodierung, Abmessungen und Alpha. Alle 38 Runtime-Icons: SHA-256 und 512 × 512. Alle 61 bestehenden Runtime-/Premium-Assets unverändert. Beide ursprünglichen Engine-Quellen unverändert gegenüber V2.2.1 (Git/LF-Vergleich für Text-Checkouts). Original-Silber-SVGs exakt gegen Upstream-Git-Blobs geprüft |
| `test-v222-modules.py` | Tatsächliche ES-Module und Assets über lokalen HTTP-Server; alle versionierten Imports einschließlich `moon-material.js`, 38 dekodierte Galeriebilder, keine fehlgeschlagenen Requests/JS-Fehler, identische HA-Konfiguration baut weder Glasscheibe noch Kompass neu auf |
| `test-v222.py` — Chromium **und** WebKit | Sieben Profile je Engine; verfügbare Fläche mit Sidebar/App-Kopfbereich, sieben Instrumente, Seitenüberlauf, echte Sonnen-/Mondzeiten-Bounds, unverzerrte Astronomie, Drawer ohne Reflow/Engine-Neuaufbau, Offenbleiben bei HA-Updates und `setConfig`, Animation und Original-Chevron, vier synchronisierte Icon-Größen, Mondphasen ohne Höhenänderung, bemalte Glasfläche in jedem Instrument, Wischen über Sonne & Mond, Renderer-Cleanup, sichere Standard-Effektzuordnung bei ungültigem JSON, getrenntes Licht, laufend aktualisierte AIC-Diagnosen und Offline-Unterdrückung/Wiederkehr |
| `test-v221.py` | Beide Renderer, 64 Ansichts-/Breitenkombinationen, globale AUS-Funktion, Standbilder, Wischen, Speicherung/Reset, Ressourcenwechsel und unabhängige pausierende Living-Vorschau |
| `test-views.py` | 35 bestehende Ansichts-/Breitenkombinationen, Navigation, keine Überbreite, gemeinsamer Kompass, Details/Zurück, Speicherung und Dichte |
| `test-v203.py` | Zehn responsive Geometrien, voller nativer SVG-Plot ohne Verzerrung, Diagnosen, Solar-Schwellen, begrenzte Statusaktualisierung, Mond-Overlay und 16 Icon-Aktionen |
| `test-aie.py` | AIC/Journal, Zeitraumauswahl, Neben-Icon-Analyse, Pause/Filter, Parameter/Reset, Zuordnungen, 38 Galerie-Icons und Auswahl, Wetterfälle und sieben Breiten |
| `test-v220.py` | Living-Physik-Szenen, Regen/Schnee/Frost, Wischen/Klar, unabhängiger Prototyp mit Presets/Reglern, reduzierte Bewegung und vier Breiten |
| `test-browser.py` | Wind-Animation mit Zwischenframes und unveränderten HA-Updates, vierfarbige Nadel, Grundbedienung, 360…1280 px, Frost/Wischen und Effekte AUS |
| `test-compass-layout.py` | Drei Kompassgrößen, unveränderte Historiengeometrie nach abgeschlossener Größenanpassung, bestehendes SVG/Animation, Detailnavigation und gespeicherte Größe |
| `test-v222-compass.py` | 359°→1° und 1°→359° über den kürzesten Weg, Reports im Acht-Sekunden-Abstand, unveränderte Winkelgeschwindigkeit bei fremdem HA-Update während der Bewegung, stabiles DOM, Grau/Blau/Rot/Violett, Disconnect/Reattach mit bereinigten Frames und Reduced Motion |

Die vorher vorhandenen Browsertests wurden auf portable Browserpfade und die tatsächliche Drawer-Bedienung angepasst. Die ursprünglichen Verhaltensprüfungen bleiben erhalten. Die Größenprüfung wartet auf den tatsächlichen ResizeObserver-Abschluss statt eine vorangegangene Mehrspaltengeometrie zu messen. Die neue gemeinsame Größensteuerung bündelt Observer-Schreibzugriffe in einen nachfolgenden Animationsframe; die WebKit-Meldung über nicht zugestellte ResizeObserver-Benachrichtigungen tritt im finalen Lauf nicht mehr auf.

## Reale Eingangswerte als Regression

Die vom Eigentümer angegebenen 4,6 °C, 97 %, 4,16 °C Taupunkt, 0,44 K Abstand, näherungsweise 4,2 °C Feuchttemperatur, 0 km/h Wind/Böe, 0,8 mm Zähler, aktives Feuchtesignal, 0 lx, UV 0, Sonnenhöhe −4,81° und 1034,4 hPa werden von den tatsächlich geladenen Package-Templates verarbeitet. Alle elf meteorologischen Eingänge sind gültig; unvollständige Historien werden nicht erfunden. Hohes Kondensationspotenzial und Tau-Indiz entstehen vor fertigem Wind-/Regenfenster; Nebelverdacht folgt erst der echten vorhandenen Persistenz.

Das ist eine Regression der bereitgestellten Werte in der Jinja-Nachbildung, keine erneute Messung an der Station. Der separate Bericht über die reale persönliche PKG V2.1.1 wurde nicht als von uns durchgeführter Gerätetest verbucht.

## Profile und Screenshots

| Browser-Viewport | Simulierte HA-Sidebar | Nutzbare Kartenbreite | Verhalten |
| --- | --- | --- | --- |
| 1440 × 900 | 256 px | 1168 px | Querformat, alle sieben Instrumente vollständig |
| 1180 × 820 | 56 px | 1108 px | iPad-Querformatprofil, vollständig |
| 1024 × 768 | 56 px | 952 px | iPad-Querformatprofil, einschließlich aller Mondzeiten |
| 1024 × 768 | 256 px | 752 px | Zusätzliche Sidebar, vollständig und ohne Wortzerlegung der Instrumententitel |
| 820 × 1180 | 56 px | 748 px | Eigenständige Hochformat-Komposition |
| 390 × 844 | 0 px | 374 px | Smartphone, regulärer vertikaler Fluss |
| 320 × 640 | 0 px | 304 px | Schmales Smartphone, keine horizontale Seitenüberbreite |

Für alle Profile wurde ein 56-px-App-Kopfbereich berücksichtigt. Die verfügbaren Höhen werden nicht aus einer Gerätekennung oder bloß der Bildschirmbreite abgeleitet. Ist eine Fläche für die tatsächlichen Mindestinhalte zu klein, bleibt normaler Scrollfluss möglich, statt Beschriftungen unlesbar zu verkleinern oder Inhalte abzuschneiden.

Das Vorschauarchiv enthält tatsächliche Chromium-/WebKit-Screenshots mit geschlossenem/offenem Drawer, Mond-Overlay sowie Classic-/Living-Nebel und die gemessenen Rechtecke als JSON. Die Referenz aus `docs/V2.2.2-MATERIAL-SOURCE.md` wurde vollständig gelesen; ihr originales Fensterbild wurde blob-verifiziert und visuell geprüft. Keine illustrative Astronomie aus dem Bild wurde in die Berechnung übernommen.

## Auslieferungsprüfung und Grenzen

Der Build erzeugt die vollständige aktuelle Installation, kommentierte Karten-YAML, allgemeine PKG mit unterstrichener Versionsnummer, Offline-Demo, Testbericht, Vorschauen sowie interne/externe SHA-256-Manifeste. ZIP-CRC und alle verpackten Bytes werden erneut geprüft. Die 38 Golden Masters verbleiben im Repository und im separat gesicherten vollständigen V2.2.1-Rückfallstand; sie werden nicht unnötig in das HA-www-Laufzeitverzeichnis kopiert. Kein Main-Merge, kein Force-Push und keine Release-Veröffentlichung.

**Nachtrag persönliche PKG:** Die bereitgestellte V2.1.1 wurde inzwischen separat auf V2.2.2 aktualisiert. 24 bestehende Template-Unique-IDs, zehn tatsächliche Rohquellen und 36 Helfer-Schlüssel bleiben erhalten. Sieben zusätzliche lokale Prüfblöcke sind bestanden: sämtliche YAML-/Jinja-Ausdrücke einschließlich Initialisierung, beide vollständigen bestehenden Package-/Heartbeat-Suites mit persönlichen Zuordnungen, ursprüngliches Gerätepräfix einschließlich unveränderter Binärberichte, Ausschluss fremder/wiederhergestellter/unverfügbarer/zukünftiger Reports, Übernahme bereits vorhandener 90/450-Sekunden-Grenzen ohne Rücksetzen, drei alte Diagnoseattribute und der Vergleich aller übrigen Templates mit der allgemeinen V2.2.2. Der Regenzähler ist als YAML-Datenstruktur identisch zur übergebenen Vorlage. Private YAML, Quelldatei, Migrationscode und detaillierte Prüfergebnisse bleiben ausschließlich lokal im ignorierten Auslieferungsverzeichnis; keine persönliche Zuordnung wurde veröffentlicht. Diese sieben Prüfblöcke kommen zu den unverändert dokumentierten 33 öffentlichen Prüfungen hinzu und sind kein realer HA-Restore-State-Test.

**Nicht durchgeführt:** Echte HA-Core-Konfigurations-/Scheduler-/Recorder-/Entity-Registry-/Restore-State-Prüfung, echter Funk-Ausfall/Wiederkehr an der Station, reale iPad-/Safari-/Companion-App-Abnahme, Android und iOS sowie Messung von GPU-/Akkuleistung. WebKit unter Windows ist zusätzliche Browser-Evidenz, kein realer Safari-/iPad-Nachweis. Öffentliche DEV-Sicherung ist keine als abgenommen erklärte Produktfreigabe.
