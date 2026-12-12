# Codex-Auftrag · DWD-Modul für Weather Station Premium V3.8 · Phase 1: Recherche + Konzept

Weather Station Premium by Christian Köhler. Repo `TheDaimos/EcoWitt_WS90_WeatherStation_Pub`.
Dieser Auftrag liegt auf Branch `review/v3.8-dwd-konzept` (abgezweigt von `develop/v3.7`, Stand c550f19).

## Rahmen: keine Kollision mit der laufenden 3.7-Finalisierung
- `develop/v3.7` wird finalisiert. **Nicht anfassen**: kein Commit, kein Push, kein CI-Start dort.
- Phase 1 ist reine Recherche und Konzeptarbeit. **Keine Produkt- oder Teständerung**, keine Dateien unter `frontend/`, `custom_components/`, `tools/`, `.github/`.
- Ergebnisse nur unter `docs/dwd/` auf **diesem** Branch `review/v3.8-dwd-konzept`. Commit und Push dieses Branches sind freigegeben, alles andere nicht.
- Die Umsetzung (Phase 2) beginnt erst nach Christians Freigabe und nach Abschluss von 3.7, auf einem neuen Zweig `develop/v3.8` vom finalen 3.7-Stand.

## Vorher lesen
- WSP: `AGENTS.md`, `docs/QA-ERKENNTNISSE.md`, `docs/HANDOFF-CLAUDE-CHATGPT.md` (neueste Einträge)
- `TheDaimos/home-assistant-dev-toolkit`: `AGENTS.md`, `knowledge/weather/*` (v. a. `PROVIDER_CATALOG_AND_CAPABILITIES.md` §4 DWD, `WEATHER_PROVIDER_ROUTER_ARCHITECTURE.md`, `ROUTING_FALLBACK_CACHE_AND_TESTING.md`), `knowledge/apis/*`, `docs/HOME_ASSISTANT_CUSTOM_INTEGRATION_STANDARD.md`
- `TheDaimos/weather-router-dev`: `AGENTS.md`, `docs/AI_CONTEXT.md`, `docs/INTERFACES.md`, `docs/PROVIDER_ADAPTERS.md`, `docs/INTEGRATION_CONTRACT.md`, `docs/NETWORK_FIREWALL_TRANSPARENCY.md`
- Im Toolkit ist DWD bisher nur für Radar und Konvektion beschrieben. Warnungen, Straßenwetter und Glätte sind Neuland.

## Ziele
1. **Datenquellen recherchieren und live prüfen** (opendata.dwd.de, offizielle DWD-APIs):
   - amtliche Warnungen (Glätte, Glatteis, Frost, Schnee, Gewitter, Sturm …) für einen Standort bzw. Warnkreis/Gemeinde
   - Beobachtungen der nächstgelegenen Stationen (Luft-, Boden- und Erdbodentemperatur, Schneehöhe, Niederschlag)
   - Vorhersagen (z. B. MOSMIX) als Grundlage für Frost- und Glätte-Ableitung
   - Straßenwetter bzw. Oberflächensensoren: offen verfügbar oder nicht? Ehrlich festhalten, nichts unterstellen.
   - Je Quelle: URL, Format, Aktualisierungstakt, räumliche Abdeckung, Datengröße, Beispielabruf mit Ergebnisauszug.
2. **Lizenz direkt beim DWD verifizieren** (dwd.de/copyright, Vorlagen zur Quellenangabe, Nutzungsbedingungen Open Data):
   - exakte Quellenvermerke: unverändert „Quelle: Deutscher Wetterdienst“, verändert „Datenbasis: Deutscher Wetterdienst, eigene Bearbeitung“ (gegen Original prüfen)
   - Regeln für amtliche Warnungen (Veränderung, Vollständigkeit, Aktualität, Quellvermerk)
   - Konzept, wo die Quelle sichtbar ist: DWD-Kachel/View (abwählbar), **DWD-Bubble an jedem DWD-gestützten Icon/Hinweis** (Quelle auch sichtbar, wenn die Kachel ausgeblendet ist), Eintrag im About
   - Amtliche Warnungen nur unverändert als „Quelle: DWD“. Eigene Ableitungen (z. B. Glatteis-Icon aus Messwerten) nie als DWD-Warnung, sondern „Datenbasis: DWD, eigene Bearbeitung“.
3. **Architektur:**
   - providerneutraler Standort-Baustein: WSP nutzt den Standort des Home-Assistant-Servers, später frei wählbar für WeatherRouter
   - DWD als Adapter nach dem Capability-Prinzip des WeatherRouters
   - Abruf und Cache serverseitig in der Integration, Takt passend zum Produkt
   - getrennte Fehlerzustände (Netz, Standort außerhalb Deutschlands/Gebiet, Quelle nicht verfügbar, Daten veraltet)
   - keine Secrets nötig
   - Messwerte, Vorhersagen und Warnungen bleiben fachlich unterscheidbar
4. **Produktkonzept:**
   - DWD-Kachel bzw. eigene View mit allen DWD-Daten und vollständiger Quellenangabe
   - in den übrigen Views unsere Wettericons (Glatteis, Blitzeis, Schnee …) und ggf. eigene Straßenverkehrs-Icons, jeweils mit DWD-Bubble
   - Sprachregel beachten (`docs/QA-ERKENNTNISSE.md`, `frontend/weather-words.js`): kein „wahrscheinlich/vermutlich/Neigung“, „möglich“ nur nach Regel
   - Datenschutz: keine echten Koordinaten in Repo, Tests oder Belegen

## Ergebnis
Datei `docs/dwd/KONZEPT-V3.8.md` auf diesem Branch, mit:
- Quellenübersicht mit Belegen (Beispielabrufe)
- Lizenzkonzept mit exakten Vermerken und Fundstellen
- Architektur und Datenmodell
- UI-Skizze (Kachel/View, Bubble, Icons)
- Testplan (inkl. Fehlerzustände, ohne echte Koordinaten)
- offene Fragen an Christian
- Aufwandsschätzung für Phase 2

Danach kurze Zusammenfassung an Christian. Phase 2 erst nach seiner ausdrücklichen Freigabe.
