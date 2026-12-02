# V1.3.0 DEV 3 — View System

2026-12-02. Based on exact local DEV 2 source and assets. DEV 2 ZIP SHA-256 ec3d7c0d32fab564167d4d13a85229865716bc55897cffcc70db92683bf9f9fc.

DEV 3 installable local ZIP SHA-256 a93d0f3a0fec5a6c285c338d54e3297f6c8c945d93c87270c812aaedd75f1c08. The 15 source/config/test files and 5 WebP runtime assets in frontend/ were uploaded byte-for-byte; Git blob SHAs verified against original local bytes. The generated self-contained demo is reproducible with tools/build-demo.py; not tracked separately. Original archive and master image remain untouched locally. Main branch unchanged.

## Functional
Seven actual preset layouts; header selection; stored view; configurable density; actual card width; preserve instrument DOM, spring, history period, and size. Wind/gust and temperature/dew joint charts when units and recorded values permit, max gust, clear glass. Rain sensor value explicitly distinguished from period total. Existing effect toggle and local wiping preserved.

## Tests
Local Node: 8 history checks and astronomical/weather-mode sanity tests. Local Chromium: original compass regression, five widths, three compass sizes, unchanged chart bounds, no spring reset, frost wipe, effects toggle; 35 preset/width combinations, menu, overflow, history navigation, local storage, density, companion series and clear glass. Simulated HA only; actual Safari/iOS, iPad and HA acceptance pending.

## Visual and functional work remaining
New independent photorealistic design masters for each of the seven editions; final round thermometer/barometer and original GR lunar graphics; wind rose (circular, weighted valid history), rain duration/rate/calendar where supported, day length enhancement, weather-dependent selection optional, final polish and visual approval. No claim of complete design fidelity. The exact V1.2.0 baseline remains a local archive pending public-safe review/import; don't tag this commit as V1.2.0. Rain counter semantics remain unconfirmed.

## Reproduce
From repository root, run python tools/build-demo.py, then node --experimental-default-type=module frontend/tests/test-history.mjs and node --experimental-default-type=module frontend/tests/test-effects-astronomy.mjs. Browser tests use Playwright Python and Chromium at /usr/bin/chromium; legacy compass test writes screenshots under /mnt/data. See frontend/README.md.
