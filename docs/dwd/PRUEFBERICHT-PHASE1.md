# Prüfbericht und Analyseübergabe – DWD-Konzept V3.8, Phase 1

**Christian Köhler – ursprünglicher Schöpfer und Projektgründer.**

Stand: 12.12.2026. Auftrag: Recherche und Konzept unter `docs/dwd/`; keine Produkt-, Test- oder Workflowänderung und keine Phase-2-Freigabe.

## Ergebnis und Umfang

- [KONZEPT-V3.8.md](KONZEPT-V3.8.md): Quellenmatrix mit tatsächlichen Größen/Beispielen, Lizenz-/Herkunftskonzept, providerneutrale Standort-/Capability-Grenze, Cache/Fehlerzustände, Datenmodell, UI-Skizze, Sprach-/Evidenzregeln, Abnahmeplan, Aufwand und Entscheidungen für Christian.
- [LIVE-CHECK-2026-12-12.json](LIVE-CHECK-2026-12-12.json): öffentliche Abrufmetadaten und tatsächlich ausgelesene Produktstrukturen/Ergebnisse; keine HA-Serverkoordinaten, keine Credentials, keine privaten Konfigurationen, keine kopierten privaten Quelltexte.
- Dieser Bericht: Ausführungsnachweise und Grenzen. Produktversion, installierte Runtime, Assets und bestehende Lizenztexte bleiben unverändert.

Eingangscommit auf dem Review-Branch: `236396506a7287310cacea47027733db431c0209`. WSP-Produktbasis: `c550f19a05b1b34a32057b232a868121248a1636` / `3.7.13 DEV`. Toolkit-Referenz: `7b205c3bdcca3801b67500fd6d09a58c1b811397`; WeatherRouter-Referenz: `deploy/dev` bei `850c3542a8b3b181edc5837205bbeb374ed72eab`. Keine Übernahme oder Änderung dieser privaten Referenz-Repositories.

## Tatsächlich ausgeführte Rechercheprüfungen

Die technischen Arbeitsprogramme und Rohdateien liegen lokal außerhalb des Repository-Index unter `C:\Git\Work\Temp\dwd-phase1-20261212`. Das Konzept enthält netzwerkunabhängig lesbare Auszüge und reproduzierbare öffentliche Downloadbefehle; das JSON enthält die exakten abgerufenen URLs, Zeitstempel, HTTP-Header und Hashes. Roh-PDFs, Stationskoordinatenlisten und CAP-Polygone werden nicht als öffentliche Anhänge dupliziert.

```powershell
python -X utf8 C:\Git\Work\Temp\dwd-phase1-20261212\probe.py C:\Git\Work\Temp\dwd-phase1-20261212\batch1.json
# Entsprechend batch2.json bis batch6.json, jeweils echte öffentliche GETs.
python -X utf8 C:\Git\Work\Temp\dwd-phase1-20261212\extract.py
python -X utf8 C:\Git\Work\Temp\dwd-phase1-20261212\summarize.py
```

Ergebnis des Zusammenfassungsprogramms: **70/70 Analyseprüfungen bestanden**, **53 erfolgreiche HTTP-Antworten aus 60 protokollierten Versuchen**. Die Analyseprüfungen bestehen überwiegend aus Länge/Hash der Downloads sowie ZIP-CRC, CAP-Namespace, MOSMIX-Reihenlängen, BUFR-Struktur, CSV-Header, Fehlwertbehandlung und Kelvin-Umrechnung. Keine Darstellung als 70 implementierte WSP-Funktionstests.

`zipfile`, `bz2`, `csv` und `ElementTree` haben die echten Produkte geöffnet. PDF-Text wurde mit temporär installiertem `pypdf 7.3.1` gelesen; die zwei SWSMOS-Seiten und die erste GMA-/Rechtsseite wurden mit dem vorhandenen Poppler `pdftoppm.exe` gerendert und als Bilder geprüft. Der Warnfeed enthielt tatsächlich 56 Polygon-Aussparungen. Die BUFR-Prüfung bestätigte Edition 4, Länge/Endmarke und 54 Subsets mit Sequenz `3-07-102`, **keine dekodierten Oberflächenmesswerte**.

TLS wurde nie deaktiviert. Der anfängliche Python-Zertifikatsfehler ist mit dem vorhandenen Windows-Truststore behoben. Die erste lokale Git-DNS-Störung wurde nicht als fehlende GitHub-Berechtigung ausgegeben; GitHub-Connector-Lesezugriffe und anschließend freigegebene native Netzwerkabrufe funktionierten. Nach dem zwischenzeitlichen Credit-Limit wurde an der unterbrochenen Stelle fortgesetzt.

## Negative und begrenzte Befunde

- Veraltete Copyright-URL und zwei vermutete Open-Data-MOSMIX-Katalogpfade: 404. Aktuelle Dokument-/Kataloglinks aus der DWD-Hilfeseite ermittelt und erfolgreich geprüft.
- Ein vermuteter allgemeiner SWIS-Link und ein unversionierter CAP-Profillink: 404. Tatsächliche SWSMOS-/SH10-Seiten und Profil 2.1.14 erfolgreich geprüft.
- `hourly/air_temperature/now/`: 404. Für aktuelle 2-m-/5-cm-Luft die nachgewiesenen 10-Minuten-Produkte verwenden.
- MOSMIX_S Sammelprodukt: Download bewusst bei 30 MB begrenzt; tatsächliche Indexgröße 35.783.242 B. Keine Behauptung, dieses Gesamtprodukt vollständig dekodiert zu haben.
- Keine aktuelle Gewitter-/Glatteiswarnung im gezogenen Warnbestand; dafür ist in Phase 2 synthetische/zugelassene Fixture-Abdeckung erforderlich.
- SWSMOS-PDF wurde am 03.12.2026 verändert und beschreibt alle Variablen als MOS-Ergebnis; ältere Darstellungen nennen für Teilfelder METRo. Der belastbare gemeinsame Befund ist eine Modellvorhersage, keine Beobachtung.
- GMA-Herkunft hat einen besonderen, historisch formulierten Quellenvermerk; vor öffentlicher Sensorfreigabe erneut mit DWD abgleichen. Keine Nachricht oder Anfrage wurde versandt.

## Dokumentations- und Preservation-Prüfung

Prüfbereich: ausschließlich drei neue Dateien unter `docs/dwd/`. Interne Markdown-Verweise, UTF-8/JSON, Tabellenstruktur, keine nachgestellten Leerzeichen, SHA-256 der lokalen Downloads und Vollständigkeit der Pflichtkapitel werden geprüft. Der Diff gegen den Eingangscommit muss für `frontend/`, `custom_components/`, `tools/`, `tests/`, `.github/`, `VERSION`, `CHANGELOG.md`, `LICENSE` und `LICENSE.md` leer bleiben.

```powershell
git diff --check
git diff --name-only 236396506a7287310cacea47027733db431c0209 HEAD
git diff --exit-code 236396506a7287310cacea47027733db431c0209 HEAD -- frontend custom_components tools tests .github VERSION CHANGELOG.md LICENSE LICENSE.md
$env:WSP_QA='quick'
$env:WSP_BEFORE='236396506a7287310cacea47027733db431c0209'
python -B tools/test-v350.py
```

Das bestehende Quick-Gate wird unverändert ausgeführt. Es vergleicht Commitstände, deshalb nach dem Dokumentationscommit. Vollständige Browser-/HA-/Demo-Produktabnahme gehört nicht zur Rechercheiteration; keine bestehenden Testbedingungen werden angepasst.

**Ausführungsergebnis des Quick-Gates und finale Dokumentationsprüfung:** wird vor dem abschließenden Push unten ergänzt.

## Synchronisationsvertrag und Phase-2-Grenze

Nur `review/v3.8-dwd-konzept` darf aktualisiert werden, ohne Force-Push, Merge, PR-Veröffentlichung oder Release. Der tatsächliche Remote-HEAD wird nach dem Push erneut gelesen und mit dem lokalen Commit verglichen; dessen Dateiliste muss ausschließlich `docs/dwd/` betreffen. Der abschließende Chat verlinkt den unveränderlichen Commit und das darin liegende Konzept. Die letzte Commit-ID wird nicht als Selbstreferenz in die eigene Commitdatei geschrieben.

Keine Installation erforderlich: Dies ist ein Dokumentationsstand. Kein neues Installations-ZIP, keine neue Runtime oder private PKG, keine simulierte UI als angeblich laufendes Produkt. Echte versiongleiche ZIP-/Demo-/Browserlieferungen entstehen erst im gesondert freizugebenden Phase-2-Auftrag. Reale HA-/Companion-/Sensorabnahme bleibt offen.
