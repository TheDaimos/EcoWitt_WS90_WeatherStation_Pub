# Weather Station Premium · Karussell-Einzelprüfung 1194 px

**Christian Köhler — ursprünglicher Schöpfer und Projektgründer.**

## Ergebnis

**Der rote Originalbefund wurde in keiner der drei beauftragten Einzelproben reproduziert.** `carousel-titles-complete-1194` besteht jeweils: `cut:[]`, `lines:0`, `overlap:false`. Kein Paar von **Icon-Schaltflächen** überlappt; der kleinste horizontale Abstand beträgt in allen Varianten 2 px. Damit ist aus diesen drei Proben **keine der beiden Änderungen als Auslöser des roten Tests nachgewiesen**. Es gab genau eine Ausführung je Variante, keine Wiederholung, keine anderen Breiten, keine Federrotation und keine Matrix.

Die **Namens-Spans** überragen dagegen teilweise ihre Schaltflächen und ihre Rechtecke überlappen sich auch schon in der Basis. Diese zusätzliche Messung ist unten getrennt ausgewiesen. Sie ist kein rotes `CAR.overlap`: Der Originaltest vergleicht Schaltflächenrechtecke, nicht die tatsächlichen Buchstabenkonturen oder Namens-Spans.

## Versuchsbedingungen

- Exakter Quellstand `c550f19a05b1b34a32057b232a868121248a1636` (V3.7.13), aus Git als separate LF-Dateikopie gelesen. Produktdateien und `develop/v3.7` nicht geändert.
- Vorher [`docs/QA-ERKENNTNISSE.md`](https://github.com/TheDaimos/EcoWitt_WS90_WeatherStation_Pub/blob/c550f19a05b1b34a32057b232a868121248a1636/docs/QA-ERKENNTNISSE.md) vollständig gelesen.
- Windows nativ, Python 3.12.10, **Playwright 1.65.3 / WebKit 2388**, Viewport **1194 × 900**, DPR 1; simulierte HA-Daten. Keine Date-/Timer-Übersteuerung; Zeitzone `Europe/Berlin`, alle Messungen am 12.12.2026.
- Originaler Seitenhelfer und unveränderte Konstanten `MANY`, `CLOSE`, `SETTLE`, `CAR` per AST aus `tools/test-v351-layout.py` geladen. Abfolge: Seite öffnen → `MANY` → 500 ms warten → `CLOSE` → `SETTLE` → genau das Titelkriterium. Keine ganze Suite importiert/ausgeführt; das Präfix stellt nur den originalen lokalen HTTP-Server bereit.
- Referenzstellen: [Test:97–119](https://github.com/TheDaimos/EcoWitt_WS90_WeatherStation_Pub/blob/c550f19a05b1b34a32057b232a868121248a1636/tools/test-v351-layout.py#L97-L119), [`textWidth`:232](https://github.com/TheDaimos/EcoWitt_WS90_WeatherStation_Pub/blob/c550f19a05b1b34a32057b232a868121248a1636/frontend/weather-words.js#L232), [FLIP:133](https://github.com/TheDaimos/EcoWitt_WS90_WeatherStation_Pub/blob/c550f19a05b1b34a32057b232a868121248a1636/frontend/aie.js#L133). Die hier verwendete Testdatei hat SHA-256 `e05840592a33c2d356297c69132a8fba9dd2b64a11c09b5ada668171d70bf435`.
- Beide Gegenproben verändern nur jeweils **eine geladene ESM-Antwort**: (1) `textWidth` mit `measureText(text).width + letterSpacing*text.length`, ohne `*1.03+1`; keine anderen Änderungen aus 26c97df zurückgenommen. (2) FLIP ausschließlich über das exakte Paar aus 4bd2c55 auf die vorherige `b.animate(...)`-Fassung ohne `finished → cancel()` zurückgesetzt; Textreserve bleibt dabei an. Beide Overrides wurden jeweils tatsächlich einmal geladen.
- `CAR` und alle untenstehenden Rechtecke/Animationslisten wurden in einem gemeinsamen synchronen JavaScript-Aufruf erfasst. `SETTLE` dient hier nur als originale Vorbereitung; seine eigene Prüfung und die übrigen Testkriterien wurden nicht ausgeführt.

| Variante | UTC-Messzeit | Titelkriterium | `SETTLE` ms / left |
|---|---|---|---|
| baseline | 2026-12-12T19:00:00.156Z | bestanden, 7 sichtbar | 382 / 0 |
| ohne-textWidth-Reserve | 2026-12-12T19:00:10.153Z | bestanden, 7 sichtbar | 493 / 0 |
| ohne-FLIP-cancel | 2026-12-12T19:00:20.507Z | bestanden, 7 sichtbar | 466 / 0 |

In allen 21 Icon-Erfassungen: `button.getAnimations()=[]`, ebenso `name.getAnimations()=[]`; somit keine laufenden/anhängigen Animationen und keine `playState`-/`currentTime`-Objekte. Berechneter Transform von Schaltfläche und Name jeweils `none`. Keine JavaScript-Seitenfehler.

## Messung: baseline

Alle Rechtecke in CSS-Pixeln, angegeben als **left / right / width**, auf sechs Dezimalstellen gerundet. Animationsspalte: Button/Name; leere Listen bedeuten, dass `playState` und `currentTime` entfallen.

| Icon-ID | sichtbarer Name | `data-wsp-fit` | Schaltflächen-Rechteck | Namens-Rechteck | `getAnimations()` |
|---|---|---|---|---|---|
| `precip_recent` | Regen | short | 528.796875 / 659.187500 / 130.390625 | 528.796875 / 659.187500 / 130.390625 | `[] / []` |
| `fog_possible` | Neblig | short | 439.859375 / 526.796875 / 86.937500 | 439.859375 / 526.796875 / 86.937500 | `[] / []` |
| `hoarfrost_possible` | Bodenfrost | short | 661.187500 / 748.125000 / 86.937500 | 659.156250 / 750.156250 / 91.000000 | `[] / []` |
| `dew_possible` | Taubildung | long | 350.921875 / 437.859375 / 86.937500 | 347.890625 / 440.890625 / 93.000000 | `[] / []` |
| `mist_possible` | Milchige Luft | long | 750.125000 / 837.062500 / 86.937500 | 741.093750 / 846.093750 / 105.000000 | `[] / []` |
| `frost` | Leichter Frost | long | 262.000000 / 348.921875 / 86.921875 | 249.968750 / 360.968750 / 111.000000 | `[] / []` |
| `sunny_possible` | Sonnenschein | long | 839.062500 / 926.000000 / 86.937500 | 827.031250 / 938.031250 / 111.000000 | `[] / []` |

## Messung: ohne-textWidth-Reserve

Alle Rechtecke in CSS-Pixeln, angegeben als **left / right / width**, auf sechs Dezimalstellen gerundet. Animationsspalte: Button/Name; leere Listen bedeuten, dass `playState` und `currentTime` entfallen.

| Icon-ID | sichtbarer Name | `data-wsp-fit` | Schaltflächen-Rechteck | Namens-Rechteck | `getAnimations()` |
|---|---|---|---|---|---|
| `precip_recent` | Regen gemessen | long | 528.796875 / 659.187500 / 130.390625 | 519.984375 / 667.984375 / 148.000000 | `[] / []` |
| `fog_possible` | Milchglas | long | 439.859375 / 526.796875 / 86.937500 | 439.859375 / 526.796875 / 86.937500 | `[] / []` |
| `hoarfrost_possible` | Bodenfrost | short | 661.187500 / 748.125000 / 86.937500 | 660.656250 / 748.656250 / 88.000000 | `[] / []` |
| `dew_possible` | Taubildung | long | 350.921875 / 437.859375 / 86.937500 | 349.890625 / 438.890625 / 89.000000 | `[] / []` |
| `mist_possible` | Milchige Luft | long | 750.125000 / 837.062500 / 86.937500 | 743.093750 / 844.093750 / 101.000000 | `[] / []` |
| `frost` | Leichter Frost | long | 262.000000 / 348.921875 / 86.921875 | 251.968750 / 358.968750 / 107.000000 | `[] / []` |
| `sunny_possible` | Sonnenschein | long | 839.062500 / 926.000000 / 86.937500 | 829.031250 / 936.031250 / 107.000000 | `[] / []` |

## Messung: ohne-FLIP-cancel

Alle Rechtecke in CSS-Pixeln, angegeben als **left / right / width**, auf sechs Dezimalstellen gerundet. Animationsspalte: Button/Name; leere Listen bedeuten, dass `playState` und `currentTime` entfallen.

| Icon-ID | sichtbarer Name | `data-wsp-fit` | Schaltflächen-Rechteck | Namens-Rechteck | `getAnimations()` |
|---|---|---|---|---|---|
| `precip_recent` | Regen | short | 528.796875 / 659.187500 / 130.390625 | 528.796875 / 659.187500 / 130.390625 | `[] / []` |
| `fog_possible` | Neblig | short | 439.859375 / 526.796875 / 86.937500 | 439.859375 / 526.796875 / 86.937500 | `[] / []` |
| `hoarfrost_possible` | Bodenfrost | short | 661.187500 / 748.125000 / 86.937500 | 659.156250 / 750.156250 / 91.000000 | `[] / []` |
| `dew_possible` | Taubildung | long | 350.921875 / 437.859375 / 86.937500 | 347.890625 / 440.890625 / 93.000000 | `[] / []` |
| `mist_possible` | Milchige Luft | long | 750.125000 / 837.062500 / 86.937500 | 741.093750 / 846.093750 / 105.000000 | `[] / []` |
| `frost` | Leichter Frost | long | 262.000000 / 348.921875 / 86.921875 | 249.968750 / 360.968750 / 111.000000 | `[] / []` |
| `sunny_possible` | Sonnenschein | long | 839.062500 / 926.000000 / 86.937500 | 827.031250 / 938.031250 / 111.000000 | `[] / []` |

## Welche Namen überragen sich als Rechtecke?

Zusätzlich aus denselben Messpunkten berechnet: horizontale Schnittbreite der Namens-Spans **über 1 px** bei vertikalem Schnitt. Das misst Boxen einschließlich freier Innenfläche, keine gerenderten Buchstabenkonturen. Alle folgenden Paare haben weiterhin getrennte Icon-Schaltflächen.

| Paar der Namens-Spans | Basis: Schnittbreite px | Ohne Textreserve | Ohne FLIP-`cancel()` |
|---|---:|---:|---:|
| Neblig / Taubildung | 1.031250 | — | 1.031250 |
| Bodenfrost / Milchige Luft | 9.062500 | 5.562500 | 9.062500 |
| Leichter Frost / Taubildung | 13.078125 | 9.078125 | 13.078125 |
| Milchige Luft / Sonnenschein | 19.062500 | 15.062500 | 19.062500 |
| Milchglas / Regen gemessen | — | 6.812500 | — |
| Bodenfrost / Regen gemessen | — | 7.328125 | — |

`cancel()` rückgängig zu machen ändert hier **weder Namen, Fit-Modi noch Geometrien** gegenüber der Basis. Ohne Textreserve wechseln dagegen `precip_recent` von „Regen“/`short` zu „Regen gemessen“/`long` und `fog_possible` von „Neblig“/`short` zu „Milchglas“/`long`; die Schaltflächenrechtecke bleiben identisch. Einige Namens-Boxschnitte werden kleiner, zwei andere entstehen durch die gewählten Langformen. Die Reserve ist damit als Einfluss auf **Wortwahl/Fit-Modus und Namensbreite** gemessen, nicht als Auslöser einer roten Schaltflächen-Überlappungsprüfung.

## Vorschlag und Aussagegrenze

**Keine der beiden Änderungen aufgrund dieser drei Proben zurücknehmen.** Der Auftrag isoliert genau das Titelkriterium, nicht die vorhergehende vollständige CI-Sequenz; ein sporadischer oder sequenzabhängiger Fehler bleibt dadurch offen. Das Ergebnis belegt weder einen generellen Defekt noch dessen generelle Abwesenheit.

Für die getrennt gemessenen **Namens-Boxschnitte** ist ein konkreter Codepunkt auffällig: `fitNames` berechnet einen globalen `pitch` aus der größten Schaltflächenbreite plus Spaltenabstand und verwendet ihn für alle Nachbarn ([weather-words.js:248–255](https://github.com/TheDaimos/EcoWitt_WS90_WeatherStation_Pub/blob/c550f19a05b1b34a32057b232a868121248a1636/frontend/weather-words.js#L248-L255)). Hier ist die Hauptschaltfläche 130,391 px breit, Nebenschaltflächen nur etwa 86,938 px. Das kann den freien Abstand zwischen zwei Nebenpositionen überschätzen. Vorschlag zur Prüfung durch Claude: den verfügbaren Abstand je Nachbarpaar aus dessen tatsächlichen Layout-Mittelpunkten im ruhenden Grid bestimmen; Textreserve und FLIP-Aufräumen dabei getrennt beurteilen. Das ist ein durch Code und Namensrechtecke begründeter Prüfpunkt, **kein nachgewiesener Fix für den hier nicht reproduzierten roten Originaltest**. Kein Patch oder Testkriterium wurde geändert.

Alle Einzelmessungen liegen zusätzlich lokal in `C:/Git/Work/Temp/wsp-carousel1194-c550f19/evidence/results.json`. Dieser Bericht enthält die angeforderten Icon-/Fit-/Rechteck-/Animationsdaten vollständig; keine zusätzlichen Artefakte oder Skripte werden auf den Review-Branch übernommen.
