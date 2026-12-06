# Claude – separater Entwicklungsauftrag Wettereffekte

Status: ÜBERGABE AN CLAUDE – Betreiber hat die Übergabe für Stufe 1 (V2.3.0 DEV) ausdrücklich beauftragt. Startbedingung: erfolgreicher Abschluss des [V2.2.9-Remote-Laufs 47324261919](https://github.com/TheDaimos/EcoWitt_WS90_WeatherStation_Pub/actions/runs/47324261919). Der letzte V2.2.9-Code-/Teststand ist 7c1b784a05200da551241f23ee29d46c29c52ce6; nach der Übergabedokumentation den tatsächlichen aktuellen Remote-HEAD von feature/v1.3-premium-redesign ziehen und verifizieren. ChatGPT beendet seine Entwicklungsphase mit dieser Übergabe. Nur Claude arbeitet anschließend aktiv, bis der Betreiber ausdrücklich zurückübergibt. Keine parallelen Änderungen. Stufe 1 umfasst die direkt zwischen Betreiber und Claude abgestimmten Wettereffekt-Verbesserungen; die nachstehenden Punkte sind zusätzliche Abnahmekriterien, keine Aufforderung zur Doppelentwicklung.

## Abgrenzung
Claude verantwortet die visuelle Darstellung, Rendering, Animationen und Performance der Wettereffekte. ChatGPT verantwortet AIE, Zustandsgewichtung und Effektzuweisung sowie UI außerhalb der Wettereffekte. Die bestehende hochwertige Darstellung ist Referenz; keine unnötigen Stiländerungen. AIE- und Heartbeat-Logik, persönliche PKG, Icon-Galerie und Instrumentenlayout nicht verändern. Keine persönlichen Zuordnungen veröffentlichen.

## Auftrag
### Globale Wetterglas-Überdeckung – drei Modi (ersetzt AN/AUS)

**Stand V2.2.7: von ChatGPT auf ausdrücklichen Betreiberauftrag bereits implementiert und automatisiert geprüft.** Die nachfolgenden Regeln bleiben Abnahmekriterien, kein erneuter Implementierungsauftrag. Gemeinsamer CSS/SVG-Kompositor in station-controls.js, Menü und Live/Vorschau-Anbindung vorhanden; seit V2.2.8 nur gezielte Wischfreigabe-/Regenerationsänderungen an den Renderern; deren Zeichenalgorithmen blieben erhalten. V2.2.9 hat beide Renderer byte-identisch übernommen. Nur bestätigte verbleibende visuelle Probleme nach Freigabe bearbeiten. Siehe V2.2.7-DEV-HANDOFF.md und V2.2.7-DELIVERY.json.

Einstellungen → Effekte → Wetterglas-Überdeckung. Eine gemeinsame Einstellung für **alle Ansichten/Presets**, sämtliche Instrumentenkacheln einschließlich Sonne & Mond sowie Detailansichten mit entsprechenden Instrumenten. Keine Sonderbehandlung der Temperaturkachel. Gilt für Desktop, Tablet, Smartphone, Classic und Living, Live und Vorschau. In vorhandener lokaler Einstellungsspeicherung persistieren und unmittelbar anwenden, ohne Neustart des Renderers.

1. **Vollflächig:** Effekte über die gesamte Kachel einschließlich Messwerten, Einheiten, Instrumenten-Icon, Titel, Info-i und Diagrammen; keine Schutzmasken für Instrumente.
2. **Messwerte freihalten** (Standard): Messwerte einschließlich Einheiten mit natürlichen weichen ovalen/Kapsel-Schutzmasken schützen; Instrumenten-Icon, Titel, Info-i, Diagramme und übrige Flächen bleiben unter dem Wetterglas.
3. **Messwerte & Instrumentenkopf freihalten:** zusätzlich das große Instrumenten-Icon links neben dem Titel und den Titel selbst schützen. Separate natürliche, weich auslaufende Masken, kein durchgehender freigestellter Balken. Das Info-i rechts bleibt immer unter dem Wetterglas.

In allen drei Modi: Kachelzwischenräume und Kachelhintergründe durchgehend von Wettereffekten überdecken lassen; alle Kacheln visuell konsistent behandeln. **Das Marken-/Stationslogo (Wolken-Icon oben links neben „Wetterstation“, .aie-brand .brandimg) bleibt ausnahmslos im Vordergrund und wird nie durch Wettereffekte überdeckt.** Es ist kein Instrumenten-Icon und seine Priorität ist unabhängig von der Überdeckungswahl. Info-i dagegen stets zweitrangig und normal bedienbar, außer im expliziten Wischmodus. Keine Schutzmaske für Info-i, auch nicht im Modus 3. Bestehende Wetteremblem-Galerie und sonstige Bedienelemente nicht nebenbei umgestalten.

Schutzmasken: weich auslaufende Alpha-Kanten, natürliche Ovale/Kapseln an tatsächlichen Messwerten bzw. geschützten Elementen, lokale Reduktion der Effektintensität statt harter Aussparung, keine dunklen Füllflächen oder rechteckigen Balken. Werte und Bedienelemente bleiben in allen Modi funktional. Bestehende Schutzmaskierung und Ebenen so abstimmen, dass Vollflächig tatsächlich auf jeder Kachel wirkt, nicht nur auf Temperatur. Die vollflächige Hintergrund-/Rahmenkorrektur und einheitlichen Kachelfugen aus V2.2.6 bewahren.

- Classic und Living berücksichtigen, Wischen/Klar und Regeneration erhalten; Vorschau und Live-Darstellung konsistent halten. Keine DOM-Vermessung pro Animationsframe; Geometrie bei Layoutänderung aktualisieren. Ressourcenverbrauch und reduzierte Bewegung beachten.
- Desktop-Befund untersuchen: Effekte auf iPad/Smartphone sichtbar, Desktop zunächst scheinbar ohne Effekt, möglicherweise subtiler Dunst. Angeforderten vs dargestellten Effekt, lokale Browser-Einstellungen, Renderer, Zustandswechsel und Animation prüfen. Die bisherige AIE-Priorisierung von Dunst vor Glätte wurde in unserer Iteration korrigiert; keine eigenständige Änderung der AIE-Zuweisung. Bei identischer Konfiguration und Eingabe geräteübergreifend konsistente Darstellung.
- Bei Wechsel des AIE-Hauptzustands sicherstellen, dass der zugewiesene Effekt korrekt dargestellt wird; alte Effekte dürfen nicht unbeabsichtigt stehen bleiben. Bestehende edle Eisblumen bei Frost/Glätte erhalten. Physikalisch plausible visuelle Kombinationen nur innerhalb der vorhandenen Renderer-Schnittstelle bzw. nach Abstimmung, nicht durch Überschreiben der AIE-Priorität. Beispiel: −2,4 °C und Glättepotenzial soll bei Frost-Zuweisung Eisblumen zeigen.

## Bereits abgeschlossen seit V2.2.7 – unbedingt erhalten

- V2.2.8: unabhängige räumliche Wetterdarstellung mit genau zwei Optionen, „Gesamte Wetterstation“ (Standard) und „Header betont“ (Vordergrundeffekte laufen über den Instrumenten weich auf 15% aus, Himmelsebene bleibt vollflächig). Mit allen drei Schutzmaskenmodi kombinierbar, für alle Ansichten, beide Live-Renderer und bestehende Living-Vorschau, lokal persistent.
- V2.2.8: Wischen/Klar bei Regen, Tau, Frost, Nebel und Schnee; Eingabe durch den Header hindurch im Wischmodus, Systemsteuerung bleibt nutzbar. Glasscheibenbelag wird entfernt, nicht der atmosphärische Hintergrund. Der V2.2.8-Remote-Lauf 47316278389 war erfolgreich.
- V2.2.9: goldene Sonnen- und platin-silberne Mond-Horizontindikatoren, 420 ms Drehung, ±0,5° geometrischer Horizontbereich mit Metallbalken, unveränderte Ereigniszeiten. Nicht Teil des Wettereffekt-Auftrags. Rahmen, AIE und PKG ebenfalls nicht ändern.
- Die alte Festwert-Versionsanzeige wurde durch die echte Frontend-Version ersetzt.
- Die frühere 1440px-Windkurvenbeobachtung gehört nicht in Claudes Wettereffekt-Auftrag.
- Die neue Horizont-WebKit-Prüfung wartete ursprünglich starr 470 ms; nach 30/31 erfolgreichen Checks wurde nur der Test auf die tatsächliche Endposition umgestellt. Die 420-ms-Dauer und die Endpositionsprüfung bleiben bestehen. Siehe V2.2.9-DEV-HANDOFF.md und den oben verlinkten erneuten Lauf.

## Abschluss
Gezielte Tests für beide Renderer, alle drei Überdeckungsmodi, alle Ansichten (repräsentative gezielte Prüfungen je Layout), stets freies Stationslogo und überdeckte Info-i, Vorschau/Live, Wischen/Klar, Zustandswechsel, Desktop/iPad/Mobile und Performance. Vollständiges Installations-ZIP und Demo erstellen, YAML/Dokumentation bei Bedarf kommentieren (true/false). Keine ausufernde Testmatrix. Tatsächlich durchgeführte Tests und Einschränkungen dokumentieren. DEV-Branch committen/pushen und Remote-HEAD prüfen; kein Main-Merge, kein Force-Push. Die Betreiberfreigabe für Stufe 1 liegt vor; zusätzlich muss die oben genannte Startbedingung erfüllt sein. Nach Abschluss V2.3.0 aktiv abgeben, damit ChatGPT erst nach erneuter Betreiberfreigabe übernimmt.

## Stand V2.3.0 – Stufe 1 abgeschlossen (Claude, 2026-12-04)

Living+, Automatisch, Eisgedächtnis/Frostdominanz in allen Stufen, weiche Übergänge, Classic-Überblendung, Vorschau-Stufenwahl und Desktop-Befund umgesetzt bzw. dokumentiert; siehe [V2.3.0-DEV-HANDOFF.md](V2.3.0-DEV-HANDOFF.md). Exklusive Phase beendet und aktiv zurückgegeben; ChatGPT übernimmt erst nach erneuter Betreiberfreigabe.

## Stand V3.5.0 – Stufen 2 und 3 umgesetzt (Claude, 2026-12-06)

Alle vereinbarten Effekte der Stufen 2 und 3 sowie Hagel/Graupel, Schneemann und Weihnachtsschlitten sind auf `develop/v3.5` umgesetzt; siehe [V3.5.0-DEV-HANDOFF.md](V3.5.0-DEV-HANDOFF.md). Exklusive Phase beendet und zurückgegeben.
