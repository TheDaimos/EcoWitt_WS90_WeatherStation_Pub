# V3.8.65 DEV · WeatherRouter im Willkommensfenster

Christian Köhler, ursprünglicher Schöpfer und Projektgründer.

## Verbindlicher Nachtrag und Release-Reihenfolge

Ausgang/Rückfall: WSP 3.8.64 DEV, `8c6757ff2bc426d1b1772700fc5b4a50e277a38f`. Fortführung auf den vorhandenen Zweigen `develop/v3.8` und `WSP-3.8.xx`; keine neuen Versionszweige. Ziel 3.8.65 war lokal/remote frei.

**WeatherRouter wird vor Weather Station Premium 3.8 finalisiert. Die vorgesehene öffentliche Version ist WeatherRouter 1.0.5 FINAL.** Das ist die verbindliche Planung des Projekturhebers und keine hier erteilte oder bereits geprüfte FINAL-Freigabe. Die interne DEV-Nummer 1.0.7.3 ist kein Ersatz für die spätere Prüfung des tatsächlichen öffentlichen 1.0.5-FINAL-Artefakts.

**Offene Pflicht vor WSP-Finalisierung:** endgültige Kompatibilität mit WeatherRouter 1.0.5 FINAL am tatsächlich freigegebenen öffentlichen Build nachweisen. Bis dahin bleibt dieser Punkt offen; simulierte Consumer-Antworten und bestehende DEV-Ergebnisse schließen ihn nicht ab.

## Umsetzung

Das eigenständige `frontend/welcome.js` stellt WeatherRouter zusätzlich mit Mehrwert und Einstiegsmöglichkeiten vor: zentrale regionale Wetterdaten ergänzen eigene Sensoren für Radar, amtliche Warnungen und weitere vorhandene PRO-Ansichten. Expliziter Hinweis, dass WeatherRouter eine vollständig optionale, separate Home-Assistant-Integration ist und die Wetterstation weiterhin ohne sie funktioniert. Keine automatische Installation, Weiterleitung oder neue Integrationserkennung.

- Projektseite: [WeatherRouter kennenlernen](https://thedaimos.github.io/weather-router-pub/) öffnet ausschließlich nach Nutzeraktion einen neuen Tab, mit `noopener noreferrer`.
- Kopierbare Repository-URL für HACS / Marketplace: `https://github.com/TheDaimos/weather-router-pub`.
- Schreibgeschütztes Textfeld plus bewusste Schaltfläche „Repository-URL kopieren“. Bei erfolgreicher Clipboard-API eine verständliche Bestätigung; bei verweigertem/nicht verfügbarem API-Zugriff vollständige Auswahl zur manuellen Übernahme. Kein veraltetes execCommand, keine HACS-Installation und kein Zugriff auf HA-Konfiguration. Späte Clipboard-Ergebnisse nach Schließen verschieben keinen Fokus.
- Linkaufruf und Kopieren setzen den familienweiten Anzeigezustand nicht. Bestehender Schlüssel `wsp.welcome.v3.8.seen` und die einmalige Anzeige bleiben unverändert. Schon bestätigte Installationen können das erweiterte Fenster über Einstellungen → „Neu in Version 3.8“ erneut aufrufen.
- Vorhandene PRO-Erkennung, vier Router-Zustände, Fokus, Setup-/Dialogvorrang und Rückwege bleiben erhalten. Keine zusätzliche Discovery, Providerabfrage, Speicherung oder Timer. Keine Versionsnummer als Ersatz für das bestehende Capability-/Consumer-Verfahren.

Die Produktansicht behauptet weder, dass die geplante Version bereits finalisiert sei, noch eine bereits abgeschlossene 1.0.5-Kompatibilitätsprüfung. Die Versions-/Freigabeplanung steht in Entwicklungsvorgaben und Übergabe; im Fenster stehen die vom Urheber autorisierten öffentlichen Links.

## Erhaltene Korrekturen und Grafikqualität

Die Kartenattribution unter der Karte, die native dynamische Quellenaggregation, das Warnungsmenü und der reparierte Dialog-Grid aus 3.8.64 bleiben erhalten. Die betreffenden Produktmodule werden gegen den Ausgangscommit byteweise geprüft. Über-Ansicht, Footer, Logo-Klick, Einrichtung, Warnungsbewertung, AIE und WeatherRouter bleiben unberührt. Die einzige Änderung am Karten-Browserharness betrifft die erwartete aktuelle Versionsmarke statt der fest verdrahteten 3.8.64.

Keine PME-Integration in diesem Releasezyklus, keine neue Engine/Abhängigkeit und keine Änderung am PME-Repository. FUTURE-MAP-001 bleibt eigenständige Zukunftsplanung.

Keine neuen Rastergrafiken. [Grafikinventar](WSP-V3.8.65-GRAFIKINVENTAR.json): alle 24 bestehenden Varianten und maximalen Bildgrößen erhalten, überprüfte identische Asset-Hashes. Mindestfaktor 5,222× aus dem bestehenden Alpha-/Contain-Nachweis. Neue Elemente sind Text, Links und native Eingabe-/Kopierbedienelemente.

## Ausgeführte Prüfungen

- Beide vom Urheber vorgegebenen öffentlichen URLs am 26.12.2026 per lesendem HTTP-HEAD geprüft: **200 OK**. Das Web-Recherchewerkzeug konnte sie nicht öffnen; der direkte CLI-Abruf war erfolgreich. Keine privaten HTTP-Header/Cookies im Repository gespeichert. Erreichbarkeit beweist keine HACS-/Marketplace-Aufnahme und keine Produktkompatibilität.
- `python tools/build-current-runtime.py`: 346 Runtime-Dateien synchronisiert.
- `node --test frontend/tests/test-welcome.mjs frontend/tests/test-dwd-006-pro-mode.mjs`: **13/13 bestanden**; bestehende Tests nicht entfernt oder abgeschwächt.
- `node tools/test-welcome-browser.cjs --smoke`: tatsächliche installierte ESM. Projekt-/Repository-Adresse und Optionalität, absichtliches Kopieren mit simulierter Clipboard-API, verweigerte API mit Vollauswahl, keine Bestätigung beim Kopieren; bisherige Zustandswechsel, Fokus, mehrere Karten, Reload, Rückwege, Setup-Vorrang, Speicherfehler und kurze 390×420-Ansicht bestanden. Der persönliche System-Clipboard wurde nicht überschrieben; reale Companion-/Safari-Kopierabnahme steht aus.
- `node tools/test-welcome-browser.cjs --layout-only --width=N`: alle sieben Breiten 320/360/390/480/768/1024/1280 bestanden (390 im Smoke-Lauf). Keine horizontale Dialogüberbreite, feste Schließen-/Startbereiche, korrekte öffentliche URLs und explizite Optionalität.
- `python tools/build-welcome-preview.py`, `python frontend/build-demo.py --welcome --output …/Weather-Station-Premium-V3.8.65-DEV-Demo.html`, anschließend `node tools/test-welcome-browser.cjs --file=…/Weather-Station-Premium-V3.8.65-DEV-Demo.html`: tatsächliche Einzeldatei über file:// separat bei 390px bestanden, einschließlich Kopier-Simulation, verweigertem API-Zugriff, Reload, mehreren Karten und manuellen Rückwegen.
- `WSP_WARNING_QA=…/map-regression node tools/test-map-footer-browser.cjs --width=320`: bisherige Kartenkorrekturen mit tatsächlicher installierter ESM erneut bestanden: Quellen unter der Karte, Deduplizierung/dynamische Quellen, Grid-/Menübreite, kein Dialogüberlauf, Stilwechsel/Zoom/HA-Updates ohne Canvas-Neubau und Aufräumen/Wiederöffnen samt regionaler Fachkarte.
- [Maschinenlesbarer QA-Nachweis](WSP-V3.8.65-QA.json): 15 geschützte Quell-/Runtime-Dateien bytegleich zur Basis, darunter alle 3.8.64-Kartenkorrekturen; Hauptmodul ausschließlich Versionsmarker geändert, Integrationsmanifest ausschließlich Versionsnummer geändert. Lizenz-/Assetbäume unverändert. Keine echte 1.0.5-FINAL-Abnahme behauptet.

## Verbindlicher Kompatibilitäts-Prüfplan vor WSP FINAL

1. Öffentliches WeatherRouter-1.0.5-FINAL-Artefakt, Source-Commit, Manifest, SHA-256 und Freigabe des Projekturhebers eindeutig dokumentieren; tatsächlichen Installationsstand kontrollieren.
2. Consumer-Discovery und unterstützte Vertragsversion prüfen; verfügbare und berechtigte Capabilities auswerten. Vorhandensein einer Integration oder eine Versionsnummer allein bestätigt keinen aktiven PRO-Modus.
3. Reale Datenpfade für regionale Messwerte, Radar, Straßenwetter und insbesondere örtliche/regionale Warnungen, Geometrie, Verlauf und Quellenstatus gegen diesen FINAL-Build prüfen. Fehlende Capabilities bleiben klar unterscheidbar; keine falsche Entwarnung. Die internen DEV-Warnungscenter-Erweiterungen müssen tatsächlich im öffentlichen Vertrag vorhanden oder mit dokumentierter konservativer Rückfallfunktion bewertet sein.
4. Ohne WeatherRouter, laufende Initialisierung, aktiver kompatibler Router, vorübergehende Störung und Reconnect sowie die unveränderte Standardfunktion und Einrichtung prüfen. Projektlink, Kopieren und manuelle Rücknavigation auf Smartphone/iPad/Desktop abnehmen.
5. Ergebnis in HANDOVER und diesem Prüfplan mit tatsächlichen Belegen schließen. Erst danach WSP-FINAL-Freigabe gesondert durch Christian. Dieser Auftrag erteilt keine FINAL-/PROD-, Installations-, Konfigurations- oder Neustartfreigabe.

## Lieferung

Versionierte Runtime, kommentierte YAML ohne neue Option, unveränderte PKG 2.4.0, Installations-ZIP, versionsgleiche interaktive Einzeldatei, Browsernachweise und SHA-256. Tatsächlicher Paket-Source und Remote-Abgleich: [WSP-V3.8.65-DELIVERY.json](WSP-V3.8.65-DELIVERY.json). Paketinputs vor Erstellung committen; abschließender Liefernachweis darf nur Metadaten ergänzen.

**STOPP zur manuellen DEV-Abnahme auf VM109. Keine Installation oder Neustarts. Keine FINAL-/PROD-Freigabe.**
