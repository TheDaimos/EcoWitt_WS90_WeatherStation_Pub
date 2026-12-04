# Claude – separater Entwicklungsauftrag Wettereffekte

Status: GESICHERT, NICHT FREIGEGEBEN. Erst nach visueller Abnahme und vollständiger Synchronisation unserer aktuellen DEV-Iteration (V2.2.7 oder neuer) beginnen. Dann aktuellen Remote-HEAD als Basis verwenden; keine parallelen Änderungen. Referenz bei Erstellung: a6309b278c8cecd3bec458be435d77a2a973b723.

## Abgrenzung
Claude verantwortet die visuelle Darstellung, Rendering, Animationen und Performance der Wettereffekte. ChatGPT verantwortet AIE, Zustandsgewichtung und Effektzuweisung sowie UI außerhalb der Wettereffekte. Die bestehende hochwertige Darstellung ist Referenz; keine unnötigen Stiländerungen. AIE- und Heartbeat-Logik, persönliche PKG, Icon-Galerie und Instrumentenlayout nicht verändern. Keine persönlichen Zuordnungen veröffentlichen.

## Auftrag
### Globale Wetterglas-Überdeckung – drei Modi (ersetzt AN/AUS)

**Stand V2.2.7: von ChatGPT auf ausdrücklichen Betreiberauftrag bereits implementiert und automatisiert geprüft.** Die nachfolgenden Regeln bleiben Abnahmekriterien, kein erneuter Implementierungsauftrag. Gemeinsamer CSS/SVG-Kompositor in station-controls.js, Menü und Live/Vorschau-Anbindung vorhanden; beide ursprünglichen Renderer unverändert. Nur bestätigte verbleibende visuelle Probleme nach Freigabe bearbeiten. Siehe V2.2.7-DEV-HANDOFF.md und V2.2.7-DELIVERY.json.

Einstellungen → Effekte → Wetterglas-Überdeckung. Eine gemeinsame Einstellung für **alle Ansichten/Presets**, sämtliche Instrumentenkacheln einschließlich Sonne & Mond sowie Detailansichten mit entsprechenden Instrumenten. Keine Sonderbehandlung der Temperaturkachel. Gilt für Desktop, Tablet, Smartphone, Classic und Living, Live und Vorschau. In vorhandener lokaler Einstellungsspeicherung persistieren und unmittelbar anwenden, ohne Neustart des Renderers.

1. **Vollflächig:** Effekte über die gesamte Kachel einschließlich Messwerten, Einheiten, Instrumenten-Icon, Titel, Info-i und Diagrammen; keine Schutzmasken für Instrumente.
2. **Messwerte freihalten** (Standard): Messwerte einschließlich Einheiten mit natürlichen weichen ovalen/Kapsel-Schutzmasken schützen; Instrumenten-Icon, Titel, Info-i, Diagramme und übrige Flächen bleiben unter dem Wetterglas.
3. **Messwerte & Instrumentenkopf freihalten:** zusätzlich das große Instrumenten-Icon links neben dem Titel und den Titel selbst schützen. Separate natürliche, weich auslaufende Masken, kein durchgehender freigestellter Balken. Das Info-i rechts bleibt immer unter dem Wetterglas.

In allen drei Modi: Kachelzwischenräume und Kachelhintergründe durchgehend von Wettereffekten überdecken lassen; alle Kacheln visuell konsistent behandeln. **Das Marken-/Stationslogo (Wolken-Icon oben links neben „Wetterstation“, .aie-brand .brandimg) bleibt ausnahmslos im Vordergrund und wird nie durch Wettereffekte überdeckt.** Es ist kein Instrumenten-Icon und seine Priorität ist unabhängig von der Überdeckungswahl. Info-i dagegen stets zweitrangig und normal bedienbar, außer im expliziten Wischmodus. Keine Schutzmaske für Info-i, auch nicht im Modus 3. Bestehende Wetteremblem-Galerie und sonstige Bedienelemente nicht nebenbei umgestalten.

Schutzmasken: weich auslaufende Alpha-Kanten, natürliche Ovale/Kapseln an tatsächlichen Messwerten bzw. geschützten Elementen, lokale Reduktion der Effektintensität statt harter Aussparung, keine dunklen Füllflächen oder rechteckigen Balken. Werte und Bedienelemente bleiben in allen Modi funktional. Bestehende Schutzmaskierung und Ebenen so abstimmen, dass Vollflächig tatsächlich auf jeder Kachel wirkt, nicht nur auf Temperatur. Die vollflächige Hintergrund-/Rahmenkorrektur und einheitlichen Kachelfugen aus V2.2.6 bewahren.

- Classic und Living berücksichtigen, Wischen/Klar und Regeneration erhalten; Vorschau und Live-Darstellung konsistent halten. Keine DOM-Vermessung pro Animationsframe; Geometrie bei Layoutänderung aktualisieren. Ressourcenverbrauch und reduzierte Bewegung beachten.
- Desktop-Befund untersuchen: Effekte auf iPad/Smartphone sichtbar, Desktop zunächst scheinbar ohne Effekt, möglicherweise subtiler Dunst. Angeforderten vs dargestellten Effekt, lokale Browser-Einstellungen, Renderer, Zustandswechsel und Animation prüfen. Die bisherige AIE-Priorisierung von Dunst vor Glätte wurde in unserer Iteration korrigiert; keine eigenständige Änderung der AIE-Zuweisung. Bei identischer Konfiguration und Eingabe geräteübergreifend konsistente Darstellung.
- Bei Wechsel des AIE-Hauptzustands sicherstellen, dass der zugewiesene Effekt korrekt dargestellt wird; alte Effekte dürfen nicht unbeabsichtigt stehen bleiben. Bestehende edle Eisblumen bei Frost/Glätte erhalten. Physikalisch plausible visuelle Kombinationen nur innerhalb der vorhandenen Renderer-Schnittstelle bzw. nach Abstimmung, nicht durch Überschreiben der AIE-Priorität. Beispiel: −2,4 °C und Glättepotenzial soll bei Frost-Zuweisung Eisblumen zeigen.

## Abschluss
Gezielte Tests für beide Renderer, alle drei Überdeckungsmodi, alle Ansichten (repräsentative gezielte Prüfungen je Layout), stets freies Stationslogo und überdeckte Info-i, Vorschau/Live, Wischen/Klar, Zustandswechsel, Desktop/iPad/Mobile und Performance. Vollständiges Installations-ZIP und Demo erstellen, YAML/Dokumentation bei Bedarf kommentieren (true/false). Keine ausufernde Testmatrix. Tatsächlich durchgeführte Tests und Einschränkungen dokumentieren. DEV-Branch committen/pushen und Remote-HEAD prüfen; kein Main-Merge, kein Force-Push. Erst nach ausdrücklicher Freigabe mit Implementierung beginnen.
