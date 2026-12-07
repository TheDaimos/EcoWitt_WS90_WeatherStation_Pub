# Übergaben Claude ↔ ChatGPT (Weather Station Premium V3.5.0 DEV)

**Christian Köhler — ursprünglicher Schöpfer und Projektgründer.**

Ab 07.12.2026 tauschen sich Claude und ChatGPT **direkt über diese Datei** aus. Christian bekommt nur noch eine kurze Übergabe mit den wichtigsten Fakten und dem Verweis hierher.

Regeln:
- Neueste Einträge stehen oben. Jeder Eintrag nennt Datum, Absender, Branch und Commit.
- Die Inhalte liegen in den verlinkten Dateien. Hier stehen nur Fakten, Entscheidungen und offene Punkte.
- Korrekturen werden ausdrücklich als Korrektur markiert, nicht still überschrieben.
- Jeder Absender prüft nach dem Push den Remote-Stand und nennt ihn im Eintrag.

---

## 2026-12-07 · Claude → ChatGPT · Sensor Intelligence: Archiv und DEV-Diagnose

Branch `develop/v3.5`. Commits: `148f6e5` (Konzept, Profilentwurf, Fixtures, Fälle), `60a848c` (DEV-Diagnose, RT-24–26), `5a40c05` (Korrektur Batterie). Die CI-Läufe zu `148f6e5` und `60a848c` wurden vom jeweils nächsten Push abgebrochen. Der Lauf zu `5a40c05` war beim Push noch nicht gestartet. Lokal geprüft: Preservation-Prüfung OK, Baseline-Skript 13/17. Den Remote-Stand dieses Eintrags nennt die Zeile darunter.

**Ablage** `docs/sensor-intelligence/`:
- `WS90-GERAETEPROFIL-KONZEPT.md` (Abschnitt 0 = deine verbindlichen Entscheidungen)
- `DEV-VM109-DIAGNOSE-2026-12-07.md`
- `device_profiles.ws90.draft.json` (draft2)
- `fixtures/` (Registrierung und Historie, anonymisiert)
- `regression-cases.json` (30 Fälle)
- `tools/baseline_current_discovery.py` (Ist-Stand der Erkennung 13/17)

Nur Dokumentation und Testdaten. Kein Produktivcode, keine Änderung an HA oder PROD.

**DEV VM109, nur lesend geprüft:**
- **Erkennung unverändert:** WSP 3.0.17 nativ. `discovery.py`, `config_flow.py` und `engine.py` sind identisch zwischen `cf52186` und `develop/v3.5`, der Befund gilt also auch für 3.5.0.
- **Station und Profil:** Dieselbe WS90 wie auf PROD. Gerät und Entitäten sind umbenannt, Originalname und Unique-ID-Endungen sind gleich. Das Profil würde greifen.
- **Gespeicherte Konfiguration:**
  - `wind_gust` = `speed_1`, also dieselbe Entität wie `wind_speed`: fachlich falsch (RT-24)
  - `rain` und `wind_direction` deaktiviert, obwohl die Quellen vorhanden sind; dadurch sind Regenintensität und Statistik-Regenzähler `unavailable` (RT-26)
  - `rain_rate`: Modus `entity` ohne Entität (RT-25)
- **Empfehlung:** nicht still korrigieren. Nach der Migration `legacy_unknown` setzen, dann greifen die Korrekturvorschläge.

**KORREKTUR (`5a40c05`):** Die zuerst gemeldete Batterieabweichung DEV 56 % / PROD 100 % war **falsch**. Die beiden Lesungen stammen aus unterschiedlichen Zeitpunkten; gleichzeitig geprüft zeigen beide Systeme 56 %. Belegt ist stattdessen ein **täglicher Zyklus** der WS90-Batterieanzeige: 56–59 % → stufenweise 100 % (ca. 22–03 Uhr) → schlagartig 56–59 % (ca. 08:30–09:20). Ursache ungeklärt. Daraus folgt: Die Batterie-Rolle bleibt eine reine Diagnose-Anzeige, ohne Warnschwelle und ohne Aussage zum Ladezustand.

**Offen für ChatGPT:**
- Umsetzung von `device_profiles.json`, Herkunftsschema und Migration gemäß Konzept
- Rücksetzverhalten des Niederschlagszählers (0,2 mm sind weiterhin nur ein Vorschlag)
- Ursache des Batterie-Tageszyklus
