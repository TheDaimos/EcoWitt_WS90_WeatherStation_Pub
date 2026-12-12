# Weather Station Premium · Nachanalyse ohne neue Testläufe

**Christian Köhler — ursprünglicher Schöpfer und Projektgründer.**

12.12.2026. Nur Quelltext und vorhandene Belege gelesen; keine Simulation, Suite oder Browserprobe ausgeführt. Codezeilen beziehen sich auf die unveränderte Produktbasis `66fd1b5` dieses Review-Branches. Keine Änderung an Produktcode, Patches, Mechanik oder Zeitgrenzen.

## 1. Kompassfeder und der 3486-ms-Befund

**Der Kompass integriert echte verstrichene Zeit, keinen konstanten Schritt je Bild.** `elapsed=(ts-last)/1000` wird auf 1–250 ms begrenzt, dann in `ceil(elapsed*120)` Teilschritte zerlegt; `dt=elapsed/steps`. Geschwindigkeit und Winkel werden mit diesem `dt` fortgeschrieben. Beleg: [compass.js:89–108](../../../frontend/compass.js#L89-L108). Der Parameter `duration=920` in [Zeile 73](../../../frontend/compass.js#L73) wird im Funktionskörper nicht verwendet; er setzt keine feste Einschwingdauer.

Bei gleichmäßigem Takt und konstantem Ziel ergibt sich rechnerisch, ohne neuen Lauf:

| Bildrate | Zeit je Bild | Kompass-Teilschritte je Bild | Bestätigung ab erstem ruhigem Bild |
|---:|---:|---:|---:|
| 30 fps | 33,33 ms | 4 × 8,33 ms | weitere 4 Bilder ≈ 133 ms |
| 20 fps | 50 ms | 6 × 8,33 ms | weitere 4 Bilder = 200 ms |
| 10 fps | 100 ms | 12 × 8,33 ms | weitere 4 Bilder = 400 ms |

Die physikalische Bewegung dauert damit annähernd gleich lange; es fehlen nur Zwischenbilder. **Die Abschlussbestätigung ist jedoch bildratenabhängig:** fünf aufeinanderfolgende ruhige Bilder (`settledFrames>=5`, Zeilen 107–108). Bis zur ersten ruhigen Abfrage kommt noch bis zu ein Bild hinzu. Eine absolute Dauer hängt auch von Anfangswinkel, Geschwindigkeit und Bewegungsprofil ab. Erst Frame-Abstände **über 250 ms** verwerfen reale Zeit; das betrifft weder konstante 30 noch 20 oder 10 fps.

**3486 ms betreffen die eigene Karussellfeder, nicht den Kompass.** Der Test klickt `.aie-next` und prüft `carousel-spring-settles-1920` ([Test:119–121](../../../tools/test-v351-layout.py#L119-L121)). `carouselSpring()` integriert ebenfalls echte Zeit, mit 240-Hz-Teilschritten, demselben 250-ms-Deckel und einem ersten Schritt von 1/60 s; sie hat eigene Federwerte und Ruhebedingungen ([aie.js:254–264](../../../frontend/aie.js#L254-L264)).

Im ZIP, `evidence/webkit2405-layout-windows/console.log:35`, steht `ms:3486, left:1, last:"3486ms:opacity"`. **Das ist keine reine Feder-Einschwingzeit:** `SETTLE` umfasst freie Karussellbewegung, laufende Knopfanimationen und anschließend 300 ms Ruhe; verspätete Timer können die Abfrage über 3000 ms hinaus verschieben ([Test:102–108](../../../tools/test-v351-layout.py#L102-L108)). Am letzten Messpunkt ist eine Opazitätsanimation aktiv; aus `left:1` und der einzelnen Animation folgt dort `free=false`.

Die vorhandene separate Frame-Aufzeichnung stützt einen Zeitverlust durch Kappung: `evidence/webkit2405-1920-current-windows/timing.json`, `rows[1].settles[1].timing.springFrames`, enthält rAF-Zeitstempel **11752, 12408, 13091, 13819, 14516 ms**. In 2764 ms zwischen erstem und letztem Bild werden nur `4×0,25 = 1 s` nachgeführt; beim ersten Bild kommt 1/60 s hinzu. Das erklärt einen Verzögerungsmechanismus bei langen Frames und passt zu den roten Karussellzeiten. Es beweist **nicht** die exakte Aufteilung der 3486 ms: Für diesen konkreten Gesamtlauf fehlt eine Frame-Spur. Stabile 10/20/30 fps oder die Kompassfeder erklären den Befund nicht unmittelbar.

**Nur beschriebener Vorschlag:** Kompass unverändert lassen. Für das Karussell verlorene Frame-Zeit getrennt bewerten und ein begrenztes Nachholen in denselben kleinen Teilschritten prüfen, ohne Federkonstanten, Ruhebedingungen oder 3000-ms-Grenze zu lockern. Der bereits abgelegte zusätzliche B-Diff bleibt **NICHT freigegeben**; hier wurde nichts davon geändert oder angewandt.

## 2. Mondfenster-Timeout: belegbare Stelle und Beleggrenze

**Der frühe Mondfenster-Abbruch lässt sich aus dem ZIP nicht zweifelsfrei einer Python-Zeile zuordnen.** Dort enthält `evidence/prior-diagnosis/V3.7.12-WEBKIT-DIAGNOSE.md:105` nur die Zusammenfassung: ursprünglicher `tools/test-v351-layout.py`, WebKit 2405 mit Höhen-CSS; `.wsp-glass-toggle`, 8000-ms-Klicklimit, zuletzt Scrollen in die Sicht. Der zugehörige vollständige Stacktrace ist nicht im ZIP.

Ergänzend wurde ausschließlich der schon vorhandene lokale Abbruchvermerk `C:/Git/Work/Temp/wsp-webkit-3712/evidence/linux-lf-height-full/termination.txt:3–9` gelesen. Er hält fest:

```text
Locator.click: Timeout 8000ms exceeded.
Locator: weather-station-premium .wsp-glass-toggle
Resolved button: ... aria-pressed="false"
Action log: element visible, enabled and stable; scrolling into view if needed.
```

Dieser Vermerk nennt auch `lost sys.stderr` und den fehlenden vollständigen Python-Trace. **Letzte belegte Aktion:** Scrollen zum sichtbaren/stabilen Augenknopf angefordert; weder erfolgreich abgeschlossenes Scrollen noch ausgelöster Klick belegt. Es ist kein Timeout einer nachfolgenden Maskenassertion dokumentiert.

**Codezuordnung als Indiz, nicht als gesicherte Trace-Zeile:** `aria-pressed=false` bedeutet Wetterglas an ([glass-window.js:538–547](../../../frontend/glass-window.js#L538-L547)). Das passt zum ersten Augenklick in [Test:198](../../../tools/test-v351-layout.py#L195-L200), nach One-Pager-Wahl und Öffnen des Mondfensters in Zeile 197; danach sollte `lunar-glass-off-clears-window` in Zeile 200 folgen. Weitere Augenklicks stehen in [Zeile 206](../../../tools/test-v351-layout.py#L205-L207) und [234](../../../tools/test-v351-layout.py#L221-L235). Ohne Trace/Schrittprotokoll des fehlgeschlagenen Laufs sind konkrete Zeile und letzte davor erfolgreich ausgeführte Testaktion nicht beweisbar.

**Ursache:** Der Aktionslog ist mit Scroll-/Layout- oder Ausführungslatenz vereinbar; er beweist keine `syncSolarPhase`-Microtask-Schleife. Dort begrenzt die Gleichheitsprüfung weitere Schreibvorgänge ([glass-window.js:464–471](../../../frontend/glass-window.js#L464-L471)). Die bereits vorhandenen Gegenproben im ZIP (`evidence/moon-comparison.json`) bestehen mit Microtask und mit V3.7.10-rAF jeweils 30/30, mit jeweils zwei Solar-Beobachter-Aufrufen und weiterlaufenden Heartbeats. Das widerlegt keinen seltenen Einzelfall, liefert aber keinen Anlass für einen Solar-Fix.

**Davon getrennt und exakt belegt:** `evidence/b-windows-webkit2405-layout/termination.txt:8–9,30–39` nennt [Test:211](../../../tools/test-v351-layout.py#L209-L212), den **Geminiden-Badge** `[data-sky-badge]`: Scrollen abgeschlossen, zuletzt `performing click action`, dann 8000-ms-Timeout. Das ist kein Mondfenster-/Augenklick und darf nicht als dessen genauer Trace ausgegeben werden.
