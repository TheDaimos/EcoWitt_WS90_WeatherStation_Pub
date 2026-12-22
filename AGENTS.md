# Development contract — Weather Station Premium

## Scope and workflow
- Keep the Home Assistant custom card manufacturer-independent. All entity IDs belong in YAML, never in hard-coded device-specific source.
- Preserve the exact V1.2.0 ZIP and its source before changing runtime code. Do not call an approximate reconstruction a rollback baseline.
- Develop V1.3.0 on feature/v1.3-premium-redesign. Do not merge or publish a release before validation and owner acceptance.
- Read docs/DESIGN.md and docs/ROADMAP.md before implementation. Keep changes small, reproducible and documented.

## Protected behavior
- Reuse the original GewitterRadar compass SVG, rustic hammered steel frame and original spring/damper mechanics. Audit the source and record its upstream commit. Preserve angular shortest-path behavior, velocity, overshoot, settling and four metallic needle colors (gray, blue, red, purple).
- Fix the visible jump on sparse BTHome updates: keep rendered angle and velocity in a persistent animation instance across hass updates and DOM rerenders. Update target only; animate on requestAnimationFrame while moving. No invented sensor direction. Test 359°→1°, 1°→359°, unchanged updates, disconnect and reattach, reduced motion.
- Preserve current history periods and statistics, temperature/humidity/dew-point visibility, local wipeable glass, effect toggle, and YAML compatibility. Do not fabricate rainfall totals; validate cumulative semantics and coverage.
- Do not change GewitterRadar itself when extracting reusable components.

## Quality gates
- Verify actual code and assets, not only screenshots or mock data. Test math and missing values, then browser interactions and responsive layout with simulated HA data.
- Browser screenshots at card widths 360, 390, 480, 768, 900, 1024, 1440; portrait and landscape, Panel and Sections, normal and effect-enabled. Check overflow, text readability, touch, scroll, long press and history navigation.
- Test sparse compass updates at approximately eight-second intervals with unrelated HA state updates in between. Observe intermediate frames and settling; verify no animation restart or snap.
- Include test commands/results, known limitations, source references and installable ZIP in each delivery. Keep demo values labeled simulated. Real HA/Companion app tests remain owner acceptance.
- Do not publish private IDs, locations, credentials, private screenshots or unlicensed stock images. Verify artwork/code reuse rights before public distribution. Never mark a task done until its evidence is available.

## Configuration documentation and private packages (V1.3.8 onward)
- Every configurable option must be documented in the fully commented German `frontend/beispiel.yaml` in the same iteration, including true/false meaning, allowed values, units, defaults, dependencies and fallbacks. HA may strip YAML comments; the ZIP is the durable reference.
- Each personal installation ZIP must contain a complete commented `ecowitt_ws90_card.yaml`, the applicable `ecowitt_ws90_pkg.yaml`, README and CHANGELOG. Keep personal entity IDs, locations and other private configuration out of the public repository. Preserve original user-provided artwork separately from optimized runtime assets, and review redistribution rights before a public release.
- Instrument summaries use jointly centered inline label/value with an instrument-colored prominent value. Put technical explanations behind the gold info-i; preserve warnings and native HA entity access.

## V2.0.1 interaction standard
- Keep toolbar dimensions invariant when effect/button state changes. Use original premium close artwork without an additional frame and sticky dialog title. Scope status updates to the intended DOM region.
- Preserve engraved control artwork masters privately; optimize runtime artwork losslessly, target at least 4x visible CSS size. One-Pager orientation and height are adaptive, not separate compass/measurement instances; opening the lunar overlay must not change card/page height. Avoid forced tiny typography; allow ordinary scrolling where space is insufficient.

## V2.0.2 icon interaction
- All instrument emblems share a single selected size. Preserve four distinct steps even in tight One-Pager layouts. Keep details available through separate heading/chart controls; do not resize the compass, info, close or chevron artwork. Preserve original image files and support reduced motion.

## V2.0.3 delivery and diagnostics standard
- Each private install ZIP contains only the current version; preserve rollback versions separately, with hashes. Include the interactive standalone HTML demo, actual-browser previews, commented YAML and test report in each delivery.
- One-Pager astronomy should use its full inner width without stretching. Preserve marker visibility, crop only unused whitespace, and allow ordinary vertical scroll when required. Lunar overlay must not change card/page height.
- Show solar lighting and voltage trend only as evidence; never infer or assert a power source from lux alone. Explicit solar charging status is required for confirmation. Uncalibrated bars must not invent a charge percentage or health threshold. Keep diagnostic status updates scoped; avoid clipping icon feedback in instrument tiles.

## Mandatory completion and DEV synchronization (V2.2.3 onward)
- Every completed development iteration includes implementation, executed QA, actual installation artifacts and full synchronization to `feature/v1.3-premium-redesign`; a local ZIP alone is insufficient.
- Commit relevant public source changes, original/runtime assets, tests, results, documentation and changelog. Keep private configurations, attachments and temporary/generated work outside the public index.
- Push the intended DEV branch, fetch/read its actual remote HEAD again, compare local and remote commits, and verify the synchronized source set is complete. Never force-push or merge to main as part of this workflow.
- Provide a versioned ChatGPT analysis handoff linking the source commit, changes, relevant modules/assets, tests/results, known limitations, installation notes and artifact SHA-256 delivery evidence.
- Final delivery must link the actual generated installation ZIP, standalone demo, browser previews and technical report through working URLs or absolute local paths. A normal GitHub source archive is not the installation ZIP; retain versioned rollbacks separately.
- Separate simulated browser/template evidence from real HA/device results. Preserve established entity identities and settings, and deliver a new private PKG only when a demonstrated functional package change requires it.

## Remote DEV build fallback
- On local DNS/Git/CLI failure use the GitHub connector and push-triggered GitHub Actions for builds, tests and artifacts. Check actual run and artifact metadata for the exact source SHA. Never treat missing local DNS as a GitHub permission error. No main merge or public DEV release. See GewitterRadar FINALIZATION_RUNBOOK for the underlying fallback, not its FINAL promotion procedure.

## UI terminology standard (V3.0.11 onward)
- Prefer understandable everyday labels throughout the main view, icon assignment, category filters, AIE, effects, journal and diagnostics. Technical terms belong in smaller secondary text or the existing premium info dialog; retain both aliases in search. Preserve stable state/asset IDs and storage keys. Do not turn possible weather states into confirmed observations.
- Astronomy: display understandable event names and a current calculated light phase separately; distinguish astronomical reference times from measured local brightness. Show actual solar elevation, azimuth and cardinal direction dynamically in details; no fixed azimuth thresholds, no invented positions for missing or historical observations. Preserve the AIE's existing meteorological logic, ephemeris and graphics.

## Protected authorship, product branding and license (V3.0.12 onward)
- Use the exact official product name **Weather Station Premium**; preserve user-configured local titles and all storage/entity identities. Never translate the brand name into Wetter Station Premium. Preserve the native sidebar label.
- Christian Köhler is the original creator and project founder and must be visibly listed first in every project description, README, About dialog and all project-related author/founder/developer/contributor lists, including forks and derivatives under the project's Model B license. Keep third-party notices and previously granted rights intact. Do not claim rights not established; no retroactive relicensing.
- Preserve the original By-C.K. asset (Git blob a90b34ba3a1df02368ff089ef8b2672f5b6ee418), existing Premium controls, About navigation, license text parity and current version display. LICENSE and LICENSE.md are identical; root/installed legal docs and About license text must agree. Keep the legal rights/redistribution audit as a FINAL gate. Model B is explicitly not an OSI license; never assign a false SPDX identifier or suppress HACS license validation to make a run green. Do not change FINAL/main without separate explicit approval.
- Every major UI delivery includes the actual version-matched interactive standalone demo where feasible; see private Dev-Toolkit standard INTERACTIVE_STANDALONE_LIVE_DEMO_STANDARD.md. Test real installed ESM and actual portable artifact independently.

## V3.8 onward — optional WeatherRouter integration (mandatory)
- Weather Station Premium must remain fully operational without WeatherRouter. Never add a required HA dependency, blocking startup call, provider-specific required sensor, or automatic substitution of local observations.
- Detect WeatherRouter and its supported Consumer contract from the existing HA connection; honor the advertised and eligible capabilities. A missing or disabled router is normal (not applicable), while failures of a detected router are differentiated from absence. Local sensor roles, AIE, local astronomy, weather effects and Recorder must continue independently.
- Discover asynchronously with bounded, deduplicated requests; no periodic external downloads just to test presence. Do not retry every HA state update. Re-detect after reconnect or a changed integration list; bound retries when the list is unavailable. Never fabricate missing values, freshness or source. Previously observed external data is not fresh after a transport loss.
- Keep provider storage in WeatherRouter; Weather Station must not create redundant persistent caches. External references may supplement, never silently replace, locally observed inputs. No credential, coordinate or raw payload export. Report real optional state and contract in diagnostics JSON.
- Develop on develop/v3.8; protected V3.7, FINAL/main and PROD remain unchanged. Deliver DRA-compatible DEV files and targeted tests for the changed behavior; wider regression and private Actions only with explicit owner approval. Real HA/device acceptance remains separate.

## V3.8 — UI artwork resolution and map planning

- All UI artwork and icons require a minimum of 4× usable native motif resolution at the largest actual CSS size, in both dimensions and at every quality tier, including Normal. Scalable vectors with fully vector detail qualify. Preserve original masters and transparency. Downsample from verified masters losslessly where feasible. Upsampling and transparent padding do not establish compliance. Record unknown dimensions or absent masters and seek the owner's original before declaring compliance.
- Record purpose, native and usable dimensions, maximum CSS size, quality tier, effective factor, master provenance and outcome in the asset audit. Use targeted browser measurements where artwork size depends on the view. Meteorological data and geographic layers follow their original spatial resolution.
- The shared Premium Map Branding plan is [FUTURE-MAP-001](docs/collaboration/FUTURE-MAP-001-PREMIUM-MAP-BRANDING.md). Keep source attribution, style, viewport, weather geometry and analytical radius independently configurable in the existing renderer.
