# Weather Station Premium – Die Wettereffekte

Stand V2.3.0 DEV · gestaltet und umgesetzt von Claude (Anthropic) · technische Referenz: [Claude_ai_weather_effects.md](Claude_ai_weather_effects.md)

Die Karte liegt optisch hinter einer Glasscheibe. Auf dieser Scheibe – und im Himmel dahinter – entstehen Wettereffekte: Regentropfen, Beschlag, Eis, Schnee, Sterne, Blitze. Sie sind **Illustration, keine Messung**. Welches Phänomen gezeigt wird, entscheidet die AIE (Atmosphärische Interpretations-Engine) bzw. ohne AIE ein einfacher Messwert-Fallback. Die Messwerte bestimmen nur, **wie** es aussieht: wie stark der Regen fällt, wie dicht der Beschlag ist, wie kalt das Eis wirkt, aus welcher Richtung der Wind die Tropfen treibt.

Grundsatz: *Die AIE entscheidet was, das Wetterglas entscheidet wie.*

---

## 1. Die drei Darstellungsstufen

Zahnrad → Einstellungen → Allgemein → **Wetterdarstellung**

| Stufe | Name im Menü | Charakter |
|---|---|---|
| **Classic** | Starr | Ruhige, statische Bilder je Wetterlage. Keine Animation, sehr sparsam. Szenenwechsel werden weich überblendet. |
| **Living** | Lebendig (Standard) | Physikalisch simulierte, lebendige Scheibe: laufende Tropfen, wachsender Beschlag, Eis, Himmel mit Sternen, Wolken, Regen- und Schneefall, Blitzen. |
| **Living+** | Lebendig+ | Alles aus Living, dazu deutlich feinere Eis- und Beschlagbilder: Reif am Rahmen, Farnfrost, Eisblumen in Wachstumsstufen, Laufspuren im Beschlag, Wischschlieren. Höhere Rechenlast. |
| **Automatisch** | Automatisch | Wählt selbst: Living+ auf leistungsfähigen Geräten, sonst Living. Wird die Bildrate dauerhaft zu niedrig, wird einmal auf Living heruntergeschaltet. |

Die Wahl gilt pro Browser und Karte und wird lokal gespeichert. In der YAML kann ein Startwert gesetzt werden: `weather_effects.engine: classic | living | living_plus | auto`.

Gleiches Wetter sieht auf allen Geräten **inhaltlich gleich** aus (Frost bleibt Frost), der Ausdruck darf sich unterscheiden (Stufe, Animation oder Standbild).

---

## 2. Die zwei Ebenen

- **Scheibe (vorn):** alles, was *auf* dem Glas liegt – Tropfen, Beschlag, Eis, angeklebte Schneeflocken, Schneerand am unteren Rand, Linsenreflexe. Lässt sich wegwischen.
- **Himmel (hinten):** alles, was *hinter* dem Glas passiert – Sterne, Milchstraße, Sternschnuppen, ziehende Wolken, fallender Regen, fallender Schnee, Nebelschwaden, Blitze. Lässt sich nicht wegwischen.

Classic nutzt nur die Scheibenebene.

---

## 3. Die Effekte im Einzelnen

### Regen
- **Auf der Scheibe:** Tropfen in unterschiedlicher Größe schlagen ein, kleine zerstäuben zu feinem Sprühnebel. Benachbarte Tropfen verschmelzen. Wird ein Tropfen schwer genug, beginnt er zu laufen – erst zögernd, mit kurzen Haltepunkten, dann schneller. Unterwegs nimmt er andere Tropfen auf, hinterlässt eine freie, glänzende Spur und verliert kleine Resttropfen.
- **Wind** treibt laufende Tropfen schräg, und starker Wind lässt sie früher losrennen.
- **Im Himmel:** feine Regenstriche in mehreren Tiefen, schräg im Wind.
- **Ende des Regens:** Die Striche laufen aus, statt schlagartig zu verschwinden. Die Scheibe trocknet langsam ab.

### Tau / Beschlag (Kondensation)
- Wird der Abstand zwischen Temperatur und Taupunkt klein, beschlägt die Scheibe – nicht gleichmäßig grau, sondern als feine Mikrotröpfchen-Struktur, die sich von Bereich zu Bereich ausbreitet.
- Aus dem Beschlag wachsen sichtbare Tropfen, die bei genügend Größe ablaufen und freie Bahnen durch den Beschlag ziehen.
- **Living+ zusätzlich:**
  - vier sichtbare Stufen bis zu sehr starkem Beschlag
  - unten auf der Scheibe dichter als oben, in großen weichen Wolken statt gleichmäßig
  - **Laufspuren bleiben** eine Weile frei und wachsen erst langsam wieder zu
  - große Tropfen haben einen **klaren Hof** um sich (sie haben ihre Umgebung „aufgesaugt“)
  - neben vielen kleinen auch deutlich größere Perlen, teils als Perlenketten

### Nebel / Dunst
- Leichter Beschlag auf der Scheibe, im Himmel ziehen langsam breite Nebelschwaden.
- Bei Temperaturen **unter 0 °C** schlägt sich Dunst als **Eis** nieder (siehe Frostdominanz).

### Frost und Eis
- **Living:** Eiskristalle wachsen verästelt vom Rahmen nach innen. Tropfen, die auf der Scheibe liegen, frieren zu matten Eisperlen. Einzelne gefrierende Tropfen setzen kleine Kristalle an.
- **Living+:**
  - **Reifband:** Vom Rand her bildet sich ein matter, glitzernder Reif aus feinen Eisnadeln – unten am breitesten, bei stärkerer Kälte breiter, unregelmäßig mit Ausläufern ins Innere.
  - **Farnfrost:** Vom Rahmen wachsen gebogene, gefiederte Farnwedel nach innen, unten häufiger als oben. Lange Wedel sind doppelt gefiedert und verzweigen sich.
  - **Eisblumen:** Frei auf der Scheibe entstehen Eisblumen in drei Stufen – **Keim** (winziger Kristallpunkt), **junger Busch** (wenige ungleich lange Äste) und **reife Rosette** (dicht, mit hellem Kern). Viele bleiben klein, nur wenige werden groß. Sie wachsen **bewusst asymmetrisch** in eine Vorzugsrichtung, mit ungleich langen, gekrümmten Ästen – keine gleichmäßigen Sterne.
  - War die Scheibe beim Gefrieren feucht, entstehen deutlich mehr Eisblumen.
- **Eisgedächtnis (alle Stufen):** Eis verschwindet nicht, nur weil sich das Wetter ändert. Es bleibt bis **+0,5 °C** erhalten, auch wenn die AIE inzwischen „klar“ oder „Dunst“ meldet.
- **Tauen:** Erst oberhalb von +0,5 °C taut das Eis. In Living+ wird es dabei zu **Perlen**, die zusammenlaufen und als Tropfen ablaufen (Kristalle → Perlen → Läufer).

### Frostdominanz
Liegt die Temperatur bei oder unter 0 °C und die AIE meldet Tau oder Dunst, zeigt die Scheibe **Eis**, und der Dunst kommt nur hinzu. Beispiel: −2,4 °C mit Glättepotenzial → Eisblumen und Reif, darüber ein leichter Schleier. Die AIE-Zuordnung selbst wird dabei nicht verändert. Auch Classic folgt dieser Regel.

### Schnee
- **Im Himmel:** unregelmäßige, weiche Flockenbüschel (keine Lehrbuch-Sterne), die taumeln, sich drehen und im Wind treiben. Sehr nahe Flocken erscheinen als unscharfe Lichtflecken (Bokeh).
- **Auf der Scheibe:** Einzelne Flocken bleiben kleben, flach und leicht durchscheinend. Über 0 °C schmelzen sie zu Tropfen.
- **Schneerand:** Bei anhaltendem Schneefall unter +0,5 °C wächst am unteren Rand ein welliger Schneesaum, der bei Tauwetter wieder schrumpft.
- Ende des Schneefalls: Flocken laufen aus statt abrupt zu verschwinden.

### Klarer Himmel und Nacht
- Sterne in verschiedenen Größen und Farbtönen (bläulich, weiß, leicht warm), die unregelmäßig funkeln. Helle Sterne zeigen feine Strahlenkreuze.
- Bei sehr klarem, dunklem Himmel wird die **Milchstraße** sichtbar.
- Gelegentlich eine **Sternschnuppe**.
- Ziehende Wolken je nach Bewölkung, nachts dunkel, tagsüber hell.

### Gewitter
- Verästelte Blitze mit natürlichem Flackern (mehrere Helligkeitsstöße), Aufhellen der Wolken und eine kurze Aufhellung der Scheibe. Blitze nur mit zugeordneter Blitz-Entität bzw. Sturmlage.

### Sonne
- Bei klarem Himmel und hohem Sonnenstand erscheinen dezente **Linsenreflexe** (abschaltbar mit `flare: false`).

---

## 4. Wischen und Klar

Toolbar → **Wischen**: Mit Finger oder Maus lässt sich die Scheibe freiwischen (Regen, Tau, Nebel, Frost, Schnee). **Klar** leert die ganze Scheibe.

- Freigewischte Flächen wachsen nach `regrow_seconds` (Standard 90 s) langsam vom Rand her wieder zu; `0` hält sie frei bis zum nächsten Wetterwechsel.
- Auf Eis bleiben feine Kratzspuren, und das Eis wächst vom Rand der Wischspur wieder herein.
- **Living+ zusätzlich:** Ein Tuch wischt nie perfekt – auf nassem Glas bleiben **Schlieren** in Wischrichtung, und das zur Seite geschobene Wasser sammelt sich als **Tropfenrand** entlang der Wischspur. Freigewischte Bereiche bleiben länger frei, Reif wird mit entfernt.

Wischen entfernt nur den Belag auf der Scheibe, nicht den Himmel und nicht weiter fallende Flocken.

---

## 5. Überdeckung und Schutzbereiche

Einstellungen → Effekte:
- **Wetterglas-Überdeckung:** Vollflächig · Messwerte freihalten (Standard) · Messwerte & Instrumentenkopf freihalten. Schutz durch weiche ovale Bereiche, nie durch harte Rechtecke.
- **Räumliche Wetterdarstellung:** Gesamte Wetterstation · Header betont (über den Kacheln auf 15 % auslaufend).
- Das Stationslogo bleibt immer vor dem Glas, die Info-i liegen immer darunter.

(Diese Funktionen stammen aus V2.2.7/V2.2.8 und gelten für alle Stufen.)

---

## 6. Vorschau

Zahnrad → **Vorschau**: Hier lassen sich alle Wetterlagen mit Schiebereglern (Regen, Wind, Richtung, Temperatur, Taupunkt, Sonnenhöhe, Bewölkung) oder fertigen Szenen ausprobieren – unabhängig von den echten Sensorwerten. Oben kann zwischen Classic, Living und Living+ umgeschaltet werden, **ohne** die Live-Einstellung zu ändern. Während die Vorschau offen ist, pausiert die Live-Scheibe.

Szenen: Live-Werte · Sternklare Nacht · Nieselregen · Starkregen & Sturm · Gewitter · Taunacht · Nebel · Frostmorgen · Schneefall · Sommersonne · **Leichter Frost · Starker Frost · Reifnacht · Dunst bei Frost · Starker Beschlag** (die letzten fünf neu in V2.3.0).

---

## 7. Leistung, Akku und Barrierefreiheit

- Standard 30 Bilder/s (`fps`: 15/20/24/30/60), ruhige Sternennächte laufen automatisch mit 15 fps.
- Die Animation pausiert, wenn die Karte nicht sichtbar ist oder der Tab im Hintergrund liegt.
- **Bewegung reduzieren:** Ist im Betriebssystem „Animationseffekte aus“ / „Bewegung reduzieren“ aktiv oder `reduced_motion: true` gesetzt, zeigen Living und Living+ ein **Standbild** statt Animation. Bei Dunst wirkt dieses Standbild sehr dezent – das ist die wahrscheinliche Erklärung für den Desktop-Befund „kein Effekt“. Die Diagnose zeigt dann „Standbild (reduzierte Bewegung)“.
- Living+ meldet alle 5 s seine Bildrate. Im Modus Automatisch führen zwei schlechte Meldungen (unter 70 % der Ziel-Bildrate oder über 12 ms Rechenzeit pro Bild) zu Living.

---

## 8. YAML-Optionen (Auszug)

```yaml
weather_effects:
  engine: living        # classic | living | living_plus | auto
  enabled: true
  intensity: 0.8        # 0.15 … 1.0
  dew_threshold: 2      # K Taupunktabstand für Beschlag (Fallback)
  brush_radius: 36      # Wischradius in px
  regrow_seconds: 90    # 0 = bleibt frei
  fps: 30
  sky: true             # Himmelsebene
  flare: true           # Linsenreflexe
  reduced_motion: false # true = immer Standbild
  # lightning_entity: sensor.blitzortung_lightning_counter
```

---

## 9. Geplant (nicht Bestandteil von V2.3.0)

**Stufe 2 / V2.4.0:**
- Glatteis mit Kratzer
- Eiszapfen an Wetter-Icons und Kachelkanten, immer senkrecht, die längsten unten
- Schneehauben und Verwehungen, nasse Schneeschicht
- Schneemann: kippt in einer Bewegung um, der Kopf löst sich; Mütze und Schal erlaubt, besonders im Advent; schmilzt
- Kreislauf aus Tauen und Wiedergefrieren

**Stufe 3 / V2.5.0:**
- nächtliches Glitzern in Tropfen, nur von fernen Lichtquellen (Sterne, Mond, Blitz, optional „Lichter in der Ferne“), keine Spiegelung von Karteninhalten
- Korona bei Nebel und Beschlag
- seltene Halos, Nebensonnen und Diamantstaub
- Sonnenstrahlen (Dämmerungsstrahlen und zwischen den Kacheln)
- Hitzeflimmern nur im Himmel und als Luftspiegelungsstreifen, Graphen und Zahlen bleiben unverzerrt

Umsetzung jeweils erst nach Freigabe durch den Betreiber.
