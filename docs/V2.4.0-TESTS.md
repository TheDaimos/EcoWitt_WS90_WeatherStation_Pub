# V2.4.0 DEV · gezielter Prüfnachweis

Datum: 2026-12-04. Ausgangsreferenz: `d256fdafb4b8725df7bba7bb21901dd5d8f2e0ef` (V2.3.2 DEV / PKG V2.3.1).

15 gezielte Prüfläufe bestanden. Reale Browserprozesse: Chromium und WebKit, je ein Desktop- und Smartphoneprofil; HA-Zustände und Event-Transport simuliert. Vier Browserbilder insgesamt. Keine erneute vollständige Abnahme historischer Renderer.

Geprüft: tatsächliche PKG-Jinja und Datenquellen, atomare Konfiguration/erste Sicherung/Revision-Konflikt/Ablehnung/Restore-Zustand, Quellwechsel und Teilbetrieb, unveränderte Reports, Einheiten/ungültige Werte/Wiederkehr, echte Fensterlücken, Berechnungs-/Automatikmodus, frühere AIE-/Heartbeat-/Blitz-Korrelation, persönliche Migration mit synthetischen Zuordnungen und Idempotenz, YAML/JSON-Import/Export, Backup-Entwurf, zweite Karteninstanz ohne Local Storage, Admin-/Leseberechtigung, Info-i, Assistent und mobile Bedienung. HTTP-Prüfung lädt die tatsächlichen versionierten Module und 38 Originalmotive.

122 geschützte Dateien per Vergleich zur Referenz unverändert, darunter alle drei Renderer, Originalgrafiken/Runtime-Assets, Astronomie, Kompass und Premium-Materialmodule. Bestehende Entitäts-/Unique-IDs, Statistikklassen/Einheiten und Helferdefinitionen wurden mit der bisherigen PKG verglichen.

Grenzen: keine eigene reale HA-Core-/Event-Scheduler-/Restore-/Recorder-/Registry-/iPad-Abnahme. Die synthetische HA-Neustartsituation ist keine ausgeführte HA-Neustartprüfung. Die Demo simuliert Speicherung; sie betreibt kein HA-Backend. Zentraler Zustand ist laut HA-Templatesensor-Vertrag wiederherstellbar. Vor Übernahme aktuelle persönliche PKG migrieren, HA-Konfiguration prüfen und Geräteabnahme durchführen. Schlanker YAML-Datenparser (Mappings/Skalare, keine Tags/Anker/Listen/Programm-YAML); Kartenimport nur entities-Ausschnitt. Eine vorherige zentrale Sicherung; zusätzliche Exporte lokal halten. Ein zentraler Stationskontext pro HA. Berechnete Taupunktanzeige hat keine neue eigene Recorder-Zeitreihe. Echte Gesamt-Offline-Sperre bleibt erhalten; externe Blitzmeldungen sind kein WS90-Lebenszeichen.

- PASS build-demo
- PASS syntax-configuration-model.js
- PASS syntax-configuration-center.js
- PASS syntax-aie.js
- PASS syntax-weather-station-premium.js
- PASS test-configuration-model.mjs
- PASS test-lightning.mjs
- PASS test-configuration-pkg.py
- PASS test-configuration-migration.py
- PASS test-aie-pkg.py
- PASS test-aie-heartbeat.py
- PASS test-lightning-pkg.py
- PASS test-v222-modules.py
- PASS configuration-chromium
- PASS configuration-webkit
