# Weather Station Premium · Übergabe an Claude · WebKit V3.7.13

**Christian Köhler — ursprünglicher Schöpfer und Projektgründer.**

Dieser Branch ist ausschließlich eine Review-Ablage. Basis: `develop/v3.7` bei `66fd1b504633722d59afeba54b5a7fb0aec4b1b7`. Christian hat das Anlegen, Committen und Pushen genau von `review/v3.7.13-webkit` freigegeben. Produktcode, bestehende Tests, bestehender Workflow und `develop/v3.7` bleiben hier bytegleich zur Basis. Keine CI gestartet. Die frühere schmutzige B-Arbeitskopie bleibt separat erhalten; ihr Code wurde nicht in diesen Branch übernommen.

Bitte zuerst [STATUS.md](STATUS.md), dann den [vollständigen Bericht](V3.7.13-WEBKIT-TESTREPORT.md) lesen. Das [Dateiverzeichnis](FILELIST.md) und `FILES.sha256.json` identifizieren alle Unterlagen. `belege.zip` enthält Originalergebnisse, Abbrüche, A/B-Quellabdrücke und Bilder. Es ist kein Installationspaket. Alle HA-Browserdaten sind simuliert.

## Zwei strikt getrennte Patches

1. **`v3.7.13.diff` — Hauptvorschlag, technisch vorbereitet, von Claude zu prüfen.** Ausgang 66fd1b5. One-Pager-Füllhöhe, abgeschlossene Karussell-FLIP-Animation mit `cancel()`, ein zusätzliches exaktes AIE-Gate-Paar, Runtime-Spiegel und Manifest, Version/Cache 3.7.13, Changelogs, YAML-Kopf und vorgeschlagener Root-Handoff. Zusätzlich neu vorbereitet: explizites `playwright==1.65.3` im vorhandenen Workflow-Installationsaufruf. Requirements bleiben unverändert; so ist keine Erweiterung der geschützten Frontend-Erhaltungsprüfung nötig. Ein Eintrag „freigabefähig“ bedeutet hier zur Prüfung vorgelegt, nicht bereits grün oder zur Produktanwendung freigegeben.
2. **`feder-zeitnachfuehrung.NICHT-FREIGEGEBEN.diff` — zusätzlicher, nicht freigegebener lokaler Versuch.** Inkrementell **nach** dem Hauptpatch. Nur Karussell-Zeitkappung 0,25 → 1 s, zweites Gate-Paar, Runtime/Manifest und zugehörige Changelogzeilen. Nicht standardmäßig anwenden. Kein Teil davon befindet sich im Hauptpatch. Federkonstanten und 240-Hz-Integration bleiben gleich, das Verhalten langer Frames ändert sich jedoch. Der letzte B-Lauf ist nicht grün.

Es wurde ausschließlich `git apply --check` beziehungsweise `--reverse --check` ausgeführt, kein Patch angewandt. Die virtuellen A-/B-Payloads wurden in Speicher gegen die archivierten 296-Dateien-Snapshots und alle 258 Runtime-Manifest-Einträge geprüft. Das ist keine neue Browser-/Gate-QA. Ein Hauptpatch mit CI-Pin ist nicht byteidentisch mit dem früher getesteten Gesamtquellstand; dessen verwalteter Runtime-Payload entspricht A.

## Ursachen und Grenzen

- **One-Pager:** WebKit 2405 verliert nach `_returnOverview` → `_updateSky` → SVG-Austausch die automatische Grid-/Flex-Füllhöhe (413 → 313,0625 px), obwohl Fit-Flags und Zeilenhöhen gleich bleiben. Bereits V3.7.5 reproduziert den Fehler mit 2405, 2388 bleibt in gezielten Gegenproben stabil. Kein belegtes Fit-Pendeln oder Subpixelproblem. Betreiber-CSS fixiert die Höhe ausschließlich im positiv entschiedenen Fit-Grid. Kein identifizierter interner WebKit-Quellcommit.
- **Karussell:** atomar gemessen: beendete FLIP-Animation, `fill:none`, `progress:null`, trotzdem 50,464867 px Resttransform und 48,464844 px Überlappung. Nur diese abgeschlossene Animation wird abgemeldet. Wetterwörter und Textfitting bleiben unverändert. Die konkrete alte CI-1440-Geometrie fehlt; Zuordnung zum lokal belegten Fehlertyp bleibt eine gestützte Schlussfolgerung.
- **Mondfenster:** Original-Microtask-Stand und V3.7.10-rAF-Kontrolle jeweils 30/30, jeweils zwei Solar-Beobachter-Aufrufe bei weiterlaufenden Heartbeats/Updates. Keine bestätigte Schleife; `syncSolarPhase` unverändert. Der spätere Geminiden-Badge-Klicktimeout ist ein anderer Pfad und kein solcher Nachweis.
- **Feder-Zeit:** A nativ/WebKit 2405 bei 1920 px 3486 ms, bestehende Grenze 3000 ms. Nicht ausschließlich WSL. Lange Frame-Abstände bis 771/843 ms gemessen; zusätzliche B-Nachführung gezielt erfolgreich, insgesamt unbestätigt. Keine Testgrenze gelockert. Die ursprüngliche Kompassmechanik bleibt unverändert.

## Ausgeführte QA und ausstehende Entscheidung

Alle Plattform-/Engine-/Versuchszahlen und Einrichtungsfehler stehen im Bericht, insbesondere die korrigierten privaten Launcher-Exitcodes und die Windows-Langpfadumgebung. Letzter Durchgang B/WSL/WebKit 2388: 262/271, neun Feder-Zeitfehler; danach auf Betreiberwunsch gestoppt. Native B-Layouts: Abbrüche nach 114 (2388), 242 (2405) und 136 (Chromium) erfassten, jeweils grünen Kriterien; kein vollständiger 271er-Nachweis. Alle drei nativen B-Browserläufe 184/184 einschließlich `solar-dawn`, Worttest 36/36, Quick-Gate 11/12 wegen Remote-Bytevergleich des unveröffentlichten Payloads.

Playwright 1.65.3 bedeutet **WebKit 2388 und Chromium 1255**. Die bisherigen Chromium-Zahlen gelten für **1259 / Playwright 1.66.0**. Der jetzt nur im Diff vorbereitete CI-Pin wurde nicht ausgeführt. Es gibt keinen grünen Gesamtnachweis mit dieser neuen CI-Kombination. Die portable Demo wurde gebaut, ihre unabhängige portable Prüfung aber nicht gestartet. Kein verifiziertes 3.7.13-Installations-ZIP und keine echte HA-/Companion-/Geräteabnahme.

Claude übernimmt Prüfung, etwaige Anwendung und Abschluss. Keine automatische Matrixfortsetzung aus den Skripten. Hauptpatch und zusätzlicher Feder-Versuch zuerst getrennt bewerten. Änderungen an Produktcode/`develop/v3.7`, ein späterer Push dorthin oder CI-Start werden durch diesen Dokumentationspush nicht freigegeben. Bestehende Tests dürfen nicht abgeschwächt werden. Bei einer später genehmigten Produktänderung Root-Handoff und tatsächliche CI-/Artefaktnachweise konsistent nachführen.

## Aufbewahrter lokaler Stand

Vollständige lokale Rohbelege und B-Arbeitskopie: `C:/Git/Work/Temp/wsp-webkit-3713/`; Authoring-Repo `repo/`, diese Review-Arbeitskopie `review-repo/`, frühere Diagnose `../wsp-webkit-3712/evidence/`. Quellen-Hashes und Dateiverzeichnisse liegen im Beleg-ZIP. Skripte wurden als historische Reproduktionshilfen übernommen; absolute Pfade und Interpreter müssen bei Übernahme angepasst werden. Nicht ungeprüft starten. Auf Disk später ergänzte Diagnosehilfen waren nicht rückwirkend in früher gestarteten Prozessen geladen.
