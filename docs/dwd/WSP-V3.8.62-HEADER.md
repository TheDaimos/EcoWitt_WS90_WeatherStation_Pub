# Weather Station Premium 3.8.62 DEV-Kandidat · saisonaler Header
Christian Köhler, ursprünglicher Schöpfer und Projektgründer.
25.12.2026 · Basis 3.8.61 / bb6b4c089c45e442c050118bc91225b576f4c00f.

Nutzerwunsch: „Ho ho ho“ und Wetterzustände näher an die tanzende Uhr heranrücken, ohne Uhr, Kopfzeile oder weitere Bedienelemente umzubauen. Bei sichtbarer Uhr und einem kurzen (maximal 16 Zeichen), nicht warnenden Spruch wird in der zweizeiligen Ansicht bei Kartenbreiten 320–759 CSS-Pixel der Wetterbereich mit margin-top:-18px im Layout nach oben gezogen. Damit rücken auch die darunterliegenden Wetter-Meldungen und Messinstrumente nach oben, ohne die Uhr zu verkleinern oder zu verschieben. Lange Sprüche, Warntexte, versteckte Uhr, ausgeblendete AIE und einzeiliger Desktop-Header bleiben unverändert. Kein Eingriff in Animationen, Touchziele, Grafiken, AIE-Logik oder WetterRouter. Keine neue Konfigurationsoption.

74 gezielte JS-Tests (vorherige Warnungs-/Meldungsregression) bestanden; Syntax der geänderten Module geprüft. Die CSS-Geometrie ist nicht in einem echten Browser vermessen: Chromium-Binärdatei fehlt in der Umgebung. Aus diesem Grund auch kein neuer Browser-Screenshot und kein vollständiges Installations-ZIP; DEV-Git-Baum mit synchronisierten Versionsmarkern und Runtime-Manifest. Keine Installation oder Neustart.
Manuelle Abnahme: 320/360/390/600/768 CSS-Pixel, kurzer Weihnachtsspruch, sonstiger langer Spruch und Warntext, Uhr aktiv/inaktiv, alle vier Icon-Größen, keine Überdeckung von Uhr, Text oder Wetter-Icons, unveränderte Touchbedienung und DWD-Meldungsdrop-down.
STOPP zur DEV-Abnahme auf VM109. Keine FINAL-/PROD-Änderungen.
