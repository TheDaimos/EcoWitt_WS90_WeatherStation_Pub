# MASTER PROMPT – WSP Dynamic Lunar Engine
## WSP-LUNAR-ENGINE-001 · Vollständige Neuentwicklung der dynamischen Monddarstellung
Auftraggeber: Christian Köhler, ursprünglicher Schöpfer und Projektgründer. Stand: 29.12.2026.

## 1. Auftrag und Arbeitsweise

Entwickle für Weather Station Premium eine neue, hochwertige, dynamische Lunar Engine, welche die bisherige auf zahlreichen statischen Einzelbildern basierende Monddarstellung tatsächlich ablöst. Kein kleiner grafischer Patch, sondern eine gezielte architektonische Verbesserung.

Verbindliche Prioritäten: (1) hervorragende grafische Qualität, (2) Erhalt unserer originalen grafischen Identität, (3) astronomisch nachvollziehbare Darstellung, (4) signifikante Reduzierung des Installationsvolumens, (5) ressourcenschonender Betrieb, (6) vollständiger Bestandsschutz aller übrigen Funktionen, (7) umfangreiche Verprobung und nachvollziehbare Dokumentation.

**Volle Pulle: Aufwand und Qualität, nicht Geschwindigkeit.** Arbeite selbstständig und gründlich. Nutze verfügbare Ressourcen für tatsächliche Entwicklung, mehrere Prototypen, Vergleiche unterschiedlicher Rendering-Verfahren, grafische Optimierungen sowie umfangreiche Tests. Entscheide evidenzbasiert für die qualitativ beste ressourcenschonende Lösung, nicht für die schnellste Implementierung. Dokumentiere auch verworfene Ansätze. Bei echten Blockern sicheren Zwischenstand sichern und präzise dokumentieren; keine Freigaben erfinden.

## 2. Verbindlicher Projektstand

### FINAL – geschützt

| Eigenschaft | Wert |
|---|---|
| Aktuelle veröffentlichte Version | 3.8.67 FINAL |
| Repository | TheDaimos/EcoWitt_WS90_WeatherStation |
| Tag | v3.8.67 |
| Exakter Release-Commit | 3d652ee4e7f5ed6f9c04c7c2027e5ea0cbec6a1d |
| Veröffentlichung | 29.12.2026 |
| Marketplace-ZIP | 95.025.488 Bytes |
| Entpackte Integration | 97.240.649 Bytes |
| Status | veröffentlicht, stabil, geschützt |

Release: https://github.com/TheDaimos/EcoWitt_WS90_WeatherStation/releases/tag/v3.8.67

### DEV – Arbeitsbasis

| Eigenschaft | Wert |
|---|---|
| Aktuelle verifizierte Version vor Dokumentationsauftrag | 3.9.1 DEV |
| Repository | TheDaimos/EcoWitt_WS90_WeatherStation_Pub |
| Bestehender Entwicklungszweig | WSP-3.9.xx |
| Verifizierter Ausgangscommit V3.9.1 | 3a45e6026d406bb0cc5ed1ea8547586009ba4932 |
| Vorgeschlagene Zielversion | 3.9.2 DEV bzw. nächste freie DEV-Version |

Exakte Referenz: https://github.com/TheDaimos/EcoWitt_WS90_WeatherStation_Pub/tree/3a45e6026d406bb0cc5ed1ea8547586009ba4932

Vor Beginn Remote-HEAD ermitteln. Die nachträgliche Hinterlegung dieses Auftrags ist kein Runtime-Versionswechsel. Falls inzwischen weitere DEV-Entwicklungen vorliegen, konsistenten aktuellen Stand und nächste freie Versionsnummer verwenden. Kein Rücksetzen fremder Änderungen, kein force-push. Zuerst AGENTS.md, HANDOVER.md, CHANGELOG.md, DESIGN/ROADMAP, Dev-Toolkit-Standards soweit zugänglich und bestehende Build-/Paketierungs-/Versionsregeln lesen.

Ausschließlich auf dem bestehenden WSP-3.9.xx arbeiten. Keine neuen permanenten Zweige, keine FINAL-Freigabe, keine Veränderung von main, vorhandenen FINAL-Tags oder 3.8/3.7-Linien. WeatherRouter, GewitterRadar und Premium Map Engine nicht verändern. Keine Installation oder Neustarts auf VM109/PROD. Bestehende V3.9-Entwicklungen schützen: optionale PME-Kartenarchitektur aus 3.9.0 und Touch-Guard aus 3.9.1.

Die 3.9-Linie basiert ursprünglich auf V3.8.65 DEV. Die spätere Marketplace-Hybridkorrektur aus 3.8.67 FINAL ist gezielt abzugleichen und soweit noch nicht vorhanden kompatibel zu übernehmen. **Kein pauschaler Merge der FINAL-Linie in DEV.** Die 3.8.67-FINAL-Quell- und Installationsartefakte dienen als Referenz, nicht als Ersatz der aktuellen DEV-Linie.

## 3. Marketplace-Größenproblem und verpflichtende Gates

3.8.66 FINAL: 113,66 MB komprimiert; native Marketplace-Installation abgelehnt. 3.8.67 FINAL: 95,03 MB komprimiert, 97,24 MB entpackt, erfolgreich gegen den nativen Marketplace-Installer verprobt (simulierter Transport, keine echte Endgeräteabnahme). Ziel Lunar Engine: ungefähr 67–75 MB, interne Zielreserve 70–80 MB.

Home Assistant Core 2026.12.2 definiert MAX_DOWNLOAD_SIZE = 100 * 1024 * 1024 (104.857.600 Bytes) und MAX_ARCHIVE_MEMBERS = 50_000 fest. Das Limit gilt für Download UND entpackte Archive. Es ist nicht über configuration.yaml einstellbar. Quellen:
- https://contributors.home-assistant.io/marketplace/reference/validation/
- https://github.com/home-assistant/core/blob/2026.12.2/homeassistant/components/marketplace/const.py
- https://github.com/home-assistant/core/blob/2026.12.2/homeassistant/components/marketplace/__init__.py

**Verbindlich:** tatsächliches Marketplace-Installations-ZIP und tatsächlicher entpackter Integrationsinhalt jeweils strikt unter 99.000.000 Bytes. Beide Werte automatisiert prüfen; Überschreitung ist ein rotes Gate. Lossless WebP, Transparenz, originale Master vollständig erhalten, native 4× Retina anstreben (Bestandsvertrag: mindestens 4× effektiv nutzbare Motivauflösung an der größten tatsächlichen CSS-Größe, auch bei Qualitätsstufen; Defizite nachweisen und nicht kaschieren). Keine verlustbehaftete Kompression und keine Verwechslung eines Source-ZIP mit dem Installations-ZIP. HACS/Marketplace-Metadaten der FINAL 3.8.67 prüfen, insbesondere zip_release und filename weather_station_premium.zip. Das DEV-Paket muss zusätzlich zur bestehenden DRA-Struktur passen.

## 4. Grundidee und visuelles Ziel

Gebundene Rotation: Wir sehen überwiegend dieselbe Mondhalbkugel; die Mondphasen ändern sich durch Sonnenbeleuchtung. Libration erzeugt kleinere Perspektivänderungen. Statt acht statischer Mondphasen und acht Blutmondzustände benötigen wir grundsätzlich zwei brillante Master: silberner Vollmond und Blutmond in Totalität, jeweils bestmögliche original vorhandene native Auflösung. Mathematische Beleuchtungs- und Schattenmasken, dynamische Übergänge und optional eine kleine geeignete Höhen-/Normal Map.

Visuelle Referenz: unser eigener silberschillernder Mond mit feinsten Kratern und hochauflösende kupferrote Blutmondoberfläche; keine fremden oder generierten Ersatzbilder. Die bisherigen Originale sind die maßgebliche Vorlage, nicht eine schematische Skizze. Vergleiche echte gerenderte Ergebnisse mit den Originalen.

Bestehende Masterkandidaten (Pfade vor Nutzung verifizieren):
- [Silbermond moon-4.png](../../frontend/assets/moon-4.png)
- [Blutmond blood-moon-04-total-bright.png](../../frontend/assets/astronomy/blood-moon/blood-moon-04-total-bright.png)

Die Referenzbilder des Chat-Konzepts waren nur illustrative Anschauung: schmale Sichel mit Erdlicht, Halbmond, Dreiviertelmond, vollständiger silberner Mond, dieselben abnehmenden Phasen, dunkle Mondseite, geneigte und horizontal wirkende Sichel, Halbschattenfinsternis, gekrümmte Erdschattengrenze, kupferroter Blutmond mit feinen Kratern. Diese Zustände mit eigenen Mastergrafiken reproduzieren; keine externen Fotos in das Repository kopieren.

## 5. Vorhandene Architektur analysieren

Untersuche sämtliche direkten und indirekten Mondgrafikreferenzen (auch CSS, JS, JSON, YAML, Demo, Build, Runtime, Tests, Fallbacks). Relevante bekannte Dateien: frontend/weather-astro.js, frontend/astro-catalog.js, frontend/graphic-quality.js, frontend/weather-station-premium.js; weitere Lunar-/Astro-/AIE-/Dialog-/Effektmodule sowie custom_components/weather_station_premium/www/runtime/.

Bekannte Symbole: BLOOD_MOON, PHASE_DISC, BLOOD_DISC, phaseMoon(), phaseImg(), bloodImg(), drawMoonFrame(), previewMoon(), previewMoonCrescent(), moonTint(), GRAPHIC_MASTERS, graphicPath(), graphicAsset(). Vorhandene Bildreihe, Eclipse-Keyframes, Grafikqualitätsauflösung, Caches, Vorschau, astronomische Daten, Source/Runtime-Parität analysieren.

Kandidaten moon-4.png und astronomy/blood-moon/blood-moon-04-total-bright.png sind nicht zwingend die endgültigen Master. Alle Originale, einschließlich höher aufgelöster gesicherter Originale und alternativer Blutmondzustände, vergleichen. Prüfe, ob Blutmond und Silbermond tatsächlich dieselbe Textur/Perspektive besitzen. Bestehende PHASE_DISC=.803, BLOOD_DISC=.92 weisen beispielsweise auf unterschiedliche Motivabmessungen hin. Beide Master exakt hinsichtlich Mittelpunkt, sichtbarem Monddurchmesser, Ausrichtung, Kratern und Oberflächenmerkmalen registrieren. Keine Doppelkrater; wenn die vorhandenen Texturen nicht ausreichend registrierbar sind, robuste gemeinsame Textur mit farb-/lichtmodellierter Eclipse oder andere nachvollziehbare Variante als Vergleich untersuchen. Nicht einfach willkürlich Bilder übereinanderlegen.

## 6. Dynamische Mondphasen

Stufenloser gesamter Zyklus (Neumond, zunehmende Sichel, erstes Viertel, zunehmender Dreiviertelmond, Vollmond, abnehmender Dreiviertelmond, letztes Viertel, abnehmende Sichel, Neumond). Zwischenzustände kontinuierlich, 0–100 % beleuchtete Projektionsfläche, korrekt zunehmende/abnehmende Seite. Identische Oberflächenstrukturen während des Zyklus, keine künstlichen Bildwechsel, keine Sprünge bei HA-Updates. Natürliche Schattenkontur auf Kugel, kontrollierte weiche Übergänge, keine großflächige Unschärfe und kein Verlust beleuchteter Details.

Prüfe kugelbasiertes Beleuchtungsmodell. Beispiel für orthografische Projektion, normierte sichtbare Scheibe:
```javascript
z = Math.sqrt(Math.max(0, 1 - x*x - y*y));
normal = [x, y, z];
illumination = Math.max(0, dot(normal, sunDirection));
```
Die Grenze liegt bei dot=0; der Sonnenrichtungsvektor ergibt sich aus Phase und tatsächlich geeigneter Orientierung. Bei Phasenwinkel i gilt für beleuchteten Flächenanteil (1+cos(i))/2, i=0 beim Vollmond, i=pi beim Neumond. Vorzeichen/Orientierung und Phasenkonventionen explizit testen, nicht einen Prozentwert allein zur Unterscheidung verwenden. Die analytische Maske ist Ausgangspunkt, nicht einfach ein globales Abdunkeln.

Master bereits fotografisch beleuchtet; doppelte Beleuchtung vermeiden, Vollmond möglichst pixelidentisch in voll beleuchteten Bereichen, Kontraste und Krater erhalten. Separiere Licht-/Schattenmaske von Texturauflösung; Schatten tiefdunkel, dezente Kantenweichheit/Kontrollparameter, kein künstlicher Plastik-Look. Keine statischen PNG-Schablonen in das Installationspaket aufnehmen.

## 7. Erdlicht und Oberflächenbeleuchtung

Dezente Erdlichtsimulation: insbesondere bei schmaler Sichel schwach sichtbare dunkle Mondseite. Intensität plausibel phasenbezogen, nicht dauerhaft gleich. Keine permanent helle Vollmondscheibe bei Neumond, kein übertriebenes Bloom, keine flachen grauen Flächen. Erdlicht, Schatten und Terminator getrennt steuerbar. Ziel: detailreiche Krater auf beleuchteter Seite, natürlicher Schatten. Eine Vollmondaufnahme enthält bereits lokale Kraterschatten; eine Maske allein ändert diese nicht physikalisch korrekt. Optional kleine autorisierte Höhen-/Normal Map untersuchen; nur übernehmen bei nachgewiesenem tatsächlichem Qualitätsgewinn und vertretbarem Speicher-/Rechenaufwand. Keine unlizenzierte fremde Grafik, Quellen-/Lizenznachweis. Ein aus einer Aufnahme abgeleitetes Relief ist keine tatsächliche Messung; eindeutig kennzeichnen.

## 8. Astronomische Ausrichtung und Datenquellen

Vorhandene Berechnungen und Darstellungssteuerung auswerten: Mondalter, synodische Phase, Beleuchtungsgrad, zunehmend/abnehmend, Sonnen-Mond-Winkel, Positionswinkel der hellen Seite, parallaktischer Winkel, Beobachterposition, Mondhöhe und Azimut, Nord-/Südhalbkugel, horizontbezogene Ausrichtung. Mondsichel kann vertikal, geneigt oder nahezu horizontal erscheinen. Keine pauschale starre Ausrichtung und keine erfundenen Daten. Zeitbasis/UTC und Orientierungskonventionen testen; bei fehlender Position nachvollziehbarer Fallback statt erfundener Ausrichtung.

Libration: kleine physikalisch bedingte Perspektivänderungen investigieren; nicht willkürlich als reale Libration ausgeben. Ohne geeignete Textur/validierte Berechnung bewusst feste Perspektive dokumentieren; spätere Erweiterbarkeit vorsehen.

Vorhandene optionale WeatherRouter-Mondinformationen erhalten. Lokale astronomische Berechnungen bleiben vollständig funktionsfähig. Keine neue Pflichtabhängigkeit von WR oder PME, keine erfundenen Messwerte, existierende Quellen-/Diagnosekennzeichnung, lokal validierter Fallback. Bestehende Wetterlogik und Ephemeriden nicht unnötig ändern.

## 9. Dynamische Lunar Eclipse Engine

Mondfinsternis ist nicht normale Mondphase in roter Farbe. Bewegte gekrümmte Erdschattenmaske mit Halbschatten (Penumbra) und Kernschatten (Umbra), getrennte Intensitäten, weiche kontrollierte Übergänge und Kupfer-/Rotfarben. Beginne Halbschattenfinsternis, Eintritt Kernschatten, zunehmende Bedeckung, partielle Finsternis, Totalität, Maximum, Austritt Kernschatten, Ende Halbschatten. Silber- und Blutmond-Master geometrisch korrekt kombinieren. Keine Doppelkrater, Mittelpunkt- oder Durchmessersprünge, keine Texturauflösungswechsel. Natürliche Übergänge Silber/Kupfer/Tiefrot und kontrollierte Helligkeitsverteilung; globale Rotüberblendung allein ist kein Ersatz für korrekte Schattengeometrie.

Bisherige Vorschau und alle Vorschauoptionen (lunar.*, moon.*, Super-/Mikromond, sonstige Astroeffekte) erhalten. Reale Ereignisdarstellung und beschleunigte Demoanimation eindeutig trennen. Reale Finsternisphasen nur aus ausreichend validierten Kontaktzeiten und Schattengeometrien ableiten. Vorhandenen Astro-Katalog und seine Zeitbasis überprüfen; fehlende Kontaktzeiten oder reale Schattenpositionen nicht erfinden. Wenn Daten fehlen, Finsternisankündigung beibehalten, aber keine vermeintlich exakte Live-Animation vortäuschen. Demo darf synthetische Szenarien nutzen, klar etikettiert.

Astronomische Referenzen:
- https://science.nasa.gov/moon/moon-phases/
- https://science.nasa.gov/moon/eclipses/
- https://science.nasa.gov/svs/lunar-eclipse-essentials/

## 10. Gemeinsame modulare Rendering-Architektur

Zentralen Renderer mit sauberer Geometrie-, Beleuchtungs-, Finsternis-, Asset- und Cacheverantwortung entwickeln. Beispiel, nicht verpflichtende Dateiaufteilung:
```
frontend/lunar-engine/
  lunar-renderer.js
  lunar-geometry.js
  lunar-lighting.js
  lunar-eclipse.js
  lunar-assets.js
  lunar-cache.js
```
Keine unnötige Fragmentierung oder überdimensionierte Frameworks. Ein gemeinsamer Renderer für Mondfenster, Astronomy View, Live-Wettereffekte, Mondphasenanzeige, Astro-Vorschau, Blutmond-Vorschau, Supermond/Mikromond sowie alle weiteren bestehenden Mondansichten. Keine separaten Schattenberechnungen und Grafikverwaltungen pro Ansicht. Schnittstellen perspektivisch auch für GewitterRadar/PME wiederverwendbar gestalten, diese Projekte aber nicht verändern.

Prototypen vergleichen:
| Verfahren | Prüfziel |
|---|---|
| Canvas 2D | Kompatibilität, geringer Aufwand |
| Canvas mit vorberechneter/dynamisch gecachter Maske | Performance, Qualität |
| WebGL-Shader | Optionaler Qualitätsgewinn/GPU-Beschleunigung |
| Kombinierter Renderer | Hochwertige Darstellung mit sicherem Fallback |

Echte gerenderte Bilder, Renderzeiten, Speicherbedarf und Browserstabilität vergleichen. WebGL darf nie Funktionsvoraussetzung sein. Einfache, zuverlässige Lösung bevorzugen, wenn sie optisch gleichwertig ist. Engine offline und ohne zusätzliche Downloads voll nutzbar.

## 11. Grafiken, Retina und Größenbilanz

Tatsächlich gemessener WSP-3.8.67-FINAL-Bestand (nicht ungeprüft auf DEV übertragen):

| Merkmal | Bestand | Modellrechnung mit 2 Mastern |
|---|---:|---:|
| Reguläre Mondgrafiken | 8 | 1 |
| Blutmondgrafiken | 8 | 1 |
| Dateien inklusive drei Qualitätsstufen | 48 | 6 |
| Entpackte Mondgrafiken | 32.818.386 Bytes | 5.352.282 Bytes |
| Komprimierte Mondgrafiken in ZIP | 32.826.025 Bytes | 5.353.573 Bytes |
| Entpackte Einsparung | — | 27.466.104 Bytes |
| Komprimierte Einsparung (Payload) | — | 27.472.452 Bytes |

Die Prognose behält moon-4 und blood-moon-04-total-bright jeweils in drei bestehenden Qualitätsstufen. Rechnerisches neues ZIP ca. 67,55 MB, entpackt ca. 69,77 MB, vor zusätzlichem Engine-Code, ggf. veränderter Masterauflösung und ZIP-Metadaten. Keine garantierte Zielgröße. Tatsächlichen DEV-Bestand eigenständig messen.

Originale niemals löschen oder überschreiben. Alle Original-Master und bisherigen Phasengrafiken revisionssicher außerhalb des Installationspakets archivieren, z. B. bestehendes artwork/originals-Konzept aus FINAL prüfen. SHA-256, native Maße, effektive Motivfläche, Quelle, Lizenz, Zielgröße, Qualitätsstufe, transparenter Rand, maximal sichtbare CSS-Größe, effektiven Retina-Faktor und Codec inventarisieren. Runtime aus Originalen erzeugen, verlustfreies WebP inkl. Alpha, keine verlustbehaftete Kodierung, kein künstliches Upscaling. Keine statischen Schattenmasken als große Rasterbilder, keine unbenutzten Altgrafiken oder Duplikate aus Demos/Builds in Installation. Unveränderte nicht betroffene Originalgrafiken bewahren.

Native sichtbare Motivauflösung (nicht Dateirand):
128 CSS-Pixel → 512 native Motivpixel; 256 → 1024; 400 → 1600; 512 → 2048. Mindestens 4× in beiden Dimensionen an tatsächlicher maximaler CSS-Größe gemäß AGENTS.md anstreben und auditieren: unbekannte/fehlende native Auflösung oder nicht erfüllter 4×-Bestand nicht verschweigen. Suche höhere vorhandene Originale in Repository/gesicherten Versionen/Grafiksammlungen. Kein Hochskalieren als native Detailgewinn deklarieren. Normal, High, Extra High sowie persistierte Konfiguration kompatibel erhalten; bei Bedarf sinnvoller echter Master-Sharing-Ansatz statt unnötig redundanter Dateien, transparent dokumentieren. Aktuell zwingend beide 99-MB-Grenzen erfüllen.

## 12. Performance und Lifecycle

Mobile (Android, iPhone, iPad), Desktop, Chromium, WebKit und Software-Rendering ohne GPU. Vergleich der Qualitätsstufen anhand tatsächlicher Leistung; realer Gerätetest bleibt Christian vorbehalten, nicht aus Desktop-Viewport ableiten.

Master nur einmal pro benötigter Qualität laden/dekodieren, begrenzte Bild-/Maskencaches, keine permanent neuen Canvas-Instanzen. Bei unveränderten Daten nicht neu berechnen. Statischer Mond braucht keinen dauerhaften 60-FPS-Loop; Redraw bei sichtbarer Veränderung, Größenänderung oder aktiver Animation. Pause bei versteckter Ansicht/Hintergrund, Schließen stoppt Animation, Kontext/GPU-Ressourcen freigeben, HA-Updates dürfen weder Loop noch Speicherverbrauch multiplizieren. prefers-reduced-motion respektieren. Geräte-DPR berücksichtigen, Renderbuffer begrenzen, Cache-Invaliderung bei Qualität/Größe/Parameterwechsel. Dekodierter RAM-Verbrauch separat vom komprimierten WebP messen.

## 13. Eigenständiges Lunar Engine Laboratory

Interaktive Standalone-Entwicklungsdemo mit **derselben tatsächlich in WSP eingesetzten Rendering-Engine**, nicht unabhängige optische Attrappe. Premium-WSP-Farbwelt: dunkles Blau/Anthrazit, dezentes Gold, großes Mond-Canvas ohne verschachtelte Rahmen, kompakte Bedienleiste, responsive. Konzept: oben Umschalter Mondphase/Finsternis, zentral große brillante Mondansicht, darunter Zeitregler und kompakte Qualität/Erdlicht-Steuerung, Details bei Bedarf.

Funktionsumfang:
- Stufenloser Regler gesamter Mondzyklus, Finsternisverlauf.
- Beleuchtungswinkel, Orientierung der hellen Seite.
- Erdlicht ein/aus, Stärke, kontrollierte Schattenhärte.
- Vergleich der Rendering-Verfahren und Alt gegen Neu.
- Normal/High/Extra High.
- Supermond/Mikromond; Nord-/Südhalbkugel.
- Kontrollierbare Animationsgeschwindigkeit, Start/Pause/manueller Zeitschritt.
- Tatsächlich gemessene Renderzeit, Texturgröße, Renderbuffer, Speicherdiagnose soweit messbar.
- Realistische reproduzierbare Presets und klare Kennzeichnung synthetischer Wetter-/Astronomiedaten.
- Bedienung auf Smartphones und Tablets sowie Desktop; keine horizontale Überbreite.
- Die alte Referenz verwendet vorhandene Originale ausschließlich im Labor/Vergleich außerhalb des Installationsruntime, kein erneutes Aufblähen des Pakets.

## 14. Bestandsschutz und Regression

Unverändert erhalten: WSP ohne WR; WSP PRO mit WR; optionale PME-Anbindung und Touch-Guard; Kartenansichten; DWD-Warnungscenter; AIE/Wetterlogik; Sensorzuordnungen; Historie; Benutzerkonfiguration und Storage Keys; bestehende Entitäten; Premium-Design und Rahmen; Logo, Footer, By-C.K.-Signatur; Original-Mondfenster-Augen; Navigation/Rücknavigation; übrige Animationen; HA-Lovelace-Kompatibilität. Kein Redesign der gesamten WeatherStation. Autorenschaft/Lizenz/Branding gemäß AGENTS.md schützen.

Bekannte Mondfenster-Regressionsfälle zwingend prüfen: zurückbleibende dunkle Fläche nach Schließen, falsche Aussparung der Wettereffekte, verlorene Eye-Icons, verzögerte Entfernung von Dialogmasken, weiterlaufende Animationen, keine Änderung der Karten-/Seitenhöhe durch das Mondfenster. Schnelles Öffnen/Schließen, Back/X, geöffnete andere Dialoge, ausbleibende animationend-Events, Reduced Motion, HA-Updates. Originales Eye-Asset unverändert.

## 15. Verbindlicher Prüf- und Abnahmeplan

### A. Mathematik/Geometrie
Neumond, 0,1 %, erstes Viertel, Vollmond, letztes Viertel, zunehmender/abnehmender Mond mit identischem Prozentwert, Kontinuität 0/100 %, 359°→0°, Extrem-/NaN-/fehlende Eingänge, Nord-/Südhalbkugel, bekannte Himmelsrichtungen, Horizont, Rückfall, partielle/totale Finsternis. Phase, Richtung und Orientierung getrennt testen, plausible Flächenanteile nachmessen. Referenzzeiten/UTC und Quellenstatus. Keine willkürliche Glättung realer Ereigniszeiten.

### B. Grafische Tests
Originalmaster vs Vollmond, alle acht alten regulären Phasen und Finsterniszustände vs neu, Alpha, SHA und pixelgenaue Prüfung verlustfreier WebP-Kodierung, bewusstes Resampling explizit unterscheiden. Schattenkante, identische Krater beider Master registrieren, kreisrunde Scheibe, keine aufgehellten transparenten Ränder, keine Sprünge oder Doppelkrater, kein Detailverlust in hellen Bereichen. Mehrere Prototypen vergleichen. Keine Regression durch Qualitätswechsel.

### C. Browser/Interaktion
Mindestens 320, 360, 390, 480, 768, 900, 1024, 1440 CSS-Pixel. Hoch-/Querformat, Panel/Sections, Chromium und WebKit, HA-Card-Kontext sowie separat Standalone-Demo mit tatsächlich ausgelieferten ESM. Mondfenster öffnen/schließen/wiederholt, Qualität, Hauptansicht/Astronomy/Fachkarten, ohne WR und mit simuliertem WR, PME vorhanden/abwesend, WebGL aus/Context Loss falls eingesetzt. Keine Überläufe, fehlenden Bilder, Konsolenfehler, blockierte Touch-/Scroll-Navigation. Simulierte Tests nicht als physische iPad-/Android-Abnahme ausgeben.

### D. Dauerlauf
Mindestens ein dokumentierter mehrstündiger simulierter Langzeitbetrieb, wiederholte vollständige Zyklen und Finsternisanimation, aktive Timer/RAF, Canvas-/GL-Instanzen und Cachegrößen überwachen, kein stetiges RAM-/Cache-Wachstum. Keine ungewollten Netzwerkzugriffe. Reproduzierbare Messwerte (Median und Ausreißer) je Qualitätsstufe. Software-Rendering separat kennzeichnen. Bei Infrastrukturgrenzen tatsächliche Dauer und offenen Test ehrlich dokumentieren.

### E. Paket
Tatsächlich erzeugtes aktuelles Installations-ZIP, nicht GitHub-Source-ZIP, komprimierte und entpackte Bytezahl gegen strikt unter 99.000.000 automatisieren. Native Marketplace-Struktur/ZIP-Einträge prüfen, Runtime-Manifest aktualisieren (Bytezahl und SHA-256), sämtliche Runtime-Referenzen in Paket auflösen, keine unbenutzten Mondgrafiken. DRA-fähige Lieferung für bestehende DEV-Linie. Native Marketplace-Download-, Entpack- und Rollback-Verprobung mit exakten Artefakten sowie HACS separat prüfen, soweit Infrastruktur dies erlaubt; keine Überschreitung freigeben. SHA-256 aller Lieferdateien erzeugen. Keine unnötigen privaten IDs/Konfigurationen veröffentlichen.

## 16. Galerie, visuelle Nachweise

Aus dem final implementierten und versionierten DEV-Stand frisch rendern (keine Zwischenstände, Konzeptbilder nicht als Rendernachweis):
- 8 reguläre Mondphasen und weitere mindestens 16 Zwischenphasen.
- 8 Stadien einer totalen Mondfinsternis und mehrere partielle Finsternisse.
- Sichel mit/ohne Erdlicht, Neigungswinkel, sehr schmale Sichel.
- Vollmond und Blutmond in höchster Qualität.
- Alt gegen Neu und Normal/High/Extra High, direkte Oberflächendetail-Crops.
- Mobile, Tablet, Desktop, echte responsive Ansichten.
- Möglichst 3 kurze Demonstrationsfilme: gesamter Mondzyklus, totale Finsternis mit Eintritt/Austritt, kontinuierliche dynamische Ausrichtung/Beleuchtung.

Galerie beschriften (Version, Commit, Szenario, Phase, Qualitätsstufe, Browser, CSS-Auflösung, simulierter/realer Datenstatus). Keine privaten Screenshots oder nicht autorisierten fremden Bilder öffentlich einstellen. Alle Nachweise reproduzierbar.

## 17. Dokumentation/Lieferung

AGENTS.md, HANDOVER/Dev-Toolkit-Standards beachten. Dokumentation im bestehenden docs/WSP-LUNAR-ENGINE-001/ neben diesem Auftrag:
```
ARCHITEKTUR.md
ASTRONOMISCHE-GRUNDLAGEN.md
RENDERING-VERGLEICH.md
GRAFIKINVENTAR.json
GRAFIKQUALITAET.md
PERFORMANCE.md
SPEICHERBILANZ.md
TESTBERICHT.md
TESTERGEBNISSE.json
LIEFERNACHWEIS.json
BERICHT_CHATGPT.md
galerie/
```
CHANGELOG, HANDOVER, Versionen, Runtime-Manifest, Grafikinventar, ggf. kommentierte Beispiel-YAML und Diagnose aktualisieren. Dokumente klar deutsch, technische Quellen verlinken. Falls konfigurierte Optionen neu hinzukommen, vollständig kommentierte deutsche Beispiel-YAML mit erlaubten Werten, Default, Bedeutung, Fallbacks. Schutz bestehender IDs/Einstellungen.

Liefern: vollständige nächste DEV-Version, verifiziertes DRA-kompatibles Installations-ZIP, tatsächliche interaktive Standalone-Demo, Lunar Engine Laboratory, Browsernachweise/Galerie (Filme soweit möglich), technischer Abschlussbericht, SHA-256, exakter Remote-Commit, nachvollziehbarer Rückfallstand. Vorherigen Stand exakt sichern. Änderungen nachvollziehbar committen und auf WSP-3.9.xx pushen; Remote-HEAD erneut verifizieren. Keine FINAL, kein neuer Entwicklungszweig, keine PROD-/VM-Installation. Falls paralleler Remote-Advance: fremde Arbeit nicht überschreiben, sauber integrieren oder dokumentierten Blocker melden.

## 18. Abschlussbericht an ChatGPT

Unabhängige technische/grafische Bewertung ermöglichen. Beantworte:
1. Exakter DEV-Ausgangsstand/HEAD, Zielversion und Rückfall?
2. Welche Originale ausgewählt, warum, Quelle/Hashes?
3. Native und effektiv nutzbare Auflösung/4×-Nachweis?
4. Welches Rendering-Verfahren und warum? Vergleich aller Prototypen?
5. Mathematische Schattengeometrie und Orientierung?
6. Eclipse-Überblendung und reale vs Demo-Daten?
7. Erdlicht, Libration und Quellenstatus/Fallback?
8. Welche alten Dateien aus Runtime entfernt?
9. Wo Originale unverändert erhalten?
10. Tatsächliche Speicherersparnis und Codec-/Resampling-Unterschiede?
11. ZIP-Größe in Bytes?
12. Entpackte Gesamtgröße in Bytes?
13. Gemessene Performance/Watt-/RAM-Aspekte soweit tatsächlich messbar?
14. Welche Bestandsschutzregressionen geprüft?
15. Tests: exakte Kommandos, Anzahl, Ergebnisse, Artefakte?
16. Bekannte Einschränkungen, divergierende Ergebnisse oder noch offene Gates?
17. Notwendige manuelle Prüfungen VM109/Android/iPhone/iPad?

Trenne eindeutig implementiert, tatsächlich verprobt, simuliert, reale Hardwareabnahme, offen und FUTURE. Abschluss mit Links zu tatsächlichen Artefakten, SHA-256 und eindeutigem Commit, nicht nur behauptete Fertigstellung.

## 19. Nicht Bestandteil

Keine WSP-3.9-FINAL, kein neues FINAL-Release, kein Umbau von WR/GR/PME, keine Einführung des allgemeinen In-App-Grafik-Updaters. Der zukünftige Premium Graphics Manager soll bei sauber getrennter, versionierbarer Grafikverwaltung berücksichtigt werden. Grundlegende Lunar Engine muss ohne zusätzliche Downloads offline funktionieren.

## 20. Abschlussziel

Wir möchten unseren Mond nicht vereinfachen, um Speicherplatz zu sparen. Wir möchten ihn durch intelligente moderne Rendering-Architektur **hochwertiger, dynamischer, detailreicher und zugleich ressourcenschonender** gestalten. Oberfläche stets brillant, Phasen durch dynamische Beleuchtung statt Wechsel statischer Bilder. Blutmond genauso hochwertig.

**Nutze die verfügbaren Ressourcen vollumfänglich. Investiere in Prototypen, Vergleiche, grafisches Feintuning und belastbare Verprobung. Arbeite selbstständig bis zur vollständigen dokumentierten und synchronisierten DEV-Bereitstellung. Keine FINAL-Freigabe. Die abschließende Geräteabnahme erfolgt durch Christian.**

ENDE DES MASTER PROMPTS.
