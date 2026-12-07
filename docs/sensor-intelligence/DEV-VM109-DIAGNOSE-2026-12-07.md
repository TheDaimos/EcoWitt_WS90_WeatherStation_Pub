# Sensor Intelligence: DEV-Diagnose HA-DEV VM109 (07.12.2026)

**Christian Köhler — ursprünglicher Schöpfer und Projektgründer.** Diagnose: Claude, nur lesend über HA-MCP. HA und PROD wurden nicht verändert.

Private Entity- und Geräte-IDs sind hier durch Rollen bzw. Unique-ID-Endungen ersetzt (`ws90:<suffix>`, wie in den Fixtures).

## 1. Umgebung

- HA 2026.11.3 (HAOS-VM). Weather Station Premium **3.0.17 nativ**, `backend: native`, Konfigurationsrevision 17, Einrichtung abgeschlossen.
- Erkennungslogik unverändert: `discovery.py`, `config_flow.py` und `engine.py` sind zwischen `cf52186` (V3.0.17) und `develop/v3.5` identisch. Der Befund gilt daher unverändert für V3.5.0.
- Gerät: **dieselbe physische WS90** wie auf PROD (gleiche Bluetooth-Kennung), Integration BTHome, eigener Empfänger.

## 2. Gerätedaten auf DEV im Vergleich zu PROD

| Merkmal | DEV | PROD | Bedeutung |
|---|---|---|---|
| Gerätename | vom Nutzer umbenannt („EcoWitt “ mit Leerzeichen am Ende), Originalname `SBWS-90CM ….` | Originalname | Bestätigt RT-03: Profil muss den Originalnamen verwenden, nicht `name_by_user` |
| Entity-IDs | auf Bereichsnamen umbenannt, Signalstärke behält die alte ID | Bereichsname, Signalstärke ohne Bereich | Bestätigt RT-21: keine Entity-ID-Logik |
| Unique-ID-Endungen, translation_key, Klassen, Einheiten | identisch | identisch | Profil-Fingerabdruck trägt auf beiden Systemen |
| Niederschlagsmenge | 2,0 mm, `measurement` | 2,0 mm, `measurement` | gleicher Zählerstand auf beiden Empfängern |
| Batterie | 56 % (09:10) | 56 % (09:10) | **Korrigiert:** keine Abweichung zwischen den Empfängern. Die erste PROD-Lesung (100 % um 08:41) und die DEV-Lesung (56 % um 09:10) stammen aus verschiedenen Zeitpunkten. Siehe Abschnitt 2a |
| Signalstärke | −53 dBm | −86 dBm | erwartbar (unterschiedliche Empfänger) |

## 2a. Korrektur und neuer Befund: Tageszyklus der Batterieanzeige

Eine erste Fassung dieser Diagnose meldete eine Batterieabweichung DEV 56 % / PROD 100 %. **Das war falsch.** Die Werte wurden zu unterschiedlichen Zeitpunkten gelesen. Christian hat beide Geräteseiten gleichzeitig geprüft: auf beiden Systemen 56 %.

Die PROD-Historie (04.–07.12.) zeigt dabei ein wiederkehrendes Muster:

- **Abends:** etwa ab 22–23 Uhr steigt die Anzeige von 56–59 % in Stufen auf 100 %, meist bis 00:40–03:10 Uhr.
- **Morgens:** zwischen 08:30 und 09:20 Uhr fällt sie schlagartig zurück auf 59 % bzw. 56 %.

Der Zyklus wiederholt sich täglich. Der Batteriewert der WS90 ist damit **kein zuverlässiger Ladezustand**. Für WSP folgt daraus:

- Die Batterie-Rolle bleibt eine Diagnose-Anzeige ohne automatische Warnschwelle.
- Es gibt keinen „Batterie schwach“-Alarm aus Einzelwerten, und kein Trend wird als Entladung gedeutet.
- Die Ursache des Tageszyklus (Temperatur, Kondensator- bzw. Solarladung, Gerätelogik) ist **ungeklärt**. Sie wird nicht geraten, sondern als offener Punkt geführt.

## 3. Tatsächlich gespeicherte Zuordnung der nativen Integration

| Rolle | Gespeichert (Endung bzw. Quelle) | Bewertung |
|---|---|---|
| temperature, humidity, dew_point, pressure, illuminance, uv_index, rain_detected | jeweils passende WS90-Endung | ✅ korrekt |
| battery / voltage / signal_strength | `battery` / `voltage` / `signal_strength` | ✅ korrekt |
| **wind_speed** | `ws90:speed_1` | ✅ korrekt |
| **wind_gust** | **`ws90:speed_1`** (dieselbe Entität wie wind_speed) | ❌ **fachlich falsch**: Böen = Windmittel. Die AIE erhält `g == w`, Sturmböen werden unterschätzt. Richtig ist `ws90:speed_2` |
| **wind_direction** | deaktiviert | ❌ Quelle vorhanden (`ws90:direction`), Kompass ohne Daten |
| **rain** | deaktiviert | ❌ Quelle vorhanden (`ws90:precipitation`). AIE-Eingang `r = null` |
| rain_total | deaktiviert | Folge: Statistik-Regenzähler von WSP `unavailable` |
| rain_rate | **Modus `entity` ohne Entität** (in der Sicherung: `disabled`) | ⚠️ inkonsistente Kombination. Folge: Regenintensität `unavailable` |
| solar_radiation | externer Wetterdienst, derzeit `unknown` | ⚠️ manuell gewählte Fremdquelle; zulässig, aber keine Stationsmessung |
| weather | externe Wetterentität | zulässig (Darstellungsalternative) |
| lightning_* | eigene Blitzintegration | zulässig (externe Rollen) |
| sun / moon | berechnet | ✅ |

Die Herkunft der Zuordnungen ist unbekannt: Das Schema enthält noch kein `origin`. Nach dem vereinbarten Modell werden alle bestehenden Zuordnungen bei der Migration zu **`legacy_unknown`** und damit geschützt.

## 4. Abgleich mit PROD-Befund und Fixture

- Die Ursachen aus der PROD-Diagnose gelten unverändert: Zufallstreffer „wind“ in „Geschwindigkeit“, Gleichstand bei speed_1/speed_2, Windrichtung ohne Geräteklasse, Regen mit Markierung `measurement`.
- **DEV zeigt zusätzlich die Folgen in einer echten Konfiguration:**
  - **Böen doppelt belegt:** Windgeschwindigkeit und Böen zeigen auf dieselbe Entität. Wahrscheinlich ist das bei der manuellen Zuordnung entstanden, weil speed_1 und speed_2 in der Auswahl gleich heißen („Geschwindigkeit“).
  - **Regen und Windrichtung fehlen** komplett. Damit fallen Regenzustände, Regenintensität und Statistik-Regenzähler der AIE aus.
  - **Regenintensität:** Modus und Entität widersprechen sich.
- Das Referenzprofil würde auf DEV greifen. Integration, Originalname und Fingerabdruck sind erfüllt, obwohl Gerät und Entitäten umbenannt sind.
- **Nach dem vereinbarten Schutzmodell gilt:** Die falsche Böen-Zuordnung (`legacy_unknown`) wird **nicht** überschrieben, sondern erhält einen begründeten Korrekturvorschlag. Die deaktivierten Rollen `wind_direction` und `rain` dürfen eine erneute Erkennung nur füllen, wenn ihre Herkunft `unassigned` ist. Bei `disabled` oder `legacy_unknown` gibt es einen Vorschlag (neue Fälle RT-24 bis RT-26).

## 5. Neue Regressionsfälle aus dem DEV-Befund

- **RT-24 Doppelt belegte Quelle:** wind_speed und wind_gust zeigen auf `ws90:speed_1` (legacy_unknown). Erwartet: kein Überschreiben, Korrekturvorschlag `wind_gust → ws90:speed_2` mit Begründung „Profil: zweites 0x44 = Böe; Rolle teilt Quelle mit wind_speed“.
- **RT-25 Inkonsistenter Modus:** `rain_rate` hat den Modus `entity` ohne Entität. Erwartet: Validierungshinweis „Modus und Quelle widersprechen sich“, Vorschlag `calculated` (abgeleitet aus `rain`). Bei der Migration wird nichts still verändert.
- **RT-26 Altbestand deaktiviert, Profil verfügbar:** `wind_direction` und `rain` sind als `legacy_unknown` + `disabled` übernommen. Erwartet: Vorschläge `ws90:direction` bzw. `ws90:precipitation` (WSP-Auslegung Summenzähler), Übernahme nur nach Bestätigung.

## 6. Offen

- **Tageszyklus der Batterieanzeige** (56 % ↔ 100 %, siehe 2a): Ursache ungeklärt. Bis dahin keine Warnschwelle und keine Ladezustandsaussage aus der Batterie-Rolle.
- **Rücksetzverhalten** des Niederschlagszählers weiterhin unbestätigt (Reset-Grenze 0,2 mm bleibt Vorschlag).
- `station_device` (gespeicherte Geräteauswahl) ist über MCP nicht lesbar, weil die Options-Abfrage fehlschlägt. Bei Bedarf im Konfigurationscenter von WSP ablesen.
