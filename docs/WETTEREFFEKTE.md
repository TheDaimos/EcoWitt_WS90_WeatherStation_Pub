# Weather Station Premium – Die Wettereffekte

Stand V3.5.0 DEV · gestaltet und umgesetzt von Claude (Anthropic) · technische Referenz: [Claude_ai_weather_effects.md](Claude_ai_weather_effects.md)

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

## 3a. Neu in V3.5.0 – Welt hinter der Scheibe, Licht und Jahreszeit

Gilt für Living und Living+ (Classic bleibt unverändert). Abschaltbar mit `extended_effects: false`.

**Kälte und Schnee (hinter der Scheibe, auf Kacheln und Wettersymbolen)**
- **Schneehauben:** Bei Schneefall bis etwa +1 °C wächst auf den Oberkanten der Kacheln und der Wettersymbole eine weiche Schneeschicht. Bei Wind verweht sie zur windabgewandten Seite und bildet dort eine kleine Wechte. Bei Sonne und Frost glitzert sie.
- **Nassschnee:** Knapp über 0 °C wird die Schicht grauer und schwerer, an der Unterkante bilden sich Tropfen. In Living+ rutschen gelegentlich Klumpen ab und werden zu Tropfen.
- **Tauen und Wiedergefrieren:** Schmelzender Schnee wird zu Wasser. Fällt die Temperatur wieder unter 0 °C, gefriert dieses Wasser zu **Eiszapfen** an den Unterkanten der Kacheln und Wettersymbole: immer senkrecht, an tiefer liegenden Kacheln länger. Ohne Schmelzwasser (oder gefrierenden Regen) entstehen keine Eiszapfen. Über etwa +1,5 °C tropfen und schrumpfen sie.
- **Bodenfrost:** Bei Reif- oder Blitzeis-Hinweis der AIE, oder klar und windstill knapp über 0 °C, wächst an den unteren Kachelkanten ein feiner Reifsaum. Beim AIE-Hinweis „Blitzeis bei Sonnenaufgang möglich“ kommt ein glasiger Schimmer an der Kante hinzu.
- **Schneemann:** Gelegentlich nach Neuschnee steht auf der Oberkante der ersten Kachel ein Schneemann, im freien Bereich links neben dem Kopfbereich. Im Advent trägt er Mütze und Schal. Bei Tauwetter schmilzt er langsam, kippt in einer Bewegung um, der Kopf löst sich und rollt weg; am Ende bleiben ein paar Tropfen.

**Auf der Scheibe**
- **Glatteis:** Bei gefrierendem Regen (AIE „Gefrierender Regen möglich“ oder Regen bei höchstens +0,5 °C) bildet sich eine glasige, klare Eisschicht mit eingefrorenen Läufen, Perlen und Bläschen. **Wischen wird zum Kratzen:** Das Eis wird in der Spur entfernt, Eisspäne fliegen ab, und die Fläche friert langsam wieder zu.
- **Hagel und Graupel:** Nur wenn die AIE „Hagel möglich“ bzw. „Graupel möglich“ meldet (die AIE-Erkennung folgt; bis dahin in der Vorschau). Hagel: harte, weiße Körner im Himmel, Einschläge auf der Scheibe mit Rückprall, Körner auf den Kacheln und am unteren Rand. Graupel: kleine, matte, weiche Kügelchen, die nicht abprallen. Beide schmelzen langsam zu Tropfen.
- **Nachtglanz:** Nachts glitzern größere Tropfen – ausschließlich durch ferne Lichtquellen: Sterne, Mond, Blitz und optional „Lichter in der Ferne“ (`distant_lights: true`, warm, kühl und farbig). Karteninhalte werden nie gespiegelt.

**Licht und Optik (im Himmel hinter den Kacheln)**
- **Mondkorona:** Bei Nebel oder Beschlag in der Nacht farbige Ringe um den Mond, stärker bei hellem Mond.
- **Halo mit Nebensonnen:** Selten (an etwa jedem dritten passenden Tag) bei dünner Bewölkung, tiefer bis mittlerer Sonne und Kälte: ein feiner Ring mit rötlicher Innenkante, bei tiefer Sonne zusätzlich zwei Nebensonnen.
- **Nur Living+:** **Diamantstaub** (glitzernde Eiskristalle in sehr kalter, klarer, ruhiger Luft), **Sonnenstrahlen** (Dämmerungsstrahlen bei aufgelockerter Bewölkung, sichtbar zwischen den Kacheln) und **Hitzeflimmern** ab 27 °C bei Sonne – nur im Himmel und als Luftspiegelungsstreifen am unteren Rand. Zahlen, Graphen und Karteninhalte werden nie verzerrt.

**Mond und Korona (seit Schritt 2)**
- **Mond im Himmel:** Live erscheint der Mond als echtes Mondbild der aktuellen Phase aus der Mondphasen-Kachel, nur wenn er über dem Horizont steht und es dunkel ist. Er steht im freien Himmel oberhalb der Kacheln: links bei Osten, rechts bei Westen, höher bei größerer Mondhöhe. Wolken, Nebel und Niederschlag ziehen davor vorbei.
- **Korona auf der beschlagenen Scheibe:** Ist die Scheibe nachts beschlagen, zeigt sich um den Mond ein farbiger Ring (bläulich-weiß, gelb, rotbraun, violett, blau) und um helle Sterne eine kleine Korona. Sie entsteht nur dort, wo tatsächlich Beschlag liegt: **Wischen entfernt die Korona** zusammen mit dem Beschlag, und sie kehrt mit dem Beschlag langsam zurück.

**Glasfenster der Mondphasen**
- Das Mondphasen-Fenster (Chevron in der Sonne-&-Mond-Kachel) ist ein Premium-Glasfenster: leuchtender Silberrand mit Lichtpunkten, dunkles Milchglas, das den Hintergrund weich verschwimmen lässt, feine Innenkante, diagonale Reflexe, Sterneglanz an den Ecken und ein einmaliger Glanzlauf beim Öffnen. Die aktuelle Phase steht in einer eigenen kleinen Glaskachel. Aufteilung und Inhalt sind unverändert. Bei „Bewegung reduzieren“ ohne Animation.

**Jahreszeit**
- **Weihnachtsschlitten:** Vom 1. Dezember bis 6. Januar in klaren, dunklen Nächten etwa alle 20–40 Minuten (an Heiligabend öfter): eine dunkle Silhouette mit Rentieren, die in einem Bogen über den Himmel zieht und eine feine glitzernde Spur hinterlässt. Kein Ton, nichts vor der Scheibe.
- Schneemann und Schlitten lassen sich mit `seasonal: false` abschalten.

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

Szenen: Live-Werte · Sternklare Nacht · Nieselregen · Starkregen & Sturm · Gewitter · Taunacht · Nebel · Frostmorgen · Schneefall · Sommersonne · Leichter Frost · Starker Frost · Reifnacht · Dunst bei Frost · Starker Beschlag · **Glatteis · Eiszapfen · Neuschnee · Nassschnee · Tauwetter · Bodenfrost · Hagelschauer · Graupel · Nachtglanz · Mondkorona · Halo & Nebensonnen · Diamantstaub · Sonnenstrahlen · Hitzeflimmern · Adventsnacht** (neu in V3.5.0). Die Schalter **Schlitten** (startet sofort einen Überflug) und **Lichter in der Ferne** sind nur in der Vorschau. Szenen wie Eiszapfen, Tauwetter oder Adventsnacht starten bereits mit Schnee, Schmelzwasser bzw. Schneemann, damit man nicht stundenlang warten muss; live entsteht das nur aus dem tatsächlichen Verlauf.

### 6a. Himmelsereignisse & Gimmicks (neu in V3.5.0)

Unter den Szenen der Vorschau liegt der Bereich **Himmelsereignisse & Gimmicks**. Jedes Ereignis lässt sich einzeln starten. Alles ist simuliert und beschleunigt und zeigt keine echte Beobachtung. Grundlage ist `docs/DUE-DATES-FOR-ASTRONOMY-EFFECT.md` (Kalender 2027–2036).

- **Finsternisse:** Mondfinsternis (Halbschatten, partiell, total mit Blutmond), Sonnenfinsternis (partiell, ringförmig, total mit Korona, Protuberanzen und Perlschnur), Merkurtransit als Teleskop-Simulation. Bei allen Sonnenereignissen erscheint der Hinweis „nie ohne zertifizierten Sonnenfilter in die Sonne schauen“.
- **Mond in Originalgrafik:** Der Himmel zeigt immer die hochaufgelösten Mondphasen-Bilder aus dem Mondfenster, live und in der Vorschau. Supermond und Mikromond zeigen das Vollmondbild größer bzw. kleiner, mit gestricheltem Ring für die mittlere Größe. Die Mondfinsternis nutzt die Blutmond-Bildserie des Betreibers (`assets/astronomy/blood-moon/`). Der Ablauf geht vom Vollmond-Phasenbild über den Halbschatten, Teilphase halb und Sichel bis zur Totalität (früh, hell, tief, spät) und über die Austrittssichel und -hälfte zurück zum Vollmond, jeweils weich überblendet. Während der Totalität wird der Himmel dunkler, schwächere Sterne erscheinen, der Mond leuchtet kupferrot. Korona und Glas-Korona werden schwächer und rot getönt, und Wischen entfernt sie wie gewohnt.
- **Kometen:** Eiskomet, grüner Komet, blauer Ionenschweif, goldener Staubkomet, doppelter Schweif, schwacher Komet, Natriumschweif, Helligkeitsausbruch, Gegenschweif.
- **Himmelslichter:** Polarlicht (hoch im Norden und Mitteleuropa), leuchtende Nachtwolken, Zodiakallicht, Gegenschein, grüner Blitz.
- **Mond, Planeten, Satelliten:** Supermond, Mikromond, Mond-Planeten-Begegnung, Planetenparade, ISS-Überflug, Starlink-Zug, Apophis 2029.
- **Sternschnuppen:** Auswahlliste mit allen 31 Meteorströmen. Jeder Strom hat eigene Farbe, Geschwindigkeit und Spurlänge und kommt aus seinem Radianten. Dazu Feuerkugeln.
- **Fun-Gimmicks:** UFO silber, dunkel, bernstein und UFO-Duo. Sie fliegen ein, schweben mit Lichtkegel und verschwinden blitzschnell.

**Schalter im selben Bereich:**

- **Himmelsereignisse live** (Standard an): Live zeigt die Karte nur, was sich ehrlich aus Datum, Uhrzeit, Standort und Wetter ableiten lässt. Das sind Sternschnuppen eines Stroms in seinem Kalenderfenster, und nur wenn es dunkel ist (Sonne unter −6°), der Himmel klar ist und der Radiant über dem Horizont steht. Die Rate steigt zum Maximum hin und mit der Radiantenhöhe. Mondlicht dämpft sie. Außerdem zeigt die Karte den Mond je nach Erdnähe etwas größer oder kleiner (Supermond, Mikromond). Ohne Standort aus Home Assistant zeigt sie live keine Sternschnuppen.
- **Fun-Gimmicks live** (Standard aus): Ein UFO fliegt selten über den Himmel, nachts etwa alle 20–45 Minuten, tagsüber seltener.

Finsternisse, Kometen, Polarlicht und Satelliten erscheinen live **nicht**. Dafür fehlen geprüfte Kontaktzeiten, Bahn- und Positionsdaten. Wir erfinden keine Ereignisse. Die Statuszeile darunter zeigt die laufenden Ströme mit Radiantenhöhe, die nächste Mond- und Sonnenfinsternis sowie den nächsten Jahreszeitenbeginn. Beide Schalter werden im Browser gespeichert (`localStorage`, Schlüssel `wsp.sky.prefs`).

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
  extended_effects: true # V3.5.0-Effekte (Living/Living+)
  seasonal: true        # Schneemann und Weihnachtsschlitten
  distant_lights: false # ferne Lichter für den Nachtglanz
  # lightning_entity: sensor.blitzortung_lightning_counter
```

---

## 9. Ausblick

Alle besprochenen Effekte der Stufen 2 und 3 sind mit V3.5.0 umgesetzt. Offen ist nur die AIE-Erkennung für „Hagel möglich“ und „Graupel möglich“ (Vorschlag in `docs/V3.5.0-DEV-HANDOFF.md`); bis dahin erscheinen Hagel und Graupel live nicht, in der Vorschau schon. Neue Ideen bitte zuerst mit dem Betreiber besprechen. Für die Himmelsereignisse sind live Finsternisse mit Kontaktzeiten je Standort sowie Kometen und Satelliten aus aktuellen Bahndaten vorgesehen. Sie kommen erst, wenn es dafür eine geprüfte Datenquelle gibt.
