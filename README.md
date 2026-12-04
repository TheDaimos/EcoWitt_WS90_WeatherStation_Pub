# V3.0.0 DEV · Native HA-Integration und Sidebar

Integrationshülle 3.0.0 mit **unveränderter Wetterstation und PKG 2.4.0**. Native Einrichtung, Sidebar und bestehende Lovelace Card teilen dieselbe Laufzeit und zentrale Konfiguration. [Analyse-Einstieg](docs/V3.0.0-DEV-HANDOFF.md) · [Installation / DRA / Rückfall](docs/V3.0.0-INSTALLATION.md) · [PKG-Migration](docs/V2.4.0-MIGRATION.md) · [Bedienung](frontend/CONFIGURATION.md) · [PDF mit Integrationsanhang](docs/Configuration-Integration-V3.0.0.pdf). DEV-Vorabstand; echte HA-/Geräteabnahme steht aus.

# Weather Station Premium

Premium, manufacturer-independent local Home Assistant weather station card, starting with Ecowitt WS90 and Shelly/BTHome. YAML entity mapping.

**Development branch: feature/v1.3-premium-redesign, integration V3.0.0 DEV.** [V2.4.0 frontend baseline](docs/V2.4.0-DEV-HANDOFF.md). Runtime source of truth: [frontend/](frontend/); byte-identical build copies for DRA: [integration](custom_components/weather_station_premium/). See [AIE Package](frontend/AIE-PKG.md), [weather states](frontend/AIE-Zustaende.md), [design](docs/DESIGN.md), and [immutable AIE Golden Masters](artwork/aie/golden-master/). Build the existing simulated demo with `python frontend/build-demo.py`.

For ChatGPT/code review, start with the [V2.2.3 analysis handoff](docs/V2.2.3-CHATGPT-HANDOFF.md). It links the current sources, original design references, actual before/after screenshots, 41 test runs, the real HA heartbeat findings, installation and delivery hashes. Anonymized V2.1.1/V2.2.2 package snapshots remain available; personal device mappings stay local.

Development snapshot, not a released or visually approved final version. Real-device validation remains pending. The 38 original AIE graphics are immutable; runtime variants are stored separately. Personal entity IDs, locations, credentials, personal installation YAML and private screenshots must remain local.
