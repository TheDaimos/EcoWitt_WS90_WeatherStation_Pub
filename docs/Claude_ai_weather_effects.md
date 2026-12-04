# Claude_ai_weather_effects – Technische Referenz der Wettereffekte

**Zweck:** Diese Referenz ist für eine künftige Claude-Instanz ohne Erinnerung an die bisherigen Sitzungen gedacht. Mit ihr soll sich das Wetterglas verstehen, warten, reparieren oder von Grund auf nachbauen lassen. Sie hält fest, welche Entscheidungen getroffen wurden, warum, und mit welchen Konstanten. Die nutzerseitige Beschreibung steht in [WETTEREFFEKTE.md](WETTEREFFEKTE.md).

Stand: V2.3.0 DEV, Commit-Basis `be02584` (Runtime), Branch `feature/v1.3-premium-redesign`, Repo `TheDaimos/EcoWitt_WS90_WeatherStation_Pub`. Wenn der Code und diese Referenz voneinander abweichen, gilt der Code. Danach diese Datei aktualisieren.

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
| `frontend/weather-effects-plus.js` | **Living+** (`WeatherGlassPlus extends WeatherGlass`) | ja |
| `frontend/weather-effects-classic.js` | Classic-Renderer (`LegacyWeatherGlass`), statisch | **nein**, normalisierter Hash ist gesperrt |
| `frontend/weather-station-premium.js` | Kartenintegration: `ClassicWeatherGlass`-Adapter, Stufenwahl, Auto-Tier, `_updateEffects`, `_effectEnv`, Vorschau-Anbindung | nur die Effekt-Teile |
| `frontend/station-controls.js` | `WeatherCoverage` (ovale SVG-Masken, räumliche Modi), Diagnose-Label des Renderers | Masken stammen von ChatGPT und bleiben unangetastet |
| `frontend/aie.js` | Menü „Wetterdarstellung“ (`ENGINE_TEXT`, `weatherEngineContent`), `aieEffect()` liefert den Modus | Menütexte ja, AIE-Logik nein |
| `frontend/build-demo.py` | Standalone-Demo: Module werden inline eingebettet (`mods[...]`), `import`-Zeilen entfernt | neue Module dort eintragen |
| `frontend/tests/test-v230.py` | Prüfungen für Effekte und Stufen (Chromium und WebKit) | erweitern |
| `tools/test-v230.py` | CI-Pipeline, baut `deliveries/V2.3.0` | pro Version kopieren |

Alle Imports haben einen Cache-Buster `?v=2.3.0`. Bei einer neuen Version **überall** gemeinsam anheben (`VERSION` in `weather-station-premium.js`, alle `?v=`, `demo.html`, `beispiel.yaml`-Kopf, README). `test-v222-modules.py` prüft das.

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

## 7. Tests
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

## 9. Vereinbarte, noch nicht umgesetzte Designs (für Stufe 2/3)
- **V2.4.0:**
  - **Glatteis:** eine durchgehende, glasige Schicht mit Kratzer-Werkzeug.
  - **Eiszapfen:** an Wetter-Icons über ein geplantes Attribut `data-weather-anchor`, an Kachelkanten über `data-weather-edge`. Sie hängen immer senkrecht, die längsten unten, und wachsen beim Tropfen und Wiedergefrieren.
  - **Schnee auf Objekten:** Hauben auf Kachelkanten und Icons, Verwehungen, nasse Schneeschicht. Die fallenden Flocken bleiben erhalten.
  - **Schneemann:** gelegentlich, im Advent mit Mütze und Schal. Er schmilzt, kippt in **einer** Bewegung um, und der Kopf löst sich.
  - **Zyklus aus Tauen und Wiedergefrieren:** Perlen → Eis → Zapfen, dazu Bodenfrost.
- **V2.5.0:**
  - **Nachtglanz:** Tropfen glitzern **nur** von fernen Lichtquellen (Sterne, Mond, Blitz, optional „Lichter in der Ferne“ auch farbig). Keine Spiegelung von Karteninhalten.
  - **Korona** um Mond oder Licht bei Nebel und Beschlag.
  - **Halo, Nebensonnen, Diamantstaub:** selten und nur unter passenden Bedingungen.
  - **Sonnenstrahlen:** Dämmerungsstrahlen und Strahlen zwischen den Kacheln.
  - **Hitzeflimmern:** nur im Himmel, plus ein Luftspiegelungsstreifen. Graphen und Zahlen werden **nie** verzerrt.
- **Prozess:** Erst mit dem Betreiber besprechen, dann auf seine Freigabe warten, dann exklusiv umsetzen. Am Ende ZIP, Demo, Tests und Handoff liefern und aktiv zurückgeben.
