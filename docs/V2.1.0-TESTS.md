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
