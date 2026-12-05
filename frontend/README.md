V3.0.8: zusätzliche transparente 1024px-Wettergrafiken; lokale Icon-Präferenzen und native optionale Oberflächenquellen. Details in ../docs/V3.0.8-DEV-PROGRESS.md.

# Weather Station Premium · V3.0.8 DEV

Aktuelle native Installation: [Installationsanleitung](../docs/V3.0.7-INSTALLATION.md), [Migration](../docs/V3.0.7-MIGRATION.md), [Analyse-Einstieg und Liefernachweis](../docs/V3.0.7-DEV-HANDOFF.md). Kein separates PKG nötig. Die lokale Augen-Präferenz wirkt sofort an allen drei Sensor-Bedienorten, lässt Quellen und Fachverarbeitung aktiv und respektiert ausdrücklich deaktivierte Module/Diagnostik. Pro Karte/HA-Benutzer im Browser; keine Cloud-/Gerätesynchronisation. Standard sichtbar, Rollen ohne eigene Anzeige sind gekennzeichnet. Ältere Hinweise darunter bleiben historische Referenz.

# V2.4.0 DEV · zentrale Konfiguration

Die damalige Anleitung ist [CONFIGURATION.md](CONFIGURATION.md), die aktualisierte [PDF-Konfigurationsanleitung](Configuration-Center-V2.4.0.pdf). Dieser historische Stand nutzte Frontend und PKG V2.4.0. Vorhandene persönliche PKG migrieren und ihre Identitäten erhalten; keine allgemeine Beispieldatei darüberkopieren. Die folgenden älteren Abschnitte dokumentieren den bisherigen Funktionsumfang und die YAML-Rückfallbasis.

# Weather Station Premium – V2.3.2 DEV

## Smartphone-Header

Nur bei Viewport ≤599 CSS-Pixel und Kartencontainer ≤590 CSS-Pixel: ein gemeinsamer Header mit linksbündigem Premium-Branding und Logo zwischen den Schriftzügen, Titel/Untertitel rechts neben dem Logo, originaler silberner Diagnostik-Trennlinie sowie Kondensator, Batterie, Empfang, Chevron und Zahnrad rechts. Responsive Breiten; bei schmalen Karten kompakter. Wettergalerie und alle Instrumente unverändert. Tablet/Desktop unverändert. Runtime aktualisieren und Ressource `?v=2.3.2` setzen; persönliche PKG V2.3.1 und Karten-YAML behalten.

## Optionale Gewittererkennung

PKG V2.3.1 erkennt externe Blitzmeldungen im konfigurierten Radius (Standard 10 km, 30 min Nachlauf, öffentlich standardmäßig aus). Siehe AIE-PKG.md. AIE-Zustand `thunderstorm` unabhängig von Regen/Sturm; Living/Living+ verwenden die vorhandenen Blitze. Keine Änderung der drei Renderer. Classic bleibt statisch; reduzierte Bewegung respektiert. Runtime aktualisieren, Ressource `?v=2.3.1`. Wer die Funktion verwenden will, muss die eigene PKG aktualisieren, Konfiguration prüfen und HA neu starten; generische Vorlage nicht über persönliche Entitätszuordnungen kopieren. Karten-YAML bleibt unverändert. Alle älteren Abschnitte sind Versionshistorie.

## Wetterglas Stufe 1 – Living+ und robuste Übergänge

Ausführliche Beschreibung aller Effekte: `docs/WETTEREFFEKTE.md`; technische Referenz zum Nachbau: `docs/Claude_ai_weather_effects.md`.

Zahnrad → Einstellungen → Allgemein → **Wetterdarstellung**: Starr (Classic), Lebendig (Living), **Lebendig+ (Living+)** und **Automatisch**. Classic und Living behalten ihre Optik. Living+ ergänzt wachsenden Frost (Reifband am Rand, gebogene Farnwedel vom Rahmen, frei stehende Eisblumen in drei Reifestufen, viele bleiben klein) und mehrstufigen Beschlag (dauerhafte Laufspuren, Höfe um große Tropfen, Perlenketten, dichter nach unten, Wischschlieren mit Tropfenrand). Automatisch wählt Living+ auf leistungsfähigen Geräten und stuft bei dauerhaft niedriger Bildrate einmalig auf Living ab.

Alle Stufen: Eis bleibt bis +0,5 °C erhalten (physikalisches Gedächtnis), Tau/Dunst unter 0 °C wird als Eis dargestellt (Frost dominiert, Dunst kommt hinzu), über 0 °C tauen Kristalle zu Perlen. Regen und Schnee laufen beim Wechsel weich aus statt schlagartig zu verschwinden; Classic blendet Szenenwechsel über. Die Vorschau kann alle drei Stufen zeigen, ohne die Live-Wahl zu ändern, und enthält fünf neue Szenen (Leichter Frost, Starker Frost, Reifnacht, Dunst bei Frost, Starker Beschlag). YAML optional `weather_effects.engine: living_plus` oder `auto`. Runtime inklusive neuer Datei `weather-effects-plus.js` kopieren, Ressource `?v=2.3.0`; persönliche YAML/PKG behalten. AIE und PKG unverändert.

Desktop-Befund „kein Effekt": Ist im Betriebssystem „Animationseffekte"/„Bewegung reduzieren" aktiv, meldet der Browser prefers-reduced-motion; Living zeigt dann ein Standbild, das bei Dunst sehr dezent wirkt. Diagnose zeigt „Standbild (reduzierte Bewegung)". Automatisch wählt in diesem Fall Living.

## Horizontanzeige

Sonne mit Messing-Gold, Mond mit Platin-Silber. Aufwärts = über Horizont, abwärts = unter Horizont. Im geometrischen Höhenbereich ±0,5° erscheint der waagerechte Metallbalken; Richtung anhand lokaler Höhenentwicklung. 420-ms-Drehung, reduzierte Bewegung respektiert, Tooltip/Screenreader, alle astronomischen Ansichten. Ereigniszeiten und deren Schwellen bleiben unverändert. Persönliche YAML/PKG behalten, Runtime aktualisieren, Ressource ?v=2.2.9.

## Räumliche Wetterdarstellung und Wischfunktion

Unter Einstellungen → Effekte stehen Gesamte Wetterstation (bisheriger Standard) und Header betont zur Auswahl. Header betont lässt die Vordergrundeffekte über den Kacheln weich auf 15% auslaufen; die Himmelsebene bleibt unverändert. Unabhängig von den drei Schutzmaskenmodi, gilt für alle Ansichten und beide Renderer. Wischen/Klar auch bei Nebel und Schnee verfügbar; entfernt Glasscheibenbelag, nicht die atmosphärische Himmelsebene oder weiter fallende Partikel. Bei ausgeschalteten Effekten oder klarer Scheibe deaktiviert. Runtime aktualisieren, Ressource ?v=2.2.8; persönliche YAML/PKG behalten.

## Wetterglas-Überdeckung

Einstellungen → Effekte: Vollflächig, Messwerte freihalten (Standard), Messwerte & Instrumentenkopf freihalten. Eine gemeinsame lokale Einstellung pro Browser und Karte, für alle Ansichten und beide Live-Renderer. Stationslogo bleibt vorne, Info-i unter dem Glas. Weiche ovale Alpha-Schutzbereiche statt rechteckiger Aussparungen. Die bestehende Living-Effektvorschau demonstriert dieselbe Auswahl; Änderungen dort gelten auch live. Keine Änderung der Renderer oder AIE/PKG. Bei bisherigem YAML `protect_readings: false` ist Vollflächig der Anfangswert, bis eine Auswahl gespeichert wird. `protect_selector` wird für diese standardisierten Modi nicht ausgewertet. Runtime aktualisieren und Ressource auf `?v=2.2.7` setzen; persönliche PKG und Karten-YAML behalten.

## Installation V2.2.6

Runtime-Dateien und Assets übernehmen, Ressource auf `weather-station-premium.js?v=2.2.6` setzen. Persönliche PKG und Karten-YAML behalten. Der schwarze Innenbalken der Original-Rahmengrafik wird ausschließlich durch CSS ausgeblendet; Originalgrafik und beide Engines unverändert. Rückfall V2.2.5.

## Installation V2.2.5

Runtime-Dateien und Assets aus der aktuellen Installations-ZIP übernehmen, Ressource auf `weather-station-premium.js?v=2.2.5` setzen. Bestehende persönliche Karten-YAML und PKG V2.2.2 unverändert lassen. Hintergrund und Wetterglas laufen bis unter den unveränderten Rahmen; die Instrumente haben einen zur Kachelfuge passenden Innenabstand. Alle Info-i liegen unter der Wetterschicht und bleiben normal bedienbar (außer im ausdrücklich aktivierten Wischmodus). Rückfall: vollständige V2.2.4-Runtime und bisherige Ressourcen-URL.

## Installation V2.2.4

Alle Runtime-Dateien und Assets aus dem DEV-Installationspaket in das bestehende Kartenverzeichnis kopieren; Ressource auf `weather-station-premium.js?v=2.2.4` aktualisieren. Persönliche V2.2.2-PKG und persönliche Karten-YAML unverändert lassen. Die allgemeine PKG in der ZIP ist keine persönliche Ersatzdatei. Rollback: vollständiger bisheriger V2.2.3-Runtime-Satz und ursprüngliche Ressourcen-URL. Wetter-Icon-Größe im Zahnrad → Allgemein oder per Langdruck; beide Wetter-Engines unverändert.

## Installation V2.2.3

Vollständige Schritte und Quell-Zuordnung: **[AIE-PKG.md](AIE-PKG.md)**. Alle JS-Module und Assets nach `/config/www/js/weather_station_premium_card/` kopieren; Ressource `/local/js/weather_station_premium_card/weather-station-premium.js?v=2.2.3`. Neu erforderlich sind `premium-buttons.js`, `sky-evidence.js` und `assets/system-chevron-silver.webp`. Die bestehende persönliche V2.2.2-PKG kann unverändert weiterverwendet werden; für diesen Frontend-Wechsel ist kein HA-Neustart erforderlich. Bei Neuinstallation enthält die ZIP das weiterhin allgemeine Package `ecowitt_ws90_pkg_v2_2_2.yaml` mit Beispiel-IDs. Keine Package-Versionen parallel laden und keine persönliche YAML veröffentlichen.

Die vorhandene persönliche Karten-YAML und ihre Speicherkennungen bleiben erhalten. Die Standalone-Demo enthält ausdrücklich simulierte HA-Daten. Paket- und Browser-Prüfungen sowie verbleibende Vor-Ort-Abnahme stehen in [TESTS.md](TESTS.md).

## Änderungen V2.2.3

- Originale V2.2.1-Goldrahmen, Lichtreflexionen und blauer Active-State als gemeinsame Grundlage über Drawer, alle Menü-/Dialogebenen, Auswahlfelder und Wetterglas-Prototyp. Funktionale Größen und Originalgrafik-Bedienelemente bleiben erhalten.
- Tatsächliches transparentes, graviertes GewitterRadar-Raster-Chevron; unveränderte Dreh-/Drawer-Funktion. Mobile Seitenabstände gezielt auf die innere Rahmenbreite abgestimmt, vollständige kompakte Statusnamen und 5 px mehr Luft für die gesamte Instrumentenkopfgruppe.
- Ein Informationsdialog-Außenrahmen; bei geöffneten Mondphasen ist das Astronomie-Info-i einschließlich Klickfläche deaktiviert und ausgeblendet. Mondgrafiken, Halo, Reihenfolge und Berechnung unverändert.
- AIE-PKG und beide ursprünglichen Wetter-Engine-Dateien bleiben unverändert. Sichtbare Einordnung des nächtlichen Himmels bei fehlender AIE als astronomische Illustration mit unbekannter Bewölkung. Allgemeine lesende HA-Diagnose unter `diagnostics/ws90_heartbeat_diagnose.jinja` im Installationsarchiv; persönliche Variante ausschließlich lokal.
- Vollständiger V2.2.2-Rückfallstand bleibt separat erhalten. Echte HA-Geräte-/Registry-/Scheduler-Abnahme und reale Smartphone-/iPad-Prüfung werden nicht durch Browser-Simulation ersetzt.

## Änderungen V2.2.2

- Zentrale WS90-Kommunikation über echte Reports statt individueller Zehn-Minuten-Verwerfung; gültige Nullwerte, getrennte Datenqualität, dauerhafte 120/300-Sekunden-Grenzen und echte Wiederaufbaufenster.
- Lokale Dunkelheit mit Lux-Hysterese unabhängig von der Astronomie; Wetterpriorität und Bestätigungszeiten, Kondensation ohne fertige Wind-/Regenfenster, keine zusätzliche Nebel-Wartezeit.
- Kompakter dreigeteilter Header und horizontaler, explizit offen bleibender Steuer-/System-Drawer. Zahnrad separat erreichbar; originaler Silber-Chevron. Material aus der tatsächlichen GewitterRadar-Mondlegende einschließlich Konfigurationsfenster und verbindlichem Designmaster.
- One-Pager berücksichtigt die verfügbare Kartenbreite und Viewport-Höhe, HA-Sidebar und App-Kopfbereich. Auf schmalen Hochformaten bleibt gewöhnliches Scrollen möglich. Vier Icon-Größen und die nach oben öffnende Mondphasen-Einblendung bleiben erhalten.
- Eine gemeinsame Wetterscheibe über sieben Instrumenten, schmale Ziffernschutzbereiche und diagnosefähige Renderer-Ansteuerung. Beide Original-Engines, 38 Golden Masters, 38 Retina-Runtime-Grafiken und Premium-Assets bleiben erhalten.

## Frühere Entwicklungsstände

Die folgenden Abschnitte dokumentieren ältere Iterationen; deren frühere Installationshinweise gelten nicht als Upgrade-Anleitung für V2.2.2.

## V2.2.1 DEV · Wetterdarstellung Starr & Lebendig

- Zahnrad → Einstellungen → Allgemein → **Wetterdarstellung**: Starr (Classic Weather) und Lebendig (Living Weather). Die ausgewählte Darstellung wird sofort übernommen, ohne Karte, Kompass oder Historien neu aufzubauen.
- `weather-effects-classic.js` ist die byteidentische V2.1.0-Wetterglas-Engine; `weather-effects.js` ist die byteidentische V2.2.0-Engine von Claude. Der kleine Classic-Adapter deaktiviert die kontinuierliche Nebel-/Schneedrift, behält aber Wischen und Regeneration bei.
- Nur eine Live-Engine aktiv. Alte Canvas-Inhalte und Wischzustand werden beim Wechsel bereinigt, die alte Engine einschließlich Observern/Animationen zerstört. Der zusätzliche Himmel-Canvas ist im Classic-Modus ausgeblendet. Beide Varianten verwenden dieselben AIE-Zustände und den bisherigen Fallback. Der globale Effekte-Schalter bleibt maßgeblich.
- Die Auswahl wird lokal pro Browser und Karte gespeichert. Optional `weather_effects.engine: classic` oder `living` (Standard) in der YAML setzen. Gespeicherte Wahl hat Vorrang; die Werkseinstellungen stellen den YAML-Startwert wieder her. Keine zusätzlichen HA-Helfer.
- Der Wetterglas-Effekt-Prototyp bleibt eine separate Living-Vorschau, auch wenn Classic als Live-Modus ausgewählt ist. Während der Vorschau pausiert die Live-Engine.
- **Upgrade von V2.1.0 oder V2.2.0:** Das Package ist byteidentisch. Kein Austausch des bereits installierten V2.1.0-AIE-Packages und kein HA-Neustart für diesen Frontend-Wechsel erforderlich. Alle JS-Module inklusive `weather-effects-classic.js` und Assets bereitstellen; Ressource auf `?v=2.2.1` setzen. Der Heartbeat-Fix ist bewusst noch nicht Bestandteil dieses visuellen Updates.
- Browser/JS/Jinja-Testergebnisse in `TESTS.md`. Reale HA-Geräte und GPU-/Akkuleistung bleiben offen.

## V2.2.0 DEV · Wetterglas

- **Lebendige Scheibe:** Regentropfen schlagen ein, verschmelzen und laufen ab einer kritischen Größe ruckelnd ab; dabei hinterlassen sie Mikrotropfen und ziehen klare Spuren durch den Beschlag. Wind lässt sie schräg laufen. Beschlag wächst bei geringem Taupunktabstand und beschlägt gewischte Stellen vom Rand her wieder. Eisblumen wachsen vom Rahmen herein, Tropfen gefrieren zu Eisperlen, Wischen hinterlässt Kratzspuren. Schneeflocken bleiben haften und schmelzen über 0 °C zu Tropfen; unten wächst eine Schneekante.
- **Himmel hinter den Instrumenten:** eigener Canvas unter den Kacheln. Sterne/Milchstraße/Sternschnuppen nur nachts (Sonnenhöhe aus der Astronomie), volle Stärke nur bei `clear-night`, sonst gedämpft, da die WS90 keine Bewölkung misst. Wolken und fallender Regen/Schnee nur bei entsprechendem Effekt. Blitze nur mit zugeordneter `lightning_entity`.
- **AIE bleibt maßgeblich:** Der Effekt-Modus kommt unverändert aus AIE bzw. `weatherMode`. Regenrate, AIE-Regenklasse, Wind, Windrichtung, Temperatur, Taupunkt und Sonnenhöhe steuern nur die Darstellung. Keine Regensimulation allein wegen des Feuchtesignals.
- **Lesbarkeit & Akku:** Messwerte bleiben freier (`protect_readings`), 30 fps Standard, 15 fps bei reinen Sternennächten, Pause bei unsichtbarer Karte/Hintergrund-Tab, Standbild bei reduzierter Bewegung. Die Schleife stoppt, sobald nichts mehr zu animieren ist.
- **Zahnrad → Einstellungen → „Wetterglas · Effekt-Prototyp“:** Vorschau mit 10 Wetterlagen (inkl. „Live-Werte“), Reglern für Regenrate, Wind, Windrichtung, Temperatur, Taupunkt, Sonnenhöhe und Bewölkung, Gewitter, Wischen und 60-fps-Schalter. Klar als „Vorschau · simuliert“ gekennzeichnet; die Live-Effekte der Karte pausieren solange.
- Installation wie V2.1.0, Ressource auf `?v=2.2.0` ändern. Geänderte Module: `weather-effects.js`, `weather-station-premium.js`, `aie.js`; Package und Assets unverändert.

## V2.1.0 DEV

- HA-seitige AIE mit Messfenstern, Qualitätsprüfung, 29 meteorologischen/astronomischen Kandidaten plus technischen Statuswerten; Prioritäten, Neben-Zustände und Nebel-Hysterese.
- Wetterstatus oben mittig in allen acht Ansichten. Haupt-Icon öffnet Wetterjournal (24 h / 7 / 30 Tage), Neben-Icons die Detailansicht.
- Zahnrad: AIE, Zustandsfilter, Empfindlichkeit, Parameter, Icon-Auswahl, Effekte, Datenquellen und bestätigtes Zurücksetzen. HA-Helfer für serverseitige Einstellungen; lokale Icon-Präferenzen pro Browser, Karte und Benutzer.
- 38 neue Runtime-Icons mit 512 × 512 px, separater Golden-Master-Bestand mit originalen Bytes und Prüfsummen. Kein Löschen/Überschreiben alter Originale.
- AIE-basierte Regen-/Tau-/Nebel-/Schnee-/Frostsimulation, keine Regensimulation allein wegen des binären Feuchtesignals.
- Standalone-Demo mit simuliertem HA und bedienbaren Funktionen; tatsächliche Chromium-Vorschauen.
- Tests: fünf vorhandene JS-Suites, AIE-Jinja-Simulation, sieben Displaybreiten, acht Ansichten und AIE-Interaktionen. Echte HA-Konfigurationsprüfung, Safari/iPad und langfristige Kalibrierung noch erforderlich.

## Dokumentation früherer Entwicklungsstände (keine alten Installationspakete)

## Änderungen V2.0.3 DEV (2026-12-03)

- One-Pager: Sonne und Mond Azimut/Höhe oben links/rechts, native SVG über die gesamte Modulinnenbreite. Leeren vertikalen Raum abhängig von den tatsächlichen Kurven beschnitten, ohne geometrische Verzerrung oder Abschneiden von Markern; weiche Alpha-Maske nur in den äußeren 15 % der Plotbreite, zentrale 70 % unverändert. Master-Kurven und -Anordnung bleiben unverändert. Mondphasen-Chevron mittig zwischen den Mondzeiten, Panel öffnet weiterhin ohne Layoutsprung.
- Systemdiagnose im One-Pager rechts vor der Verfügbarkeit: Kondensator, Batterie und Empfang mit hochauflösenden metallischen Vektor-/CSS-Balken, echtem Sensorwert und Hover-Tooltip. Antippen öffnet metallisches Diagnosefenster mit Original-Schließen-X, aktuellem Status, letzter Aktualisierung, Minimum/Maximum/Durchschnitt und Recorder-Verlauf (24 h, 7 Tage, Monat, Jahr). Verfügbarkeit öffnet Entitätsliste; sie zeigt eine Momentaufnahme, keine erfundene Sammelzeitreihe. Fußzeile entfällt bei aktiver Diagnose; Versionsnummer dezent unten rechts.
- Goldene Sonne ab 10.000 lx, aus unter 5.000 lx (konfigurierbar), stärkerer Halo bei mindestens 0,02 V Spannungsanstieg über fünf Minuten Live-Beobachtung. Nur eine explizit zugeordnete Solar-Ladestatus-Entität kann eine Ladung bestätigen; kein Rückschluss auf Batterie/Netz. Fehlende Messwerte und nicht kalibrierte Balkenskalen werden ausdrücklich angezeigt. `%` für Batterie und dBm-Anzeigeskala für Empfang; andere Skalen und Warnschwellen optional, keine gerätespezifischen Annahmen.
- Icongrößenfeedback in gemeinsamer Karten-Overlay-Ebene statt im abgeschnittenen Kachelcontainer. Position an den äußeren Kartenrand angepasst; vier Stufen und lokale Speicherung unverändert.
- Neue optionale Gruppe `diagnostics` in beiden vollständig kommentierten Karten-YAML-Dateien. Die persönliche Zuordnung aller vorhandenen Entitäten bleibt erhalten. Bei `show_diagnostics: true` werden die bereits zugeordneten Sensoren automatisch genutzt; es sind keine weiteren Helfer notwendig. Die bisherige YAML bleibt ohne Ergänzung gültig.
- `demo-standalone.html` startet im One-Pager, enthält simulierte 15 Messentitäten, Wetter-/Wind-/Licht-Testschaltflächen, Ansichtswahl und bedienbare Diagnosefenster. Sie ist eine lokale Demo ohne Verbindung zur persönlichen HA-Installation. `diagnostics.js` ist ein neues Pflichtmodul; zusammen mit allen bestehenden JS und `assets/` kopieren. Keine alten Installationsarchive im ZIP. V2.0.2 bleibt separat unverändert.

## Änderungen V2.0.2 DEV (2026-12-03)

- Vier gemeinsame Instrumenten-Icongrößen: Klein, Mittel, Groß, Maximiert. Klick auf ein Icon schaltet alle gleichzeitig um, die Überschrift öffnet Details. `icons.tap_action: history` stellt die frühere Icon-Bedienung wieder her.
- `icons.size: medium`, `icons.tap_action: cycle_size`, `icons.remember_size: true` sind die Standardwerte. Speicherung pro Karte/Browser, optional mit `storage_key` separierbar. Keine Änderung der Kompassgröße oder Bedienelemente.
- Desktop 48/72/96/120 px, Tablet-Kartenbreite 480–899 px 40/64/88/112 px, schmale Karte 36/56/72/88 px (Mittel bis 350 px: 48 px). One-Pager kompakte Stufen 32/40/44/48 px bei knapper Höhe, sonst 48/64/80/96 px (bei schmaler Karte 40/56/64/72 px); Wunschstufe bleibt beim Wechsel erhalten. Sanfte Größenänderung und temporäres Soft-Fade-Feedback; Reduced Motion respektiert.
- Originalgrafiken, übrige Module und persönliches Regen-Package unverändert. Vollständig kommentierte YAML im ZIP.
- Geprüft: Browser-Interaktion und 28 Master-/40 One-Pager-Größenkombinationen, persistierte Einstellungen, Detailnavigation, Kompassidentität und Mondpanel ohne Höhenänderung; alle vier Node-Testsuiten. Der erste gemeinsame Browserlauf wurde durch das Laufzeitlimit beendet; beide Teilprüfungen liefen separat erfolgreich. Reale HA-Geräteabnahme steht aus.

## Änderungen V2.0.1 DEV (2026-12-03)
- Statische Toolbar: gleiche Buttonabmessungen bei Effekte AN/AUS, Wischen/Stopp, deaktivierten Zuständen und Ansichtsnamen. Bestehende Goldrahmen/Platin-Schrift und blaue Aktivfüllung bleiben erhalten.
- Windgeschwindigkeit mit Middledot und Herkunftsrichtung in dynamisch größtmöglicher metallischer Goldschrift, ohne Umbruch. Bei Windstill nur Beaufort 0 · Windstill, keine erfundene Richtung und kein zweiter Windstill-Text am Kompass. Beaufort-Bezeichnung ebenfalls Gold. Kompass-Größenfeedback, Federnadel, Farben und Historie bleiben erhalten. Bei extrem engem Layout stehen Messwertgruppen untereinander bzw. Beaufort unter dem Kompass und den Messwerten.
- Originale Premium-Schließen-X-Grafik in allen karteneigenen Menüs und Dialogen, sticky Header, 512px verlustfreies transparentes WebP. Regenassistent: Header-Statusselektor auf Toolbar beschränkt, damit die vier individuellen Prüfergebnisse bei HA-Updates erhalten bleiben.
- Neue achte Ansicht `one_pager`: nutzt bestehende DOM-Instrumente und Chart-Daten, dynamisches Layout nach Kartenbreite und verfügbarer Höhe (ResizeObserver und VisualViewport). 3 oder 4 Spalten im Querformat, 2 im Tablet-Hochformat, 1 auf schmalen Smartphones. In kurzem Querformat steht die Astronomy-Zone neben den unteren Messfeldern, nicht in einer zusätzlichen Zeile. Kompakte Stufen reduzieren Detaildekoration, zeigen Live-Werte, Chart-Verläufe und Zeitraumwerte; im knappen Layout sind die Zeitraum-Auswahl und ausführliche Statistik in der antippbaren Detailansicht verfügbar. Die Farbspektrum-Darstellung wird dort zugunsten der Digitalwerte reduziert, die gewählte Einstellung bleibt in anderen Ansichten erhalten. Wenn das Platzangebot nicht ausreicht, wird normal gescrollt, nicht abgeschnitten oder unlesbar herunterskaliert. Für eine möglichst bildschirmfüllende Ansicht die Karte in einer eigenen Panel-View nutzen. HA-Navigation und fremde Karten werden nicht verändert.
- Mondphasen im One-Pager standardmäßig geschlossen; per mittigem Hi-Res-Chevron nach oben als überlagerndes Panel geöffnet, ohne die Layout-Höhe zu ändern. Acht Originalmondgrafiken, Lunar Halo und Moon-Quelle bleiben erhalten. Chevron 512px verlustfreies transparentes WebP, sichtbare Bildfläche 36–44 CSS-Pixel, Originaldatei privat unter design-masters. Original-GR-Drehtransition `transform .16s ease,filter .16s ease` aus `frontend/modules/ui/i18n-settings.js` (Blob c2731681c482b469b1e20629ff68e921f7c3cb69); Links-Original aufwärts gedreht, bei Öffnung um 180° abwärts gedreht. Panel-Transition .24s; Reduced Motion respektiert. Lokale Speicherung optional.
- Neue YAML-Gruppe `one_pager` vollständig dokumentiert; bestehende YAML bleibt gültig. Zum Start `view.preset: one_pager` wählen (gespeicherte Ansicht hat Vorrang, falls remember true). Sensor-Package byteidentisch. Originale Messinstrumente behalten ihre Größen in anderen Ansichten.
- Tests: vier Node-Suites, alle zehn bisherigen Browser-Suites und neue V2.0.1-Suite mit 8 Viewport-Formaten, 6 Toolbarbreiten, 45 Windzuständen, Dialogaktualisierung und Mondpanel ohne Höhenänderung. Ansichts-Sammeltest zunächst durch Laufzeitlimit beendet; funktionaler Einzeltest ohne redundante Screenshots bestanden. Lokale Chromium-Simulation; reale HA-, iPad-/Android-/iOS-Abnahme und öffentliche Rechteprüfung ausstehend. Rückfall V2.0.0 unverändert.

## Änderungen V2.0.0 DEV (2026-12-03)
- Option C: goldene Serifentitel mit erhöhtem Zeichenabstand (lokale Georgia-/Times-Fallbacks), platinfarbene serifenlose Toolbar-Schrift mit mehrstufigem Textfarbverlauf und Schatten. Native Schaltflächen bleiben bedienbar; vier Buttons in einer Zeile.
- Originaler Goldrahmen aus GewitterRadar-Ortssuche (`frontend/modules/ui/skeleton.js`, Blob `96f831f2d0e2a114fa955f296c5e65120052efb1`, `.v407-location-search-dialog:before`): identischer 145°-Farbverlauf, 1,6-px-Maskenrahmen und Schatten. Eigene Lichtreflexionslagen und gestaffelte blaue Aktivzustands-Glasfüllung für kleine Buttons; kein Bild als Oberfläche. Die generierte Designvorlage ist nicht pixelidentisch nachgebildet. Der äußere Kartenrahmen bleibt Stahl.
- Außenklima: Verlauf von Luftfeuchtigkeit und Taupunkt gemeinsam in Master/Climate/Rain und in der separaten Historienansicht, unabhängig vom digitalen/Spektrum-Modus. Getrennte, eindeutig bezeichnete Skalen (% und °C bzw. °F), separate Durchschnittswerte und Taupunkt-Datenabdeckung. Clean/Ambient behalten ihre reduzierte Darstellung. Fehlende Taupunktdaten werden nicht ergänzt; alleinige Feuchtehistorie bleibt sichtbar.
- Alle Messwert-Line-Charts: dezenter, farbabhängiger Linien-Halo und Verlauf-Füllung bei einer Kurve bzw. zwischen zwei Kurven. Die Füllung folgt nur zusammenhängenden gültigen Messwerten; Kreuzungen werden aufgeteilt. Die Fläche zwischen getrennt skalierten Achsen ist keine physikalische Differenz. Keine Glättung erfundener Messwerte. SVG-IDs pro Instanz eindeutig. Regenbalken mit blauem Materialverlauf und Halo, Beschriftungen erhalten; Sonnen-/Mondkurven mit subtiler Leuchtkante.
- Keine neue YAML-Option. Persönliche YAML-Werte, Sensor-Package, Originalgrafiken, Kompass-, Recorder-, Astronomie- und Wettereffektmodule unverändert. V1.3.9 bleibt Rückfallversion.
- Tests: `python build-demo.py`, vier Node-Suites, `python tests/test-v200.py`, `test-v139.py`, `test-v138.py`, `test-v137.py`, `test-v136.py`, `test-v135.py`, `test-v134.py`, `test-compass-layout.py`, `test-views.py`, `test-browser.py` bestanden. Screenshots von Desktop-/Mobile-Außenklima und Toolbar visuell geprüft. Browser-Simulation, HA-/Companion-Abnahme und Rechteprüfung für öffentliche Releases offen.

## Änderungen V1.3.9 DEV (2026-12-03)
- Verfügbarkeitsstatus rechts unter dem Effektestatus; Toolbar unverändert einzeilig.
- Windgeschwindigkeit ohne Trennstrich; Zahl und Einheit untrennbar, Richtungslabel ohne Wortbruch. Messwerte bei zu schmaler Windkachel unter dem Kompass. Alle drei Kompassgrößen bleiben unterscheidbar. Größenlabel Kompakt/Premium/Maximiert erscheint nur beim Wechsel mit sanftem Skalieren und Ausblenden über 3 Sekunden, ohne zusätzliche Layoutsprünge; Reduced Motion berücksichtigt.
- Niederschlagsbalken: dezente Mengenwerte im Balken, bei kleinen Balken darüber; echte Nullwerte und fehlende Werte ohne Label. Zu schmale Balken unterdrücken Labels zur Vermeidung von Überlappungen; SVG-Tooltips und Detailhistorie bleiben verfügbar. Keine Änderung der Niederschlagsberechnung.
- Astronomy InfoZone: kompakte Ereignisreihen übereinander, Sonne Gold und Mond Original-GR-PRO-Blau. Desktop 5+2 Ereignisse, schmale Karten 2+2+1 und 2. Zuletzt erreichter Zeitpunkt des Tages wird durch zwei originale 5-px-Metalllinien markiert, ohne Tile-Fläche. Kein erfundener Zeitpunkt; aktueller Horizont-/Dämmerungsstatus getrennt. Azimut/Höhe kompakt darunter. Mondphase, Moon-Integration und Lunar Halo unverändert.
- Goldene Astronomy-Info-i-Schaltfläche mit Kurvenlegende, lokaler Näherung, Definitionen, Quelle und Halo-Erklärung; keine technische Legende auf der Oberfläche.
- Originale GR-Linien: `TheDaimos/gewitterradar`, `frontend/modules/ui/i18n-settings.js`, Git-Blob `c2731681c482b469b1e20629ff68e921f7c3cb69`, Selektoren `.help-standard-header::before`, `.help-standard::after`, `.help-pro-header::before`, `.help-pro::after`. Exakte Verläufe, Reflexion, Schatten, Maskierung, 5-px-Höhe und Radius; nur Selektoren und Positionierung an Ereignisse angepasst. Keine Änderung am GR-Repository.
- Keine neue YAML-Option. Vollständig kommentierte generische und persönliche Karten-YAML weiter enthalten; Werte unverändert, Sensor-Package byteidentisch. Alle Assets aus V1.3.8 bleiben unverändert. V1.3.8 bleibt Rückfallversion.
- Tests und Einschränkungen: siehe `CHANGELOG.md` und Entwicklungsdokumentation. Browser-Simulation, keine echte HA-/Companion-Abnahme.

## Änderungen V1.3.8 DEV (2026-12-03)
- Vier neue, vom Betreiber ausgewählte Instrumentembleme: Thermometer Hitze/Frost, Tropfen mit Prozentzeichen, Aneroid-Barometer, strahlende Sonne. Originales GewitterRadar-Info-i als Informationsbutton. Transparente WebP-Laufzeitgrafiken mit 520 × 520 Pixeln; einheitliche sichtbare Durchmesser. Bestehende Wind-/Regenmotive nur in zusätzliche, normierte Laufzeitgrafiken umgerechnet, Originaldateien bleiben erhalten.
- Durchschnitt bzw. Niederschlagssumme gemeinsam mit Label zentriert als „Ø im Zeitraum“ / „Summe im Zeitraum“; Messwert größer in Instrumentenfarbe. Keine doppelte Summe im Regen-Statistikfeld. Technische Methoden- und Quellenhinweise im Info-i, Warnung über unvollständige Daten weiterhin auf der Karte. Zusätzliche Messfelder für Taupunkt, Taupunktabstand, absolute Feuchte und UV-Index harmonisiert.
- Windgeschwindigkeit mit Himmelsrichtung (16 Richtungen, deutsche Abkürzungen), Windstill bei 0, fehlende Richtung nicht erfunden. Gradzahl und Richtung zusätzlich unter dem Kompass. Beaufort mit Bezeichnung. Böenrichtung nicht abgeleitet. Historie nutzt `wind_unit`; Kompass-Farbschwellen bleiben in km/h.
- Info-i öffnet Messgrößen- und Berechnungsinformationen mit Recorder-Abdeckung, Quelle und Schaltfläche für native HA-Entitätsdetails. Beim Regen bleiben Einrichtungsassistent und Kopierfunktionen erhalten.
- **Ab dieser Version enthält jedes ZIP eine vollständig kommentierte `beispiel.yaml`** mit erlaubten Werten, Schaltern, Einheiten, Standardwerten und Fallbacks. Neue YAML-Optionen müssen in derselben Iteration dokumentiert werden. Persönliches ZIP zusätzlich mit `ecowitt_ws90_card.yaml` (vollständige konkrete Konfiguration) und unverändertem `ecowitt_ws90_pkg.yaml`. Die Kommentare gehen in HA ggf. verloren, die Datei bleibt Referenz. `design-masters/` im persönlichen ZIP enthält die ausgewählten und alternativen Originalgrafiken; nicht in den HA-Webordner kopieren.
- Aktualisierung: alle JS-Dateien und `assets/` kopieren. `ecowitt_ws90_card.yaml` als Karten-YAML in Lovelace übernehmen, wenn gewünscht. Bereits installiertes Package nicht erneut anlegen. `sensor.moon_phase` ggf. an eigene Integration anpassen (berechneter Fallback aktiv).
- Tests: `python build-demo.py`, alle vier `node tests/*.mjs` einzeln, `python tests/test-v138.py`, `test-v137.py`, `test-v136.py`, `test-v135.py`, `test-v134.py`, `test-compass-layout.py`, `test-views.py`, `test-browser.py` bestanden. Neuer Test: sechs Statistikfelder, sieben Breiten 320–1920 px, Icon-Laden, Zentrierung, 16 Richtungen, Windstille, fehlende Richtung, m/s und km/h, HA-Entitätsereignis, Regenassistent, fehlende / unvollständige Daten. 35 bestehende Ansichts-/Breitenkombinationen und 18 Wetter-/Ansichtskombinationen ebenfalls erfolgreich. Ein initialer Sammeltest wurde durch Laufzeitlimit unterbrochen; Kompass-Test separat erfolgreich wiederholt. Simulierte HA-Daten, physische HA-/Companion-Abnahme und Rechteprüfung für öffentliche Releases offen. Keine Änderung an Kompass-, Recorder-, Astronomie- oder Wettereffekt-Algorithmen.

## Änderungen V1.3.7 DEV
- Einzeilige Toolbar mit kompakten Beschriftungen; Statushinweis separat.
- Sonnenzeiten links, Mondzeiten rechts; acht Originalgrafiken.
- Halo nur um die aktive Mondphase, ohne Clipping durch die Mondkachel; stufenlos nach berechneter Beleuchtung, Neumond ohne und Vollmond maximal. Separat abschaltbar.
- HA Moon als bevorzugte Quelle wenn beide Schalter true; calculated-only, integration-only und beide false (keine Mondphasenanzeige) werden unterstützt. Geometrie und Beleuchtung bleiben lokale Näherungen. Quelle sichtbar; fehlende Integration fällt nur bei calculated=true zurück.
- Bestehendes `astronomy: true` bleibt kompatibel. `astronomy: false` oder `enabled: false` schaltet die Astronomiekachel ab.

```yaml
astronomy:
  enabled: true
  calculated: true
  moon_integration: true
  moon_entity: sensor.moon_phase
  moon_halo:
    enabled: true
    intensity: 0.7
```

Die Entity-ID muss der tatsächlich installierten Moon-Integration entsprechen. Die Integration meldet nur eine Phase, keinen exakten Beleuchtungsgrad. `intensity` liegt zwischen 0 und 1. Bei fehlender Standortposition und gültiger Integration bleibt die Phase sichtbar, der Halo nutzt dann eine nominale Phasenstärke. Keine HA-Konfigurationsänderungen durch die Karte.

### Prüfungen V1.3.7
`node --experimental-default-type=module tests/test-moon-selection.mjs` und `python tests/test-v137.py` prüfen die vier Schalterkombinationen, acht Integrationszustände, Rückfall und Wiederkehr, Halo-Extrema und Ausschalter, einzeilige Toolbar und Ausrichtung bei sechs Breiten 320–1920 px. Zusätzlich wurden die bisherigen Browser-, Kompass-, View-, Historien-, Regenassistenten- und Mondphasen-Tests ausgeführt. Simulierte HA-Daten; tatsächliche HA-/iOS-/Android-Abnahme bleibt offen. Originale Kompassmechanik und Assets sind unverändert.

## Änderungen V1.3.6 DEV (2026-12-02)
- Größere Premium-Icons (Header 88 × 72 px, Instrumentbilder 66 × 66 px; responsive reduziert).
- Acht originale Mondphasen unter der astronomischen Bahn, aktuelle Phase mit Lichtkante hervorgehoben, Beleuchtung separat. Acht Spalten breit, vier schmal. Synodischer Monat im Mittel 29,53 Tage.
- Tests: Mondgrafiken und aktive Phase bei fünf Breiten, acht Phasenklassen, keine aktive Phase bei fehlendem Standort; 35 Ansichts-/Breitenkombinationen, Regenassistent, Kompassgrößen, 8 Historien- und 14 Assistentenprüfungen erfolgreich in der lokalen Simulation.
- Persönliches Sensor-Package unverändert. Kein Eingriff in HA.

## Änderungen V1.3.5 DEV (2026-12-02)
- Niederschlagsassistent über das Info-Symbol oder die neue Schaltfläche „Einrichtung öffnen“ bei fehlender Konfiguration. Er prüft die zugeordneten Sensoren, Einheit mm, Verfügbarkeit, explizite Zählerbestätigung, total_increasing und echte Stundenstatistik-Werte der letzten sieben Tage. Fehlende Statistik und fehlende Berechtigung werden getrennt angezeigt. Keine automatische Bestätigung, kein Eingriff in HA.
- Passendes Package und YAML-Ergänzungen kopierbar, alternativ Text manuell markieren; kein zweites Package vorgeschlagen, wenn ein geeigneter Langzeitzähler bereits zugeordnet ist. Bestehende native total_increasing-Sensoren benötigen keinen zusätzlichen Helfer.
- Nicht bestätigte oder inkompatible Regenquellen liefern weiterhin keine erfundene Periodensumme. Sensorwert wird getrennt gekennzeichnet. Bei Wechsel der Zählerklasse wird der Regenhistorien-Cache neu ausgewählt. Alle bisherigen Ansichten, Mondassets, Federnadel und Wettereffekte bleiben erhalten.
- Lokale Tests: 14 Assistenten-Assertions, 8 Historienprüfungen, Astronomie/Wetter, Dialog/Kopieren/Recorder (simuliert), 35 Ansichts-/Breitenkombinationen, 18 Wetter-/Ansichtskombinationen und Kompassregressionen bestanden. HA/Companion-App-Realtest offen.

## Sensor-Package
Die Datei `ecowitt_ws90_pkg.yaml` gehört nach `/config/packages/`, **nicht** in den JS-Ordner. In der persönlichen ZIP ist sie bereits für die konkrete WS90 konfiguriert; im öffentlichen GitHub-Quellcode enthält sie nur eine Beispiel-ID, die ersetzt werden muss. Alternativ generiert der Assistent das Package passend zur aktuell hinterlegten Entität. Nur eine der Package-Varianten verwenden (nicht zusätzlich `rain-total-template.yaml` installieren). Packages müssen bereits eingebunden sein, z. B. `homeassistant: packages: !include_dir_named packages` als korrekt eingerücktes YAML. HA-Konfiguration prüfen und neu starten. Die erzeugte Entity-ID prüfen, dann unter `entities: rain_total` zuordnen. `rain_mode: cumulative` nur für bestätigten kumulativen Originalsensor verwenden. Langzeitstatistik beginnt erst mit Einrichtung des neuen Sensors, soweit Recorder ihn erfasst. Eine tatsächliche Zählerrücksetzung gilt nur bei `total_increasing` als neuer Zählerzyklus.

## Änderungen V1.3.4 DEV (2026-12-02)
- Versionsnummern künftig fortlaufend: V1.3.4, danach V1.3.5 usw.
- Wind-Fokus: ab 960 CSS-Pixel Kartenbreite Kompass und Historie nebeneinander; darunter gestapelt. One-Touch-Größen und Original-Federmechanik bleiben erhalten.
- Astronomy und Clean: volle verfügbare Breite, randseitig weich ausgeblendete Kurven; acht originale Mondphasen des Nutzers als 320px WebP, aktuelle Phase auf Bahn und in der Info; Ambient bei sichtbarem Mond. Phasenbilder sind Klassen, Beleuchtung/Position separat berechnet.
- Weather Effects: subtile Atmosphäre in Clean/Ambient und Stationshintergrund. Optional `entities.weather: weather.<entity>` für tatsächliche Wetterzustandsangaben (Sonne, klarer Nachthimmel, Nebel); ohne Wetterentität nur Tages-/Nachtlicht aus Sonnenstand und lokale Regen-/Tau-/Frostsimulation. Keine Wolken-/Nebel-/Frostmessung behauptet. Alle Effekte aus über bestehenden Schalter; Wasser/Eis weiterhin wegwischbar.
- Rain: Außenklima mit Taupunktpotenzial, Temperatur, berechneter absoluter Feuchte und Feuchteverlauf. Keine Oberflächenmessung.
- Vorherige YAML kompatibel; optionaler Wetterzustand ist nicht erforderlich.

## Prüfstatus V1.3.4
- Node: 8 Historienprüfungen, Wettermodus und Astronomie-Plausibilität. Chromium: 35 Ansichts-/Breitenkombinationen; drei Kompassgrößen bei fünf Breiten im Master und fünf im Wind-Fokus; 18 Wetter-/Ansichtskombinationen; vollständige Breite von Sonne & Mond; Mondbild tatsächlich geladen; keine Browserfehler. Vorhandene Frost-/Wisch- und Kompassregressionen bestanden. Keine reale Home-Assistant-/iPad-/WebKit-Abnahme.
- Lokale Wettereffekte sind Illustrationen; insbesondere Luftfrost ist keine gemessene Eisablagerung. Die optional konfigurierte Wetterentität bestimmt klare Sonne, Sterne oder Nebel; sie kann vom örtlichen Sensor abweichen. Mondphase ist eine von acht Bildklassen, keine Echtzeitaufnahme; Astronomie weiterhin Näherungsrechnung.

## Änderungen DEV 3 — View System V1
- Sieben funktionale Presets: Master, Clean, Climate, Wind, Rain, Astronomy, Ambient. Auswahl im Header, gespeicherte Wahl pro Browserprofil und Karte; `view.preset`, `view.density`, `view.remember`. Eindeutiger `storage_key` optional. Master bleibt Standard.
- Clean: große Temperatur, kompakte Live-Messwerte, reduzierte Astronomie. Ambient: Temperatur, Feuchte, Taupunkt und Wind; übrige Ansichten über Header erreichbar.
- Climate: großer Feuchtigkeitsspektrum-Bereich, Temperatur und Luftdruck, Taupunkt, weitere Live-Messwerte. Wind: großer Originalkompass mit unveränderter Federinstanz, vollständige Wind-/Böenkurve. Rain: großes Histogramm, Temperatur und Feuchte. Astronomy: horizontale Sonnen-/Mondbahnen im Vordergrund, Licht/UV.
- Temperatur-/Taupunktkurven (gleiche Einheiten) und Wind-/Böenkurven (in konfigurierter Windeinheit) nutzen denselben Zeitraum; Sekundärserie nur mit verfügbaren historischen Daten. Maximalböe zusätzlich. Keine erfundenen Daten.
- Klare Scheibe im Header: vollständiges Freiwischen mit konfigurierter Neubildung. Wischmodus und Effekte an/aus erhalten.
- 35 Ansicht-/Breitenkombinationen (360/390/768/1024/1280 CSS px) in Chromium geprüft, einschließlich Dialogauswahl, Überlauf, Dom-Identität, Kompassanimation, Historiennavigation, Speichertest, Detailgrad, leere Scheibe. Vorherige Tests bestanden. Keine reale HA-/WebKit-Abnahme.
- Grafische Arbeitsstufe, nicht die endgültige fotorealistische Gestaltung: separate neue Hi-Res-Mastergrafiken für alle Presets, analoge Thermometer-/Barometer-Instrumente, GR-Mondbilder, historische Windrose, Regenkalender/Regendauer, automatische Wetteransicht bleiben offen. Regenzählersemantik nicht bestätigt. Focus-Views nutzen zwei Spalten für Nebenmodule, sofern Platz; Master respektiert 1/2/3 Spalten. Rain-Sensorwert in reduzierten Ansichten ausdrücklich kein Periodentotal.

## Änderungen DEV 2
- Tap auf Kompass: Kompakt → Premium → Maximized. Original-SVG und Federinstanz bleiben erhalten.
- Windgeschwindigkeit und Böen vertikal neben dem Kompass, rechts oder links konfigurierbar.
- Historie bleibt bei allen Größen gleich breit und 74 CSS-Pixel hoch. Tap auf Diagramm oder Überschrift öffnet Windhistorie; Böenhistorie separat in der Detailansicht.
- `compass.size`, `values_position`, `remember_size`, `tap_action`; optional `storage_key` zur Unterscheidung mehrerer Karten mit gleichen Entitäten. Speicherung pro Browserprofil/Origin, nicht synchronisiert.
- Browserlayout bei 360/390/768/1024/1280 px getestet. Gleiche DOM-Identität von SVG, Federobjekt und Diagramm während Größenwechsel bestätigt. Speichertest mit simuliertem localStorage (Browsernavigation in Testumgebung blockiert). Keine echten HA-Gerätetests. Die sieben Ansichts-Presets waren in DEV 2 noch offen; siehe DEV 3.
- `python tests/test-compass-layout.py` führt diese Tests aus. Bei schmalen Spalten ist Maximized durch lesbare Windwerte begrenzt. DEV 2 zeigte Windgeschwindigkeit; DEV 3 ergänzt die gemeinsame Böenkurve.

## Änderungen DEV 1
- Generierter Edelstahl-Master als optimiertes WebP, 9-Slice-Rahmen und Feuchtigkeitsinstrument. Original-Master separat erhältlich, kein Stockfoto.
- Tap auf Feuchtigkeitswert: Spektrum → Digital → Historie. Taupunkt und Abstand bleiben sichtbar. Wahl lokal gespeichert.
- Windstille/Messausfall löscht den visuellen Nadelwinkel nicht mehr. Die originalen Federparameter bleiben unverändert. Kein künstlicher Windverlauf.
- Horizontale Sonnen-/Mondhöhenkurven mit approximierten lokalen Ereigniszeiten (kein Zenit-Versprechen). Mondauf-/untergang approximiert ohne vollständige topozentrische Korrektur. GR-Mondbilder noch nicht eingebunden.
- Weather Effects und Wischmodus im Header; auf Mobile zweite Kopfzeile. Bestehende Canvas-Effekte erhalten.
- Responsive 1/2/3 Spalten; Bluetooth-Signalstärke optional im Diagnosefooter.

## Tests
`node tests/test-history.mjs`, `node tests/test-effects-astronomy.mjs`, `python tests/test-browser.py` (Playwright + Chromium unter /usr/bin/chromium). Browserprüfung mit simuliertem HA: Zwischenpositionen nach Windstille, gleichbleibende Updates, Violett, 3 Ansichten, Header, 360/390/768/1024/1280 px, Frost/Wischen/Deaktivieren. Keine echten HA-/iPad-/iPhone-Tests. Die vollständige grafische Annäherung an den Master, Rundthermometer, Barometer, GR-Mondassets und Veröffentlichung stehen aus. Keine persönlichen Entitäten im öffentlichen Beispiel. Kein öffentliches Release.

---

## Historische Dokumentation V1.2.0 (Rückfallreferenz; Ressourcenpfad oben verwenden)

# Weather Station Premium 1.2.0

Eigenständige Lovelace-Karte, lokal, ohne Cloud oder externe Grafikbibliothek. V1.1.0 und V1.0.0 bleiben unangetastet. Alle Sensor-Entitäten werden per YAML zugeordnet.

## Installation

1. Den Inhalt dieses Ordners nach `/config/www/js/weather_station_premium_card/` kopieren. Wichtig: `compass.js`, `history.js`, `weather-effects.js`, `astronomy.js` und den kompletten `assets`-Ordner ebenfalls kopieren, nicht nur die Hauptdatei.
2. In HA → Einstellungen → Dashboards → Ressourcen die bisherige Ressource bearbeiten (nicht doppelt hinzufügen): `/local/js/weather_station_premium_card/weather-station-premium.js?v=1.2.0`, Typ JavaScript-Modul. Bei Cache-Problemen Frontend neu laden, ggf. App-Cache leeren.
3. `beispiel.yaml` in eine manuelle Lovelace-Karte übernehmen, **alle Beispiel-Entity-IDs durch echte IDs ersetzen**. `type` ist wie in V1.0.0 `custom:weather-station-premium`. Kein HA-Neustart für reine Frontend-Dateien erforderlich.
4. Karte über die volle verfügbare Breite platzieren (Sections: 12 Spalten); Dashboard-Karte für Desktop ggf. über mehrere Abschnitte verbreitern.

## Bedienung

- Sechs gleichwertige Hauptbereiche: Temperatur, Wind, Niederschlag, Außenklima (Feuchte + Taupunkt), Helligkeit + UV, Luftdruck.
- Kurzer Tap auf Zeitraumbeschriftung: nächster Zeitraum. Pfeil antippen oder 500 ms gedrückt halten: Menü. Maus-Rechtsklick bzw. Pfeil-nach-unten-Taste geht ebenfalls.
- Tap auf Instrument-Icon oder Diagramm: Detailansicht; Chevron zurück. Taupunkt, UV und Böen haben eigene Detailhistorien. Info-Icon: HA-Entitätsdialog.
- Tag/Nacht: Sonnenstand aus HA-Standort (astronomische Näherung), nicht feste Uhrzeiten. Zeiträume in der HA-Zeitzone; „Monat“ und „Jahr“ sind laufender Kalendermonat bzw. laufendes Kalenderjahr, „letzte 7 Tage“ rollierende 168 Stunden. Rohwerte zeitgewichtet, Stundenwerte näherungsweise. Helligkeit in Lux (nicht Sonnenscheindauer). Windhistorie in der Einheit der Quell-Entität; Live in `wind_unit`.
- Niederschlag: Summe, nicht Mittelwert. Das Widget zeigt absichtlich keinen Quell-Zählerstand als Periodensumme an. Für die kurzen Zeiträume muss die Quelle ein kumulativer Zähler sein; `rain_mode: cumulative` nur aktivieren, wenn das sicher geprüft wurde. Bei `state_class: total_increasing` wird das automatisch akzeptiert. Für Monat/Jahr ist ein `total_increasing`-Sensor erforderlich, optional über `entities.rain_total`. Eine nicht verifizierte oder inkrementelle Quelle wird nicht blind summiert. Sinkende Zählerstände werden nur bei `total_increasing` als Reset interpretiert; keine rückwirkend erfundenen Daten. Rohwertänderungen über Zeitgrenzen sind nur bis zur Auflösung des Recorders bekannt. Lücken/Teilabdeckung werden angezeigt; HA-Ausfälle oder unveränderte Sensoren, die nicht als unavailable markiert wurden, sind über den Recorder nicht immer zu erkennen.
- Recorder: kurze Zeiträume über REST History; Monat/Jahr über stündliche Langzeitstatistik plus aktuellem Rohverlauf, mit Fallback auf höchstens 7 Tage Rohverlauf, wenn keine Langzeitstatistik vorhanden ist. Standard-Retention in HA i.d.R. 10 Tage für Rohwerte; keine rückwirkende Statistik für zuvor nicht erfasste Entitäten. Eine Statistik ist nur verfügbar, wenn HA diese tatsächlich erzeugt. Monats-/Jahres-Tag/Nacht-Mittelwerte sind aufgrund der Stundenaggregation Näherungen. Daten können fehlen; „—“ ist kein Nullwert.
- Windkompass: SVG-Grunddesign A aus GewitterRadar, originale Nadelpfade, Skalenmaße, Farbverläufe (Grau, Blau, Rot; Violett ergänzt), Feder-Dämpfer-Modell mit originalen Parametern. Wind und Böen statt Blitzrate als Intensität, Windrichtung zeigt Herkunftsrichtung. Bei Windstille ausgegraut, bei ungültigem Richtungssensor ebenfalls. Reduzierte Bewegung wird respektiert. Farbgrenzen in km/h, konfigurierbar. Kein externer Zugriff zur Laufzeit. Original-PNG-Rahmenvarianten B–F sind in diesem Build nicht enthalten; exakte Zuordnung des Screenshot-Rahmens offen. Grafische Auskopplung ohne Blitzmarkierung und ohne die GR-Kalibrier-/Auswahloberfläche, kein pixelidentisches 1:1-Rendering garantiert.

## Herkunft Kompass

- https://github.com/TheDaimos/gewitterradar/blob/main/frontend/modules/instruments/compass.js (Blob bb1c71367fab8416fb16245ed440dbcb82f51a12; Federparameter und Integrator)
- https://github.com/TheDaimos/gewitterradar/blob/main/frontend/modules/ui/skeleton.js (SVG-Grafik)
- https://github.com/TheDaimos/gewitterradar/blob/main/frontend/modules/instruments/compass-scale.js (Skalengeometrie A)
- Originale vier WebP-Icons aus Nutzer-Uploads unverändert. Sonstige Symbole über HA MDI. Keine neue Grafik generiert.

## Teststatus

Lokale Browser-/Simulationstests mit Mock-HA, keine direkte Installation im echten HA. Entity-IDs und tatsächliche Zählersemantik vor Produktivbetrieb prüfen. `demo.html` simuliert Messwerte und historische Verläufe; im Browser über einen lokalen HTTP-Server öffnen, nicht als echte Messdaten verstehen.

## V1.2.0 – Weather Effects / Glass Surface

- Eine transparente Glasschicht mit Reflexionen liegt über den Instrumenten. Im Normalmodus ist die Canvas nicht interaktiv und blockiert keine Schaltflächen, Long-Press oder das Scrollen.
- Schalter **Weather Effects AN/AUS**: lokale Browserpräferenz je Kartenname und Temperaturentität (bei `enabled: false` startet die Karte aus; der Schalter kann sie zur Laufzeit einschalten). Die dezente Glasreflexion bleibt als Designelement erhalten. Die Wettereffekte selbst sind vollständig abschaltbar.
- **Scheibe wischen** aktiviert den Wischmodus. Mit gedrückter Maus oder Finger über die Scheibe ziehen: lokal werden sämtliche Wettereffekte entfernt, nicht die Instrumente. Anschließend Wischen beenden, um normal zu scrollen und die Karte zu bedienen. Die Steuerelemente bleiben erreichbar. Die Fläche bleibt bei unverändertem Wetterzustand und HA-Updates erhalten, beim Größenwechsel wird die Maske skaliert. Nach der konfigurierten Wartezeit wachsen Effekte langsam nach; `regrow_seconds: 0` deaktiviert das Nachwachsen. Ein Wechsel des Wetterzustands baut die Oberfläche neu auf.
- Priorität: Frostsimulation bei gemessener Lufttemperatur ≤ 0 °C, sonst Regen (binärer Regensensor oder positive Regenrate), sonst Taupunktnähe (Abstand ≤ `dew_threshold`, Standard 2 K, oder relative Luftfeuchte ≥98 %), sonst klar. Celsius/Fahrenheit/Kelvin werden unterstützt. Die Simulation ist kein Nachweis echter Oberflächentemperatur, Vereisung oder Kondensation. Regenzählerstand allein löst keinen Regeneffekt aus.
- Tropfen mit Lichtreflexionen und Laufspuren, feinste Kondensationstropfen und prozedural erzeugte Eisblumen; keine Stockfotos eingebunden. Die Effekte sind statisch, abgesehen vom interaktiven Freiwischen und dem zeitverzögerten Nachwachsen. Die Canvas-Auflösung ist begrenzt, es gibt keine permanent laufende Partikelanimation.
- Einstellungen siehe `beispiel.yaml`. `weather_effects: false` startet deaktiviert. Alle vorhandenen Entitätszuordnungen und Regen-/Historienoptionen bleiben kompatibel.

## Sonne & Mond

Gemeinsames horizontales Himmelsdiagramm: außen Horizont (0° Höhe), innen Zenit (90°); Azimut 0° Nord, 90° Ost, 180° Süd, 270° West. Goldene Sonnenbahn, gestrichelte silberblaue Mondbahn, Marker für aktuelle Richtung/Höhe. Unter dem Horizont befindliche Objekte werden hohl am Rand dargestellt. Bahnen beziehen sich auf den heutigen lokalen Kalendertag in der HA-Zeitzone, nur sichtbare geometrische Abschnitte werden gezeichnet. Mondphase und beleuchteter Anteil werden näherungsweise aus dem geozentrischen Winkel berechnet. Berechnung lokal aus `hass.config.latitude`/`longitude`, Uhrzeit und Zeitzone; keine neue HA-Integration, keine Cloud, kein Standortzugriff des Browsers. Aktualisierung je Minute. Keine hochpräzise Ephemeride (insbesondere Mondparallaxe und Refraktion nicht berücksichtigt). Abschaltbar mit `astronomy: false`.

## Kompass V1.2

Der bestehende SVG-Hammerschlagfilter `hammerSteel` und die Federmechanik bleiben unverändert. Kein PNG-Rahmen. Die exakte historische Bezeichnung „Hammerschlag Rustikal“ konnte im geprüften aktuellen GR-Quelltext nicht separat verifiziert werden; verwendet wird weiterhin SVG A mit Hammerschlagfilter. Keine pixelgenaue Identitätszusage.

## Demo V1.2

`demo-standalone.html` enthält alle Module und Bilder eingebettet. Über „Wetter“ zwischen klar, Regen, Tau und Frost wechseln; „Wind ändern“ testet die originale Federanimation. Alle Messwerte und Historien der Demo sind simuliert, die Sonne/Mond-Position wird für den simulierten Standort berechnet. Die Browserprüfung erfolgt mit Mock-HA, nicht in der realen Companion-App.

Test V1.2.0: Chromium Desktop (Regen/Tau/Frost, lokales Wischen, AUS, Historiennavigation, Nadelfarbe, Himmelsdiagramm); Chromium mobile Touch-Emulation (Pointer-Ereignisse und transparente Wischspur bei stabiler Kartengröße); acht bestehende Historientests sowie Effektzustands- und astronomische Plausibilitätstests. Keine iOS-/Android-Realgeräteabnahme.

## V1.3.6
Größere originale Premium-Icons und vollständige Mondphasenleiste unter Sonne & Mond. Aktuelle Phasenklasse hervorgehoben, Beleuchtungsgrad separat. Acht Spalten auf breiten Karten, vier auf schmalen. Mittlere synodische Periode rund 29,53 Tage; tatsächliche Perioden variieren. Keine Änderung der Regenlogik.
