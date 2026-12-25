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

## Prüfstand / fortlaufender Checkpoint

- `python tools/build-current-runtime.py`: 346 verwaltete Frontenddateien synchronisiert.
- `python tools/audit-welcome-artwork.py`: 24 Varianten bestanden, Minimum 5,222×.
- `node --test frontend/tests/test-welcome.mjs frontend/tests/test-wsp3861-message-center.mjs frontend/tests/test-dwd-004-warning-status.mjs frontend/tests/test-dwd-006-pro-mode.mjs frontend/tests/test-v3813-dwd-warnings.mjs`: **29/29 bestanden**.
- Im vorhandenen PRO-Test wurde ausschließlich die veraltete `.59`-Importidentität an die tatsächliche `.62`-Session angeglichen. Der erste Lauf meldete deshalb vier getrennte Sessionfehler; sämtliche unveränderten Assertions bestehen mit demselben Modul wie in der Runtime.
- Erster nativer Edge-Smoke-Lauf: Bestätigung/Reload, mehrere Karten, manueller Aufruf/Zurück, Statuswechsel bei gleichem Dialog/Fokus, keine zusätzliche Discovery bei 20 HA-Updates, Setup-/Dialogvorrang bestanden.
- Längere kombinierte Browserläufe scheiterten bei `Page.captureScreenshot` nach mehreren Navigationen. Sie werden nicht als vollständiger Nachweis gewertet; abschließende Prüfungen erfolgen isoliert. Browser-, Demo-, Paket- und Synchronisierungsnachweise werden im abschließenden Liefernachweis ergänzt.

Alle Browserdaten sind simuliertes HA und simulierter Consumer-V1-Status; keine reale Router-/DWD-/Geräteabnahme. Die Demo enthält eigene deutlich markierte Statusumschaltung und keinen Live-Verfügbarkeitsnachweis. Die produktive Runtime enthält diese Demo-Steuerung nicht.

## Abnahme

STOPP zur gemeinsamen manuellen DEV-Abnahme auf VM109. Keine Installation oder FINAL-Freigabe. Smartphone-Companion, Safari/iPad und echte Erstinstallation bleiben Eigentümerabnahme.
