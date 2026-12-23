# Third-party rights and provenance / Rechte Dritter

Christian Köhler — Originalentwicklung und ursprünglicher Urheber von Weather Station Premium. This does not claim ownership of third-party works.

The project applies Model B to components for which the owner has the necessary rights. Existing third-party licenses, notices, and lawfully granted historical rights remain unaffected. The license text was adapted only by replacing the project name from [Gewitterradar LICENSE at 0af52b6ad2d351c8bcabc1b747fb3280af6dfd0c](https://github.com/TheDaimos/gewitterradar/blob/0af52b6ad2d351c8bcabc1b747fb3280af6dfd0c/LICENSE). This is not a comprehensive third-party rights audit; complete source/artwork provenance and redistribution review remains a FINAL release gate. In particular, review any reused GewitterRadar code/assets and historical grants, Home Assistant and any external libraries/assets under their own applicable terms. Do not copy GewitterRadar-specific dedication or attribution for services not used here.

## By-C.K. logo

Exact original WebP from [GewitterRadar Project Hub offline asset](https://github.com/TheDaimos/gewitterradar/blob/0af52b6ad2d351c8bcabc1b747fb3280af6dfd0c/frontend/project-hub/offline/assets/ck-logo.webp), reused with owner instruction. Git blob `a90b34ba3a1df02368ff089ef8b2672f5b6ee418`, 44912 bytes, SHA-256 `06494891eab4ee0a56971dd7f505da083a2c4b004d87a8c780afae3ae69c3e51`. No resizing, recompression or design change. Only used in About; excluded from weather icon catalog. Existing project emblem and artwork remain unchanged.

## Project Hub presentation

Exact original [GR offline project presentation](https://github.com/TheDaimos/gewitterradar/blob/a5721d6978122a9984001937467260bc12e57ee4/frontend/project-hub/offline/index.html) used as styling source by owner request. Original sprite Git blob feefcef4070290f45ddb2f8b6da280523c78ec77, SHA256 28c1f3e5d6d8ee1d335fff677361dc4b9cbad9abb19dc06e7d469d5066d63271; official WSP emblem 512 PNG Git blob 8164d9d1d303c48f6f238e2bde93c2a42b7bffcf, SHA256 a0e9ebe11536b31232f5a116e1de2762e565ea94c65fa4e76ecee53d6214b48c. Project inventory and public link labels derived from [central Project Hub](https://github.com/TheDaimos/project-hub/blob/3c719b667b457d06b75a2891b3a5ca832ddc334c/index.html). Existing third-party and historical rights remain unaffected.

## MapLibre GL JS 6.6.0 (DWD-Karte, ab 3.8.24)

Unverändert mitgeliefert unter `frontend/vendor/maplibre/` bzw. `www/runtime/vendor/maplibre/` (`maplibre-gl.mjs`, `maplibre-gl-shared.mjs`, `maplibre-gl-worker.mjs`, `maplibre-gl.css`) aus dem npm-Paket `maplibre-gl@6.6.0`. Lizenz: 3-Clause BSD, Copyright (c) 2023 MapLibre contributors; vollständiger Text in `vendor/maplibre/LICENSE.txt`. Gleiche Version wie im GewitterRadar-MapLibre-Labor V0.90.

## Kartendaten und Kartenstile (DWD-Karte)

Kartenstile `positron`, `liberty`, `bright`, `dark`, `fiord` werden zur Laufzeit im Browser von OpenFreeMap (https://openfreemap.org) geladen, nicht mitgeliefert. Kartendaten © OpenStreetMap-Mitwirkende (ODbL), Kacheln © OpenMapTiles; die Quellenangabe wird in der Karte angezeigt.

## Silvester-Taschenuhr (ab 3.8.47)

Die sechs Bilddateien `silvester-watch-*.webp` stammen bytegleich aus Christian Köhlers Silvester-Countdown und werden auf seinen ausdrücklichen Wunsch in Weather Station Premium verwendet. © Christian Köhler. Der Rechtevermerk des Originalprojekts für Bilder, 3D-Modell und CK-Zeichen gilt für diese Originale. Quelle und Git-Blob-Nachweise sind in `docs/V3.8.47-TASCHENUHR.md` dokumentiert. [Originalrepository](https://github.com/TheDaimos/Silvester-countdown-pub)

Die persönliche Live-Uhr wird beim Öffnen als externe Seite von GitHub Pages geladen. Die Originalseite bezieht Cormorant Garamond und Parisienne über Google Fonts. Seit V3.8.48 fügt der WSP-Dialog keine eigene Signierung oder Schriftdatei hinzu; die Live-Seite steuert den Neujahrsgruß selbst.

## Daten über WeatherRouter (optional)
- Pegel: Wasserstraßen- und Schifffahrtsverwaltung des Bundes (WSV), PEGELONLINE, Datenlizenz Deutschland – Zero – 2.0. Nur mit PRO-Option „Pegel einbeziehen“.
- Pollen: CAMS Europe (Copernicus Atmosphere Monitoring Service) über Open-Meteo.
- Stationsdaten, Warnungen, Radar, MOSMIX: Deutscher Wetterdienst (DWD).
