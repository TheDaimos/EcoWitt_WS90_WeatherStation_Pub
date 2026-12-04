# Weather Station Premium V2.4.0 DEV · Configuration Center

Frontend und neue allgemeine PKG: **2.4.0**. Ausgangsbasis: V2.3.2 DEV, Commit `d256fdafb4b8725df7bba7bb21901dd5d8f2e0ef`, PKG V2.3.1. Die drei Wetter-Renderer, Grafiken und bestehende Premium-CI bleiben erhalten. Dieses Update ergänzt die Einrichtung; es führt keine zusätzliche Integration ein.

## Einmalige Installation

1. Bestehende persönliche PKG, Karten-YAML und `/config/www/js/weather_station_premium_card/` sichern. Die bisherige PKG nicht durch die allgemeine Beispieldatei überschreiben.
2. Eine vorhandene PKG mit dem lokalen Migrationswerkzeug aktualisieren, wie unten beschrieben. Bei Neuinstallation die allgemeine `ecowitt_ws90_pkg_v2_4_0.yaml` verwenden. Genau eine Wetterstations-PKG im geladenen Package-Verzeichnis belassen; alte Varianten außerhalb dieses Verzeichnisses aufbewahren. Vor Neustart die HA-Konfiguration prüfen. Entitätsregister, Statistiken und Helfer nicht löschen.
3. Alle JavaScript-Dateien und den unveränderten vollständigen `assets/`-Ordner installieren. Ressource: `/local/js/weather_station_premium_card/weather-station-premium.js?v=2.4.0`. Browser-/Companion-Ressourcen neu laden. Keine Rendererdateien einzeln austauschen.
4. Die bisherige Karten-YAML weiterverwenden. Eine neue Karte kann mit `type: custom:weather-station-premium` starten. Bis zur Einrichtung erscheinen entsprechend wenige Instrumente; das Zahnrad bleibt erreichbar.
5. Zahnrad → **Configuration Center** → Einrichtungsassistent. Vorhandene Package-Quellen und Helfer werden erkannt. Eine existierende Kartenquelle wird bevorzugt, wenn die Package-Beispielquelle in HA fehlt. Bei unterschiedlichen gültigen Quellen gilt zunächst die Package-Zuordnung; vor Speichern kontrollieren.
6. Quellen zuordnen, nicht vorhandene Quellen bewusst deaktivieren, Einheiten und Funktionsumfang prüfen. **Bestätigen und speichern** sendet einen einzigen Änderungsauftrag. Erst die Bestätigung des HA-Sensors gilt als Erfolg. Änderungen gelten anschließend auf anderen Karten/Geräten, die dieselbe HA-Instanz verwenden.

Ohne neue PKG funktionieren bestehende Karten weiterhin nach ihrer bisherigen YAML. Das Configuration Center bleibt lesbar, Speichern meldet die fehlende PKG. Neue zentrale Einstellungen haben nach ihrer Bestätigung Vorrang vor den entsprechenden alten Karten-/Package-Zuordnungen. Die Karten-YAML bleibt als Rückfall erhalten.

## Quellen und eindeutige Zustände

Für jede der 23 Quellen gibt es eine suchbare HA-Entitätsauswahl, die erhaltene Zuordnung, Messwert/Einheit, Live-Status und das originale Info-i. Die Suchliste berücksichtigt HA-Entitäten und ihre verständlichen Namen; die Entity-ID bleibt sichtbar. Quellen: Temperatur, Feuchte, Taupunkt, Wind/Böe/Richtung, kumulativer Regen, bestehender Statistik-Regenzähler, zusätzliche Regenintensität, Feuchtesignal, Luftdruck, Helligkeit, UV, Solarstrahlung, Batterie, Kondensator, Empfang, alternative Wetterentität, Sonne, Mond und drei Blitzquellen.

| Zustand | Bedeutung |
| --- | --- |
| Aktiv und verfügbar | Gültiger Messwert in unterstützter Einheit |
| Bewusst deaktiviert | Zuordnung bleibt gespeichert, Quelle wird nicht ausgewertet |
| Nicht eingerichtet | Entitätsmodus ohne Zuordnung |
| Vorübergehend nicht verfügbar | Fehlende HA-Entität oder `unknown`/`unavailable`/Restore-Zustand |
| Ungültiger Messwert | Zahl, Bereich oder erwarteter Zustand ungeeignet |
| Nicht unterstützte Einheit | Keine passende Einheit; kein stillschweigender Nullwert |
| Berechnet | Ausdrücklich gewählte Berechnung oder automatischer Ersatz |

Alle Einzelquellen sind optional für den modularen Gesamtbetrieb. Eine Regel benötigt weiterhin ihre fachlichen Eingaben. Temperaturausfall setzt Temperatur-/Frost-/Hitze-Bewertungen aus; fehlender Wind verhindert Windmittel und davon abhängigen Nebel; fehlender Regenzähler verhindert Mengen und trockene Regenfenster; fehlender UV-Index betrifft die bestehende Bestätigung lokaler Dunkelheit. Batterie/Kondensator sind keine meteorologischen Voraussetzungen. Die Prüfübersicht und AIC-Analyse nennen die fehlenden Bewertungsmöglichkeiten getrennt vom Kommunikationsstatus.

Unverfügbare Quellen werden bei gültigen neuen Werten wieder einbezogen. Beim Quellenwechsel werden laufende AIE-Fenster neu aufgebaut; Recorder-Verlauf, Statistik-Identitäten und bisherige Sensoren bleiben bestehen. Es gibt keine erfundenen Lückenwerte und keine Umdeutung fehlender Werte zu 0. Ein Quellenwechsel beim kumulativen Regen kann eine Diskontinuität bedeuten: nur denselben physikalischen Zähler zuordnen, Statistiken vorher sichern und prüfen.

## Alternativen und astronomische Quellen

Taupunkt, Sonne und Mond bieten **Entität**, **Berechnet**, **Automatisch**, **Deaktiviert**. Automatisch bevorzugt eine geeignete konfigurierte Entität und verwendet sonst die vorgesehene Berechnung. Die Zuordnung bleibt bei jedem Moduswechsel erhalten.

Taupunkt wird als gekennzeichnete Magnus-Näherung über Wasser aus gültiger Temperatur/Feuchte berechnet (`a=17.625`, `b=243.04 °C`; begrenzte Eingaben −45…60 °C, 0<rF≤100 %). Das ist kein gemessener Frostpunkt. Ohne geeignete Eingaben bleibt er unbekannt. Die berechnete Kartenanzeige ist als „berechnet“ bezeichnet; sie erzeugt keine neue Recorder-Zeitreihe unter einer erfundenen HA-Entität. Die AIE kann ihre vorhandenen zeitlichen Fenster aus diesen tatsächlichen Stichproben aufbauen.

Sonnenhöhe für AIE nutzt im berechneten Modus die bereits vorhandene HA-Sonnenberechnung (`sun.sun`). Die bestehende grafische Ephemeride nutzt weiterhin das unveränderte Astronomiemodul und HA-Koordinaten. Mondmodi verwenden die bestehenden `calculated`-/`moon_integration`-Schalter. Phase aus HA bedeutet weiterhin keine gemessene Mondposition. Der Original-Halo und Horizont bleiben erhalten. Deaktivierte Datenquellen bestätigen keine meteorologische Wetterlage.

## Parameter, Helfer und Gewitter

Jeder Parameter und zentrale Helfer hat ein konkretes Info-i mit Zweck, Standard und Bereich. Leere Parameter übernehmen das bestehende Empfindlichkeitsprofil. Meteorologische Schwellen, Bestätigungen und Hysteresen werden nicht neu erfunden. Die Konfigurationsprüfung kontrolliert außerdem Abstände zwischen oberen und unteren Grenzen.

Vorhandene Helfer werden weder umbenannt noch gelöscht oder neu initialisiert. Nach zentraler Einrichtung verwenden AIE und bestehende Einstellungsmenüs dieselben zentralen Werte. Die alten Helferdefinitionen bleiben als kompatible Rückfallbasis erhalten. Zusammengehörige Heartbeat-Grenzen werden gemeinsam übernommen; auch AIE-Werkseinstellungen werden als eine zentrale Änderung mit Sicherung behandelt. Rein lokale Darstellungspräferenzen wie Engine, Icons, Wetterglas-Maskierung und Ansichten bleiben gemäß Bestandsschutz lokal.

Die externe Gewittererkennung bleibt standardmäßig aus. Entfernung und ansteigender Zähler sind erforderlich, Azimut optional. Radius: >0…1000 km, Standard 10 km. Nachlauf: 1…180 Minuten, Standard 30. Die ursprüngliche 2-s-Korrelation, 15-s-Frischeprüfung, Reset-/Start-/Reconnect-Baseline und Doppelmeldungsabwehr bleiben erhalten. Dynamische Quellen werden über gefilterte `state_changed`-Ereignisse beobachtet; fremde Ereignisse erreichen die aufwendige Auswertung nicht. Der bisherige 10-s-Ablauftakt bleibt. Sehr schnelle Ereignisse können wie bisher in HA-Snapshots zusammenfallen. Kein Warnsystem; fehlende Meldungen beweisen keine Gewitterfreiheit. Keine Änderung der Blitzanimationen.

## Kommunikation und Teilbetrieb

Heartbeat berücksichtigt nur aktiv zugeordnete physische Stationsquellen in Entitäts-/Automatikmodus, deren tatsächliche Reports einschließlich unveränderter Werte. Keine Helfer, generierten Statistikzähler, Sonnen-/Mondwerte oder externen Blitzentitäten zählen als Stations-Lebenszeichen. Die bisherigen Warn-/Offline-Grenzen bleiben standardmäßig 120/300 s. Kein verfügbares Messwertdisplay allein beweist aktuelle Kommunikation.

Einzelne ungültige/deaktivierte Quellen legen nicht die ganze AIE still. Sind bewusst keine physischen Quellen aktiv eingerichtet, heißt Kommunikation `deaktiviert` und Datenqualität `nicht_eingerichtet`, statt einen Funkfehler zu behaupten. Bei tatsächlichem vollständigem Stations-Kommunikationsausfall bleibt die bisherige Offline-Sperre der Wetterinterpretation erhalten. Externe Blitze heben diese Sperre nicht als vermeintliches WS90-Lebenszeichen auf; ihr separater Ereignisstatus bleibt diagnostizierbar.

Die Kartenzählung berücksichtigt die tatsächlich aktiven zugeordneten Kartensensoren. AIE weist gültige Eingaben relativ zu ihrer konfigurierten Eingabenzahl aus. Nicht mögliche meteorologische Bewertungen werden separat genannt. Nach Wiederverbindung entstehen gültige Fenster aus neuen Reports; alte Lücken werden nicht aufgefüllt.

## YAML, Sicherung und Wiederherstellung

Das Configuration Center exportiert reines Konfigurations-YAML (`schema: 1`, Quellen, Parameter, Helfer, Gewitter und gegebenenfalls Effektzuordnungen). Es enthält persönliche Zuordnungen: lokal aufbewahren. YAML- und JSON-Daten dieses Formats lassen sich wieder einlesen. Nur eindeutige Mapping-Schlüssel und skalare Daten mit Zweier-Einrückung sind erlaubt; Tags, Anker, Listen, Mehrzeilen-YAML und serverseitige `template`-/`automation`-/`script`-Logik werden abgewiesen. Das ist absichtlich kein allgemeiner Package-Editor.

Die alternative Importart **Karten-YAML (Entitäten)** übernimmt einen Ausschnitt mit `entities` sowie optional `type`, `title`, `subtitle`. Vollständige alte Karten mit weiteren Layoutoptionen unverändert weiterverwenden; für diesen Import nur den Entitätsausschnitt kopieren. Die eigentliche PKG-Programmlogik wird ausschließlich einmalig als Datei installiert beziehungsweise lokal migriert. Import wird vor Übernahme vollständig validiert und bleibt zunächst Entwurf.

Vor jedem gültigen Speichern sichert HA den vorherigen gültigen Konfigurationsstand. Bei der ersten Speicherung wird auch der erkannte Ausgangsentwurf validiert und gesichert. **Vorherigen HA-Stand laden** stellt zunächst einen Entwurf her; prüfen und bestätigen. **Gespeicherten Stand neu laden** verwirft den lokalen Entwurf. Eine heruntergeladene Sicherung schützt zusätzlich vor versehentlich mehrfach bestätigten Änderungen: HA hält genau einen vorherigen Stand, keine unbegrenzte Historie.

Zwei Geräte dürfen nicht unbemerkt gegenseitig überschreiben. Jede Änderung enthält die erwartete Revision; eine veraltete Revision wird abgewiesen, bisherige Konfiguration/Sicherung bleiben erhalten. Dann neu laden, Änderungen vergleichen und erneut bestätigen. Bei fehlender Bestätigung den gespeicherten Stand kontrollieren, nicht blind mehrfach speichern.

## Architektur, Rechte und Grenzen

Zentraler HA-Templatesensor `sensor.wetterstation_konfiguration`: Zustand ist die Revision, Attribute enthalten Konfiguration, vorherigen Stand, Rückmeldung und Migrationshinweise. Triggerbasierte Sensoren stellen Zustand und Attribute nach HA-Neustart wieder her. Kein 255-Zeichen-JSON in `input_text`, kein Browserzugriff auf Dateien, keine zusätzliche Integration/Datenbank. Validierung begrenzt Konfigurationen auf 24.000 Zeichen und verhindert stilles Abschneiden. Zusammengehörige Werte wechseln in einer Zustands-/Attributaktualisierung. Der zweite Resolver `sensor.wetterstation_konfiguration_quellen` hält die effektiven Zuordnungen.

Speichern nutzt ausschließlich HA-WebSocket `fire_event`, von HA serverseitig auf Administratoren beschränkt. UI prüft Administratorrechte zusätzlich. Nichtadministratoren können Werte/Export ansehen; neue zentrale Einstellungen nicht schreiben. Es wird keine frei aufrufbare Schreib-Automation angelegt. Bestehende lokal administrierte Automationen können Helfer weiterhin nach HA-Rechten verwenden; zentrale Overrides haben danach Vorrang.

Die automatische Wiederherstellung ist laut HA-Vertrag vorgesehen und mit wiederhergestellten Testzuständen geprüft. Eigene reale HA-Core-/Recorder-/Registry-/Scheduler-/Geräteabnahme steht aus. Die Demo simuliert den HA-Transport und ist keine laufende AIE-Backendinstallation. Reale HA-Konfigurationsprüfung und Prüfung nach Neustart sind vor produktiver Übernahme erforderlich.

Primärquellen: [HA-Templatesensor und Wiederherstellung](https://www.home-assistant.io/integrations/template/), [serverseitige Admin-Prüfung für fire_event](https://github.com/home-assistant/core/blob/dev/homeassistant/components/websocket_api/commands.py), [HA log()](https://www.home-assistant.io/template-functions/log/), [Magnus-Formel und Konstanten, FAA AEDT](https://aedt.faa.gov/Documents/AEDT3e_TechManual.pdf). Die hier verwendeten Eingabegrenzen sind Implementierungsgrenzen, keine Garantie der Näherungsgenauigkeit.
