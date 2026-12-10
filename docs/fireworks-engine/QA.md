# Abnahmematrix — Fireworks Simulation Engine
Stand: alle Tests OFFEN, keine Engine implementiert und keine Geräteabnahme. Sollkriterien, keine Messergebnisse.
| ID | Test | Abnahme |
|---|---|---|
| V01 | Aufstieg | kontinuierliche variable Bewegung, echter alternder Trail |
| V02 | Explosion | lokal begrenztes Licht, individuelle 3D-Sterne, kein Vollbildblitz |
| V03 | Peony/Chrysanthemum | Unterschiede ohne Farbe sichtbar |
| V04 | Willow/Brocade/Kamuro | unterschiedliche Dichte, Fäden, Fall- und Glühcharakter |
| V05 | Palm/Horsetail | Stamm und wenige Äste vs abwärts gerichteter Vorhang |
| V06 | Pistil/Saturn | unabhängige Schichten und perspektivische Ringprojektion |
| V07 | Crossette/Dragon Eggs | Sekundärpartikel entstehen am aktuellen Elternort genau einmal |
| V08 | Farben | Goldnuancen, Silber, Blau, Farbwechsel individuell, keine Weißfläche |
| V09 | Trail | zeitgestempelte Punkte, nicht starr; feine Kerne, weiches Fade |
| V10 | Restfunken | individuelle Lebensdauer; kein plötzliches Gesamtlöschen |
| V11 | Rauch | weich, Drift, Ausdehnung, Abklingen; neue Sterne beleuchten alten Rauch |
| P01 | Windstille | symmetrische Referenz, vertikaler Nachlauf |
| P02 | Wind links/rechts | spiegelbildliche Drift bei gleichen Seeds |
| P03 | Richtung N/E/S/W | meteorologische Herkunft korrekt projiziert |
| P04 | Böen | kohärente Änderung, keine Sprünge |
| P05 | Trägheit | Primärsterne initial stabil, kleine Funken/Rauch stärker verdriftet |
| P06 | FPS 30/60/120 | gleiche Show-Ereignisse und vergleichbare Positionen bei gleicher Sim-Zeit |
| P07 | ungültige Daten | neutraler Fallback mit Diagnose, kein vorgetäuschter Messwert |
| P08 | Determinismus | gleicher Seed/Eingaben reproduzierbar, Qualität verändert keine Show-Zeitachse |
| S01 | Shows | alle 7 Programme separat auswählbar |
| S02 | 90s Grand Show | Auftakt, Farbspiel, Ruhephase, Verdichtung, Finale, natürlicher Nachlauf |
| S03 | Bombardement | unterscheidbare Zentren und Ebenen, keine strukturlos weiße Fläche |
| S04 | Ambient | lange Pausen, keine permanente Salve |
| S05 | Kalender | lokale Zeitzone, Jahreswechsel, Reload ohne doppelte Hauptshow |
| L01 | Pause/Resume | kein Catch-up-Burst, definierte Sim-Zeit |
| L02 | Stop/Restart | keine alten Timer oder doppelten Loops |
| L03 | Ansicht/Detach | Ressourcen freigegeben, keine unsichtbaren Event-Blocker |
| L04 | Resize/Rotation/DPR | keine Verzerrung, stabiler Ausschnitt |
| L05 | Hintergrund-Tab | suspendiert, kein unkontrolliertes Nachholen |
| L06 | Vorschau/Live | nicht zwei identische Engines parallel |
| L07 | Wiederholung | Speicher nach Warm-up stabil über mindestens 10 Zyklen, Poolgrenzen eingehalten |
| L08 | WebGL context lost | kontrollierter Fallback, keine dauerhaft leere Oberfläche |
| I01 | Compositor | transparent, Z-Reihenfolge, pointer-events:none |
| I02 | Mondfenster | vorhandene Aussparungen korrekt; kein schwarzes Rechteck nach Schließen |
| I03 | Bestand | AIE, Wetterglas, Layout, Icons, Menüs, Instrumente, Karussell unverändert |
| A01 | Reduzierte Bewegung | prefers-reduced-motion respektiert, manuell komplett abschaltbar |
| A02 | Licht | Strobe abschaltbar, reduzierte Blitzintensität, keine großflächige schnelle Blitzfolge |
| D01 | Desktop | reale Messung Frame-Time p50/p95/p99 und Peak-Particles |
| D02 | iPad Safari/HA | echte Geräteabnahme, besonders Finale/Clipping/Rotation |
| D03 | Android HA | echte Geräteabnahme mit Qualitäts-Fallback |
| D04 | Adaptive Qualität | Hysterese, kein Flapping; Kernformen bleiben erkennbar |
| D05 | Energie | CPU/GPU/Memory bei Idle/Ambient/Finale dokumentieren, keine Garantie ohne Messung |

Testprotokoll je Lauf: Commit, Engine-Version, Datum, Seed, Show, Qualität, Wind, Viewport/DPR, Browser/Gerät, Testart (unit / simuliert / echtes HA-Gerät), Ergebnis, Messdaten, Screenshot/Video und offene Befunde. 
Performance-Ziel: 60 FPS auf geeigneten Geräten (16,7 ms Framebudget), stabiler 30-FPS-Modus (33,3 ms). Separate Messung Idle, Einzelprofil und Finale; keine garantierten Werte ohne Messung. Regression-Gate vor Integration. Keine Freigabe, solange kritische Lifecycle-, Clipping-, Bedien- oder Bestandsregression offen.
