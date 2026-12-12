"""Document the owner-stopped state; do not run tests or modify runtime/CI."""
import json, subprocess
from pathlib import Path

base = Path(__file__).resolve().parent
repo = base / 'repo'
e = base / 'evidence'
summary = json.loads((e / 'qa-summary.json').read_bytes())
stop = json.loads((e / 'owner-stop-final.json').read_bytes())
assert stop['completed_cases'] == 9 and stop['last_result']['passed'] == 262
assert summary['verification_matrix_B']['current'] is None

text = r'''# Weather Station Premium · V3.7.13 DEV · vollständiger Stand für Claude

**Christian Köhler — ursprünglicher Schöpfer und Projektgründer.**

Stand: 12.12.2026, nach Christians Stoppanweisung. Grundlage: `docs/CODEX-AUFTRAG-WEBKIT-V3.7.12.md`, `develop/v3.7`, Commit `66fd1b504633722d59afeba54b5a7fb0aec4b1b7` (nur Auftragsdokumentation; Produktcode wie `de327b0`). **Uncommitteter, nicht freigegebener Arbeitsstand; keine abgeschlossene Entwicklungsauslieferung.**

## Verbindlicher Übergabestatus

Christians letzte Anweisung lautet: „Stoppen einfach nach der nächsten Runde und dokumentiere den gesamten stand damit Claude einmal einen vollständigen Bericht hat“. Die damals laufende Suite `b-wsl-webkit2388-layout` wurde vollständig beendet: **262/271**, neun Feder-Zeitprüfungen rot. Danach wurde kein weiterer Matrixfall gestartet. Neun von 18 geplanten Fällen des zweiten Durchgangs sind beendet; neun wurden auf Betreiberwunsch nicht ausgeführt. Seit der Stoppanweisung wurden Runtime und CI nicht weiter verändert; ergänzt wurden ausschließlich Dokumentation und private Prüfunterlagen.

**Wichtige Korrektur gegenüber Zwischenmeldungen:** Der aktuelle lokale Kandidat B enthält zusätzlich zu den beiden beauftragten Layoutkorrekturen eine Änderung der Karussell-Zeitnachführung (`0,25 s → 1 s` pro Frame). Sie ist **nicht freigegeben**, nicht durch einen vollständig grünen Gesamtlauf abgesichert und bleibt als offener Reviewpunkt erhalten. Die Aussage „Mechanik unverändert“ gilt für Kandidat A; sie beschreibt Kandidat B nicht vollständig. Federkonstanten und Integrationsschritte bleiben in B gleich, das Verhalten bei langen Frames ändert sich jedoch. Es wurde nach dem Stopp weder still auf A zurückgebaut noch B als fertige Lösung ausgegeben.

Kein Commit, Push, neuer Branch, Tag, Release oder CI-Start. Nichts ist gestaged. Die ursprüngliche Arbeitskopie auf `feature/v1.3-premium-redesign` wurde durch diese Untersuchung nicht verändert. Alle Änderungen liegen in einer getrennten, abgetrennten Arbeitskopie; es gibt keinen neuen Quellcommit, den Claude remote auschecken könnte. Die früher erwogene Festschreibung auf Playwright 1.65.3/WebKit 2388 wurde nach der letzten Stopp-/Dokumentationsanweisung **nicht umgesetzt**. `frontend/tests/requirements.txt` enthält weiterhin `playwright>=1.50,<2`; der Workflow unterscheidet sich bisher ausschließlich durch Versions-/Artefaktmarker 3.7.13.

## Arbeitskopien und unverwechselbare Patchstände

Lokale Basis: `C:/Git/Work/Temp/wsp-webkit-3713/`.

| Zweck | Pfad relativ zur lokalen Basis | Stand |
|---|---|---|
| Authoring-Repository | `repo/` | detached HEAD `66fd1b5`, aktueller Kandidat B, uncommittet |
| Vollständige Rohbelege | `evidence/` | Original-JSONs, Konsolen, Abbrüche, Aufrufmetadaten |
| Kandidat A, aufbewahrte Dateien | `candidate-A/` | `aie.js`, Runtime-Manifest und damalige Demo; kein vollständiger Git-Checkout |
| Kandidat A, vollständiger verwalteter Dateiabdruck | `evidence/source-snapshot-candidate-A.json` | 296 Dateien mit Bytes und SHA-256 |
| Kandidat B, aktueller Dateiabdruck | `evidence/source-snapshot.json` | 296 Dateien mit Bytes und SHA-256 |
| Review-Diff | `WSP-V3.7.13-DEV-REVIEW.patch` | gesamter lokaler Diff einschließlich dieses Berichts |
| Übergabearchiv | `Weather-Station-Premium-V3.7.13-DEV-Review.zip` | Dokumentation, Diff, ausgewählte Originalbelege und Vorschauen; **kein Installations-ZIP** |
| Ältere Eingrenzung | `../wsp-webkit-3712/evidence/V3.7.12-WEBKIT-DIAGNOSE.md` | Engine-Vergleich, ursprüngliche Fehlerzustände und CI-Nachweise |

WSL-Prüfkopie: Ubuntu 24.04, `/var/tmp/wsp-webkit-3713/repo`; B-Payload identisch. Native Windows-Tests wurden direkt mit Windows-Python/Browsern ausgeführt, nicht über WSL. Git wurde mit `core.autocrlf=false` verwendet. Die Kandidatenarchive sind keine Rekonstruktion oder Ersetzung des geschützten V1.2.0-Rollbackstands.

| Kennung | Kandidat A: Füllhöhe + FLIP | Kandidat B: A + Zeitnachführung |
|---|---|---|
| SHA-256 des verwalteten Payload-Dateiverzeichnisses | `78fe162e81b17d01fe949380888663dc769c1da34bb3bd4c17f76d4d03616602` | `b1c41c6b6fd270200a877a358ee17e7b85538b678a0561d32a45984652de9304` |
| AIE-SHA-256 | `dc55d696f9b6759ad372fdf79ed441de4364480eb19aa6ab8f7b977592a4411a` | `74413aff735c81d5455286a2404ad2724642cd20955c92b33fb0b437da6667fd` |
| AIE-Bytes | 83.055 | 83.193 |
| Zusätzliche funktionale AIE-Gate-Paare | 1 | 2 |

Der Payload-Hash ist SHA-256 über `json.dumps(files, sort_keys=True, separators=(',', ':'))`; jeder Dateieintrag enthält SHA-256 und Bytes. Er bezeichnet die verwalteten 296 Installationsdateien, nicht den Git-Commit oder sämtliche Dokumente. Frühere A-Ergebnisse sind keine QA-Bestätigung von B.

## Ursache 1: One-Pager-Füllhöhe

Die Eingrenzung vergleicht V3.7.5 (`f58fad7`) und V3.7.12 zur identischen eingefrorenen Uhrzeit. Beide zeigen den Höhenfehler mit WebKit 2405; mit 2388 bleiben die gezielten Rückkehrpfade stabil. Eine zusätzliche Gegenprobe hält Playwright 1.66.0 und native Timer gleich und wechselt ausschließlich die WebKit-Datei. Der Engine-Sprung ist auch in den heruntergeladenen CI-Protokollen belegt: [V3.7.5, Lauf 48633397208](https://github.com/TheDaimos/EcoWitt_WS90_WeatherStation_Pub/actions/runs/48633397208) verwendete 2388; [V3.7.11, Lauf 48951800214](https://github.com/TheDaimos/EcoWitt_WS90_WeatherStation_Pub/actions/runs/48951800214) verwendete 2405. Das Originalartefakt des roten Laufs enthält **16** Befunde (15 Rückkehr, ein Karussell), nicht die anfangs übermittelten 17. Ein Bisect nur über Produktcommits hätte diesen Engine-Wechsel nicht eingegrenzt.

`_returnOverview()` in `frontend/weather-station-premium.js` setzt den Sky-Cache zurück. `_updateSky()` ersetzt daraufhin über `_setSkyMarkup()` das SVG. Unmittelbar dabei fällt die automatische Kachelhöhe von 413 auf 313,0625 px, während `--one-top:413px`, `grid-template-rows:413px 413px`, `oneFit=true`, ViewBox und SVG-Höhe unverändert bleiben. Die vorhandenen Grid-/Flex-Regeln in `frontend/station-controls.js` verwenden `.grid{display:contents}` und automatische Stretch-Höhen. Diese Funktionen und Regeln bestanden bereits in V3.7.5.

Der Fit-Schalter pendelt nicht; die rund 100 px Differenz ist keine bloße Subpixel-Rundung. Bei unveränderter äußerer Geometrie schreibt die Anpassung ihre gleichen Variablen anschließend nicht neu. Damit bleibt die verlorene Füllhöhe nach der Rückkehr bestehen. Es gibt keinen Nachweis für eine Hysterese- oder ResizeObserver-Schleife. Die Messung grenzt eine Layout-/Invalidierungsregression dieses WebKit-Grid-/Flex-Pfads ein; ein bestimmter interner WebKit-Quellcommit ist nicht identifiziert.

In A und B lokal angewandte Korrektur: ausschließlich in `frontend/glass-window.js` im bereits positiv entschiedenen Fit-Modus die volle Grid-Flächenhöhe festlegen:

```css
.overview[data-preset=one_pager][data-one-fit=true]>.sky-panel,
.overview[data-preset=one_pager][data-one-fit=true]>.grid>.panel{height:100%}
```

Die vorhandene `border-box`-Regel berücksichtigt Rahmen und Padding. Keine Änderung an Fit-Entscheidung, Hysterese oder Ephemeris. Alle vollständig abgeschlossenen A/B-Layoutläufe mit dieser Korrektur bestehen die Rückkehrkriterien einschließlich der absichtlichen 1-px-Negativkontrolle.

## Ursache 2: abgeschlossene Karussell-FLIP-Animation

Ein atomarer lokaler Fehlerzustand in WebKit 2405 zeigt trotz beendeter Bewegung einen weiterhin wirksamen Transform in `getComputedStyle()` und den tatsächlichen Knopfrechtecken:

| Messung | Wert |
|---|---:|
| FLIP-Dauer / `currentTime` | 240 ms / 1299 ms |
| `playState` / `fill` / `progress` | `finished` / `none` / `null` |
| Restverschiebung X | 50,464867 px |
| Tatsächliche Überlappung | 48,464844 px |

Inline-Styles enthalten keinen Transform; `cut:[]` und `lines:0` schließen für diesen aufgezeichneten Zustand abgeschnittene Namen oder zu viele Zeilen aus. Betroffen ist `reconcileWeatherIcons()` in `frontend/aie.js`, bereits in V3.7.5 vorhanden. Die konkrete Geometrie des alten CI-1440-Befunds fehlt; die Zuordnung zum lokal gemessenen Fehlertyp ist eine durch Fehlerbild und Regressionsergebnisse gestützte Schlussfolgerung.

In A und B lokal angewandt: nur die jeweilige abgeschlossene FLIP-Umsortieranimation über `animation?.finished.then(()=>animation.cancel(),()=>{})` ausdrücklich entfernen. Dauer 240 ms, Easing und Wetterwortlogik bleiben erhalten. Alle vollständig abgeschlossenen A/B-Layoutläufe bestehen `carousel-titles-complete-*`; das ist getrennt von den weiter roten Feder-Zeitkriterien zu bewerten.

## Mondfenster-Timeout: nicht eindeutig reproduziert

Der originale Mondfenster-/Glasknopf-Ablauf wurde extern mit Beobachter-, Schreib- und Heartbeat-Zählern geprüft; dafür wurde keine Repository-Prüfung verändert. V3.7.12 plus Höhen-CSS, WebKit 2405, feste Uhr 12.12.2026 12:00 UTC: **30/30**, keine Seitenfehler, nur zwei Solar-Beobachter-Aufrufe, alle Glasknopf-Klicks erfolgreich. V3.7.10 mit rAF: ebenfalls **30/30**, keine Seitenfehler, ebenfalls zwei Solar-Beobachter-Aufrufe. Es liefen bis zu 48 Kartenaktualisierungen und 290 Heartbeats je aufgezeichnetem Ablauf weiter; Glasknopf-Klicks dauerten 1,74–3,33 s.

Eine Microtask-Endlosschleife in `syncSolarPhase` ist damit nicht bestätigt. Die vorhandene Gleichheitsprüfung beendet selbst ausgelöste Folgebeobachtungen. `syncSolarPhase`, Sprachregeln und `weather-words.js` wurden nicht geändert. Sämtliche abgeschlossenen Browser-Suiten bestehen `solar-dawn`. Sämtliche vollständig abgeschlossenen Layoutläufe bestehen die Mondfenster-/Augenprüfungen. Der einmalige ursprüngliche Timeout bleibt ohne bewiesene Ursache offen; es gibt dafür keinen separaten Produktfix.

Der spätere B-Abbruch beim **Geminiden-Himmelsereignisknopf** ist ein anderer Klickpfad und beweist keine Mondfenster- oder Solar-Schleife. Die neuen Lade-/Bootstrap-Abbrüche sind ebenfalls nicht ohne Nachweis darauf zurückzuführen.

## Feder-Zeitbefund und nicht freigegebener Kandidat B

Kandidat A, Windows nativ, WebKit 2405, 1920 px: `carousel-spring-settles-1920` meldet **3486 ms**, `left:1`, letzte aktive Opazitätsbewegung bei 3486 ms. Dieser Befund ist nicht ausschließlich WSL-spezifisch. Der bestehende Grenzwert bleibt **3000 ms**. Die ursprünglich gemessenen Windows-600-px-Proben mit WebKit 2388 bestehen dagegen dreimal alle fünf Kriterien: **15/15**, Federwartezeit 1257–1813 ms. Dies ist ein gezielter Plattformbefund und ersetzt keinen vollständigen 271er-Lauf.

Die zusätzliche native 1920-px-Aufzeichnung unter 2405 zeigt nur fünf Feder-Frames in 1,96–2,92 s, mit Abständen bis 771 ms. Die bisherige Kappung `Math.min(.25, …)` verwirft vergangene Zeit oberhalb 250 ms. Die Bewegung kann dadurch gegenüber der tatsächlichen Zeit zurückfallen. Die bisherige FLIP-Funktion zeigt denselben Zeitbefund (14/15 gezielte Kriterien); außerhalb der Ausführungs-Sandbox bleibt er ebenfalls bestehen (13/15, Frame-Abstände bis 843 ms). Damit ist er weder dem neuen FLIP-`cancel()` noch allein WSL oder der Sandbox zuzuordnen. Das ist keine vollständige Erklärung aller Zeitverluste oder späteren Ladeabbrüche.

Kandidat B wurde danach lokal angewandt: in `carouselSpring()` maximal 1 s vergangene Zeit in denselben 240-Hz-Teilschritten nachholen. Federwerte, Dämpfung, Ziel, Anfangsschritt, Ruhebedingungen und reduzierte Bewegung bleiben erhalten; die ursprüngliche Kompassdatei bleibt unverändert. **Diese Änderung verändert die Zeitnachführung und ist zusätzlich zu A zu beurteilen.** 48 Vergleiche der tatsächlichen Integratorfunktion bei normalen Frame-Abständen bis 250 ms sind bitgleich; zwölf Langframe-Fälle sind stabil. Der gezielte native 1920-px-Browservergleich besteht **15/15**, Federwartezeit 1456–2064 ms. Dies begründet keine pauschale Freigabe von B: drei native Gesamtläufe brechen später ab, und der letzte WSL-Lauf hat neun Zeitfehler.

| Gezielte Probe | Plattform | Ergebnis | Federwartezeit / Grenze |
|---|---|---|---|
| 2388, 600 px, A-FLIP, zusätzliche feste Playwright-Uhr | WSL | 15/15 | 1428–2832 ms |
| 2388, 600 px, bisherige FLIP-Funktion, dieselbe Uhr | WSL | 15/15 | 2575–2933 ms |
| 2388, 600 px, A-FLIP, Date-only/native Timer | WSL | 9/15 | 3043–3254 ms, Bewegung aktiv |
| 2388, 600 px, bisherige FLIP-Funktion, Date-only/native Timer | WSL | 9/15 | 3269–3398 ms, Bewegung aktiv |
| 2388, 600 px, A-FLIP, originale Uhrkonfiguration | Windows nativ | 15/15 | 1257–1813 ms |
| 2405, 1920 px, A-FLIP, originale Uhrkonfiguration | Windows nativ | 13/15 | 2887/3235/3368 ms |
| 2405, 1920 px, A-FLIP, außerhalb Sandbox | Windows nativ | 13/15 | 2741/3107/3632 ms |
| 2405, 1920 px, bisherige FLIP-Funktion | Windows nativ | 14/15 | 2810/3374/2687 ms |
| 2405, 1920 px, 1-s-Kappung als Probe | Windows nativ | 15/15 | 1456–2064 ms |
| Tatsächliche Integratorfunktion, normale Frames | Node | 48/48 bitgleich | A gegenüber B |
| Tatsächliche Integratorfunktion, lange Frames | Node | 12 stabile Fälle | kein Ersatz für Browser-QA |

Die Worte „native Timer“ in den WSL-Proben bezeichnen Browser-Timer ohne Clock-Emulation, nicht eine native Windows-Ausführung. Timerdiagnosen zeigen auch bis zu 942 beziehungsweise 1010 ms Zusatzverzug bei 50-/200-ms-Timern. Die Läufe wurden nacheinander ausgeführt. Eine spätere reine Prozessinventur fand keine verwaisten WebKit-Prozesse; das ist kein Beweis einer allgemeinen Umgebungserklärung.

## Vollständige Layout-/Browser-Laufliste

`layout` = `tools/test-v351-layout.py`, erwartet 271; `browser` = `tools/test-v350-browser.py`, erwartet 184. „Abbruch, N erfasst“ bedeutet **kein** vollständiges oder bestandenes Suite-Ergebnis. Bei den drei nativen B-Layoutabbrüchen sind alle erfassten Kriterien grün; die Restprüfungen wurden nicht erreicht. Ein roter vollständiger Lauf bleibt rot, auch wenn `left:0` meldet, dass die Bewegung bei der verspäteten letzten Abfrage bereits beendet war.

Playwright 1.65.3 liefert WebKit **2388**; Playwright 1.66.0 liefert WebKit **2405** und Chromium **1259 / 160.0.8195.19**. Beide WebKit-Pakete zeigen den Versionsnamen 27.2; entscheidend ist die Revision. Native Windows-Umgebung: Python 3.12.10 / Node 24.20.0. WSL: Ubuntu 24.04 / Python 3.12 / Node 24.24.0. Die frühere CI lief auf Ubuntu 26.04, nicht dieser lokalen WSL-Plattform.

„Zusatz-Uhr 12:00 UTC“ bezeichnet die externe Date-Fixierung für alle Layoutseiten am 12.12.2026; Timer laufen weiter. „original“ bedeutet keine zusätzliche Clock: nur die Original-Rückkehrtests frieren Date selbst ein, Browser-Solarprüfungen verwenden ihre eigenen Referenzzeiten. Kein B-Lauf verwendete die zusätzliche Clock.

'''
text += (e / 'qa-table.md').read_text(encoding='utf-8')
text += r'''

Besondere Abbrüche und Korrekturen:

- **A, erster Windows-2388-Layoutlauf:** bei Seite 50 durch Nutzungs-/Sitzungsunterbrechung beendet, kein finales Ergebnis. Der nächste A-Lauf bricht auf der dritten Seite an `Page.goto` nach 30000 ms ab; 14 Kriterien erfasst. Kein nachträglicher 271/271-Anspruch.
- **B, Windows 2388:** Seite 21, `Page.goto`, 30000 ms; 114/114 bis dahin erfasste Kriterien bestanden.
- **B, Windows 2405:** Seite 52, Zeile 211, Klick auf `[data-sky-badge]` (Geminiden), 8000 ms; 242/242 erfasste Kriterien bestanden, einschließlich aller Karussell-/Rückkehrkriterien. Das Log meldet sichtbar/aktiv/stabil, Scrollen beendet, dann Abbruch bei „performing click action“. Kein Beweis einer Solar-Microtask-Schleife.
- **B, Windows Chromium:** Seite 26, Zeile 77/Seitenhelfer Zeile 30, `wait_for_function` auf Übersicht nach 60000 ms; 136/136 erfasste Kriterien bestanden. Kein finaler Browserzustand, der die Ursache erklärt.
- Die extern erfassten JavaScript-Seitenfehlerlisten dieser B-Abbrüche sind leer. Das beweist keine Fehlerfreiheit einer nicht abgeschlossenen Suite. Später in den privaten Launcher eingefügte Fehlerzustands-Aufzeichnungen waren nicht rückwirkend in diesen bereits laufenden Prozessen aktiv; es wird kein fehlender Snapshot erfunden.
- **A, erster nativer 2388-Browsertest:** nach 102 Kriterien wegen fehlendem PyYAML abgebrochen. Nach Installation der unveränderten QA-Abhängigkeiten: 184/184. Dies ist eine korrigierte Testumgebung, keine Teständerung.
- **Private Startebene:** Der zunächst ergänzte Windows-UTF-8-Neustart per `os.execv` gab Kindprozessfehler fälschlich als Prozesscode 0 zurück. Deshalb ist `native-matrix.json` allein kein belastbarer Erfolgsnachweis. Maßgeblich sind innere Aufrufmetadaten und Originalergebnisse; die Rohdatei bleibt erhalten, ergänzt um `native-matrix-reconciled.json`. Der Starter verwendet jetzt `subprocess.run(...).returncode`; eine absichtlich fehlschlagende Negativprobe liefert korrekt Code 1. B verwendet den korrigierten Starter.

## Letzte abgeschlossene Runde und tatsächlicher Stopp

`b-wsl-webkit2388-layout`: Kandidat B, Playwright 1.65.3 / WebKit 2388, originale Uhrkonfiguration, 57 Seiten, Laufzeit 1005,03 s; **262/271**, Exitcode 1, `no-page-errors:true`. Alle Rückkehr-, Titelvollständigkeits-, Mondfenster- und Glasmaskenprüfungen bestehen. Ausschließlich folgende neun Federprüfungen sind rot:

| Breite | `ms` | `left` | Letzte aktive Bewegung laut Originaldiagnose |
|---:|---:|---:|---|
| 1920 | 3346 | 0 | 2340 ms: opacity |
| 1440 | 3514 | 0 | 2511 ms: opacity |
| 1194 | 3950 | 0 | 2809 ms: opacity |
| 1024 | 3031 | 7 | 3031 ms: opacity × 7 |
| 834 | 3641 | 0 | 2604 ms: opacity |
| 768 | 3045 | 7 | 3045 ms: opacity × 7 |
| 600 | 3003 | 5 | 3003 ms: opacity × 5 |
| 390 | 3680 | 0 | 2638 ms: opacity × 5 |
| 360 | 3060 | 0 | 2095 ms: opacity × 5 |

Belege: `evidence/b-wsl-webkit2388-layout/{invocation.json,console.log,suite-artifacts/layout-v351.json}`. Die Zahl der roten Zeitkriterien schwankt zwischen den erhaltenen A/B-Läufen; daraus folgt kein gesicherter kausaler Nachweis, dass B sie verbessert oder verschlechtert. B hat das Gesamtziel jedenfalls nicht erreicht.

Der bereits gestartete private Controller kannte die neue Stoppanweisung noch nicht. Um genau nach dem laufenden Kindprozess und vor dem nächsten `Popen` zu stoppen, wurde ausschließlich seine private Snapshot-Steuerdatei vorübergehend umbenannt. Die laufende Suite hatte ihren Snapshot bereits geladen. Nach dem gesicherten Suite-Ergebnis beendet der Controller die nächste Quellenprüfung mit `FileNotFoundError`; dies ist **absichtliche Stoppsteuerung, kein zusätzlicher Produktfehler**. Nach seinem Ende wurde die Snapshot-Datei unverändert zurückbenannt. `owner-stop-final.json` dokumentiert diesen Ablauf. Der Controller auf Disk hat außerdem eine Startsperre, solange `remaining_matrix_cases_authorized=false` gilt.

Nicht ausgeführt und ohne Ergebnis: B unter WSL mit WebKit 2405 und Chromium (Layout), alle drei B-WSL-Browser-Suiten, B-WSL-Worttest und Gate, unabhängige portable Demo-Prüfung sowie zusätzliche Rückkehr-Vorschauen. Diese neun Fälle werden ohne neue Betreiberanweisung nicht gestartet.

## Worttest und Gate: alle Versuche erhalten

| Kandidat | Plattform | Suite / Versuch | Ergebnis | Einordnung |
|---|---|---|---|---|
| A | WSL | `node tools/test-v372-words.mjs` | 36/36 | Originaltest, zusätzlich im Quick-Gate protokolliert |
| A | Windows nativ | Worttest `native-words` | 36/36 | Originaltest |
| B | Windows nativ | Worttest `b-windows-words` | 36/36 | Originaltest |
| A | WSL | `quick-gate` | 11/12 Gruppen | ausschließlich `dra-remote` rot |
| A | Windows nativ | `native-quick-gate` | Initialisierung abgebrochen | CLI-Tokenzugriff unter Sandbox fehlgeschlagen; kein Gate ausgeführt |
| A | Windows nativ | `native-quick-gate-r2` | 10/11 erfasste Gruppen | `dra-consumer` scheitert an langem Backup-Pfad; Remote-Gruppe nicht erreicht |
| A | Windows nativ | `native-quick-gate-r3` | 10/11 erfasste Gruppen | geerbtes `TMPDIR` übersteuert verkürzte `TMP`/`TEMP`; gleicher Pfadfehler |
| A | Windows nativ | `native-quick-gate-r4` | 11/12 Gruppen | langpfadfähige Prozess-Temp-Wurzel; ausschließlich `dra-remote` rot |
| B | Windows nativ | `b-windows-quick-gate` | 11/12 Gruppen | ausschließlich `dra-remote` rot |
| B | WSL | Worttest / Quick-Gate | nicht ausgeführt | Betreiberstopp |

Gate-Aufruf überall: `WSP_QA=quick WSP_BEFORE=de327b0 python -B tools/test-v350.py`. Erhaltung/exakte Paare und Node-Suiten bestehen in den vollständig erreichten Gruppen. Die DRA-Verbraucherprüfung installiert, sichert und restauriert den echten Payload in **isolierten synthetischen Testverzeichnissen**, nicht einer echten HA-Installation. Unter Windows überschreiten Backup-Pfade die gewöhnliche MAX_PATH-Grenze. Mit ausschließlich prozesslokalen `TMPDIR`/`TEMP`/`TMP` auf `\\?\C:\Git\q` besteht der unveränderte Verbraucher-Test. Keine Registry-/Systemeinstellung oder DRA-Quelldatei wurde dafür geändert.

Das erfolgreiche Abrufen des vorhandenen GitHub-CLI-Tokens erforderte einen freigegebenen Prozess außerhalb des verwalteten Sandbox-Kontexts. Kein Token wurde protokolliert oder in Dateien gespeichert. Die fehlgeschlagene initiale Authentifizierung ist kein Repository-Berechtigungsnachweis.

`dra-remote` scheitert am tatsächlichen Bytevergleich von lokalem `build_info.py` (3.7.13) gegen den zu diesem Zeitpunkt veröffentlichten Stand (3.7.12). Ein unveröffentlichter Payload kann diesen Vergleich so nicht erfüllen. Der Check wurde weder übersprungen noch gelockert; **kein grünes Gesamt-Gate**. Nach einem später freigegebenen Commit/Push ist er erneut gegen den tatsächlichen Remote-HEAD auszuführen. Quick überspringt HA gemäß bestehender Definition. Neue vollständige HA-/Effekt-QA, reale HA-/Companion-/Geräteabnahme und vollständige CI fehlen.

## Geänderte Dateien und Gate-Paare

Aktueller Stand: 42 geänderte getrackte Dateien und ein neuer Bericht, null gestagte Dateien. Funktionale Änderungen befinden sich in `frontend/glass-window.js` und `frontend/aie.js` sowie ihren identischen Runtime-Spiegeln. Die weiteren Quelländerungen sind Versions-/Cache-Marker; Manifestwerte wurden nachgeführt. `weather-words.js`, Kompass, Entitäten, Speicheridentitäten, Grafikmaster und PKG bleiben unverändert. Keine neuen YAML-Optionen. `frontend/beispiel.yaml` hat die neue Versionskopfzeile. Root-/Frontend-Changelog enthalten bereits den lokalen B-Zusatz; sie dürfen nicht als erteilte Freigabe gelesen werden.

`tools/v351-exact-pairs.json`, Schlüssel `frontend/aie.js`: von 25 auf 27 Paare. Das 26. Paar (Index 25) ergänzt FLIP-`finished → cancel()`; das 27. Paar (Index 26) ändert die Zeitkappung auf 1 s. Letzteres gehört ausschließlich zu B und ist offen. Im vorhandenen Import-Paar wurden nur die beauftragten Cache-Versionen nachgezogen. Betreiber-CSS benötigt kein Gate-Paar. Ein technisch bestehendes Gate-Paar ersetzt keine Zustimmung zur zusätzlichen Änderung.

```
'''
changed = subprocess.check_output(['git', '-c', 'core.autocrlf=false', 'diff', '--name-only'], cwd=repo).decode().splitlines()
untracked = subprocess.check_output(['git', 'ls-files', '--others', '--exclude-standard'], cwd=repo).decode().splitlines()
text += '\n'.join(changed + untracked) + '\n```\n'
text += r'''

Sämtliche Änderungen in bestehenden Prüfdateien sind byteweise ausschließlich `3.7.12 → 3.7.13`; Kriterien, Erwartungen, Zeitlimits und Negativkontrollen wurden nicht abgeschwächt. Dies ist die im Auftrag ausdrücklich verlangte Versionssynchronisierung. SHA-256 der ausgeführten Layoutdatei: `e355c39c913510d3cdabd461621dce3e6c44e08138c082bec97d76cb023cf656`; Browserdatei: `4d0a20615ae31370b3d240675f708819c862ca285b7eb3ea414bbd2936335bc1`; Gate: `3a6e4c30c28cf10dbc8a1c755214bb854c88004b4651a87a752b987965781468`.

Die abschließende statische Quellenprüfung vergleicht B mit seinem eingefrorenen 296-Dateien-Snapshot, alle 258 Runtime-Manifest-Einträge (Bytes/SHA-256 und Frontend-/Runtime-Parität), unveränderte Wetterwortdatei, Versions-only-Testdiffs und null gestagte Dateien. Der vollständige Review-Diff wird mit `git apply --reverse --check` gegen die Arbeitskopie geprüft. Diese Dokumentations-/Integritätsprüfung startet keine Browser-, Node- oder Gate-Suite. Ihr Ergebnis steht in `evidence/final-source-audit.json`.

## CI-Version und Empfehlung für Claude

Eine feste Version ist sinnvoll, damit eine spätere Dependency-Auflösung die Engine nicht mitten in der Vergleichsreihe austauscht. Für die zuvor gewünschte WebKit-2388-Basis wäre **`playwright==1.65.3`** zu wählen; das würde zugleich dessen Chromium 1255 auswählen. Die hier ausgeführten Chromium-Vergleiche verwenden dagegen **1259** aus 1.66.0. Eine Festschreibung auf 1.65.3 bestätigt daher nicht automatisch dieselbe Chromium-QA. Diese beiden Zuordnungen müssen im nächsten freigegebenen Testplan getrennt stehen. Die Empfehlung ist kein umgesetzt dokumentierter Pin und kein Freibrief, rote Zeitprüfungen zu akzeptieren.

Bei einer späteren Fortsetzung zuerst den uncommitteten B-Diff prüfen und mit Christian klären, ob der kleinere Kandidat A oder die zusätzliche B-Zeitnachführung weiterverfolgt werden soll. Kandidat A ist durch die archivierte AIE-Datei und seinen Snapshot identifizierbar; ein Rückbau müsste Runtime, Manifest, zusätzliches Gate-Paar und B-Changelogtext gemeinsam berücksichtigen. Nichts automatisch aus diesem Bericht anwenden. Lade-/Bootstrap-/Klickabbrüche und die übrigen Zeitbefunde bleiben getrennte offene Fragen. Keine Tests lockern und die aktuelle Matrix nicht selbsttätig fortsetzen.

## Belege und Artefaktgrenzen

`evidence/qa-summary.json` und `qa-table.md` enthalten alle A/B-Browserläufe; `verification-matrix-B.json`, `stop-after-current.json` und `owner-stop-final.json` sichern den Stoppzustand. `moon-comparison.json`, `timing-comparison.json`, `spring-model-comparison.json` und `frame-source-change.json` enthalten die gezielten Beobachtungen und die Herkunft der B-Änderung. Je Lauf liegen Aufrufmetadaten mit Test-/Payload-Hash, echte Konsolen und Originalergebnisse beziehungsweise erfasste Teilresultate bei. Alte, beim Abbruch kopierte fremde JSONs werden über `fresh_json_outputs` ausgeschlossen. Kein übernommener alter QA-JSON gilt als Ergebnis eines neuen Laufs.

`assemble_review.py` sammelt diese Belege nach dem Betreiberstopp ohne weitere Suite. Das Review-ZIP enthält den vollständigen Diff, Bericht, Handoff, ausgewählte Rohbelege und tatsächlich erzeugte Browserbilder. Alle HA-Browserdaten sind simuliert. `previews.html` zeigt die Bilder mit A/B-Laufkennung; Bilder aus A sind keine B-Abnahme. Die frühere Diagnose und ausgewählte atomare Messungen liegen ebenfalls bei. Die externen Reproduktionsskripte sind keine Repository-Teständerungen; absolute lokale Interpreter-/Arbeitsverzeichnisse müssen bei Übernahme angepasst werden. Die auf Disk später ergänzten Diagnosehilfen sind nicht rückwirkend als exakter damals geladener Starter auszugeben; die ausgeführten Testdatei-Hashes und Aufrufmetadaten bleiben maßgeblich.

Die aktuelle Einzeldatei-Demo wurde mit `python frontend/build-demo.py` gebaut (`repo/frontend/demo-standalone.html`), aber der geplante unabhängige portable Browserlauf wurde auf Betreiberwunsch **nicht gestartet**. Es gibt keinen neuen unabhängigen Portable-Nachweis und keine zusätzliche Rückkehr-Vorschau. Der unveränderte offizielle Paketbauer verlangt ein grünes Gesamt-Gate einschließlich Remote-Vergleich. Deshalb gibt es kein verifiziertes 3.7.13-Installations-ZIP. Review-Archiv und Demo sind kein Ersatz dafür. SHA-256 und Bytes von Review-ZIP, Diff, Demo und Bericht stehen außerhalb des Archivs in `SHA256SUMS.json`; das Archiv enthält zusätzlich `FILES.sha256.json` für alle enthaltenen Dateien.

**Übergabe, keine Abschlussfreigabe:** Ursache der beiden ursprünglichen Layoutbefunde eingegrenzt, A lokal umgesetzt und mit getrennt ausgewiesener QA; B zusätzlich lokal vorhanden und nicht freigegeben; Mondfensterverdacht unbestätigt; aktueller Gesamttest nicht grün. Arbeit ist nach der vereinbarten Runde gestoppt. Weitere Codearbeit, Matrixläufe, Pinning, Commit, Push und CI benötigen eine neue Betreiberanweisung beziehungsweise die ausdrücklich verlangte Freigabe.
'''
(repo / 'docs/V3.7.13-WEBKIT-TESTREPORT.md').write_bytes(text.encode('utf-8'))

handoff = repo / 'docs/HANDOFF-CLAUDE-CHATGPT.md'
old = handoff.read_text(encoding='utf-8')
start = old.index('## 2026-12-12 · Codex → Christian / Claude · V3.7.13 DEV')
end = old.index('## 2026-12-12 · Claude → ChatGPT · V3.7.12 DEV', start)
entry = '''## 2026-12-12 · Codex → Christian / Claude · V3.7.13 DEV — auf Betreiberwunsch gestoppt

- Zweigkontext `develop/v3.7`, Ausgang `66fd1b504633722d59afeba54b5a7fb0aec4b1b7` (Produktcode `de327b0`). Abgetrennte lokale Arbeitskopie `C:/Git/Work/Temp/wsp-webkit-3713/repo`; 42 geänderte getrackte Dateien plus neuer Bericht, nichts gestaged. Kein Commit, Push, Branch, Tag, Release oder CI-Lauf; kein neuer Remote-HEAD. Die ursprüngliche Arbeitskopie blieb unangetastet.
- **Letzte Anweisung umgesetzt:** laufende Runde beenden, danach ausschließlich vollständige Dokumentation für Claude. Letzte Suite `b-wsl-webkit2388-layout`: **262/271**, neun Feder-Zeitgrenzen rot; Rückkehr, Titelvollständigkeit und Mondfenster grün. Neun von 18 B-Matrixfällen beendet, neun nicht gestartet. Keine weitere Runtime-/CI-Änderung nach dem Stopp.
- Kandidat A: explizite One-Pager-Füllhöhe in `glass-window.js`, beendete FLIP-Bewegung in `aie.js` mit `cancel()` abgemeldet; ein zusätzliches exaktes Gate-Paar, Runtime-Spiegel/Manifest und Versionsmarker 3.7.13. WSL WebKit 2405 und Chromium je 271/271 mit gleicher zusätzlicher Date-Fixierung; nativ Chromium 271/271, WebKit 2405 270/271 (1920 px, **3486 ms**, Grenze unverändert 3000 ms). WebKit 2388: vollständige WSL-A-Läufe 270/271 und 257/271; native A-Gesamtläufe unterbrochen/abgebrochen. Alle vollständig abgeschlossenen A-Browser-Suiten 184/184 einschließlich `solar-dawn`.
- **Nicht freigegebener Zusatz B liegt weiterhin lokal vor:** bis 1 s statt 0,25 s vergangene Frame-Zeit nachholen, zweites zusätzliches exaktes AIE-Paar, identische Runtime/Manifest. Dies ändert die Zeitnachführung; die frühere Aussage „Mechanik unverändert“ beschreibt B nicht vollständig. Payload `b1c41c6b6fd270200a877a358ee17e7b85538b678a0561d32a45984652de9304`; A-Snapshot `78fe162e…` und A-Dateien sind separat erhalten. Keine stille Rücknahme oder Veröffentlichung von B.
- B nativ: Layoutabbrüche 2388 nach 114 erfassten Kriterien (`goto` 30 s), 2405 nach 242 (Geminiden-Badge-Klick 8 s), Chromium nach 136 (Übersicht 60 s); alle jeweils erfassten Kriterien grün, **keine vollständigen 271er-Ergebnisse**. Alle drei B-Browser-Suiten 184/184 einschließlich `solar-dawn`; Worttest 36/36; Quick-Gate 11/12, Remote-Bytevergleich unveröffentlichter 3.7.13 gegen 3.7.12 rot. B-WSL-Restmatrix, portable Demo-Prüfung und neue Rückkehrbilder nicht ausgeführt.
- Mondfensterverdacht: Original-Microtask-Stand und V3.7.10-rAF-Kontrolle jeweils 30/30, jeweils zwei Solar-Beobachter-Aufrufe bei weiterlaufenden Updates/Heartbeats. Keine bewiesene Schleife; `syncSolarPhase` und Wetterwörter unverändert. Native Lade-/Badge-Abbrüche bleiben getrennt offen.
- CI-Pinning **nicht umgesetzt**: weiterhin `playwright>=1.50,<2`. 1.65.3 liefert WebKit 2388/Chromium 1255; 1.66.0 liefert WebKit 2405/Chromium 1259. B ist nicht vollständig grün. Keine Testkriterien oder Zeitgrenzen gelockert; Testdiffs ausschließlich beauftragte Versionsstrings.
- Vollständige Zahlen, Ursachen, geänderte Dateien, Gate-Paare, Launcher-/Umgebungsfehler, Hashes und offene Punkte: [V3.7.13-WEBKIT-TESTREPORT.md](V3.7.13-WEBKIT-TESTREPORT.md). Private Belege und Review-ZIP unter `C:/Git/Work/Temp/wsp-webkit-3713/`; Review-Archiv ist kein Installations-ZIP. Demo gebaut, unabhängig portable nicht neu geprüft. Keine echte HA-/Geräteabnahme.
- **Für Claude:** zuerst den uncommitteten B-Diff und die getrennten A/B-Nachweise lesen. Keine automatische Matrixfortsetzung, Rücknahme, Pinning oder Veröffentlichung. Weitere Arbeit und Commit/Push/CI erst nach neuer Anweisung beziehungsweise Christians ausdrücklicher Freigabe.

'''
handoff.write_bytes((old[:start] + entry + old[end:]).encode('utf-8'))
print(json.dumps({'report_bytes':len(text.encode('utf-8')),'changed_tracked_files':len(changed),'new_files':untracked,'stopped':True},ensure_ascii=False))
