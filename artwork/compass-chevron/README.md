# Original platinum/silver chevrons

Source repository: [TheDaimos/gewitterradar-pro-dev](https://github.com/TheDaimos/gewitterradar-pro-dev), branch `deploy/dev`, inspected commit [`2e0aea85db7ce8c2724bd49bf55e21af91047292`](https://github.com/TheDaimos/gewitterradar-pro-dev/commit/2e0aea85db7ce8c2724bd49bf55e21af91047292).

The SVGs under `hires/` and their runtime copies in `frontend/assets/` preserve the upstream bytes, 1024 × 1024 viewBox, material gradients, shadows and geometry. No substitute/MDI chevron was introduced. The left original rotates 180 degrees for the open state.

| Original | Upstream Git blob |
| --- | --- |
| `gewitterradar-chevron-left-silver-hires.svg` | `fce7231f597e8644e049d7aaf62f096c7aa81499` |
| `gewitterradar-chevron-right-silver-hires.svg` | `6b192ea51fb19948b3396a2a3cb9211b46d9b464` |

Inspected menu sources: `frontend/modules/fullscreen/map-display.js` (`_setMapDisplayMenuOpen`, explicit retained boolean, `aria-expanded` and `menu-open` class), `frontend/modules/ui/skeleton.js` (metal surfaces and eased chevron transitions), `frontend/modules/ui/controls.js`, `frontend/modules/ui/render.js`, and `frontend/modules/weather/display-menu.js`. WSP retains the explicit-open state across HA updates and projects it onto its own horizontal overlay, without rebuilding the card or renderer.

The owner clarified that the material reference is the Moon legend and its configuration in the separate `TheDaimos/gewitterradar` repository. The actual `ensureMoonStyle()`, `applyMoonMaterial()` and `openMoonConfig()` implementations and binding visual master were then read at commit `5798b534dd35f69fc0ba2bf7d8a0d5f0df6b4897`. See [material source record](../../docs/V2.2.2-MATERIAL-SOURCE.md). The reference supplies the drawer/window finish; the original silver chevrons above remain unchanged. No changes were made to either GewitterRadar repository.
