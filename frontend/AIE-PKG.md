# V2.4.0 DEV · zentrale Konfiguration

Die aktuelle Anleitung ist [CONFIGURATION.md](CONFIGURATION.md), die aktualisierte [PDF-Konfigurationsanleitung](Configuration-Center-V2.4.0.pdf). Frontend und PKG sind V2.4.0. Vorhandene persönliche PKG migrieren und ihre Identitäten erhalten; keine allgemeine Beispieldatei darüberkopieren. Die folgenden älteren Abschnitte dokumentieren den bisherigen Funktionsumfang und die YAML-Rückfallbasis.

# Weather Station Premium · V2.3.1 DEV / AIE-PKG V2.3.1

## Optionale externe Blitzerkennung (neu)

Im oberen Abschnitt `Wetterstation Blitzkonfiguration` der PKG `state: "{{ true }}"` zum Aktivieren oder `false` zum Deaktivieren setzen. Die öffentliche Vorlage ist standardmäßig deaktiviert. `distance_entity`, `counter_entity` und optional `azimuth_entity` auf die eigenen Sensoren setzen (YAML-Anker am Ende der beiden Pflichtschlüssel behalten). Entfernung muss eine gültige Einheit km, mi oder m haben; Zähler je Blitz ansteigen. Radius 10 km, Nachlauf 30 min (konfigurierbar: >0–1000 km, 1–180 min). Die Integration selbst muss den gewünschten Radius abdecken. Ein neuer bestätigter Blitz im Radius aktiviert `sensor.wetterstation_blitzaktivitaet` und AIE `thunderstorm`; weiter entfernte Meldungen verlängern nicht und löschen den Status nicht. Abstand/Zähler werden zeitlich korreliert (2 s, maximal 15 s alte Reports), Zeitfenster alle 10 s geprüft. Start/Reset/Wiederverbindung erzeugen keinen künstlichen Blitz; bei sehr schnellen Meldungsfolgen können die Sensor-Snapshots Ereignisse zusammenfassen. Kein Ersatz für Warnsysteme. Ohne Meldung ist Gewitterfreiheit nicht bewiesen. AIE-Offline/Pause und Ausblendung bleiben wirksam. Living/Living+ verwenden Claudes vorhandene illustrative Blitze (zusätzlich unmittelbare Meldungsimpulse); Classic bleibt statisch. Kein Regen wird durch den Blitzstatus erfunden.

Persönliche PKG V2.2.2 sichern, nur die eigene aktualisierte PKG installieren (nicht zusätzlich die öffentliche Vorlage); Entitätsregister/IDs beibehalten, Konfiguration prüfen und HA neu starten. Die bisherigen WS90-, Regenzähler- und Heartbeat-Templates bleiben unverändert. Frontend allein ist rückwärtskompatibel, aktiviert aber keine neue Blitzerkennung ohne PKG. Folgende Abschnitte dokumentieren den historischen Stand V2.2.2/V2.2.3.
## Atmospheric Intelligence Engine — Installation und Betrieb

Entwicklungsstand mit ausgeführten Jinja- und Browser-Regressionsprüfungen. Diese Prüfungen ersetzen keine reale Home-Assistant-Konfigurationsprüfung und keine Geräteabnahme. Die Wetterzustände sind lokale Indizien und Messwertauswertungen, kein Wetterwarnservice.

## Installation und Rückfall

1. Bestehende Karten-YAML, Package, Frontend-Verzeichnis und HA-Konfiguration sichern. Der vollständige V2.2.2-Quell-/Assetstand bleibt als Git-Commit `5dfd5ecd194e6770dd38a992603efecc93d0fc33` und als getrenntes, hashgeprüftes Rückfallarchiv erhalten. Das V2.2.3-Installationsarchiv enthält ausschließlich die aktuelle Installation; der bisherige V2.2.2-Installationssatz bleibt getrennt erhalten.
2. Alle JavaScript-Dateien und den vollständigen `assets/`-Ordner nach `/config/www/js/weather_station_premium_card/` kopieren. Dazu gehören `station-controls.js`, `moon-material.js`, die neuen Module `premium-buttons.js` und `sky-evidence.js` sowie `assets/system-chevron-silver.webp` sowie beide unabhängigen Original-Renderer.
3. Die Dashboard-Ressource als JavaScript-Modul auf `/local/js/weather_station_premium_card/weather-station-premium.js?v=2.2.3` setzen und die Browser-/Companion-App-Ressourcen neu laden.
4. Die bisherige persönliche Karten-YAML weiterverwenden. `beispiel.yaml` beziehungsweise `ecowitt_ws90_card.yaml` im Installationsarchiv ist die vollständig kommentierte allgemeine Referenz. Bestehende Entitätszuordnungen und lokale Speicherkennungen beibehalten, damit persönliche Einstellungen erhalten bleiben.
5. Das allgemeine Package im Repository heißt `ecowitt_ws90_pkg.yaml`; im Installationsarchiv liegt es als `ecowitt_ws90_pkg_v2_2_2.yaml`. Vor Installation sämtliche generischen Quell-IDs an die eigene Station anpassen. Package-Dateinamen enthalten keine Punkte innerhalb der Versionsnummer.
6. Beim Upgrade des Frontends von V2.2.2 bleibt die bestehende persönliche V2.2.2-PKG unverändert; dafür sind weder Package-Austausch noch HA-Neustart nötig. Bei einer tatsächlich nötigen Package-Installation die alte Datei ersetzen, nicht beide parallel installieren. Vor dem Neustart die Konfiguration in Home Assistant prüfen. Der ursprüngliche kumulative Regenzähler, seine Unique-ID, Einheit und `total_increasing`-Semantik bleiben erhalten; bestehende Entitätsregistereinträge nicht löschen.
7. Nach dem Neustart Kommunikationsstatus, AIE-Version, Eingangswerte und den echten Aufbau der Messfenster im AIC prüfen. Nach Unterbrechungen bleiben betroffene Fenster zunächst im Aufbau.

Packages werden beispielsweise so eingebunden; einen bestehenden `homeassistant:`-Abschnitt ergänzen, nicht doppelt anlegen:

```yaml
homeassistant:
  packages: !include_dir_named packages
```

Die persönliche PKG V2.1.1 wurde inzwischen übergeben und separat auf V2.2.2 aktualisiert. Dabei bleiben alle 24 bestehenden Template-Unique-IDs, zehn Rohsensor-Zuordnungen und 36 Helfer-Schlüssel erhalten. Die persönliche Variante verwendet weiterhin das bereitgestellte Gerätepräfix für den Heartbeat, erhält die drei bisherigen Diagnoseattribute und übernimmt schon vorhandene Zahlenhelferwerte beim ersten Start. Sie liegt ausschließlich im lokal ignorierten Auslieferungsverzeichnis. Das öffentliche Package enthält weiterhin allgemeine Beispiel-IDs; die persönliche Datei wird nicht in die öffentliche ZIP oder Git aufgenommen. Sieben zusätzliche lokale YAML-/Jinja-Prüfblöcke sind bestanden; echte HA-/iPad-Abnahme bleibt offen.

## V2.2.3: Versions- und Heartbeat-Befund

Frontend-Version ist **2.2.3 DEV**, AIE-/Package-Version bleibt **2.2.2**. Diese Kombination ist beabsichtigt: Beide allgemeinen und persönlichen Package-Templates sowie ihre Identitäten sind gegenüber V2.2.2 funktional unverändert. Die persönliche Karten-YAML und gespeicherte Einstellungen bleiben gültig. Die allgemeine PKG in der ZIP ist keine persönliche Ersatzdatei.

Die vom Eigentümer gelieferten Live-Diagnosen zeigen aktuelle WS90-Reports bei gleichzeitig unbekanntem Heartbeat und zwei Datenalter-Entitäten. Der nachgereichte Vorlagenhinweis entspricht dem allgemeinen Package statt der gelieferten persönlichen Präfixvorlage. Die Installationskorrektur ist die ausschließliche Verwendung der vorhandenen persönlichen V2.2.2-Datei nach Sicherung der allgemeinen/älteren Varianten, Konfigurationsprüfung und HA-Neustart. Ihre Bestätigung steht noch aus; die Offline-Erkennung wird nicht ausgeschaltet und keine Registry-Einträge werden gelöscht. Der Befund und die Grenzen stehen im [Heartbeat-Audit auf dem DEV-Branch](https://github.com/TheDaimos/EcoWitt_WS90_WeatherStation_Pub/blob/feature/v1.3-premium-redesign/docs/V2.2.3-HEARTBEAT-AUDIT.md).

Im Installationsarchiv liegt eine lesende Diagnose unter `diagnostics/ws90_heartbeat_diagnose.jinja`. Beispielpräfixe vor Verwendung anpassen; die bereits lokal zugeordnete persönliche Diagnose gehört ausschließlich zur privaten Installation. Nachts wird bei fehlender AIE ausdrücklich auf eine astronomische Illustration mit unbekannter Bewölkung hingewiesen.

## Quell-Entitäten zuordnen

| Eingang | Allgemeines Beispiel | Unterstützte Einheit / Bereich |
| --- | --- | --- |
| Temperatur | `sensor.ws90_temperatur` | °C oder °F; nach Umrechnung −60…70 °C |
| Relative Feuchte | `sensor.ws90_luftfeuchtigkeit` | %, 0…100 |
| Taupunkt | `sensor.ws90_taupunkt` | °C oder °F; −90…70 °C, höchstens 0,5 K über Lufttemperatur |
| Wind | `sensor.ws90_geschwindigkeit` | km/h, m/s, mph, kn/kt/knots; 0…300 km/h |
| Böe | `sensor.ws90_geschwindigkeit_2` | gleiche Umrechnung, 0…350 km/h |
| Kumulativer Niederschlag | `sensor.ws90_niederschlagsmenge` | mm, nicht negativ; kein frei erfundener Tageszähler |
| Helligkeit | `sensor.ws90_beleuchtungsstarke` | lx, 0…400000 |
| Luftdruck | `sensor.ws90_druck` | hPa, mbar oder Pa; 300…1200 hPa |
| UV | `sensor.ws90_uv_index` | einheitenlos, UVI, UV index oder UV-Index; 0…30 |
| Feuchtesignal | `binary_sensor.ws90_feuchte` | on/off; allein kein Regennachweis |
| Sonnenhöhe | `sun.sun` / elevation | verfügbar, numerisch, −90…90° |
| Zusätzlicher Heartbeat | `sensor.ws90_signalstarke` | echte WS90-RSSI-Reports; nicht die Verbindungsdaten eines anderen Geräts |

Die Quell-IDs stehen zentral im Heartbeat-Scan und in der Eingangswerte-Tabelle; die Quelle des ursprünglichen Regenzählers ebenfalls anpassen. `sun.sun` und die neu erzeugten Helfer zählen ausdrücklich nicht als WS90-Lebenszeichen.

## Kommunikation und Datenqualität

Alle zehn Sekunden wird der neueste tatsächliche `last_reported`-Zeitpunkt der zugeordneten WS90-Quellen geprüft. Damit zählen auch unveränderte Reports. Falls das State-Objekt `last_reported` nicht anbietet, wird `last_updated` verwendet; eine Integration ohne Reports unveränderter Werte benötigt eine tatsächlich regelmäßig berichtende Heartbeat-Quelle. Als wiederhergestellt markierte Zustände, nicht verfügbare Entitäten und ungültige/future Zeitpunkte erzeugen kein Lebenszeichen. [HA State-Objekt](https://www.home-assistant.io/docs/configuration/state_object/).

- Alter bis einschließlich 120 s: `online`.
- Über 120 s bis einschließlich 300 s: `eingeschraenkt`.
- Über 300 s oder kein Lebenszeichen: `offline`.

`binary_sensor.wetterstation_ws90_online` bleibt bei eingeschränkter Kommunikation an und geht erst bei Offline aus. `sensor.wetterstation_ws90_heartbeat` enthält den Zeitstempel; `sensor.wetterstation_aie_datenalter` das Kommunikationsalter in Sekunden. Kommunikationsstatus und die Gültigkeit der elf meteorologischen Eingangswerte werden getrennt ausgewiesen.

Unveränderte Einzelwerte werden bei bestehender Gerätekommunikation nicht mehr nach zehn Minuten verworfen. Nullwerte für Wind, Böe, Lux, UV und Niederschlag bleiben gültig. Einheiten, Wertebereiche, physikalische Taupunktkonsistenz und Entitätsverfügbarkeit werden weiter geprüft. Offline liefert die AIE keinen interpretierten Wetterzustand; das Frontend unterdrückt die zugehörigen Wetterphänomene und nennt den Grund.

## Dauerhaft gespeicherte Einstellungen

| Helfer / Parameter | Standard | Zulässig / Verhalten |
| --- | --- | --- |
| `input_number.wsp_heartbeat_warn` | 120 s | 30…1800 s, Schritt 10 |
| `input_number.wsp_heartbeat_offline` | 300 s | 60…3600 s, Schritt 10; effektiv mindestens Warnung + 10 s |
| `dark_enter` in AIE-Parameter-JSON | 10 lx | 0…100 lx, Sonne unter Horizont, UV ≤ 0,1 |
| `dark_exit` | 30 lx | 10…300 lx; effektiv mindestens Eintritt + 5 lx |
| `stable` | 180 s | 30…600 s, allgemeine Zustandsbestätigung |
| `condense_hold` | 180 s | 30…600 s, Kondensation bestätigen |

Die Heartbeat-Zahlenhelfer haben absichtlich kein `initial`. HA stellt die gespeicherten Werte wieder her. Eine Automation setzt 120/300 nur einmal, solange `input_boolean.wsp_heartbeat_initialized` noch nicht an ist; dieser Marker wird ebenfalls wiederhergestellt. Den Marker nicht bei jedem Neustart löschen. [HA Input number / Restore state](https://www.home-assistant.io/integrations/input_number/).

Zahnrad → Allgemein bietet die beiden Heartbeat-Grenzen. Die übrigen Werte stehen unter Erkennungsparameter; Profilparameter für Nebel, Niederschlagsklassen und Hitze bleiben erhalten. Gespeicherte alte `fresh`-Overrides werden nicht mehr verwendet. Fehlerhaftes, leeres, `unknown`-, `unavailable`- oder nicht objektförmiges JSON fällt auf die Standardwerte zurück.

## Echte Messfenster und Zustandsbestätigung

Der Kurzpuffer enthält echte einminütige Stichproben, der Druckpuffer fünfminütige Stichproben. Ohne neuen Gerätebericht seit der vorherigen Stichprobe wird eine explizite Lücke gespeichert; alte Werte werden nicht zur Auffüllung benutzt. Das gilt auch innerhalb der Online-Gnadenzeit. Lücken, unplausible Daten und Zählerrückgänge verhindern die betreffende Fensterableitung. Nach einem Ausfall müssen reale neue Stichproben das Fenster wieder abdecken.

Eine direkt beobachtete positive Niederschlagszählerzunahme zwischen gültigen benachbarten Stichproben kann sofort als zuletzt gemessener Niederschlag erscheinen. Dafür wird kein vollständiges Fünfminutenfenster erfunden; eine Intensität gibt es erst bei ausreichender Fensterabdeckung. Gefährliche Lagen und validierter Niederschlag haben keine zusätzliche Bestätigungsverzögerung.

Nebel verwendet ausschließlich die bestehende fünf- bis zwanzigminütige Profilpersistenz und vorhandene Ausschalthysterese; es wird keine zweite Wartezeit angehängt. Hohes Kondensationspotenzial und ein Tau-Indiz benötigen kein fertiges Wind-/Regenfenster. Tau bleibt ein Indiz, keine gemessene Oberflächentemperatur oder gesicherte Beobachtung.

Lokale Dunkelheit wird unabhängig von astronomischer Dämmerung nach zwei Minuten bestätigt und verlässt den Zustand mit Lux-Hysterese und zwei Minuten Bestätigung. Sie wird separat an beide Renderer übergeben. Sonne & Mond zeigt weiter die unveränderten astronomischen Berechnungen. Im Journal sind ausdrücklich nicht bewertete/offline Phasen als Datenlücke gekennzeichnet.

## Bedienung und Darstellung

Links Branding, mittig kompakte Wettericons, rechts die verkleinerten drei Systemanzeigen, Original-Silber-Chevron und das jederzeit erreichbare Zahnrad. Das Chevron öffnet den ganzen bisherigen Bedienblock horizontal als Overlay. Es bleibt bis zum erneuten Antippen offen, auch bei HA-Updates; Öffnen und Schließen verändert weder Instrumentenlayout noch Rendererinstanz.

Die gemeinsame Wetterscheibe liegt über allen sieben Instrumenten. Im Living-Renderer schützen schmale Textrechtecke die Ziffern statt ganze Module. `protect_readings: false` schaltet diesen Schutz aus; ein eigener `protect_selector` wird ebenfalls auf Textfragmente begrenzt. Wischen und Klar reichen über dieselbe gesamte Scheibe. Classic und Living bleiben eigene, unveränderte Originalmodule mit gemeinsamer Einbettung; nur eine Live-Engine arbeitet gleichzeitig.

Das AIC zeigt AIE-/Frontend-Version, Kommunikationsstatus, Lebenszeichen, Alter, Eingangsgültigkeit, Messfenster, Lichtzustand, Renderer, angeforderten und dargestellten Effekt, Effektquelle und Unterdrückungs-/Animationsstatus. Kurztexte im One-Pager ersetzen nicht die ausführlichen Unsicherheitsangaben in Analyse und Journal.

## Prüfung vor Ort

In einer echten HA-Installation noch zu prüfen: Konfiguration, Entity Registry/Unique-IDs, Startreihenfolge und Restore State, echte RSSI-/BTHome-Reports, Ausfall/Wiederkehr, Recorder-Lücken und Sensorsemantik. Auf echtem iPad/Safari/Companion-App: Glas, Touch, Menü, Ausrichtung, Zoom und Lesbarkeit. Die Browser-Simulation ist dafür keine Abnahme.

## V2.2.4 DEV: persönliche Zuordnung und Entitätsregister

Die öffentliche `ecowitt_ws90_pkg.yaml` ist eine **allgemeine Beispielvorlage**, keine persönliche Ersatzdatei. Bei einem reinen Frontend-Upgrade bleibt die funktionierende persönliche V2.2.2-PKG installiert. Keine zweite Wetterstations-PKG parallel laden. Die Konfigurationsprüfung allein bestätigt nicht, dass die referenzierten Entitäten existieren.

Wenn der Heartbeat einen gültigen Zeitstempel liefert, aber `sensor.wetterstation_aie_datenalter` nicht verfügbar ist, prüfen, ob eine aktive Entität mit Suffix `_2` existiert und die ursprüngliche Entität als `restored` markiert ist. Die Systemdiagnose weist auf diesen Konflikt hin. Die ursprüngliche ID nach Sicherung und Prüfung des Registers der aktiven Entität zuweisen; keine automatische Löschung. Anschließend Kommunikation, Online-Status und Eingangsvalidität prüfen. Keine persönlichen Zuordnungen veröffentlichen.
