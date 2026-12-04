# Claude – separater Entwicklungsauftrag Wettereffekte

Status: GESICHERT, NICHT FREIGEGEBEN. Erst nach visueller Abnahme und vollständiger Synchronisation unserer V2.2.4 DEV beginnen. Dann aktuellen Remote-HEAD als Basis verwenden; keine parallelen Änderungen. Referenz bei Erstellung: a6309b278c8cecd3bec458be435d77a2a973b723.

## Abgrenzung
Claude verantwortet die visuelle Darstellung, Rendering, Animationen und Performance der Wettereffekte. ChatGPT verantwortet AIE, Zustandsgewichtung und Effektzuweisung sowie UI außerhalb der Wettereffekte. Die bestehende hochwertige Darstellung ist Referenz; keine unnötigen Stiländerungen. AIE- und Heartbeat-Logik, persönliche PKG, Icon-Galerie und Instrumentenlayout nicht verändern. Keine persönlichen Zuordnungen veröffentlichen.

## Auftrag
- Einstellung **Messwerte sichtbar halten** unter Einstellungen → Effekte; Standard AN. In vorhandener lokaler Einstellungsspeicherung persistieren; Vorschau soll Einstellung ebenfalls demonstrieren. Umschaltung ohne Neustart der Engine.
- AN: bisherige harte rechteckige Aussparungen um Messwerte ersetzen durch natürliche, dezente ovale/Kapsel-Schutzmasken mit weichen, auslaufenden Alpha-Kanten. Keine dunklen Füllflächen oder sichtbaren Rechtecke. Effektintensität lokal reduzieren statt vollständig auszuschneiden; an tatsächliche Messwertbereiche adaptieren. Temperatur, Windgeschwindigkeit, Böen, Luftfeuchte und weitere Messwerte berücksichtigen.
- AUS: Wetterglas-Effekte durchgehend über die gesamte Glasfläche, ohne Schutzmasken. Messwerte und Bedienelemente bleiben in beiden Modi sichtbar und funktional.
- Classic und Living berücksichtigen, Wischen/Klar und Regeneration erhalten; Vorschau und Live-Darstellung konsistent halten. Keine DOM-Vermessung pro Animationsframe; Geometrie bei Layoutänderung aktualisieren. Ressourcenverbrauch und reduzierte Bewegung beachten.
- Desktop-Befund untersuchen: Effekte auf iPad/Smartphone sichtbar, Desktop zunächst scheinbar ohne Effekt, möglicherweise subtiler Dunst. Angeforderten vs dargestellten Effekt, lokale Browser-Einstellungen, Renderer, Zustandswechsel und Animation prüfen. Die bisherige AIE-Priorisierung von Dunst vor Glätte wurde in unserer Iteration korrigiert; keine eigenständige Änderung der AIE-Zuweisung. Bei identischer Konfiguration und Eingabe geräteübergreifend konsistente Darstellung.
- Bei Wechsel des AIE-Hauptzustands sicherstellen, dass der zugewiesene Effekt korrekt dargestellt wird; alte Effekte dürfen nicht unbeabsichtigt stehen bleiben. Bestehende edle Eisblumen bei Frost/Glätte erhalten. Physikalisch plausible visuelle Kombinationen nur innerhalb der vorhandenen Renderer-Schnittstelle bzw. nach Abstimmung, nicht durch Überschreiben der AIE-Priorität. Beispiel: −2,4 °C und Glättepotenzial soll bei Frost-Zuweisung Eisblumen zeigen.

## Abschluss
Gezielte Tests für beide Renderer, beide Maskenmodi, Vorschau/Live, Wischen/Klar, Zustandswechsel, Desktop/iPad/Mobile und Performance. Vollständiges Installations-ZIP und Demo erstellen, YAML/Dokumentation bei Bedarf kommentieren (true/false). Keine ausufernde Testmatrix. Tatsächlich durchgeführte Tests und Einschränkungen dokumentieren. DEV-Branch committen/pushen und Remote-HEAD prüfen; kein Main-Merge, kein Force-Push. Erst nach ausdrücklicher Freigabe mit Implementierung beginnen.
