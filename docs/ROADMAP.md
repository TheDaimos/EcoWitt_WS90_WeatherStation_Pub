# V1.3.0 DEV backlog

## Verbindliche Release-Reihenfolge für WSP 3.8

- WeatherRouter wird zuerst als öffentliche Version **1.0.5 FINAL** finalisiert.
- Vor WSP-Finalisierung muss die endgültige Kompatibilität mit diesem tatsächlichen FINAL-Build nachgewiesen und dokumentiert werden; derzeit **offen**. [Prüfplan und Willkommens-Nachtrag V3.8.65](WSP-V3.8.65-WEATHERROUTER.md).
- WeatherRouter bleibt eine vollständig optionale, separate HA-Integration. Keine PME-Integration in diesem Releasezyklus. Keine FINAL-/PROD-Freigabe durch diesen DEV-Auftrag.

## Linie 3.9 · Kartenengine

- [3.9.0 DEV · Kartenengine und optionale Premium Map Engine](WSP-V3.9.0-KARTENENGINE.md): **REVIEW**. Pilot DWD-Karte, Vorgabe Aus. Als Nächstes Christians Sichtprüfung auf VM109, danach mit eigenem Auftrag das Warnungscenter. Der Satz „Keine PME-Integration in diesem Releasezyklus“ gilt weiter für 3.8.

## Aktuelle DEV-Einführung

- [WSP-WELCOME-001 · V3.8.63](WSP-WELCOME-001-V3.8.63.md): zusätzliche Einführung vorhandener 3.8-PRO-Funktionen; DEV-Abnahme ausstehend. Kein PME-/LIVE-/3D-Umfang.

## Aktuelle Kartenplanung

- [FUTURE-MAP-001 · Projektübergreifendes Premium Map Branding](collaboration/FUTURE-MAP-001-PREMIUM-MAP-BRANDING.md) ist **FUTURE / PLANNED**. Die geplante Kartenbibliothek für GewitterRadar und Weather Station Premium baut auf Platin, Bronze, Graphit und Mitternachtsblau auf. Der [laufende V3.8-Premium-Polish](collaboration/MASTER-PREMIUM-POLISH-MOBILE-MAPS.md) hat Vorrang.

All items are open unless verified in the actual repository. This is a work plan, not an implementation report.

- [ ] Import and verify exact V1.2.0 rollback baseline and source, without exposing personal configuration or unlicensed assets.
- [ ] Add approved public-safe design master and asset provenance.
- [ ] Extract original GewitterRadar compass and moon asset sources with pinned upstream commit; identify Hammerschlag Rustikal.
- [ ] Reproduce compass animation bug; fix persistent animation lifecycle and sparse updates; test four needle colors.
- [ ] Create separate high-resolution steel frames, dials, pointers and glass assets.
- [ ] Temperature / humidity / dew point / pressure / rain / light and UV instruments; one-touch views and stored selection.
- [ ] Horizontal sun/moon astronomy module with event times and curves.
- [ ] Header Weather Effects controls; retain wipeable rain/dew/frost; test touch vs scroll and reduced motion.
- [ ] Auto and explicit 1/2/3-column layout, Panel and Sections; test iPad and mobile.
- [ ] Verify rain counter semantics; preserve raw history and long-term statistics; flag gaps.
- [ ] Add RSSI, capacitor voltage and optional communications diagnostics.
- [ ] Automate unit tests and Chromium screenshots (plus WebKit where feasible); compare rendered results with approved master.
- [ ] Package DEV ZIP, generic YAML example and changelog; owner real-device validation before release.

## Done criteria
Working code in the DEV branch, reproducible tests, screenshot evidence, installable package, known limitations recorded. Do not replace V1.2.0 baseline or claim production readiness without owner approval.


## DWD-Warnungscenter · V3.8.60 DEV (24.12.2026)

Christian Köhler · Live-belegte Warngebietsreparatur mit WR 1.0.7.3; ruhige normale Ansichten, PRO-Warnungscenter, offizielle Polygonkarte/Einzeltexte und begrenzte Pool-Historie. [Bericht und QA](dwd/WARNCENTER-V3.8.60.md). DEV-Bereitstellung, danach gemeinsame manuelle VM109-Abnahme; keine Installation/FINAL-Freigabe. FUTURE-MAP-001 bleibt FUTURE / PLANNED, keine Engine-Migration in diesem Auftrag.
