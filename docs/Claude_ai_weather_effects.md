# Claude_ai_weather_effects – Technische Referenz der Wettereffekte

**Zweck:** Diese Referenz ist für eine künftige Claude-Instanz ohne Erinnerung an die bisherigen Sitzungen gedacht. Mit ihr soll sich das Wetterglas verstehen, warten, reparieren oder von Grund auf nachbauen lassen. Sie hält fest, welche Entscheidungen getroffen wurden, warum, und mit welchen Konstanten. Die nutzerseitige Beschreibung steht in [WETTEREFFEKTE.md](WETTEREFFEKTE.md).

Stand: V3.5.0 DEV, Branch `develop/v3.5`, Repo `TheDaimos/EcoWitt_WS90_WeatherStation_Pub` (Entwicklung; das FINAL-Repo `TheDaimos/EcoWitt_WS90_WeatherStation` wird von Claude nie beschrieben). Die 3.0-Reihe ist eingefroren in `frozen/v3.0` (= cf52186, entspricht FINAL v3.0.17). Seit V3.0 ist die Karte eine native HA-Integration (`custom_components/weather_station_premium`); die Runtime unter `www/runtime/` ist eine byte-gleiche Kopie von `frontend/` mit Hashes in `www/runtime-manifest.json`. Wenn der Code und diese Referenz voneinander abweichen, gilt der Code. Danach diese Datei aktualisieren.

---

## 0. Kontext und Rollen (zuerst lesen)

- **Betreiber:** Chris (Christian), HA-Engineer. Er schreibt auf Deutsch, also auf Deutsch antworten. Hardware ist eine EcoWitt WS90 Shelly Edition. Die Karte heißt „Weather Station Premium“ (Lovelace Custom Card, ES-Module).
- **Arbeitsteilung:** ChatGPT verantwortet AIE, PKG, UI, Instrumente und Paketierung. **Claude verantwortet die visuellen Wettereffekte.** Leitsatz: *„ChatGPT entscheidet was, Claude wie.“* Der Betreiber hat Claude ausdrücklich die künstlerische Entscheidung übertragen („Du entscheidest! … du bist der Künstler“).
- **Exklusive Phasen:** Es arbeitet immer nur eine KI am Repo. Freigabe und Rückgabe laufen über `docs/V*-DEV-HANDOFF.md` und `docs/CLAUDE-WETTEREFFEKTE-AUFTRAG.md`. Kein Main-Merge, kein Force-Push, keine persönlichen Entitäts-IDs und keine persönliche PKG im öffentlichen Repo. Den Entwicklungsvertrag `AGENTS.md` lesen.
- **Ästhetische Leitlinien des Betreibers** (über mehrere Sitzungen erarbeitet, verbindlich):
  - Keine Lehrbuch-Sternkristalle. Eisblumen sind asymmetrische Büsche oder Rosetten mit ungleichen, gekrümmten Ästen. Viele bleiben klein, nur wenige werden groß.
  - Schneeflocken sind weiche, unregelmäßige Büschel, keine sechszackigen Sterne.
  - Bei Frost ist ein kräftiger Reif erwünscht, Farnfrost am Rahmen ist sehr erwünscht.
  - Frost dominiert: Liegen Frost und Nebel oder Tau gleichzeitig vor, bleibt die Darstellung beim Eis.
  - Gleiches Wetter sieht auf allen Geräten inhaltlich gleich aus. Der Ausdruck (Stufe, Animation oder Standbild) darf abweichen.
  - Graphen und Zahlen bleiben lesbar und werden nie verzerrt. Lichtreflexe stammen nur von fernen Lichtquellen und spiegeln keine Karteninhalte.
- **Historie:** V2.2.0 lieferte das Living-Wetterglas (Claude) auf Basis eines Prototyps (Artifact „Wetterglas · Effekt-Prototyp“, https://claude.ai/artifact/U3F6njtgyKUUiKiKBp3UcR). V2.2.1 ergänzte Classic (das ältere statische ChatGPT-Wetterglas). V2.2.7 und V2.2.8 brachten Masken, Überdeckung und Wischfreigaben von ChatGPT. V2.3.0 ist Stufe 1 von Claude: Living+, Automatisch, Robustheit.

---

## 1. Dateien

| Datei | Rolle | Ändern? |
|---|---|---|
| `frontend/weather-effects.js` | **Living-Kern** (`WeatherGlass`), gemeinsame Physik, Himmel, Wischen, Vorschau (`PREVIEW_PRESETS`, `previewMarkup`, `mountPreview`), Hilfsfunktionen `weatherMode`, `atmosphereMode`, `dewPointFrom`, `humidityFrom`, `moonPhaseNow` | ja (Hash in `tests/test-preserved-assets.py` nachziehen) |
| `frontend/weather-effects-plus.js` | **Living+** (`WeatherGlassPlus extends WeatherGlass`, `get plusQuality(){return true}`) | ja |
| `frontend/weather-effects-extras.js` | **V3.5.0-Erweiterungen** (`WeatherExtras`, `seasonOf`, `adventStart`, Anker-Selektoren), vom Kern instanziiert | ja |
| `frontend/weather-effects-classic.js` | Classic-Renderer (`LegacyWeatherGlass`), statisch | **nein**, normalisierter Hash ist gesperrt |
| `frontend/weather-station-premium.js` | Kartenintegration: `ClassicWeatherGlass`-Adapter, Stufenwahl, Auto-Tier, `_updateEffects`, `_effectEnv`, Vorschau-Anbindung | nur die Effekt-Teile |
| `frontend/station-controls.js` | `WeatherCoverage` (ovale SVG-Masken, räumliche Modi), Diagnose-Label des Renderers | Masken stammen von ChatGPT und bleiben unangetastet |
| `frontend/aie.js` | Menü „Wetterdarstellung“ (`ENGINE_TEXT`, `weatherEngineContent`), `aieEffect()` liefert den Modus | Menütexte ja, AIE-Logik nein |
| `frontend/build-demo.py` | Standalone-Demo: Module werden inline eingebettet (`mods[...]`), `import`-Zeilen entfernt | neue Module dort eintragen |
| `frontend/tests/test-v350-effects.py` | 85 Prüfungen der V3.5.0-Effekte (Chromium und WebKit) | erweitern |
| `tools/test-v350.py` | CI-Pipeline (HA-Kern, Browser, DRA, Demo, Preservation), baut `deliveries/V3.5.0` | pro Version kopieren |
| `custom_components/weather_station_premium/www/runtime/*` | installierte Kopie, muss byte-gleich zu `frontend/` sein | nach jeder Änderung synchronisieren und Manifest-Hashes neu setzen |

Alle Effekt-Imports haben einen Cache-Buster `?v=3.5.0` (bis V3.0.17 importierte Living+ den Kern versehentlich mit `?v=2.3.0`, die Karte mit `?v=2.4.0`; dadurch lief der Kern doppelt – in V3.5.0 vereinheitlicht). Bei einer neuen Version **überall** gemeinsam anheben (`VERSION` in `weather-station-premium.js`, alle `?v=`, `demo.html`, `beispiel.yaml`-Kopf, README). `test-v222-modules.py` prüft das.

---

## 2. Vertrag zwischen Karte und Engine

```js
const g = new Engine(canvas /* canvas.weather-glass */, {
  ...weather_effects_yaml, protect_readings:false, onPerf:p=>card._autoPerf(p)
});
g.setMode(mode);     // 'off'|'clear'|'rain'|'dew'|'fog'|'snow'|'frost' (GLASS_MODES)
g.update(env);       // Messwerte, nur für die Ausprägung
g.tick();            // ca. 1 Hz von der Karte; die Engine hat eine eigene rAF-Schleife
g.setWipe(bool); g.clearAll(true); g.pause(bool); g.lightning(); g.destroy();
g.warm(seconds);     // Simulation ohne Rendern vorspulen (Tests, Standbild)
```

- **Modus:** In `_updateEffects()` gilt `aieEffect(this) ?? weatherMode({...})`. Bei ausgeschalteten Effekten ist der Modus `'off'`, bei offline gemeldeter WS90 `'clear'`. Die Engine **interpretiert nie selbst Wetter**. Sie leitet nur Physik aus Modus und Messwerten ab.
- **env** (`_effectEnv()`): `temperature`, `dewPoint` (°C), `humidity` (%), `rainRate` (mm/h, aus in/h umgerechnet), `rainFloor` (Mindestintensität je AIE-Zustand: heavy_rain 12, moderate_rain 4, light_rain 1, drizzle_possible .4, precip_recent .8, freezing_rain/sleet 1–1.5, snow_possible 1.5), `windSpeed` (km/h), `windDirection` (°, Herkunft), `sunAltitude` (°), `atmosphere` (aus `atmosphereMode`), `moonPhase` (0–1), `cloud` (0–1 oder null), `storm`, `localLight`.
- **Canvases** liegen in `.shell`: `canvas.weather-glass` mit z-index 5 (die Scheibe, empfängt Pointer-Events beim Wischen) und `canvas.weather-sky` mit z-index -1 (der Himmel hinter den Kacheln, bei Classic `hidden`). Die Engine findet den Himmel über `canvas.parentElement.querySelector(':scope>canvas.weather-sky')`.
- **Masken** (Überdeckung, räumlicher Modus) legt `WeatherCoverage` als CSS-`mask-image` (SVG-Data-URL) auf den Canvas. Deshalb übergibt die Karte `protect_readings:false`, und die alte zellbasierte Schutzlogik (`prot`, `inZone`) ist live leer. Die Engine weiß nichts von den Masken. **`getImageData` sieht keine Masken**, Screenshots schon.
- **Speicher** liegt in localStorage: `wsp.weather.engine:<json-key>` (Wahl classic/living/livingplus/auto), `wsp.weather.coverage:…`, `wsp.effects:…` (an/aus).

---

## 3. Living-Kern (`WeatherGlass`) – Architektur

### 3.1 Zustände und Puffer
- `W,H` sind CSS-Pixel des Elternelements. `DPR = min(devicePixelRatio, 2, sqrt(2.2e6/(W*H)))`, damit es höchstens etwa 2,2 MP pro Canvas werden. Alle Kontexte werden mit `setTransform(DPR…)` skaliert, gezeichnet wird in CSS-Pixeln.
- Offscreen-Canvases:
  - `stat`: statische Mikrotropfen und Spuren, wird per `destination-out` „verdunstet“
  - `frost`: Eis, wird inkrementell gezeichnet und nie komplett neu aufgebaut
  - `fogc`: Beschlag in voller Auflösung
  - `fogLow`: Beschlag als Zellraster (GW×GH)
- **Zellraster** für Beschlag: `CELL` ist 6 px (8 px über 0,9 MP). Dazu gehören `fog[i]` (Dichte 0–1), `fogN[i]` (Rauschfaktor .7–1), `prot[i]` (Schutz, live 0). Beim Resize werden die Werte übertragen (nearest), `stat` und `frost` werden skaliert übernommen.
- Partikel:
  - `drops` mit `{x,y,r,vx,vy,mov,hold,acc,fr,grow,seed,dead}`, höchstens `MAXD=900`. Bei Überlauf werden kleine ruhende Tropfen in `stat` „eingebacken“.
  - `stuck`: angeklebte Schneeflocken
  - `tips`: Living-Eisspitzen
  - `streaks`: Regen im Himmel
  - `flakes`: Schnee im Himmel
  - `stars`, `clouds`, `milky` (vorgerenderte Milchstraße)

### 3.2 `derive()` – aus Modus und Messwerten wird Physik (`D`)
Mit `T = temperature ?? 6`. `Td = dewPoint ?? dewPointFrom(T,rh) ?? T-4`, höchstens `T`. `spread = T-Td`.
- `cond = clamp((3-spread)/3)` und `fogc = clamp((1.2-spread)/1.2)`
- `D.rain` ist bei rain `max(.4, rainRate, rainFloor)`, sonst 0. `D.snow` ist bei snow `max(1.2, rr, floor)`.
- `D.condens`: dew → `max(.65,cond)`, fog → `max(.45,cond*.8)`, rain → `cond*.8`
- `D.fogSky`: fog → `max(.6,fogc)`, dew → `fogc*.5`
- **`D.freezing`** gilt bei frost, bei snow mit T≤0 sowie **bei dew oder fog mit T≤0** (Frostdominanz, V2.3.0)
- **`D.iceHold`** ist `mode!=='off' && T<=0.5` (Eisgedächtnis, V2.3.0)
- `D.cold = clamp(-T/8, .2, 1)`
- `D.wx` ist die horizontale Windkomponente: Ausbreitungsrichtung = Herkunft + 180°, `sin(to)*clamp(ws/100,0,1.2)`
- `D.dark` folgt aus der Sonnenhöhe (`-sun/14`) oder aus der Atmosphäre
- `D.cloud`, `D.stars` (0 bei rain, snow oder fog), `D.sunny`, `D.storm`, `D.moon`

### 3.3 Sprites (einmal pro Dokument, `sprites()`)
- Alle sind prozedural, ohne Bilder. Deterministische PRNG (`prng(seed)`, Lehmer 16807) sorgt für eine stabile Optik.
- **DROP:** 96 px, Radius 34. Dazu gehören ein Schatten versetzt nach unten rechts, eine radiale Füllung (oben hell, Rand dunkel), die **Kaustik am unteren Rand** (ein Tropfen auf Glas bündelt Licht nach unten, das ist das wichtigste Realismusmerkmal), ein Randring, ein Glanzlicht oben links (Ellipse, rotiert) und ein kleiner zweiter Glanzpunkt.
- **ICE:** wie DROP, matter und heller, mit sechs feinen inneren Linien und Körnung.
- **FLAKES** (6 Stück): 5–10 überlagerte radiale Blobs, unten leicht schattiert und mit Glitzerpixeln. **BOKEH** ist ein weicher Blob für Flocken nahe der Kamera.
- **STUCK** (4 Stück): flach gedrückte Blobs mit durchscheinendem Rand und Glanz.
- **CLOUDS** (3 Stück): je 26 radiale Blobs auf einem Bogen, in heller und dunkler Variante.

### 3.4 Scheibe – `stepGlass(dt)`
1. **Regen-Einschläge:** Die Rate ist `min(240, area*(4+rain*7)*(1+wind/60))*I` pro Sekunde mit `area=W*H/1e5`. Der Radius ist `.6 + rand^2.2*(2.6+min(rain,30)*.16)`. Ab rain>6 kommt zusätzlich ein Spritzer aus drei Mikrotropfen dazu.
2. **Kondensations-Tropfen:** wenn `condens>.55` und nicht gefroren. Sie entstehen nur auf Zellen mit `fog>.55` und mit `grow` (Wachstum px/s).
3. Für jeden Tropfen:
   - **Gefrieren** mit Wahrscheinlichkeit `dt*.35*cold`. Dabei setzen 8 % einen Eisstern an (`seedStar`).
   - **Auftauen** nur ohne `freezing` **und** ohne `iceHold`.
   - **Trocknen:** wenn kein Regen fällt und `condens<.3`, mit `r -= dt*(.05+T*.012)*(1.3-rh/100)`.
   - **Losreißen:** Der kritische Radius ist `critR = 6.2*(1-wind/260)`. Ein Tropfen startet mit Wahrscheinlichkeit `dt*(1+(r-rc)*3)`.
   - **Laufen:** Die Zielgeschwindigkeit ist `18+(r-0.7rc)*62` px/s, mit zufälligen Haltepunkten (`hold`), bei Wind schräg und mit leichtem Sinus-Schlängeln. Ein laufender Tropfen löscht `stat` und `fog` entlang der Bahn (das ergibt die Laufspur). Alle `1.3r+rand(2.5r)` px **verliert er einen Resttropfen** (Volumen bleibt erhalten, kubische Wurzel). Er nimmt andere Tropfen auf (`absorb`, volumenerhaltend) und stoppt, wenn `r<0.72rc`.
4. **Verdunstung** von `stat` alle 0,5 s, per `destination-out` mit Alpha .05 (trocken) oder .012 (Regen), doppelt so schnell über 20 °C.
5. Danach folgen `stepFog`, `stepFrost` und `stepStuck`.

### 3.5 Beschlag – `stepFog` (15 Hz)
- Die Zieldichte pro Zelle ist `base*fogN*(1-.25*min(1,wind/40))` mit `base = max(condens*.95, freezing?.32*cold:0)*I`.
- Wachstum verläuft **wie Keimbildung**: Leere Zellen wachsen nur langsam (`.08`), Nachbarn mit Beschlag beschleunigen das Wachstum (`+1.6*Nachbarmittel`). So breitet sich Beschlag von Bereichen aus und füllt Wischspuren vom Rand her. Die Wachstumsgeschwindigkeit skaliert mit `90/regrow_seconds`. Ist `regrow=0` und wurde gewischt, wächst nichts nach.
- **Compositing:** Das Zellraster wird als ImageData nach `fogLow` geschrieben. `fogc` wird mit einem **Mikrotropfen-Muster** gefüllt (180-px-Kachel, 1500 Kreise, größere mit dunkler Unterkante). Dann folgt `destination-in` mit dem hochskalierten, geglätteten `fogLow`, sodass das Muster nur dort erscheint, wo Beschlag ist. Zum Schluss legt `destination-over` den weichen Schleier mit Alpha .42 darunter. Die Farbe ist bläulich-weiß, bei Frost kühler.

### 3.6 Eis (Living) – `stepFrost`
- **Ohne `freezing`:** Bei `iceHold` bleibt das Eis vollständig stehen, es werden nur die Spitzen gestoppt. Sonst taut es: `destination-out` mit steigendem Alpha. Nach 6 s ist alles gelöscht.
- **Mit `freezing`:** Randspitzen (`seedEdge`) entstehen an einer zufälligen Kante und zeigen nach innen (±0,7 rad). Ihre Lebensdauer ist 40–140 px·(0,6+0,6·cold). Sie wachsen mit `48*cold*hum*I` px/s und zittern dabei ±0,06 rad. Alle 5–12 px **verzweigen sie** (je Seite mit 70 % Wahrscheinlichkeit, Winkel 0,85–1,2 rad, Lebensdauer ×0,25–0,5, bis Tiefe 3). Die Linien werden mit abnehmender Breite und abnehmendem Alpha gezeichnet. Das Budget ist `frostLen < W*H/13*cold*I`.

### 3.7 Schnee auf der Scheibe – `stepStuck`
- Himmelsflocken mittlerer Tiefe (`z` zwischen .55 und .85) kleben mit Wahrscheinlichkeit `dt*.12` an.
- Über +0,5 °C schrumpfen sie und werden zu einem Tropfen. Ohne Tauwetter verschwinden sie nach 240 s.
- **Schneerand** (`ledge`) entsteht bei snow und T≤0,5. Seine Zielhöhe ist `min(22, snow*4)*I` px. Gezeichnet wird er als Sinus-Wellenkante mit Verlauf.

### 3.8 Himmel – `stepSky` und `renderSky`
- **Sterne:** `min(700, W*H/1300)` Stück. Die Helligkeitsverteilung folgt `rand^3`. Die Farben sind 15 % warm, 20 % bläulich, der Rest weiß. Sie funkeln über das Produkt zweier Sinus mit verschiedenen Frequenzen. Helle Sterne (r>1,4, Alpha>.5) bekommen ein Strahlenkreuz.
- **Milchstraße:** erscheint bei `stars>.6` und `cloud<.35`. Sie ist ein vorgerendertes, um −0,55 rad gedrehtes Band aus Nebelblobs, 2400 Punkten und Staubellipsen.
- **Sternschnuppe:** bei `stars>.45` alle 8–25 s, Dauer 0,9 s, als Linie mit Verlauf.
- **Wolken:** 9 Sprites ziehen mit dem Wind. Ihre Sichtbarkeit ist gestaffelt über `cloud*1.25-o*.9`. Sie sind nachts dunkel und tagsüber hell, ein Blitz hellt sie auf.
- **Regenstriche:** Ihre Anzahl ist `min(420, (rain*20+30)*I*W/500*min(2,H/650))`. Die Tiefe `z` steuert Tempo (650–1300 px/s), Länge, Breite und Alpha, der Wind neigt sie. **V2.3.0:** Ein Überschuss wird beim Verlassen unten als `dead` markiert statt abgeschnitten, so laufen die Striche weich aus. Für Flocken gilt dasselbe.
- **Flocken:** höchstens 520. Ihre Fallgeschwindigkeit ist 20–80 px/s, sie atmen per Sinus, drehen sich, treiben im Wind und schaukeln. Bei `z>.85` werden sie als Bokeh gezeichnet, sehr kleine als Punkt, sonst als Sprite mit perspektivischer Stauchung.
- **Nebel:** 4 große radiale Schwaden, die langsam gegenläufig ziehen.
- **Blitz:** `makeBolt` erzeugt rekursiv verästelte Segmente von 14 px mit ±9 px Versatz und 9 % Astwahrscheinlichkeit bis Tiefe 2. Die Helligkeitshüllkurve ist `[[0,0],[.05,1],[.12,.15],[.2,.85],[.32,.1],[.42,.45],[.75,0]]` (Mehrfachentladung). Gezeichnet wird ein breiter Glow plus ein Kern, dazu leuchtet die Fläche auf. Ausgelöst wird er nur bei `storm` (alle 3–11 s) oder über `lightning()`.
- **Mond und Sonne** (nur bei `paint_sky`, also in der Vorschau): Der Mond hat Phasenschatten aus Bogen und Ellipse, Krater und einen Hof bei hoher Luftfeuchte. Die Sonne erscheint als radialer Schein.
- **Linsenreflexe** auf der Scheibe: bei sonnig, Sonnenhöhe >8° und ohne Regen. Vier farbige Kreise liegen auf der Linie Sonne → Bildmitte.

### 3.9 Schleife, Leistung und Standbild
- `requestAnimationFrame` läuft nur, wenn `busy()` gilt, die Karte sichtbar ist (IntersectionObserver), der Tab nicht verborgen ist und weder pausiert noch reduziert wird. Es wird mit fester Schrittweite `1/fps` gerechnet, `dt` ist auf ≤0,05 s begrenzt. Ruhige Sternennächte laufen mit 15 fps.
- **Reduzierte Bewegung** (`prefers-reduced-motion` oder `reduced_motion:true`): `still()` spult einmal 12 s vor (`warm`) und rendert ein Standbild. Bei Updates wird höchstens alle 2 s neu gerendert. Das ist der Desktop-Befund („kein Effekt“ bei Dunst).

### 3.10 Wischen – `erase(a,b)`
- Die Strecke wird in Schritten von 6 px abgetastet. An jedem Punkt laufen `clearFog`, `clearStatic` und das Löschen von Tropfen und Flocken im Pinselradius. Gelöschte Tropfen hinterlassen manchmal einen Mikrotropfen am unteren Rand.
- Eis wird per `destination-out` mit Alpha .88 entfernt, es bleibt also ein Hauch. Bei Frost kommen 4 feine Kratzlinien parallel zum Strich dazu und neue Eisspitzen vom Rand der Spur.
- `wiped=true` und `lastWipe` werden gesetzt.
- Pointer-Events kommen nur im Wischmodus an (`setWipe`, CSS-Klasse `wiping`). Es gibt Pointer-Capture.

---

## 4. Living+ (`WeatherGlassPlus`) – Erweiterungen

**Wichtig:** Der Basis-Konstruktor ruft `resize()` und `still()` auf, bevor die Felder der Unterklasse existieren. Deshalb gibt es `ensurePlus()` (lazy Init von fronds, flowers, icePts, clock, `_dryHold=45` und perf) am Anfang jeder überschriebenen Methode, und `allocPlus()` wird aus `resize()` heraus aufgerufen. `busy()` nutzt Optional Chaining.

### 4.1 Zusätzliche Zellfelder (`allocPlus`)
- `rime[i]`: Reifdichte 0–1
- `dry[i]`: Zeitpunkt (`clock`), bis zu dem die Zelle nicht nachwachsen darf. Damit bleiben Laufspuren, Höfe und Wischspuren erhalten.
- `edge[i] = min(px, W-px, py*1.25, (H-py)*.72)`: Abstand zum Rahmen, gewichtet. Unten ist das Reifband am breitesten, oben am schmalsten.
- `patch[i]`: großflächiges Value-Noise für Reifausläufer
- `fogN` wird ersetzt durch `clamp((.6+.42*v)*(.8+.32*ny)+jitter, .42, 1.15)`, mit `v` als zweioktavigem Value-Noise (Frequenzen 3,1 und 8,3). Damit ist der Beschlag **unten dichter und wolkig** statt gleichmäßig.
- `vnoise` ist ein eigenes Hash-Value-Noise mit Smoothstep-Interpolation, ohne Texturen.
- Reif-Muster (`buildRimePattern`): eine Kachel von 150 px mit 1300 Eisnadeln (Länge .6–4 px, teils mit Seitenast) und 500 Glitzerpunkten. Es ist matt und nadelig, im Gegensatz zum runden Tropfenmuster des Beschlags.

### 4.2 Beschlag+
- `clearFog` markiert zusätzlich `dry` für `_dryHold*rand(.75,1.3)` s (Standard 45 s). **Laufspuren wachsen deshalb nicht sofort zu.**
- `absorb`: Ein ruhender Tropfen, der Nachbarn geschluckt hat, räumt bei `condens>.3` einen **Hof** mit Radius `1.9r+2` frei (dry 30 s).
- `stepGlass`: Bei `condens>.78` (starker Beschlag) entstehen zusätzlich größere Perlen mit r 1,2–2,1 und Wachstum. Das ergibt eine **bimodale** Größenverteilung. Die Kette aus Laufen, Resttropfen und dry-Spur erzeugt die Perlenketten.
- `stepFog` ist vollständig überschrieben. Der Beschlag wächst nur in Zellen mit `dry<=clock` (sonst wie im Kern). Bei Frost ist der Grundschleier geringer (`.18*cold`), weil der Reif ihn trägt.

### 4.3 Reifband
- Ziel pro Zelle: `tr = rimeStr * smoothstep(band*(1.05+(patch-.5)*.9), 0, edge)`. Bei `cold>.4` und `patch>.64` kommt `(patch-.64)*2.4*rimeStr*.75` dazu (das ergibt Inseln und Ausläufer im Inneren).
- `rimeStr = clamp(.3+.7cold)*hum*I` mit `hum = clamp(1-spread/5, .3, 1)`. `band = (14+105cold)*clamp(1-spread/6,.35,1)*(.6+.4I)` px.
- Wachstum: `r += t*.22*(.15+2.2*Nachbarmittel+(edge<8?1:0))*(tr-r)`. Es setzt also am Rahmen an und kriecht nach innen. Wo `dry` gesetzt ist, wächst nichts.
- **Tauen:** Bei `!freezing && !iceHold` wird Reif zu Beschlag (`fog = max(fog, rime*.85)`) und baut sich ab.
- Compositing wie beim Beschlag, mit `rimePattern` auf `rimeC`, `destination-in` mit `rimeLow` und einem Schleier mit Alpha .62. Danach wird `rimeC` auf `fogc` gezeichnet. `fogAny` deckt Beschlag **oder** Reif ab.

### 4.4 Farnwedel (`seedEdgeFrond`)
- Die Seite wird gewichtet gewählt: 45 % unten, 20 % rechts, 20 % links, 15 % oben. Der Wedel zeigt nach innen, ±0,75 rad.
- Ein Frond-Objekt hat `{x,y,a,curv,len,max,w,depth,sp,bl,side,acc,cacc,k,light,jit}`:
  - `curv = ±(.004–.02)` rad/px: gleichmäßige Krümmung, das macht den Farn-Schwung aus
  - `max = (35–170)*(.6+.8cold)`
  - `sp = 1.4–2.2` px: Abstand der Fiedern
  - `bl = (7–15)*(.8+.4cold)`: Länge der Fiedern
  - `side`: bei 40 % einseitig gefiedert
  - `jit = .03`

### 4.5 Eisblumen (`seedFlower`)
- **Größenverteilung (bewusst):** 55 % Keim mit `maxR` 4–14, 30 % junger Busch mit 18–46, 15 % reife Rosette mit `55–110*(.75+.45cold)`. Es gibt keinen Abstandskonflikt (`dist < (R1+R2)*.8`) und bis zu 12 Versuche.
- **Asymmetrie:** Pro Blume gibt es eine Vorzugsrichtung `bias`. Die Arme liegen bei `bias+g` mit `g = (rand+rand+rand-1.5)*2.1`, also gebündelt. Bei kleinen Blumen sind es 4–7 Arme, sonst 7–13. Arme in Vorzugsrichtung (`|g|<1.1`) werden länger (`×1.15`, depth 1), die übrigen kürzer (`×.7`, depth 2). Die Länge ist `maxR*rand(.3,1)`, die Krümmung ±(.006–.035) und damit stärker als bei Randwedeln, `jit=.09`, `maxDepth=3`.
- **Kern:** ein radialer Glanz (`drawCore`), der mit dem Wachstum zunimmt, bis `min(5, maxR*.16)`.
- **Wachstumsstufen:** Keim (kurze Arme, kleine Fiedern 2–4 px, Wachstumsfaktor ×.45) → junger Busch (`young`, Arme dicker und heller, mit Füllklecksen) → reife Rosette (dicht, doppelt gefiedert, mit Unterästen).
- **Anzahl:** `want = W*H/1e5*(1+7cold*hum)*I*(moistAtFreeze?1.5:.55)`. `moistAtFreeze` wird beim Übergang in den Frost einmal bestimmt (mehr als 25 Tropfen, mittlerer Beschlag über .12 oder spread<1,5). **Eine feuchte Scheibe ergibt viele Eisblumen.**

### 4.6 Wachstum (`growFrond`)
- Der Schritt ist `speed*dt*k*rand(.6,1.4)` mit `speed = (12+30cold)*hum*I`. Gezeichnet wird mit `line()`: zuerst ein **dunkler Schatten** um (+.7, +.9) versetzt mit Alpha·.32, dann die **helle Linie** (228,242,255). Das ergibt die gravierte, plastische Wirkung. Die Breite nimmt zum Ende hin ab.
- Fiedern alle `sp` px: Ihre Länge ist `bl*(1-prog)^.7`, der Winkel ±(0,9–1,15) rad. Ab 6 px Länge und nicht `young` gibt es eine **doppelte Fiederung**, also einen Unterast bei 55 % der Länge.
- Untergeordnete Wedel entstehen alle `gap` px (Blume 6–15, Rand 18–42), bis `maxDepth` (Rand 2, Blume 3). Die Länge ist `(max-len)*rand(.3,.65)`, die Krümmung variiert.
- `notePoint` merkt sich bis zu 2200 Punkte auf dem Eis für das Tauen.
- `frostLen += step*1.6`. Das Budget ist `W*H/10*cold*I*(.55+.45hum)`, höchstens 170 aktive Randwedel und 420 Wedel insgesamt.

### 4.7 Frostzyklus (`stepFrost`)
- **freezing:** Living-Spitzen sind aus (`tips.length=0`). Es werden Randwedel und Blumen nach Budget gesät, und alle Wedel wachsen.
- **iceHold** (nicht freezing, T≤0,5): Alles bleibt stehen.
- **Tauen:** Beim ersten Tauschritt läuft `thawBeads()`. Aus den gemerkten Eispunkten werden zu 70 % Mikroperlen in `stat` und zu 6 % echte Tropfen mit Wachstum. Diese verschmelzen und laufen ab (Kristalle → Perlen → Läufer). Danach blendet `super.stepFrost` (Kern) das Eis aus, und fronds und flowers werden geleert.

### 4.8 Wischen+
- Während des Basis-`erase` gilt `_dryHold = regrow===0 ? 1e9 : max(8, regrow*.5)`.
- Reif im Pinsel wird auf ×0,1 gesetzt (bei Frost) bzw. auf 0. Wedel im Pinsel stoppen.
- **Nasse Scheibe:**
  - **Schlieren:** parallele Linien im Abstand von 4–8 px über die Pinselbreite (Wahrscheinlichkeit 38 %), mit Restbeschlag `.32*condens*I`
  - **Tropfenrand:** auf beiden Seiten in 1,0R Abstand alle 5–9 px (45 %), davon 12 % echte Tropfen (r 2–3,2), sonst Mikroperlen
- **Frost:** Mit 35 % wächst ein neuer kleiner Wedel vom Spurrand herein.

### 4.9 Leistungsbericht
`frame()` misst die Rechenzeit pro Frame. Alle 5 s gibt es `onPerf({fps: steps/s, target: this.fps, cost: ms/Frame})`. Die Karte (`_autoPerf`) zählt im Auto-Modus schlechte Berichte (`fps<0.7*target || cost>12`). Ab 2 schlechten Berichten wird mit `_autoDowngraded=true` auf Living umgeschaltet, ohne automatisches Hochstufen. `_autoTier()` entscheidet so: reduzierte Bewegung, weniger als 4 Kerne oder weniger als 4 GB `deviceMemory` ergeben Living, sonst Living+.

---

## 5. Classic-Adapter (`ClassicWeatherGlass` in `weather-station-premium.js`)
- Er umhüllt `LegacyWeatherGlass` aus `weather-effects-classic.js`. Diese Datei wird nicht verändert.
- `setMode(m)` speichert die AIE-Anforderung als `requested` und wendet `physicalMode(m)` an: dew oder fog bei T≤0 werden zu `frost`. `update(env)` wertet das neu aus, sodass bei Temperaturwechseln automatisch zwischen Frost und Tau gewechselt wird.
- `crossfade()`: Bei einem Szenenwechsel (nicht bei off, nicht bei reduzierter Bewegung) wird eine Kopie des aktuellen Canvas als `.weather-glass-fade` direkt dahinter eingefügt. Sie übernimmt die Maskenstile und den z-index und blendet in 0,9 s aus. Nach 1,1 s wird sie entfernt.
- Die kontinuierliche Nebel- und Schneedrift ist im Classic-Modus deaktiviert, die Wischregeneration bleibt erhalten (`tick(true)`).

---

## 6. Vorschau (`mountPreview` in `weather-effects.js`)
- `previewMarkup(tiers, active)`: Bühne `.wgp-stage` mit Glas- und Himmelscanvas, Kacheln als Attrappe, Buttons für die Stufen (`data-wgp-tier`), Szenen-Buttons (`data-wgp-preset`) und Schieberegler (`SLIDERS`: rain, wind, dir, t, td, sun, cloud).
- `cfg.tiers = {classic, living, livingplus}`: Klassen werden injiziert, um zirkuläre Imports zu vermeiden. Ein Wechsel der Stufe zerstört die Vorschau-Engine und baut sie neu auf. Bei Classic wird der Himmel versteckt, und Zugriffe sind abgesichert (`glass.D||{}`, `glass.warm?.()`). Die Live-Wahl bleibt unberührt, die Live-Engine ist pausiert.
- Vorschau-Engines laufen mit `paint_sky:true`, malen also Himmelsverlauf, Sonne und Mond selbst.
- Szenen (`PREVIEW_PRESETS`) haben Werte `{rain,wind,dir,t,td,sun,cloud,storm}`. In V2.3.0 sind neu: Leichter Frost (−1,5/−2,6), Starker Frost (−10/−11,2, Nacht), Reifnacht (−3/−3,4), Dunst bei Frost (−2,4/−3, 70 % Wolken), Starker Beschlag (7/6,85, windstill). Der Modus wird über `previewMode()` aus den Werten abgeleitet.

---

## 6a. V3.5.0-Erweiterungen (`weather-effects-extras.js`)

**Einhängepunkte im Kern** (sonst unveränderte Physik): Der Konstruktor legt `this.extras=new WeatherExtras(this)` vor `derive()/resize()` an. Aufrufe: `derive()` → `extras.derive()`, `resize()` → `extras.resize()`, Ende `stepGlass` → `extras.stepGlass(dt)`, Ende `stepSky` → `extras.stepSky(dt)`. In `render()` gilt die Reihenfolge `renderBehind` (Welt hinter dem Glas, also **vor** Beschlag, damit der Beschlag sie überdeckt), danach Beschlag, Mikrotropfen und Eis, dann `renderFilm` (Glatteis unter den Tropfen), dann Tropfen und Flocken, dann `renderGlass` (Einschläge, Späne, Nachtglanz) und zuletzt die Linsenreflexe. `renderSky` → `extras.renderSky(c)` vor der Vorschau-Abdunklung, danach `extras.postSky(c)` (Hitzeflimmern). Außerdem `busy()` ∨ `extras.busy()`, `erase()` → `extras.erase(a,b,R)`, `clearAll()` → `extras.clear(force)`. Ruhige Szenen (`extras.calm()`) laufen mit 15 fps.

**Neue env-Schlüssel:** `aieStates` (kommagetrennt: AIE-Hauptzustand plus `nebenzustaende`, von `_effectEnv()` der Karte), `precipType` (nur Vorschau: `freezing|hail|graupel`), `scenario` (nur Vorschau, siehe `seed()`), `now` (ms; Tests und Vorschau, sonst `Date.now()`). Konfiguration: `extended_effects` (false schaltet alles aus), `seasonal` (Schneemann und Schlitten), `distant_lights`.

**Anker:** Es gibt keine Markup-Änderung an der Karte. Gelesen wird innerhalb von `canvas.parentElement` (live `.shell`, in der Vorschau die Bühne): Kacheln über `section.panel,.wgp-row`, Wettersymbole über `.aie-primary img,.aie-secondary img,.wsp-preview-icon`. Die Rechtecke werden in Canvas-Koordinaten umgerechnet und alle 1,5 s erneuert. Die Eiszapfen hängen an einem stabilen Schlüssel aus Typ und Index (`t3`, `i1`); ihre Plätze sind Bruchteile der Kantenbreite, sodass sie bei Größenänderungen erhalten bleiben.

**Zustände (0..1) und Raten (pro s, live):**
- `snow` wächst mit `.0035·min(3,D.snow)` bei T ≤ 1 (über 0 °C nur ×.55). Schmelze bei T > .5 mit `.0022·(T-.3)` (×1,6 bei Regen), bei Sonne unter 0 °C ganz leicht. Geschmolzener Schnee wird zu `wet` (×1,1). Regen über 0 °C erhöht `wet`, Trockenheit über 0 °C senkt es.
- **Eiszapfen** wachsen nur bei T ≤ .3 **und** (`wet` > .02 ∨ Sonnenschmelze von Schnee bei −6..0,5 °C ∨ gefrierender Regen). Das Wachstum ist `(.09 live | .55 Vorschau)·Quelle` px/s und wird zum Maximum hin langsamer. Das Maximum ist `(8+38·big^1.6)·(.55+.9·y/H)`, tiefere Kacheln bekommen also längere Zapfen. Bei Symbolen sind es 4–16 px und je 3 Stück, an Kacheln etwa 1 pro 30 px. Schmelze ab 1,5 °C mit `.12·(T-1.2)` px/s und Tropfen über `g.addDrop`. Gezeichnet werden sie als verjüngtes Polygon mit Ringwülsten, horizontalem Verlauf (Ränder deckend, Mitte klar), Glanzlinie und Spitzentropfen bei Nässe.
- **Hauben** haben eine Höhe von `(Symbol 5 | Kachel 9, Living+ 11)·min(1,1.25·snow)` mit gerundeten Enden. Bei Verwehung ist `drift=clamp(D.wx·2.2)·…` und das Höhenprofil `·(1+drift·(u-.5)·1.5)`, an der windabgewandten Kante entsteht eine Wechte. Nassschnee ist grauer und hat Tropfen an der Unterkante. Living+ hat zusätzlich abrutschende Klumpen (`slideChunk`).
- **Glatteis** wächst mit `.012·(max(.3,rain)+.5)` bei gefrierendem Regen, durch Wiedergefrieren nur bis .6. Ab T > 1 taut es mit `.006·(T-.5)` zu Tropfen. Die Darstellung ist eine Textur (256 px: Läufe, Perlen, Bläschen) in `glazeC` mit halber Auflösung, `destination-in` mit `glazeMask` und neu aufgebaut höchstens mit 4 Hz, dazu ein diagonaler Glanz `source-atop`. Beim Kratzen wird in der Maske `destination-out` mit Alpha .72 und Breite R gezeichnet, dazu kommen Eisspan-Partikel. Bei weiterem Wachstum füllt sich die Maske langsam wieder.
- **Bodenfrost** `frostG` bei AIE `hoarfrost_possible`/`sunrise_ice_possible` oder T −1,5..3, Taupunktabstand < 2,5, Wind < 8, dunkel oder tiefe Sonne, kein Regen und kein Schnee. Es ist ein Nadelsaum-Streifen an der Unterkante jeder Kachel, bei Blitzeis zusätzlich ein Glanzstreifen.
- **Hagel/Graupel** nur bei `hail_possible`/`graupel_possible` (oder `precipType` in der Vorschau). Im Himmel fallen Partikel (Hagel 700–1200 px/s, schräg; Graupel 220–460, taumelnd). Auf dem Glas gibt es Einschläge (Hagel mit Rückprall und Spritzern über 0 °C, Graupel weich). Die Bedeckung wächst mit `.02|.012` und schmilzt ab 1,5 °C mit `.0012·min(12,T-1)`. Sie erscheint als Körner auf den Kachel-Oberkanten und am unteren Rand.
- **Nachtglanz** bei `D.dark > .45`: die größten Tropfen (r > 1,2, bis 20 bzw. Living+ 42) bekommen ein Kreuzglitzern am Glanzpunkt. Die Stärke ist `D.dark·(stars·.7 + Mondbeleuchtung·.45·(1-.7·cloud) + Lichter .35) + flash·1.2`. Lichtquellen sind nur Sterne, Mond, Blitz und ferne Lichter (Palette warm, kühl, farbig). Es wird nie Karteninhalt gespiegelt.
- **Korona** bei Nebel, Tau oder feuchter, dünn bewölkter Nacht: radialer Ringverlauf (bläulich, gelb, rotbraun, violett, blau, rot) bis 7,5·R um die virtuelle Mondposition `(0.8W, min(.13H,90))`. Live wird eine weiche Mondscheibe mitgezeichnet.
- **Halo** bei Sonne 3–35°, Bewölkung .12–.65, T < 8 und Modus klar, Frost oder Tau. Live erscheint er nur an „seltenen Tagen“ (Tageshash < .35). Er ist ein Ring mit Radius .33·min(W,hh) um die virtuelle Sonne `(0.22W, hh·.82−sun/60·hh·.72)`, also dieselbe wie bei den Linsenreflexen. Nebensonnen gibt es bei Sonne < 30°.
- **Nur Living+:** Diamantstaub (T ≤ −8, ruhig, klar, ~70 Funkelpartikel), Sonnenstrahlen (Sonne −3..25°, Bewölkung .25–.85; 11 Keile mit `lighter`, langsam pulsierend) und Hitzeflimmern (T ≥ 27, Sonne > 20, Bewölkung < .5, Wind < 30, Modus klar). Beim Flimmern wird das untere Viertel **des Himmels-Canvas** in Streifen sinusförmig versetzt, dazu kommt ein gespiegelter Luftspiegelungsstreifen. Der Glas-Canvas und die Karte werden nie verzerrt.
- **Schneemann:** Er entsteht, wenn `snow` .55 von unten überschreitet (60 %, nur bei `seasonal`). Der Platz (`manSpot`) ist auf der Oberkante der obersten linken Kachel, wenn darüber genug frei ist (keine Anker; R ≤ frei/4,7, mindestens 14 px), sonst unten links. Schmelze bei T > 1 mit `.0004·(T-.5)` (Vorschau ×40). Ab .55 kippt er in 1,1 s mit `ease t²`; Drehpunkt ist die Unterkante der unteren Kugel auf der Fallseite. Danach löst sich der Kopf und rollt gebremst weiter. Bei 1 blendet er aus, und es bleiben Tropfen. Im Advent (`adventStart`: 4. Sonntag vor dem 25.12. minus 21 Tage, bis 26.12.) trägt er eine rote Mütze mit Bommel und einen Schal, sonst einen schwarzen Hut.
- **Schlitten:** Zeitraum 1.12.–6.1., `D.dark > .75`, `D.stars > .25`, keine reduzierte Bewegung. Er kommt nach dem Laden nach 2–10 min, danach alle 20–40 min, an Heiligabend alle 5–10 min. Der Flug dauert 5,5–7 s im Bogen durch das obere Himmelsdrittel, mit 5 Rentieren hintereinander (Galopp-Beine, Geweih), generischem Schlitten mit Kufe, Sack und Fahrer, dunkle Silhouette mit Mond-Randlicht und Glitzerspur. Keine Figurennamen, keine rote Nase.

**Vorschau-Szenen** (`PREVIEW_PRESETS` mit `kind`, `states`, `scenario`, `moon`): Beim Klick laufen `extras.reset()` und `env.scenario=''`, dann `seed(scenario)`, das den Endzustand vorbelegt (Schnee, Schmelzwasser, Zapfen, Schneemann, Glatteis, Bodenfrost, Lichter, Schlitten). Wichtig: `setMode()` ruft `derive()` **vor** `update()` auf. Ohne das Zurücksetzen von `env.scenario` würde deshalb die alte Szene erneut vorbelegt.

**Leistung (Software-Rendering in CI, also langsamer als echte Geräte):** Regen ~8 ms pro Bild, Living+ Winterwelt ~14 ms, Living+ Hitzeflimmern ~22 ms bei 15 fps (Selbstkopie des Himmels-Canvas). Auf schwacher Hardware stuft „Automatisch“ auf Living herab.

**Empfehlung an die AIE (Zuständigkeit ChatGPT), noch nicht umgesetzt:** `graupel_possible` bei Schauerlage, T 0..4 °C, kurzen Regenratenspitzen und Böen. `hail_possible` im Sommerhalbjahr bei Gewitter in der Nähe mit plötzlicher Regenrate > 30–50 mm/h über wenige Minuten, Temperatursturz und Böen. Bestätigt nur über eine externe Quelle (HA-Wetter-Entität `hail` oder eine Unwetterwarnung). Die WS90 kann Hagel nicht direkt erkennen; der Piezo-Sensor zählt Hagel als Regen.

---

## 6b. Mond im Himmel, Glas-Korona und Glasfenster (V3.5.0, Schritte 1–2)

- **Glasfenster** `frontend/glass-window.js` → `glassWindowCSS`. Es wird von der Karte nach allen anderen Stilen eingefügt. Selektor `:is(.overview[data-preset] .sky-panel .lunar-dock>.moon-cycle.moon-cycle,.wsp-glass.wsp-glass)`; die doppelte Klasse sticht `lunar-refinement.js`/`views.js`, wiederverwendbar als `.wsp-glass`.
  - **Rand** als `::before` mit `padding:2px` und Maske `content-box` exclude. Nicht als `border-box`-Hintergrund, sonst schimmert der Verlauf durch die halbtransparente Scheibe und die Mitte wird milchig. Konischer Silberverlauf mit vier Lichtpunkten.
  - **Scheibe:** Reflexbänder und Glanz als `padding-box`-Ebenen über dunklem Grundton (Alpha .86–.9), `backdrop-filter: blur(16px) saturate(1.35)`, Außenleuchten und Innenkanten per `box-shadow`, Innenlinie per `outline-offset:-7px`.
  - **`::after`:** Sterneglanz und Kantenstreifen, ruhiges Pulsieren über 7 s.
  - **Kopfzeile:** Lichtlinie, einmaliger Glanzlauf (`wspSheen` 1,7 s).
  - **Aktuelle Phase:** eigene Glaskachel mit maskiertem Rand und Lichtlinie am Boden.
  - Reduzierte Bewegung schaltet die Animationen aus; ein Fallback ohne `backdrop-filter` ist eingebaut.
- **Mond:** Die Karte liefert `moonImage` (Bild der `.moon-cycle-item.is-current`), `moonAltitude`, `moonAzimuth` und `moonFraction` aus `celestial()`. `WeatherExtras.moonPos()` gibt x = W·clamp((Az−90)/180, .07, .93) zurück. y wird linear zwischen 1,5·R unter der Oberkante und 1,3·R über der obersten Kachel abgebildet, Höhe 0..60°. `E.moonVis` ergibt sich aus Höhe (ab −1°), Dunkelheit und Bildladezustand; bei Regen oder Schnee .3. Gezeichnet wird er in `renderSkyBack()` vor Wolken und Nebel. In der Vorschau bleibt der gemalte Mond.
- **Glas-Korona** `renderCorona()` in `renderFilm`: Ringe (Radius 10·R, Spektralfolge) und Stern-Koronen (14 bzw. Living+ 26 hellste Sterne, Radius 6–18 px) werden auf einen Canvas mit halber Auflösung gezeichnet. Dieser wird mit `destination-in` durch `fogLow` (Beschlagsdichte) maskiert und dann `lighter` aufs Glas gelegt. Damit gibt es Korona nur auf Beschlag, und Wischen entfernt sie automatisch. Die Himmels-Korona im Luftnebel nutzt nur noch `fogSky`.

## 6c. Astronomy Effect Engine und Fun-Gimmicks (V3.5.0)

Grundlage ist ChatGPTs Spezifikation `docs/DUE-DATES-FOR-ASTRONOMY-EFFECT.md` (Branch `docs/astronomy-effects-2027-2036`, übernommen nach develop/v3.5). **LIVE und VORSCHAU sind strikt getrennt.**

- **`frontend/astro-catalog.js`** enthält nur Daten. Exporte:
  - `METEOR_SHOWERS` (31). Kompakte Zeilen `[IAU, Name, Fensterstart MM-DD, Fensterende, Maximum, Geschwindigkeit km/s, ZHR, RA°, Dec°, Stil]`, daraus `{id:'meteor.XXX', schedule:{calendarWindow,peak}, radiant:{ra,dec,approx:true}, certainty:'annual_approximate'}`. RA/Dec sind von Claude gerundete Näherungen, als solche markiert.
  - `METEOR_STYLES` mit Farbe, Länge, Breite und Anteilen für warm, grün, blau, Feuerkugel und Nachleuchten.
  - `LUNAR_ECLIPSES` und `SOLAR_ECLIPSES` (je 23, Maxima in TT). `contacts:null` heißt: live gesperrt.
  - `SEASONS`, `RARE_EVENTS` (Apophis 2029, Merkurtransit 2032), `COMETS` (Kandidaten mit Fenster und Preset).
  - `SKY_PREVIEW_GROUPS` als `[[Gruppe, [[id, Label], …]], …]` mit 36 IDs, außerdem `MOON_DEFINITIONS`.
- **`frontend/weather-astro.js`**:
  - Rechenfunktionen: `altAz(ra,dec,lat,lon,ms)` (GMST, Stundenwinkel), `moonDistanceKm(ms)` (Meeus, Hauptterme), `inWindowMD` (mit Jahreswechsel) und `showerProfile(s,ms)`, eine Gaußkurve um das Maximum mit Boden .1 im Fenster und 0 außerhalb.
  - `skyStatus(ms,lat,lon)` liefert die Ströme mit Zustand `active_possible`, `below_horizon` oder `data_missing`, dazu die nächsten Finsternisse, die nächste Jahreszeit, seltene Ereignisse und Kometen.
  - Prefs: `readSkyPrefs`/`writeSkyPrefs` auf `localStorage['wsp.sky.prefs']` = `{astro:true, fun:false}`.
  - `class SkyShow` wird in `WeatherExtras` als `this.astro` angelegt. Hooks: `derive` (Vorschau-ID aus `env.skyPreview`), `step` (Prefs alle 5 s neu lesen, Live alle 30 s), `renderBack` (in `renderSkyBack` vor Mond und Wolken: Finsternisse, Komet, Polarlicht, NLC, Zodiakallicht, Planeten), `renderFront` (Ende von `renderSky`: Meteore, Satelliten, UFOs), `busy`/`calm` und `moonScale()` (Faktor über `moonDistanceKm`, wirkt in `moonPos`).
- **Live-Gate** `updateLive()`. Die Gründe stehen in `live.reason`:
  - `aus`, wenn der Pref aus ist
  - `Wetter`, wenn die Erweiterungen aus sind oder Regen, Schnee oder Nebel herrscht
  - `Standort fehlt`, wenn `env.latitude`/`longitude` fehlt (die Karte liefert `hass.config`)
  - `nicht dunkel`, wenn die Sonne über −6° steht
  - `Himmel nicht klar`, wenn `D.stars ≤ .25`

  Sind alle Bedingungen erfüllt, gilt: Rate pro Minute = Σ clamp(ZHR/14, .15, 9) · Profil · sin(Radiantenhöhe) · Dunkelheit · (1 − .55 · Mond oben · Beleuchtung) · Sterne. Meteore starten radial vom Radianten. Die Bildschirmabbildung ist x = W·(.5 + ΔAz/360·1,4) und y = hh·.85 − Höhe/90·hh·1,1.
- **Vorschau:** Szene `SKY_SCENE(id)` (Nacht klar bzw. Tag für Sonnenereignisse), `env.skyPreview=id`. Meteorrate 26/min, Feuerkugel 5/min. Die Live-Karte behält `skyPreview=''`.
- **Zeichnungen:**
  - Mondfinsternis: Erdschatten-Scheibe mit Kernschatten 2,7·R und Halbschatten 4,6·R. Blutmond in #471B19/#A74C31/#D88B52 mit hellerem Rand, 28-s-Schleife.
  - Sonnenfinsternis: 30-s-Schleife. Bei total abdunkeln, Horizontglühen, Koronastrahlen, rosa Protuberanzen und Baily's Beads. Bei ringförmig ist der Mondradius .93·Sonne.
  - Merkurtransit: vergrößerte Sonne rechts oben mit Beschriftung.
  - Komet: `cometPose()` lässt ihn langsam driften (Sinus, etwa 0,02 rad/s). Der Schweifwinkel ist `atan2` vom Sonnenpunkt (W·.04, hh·1,25, also untergegangen im Westen) zum Kern, damit zeigen Ionen- und Staubschweif immer von der Sonne weg und der Gegenschweif zu ihr hin. `solar()` setzt `solarState.corona` nur in der Totalität.
  - Komet: gecachtes Sprite je Stil (Koma, Staub- und Ionenschweif, Gegenschweif, Ausbruch).
  - Polarlicht: Vorhänge aus vertikalen Strahlen mit Flackern. Alpha .15–.28 (vorher zu blass), Variante Mitteleuropa rot-violett.
  - NLC: gecachte Textur aus gewellten, an den Enden ausgeblendeten Fasern in Bündeln, vertikal maskiert, mit Dämmerungsband darunter.
  - Zodiakallicht: 28 gestapelte Radialglühen entlang einer schrägen Achse, weich ohne harte Kanten.
  - Grüner Blitz: Sonne links an einem Horizont auf hh·.5, sonst verdecken ihn die Kacheln.
  - ISS: heller Punkt mit Ein- und Ausblenden. Starlink: eine Kette.
- **Mondgrafik (Originalbilder, nie gemalt):** `ASTRO_ASSET(n)` ist `new URL('./assets/'+n, import.meta.url)`. `build-demo.py` ersetzt das für die Standalone-Demo durch eine Data-URL-Tabelle.
  - `img(n)` lädt einmal und löst bei `onload` `g.refresh()` aus. `phaseImg(p)` liefert `moon-{round(p·8)%8}.webp`. Die Scheibe füllt 80,3 % des Bildes (`PHASE_DISC`).
  - Der Kern ruft in `drawMoon()` (nur Vorschau / `paintSky`) zuerst `astro.ownsMoon()` auf (Finsternis, Super-/Mikromond, Begegnung: der Kern zeichnet nichts) und dann `astro.phaseMoon()`, das statt der gemalten Scheibe das Phasenbild zeichnet. Live zeichnet `renderSkyBack` weiter `env.moonImage` der Karte.
  - **Blutmond:** `BLOOD_MOON[0..7]` unter `assets/astronomy/blood-moon/`, normiert mit der Scheibe bei 92 % (`BLOOD_DISC`), 1024 px. `ECLIPSE_KEYS.total` hat 13 Schlüssel `[t, frame, light, red]` über eine 36-s-Schleife: full → 1 → 2 → 3 → 4 → 5 (tief, Mitte) → 4 → 6 → 7 → 8 → full. `partial` ist full → 1 → 2 (halten) → 1 → full. `penumbral` bleibt beim Vollmondbild mit rauchigem Halbschatten-Verlauf (`pen`, Bump-Funktion).
  - `eclipseState()` interpoliert mit `ease` und liefert `{a, b, t, light, red, pen}`. `previewMoon()` zeichnet daraus nacheinander: Zusatzsterne (`eclipseStars`, nur in der Totalität), Silberhalo · light, Kupferhalo · red, Frame a deckend, Frame b mit Alpha t, Halbschatten-Verlauf (geclippt), einen Randlicht-Ring bei red > .5 und beim Super- bzw. Mikromond den gestrichelten Vergleichsring samt Beschriftung.
  - `moonTint()` = `{l: light, r: red}`. Diesen Wert lesen `renderCorona` (Glas: Ringe · l plus roter Ring · r, weiterhin durch `fogLow` maskiert, Wischen löscht) und die Himmelskorona in `renderSky`. `moonPos()` skaliert in der Vorschau über `astro.previewScale()`.
- **UFOs** `spawnUfo(kind)`, `drawUfo`. Varianten silver (blauer Strahl), dark (blaue Balken, magenta Ring, gelber Kern), amber (orange Unterlichter) und duo (zwei blau leuchtende mit Flares) nach den Referenzbildern. Flugprofil 13 s: einfliegen, mit Lichtkegel schweben, dann wegzischen. Größe clamp(W/1000, .7, 1.3). Live nur mit `prefs.fun`, nachts alle 1200–2700 s, tags 2700–5400 s, nie bei reduzierter Bewegung.
- **Menü** `skyMarkup()` in `weather-effects.js`: Schalter `data-wgp-pref="astro|fun"`, Knöpfe `data-wgp-sky-id` (einer mit leerer ID = aus), Auswahl `data-wgp-meteor` und `data-wgp-sky-status`. Der Statuszustand `[data-wgp-v=state]` trägt bei `solar.*` den Sonnenfilter-Hinweis.
- **Demo:** `build-demo.py` bettet `astro-catalog.js` und `weather-astro.js` vor `weather-effects.js` ein.

## 7. Tests
- `frontend/tests/test-v350-effects.py --browser chromium|webkit --out DIR` (120 Prüfungen): Advent- und Schlittenkalender, Konfigurationsschalter, Classic ohne Erweiterungen, je Living und Living+: Anker aus der Karte, AIE-Zustände im env, Schneedecke wächst und schmilzt zu Wasser, keine Eiszapfen ohne Wasser, Eiszapfen aus wiedergefrierendem Wasser (tiefer = länger) und Schmelze, Glatteis nur bei gefrierendem Regen samt Kratzspänen, Bodenfrost, Hagel und Graupel nur mit AIE-Zustand, Korona, Nachtglanz, Stufengrenzen für Living+, Himmels-Canvas unter dem Glas, Platz und Sturz des Schneemanns, Schlitten nur im Advent, sichtbare Pixel per Screenshot, Rechenzeit pro Bild, alle 15 neuen Vorschau-Szenen, Schlitten- und Lichter-Schalter. Astronomie: Katalogzahlen (31/23/23), Stromprofil inklusive Jahreswechsel (QUA), skyStatus, Mondabstand, Live-Gate (dunkel und klar, Tag, Wetter, Pref aus, ohne Standort), UFO nur mit Fun-Pref, alle 36 Vorschau-IDs, Meteor-Auswahl (31), Sonnenfilter-Hinweis, Vorschau getrennt von Live, Pref-Schalter persistent, Blutmond-Bilder geladen (1024 px), Totalität mit Blutmond-Frames und roter Korona-Tönung, Start mit Phasenbild, Vorschauhimmel nutzt die Phasenbilder. Abnahme laut Spezifikation: Schaltjahr, Sommerzeit, Jahreswechsel, TT-Zeiten 2027–2036, Live aus bei Wolken, bei abgeschalteten Effekten und (UFO) bei reduzierter Bewegung, Sonnen-Korona nur in der Totalität, Komet driftet langsam mit sonnenabgewandtem Schweif. Kein Überlauf, keine JS-Fehler.
- Die Pipeline `tools/test-v350.py` prüft die Preservation byte-genau gegen `cf52186`: Die Karte darf sich nur um die Versionsmarker und die dokumentierten Effekt-Verdrahtungen ändern, Classic gar nicht.
- `frontend/tests/test-v230.py --browser chromium|webkit --out DIR` macht 30 Prüfungen: Menü mit 4 Optionen und Persistenz, Auto inklusive simulierter Abstufung (`_autoPerf` zweimal schlecht), Living+-Frostwachstum (frostLen, rime, flowers) und **sichtbare Pixel per Screenshot-Vergleich**, Eisgedächtnis (fog bei −2,4 °C und clear bei −1 °C halten ≥95 % des Eises), Tauen zu Perlen, Eisgedächtnis im Living-Kern, weiches Auslaufen des Regens, Classic-Physikregel und Überblendung, Vorschau-Stufen und Szenen, Wischen in Living+ (dry markiert), Animationsschleife, kein Überlauf bei 360–1440 px, keine JS-Fehler.
- **Falle:** Headless WebKit liefert beim `getImageData` des Wetterglases nur Nullen. Pixel deshalb immer per Screenshot prüfen (mit und ohne `visibility:hidden` am Canvas).
- **Falle:** Die Texte der Vorschau-Buttons sind per CSS in Großbuchstaben gesetzt, also mit `all_text_contents()` und Kleinschreibung vergleichen.
- **Falle:** Nach dem Schließen der Vorschau existiert eventuell noch ein zweiter `canvas.weather-glass` im DOM. Die Live-Geometrie deshalb über `demoCard._glass.canvas.getBoundingClientRect()` holen.
- Die Demo (`demo.html`) ist ein Modul-Script. Zugänglich sind nur die Globals `demoCard`, `demoHass`, `changeWeather(name)`, `changeCommunication`, `changeSolar` und `changeWind`.
- Die CI (`.github/workflows/wsp-dev-delivery.yml`) startet `tools/test-v230.py`. Diese Pipeline führt alle Testreihen in Chromium und WebKit aus, prüft, dass die Classic-Datei und die generische PKG byte-identisch zur Basis `c7b4272` sind, baut die Installations-ZIP und prüft alle Hashes. Die Artefakte der Actions sind aus der Claude-Sandbox **nicht** herunterladbar (blob.core.windows.net ist gesperrt). Deshalb das Paket lokal aus demselben Commit mit `tools/build-delivery.py` bauen.
- `tests/test-preserved-assets.py` enthält den normalisierten Hash von `weather-effects.js`. Nach jeder Änderung am Kern neu setzen. Der Classic-Hash ändert sich nie.

---

## 8. Nachbau-Rezept (falls alles verloren ist)
1. Zwei Canvases (Scheibe vorn, Himmel hinten), DPR begrenzen, Offscreen-Ebenen `stat`, `frost`, `fog` und dazu ein Zellraster für Beschlag.
2. Sprites prozedural: Tropfen mit **unterer Kaustik**, Glanzlicht oben links und dunklem Rand. Sonst wirkt ein Tropfen wie eine Blase.
3. Tropfenphysik: volumenerhaltendes Verschmelzen (Kubikwurzel), kritischer Radius, zögerndes Laufen mit Haltepunkten, Resttropfen-Spur, Spur löscht Beschlag.
4. Beschlag als Zellraster mit Nachbarwachstum (wie Keimbildung) und Mikrotropfen-Muster, das per `destination-in` maskiert wird.
5. Eis inkrementell auf einen eigenen Canvas zeichnen, nie neu rendern. Gekrümmte, gefiederte Wedel mit Schatten- und Lichtlinie. Eisblumen asymmetrisch, mit gebündelten Armen und schiefer Größenverteilung. Reif als Zellfeld mit Rahmenabstand und Nadelmuster.
6. Regeln: Die AIE entscheidet den Modus. `freezing` umfasst dew/fog bei T≤0. `iceHold` gilt bis +0,5 °C. Auftauen erst darüber, und dann zu Perlen.
7. Himmel: Sterne mit Zwei-Sinus-Funkeln, Milchstraßenband, Wolken-Sprites, Regenstriche und Flocken nach Tiefe `z`, Blitz mit Mehrfach-Hüllkurve.
8. Schleife: rAF mit fester Schrittweite, nur bei `busy`, Pausieren bei Unsichtbarkeit, Standbild bei reduzierter Bewegung.
9. Wischen über Pointer-Capture: Kreis-Löschen entlang der Strecke, `dry`-Sperre, in Living+ Schlieren und Tropfenrand.

---

## 9. Status der vereinbarten Designs
Alle Designs der Stufen 2 und 3 sind in V3.5.0 umgesetzt (Abschnitt 6a). Die ursprünglich geplanten Attribute `data-weather-anchor`/`data-weather-edge` wurden **nicht** eingeführt. Die Anker kommen stattdessen aus vorhandenen Selektoren, das Karten-Markup bleibt unverändert. Offen ist nur die AIE-Erkennung für Hagel und Graupel (ChatGPT).
- **Prozess:** Erst mit dem Betreiber besprechen, dann auf seine Freigabe warten, dann exklusiv umsetzen. Am Ende ZIP, Demo, Tests und Handoff liefern und aktiv zurückgeben.
