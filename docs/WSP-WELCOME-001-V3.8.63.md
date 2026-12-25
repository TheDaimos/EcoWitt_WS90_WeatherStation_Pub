# WSP-WELCOME-001 · V3.8.63 DEV

Christian Köhler, ursprünglicher Schöpfer und Projektgründer.

## Ausgang und Umfang

Ausgang/Rückfall: WSP 3.8.62 DEV, `f8271ed28a8270b8ee8e4294f92867a4f7d7dbee`.
Ziel: vorhandene Zweige `develop/v3.8` und `WSP-3.8.xx`, identischer geprüfter DEV-Commit. WeatherRouter 1.0.7.3, PME, main, FINAL, PROD und develop/v3.7 bleiben unverändert. Keine VM109-Installation oder Neustarts.

## Technische Übergabe

Das neue `frontend/welcome.js` hängt einen eigenständigen nativen Dialog an den bestehenden Shadow Root. Es ersetzt weder `.menu` noch Über-Ansicht, Footer, Logo-Klick oder Einrichtungsassistent. Die vier Funktionshinweise verwenden ausschließlich vorhandene Originalgrafiken. Modellierte Straßenverhältnisse bleiben ausdrücklich als solche bezeichnet. Das PRO-Branding ist auch ohne Router sichtbar als Vorstellung der **optionalen** Erweiterung gekennzeichnet.

Die vorhandenen `routerCapabilityState` und `proState` liefern den Status. Die einzige Ergänzung in `pro-diagnostics.js` ist ein lesender Zugriff auf den bereits vorhandenen Single-Flight-Discovery-Auftrag (`routerDiscoveryPending`). Es gibt weder zusätzliche Providerabfragen noch Discovery-Timer. Laufende Discovery, Abwesenheit und vorübergehende Störung bleiben unterscheidbar. Nachträgliche Statusänderungen ersetzen nur Überschrift, Erklärung und Aktionsbeschriftung; der Dialog und sein Fokus bleiben erhalten. Die Cache-Query-Identitäten bestehender Module bleiben auf `.62`, damit keine zweiten WeakMap-Sitzungen entstehen; neue Modulidentität `.63` und bestehender inhaltsabhängiger Runtime-Baum sorgen für konsistente Auslieferung.

Die Integration erfolgt ausschließlich an Lifecycle-, Hass- und bestehendem Discovery-Paint-Hook im Kartenmodul. Das Einstellungsmenü erhält genau einen zusätzlichen Eintrag „Neu in Version 3.8“. Automatisches Schließen/Start führt zur vorhandenen Station; manuelles Zurück/Schließen führt zu den Einstellungen. Die primäre Aktion kehrt auch bei manuellem Aufruf zur Station zurück und verändert die gewählte Ansicht nicht.

## Speicherung und Einrichtung

Eigener Schlüssel: `wsp.welcome.v3.8.seen`, Wert `1`, browserweit über alle Karten dieses Origins; unabhängig von Titel, Sensoren, Standort und Patchversion. Keine YAML-Option, Koordinate oder Wetterdaten. Ein gemeinsamer `Symbol.for`-Koordinator verhindert auch bei mehreren Modulinstanzen konkurrierende Begrüßungen. Öffnen allein schreibt nichts. Nur bewusste Schließen-/Escape-/Zurück-/Startaktionen bestätigen dauerhaft. Bei Speicherfehlern greift ein flüchtiger Sitzungsschutz; nach einem neuen Seitenstart ohne funktionierenden Speicher kann die Einführung erneut erscheinen.

Native `setup.ready` und `setup.complete` sowie ein inaktiver Wizard sind Voraussetzungen der automatischen Anzeige. Andere offene Dialoge haben Vorrang. Ein delegierter Close-Hook prüft erst nach deren Abschluss. Bestehende reine YAML-Karten bleiben zulässig. Keine Einrichtung wird durch die Begrüßung ausgelöst. Disconnect räumt Dialog und Listener auf, ohne eine Nutzerbestätigung zu erfinden.

## Grafiknachweis

[Inventar](WSP-WELCOME-001-GRAFIKINVENTAR.json): acht vorhandene Grafiken in allen drei Qualitätsstufen, 24 Varianten. Tatsächlicher Resolver, Alpha-Nutzfläche und maximale CSS-Contain-Größe in beiden Dimensionen; Mindestfaktor **5,222×**. Originale bytegleich zum Rückfallstand, keine Neugenerierung oder Hochskalierung. Platinrahmen verwendet die vorhandene native AIE-Platin-Gradientenformel als auflösungsunabhängiges CSS. Größte Logo-Darstellung 228,8 CSS-Pixel, PRO 56, Funktionsbilder 48, Close 34, Chevron 18. Keine globalen Grafikgrößen verändert.

## Ausgeführte QA

Maschinenlesbarer Nachweis: [WSP-WELCOME-001-QA.json](WSP-WELCOME-001-QA.json).
Getestetes finales Runtime-Manifest: `68dd7a9bf72f869e77d747f72ed7e24285344f18787993c785f321ce5a7b00e7`.

- `python tools/build-current-runtime.py`: 346 verwaltete Frontenddateien synchronisiert.
- `python tools/audit-welcome-artwork.py`: 24 Varianten bestanden, Minimum 5,222×.
- `node --test frontend/tests/test-welcome.mjs frontend/tests/test-wsp3861-message-center.mjs frontend/tests/test-dwd-004-warning-status.mjs frontend/tests/test-dwd-006-pro-mode.mjs frontend/tests/test-v3813-dwd-warnings.mjs`: **29/29 bestanden**.
- `node tools/test-welcome-browser.cjs --layout-only --width=N`, jeweils isoliert für **320/360/390/480/768/1024/1280**: null horizontale Überbreite, erreichbare feste Schließen-/Startbereiche, überlappendes Original-Branding und null Discovery-Abrufe ohne Router.
- `node tools/test-welcome-browser.cjs --smoke`: native installierte ESM. Bestätigung/Reload, mehrere reale Karteninstanzen, manuelles Einstellungen-Menü, Zurück/Schließen/Escape, Statuswechsel bei gleichem Dialog/Fokus, keine zusätzliche Discovery bei 20 HA-Updates, Setup-/Dialogvorrang bestanden. Speicherzugriff absichtlich verweigert; Schließen ohne erneute Öffnung im laufenden Betrieb. Zusätzliche kurze Ansicht 390×420: Aktionen erreichbar.
- `node tools/test-welcome-browser.cjs --protected --protected-width=N --protected-kind=K`, N=390/1024, K=about/setup: **vier Vorher-Nachher-Paare** über echten Code aus dem Rückfallcommit und aktuelle installierte ESM. Logo-Klick öffnet dieselbe Über-Ansicht. Vollständiges Dialog-HTML und vorhandener Footer identisch nach ausschließlicher Normalisierung von Test-URL-Präfix und Versionsnummer. Erster nativer Einrichtungsschritt ebenfalls identisch. Screenshotpaare liegen im Lieferordner; keine komplette Anwendung durchgeklickt.
- `python frontend/build-demo.py --welcome --output …/Weather-Station-Premium-V3.8.63-DEV-Demo.html` und `node tools/test-welcome-browser.cjs --file=…/Weather-Station-Premium-V3.8.63-DEV-Demo.html`: tatsächliche Einzeldatei über file:// separat geladen. Bestätigung/Reload, mehrere Karten, Menü/Rückwege und interaktive PRO-Umschaltung bestanden, keine JS-Ausnahmen. Die native Prüfung deckt zusätzlich laufende Discovery, Störung, Speicherfehler und Setup ab; diese werden für die Portable-Datei nicht als separat erneut ausgeführt behauptet.
- Zwölf gezielte geschützte Module sowie die vollständigen Artwork-/Lizenzbäume bytegleich (kanonische Zeilenenden) zum Rückfallstand. `aie.js` ändert nur den zusätzlichen Menüpunkt; bestehende Inhalte/Logik bleiben erhalten. Keine PKG- oder Entity-Änderung.

Frühere fehlgeschlagene Versuche: Im vorhandenen PRO-Test wurde ausschließlich die veraltete `.59`-Importidentität an die tatsächliche `.62`-Session angeglichen. Der erste Lauf meldete deshalb vier getrennte Sessionfehler; sämtliche unveränderten Assertions bestehen mit demselben Modul wie in der Runtime. Längere kombinierte Browserläufe scheiterten bei `Page.captureScreenshot` nach mehreren Navigationen; sie zählen nicht als vollständiger Nachweis. Die oben genannten isolierten Läufe bestehen. Kein Abnahmetest entfernt oder abgeschwächt.

## Bereitstellung und Reproduktion

Implementierungscheckpoint `b19bf0d8e0d77581617c4e3112b5b6f426a2ccf6` separat gesichert und auf develop/v3.8 synchronisiert. Die anschließende QA-/Paketierungsiteration verändert keine Runtime. Paketierungsinputs werden vor ZIP-Erzeugung committed. Der abschließende [Liefernachweis](WSP-WELCOME-001-DELIVERY.json) verknüpft tatsächlich paketierten Source-Commit, Installations-ZIP, portable Demo, Browsergalerie, Dateigrößen und SHA-256. Ein nachfolgender reiner Nachweis-/Übergabecommit darf den Branch-HEAD bilden, ohne Paketinputs zu verändern.

Paketierung: `python tools/package-warning-dev.py --repo . --domain weather_station_premium --version 3.8.63 --output C:/Git/Work/Artifacts/WSP-3.8.63-Welcome --report docs/WSP-WELCOME-001-V3.8.63.md --report docs/WSP-WELCOME-001-GRAFIKINVENTAR.json --report docs/WSP-WELCOME-001-QA.json --demo C:/Git/Work/Artifacts/WSP-3.8.63-Welcome/Weather-Station-Premium-V3.8.63-DEV-Demo.html`.

Der vorhandene Packager wurde ausschließlich um optionale Berichte und die reale Demo ergänzt; bisheriges Verhalten ohne diese Argumente bleibt erhalten. Er prüft saubere getrackte Inputs, Versionsmarker, DRA-Limits, Python-Syntax, alle Runtime-Hashes, Lizenzparität sowie jede ZIP-Datei durch erneutes Einlesen. `SOURCE.json` im ZIP enthält den tatsächlichen Source-Commit und Hashes aller Nutzdateien. ZIP enthält kommentierte Karten-YAML, unveränderte PKG 2.4.0, README, CHANGELOG, Rechtsdokumente, neue Übergabe/QA/Inventar und die interaktive Demo. Keine private Konfiguration erzeugt oder veröffentlicht. DRA verwaltet nur den bestehenden Komponentenbaum; Demo/Unterlagen sind Begleitdateien.

Rückfall bleibt der unveränderte 3.8.62-Commit `f8271ed28a8270b8ee8e4294f92867a4f7d7dbee`; vorhandene ältere Artefakte nicht überschrieben. Installation/Rückfall nur nach gesonderter Benutzerfreigabe. Kein PME, keine neue Engine/Abhängigkeit, kein WeatherRouter-Eingriff. Native VM109-Abnahme soll insbesondere Erstinstallation, vorhandene Einrichtung, reale Discovery A–D, manuelle Rückwege und Companion/Safari im Hoch-/Querformat prüfen.

Alle Browserdaten sind simuliertes HA und simulierter Consumer-V1-Status; keine reale Router-/DWD-/Geräteabnahme. Die Demo enthält eigene deutlich markierte Statusumschaltung und keinen Live-Verfügbarkeitsnachweis. Die produktive Runtime enthält diese Demo-Steuerung nicht.

## Abnahme

STOPP zur gemeinsamen manuellen DEV-Abnahme auf VM109. Keine Installation oder FINAL-Freigabe. Smartphone-Companion, Safari/iPad und echte Erstinstallation bleiben Eigentümerabnahme.
