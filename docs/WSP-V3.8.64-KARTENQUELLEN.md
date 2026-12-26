# V3.8.64 DEV · Kartenquellen unter der Karte

Christian Köhler, ursprünglicher Schöpfer und Projektgründer.

## Anlass und Rückfall

Basis/Rückfall: V3.8.63 DEV, `25ebb0a788296c5e038ef8d4f51165a6470910b2`. Kleine Korrektur nach Christians Smartphone-Abnahme: OpenFreeMap-Quellenknopf überdeckt die Karte und der Menüeintrag „Amtliche Wetterwarnungen“ bricht in der Icon-Spalte um. Versionsziel 3.8.64 war frei (lokale und Remote-Tagprüfung). Bestehende DEV-Zweige develop/v3.8 und WSP-3.8.xx; keine FINAL-/PROD-/VM-Änderung, kein WeatherRouter-/PME-Eingriff.

## Ursache und Änderung

`frontend/dwd-map.js`: Der kompakte native MapLibre-Attributionsdialog lag auf der Karte. Zusätzlich lieferte `customAttribution` dieselben drei Urheber noch einmal in anderer Sprache; die native HTML-Deduplizierung konnte diese Varianten nicht zusammenfassen.

Der vorhandene native AttributionControl bleibt aktiv und beobachtet weiterhin die tatsächlichen Kartendatenquellen. Sein DOM wird als eigener Quellenblock direkt nach der bestehenden Kartenfußzeile unter der Karte eingehängt, `compact:false`. Der aufklappbare Knopf entfällt; Links bleiben ständig lesbar, umbrechbar, unterstrichen und per Tastatur erreichbar. Zusätzliche Quellen, Quellenwechsel und Entfernung werden weiterhin von MapLibre ausgewertet. Keine Kopie einer veraltenden Quellenliste; zusätzliche Providerrechte werden nicht pauschal entfernt. Der bisherige feste OpenFreeMap-/OpenMapTiles-/OpenStreetMap-Text dient ausschließlich als sichtbarer Rückfall, solange die Quellenmetadaten fehlen. Die aktuelle Kartenstilauswahl besteht ausschließlich aus diesen OpenFreeMap-Basiskarten.

Die gezielte Browserprüfung fand beim Stilwechsel eine wichtige Besonderheit von MapLibre 6.6: Bei leerer Attribution bleibt der frühere Text intern erhalten und wird nur über `maplibregl-attrib-empty` ausgeblendet. Daher prüft der Rückfall sowohl Inhalt als auch Sichtbarkeitsklasse. Ein einzelner MutationObserver pro vorhandener Karte beobachtet die native Quellenanzeige; er wird beim Zerstören getrennt. Keine neuen Timer, Abrufe, Speicherbestände oder Karten-Neuinitialisierungen durch Zustandsupdates. MapLibre übernimmt weiterhin Control-Listener-Aufräumarbeiten. Warngebiete, Schärfe, Risiko-/Warnungsbewertung, Radar, Quellenzeiten und DWD-/BKG-Nachweise unverändert.

`frontend/pro-diagnostics.js` und `frontend/warning-center.js`: Beide vorhandenen Menüexporte erhalten die gleiche bereits übliche dreiteilige Struktur Icon / Text / Chevron. Das fehlende erste Element hatte den Titel in die schmale erste Rasterspalte verschoben. Keine neue parallele Warnungslogik. Der Warnungsdialog nutzt außerdem die verfügbare Breite seines gepolsterten Containers statt 96vw. Ein explizit schrumpfbarer Grid-Track verhindert den in der Schlussprüfung gefundenen horizontalen Überlauf; der Browsertest prüft jetzt auch den gesamten Dialog statt ausschließlich des Quellenblocks.

Gemeinsamer Renderer: Warnungscenter und regionale Fachkarte verwenden denselben Quellenblock. Präzise/Weich bleibt unabhängig. Keine PME-Migration. Begrüßung inklusive familienweitem Bestätigungsschlüssel, Über-Ansicht, Footer, Logo-Klick, Einrichtung und AIE bleiben unangetastet. Bestehende Query-Identitäten bleiben erhalten; neue Produktversion und inhaltsabhängiger Runtime-Baum sorgen für Cache-Konsistenz.

## Quellen und Sichtbarkeit

- [OSMF Attribution Guidelines, Interactive maps](https://osmfoundation.org/wiki/Licence/Attribution_Guidelines#Interactive_maps): Quellenangabe darf unmittelbar neben der Karte stehen; Links/Lesbarkeit bleiben erforderlich. Hier dauerhaft direkt darunter, ohne zusätzliche Nutzeraktion.
- [OpenFreeMap Quick Start](https://openfreemap.org/quick_start/): OpenFreeMap, OpenMapTiles und OpenStreetMap werden erhalten.
- [MapLibre AttributionControl API](https://maplibre.org/maplibre-gl-js/docs/API/classes/AttributionControl/): native Quelleaggregation und Control-Lifecycle. Zusätzlich tatsächliche mitgelieferte Version 6.6.0 geprüft; keine Vendoränderung.

Keine Lizenzen, Autoren- oder Fremdquellenhinweise entfernt. Wetterdaten und Kartenbasis bleiben getrennt bezeichnet.

## QA und Grafikinventar

`python tools/build-current-runtime.py`: 346 Runtime-Dateien synchronisiert.

`node --test frontend/tests/test-dwd-005-map.mjs frontend/tests/test-warning-center.mjs frontend/tests/test-welcome.mjs`: **28/28 bestanden**. Bestehende Abnahmetests unverändert.

`node tools/test-map-footer-browser.cjs --width=N`: tatsächliche installierte ESM, gezielte Prüfung bei **320, 390, 768, 1280 CSS-Pixeln**. Menüstruktur, normale Titelbreite, Quellen außerhalb der Karte, alle drei Links, Deduplizierung zweier identischer Quellen, dynamische zusätzliche Quelle/Entfernung, Stilwechsel samt Quellenrückfall, Zoom und 20 HA-Updates ohne Canvas-/Quellen-DOM-Neubau, Schließen und erneutes Öffnen sowie regionale Fachkarte bestanden. Keine JS-Ausnahmen. 320px: Textspalte 160px und Menüknopf 79px hoch statt buchstabenweisem Umbruch; Quellenblock ohne Überbreite.

Standalone: `python tools/build-warning-preview.py` und `python frontend/build-demo.py --warnings --output …/Weather-Station-Premium-V3.8.64-DEV-Demo.html`. Der vorhandene Demo-Host erhält ausschließlich als Simulation eine korrekte vertikale Anordnung statt zweier kollidierender Body-Flexspalten und eine aus VERSION erzeugte Versionszeile. Die tatsächliche Einzeldatei wurde separat über file:// bei 390 CSS-Pixeln mit denselben Quellen-, Menü-, Stilwechsel- und Lifecycle-Interaktionen erfolgreich geprüft; keine JS-Ausnahmen. [Maschinenlesbarer QA-Nachweis](WSP-V3.8.64-QA.json).

Die Browserprüfung nutzt eine ausdrücklich simulierte Offline-Grundkarte und synthetische Quellenmetadaten mit der tatsächlichen MapLibre-Engine. Sie beweist Layout, Links und Lifecycle, keine reale DWD-/Basiskarten-/Geräteverfügbarkeit. Erste Harness-Versuche scheiterten an einem zu breiten Menüselektor, CDP-await-Syntax und der oben beschriebenen realen Empty-Class-Besonderheit; nur abschließend erfolgreiche Läufe zählen als QA. Safari/iPad/Companion bleiben manuelle DEV-Abnahme.

Grafiken: **keine neuen oder veränderten Rastergrafiken**, daher keine neue künstliche 4×-Deklaration. Originale/runtime Assets bytegleich. Menü verwendet den vorhandenen skalierbaren HA-Vektoricon-Mechanismus wie die übrigen Menüeinträge; Originalembleme und Metallrahmen unverändert.

## Lieferung

DRA-kompatibler aktueller Runtime-Baum, Installations-ZIP mit kommentierter YAML, unveränderter PKG 2.4.0, README, Changelog, Handover, diesem Bericht und versionsgleicher interaktiver Demo. Keine neue YAML-Option. SHA-256, tatsächlicher Paket-Source und Browsernachweise stehen in [WSP-V3.8.64-DELIVERY.json](WSP-V3.8.64-DELIVERY.json). Paketinputs werden vor Erzeugung committed; der nachfolgende reine Liefernachweis verändert keine Runtime.

**STOPP zur gemeinsamen manuellen DEV-Abnahme auf VM109. Keine Installation oder Neustarts, keine FINAL-Freigabe.**
