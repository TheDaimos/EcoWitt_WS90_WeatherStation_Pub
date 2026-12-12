# Weather Station Premium · historische Diagnose- und Testskripte

Christian Köhler — ursprünglicher Schöpfer und Projektgründer.

Nur zur Prüfung und Reproduktion nach neuer Betreiberanweisung. Keine Matrix wurde für diese Review-Ablage ausgeführt. Absolute Windows-/WSL-Pfade, lokale SDK-Umgebungen, Git-Arbeitskopien und private Dateiabdrücke sind in den Skripten festgelegt und müssen vor einer Übernahme angepasst werden. Einige Hilfen laden Toolchains/Browser oder schreiben isolierte Testverzeichnisse; andere (z. B. `apply_frame_fix.py`, `bump_version.py`) dienten historisch zum lokalen Erstellen der Kandidaten. Nicht automatisch ausführen. Die nicht freigegebene Federänderung darf nicht über ein solches Hilfsskript unbeabsichtigt übernommen werden.

`run_suite.py` startet unveränderte Repository-Suiten mit den erlaubten Versionsmarkern und externer Protokollierung. `probe_old_timing.py`, `moon_probe.py` und `spring_model_probe.mjs` enthalten gezielte externe Diagnosen. `record_windows_toolchain.py`/`probe_windows_paths.py` sichern Umgebungsbefunde. `collect_review_results.py`, `audit_review.py` und `assemble_review.py` sammeln Originalbelege/Dateiabdrücke; sie ersetzen keine Produkt-QA. Der B-Controller enthält eine Startsperre nach dem Betreiberstopp. Später hinzugefügte Diagnosen waren nicht rückwirkend in früher gestarteten Prozessen geladen.

Die ursprüngliche Verzeichnisstruktur ist im Prüfbericht beschrieben. JSON-Snapshots und Ergebnisse liegen in `../belege.zip`; sie müssten für eine spätere ausdrücklich beauftragte Reproduktion passend entpackt werden. Der historische Windows-UTF-8-Starterfehler und seine korrigierten Exitcodes sind im Bericht dokumentiert. Die alten Skripte unter `vorherige-diagnose/` gehören zur ursprünglichen Eingrenzung von V3.7.5/V3.7.12 und enthalten zusätzliche relative Pfade.

`prepare_review_branch.py` erzeugt diese Dokumentationsablage aus den vorhandenen lokalen Dateien und prüft Patches nur mit `--check`; es wendet keinen Produktpatch an. Es ist ebenfalls eine lokale, pfadgebundene Hilfsdatei, kein universeller Installer.
