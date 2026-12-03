# Weather Station Premium · V2.2.1 DEV
## Atmospheric Intelligence Engine (AIE) – Installation und Betrieb

**Status:** Entwicklungsstand. Frontend lokal in Chromium und Package-Templates in einer nachgebildeten Jinja/HA-Umgebung geprüft. Die echte HA-Konfigurationsprüfung und Geräteabnahme bleiben erforderlich. Kein offizieller Wetterwarnservice.

### 1. Vorbereitung und Rückfall

1. V2.0.8-ZIP, bestehende Karten-YAML, `configuration.yaml` und das alte `ecowitt_ws90_pkg.yaml` separat sichern. Vorzugsweise zunächst in einer Testinstallation mit den passenden Sensoren testen.
2. Die bestehende Verzeichnisstruktur beibehalten: `/config/www/js/weather_station_premium_card/`.
3. Das V2.2.1-Installations-ZIP entpacken. Alle JavaScript-Module **einschließlich `aie.js` und `weather-effects-classic.js`**, und den gesamten `assets/`-Ordner in den Kartenordner kopieren. Die Markdown-Dateien, Tests, Demo und Design-Master sind lokale Referenzen; nicht als Dashboard-Ressourcen hinzufügen.
4. Dashboard-Ressource (JavaScript-Modul) auf `/local/js/weather_station_premium_card/weather-station-premium.js?v=2.2.1` setzen. Browser/Companion-App bei Cache-Problemen vollständig neu laden.
5. Persönliche YAML `ecowitt_ws90_card.yaml` als Referenz verwenden. Die 15 bisherigen Entitätszuordnungen sind unverändert. Optional ergänzen:

```yaml
aie:
  enabled: true
  entity: sensor.wetterstation_wetterzustand
```

Ohne Package ist die Karte weiterhin nutzbar; der AIE-Status meldet fehlende Daten. `aie.enabled: false` blendet den mittigen Status aus. Die Diagnoseanzeige bleibt unabhängig davon konfigurierbar.

### 2. Package installieren

**Nur bei Erstinstallation oder älterem Package:** V2.2.1 enthält unverändert das AIE-Package V2.1.0. Für ein Upgrade von bereits installiertem V2.1.0 oder V2.2.0 ist kein Package-Austausch und kein Home-Assistant-Neustart notwendig. Die ausstehende WS90-Heartbeat-Korrektur gehört nicht zu diesem Frontend-Update.


Das **persönliche** `ecowitt_ws90_pkg.yaml` ersetzt das alte Package. Nicht beide parallel installieren. Der bestehende Regenzähler mit seiner Unique-ID und seinen Einheiten bleibt erhalten. Der kumulative Originalzähler muss tatsächlich als kumulativer mm-Zähler verifiziert sein; andernfalls die AIE-Niederschlagsauswertung nicht als verlässlich ansehen.

Falls Packages bisher nicht aktiviert sind, in `configuration.yaml` den bestehenden `homeassistant:`-Abschnitt ergänzen, nicht doppelt anlegen:

```yaml
homeassistant:
  packages: !include_dir_named packages
```

Dann Datei nach `/config/packages/ecowitt_ws90_pkg.yaml` kopieren. Für andere Stationen `ecowitt_ws90_pkg_beispiel.yaml` verwenden **anstatt** der persönlichen Datei: die Beispiel-IDs des Regenzählers und der beiden Messfenster anpassen. Im Package werden in den beiden `samples`-Templates alle Eingangssensoren mit ihren Einheiten festgelegt. Die Karten-YAML ändert diese Server-Zuordnungen nicht automatisch.

In HA unter Entwicklerwerkzeuge > YAML **Konfiguration prüfen**. Bei Fehlern nicht neu starten; Fehlermeldung und Entity-IDs prüfen. Anschließend HA neu starten. Ein bloßer Frontend-Neustart installiert keine HA-Helfer.

Kontrolle in Entwicklerwerkzeuge > Zustände:
- `sensor.wetterstation_regenzaehler` muss die bisherigen Daten behalten.
- `sensor.wetterstation_aie_kurzfenster` und `sensor.wetterstation_aie_druckfenster` müssen fortlaufende Stichproben aufbauen.
- `sensor.wetterstation_wetterzustand` muss einen definierten AIE-Zustand melden; zunächst kann `unknown` erscheinen.
- `input_boolean.wsp_aie_pause` muss `off` sein; Standard ist nicht pausiert.
- `input_select.wsp_aie_sensitivity` soll `Normal` anzeigen.
- Bei abweichenden registrierten Entity-IDs interne Verweise konsistent korrigieren. `default_entity_id` gilt bei erstmaliger Registrierung; alte manuelle Umbenennungen überschreibt HA nicht.

Es gibt bewusst keine automatische Änderung von HA-Konfigurationsdateien, kein automatisches Recorder-Reset und keine Löschung der Regenhistorie.

### 3. Startphase und Datenqualität

Die Auswertung läuft in HA unabhängig vom Dashboard. Kurze Fenster werden einmal je Minute, das Druckfenster einmal je 5 Minuten aufgebaut. HA kann Attribute triggerbasierter Template-Sensoren nach Neustart wiederherstellen, sofern verfügbar. Fehlende/zu alte Stichproben und Lücken werden geprüft; sie werden nicht mit Null aufgefüllt.

| Zeitfenster | Zweck |
|---|---|
| ca. 5 min | Jüngste messbare Regenzählerzunahme |
| ca. 10 min | Windmittel, Stichproben-Böenmaximum, Nebel-Mindestdauer (Normal) |
| ca. 15 min | Niederschlagsintensität, Lichtindex und Schwankungen |
| ca. 60 min | Temperaturtrend |
| ca. 3 h | Lokaler Luftdrucktrend |

Die Berechnung nutzt Zeitfenster mit begrenzter Toleranz (max. 100 s zwischen kurzen Stichproben; 420 s im Druckfenster). Das ist keine hochfrequente Wetterstationsauswertung: kurze Spitzen zwischen Stichproben können fehlen. Die Niederschlagsintensität wird aus Zählerdifferenz und tatsächlicher Fensterdauer hochgerechnet. Ein beobachteter Rücksprung des kumulativen Zählers macht das betreffende Fenster ungültig. Ein Reset zwischen zwei Stichproben kann prinzipiell unbemerkt bleiben; deshalb kein garantierter Niederschlagsnachweis.

Das Standardalter für Eingangssensoren beträgt 10 Minuten (`fresh`). HA-`last_reported` zeigt die letzte Zustandsmeldung an HA, nicht zwingend das letzte physische Funkpaket. Falls die Integration unveränderte Messwerte nicht erneut schreibt, kann die Datenqualität bei stabilen Sensoren eingeschränkt sein. Zunächst die Meldungszeiten kontrollieren; das zulässige Alter kann auf bis zu 30 Minuten angepasst werden. Eine fehlende Meldung bleibt als unbekannt behandelt. Für den binären Feuchtesensor bedeutet `on` **Feuchtesignal**, nicht bestätigter Regen.

Nebel wird erst nach anhaltend erfüllten Bedingungen mit einem zeitlichen Haltefenster angezeigt. Bei leichtem Verlassen der Schwelle gilt Hysterese (Feuchte −3 Prozentpunkte, Abstand +0,5 K, Wind +2 km/h) und 5 Minuten Ausschaltverzögerung. Keine Hysterese für alle übrigen Zustände; deren Zeitfenster glätten Messschwankungen. In der Startphase kann ein anderer Zustand oder ein eingeschränkter Status angezeigt werden.

### 4. Neue Entitäten und Automationen

| Entity-ID | Zweck / Einheit |
|---|---|
| `sensor.wetterstation_wetterzustand` | Hauptzustand, stabiler maschinenlesbarer Schlüssel (siehe Zustandsdokumentation); Attribute `nebenzustaende`, `datenqualitaet`, `nebel`, `kondensation`, `messwerte`, `parameter` |
| `sensor.wetterstation_nebelpotenzial` | gering / mittel / hoch / sehr hoch / unbekannt |
| `sensor.wetterstation_kondensationspotenzial` | gering / mittel / hoch / unbekannt |
| `sensor.wetterstation_taupunktabstand` | K (kleine negative Differenzen innerhalb 0,5 K werden auf 0 gesetzt; größere Inkonsistenzen nicht gewertet) |
| `sensor.wetterstation_feuchttemperatur` | °C, Stull-Näherung innerhalb des dokumentierten Bereichs |
| `sensor.wetterstation_niederschlagsintensitaet` | mm/h, Fenster-Hochrechnung |
| `sensor.wetterstation_lichtindex` | dimensionslose, unkalibrierte Helligkeitsreferenz |
| `sensor.wetterstation_luftdrucktrend` | hPa, Änderung in ca. 3 h |
| `sensor.wetterstation_temperaturtrend` | K, Änderung in ca. 1 h |
| `sensor.wetterstation_windmittel_10min` | km/h, Mittel aus Minuten-Stichproben |
| `sensor.wetterstation_datenqualitaet` | ausreichend / eingeschraenkt / unzureichend |
| `binary_sensor.wetterstation_niederschlag_aktiv` | Zählerzunahme ≥0,05 mm im letzten ca. 5-min-Fenster (nicht momentaner Regennachweis) |
| `binary_sensor.wetterstation_nebelverdacht` | Stabilisiertes Nebelindiz |
| `binary_sensor.wetterstation_frostpotenzial` | Lufttemperatur ≤3 °C |
| `binary_sensor.wetterstation_glatteispotenzial` | Kalte und feuchte Bedingungen (kein Bodentemperaturnachweis) |
| `sensor.wetterstation_aie_kurzfenster` | Interner Ringpuffer für kurze Zeitfenster |
| `sensor.wetterstation_aie_druckfenster` | Interner Druck-Ringpuffer |
| `sensor.wetterstation_aie_parameter` | Effektive Parameter als Attribut `werte` |
| `sensor.wetterstation_aie_merkmale` | Interne abgeleitete Messwerte |
| `sensor.wetterstation_aie_bewertung` | Priorisierte Zustandsliste |

**Beispiel für einen Automations-Trigger** (keine automatische Installation):

```yaml
triggers:
  - trigger: state
    entity_id: binary_sensor.wetterstation_nebelverdacht
    to: "on"
```

Hauptzustand kann alternativ über `sensor.wetterstation_wetterzustand` mit `to: fog_possible` ausgelöst werden. Ein solcher Zustands-Trigger vermeidet Auslösung allein durch aktualisierte Attribute. Kein sicherheitskritischer Automatismus sollte allein aus einem Indiz für Glätte, Nebel oder gefrierenden Regen ausgelöst werden.

### 5. Bedienung und Einstellungen

Das große Haupt-Icon oben mittig öffnet direkt das **Wetterjournal**. Die beiden kleineren Icons öffnen den aktuellen Zustand mit Detailinformationen. Im Center stehen Aktuell, Analyse, Journal und Einstellungen zur Verfügung. Das goldene Zahnrad öffnet direkt die Einstellungen in sämtlichen acht Kartenansichten. Wetterzustandsfilter beeinflussen die priorisierte AIE-Liste, nicht die unabhängigen Mess-/Potenzial-Sensoren. Rohmessungen bleiben erhalten.

- Allgemein: AIE-Pause, AIE-Effektsteuerung, Normal/Gering/Hoch, Werkseinstellungen (mit Bestätigung).
- Wetterzustände: einzelne Schlüssel ein-/ausblenden (HA-Helfer `input_boolean.wsp_aie_hide_<schluessel>`; `on` bedeutet ausgeblendet).
- Erkennungsparameter: Profilwerte oder individuelle Übersteuerung. Leere Eingabe = Profil. Die JSON-Helfer `input_text.wsp_aie_parameters` und `input_text.wsp_aie_effects` sind auf 255 Zeichen begrenzt; Eingaben werden im UI und Schwellen im Package validiert. Der globale Pause-Helfer hat keine `initial`-Vorgabe, damit HA ihn wiederherstellen kann.
- Icon-Auswahl: Temperatur, Wind, Niederschlag, Außenklima, Helligkeit, Luftdruck sowie AIE-Zustände. Auswahl gilt pro Browser, HA-Benutzer und Karte (`storage_key` optional). Kein geräteübergreifender Profilabgleich in dieser Version. Alle 38 Motive vorhanden; zwei zahlengebundene Schnee-Motive bleiben Reserve, damit keine falschen 80 % oder Schneehöhen angezeigt werden.
- Effekte: Auto-Zuordnungen oder individuelle Auswahl für Nebel, Tau, Regen, möglichen Schnee und Frost. Der globale Effekte-Schalter bleibt maßgeblich; Nebel-/Schneesimulation ist rein visuell. Wischen/Klar bleibt für Regentropfen, Tau und Eisblumen nutzbar. Die neue AIE-Zustandsanzeige ersetzt redundante Effekttexte; aktiver Effekt steht im Tooltip des Effekte-Schalters, Wischhinweis bleibt sichtbar.
- Datenquellen: Karten-Entity-IDs anzeigen/kopieren. Zum Ändern der serverseitigen Rohsensoren die Package-Mappings bearbeiten; keine automatische Konfigurationsdatei-Änderung.

### 6. Recorder und Wetterjournal

Das Journal verwendet die HA-Historie des **Hauptzustand-Sensors** (`sensor.wetterstation_wetterzustand`), keine erfundene lokale Ereignisdatenbank. Zeiträume: 24 Stunden, 7 Tage und 30 Tage. Der Recorder muss die Entität einschließen, und seine Aufbewahrung muss den Zeitraum abdecken. Es gibt keine rückwirkende AIE-Erkennung vor Installation. Gleiche aufeinanderfolgende Hauptzustände werden zusammengeführt. Beginn/Dauer beziehen sich auf Recorder-Zustandsübergänge; nicht erfasste Ausfälle sind nicht garantiert rekonstruierbar. Sekundäre Zustände stehen als Attribute und teilweise eigenständige Binärsensoren zur Verfügung; die Journalansicht dieser Version zeigt nur den Hauptzustand. Die Demo simuliert Historie, keine echten HA-Messwerte.

Zur Vermeidung großer, häufig aufgezeichneter Ringpuffer optional in **bestehenden** `recorder:`-Abschnitt integrieren, nicht als zweites `recorder:`-Objekt. Nicht den Hauptzustand ausschließen. Bei Ausschluss der internen Puffer kann nach einem Neustart eine neue Aufwärmphase nötig sein:

```yaml
recorder:
  exclude:
    entities:
      - sensor.wetterstation_aie_kurzfenster
      - sensor.wetterstation_aie_druckfenster
      - sensor.wetterstation_aie_merkmale
```

Die Standard-Aufbewahrungszeit deines HA nicht blind verändern. Vor Änderungen der Recorder-Konfiguration vorhandene `include`/`exclude`-Regeln berücksichtigen.

### 7. Rückfall auf V2.0.8

Karte und Ressource auf separat gesicherte V2.0.8 zurücksetzen. Falls das AIE-Package vollständig entfernt werden soll, das alte Package zurückspielen und HA-Konfiguration erneut prüfen/neustarten. Die alte Unique-ID des Regenzählers bleibt unverändert. Keine Entity-Registry-/Recorder-Löschung durchführen, wenn die historischen Zustände erhalten bleiben sollen.

### Quellen und technische Grenzen

- HA Template: https://www.home-assistant.io/integrations/template/
- HA States / `last_reported`: https://www.home-assistant.io/docs/configuration/state_object/
- HA Input Select: https://www.home-assistant.io/integrations/input_select/
- HA Input Text: https://www.home-assistant.io/integrations/input_text/
- HA Recorder: https://www.home-assistant.io/integrations/recorder/
- Stull (2011): Wet-Bulb Temperature from Relative Humidity and Air Temperature, Journal of Applied Meteorology and Climatology, doi:10.1175/JAMC-D-11-0143.1 (Näherung, kein Niederschlagsphasennachweis).

Die Schwellwerte sind technische Startwerte, keine auf diesem Gerät empirisch validierten meteorologischen Klassifikatoren. Keine Aussagen über tatsächliche Sichtweite, Bodenglätte, Niederschlagsphase, Schneehöhe, Gewitter, Hagel oder amtliche Warnungen ohne weitere Quellen.
