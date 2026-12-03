# V2.2.1 DEV – Testbericht

## Neu geprüft
- ZIP V2.2.0 gelesen und CRC vollständig geprüft. V2.1.0→V2.2.0: beide PKG-Dateien und alle Runtime-/Design-Assets identisch; Änderungen an JS, YAML-Kommentaren, Dokumentation, Demo-Builder und Tests.
- Beide Wetterrenderer byteidentisch zu den jeweiligen Ausgangsdateien; SHA-256 Classic `18aa0086a06bea39ab32cfdf5aabd56013c5b6bdd6964505abbddfb8e509ddef`, Living `e2f8452f43e7da2103fca85ce4a36602df4cc25fdbf62511546185987f26054a`.
- `node --check weather-station-premium.js` und `node --check aie.js` sowie alle sechs Node-Suiten erfolgreich.
- `python tests/test-aie-pkg.py` erfolgreich (unverändertes PKG mit HA-Zustandsnachbildung; keine HA-Core-Prüfung).
- `python tests/test-v221.py` erfolgreich: beide Renderer, Engine-Lifecycle, keine laufende alte Living-RAF nach Wechsel, Classic-Bildstabilität für Nebel/Schnee/Regen, Wischen/Klar, unabhängige Living-Vorschau und Pause/Resume, Erhalt globaler Effekte-AN/AUS, gespeicherte Wahl beim Card-Neuaufbau, YAML-Standard/Rücksetzen, alle acht Ansichten × vier Breiten × zwei Engines (64 Layoutkombinationen mit Effekten aus, separat vom Animationstest), keine JS-Laufzeitfehler. Desktop- und mobile Einstellungs-Screenshots und zwei Regen-Szenen.
- `python tests/test-aie.py /tmp/wsp221-aie-regression` erfolgreich: 7 Breiten, 8 Ansichten, Journal/Analyse/Detail, Parameter, Effekte, Icons, bestehende Controls. Simuliertes HA.
- Die Testumgebung blockiert `file://`-Navigation in Chromium; Tests laden die tatsächliche Standalone-Datei mit `set_content` und simuliertem localStorage. Persistenz wurde über Card-Neuaufbau getestet, nicht über echte Browser-Neustarts. Alte V2.2.0-Testberichte werden als historische Ergebnisse mitgeführt; die vollständigen älteren Browser-Suites wurden in V2.2.1 nicht erneut ausgeführt.
- Beide PKG-Dateien, sämtliche `assets/`- und `design-masters/`-Dateien byteidentisch mit V2.2.0.

## Offen
- Echte HA-Installation, Android/iOS/iPad/Safari, Wandtablet, GPU-Leistung, Akku, realer Blitzzähler.
- Historische, laut V2.2.0-Bericht bereits veraltete Tests (v134, v137, v139, v200–v204) noch nicht angepasst. Keine Aussage über deren Ergebnis in V2.2.1.
- WS90-Heartbeat/Aktualitätsfix bewusst noch nicht enthalten. AIE-Backend bleibt V2.1.0.
- Vor öffentlicher Freigabe Entwicklerbranch und Golden-Master-Bestand abgleichen. Keine persönlichen YAML-Dateien oder privaten IDs ins öffentliche Repository übernehmen.

---

# V2.2.0 DEV · Testbericht

## Bestanden (V2.2.0)
- `node --check` für `weather-effects.js`, `aie.js`, `weather-station-premium.js`; alle sechs Node-Testsuiten.
- Chromium (Standalone-Demo, simuliertes HA): `test-aie.py`, `test-browser.py`, `test-views.py`, `test-v135.py`, `test-v136.py`, `test-v138.py`, `test-compass-layout.py`, `test-aie-pkg.py`, `test-v204-clipboard.py`.
- Neu `tests/test-v220.py`: Himmel-Canvas angebunden, API-Kompatibilität, AIE-Gate (Regen/Schnee/Frost), laufende Tropfen, Wischen, Effekte AUS leert die Scheibe, Einstellungs-Reiter „Wetterglas · Effekt-Prototyp“ (10 Presets, Modi, Sterne, Regler), Pause/Fortsetzen der Live-Effekte, Aufräumen beim Tab-Wechsel und Schließen, Standbild bei reduzierter Bewegung, keine horizontale Überbreite bei 320/390/820/1366 px, keine JS-Laufzeitfehler.
- `test-views.py`: eine Prüfung las die interne Maske der alten Engine; sie prüft jetzt Eis-Canvas und Beschlagfeld der neuen Engine.

## Bekannt, unverändert gegenüber V2.1.0
- `test-v134.py`, `test-v137.py`, `test-v139.py`, `test-v200.py` bis `test-v204.py` schlagen bereits mit dem unveränderten V2.1.0-Paket identisch fehl (Header/Toolbar-Umbau der AIE, veraltete Erwartungen). Nicht durch V2.2.0 verursacht; sollten an das V2.1.0-Layout angepasst werden.

## Offen (V2.2.0)
- Leistung auf echten Geräten (Android Companion, iPad/Safari, Wandtablet) prüfen; Headless-Chromium ohne GPU ist kein Maßstab.
- Blitze nur mit realer `lightning_entity` testbar.

---

# V2.1.0 DEV · Testbericht

## Bestanden
- `node --check` für geänderte Module; fünf bestehende Node-Testsuiten (Diagnose, Wettereffekte/Astronomie, Historie, Mondphasen, Regen-Setup).
- `tests/test-aie-pkg.py`: YAML eingelesen, exakte Jinja-Templates syntaktisch und in einer HA-Zustandsnachbildung ausgeführt. Erhalt des alten Regenzählerobjekts; Standard-/Hochprofil, Parametergrenzen, m/s-Umrechnung, fehlende/alte Daten, Regenzähler-Reset, Messlücken, Nebel/Tau, Regenklassen, möglicher Schnee, Tag/Nacht, Sturm, Filter und Pause.
- `tests/test-aie.py`: echte Chromium-Standalone-Demo mit simulierten HA-Service-Aufrufen; 7 Displaybreiten (1920, 1366, 1024, 820, 600, 390, 320 px), 8 Ansichten, zentrierter Header auf Desktop, keine horizontale Seitenüberbreite, Wetterjournal-Zeitraumwahl, Neben-Icon-Detail, Analyse, AIE-Pause, Zustandsfilter, Parameter/Reset, Effektzuordnung, 38 Icon-Galerieeinträge, Auswahl und Rücksetzen, Regen/Tau/Frost/Nebel/Schnee/Nacht, gemeinsame Icon-Größe, Mondphasenpanel, keine JS-Laufzeitfehler in diesem Test.
- ZIP und Master-Hashes geprüft; Runtime-Assets separat 512 × 512 px. Eine gelieferte 512-px-Wetterfront-Grafik hat keinen Alphakanal; sie bleibt originalgetreu und als alternative Darstellung verfügbar. Zwei zahlengebundene Schnee-Icons sind in der Galerie sichtbar, aber nicht als Live-Icon auswählbar.

## Grenzen / offen
- Keine HA-Core-Installation in der Testumgebung: echte HA-Konfigurationsprüfung, Entitätsregister, Trigger-Scheduler, Recorder-Aufbewahrung, Schreibrechte der Helfer und unveränderte BTHome-Meldungen vor Ort prüfen. Jinja-Nachbildung ersetzt diese Prüfung nicht.
- Safari, iPad, Android Companion-App und vollständige historische Browser-Regression nicht erneut vollständig geprüft.
- Die Demo-Historie und die HA-Helfer sind simuliert. Sie testen das Frontend, nicht die realen HA-Daten.
- Lokale meteorologische Kalibrierung offen. Keine verbindlichen Wetterwarnungen oder Wahrscheinlichkeitswerte aus der AIE ableiten.
- Wetterjournal zeigt Hauptzustände. Icon-Präferenzen sind browser-/benutzer-/kartengebunden, nicht geräteübergreifend synchronisiert.
- GitHub-Binärübertragung aller 38 Originale über die vorhandene Schnittstelle nicht abgeschlossen. Repository-fertige Übergabe und unveränderte Golden-Master-Dateien separat verfügbar.

- Zusätzlicher Journal-Unit-Test bestanden; 38 Master-SHA-256 und 38 Runtime-Abmessungen verifiziert; bisherige Assets und Design-Master byteidentisch.
