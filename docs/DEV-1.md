# V1.3.0 DEV 1 — first local implementation

Local installable ZIP built and tested on 2026-12-02 from the exact V1.2.0 archive. Original baseline unchanged; SHA-256 verified against docs/BASELINE.md.

DEV archive: weather-station-premium-v1.3.0-dev.1.zip
SHA-256: ac705c88d47613c17bbbd88d8480db3a4b6b0462b13747aa525c560ce5abe263

## Implemented in local package
- First generated stainless steel bezel, converted to WebP (1548 × 342) for the responsive frame and separate dynamic humidity spectrum. Original master PNG 2172 × 724 retained locally.
- One-touch humidity spectrum / digital / history, persistent local view; dew point and spread always visible.
- Fix for discarded visual angle on calm or missing wind direction. Keep original spring constants. Executable source patch in tools/patch-compass-calm.py.
- Horizontal solar and lunar elevation curves, dawn/dusk, rise/set, solar noon; approximate event calculations.
- Header weather effects controls, retained wipe interaction, responsive columns, optional RSSI footer.
- Node history and weather/astronomy tests passed. Local Chromium tests passed: calm-to-wind intermediate frames, unchanged HA update, purple color, three humidity modes, header, 360/390/768/1024/1280 viewport widths, frost wipe and effects off.

## Not complete
The full runtime ZIP and binary art assets are still outside GitHub: direct network access from the build environment cannot resolve github.com and the connector has no file-upload action accepting the archive. This commit is NOT a complete build or release. Import the verified archive and assets before continuing with Codex in the repository. No release published; main unchanged.

Full reference fidelity remains pending: round thermometer and barometer, detailed modular frames, polished indicator, original GR moon images, real HA and Apple device tests, complete sparse-update and animation regression. Rain cumulative semantics remain unverified. No private device IDs or stock photos were added here.

GR moon phase source located: custom_components/gewitterradar/frontend/assets/moon/{00_neumond,01_zunehmende_sichel,02_erstes_viertel,03_zunehmender_mond,04_vollmond,05_abnehmender_mond,06_letztes_viertel,07_abnehmende_sichel}_512.png. GR tree SHA: 0af52b6ad2d351c8bcabc1b747fb3280af6dfd0c. Confirm redistribution rights and import the originals locally before using them.
