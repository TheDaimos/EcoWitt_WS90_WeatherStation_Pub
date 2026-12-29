# WSP-LUNAR-ENGINE-001 · Astronomische Grundlagen

Weather Station Premium 3.9.2 DEV · Christian Köhler, ursprünglicher Schöpfer und Projektgründer.

Dieses Dokument beschreibt die Modelle, Konventionen und Vereinfachungen der Dynamic Lunar Engine. Alle Formeln stehen in `frontend/lunar-engine/` und sind in `frontend/tests/test-lunar-engine.mjs` geprüft.

## 1. Phase und Beleuchtungsgrad

- **Elongation** ψ (geozentrisch): cos ψ = cos(λ☾ − λ☉) · cos β☾.
- **Phasenwinkel** i (Meeus, Astronomical Algorithms, Gl. 48.3): tan i = R☉ sin ψ / (Δ☾ − R☉ cos ψ). R☉ ist auf 1 AE gesetzt.
- **Beleuchteter Flächenanteil** k = (1 + cos i) / 2. Es gilt i = 0 bei Vollmond und i = π bei Neumond.
- **Zunehmend/abnehmend** folgt aus der synodischen Phase (λ☾ − λ☉) mod 360° < 180°, nie aus dem Prozentwert allein.
- Die Ephemeride ist dieselbe verkürzte Reihe wie in `astronomy.js`, ergänzt um Entfernungsterme. Die Genauigkeit reicht für die Darstellung. Test A9 prüft gegen sechs veröffentlichte Phasenzeiten 2025/2026 (NASA/USNO): Anteil bei Voll- und Neumond auf ±0,5 %, bei den Vierteln auf ±3 %, Hellrand-PA auf ±25° und die richtige Seite.

## 2. Orientierung

- **Texturrahmen:** Himmelsnord oben, Ost links, wie am Himmel gesehen. Das Original `moon-4.png` zeigt diese Standardansicht.
- **Positionswinkel des Hellrands** χ (Meeus 48.5): tan χ = cos δ☉ sin(α☉ − α☾) / (sin δ☉ cos δ☾ − cos δ☉ sin δ☾ cos(α☉ − α☾)). Er wird von Nord über Ost gezählt. Zunehmend ist χ ≈ 270° (Hellrand rechts/West), abnehmend ≈ 90°.
- **Sonnenrichtung** im Texturrahmen: s = (−sin χ · sin i, cos χ · sin i, cos i), mit x nach rechts, y nach oben, z zum Beobachter.
- **Parallaktischer Winkel** q (Meeus 14.1): tan q = sin H / (tan φ cos δ − sin δ cos H). H ist der Stundenwinkel, φ die geografische Breite. Ist der HA-Standort bekannt, wird die Textur um q gedreht, sodass der **Zenit oben** liegt. Der Hellrand steht dann bei χ − q vom Zenit. So entstehen die vertikalen, geneigten und nahezu waagerechten Sicheln, ohne pauschale Drehung.
- **Ohne Standort:** Nord oben als Rückfall, sichtbar gekennzeichnet als `celestial-north-up-fallback`. Auf der Südhalbkugel, erkannt an der HA-Breite < 0, wird um 180° gedreht.
- **Ausrichtungsregel** (Entscheidung Christian, 29.12.2026):

  | Ansicht | Ausrichtung |
  |---|---|
  | Mondphasenübersicht (Legende) | einheitlich für Harmonie und Vergleichbarkeit: zunehmend χ = 270°, abnehmend χ = 90°; Nordhalbkugel 0°, Südhalbkugel 180° |
  | aktueller Mond (Element „aktuell“ im Mondfenster) | tatsächlich, nach Standort und Uhrzeit |
  | Live-Himmel (Umgebungsmond, Himmelskarte, Effekt-Himmel) | tatsächlich |
  | WeatherRouter-Mondansicht | tatsächlich; Beleuchtung aus der jeweiligen Quelle, Lage aus Zeit und HA-Standort (`sky:<%>:<w/n>`) |

  Ohne HA-Standort gilt überall Nord oben bzw. 180° auf der Südhalbkugel, gekennzeichnet. Geprüft in Test A17.
- **Einheiten** von `lunarGeometry()`: Winkel in Radiant. Ausnahmen sind Höhe und Azimut in Grad; der Azimut wird von Nord über Ost gezählt.

## 3. Beleuchtung auf der Kugel

Orthografische Projektion der Scheibe: n = (u, v, √(1 − u² − v²)), μ₀ = n · s (Sonne), μ = n_z (Beobachter).

| Anteil | Formel | Zweck |
|---|---|---|
| Terminator | L = smoothstep(−w, w, μ₀/μ) | Bildschirmkonstante Kantenweichheit. Bei Vollmond ist μ₀/μ = 1, also keine Kante. |
| Oberflächengesetz | f = mix(1, 2μ₀/(μ₀ + μ), ls) | Lommel-Seeliger relativ zum Vollmond (= 1 bei Vollmond). Damit wird der Master nicht ein zweites Mal beleuchtet. |
| Erdschein | E = e · (1 − cos i)/2 · Y · Tönung | Phasenabhängig: maximal bei Neumond, 0 bei Vollmond. Y ist die Luminanz des Masters, sodass die Mare-Strukturen erhalten bleiben. |
| Nachtboden | night = 0,006 | Verhindert ein flaches schwarzes Loch. |

- Gerechnet wird in linearem Licht; sRGB wird über Tabellen hin- und zurückgewandelt. Das Vollmondbild ohne Finsternis wird byteweise kopiert, ist also pixelidentisch zum Master (Test A3).
- Die Fotografie enthält bereits lokale Kraterschatten. Eine Maske ändert sie nicht physikalisch korrekt, deshalb wird bewusst nur weich moduliert.
- Eine Höhen- oder Normal-Map wurde **nicht** übernommen: Es gibt kein autorisiertes Relief in passender Auflösung, und ein aus dem Foto abgeleitetes Relief wäre keine Messung (siehe FUTURE).
- Der Erdschein ist an der dunklen Seite der bisherigen Phasenbilder kalibriert: dort 1,6–2,4 % lineare Helligkeit, die Engine liegt bei Neumond bei 2,2 % + 0,6 %.

## 4. Libration

Die Darstellung hat eine **feste Perspektive**. Der Master zeigt eine einzige Aufnahme ohne Aufnahmedatum und ohne dokumentierte Librationslage. Eine Verschiebung um ±7–8° in Länge und Breite würde Teile der Rückseite benötigen, die es nicht gibt. Die Engine gibt deshalb nichts als „reale Libration“ aus. Erweiterbar wäre das über eine Libration-Komponente in `lightingFromState()` (Drehung von n) zusammen mit einer globalen Mondtextur (FUTURE).

## 5. Mondfinsternis

- **Erdschatten** in Mondentfernung, gemessen in Mondradien (NASA Lunar Eclipse Essentials; Espenak):
  - Kernschatten ≈ 4 600 km → 2,648 R☾
  - Halbschatten ≈ 8 100 km → 4,662 R☾
  - R☾ = 1 737,4 km
- **Bewegung:** Der Mond wandert von West nach Ost durch den Schatten. Sein Ostrand (links) tritt zuerst ein, das Schattenzentrum läuft also im Texturrahmen von links nach rechts.
- **Kontakte** über den Mittelpunktsabstand d:
  - P1/P4 bei d = 5,662 R☾
  - U1/U4 bei 3,648 R☾
  - U2/U3 bei 1,648 R☾
  - Daraus ergeben sich die Stufen außerhalb, Halbschatten, partiell, Totalität und Maximum.
- **Halbschatten:** Der sichtbare Sonnenanteil steigt von 0 am Kernschattenrand auf 1 am Außenrand, geglättet. Er wirkt als Faktor auf das Silberlicht.
- **Kernschatten:** gekrümmte Kreisgrenze mit weicher Kante von 0,09 R☾ (Refraktion). Das Kupferlicht stammt aus dem **registrierten** Blutmaster, also aus derselben Geometrie ohne Doppelkrater. Zur Schattenmitte wird es um bis zu 55 % dunkler.
- **Belichtung:** Solange große Teile noch sonnenbeschienen sind, ist der Kernschatten fast schwarz (umbraDim 0,16). In Totalität passt sich das Auge an (umbraGain 1, Anstieg mit Bedeckung^3,5). Daraus ergibt sich der Übergang Silber → Grau → Kupfer → Tiefrot ohne globale Rotüberblendung.
- **Keine Sprünge:**
  - Scheibenmittelpunkt und -durchmesser bleiben gleich, weil das Blut auf die Silberscheibe gelegt wird. Bisher war die Silberscheibe 12 % kleiner als die Blutscheibe (PHASE_DISC 0,803 gegenüber BLOOD_DISC 0,92).
  - Die Texturauflösung bleibt gleich, weil beide Master auf dieselbe Kachel abgetastet werden.
  - Es gibt keine Bildwechsel.

### Reale Ereignisse und Simulation

- Der Katalog (`astro-catalog.js`) enthält für Mondfinsternisse Datum, größte Finsternis in TT, Typ und Region, aber **keine Kontaktzeiten** (`contacts: null`).
- Reale Finsternisse werden deshalb weiter angekündigt, aber **nicht** als vermeintlich exakter Live-Verlauf animiert.
- Alle animierten Finsternisse sind **synthetische Szenarien** (`ECLIPSE_SCENARIOS`). Sie tragen `synthetic: true` und den Zusatz „(Simulation)“ in der Beschriftung:

  | Szenario | Minimalabstand |
  |---|---:|
  | total | 0,35 R☾ |
  | partial | 2,25 R☾ |
  | penumbral | 3,95 R☾ |

- Sobald validierte Kontaktzeiten und Schattenachsen vorliegen, kann `eclipseAt()` sie ohne Umbau aufnehmen (FUTURE).

## 6. Datenquellen und Rückfälle

| Quelle | Verwendung | Rückfall |
|---|---|---|
| Lokale Ephemeride (`lunar-geometry.js`) | Phase, χ, q, Höhe/Azimut, Entfernung | immer verfügbar, ohne Netz |
| HA-Standort (`hass.config.latitude/longitude`) | parallaktischer Winkel, Halbkugel | Nord oben (Süd: 180°), gekennzeichnet |
| WeatherRouter `illumination_percent` (optional) | verfeinert nur den Anteil k; die Ausrichtung bleibt lokal | lokale Berechnung |
| WR `phase_angle_deg` | **nicht** als Phasenwinkel verwendet: der Wert ist eine Elongation von 0–360° | – |

Die Quellkennzeichnung erscheint am Element als `data-lunar-source` (`local-ephemeris`, `weather_router`, `canonical-north`/`canonical-south`, `celestial-north-up-fallback`).

## Quellen

- Jean Meeus, *Astronomical Algorithms*, 2. Aufl., Kap. 14 (parallaktischer Winkel) und 48 (Beleuchtung, Hellrand).
- NASA Science, Moon Phases: https://science.nasa.gov/moon/moon-phases/
- NASA Science, Eclipses: https://science.nasa.gov/moon/eclipses/
- NASA SVS, Lunar Eclipse Essentials: https://science.nasa.gov/svs/lunar-eclipse-essentials/
- F. Espenak, NASA Eclipse Web Site (Katalogdaten): https://eclipse.gsfc.nasa.gov/LEdecade/
