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
