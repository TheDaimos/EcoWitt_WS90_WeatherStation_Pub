# View System — approved concepts, 2026-12-02

User approved seven equally premium views. The goal is not merely hiding tiles: distinct hierarchy, material character and focus with shared data, instruments, history and animations. Master is the full instrument panel; all other views must match its visual quality.

| ID | Name | Primary composition | Secondary content |
|---|---|---|---|
| master | Precision Instruments | Complete meteorological instrument panel: temperature, humidity/dew, wind, rain, pressure, light/UV | full astronomy, histories and diagnostics |
| clean | Platinum | Large typography, generous negative space, subtle polished steel; temperature hero | compact humidity, dew, pressure, wind, rainfall, lux/UV; astronomy reduced; histories on demand |
| climate | Crystal Glass | Temperature, humidity spectrum, dew point and spread, blue/silver glass | day/night means, min/max, combined temperature/dew/humidity histories, condensation potential (not measured surface moisture) |
| wind | Storm Edition | Large original GR spring compass, wind speed and gusts stacked to its side | full-width history, Beaufort, max gust, historical circular wind rose and prevailing direction where data supports them |
| rain | Aqua | Rain amount and histogram with seven periods, rain sensor and wipeable glass | humidity, dew, frost potential; rain rate/duration/calendar only when supported by data |
| astronomy | Celestial | Horizontal sun and moon elevation paths on common time axis, local event times, actual phase images from GR | azimuth, elevation, day length, illumination, lux and UV; subtle sun-height-dependent background |
| ambient | Signature Edition | Large temperature and quiet atmospheric glass; minimal chrome | humidity, wind, dew, weather detection; controls accessible on interaction; no default historical charts |

## Interaction and responsive rules
- Header view selector with seven named choices, icons (premium assets when ready), accessible active state. Remember view per card and device; YAML default view.preset, optional view.density compact/balanced/detailed. No change of entity configuration when switching. Auto weather-dependent selection is a future opt-in, never override user preference silently.
- Actual card width determines one/two/three columns; respect explicit columns when feasible. Panel, Sections, iPad portrait/landscape, mobile; focus modules span available width. No horizontal overflow; maintain comfortable touch targets.
- All instrumentation shares a consistent hierarchy of stainless steel, glass, navy/anthracite, brass accents. Separate photorealistic frame/dial artwork from SVG data and Canvas weather effects. Produce independent high-res design masters for each view, then compare actual browser captures. No stock images or private data in repository. Prior generated master is a visual target, not a finished asset.
- Keep temperature, humidity and dew point prominent. Never imply measured cloud conditions or surface frost from temperature/humidity alone. Never fabricate missing totals or histories.
- One-touch compass cycles compact / premium / maximized. Speed and gust values stacked beside compass; configurable left/right. Direction stays visible, full-width history stays same height/width. Tap history opens detail; tap period cycles; long press or chevron opens period menu. Do not reconstruct compass DOM or reset animation angle/velocity on size change; retain original spring parameters and four metallic needle colors. Remember size per card/device.
- Weather effects controls upper right; wipe mode and clear action remain accessible; no scroll interception outside explicit wipe mode.
- Preserve all seven time ranges, recorder and LTS coverage, YAML entity mapping, optional diagnostics, prior working features. Rain semantics not yet confirmed.
- The seven concepts and optional future features are not a claim of implementation. V1.3.0 DEV 2 local ZIP is the current runtime basis; exact baseline and complete runtime sources still need repository import. No release without actual browser and owner validation.

## V2.0.1 extension — eighth view
`one_pager` (Adaptive Instruments) reuses the existing live instruments, history data and compass. It adapts the grid to actual card width and available viewport height, not user-agent identification. Short landscape uses four columns with Astronomy beside other instruments; taller landscape uses three or four, portrait tablet two, narrow phones one with normal scrolling. Compact modes move detailed period selection/statistics into instrument details. Preserve actual measurements, chart gaps and detail navigation. The moon cycle is normally closed and opens as an overlay above its bottom dock without changing card or page height. The engraved chevron rotates using original GR `.16s ease` transition; local state optional. See docs/V2.0.1.md and commented frontend/beispiel.yaml. These browser-tested changes do not imply real-device acceptance.

## V2.0.2 extension — synchronized emblems
One shared `icons.size` preference per card and browser: small / medium / large / maximized. Tap an instrument emblem to cycle all emblems, tap the title/chart for details. Optional `icons.tap_action: history` restores the previous behavior. `icons.remember_size` controls local persistence; default true. One-Pager uses four distinct compact sizes when height is limited and keeps the selected preference for other views. The compass and control icons do not scale. Reduced motion is respected.
