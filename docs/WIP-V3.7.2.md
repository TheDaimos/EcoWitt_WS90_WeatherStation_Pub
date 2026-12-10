# WIP V3.7.2 Sprachsystem (Stand 2026-12-10 11:50, Claude) – NICHT ausgeliefert
Grundlage: Doc "WSP V3.7 – Wetterzustände menschlich benennen" (https://claude.ai/artifact/2dKZfC6p7dL1iVNaCrGY45).
Erledigt: frontend/weather-words.js (Begriffe, Stufen, Tageswürfel, Kurzform/fitNames, Warnungen, Lichtphase, Anlässe, Feiertage, Schalter);
aie.js verdrahtet (liveLabel, Buttons, fitNames, Einstellung "Lockere Sprüche", Gewichte, Erklärungen); glass-window.js syncSolarPhase (Astronomie);
Katalog/AIE-settings: summer_day, muggy, gusty, uv_high; engine.extra_states + HIDES; HA-Test test_v372 (18 grün); Gate erlaubt weather-words.js; /tmp/v350/sync.py ergänzt.
Offen: mkpairs+Gate-Check, Demo prüfen, test-v370-layout (Paar jetzt 3 Einträge), neue Browser-Tests, Bump 3.7.2, CHANGELOG/HANDOFF, Demo-Bilder an Christian, Push develop/v3.7 nach Freigabe.
