# Sensor Intelligence – Geräteprofil-Konzept WS90 (Vorbereitung für ChatGPT)

**Christian Köhler — ursprünglicher Schöpfer und Projektgründer.** Vorbereitung: Claude, 07.12.2026. Grundlage ist die Abstimmung ChatGPT ↔ Claude zur Sensor Intelligence.

Status: Konzept, Testdaten und Testfälle, **von ChatGPT am 07.12.2026 freigegeben** (Abschnitt 0). Produktivcode und HA sind unverändert. Umsetzung, Schema und Migration übernimmt ChatGPT.

## 0. Verbindliche Entscheidungen (ChatGPT-Konzeptfreigabe 07.12.2026)

- **Ablage:** Eigenständige `device_profiles.json` für die produktiven Geräteprofile. `catalog.json` bleibt der allgemeine Messgrößenkatalog.
- **Identifikation:** Ein Profil gilt nur, wenn alle drei Bedingungen aus Abschnitt 2 erfüllt sind.
- **Vorrang:** Stabile Unique-ID-Endungen und Übersetzungsschlüssel haben Vorrang vor zufälligen Namenstreffern.
- **Historie:** Sie dient nur der Plausibilitätsprüfung und begründeten Vorschlägen, nie der automatischen Zuordnung.
- **Herkunft:** `legacy_unknown` ist eine eigenständige Herkunft für Altzuordnungen.
- **Erneute Erkennung:** Sie berücksichtigt nur `auto` und `unassigned`.
- **Schutz:** `manual`, `legacy_unknown` und `disabled` werden nie ungefragt überschrieben. Ist eine bestehende Zuordnung fachlich falsch, gibt es einen begründeten Korrekturvorschlag (RT-08, RT-09c).
- **Niederschlagszähler:** Seine Auslegung als Summenzähler gilt nur innerhalb von WSP. Die originalen HA-Entitätsattribute bleiben unverändert (RT-23).
- **Reset-Grenze:** Die 0,2 mm sind ein **unbestätigter Vorschlag**. Das tatsächliche Rücksetzverhalten wird noch geprüft.
- **Abgeleitete Werte:** Regenintensität und Statistik-Regenzähler leitet WSP intern ab, ohne Kreisbezug.
- **Grundsatz:** Herstellerunabhängigkeit und manuelle Sensorzuordnung bleiben vollständig erhalten.

## 1. Inhalt dieses Ordners

| Datei | Zweck |
|---|---|
| `device_profiles.ws90.draft.json` | Profilentwurf für das spätere `device_profiles.json` (erstes Referenzprofil) |
| `fixtures/ws90-sbws90cm-bthome.registry.json` | Anonymisierte reale Registrierung: 15 Gerätentitäten und 8 Störer bzw. Fremdquellen |
| `fixtures/ws90-sbws90cm-bthome.history.json` | Anonymisierte reale Historie: Wind je Stunde (114 h), Regenzähler (5 Tage) |
| `regression-cases.json` | 30 maschinenlesbare Regressionsfälle (RT-01 … RT-26, mit Untervarianten; RT-24–26 aus dem realen DEV-Befund) |
| `DEV-VM109-DIAGNOSE-2026-12-07.md` | Diagnose der nativen Integration auf HA-DEV VM109 und Abgleich mit PROD |
| `tools/baseline_current_discovery.py` | Gibt den Ist-Stand der heutigen `discovery.inspect()` gegen RT-01 aus, ändert nichts |

Ausgangsbefund (`python3 docs/sensor-intelligence/tools/baseline_current_discovery.py`, Prod-Diagnose vom 07.12.2026, mit dem Fixture reproduziert): **13/17 Rollen** von RT-01 sind erfüllt. Es fehlen `wind_speed` (mehrdeutig), `wind_gust`, `wind_direction` und `rain`. Drei der 13 erfüllten Rollen (`rain_rate`, `rain_total`, `solar_radiation`) erwarten keine Quelle und gelten deshalb heute schon als erfüllt.

## 2. Profilidentifikation (nur bei eindeutiger Gerätekennung)

Ein Profil gilt nur, wenn **alle drei** Bedingungen zutreffen:

1. **Integration** `bthome`.
2. **Originaler Gerätename** passt zu `^SBWS-90CM(\s|$)`. Das ist der Kurzname laut Shelly-Dokumentation. Der vom Nutzer vergebene Name `name_by_user` wird ignoriert.
3. **Fingerabdruck:** Alle Pflicht-Endungen der Unique-IDs sind vorhanden (`speed_1`, `speed_2`, `direction`, `precipitation`, `illuminance`, `uv_index`, `pressure`, `humidity`, `temperature`). Deaktivierte Entitäten zählen mit.

Fehlt eine Bedingung, wird **kein** Profil angewendet und es greifen nur die allgemeinen Regeln (RT-04, RT-05). Passen mehrere Profile oder Geräte, wird nichts automatisch zugeordnet (RT-19). Wählt der Nutzer einen Referenzsensor statt des Geräts, wird das Gerät über dessen `device_id` aufgelöst (RT-20).

Entity-IDs und Anzeigenamen spielen keine Rolle (RT-03, RT-21). In der Realität fehlt der Signalstärke-Entität zum Beispiel der Bereichszusatz in der Entity-ID.

## 3. Rollen im Referenzprofil

| Rolle | Unique-ID-Endung | Beleg |
|---|---|---|
| wind_speed | `speed_1` | Shelly: erstes BTHome-0x44 = wind speed |
| wind_gust | `speed_2` | Shelly: zweites 0x44 = gust speed. Historie: in 114/114 Stunden Mittel und Max ≥ speed_1 |
| wind_direction | `direction` (translation_key `direction`) | 0x5E, Einheit °, keine Geräteklasse |
| rain | `precipitation` | 0x5F, 0,1 mm, 16 bit. **Summenzähler trotz `state_class: measurement`**, über 5 Tage monoton belegt |
| rain_detected | `moisture` (binary) | 0x20 rain status = Feuchtesignal, **niemals Menge** |
| voltage (Kondensator) | `voltage` | 0x0C capacitor voltage, keine Batteriespannung |
| battery / signal_strength | `battery` / `signal_strength` | eindeutige Metadaten |
| temperature, humidity, dew_point, pressure, illuminance, uv_index | gleichnamige Endungen | eindeutige Metadaten |
| rain_rate | – | wird intern aus `rain` abgeleitet (15 min) |
| rain_total | – | Statistik-Regenzähler von WSP, **nie Eingang** (kein Kreisbezug, RT-11) |
| solar_radiation, lightning_* | – | liefert das Gerät nicht, bleiben `unassigned` |

**Regen-Semantik im Profil:** `wsp_interpretation: cumulative_counter`, nur innerhalb von WSP. Die HA-Entität behält `state_class: measurement` (RT-23). **Reset-Regel als unbestätigter Vorschlag:** Sinkt der Wert auf ≤ 0,2 mm, gilt das als Zählerneustart (Neustart, Batteriewechsel, Überlauf bei 6553,5 mm). Jedes andere Absinken ist ein Datenfehler, das Messfenster wird verworfen (RT-14a/b). Die Shelly-Dokumentation sagt nichts über Rücksetzungen. Das Verhalten ist bei einem echten Neustart zu bestätigen.

## 4. Allgemeine Regeln ohne Profil

- **Tokenisierung:** Namen in Wörter zerlegen (Bindestrich, Unterstrich, Leerzeichen, Groß/Klein). „Geschwindigkeit“ und „Download-Geschwindigkeit“ enthalten dann kein Wort „wind“ mehr (RT-10).
- **Übersetzungsschlüssel und Endungen auswerten:** `direction` mit der Einheit ° auf einem Wettergerät zählt als eindeutige Metadaten, darf also automatisch zugeordnet werden (RT-04).
- **Historie dient nur der Plausibilität.** Sie erzeugt Vorschläge mit `needs_confirmation`, nie eine automatische Zuordnung (RT-04, RT-16). Widerspricht die Historie einem verifizierten Profil, gibt es nur eine Warnung (RT-15b).
- **Manuell bleibt immer möglich:** Fehlende oder ungewöhnliche Metadaten (zum Beispiel `measurement` beim Regen) dürfen eine fachlich geeignete manuelle Wahl nicht verhindern. Dann gibt es einen Hinweis „Summenzähler-Semantik bestätigen“ (RT-13).
- **Deaktivierte Entitäten** erscheinen mit dem Hinweis „in HA deaktiviert“ und werden nie automatisch aktiviert (RT-06).
- **Fremdquellen** wie Wetterdienst, Flughafen oder fremde ESP-Spannungen werden nie automatisch zugeordnet, sind aber manuell wählbar, sofern fachlich kompatibel (RT-10, RT-22).

## 5. Herkunft der Zuordnung (entschieden)

- `origin` ∈ `auto | manual | calculated | disabled | unassigned | legacy_unknown`.
- `method` ∈ `profile | metadata | manual | history_plausibility | derived_from_rain | …`, dazu `profile_id` und `profile_version`.
- „Erneut erkennen“ verändert ausschließlich `auto` und `unassigned`. `manual`, `legacy_unknown` und `disabled` bleiben unverändert, mit Hinweis „Profil empfiehlt …“. Bei fachlich falschen Zuordnungen kommt ein begründeter Korrekturvorschlag, der bestätigt werden muss (RT-07 bis RT-09c).

## 6. Anonymisierung

Ersetzt wurden:
- MAC bzw. Präfix der Unique-ID
- Device-ID und Config-Entry-ID
- MAC-Ende im Gerätenamen
- Entity-IDs und Bereich

Unverändert geblieben sind:
- Originalnamen (HA-Sprache Deutsch)
- translation_key und die Endungen der Unique-IDs
- device_class, Einheit, state_class, entity_category, disabled_by
- Messwerte

Zeitangaben sind relativ. Es gibt keine Ortsdaten und keine privaten IDs.

## 7. Noch offen / nächste Schritte

1. ~~Wiederholung auf HA-DEV VM109~~: erledigt am 07.12.2026, siehe `DEV-VM109-DIAGNOSE-2026-12-07.md`. Wichtigster Befund: Böen doppelt auf `speed_1`, Regen und Windrichtung deaktiviert.
2. **Rücksetzverhalten** des Niederschlagszählers bei Neustart bzw. Batteriewechsel bestätigen.
3. **Weitere Profile** (originale Ecowitt WS90, lokale Gateways) nur anhand verifizierter Registrierungsdaten.
4. **Kurzname in fremden Sprachen:** Der Gerätename stammt aus der BLE-Anzeige, ist also sprachunabhängig. Ob HA das Namensformat „SBWS-90CM XXXX“ beibehält, ist mit einer Neukopplung auf DEV zu bestätigen.

Quellen: [Shelly BLE-API, Ecowitt WS90 (SBWS-90CM)](https://shelly-api-docs.shelly.cloud/docs-ble/Devices/BLU_ZB/wstation), [Shelly KB, WS90 und Node-RED (doppeltes 0x44: Wind, dann Böe)](https://kb.shelly.cloud/knowledge-base/from-weather-data-to-energy-intelligence-integrating-an-ecowitt-ws90-with-victron-ekrano-gx-via-shelly-and-node-red).
