# Weather Station Premium · Review-Status V3.7.13

**Christian Köhler — ursprünglicher Schöpfer und Projektgründer.**

Dokumentationsbranch `review/v3.7.13-webkit`, Basis `66fd1b5`. **Keine Produktänderung angewandt, kein CI-Lauf gestartet, kein Zugriffsschreibvorgang auf `develop/v3.7`.** Nur das Committen/Pushen dieses Review-Branches ist freigegeben. Claude übernimmt Prüfung, Anwendung und Abschluss.

| Teil | Vorbereiteter Stand | Offen |
|---|---|---|
| One-Pager-Füllhöhe | Hauptdiff fertig, Betreiber-CSS, Runtime/Manifest | Produktprüfung und Freigabe |
| FLIP-`cancel()` | Hauptdiff fertig, ein zusätzliches exaktes Gate-Paar | Produktprüfung und Freigabe |
| Version/Cache/Changelog | Hauptdiff 3.7.13 DEV synchronisiert | kein Installationspaket |
| CI-WebKit-2388-Pin | nur im Hauptdiff: explizit `playwright==1.65.3` im Workflow; Requirements unverändert | nicht ausgeführt; Chromium 1255 statt bisher geprüftem 1259 |
| Mondfenster-Timeout | Verdacht nicht bestätigt, kein Solar-Fix | einmalige Ursache ungeklärt |
| Feder-Zeitnachführung | **NICHT freigegeben**, separat inkrementeller Diff | kein grüner B-Gesamtnachweis; nicht mit Hauptdiff vermischt |
| Tests | Kriterien/Timeouts unverändert; Diff enthält nur verlangte Versionsmarker | keine neue vollständige CI-/HA-/Geräteabnahme |

## Letzte Zahlen je Engine und Plattform

A = Füllhöhe + FLIP, ohne Feder-Zusatz und ohne neuen CI-Pin. B = A + lokaler Feder-Zusatz, ebenfalls ohne neuen CI-Pin. Layout erwartet 271, Browser 184. Ein Abbruch zählt nicht als bestanden. Keine neuen Suiten für diese Review-Ablage gestartet.

| Patchstand | Plattform | Engine (Playwright) | letzter Layoutstand | letzter Browserstand |
|---|---|---|---|---|
| A | Windows nativ | WebKit 2388 (1.65.3) | Abbruch nach 14 Kriterien; davor Unterbrechung Seite 50 ohne Ergebnis | 184/184 nach ergänzter QA-Abhängigkeit |
| A | Windows nativ | WebKit 2405 (1.66.0) | 270/271; 1920-px-Feder 3486 ms | 184/184 |
| A | Windows nativ | Chromium 1259 (1.66.0) | 271/271 | 184/184 |
| A | WSL Ubuntu 24.04 | WebKit 2388 (1.65.3) | 257/271 (originale Uhr); davor 270/271 mit zusätzlicher fixer Date | 184/184 |
| A | WSL Ubuntu 24.04 | WebKit 2405 (1.66.0) | 271/271 mit zusätzlicher fixer Date | 184/184 |
| A | WSL Ubuntu 24.04 | Chromium 1259 (1.66.0) | 271/271 mit zusätzlicher fixer Date | 184/184 |
| B | Windows nativ | WebKit 2388 (1.65.3) | `goto`-Abbruch nach 114/114 erfassten Kriterien | 184/184 |
| B | Windows nativ | WebKit 2405 (1.66.0) | Badge-Klick-Abbruch nach 242/242 erfassten Kriterien | 184/184 |
| B | Windows nativ | Chromium 1259 (1.66.0) | Bootstrap-Abbruch nach 136/136 erfassten Kriterien | 184/184 |
| B | WSL Ubuntu 24.04 | WebKit 2388 (1.65.3) | **262/271**, neun Feder-Zeitfehler, letzte beendete Runde | nicht gestartet |
| B | WSL Ubuntu 24.04 | WebKit 2405 (1.66.0) | nicht gestartet | nicht gestartet |
| B | WSL Ubuntu 24.04 | Chromium 1259 (1.66.0) | nicht gestartet | nicht gestartet |

Alle abgeschlossenen Browserläufe enthalten `solar-dawn`. Worttest A unter WSL/Windows und B unter Windows jeweils **36/36**. Vollständig erreichte Quick-Gates A/WSL, A/Windows und B/Windows jeweils **11/12 Gruppen**, ausschließlich `dra-remote` rot (lokaler unveröffentlichter 3.7.13 gegen veröffentlichten 3.7.12). Frühere Einrichtungs-/Pfadabbrüche sind im vollständigen Bericht erhalten. B-Matrix nach neun von 18 geplanten Fällen gestoppt; keine Fortsetzung und keine Zeitgrenzenänderung. B ist nicht vollständig grün.

Die neue Kombination Hauptpatch + CI-Pin wurde **nicht** ausgeführt; A-Ergebnisse sind keine QA-Bestätigung dieses CI-Installationsstands. Der Hauptpatch ist technisch zur Review vorbereitet, keine erteilte Anwendungs-/Veröffentlichungsfreigabe. Die zusätzliche Federänderung bleibt ausdrücklich nicht freigegeben.

## Dateien und Integrität

- [Vollständiger Bericht](V3.7.13-WEBKIT-TESTREPORT.md), [Handoff](HANDOFF-CLAUDE.md), [Dateiliste](FILELIST.md).
- `v3.7.13.diff`: eigenständig gegen 66fd1b5; nur mit `git apply --check` geprüft.
- `feder-zeitnachfuehrung.NICHT-FREIGEGEBEN.diff`: ausschließlich nach Hauptdiff; separat halten.
- `skripte/`: historische Diagnose-/Teststarter und Verpackung, mit README und den ursprünglichen Pfadabhängigkeiten.
- `belege.zip`: Original-JSONs, Logs, A/B-Snapshots und simulierte Browserbilder, unter 50 MB; kein Installations-ZIP. Enthält keine vermischten Produktpatches.
- `patch-pruefung.json`: Dateiliste beider Diffs, statische Quellen-/Manifestvergleiche und reine Anwendbarkeitsprüfungen. Kein Testlauf.
- `FILES.sha256.json`: SHA-256 und Bytes aller Review-Dateien außer dieser Hashliste selbst.
