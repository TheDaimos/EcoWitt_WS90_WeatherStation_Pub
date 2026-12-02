# Visual master and asset pipeline

The owner approved a photorealistic desktop/tablet/mobile concept on 2026-12-02. It is the visual target, not a runnable mockup. The original PNG is currently held outside this repository; import a public-safe copy after removing device-specific identification and reviewing artwork rights. See docs/BASELINE.md for the original checksum.

## Materials and layers
1. Photorealistic brushed stainless steel, polished bevels, localized reflections and shadow gaps: separate high-resolution assets with scalable 9-slice rectangular frames.
2. Recessed dark blue/anthracite dials, subtle realistic textures: optimized WebP; avoid baked labels, values, needles and controls.
3. SVG scales, text, units, curves and dynamic value indicators; gold/brass moving pointers, true mechanical compass from GewitterRadar.
4. Subtle glass reflection layer in CSS/SVG; independent Canvas rain, condensation and frost with local wipe mask and explicit opt-out. Preserve readability and scrolling.
5. Use locally bundled assets only; no external stock image hotlinks or runtime dependency on cloud imagery.

## Instrument family
Temperature, relative humidity and dew point have equal visual weight with wind. Include rain, pressure, illuminance and UV. Each has a coherent material language, not an identical generic tile. One-touch switches digital/spectrum/history (or appropriate alternate view); preserve the last view per card/device. Tap on instrument icon opens details. Keep independent history periods and long-press selection.

Humidity: 0–100% continuous brown/orange/yellow/green/cyan/blue/violet spectrum; recessed glass and polished steel with gold animated indicator. Dew point and temperature-minus-dew-point stay visible in every mode. Do not equate color with a hazard rating.

Wind: original rustic hammered steel GR compass, not a raster mockup; retain original spring movement, color thresholds configurable (20/62/118 km/h default). Wind speed and gusts labeled separately. No fake direction samples.

Astronomy: full-width horizontal time/elevation curve, horizon line, gold sun, silver moon using original GR phase assets if rights permit, separate actual lunar elevation curve and position on the same time axis. Dawn, sunrise, solar noon (not always zenith), sunset, dusk, moonrise/set, illumination, phase, azimuth and altitude. No fabricated event times. HA location/timezone or explicit YAML overrides; handle polar days, midnight, DST and unavailable events.

## Layout
Use actual card width, not device user agent. Initial thresholds: <480 one column, 480–899 two, >=900 three. Override with layout.columns: auto/1/2/3 subject to usable width. Preserve typography and touch sizes; mobile may arrange small instruments in pairs inside a single module if appropriate. Full-width astronomy. Panel/Sections support; no horizontal overflow. Weather Effects, wipe and clear controls in title upper right; compact accessible buttons on narrow cards. Keep normal navigation and scrolling.

## Asset workflow
Design master → separate transparent frame/dial/pointer masters → optimize WebP and SVG → implement dynamic components → screenshots against design master → iterate → owner acceptance. Keep original high-res masters apart from runtime dist assets. Record author/source/license and dimensions for each asset. No stock reference images in public repository.
