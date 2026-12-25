# WSP 3.8.61 DEV · Wetter-Meldungen als zentraler Warnungsbereich
Christian Köhler, ursprünglicher Schöpfer und Projektgründer.

Stand 25.12.2026 · Basis c3acc7ac381d48b7608dac489828422367e3ac74 (3.8.60 DEV).
Ausschließlich Weather Station Premium; WeatherRouter, finale Zweige und PME bleiben unverändert.

## Auftrag / Umsetzung
- Die zusätzliche Warnungsleiste im Header und ihre Premium-Großkacheln sind entfernt. Der bestehende Wetter-Meldungen-Knopf darunter ist die einzige globale Warnungsanzeige.
- Aktive amtliche Warnungen (Standort, Umgebung jeweils explizit) stehen zuerst im aufklappbaren Bereich. Jede amtliche Meldungs-ID bleibt erhalten; unbekannte Ereignistypen werden nicht verworfen. Amtliche Stufe färbt den kompakten Knopf; unbekannte Stufe wird nicht erfunden. Messhinweise werden getrennt gezählt und nie als amtliche Warnung beschriftet. Veraltete Warnmeldungen tragen einen Hinweis auf den letzten bekannten Stand.
- Keine AIE-Möglichkeitsplaketten; die AIE-Evidenz, meteorologische Auswertung und Prognosen bleiben erhalten. Keine Förderung von Indizien zu beobachteten Gefahren. Neue reine Möglichkeits-Gefahrenmeldungen erscheinen nicht im globalen Journal. Aktuelle Ereignisse werden nicht nochmals als gleichartige Journalzeile wiederholt.
- Beim Öffnen bleibt die Warnungsanzahl unabhängig vom Gelesen-Status bestehen. Bei normalen Aktualisierungen bleiben die Aufklappung und der Kartenplatz bestehen. Amtliche Zeilen führen mit konkreter Meldungs-ID in das bestehende Warnungscenter. Quellenstatus bleibt dort und über einen Link im Dropdown erreichbar; ein leerer Journalstand ist keine Entwarnung.
- Wetter-Meldungen stehen bei erkanntem PRO auch in einer ausdrücklich gewählten Standardansicht zur Verfügung. Kein neuer Quellenabruf in dieser Ansicht; ohne WR normales WSP-Verhalten.
- Keine neuen Rastergrafiken, keine Änderung an Original-, Mond- oder AIE-Assets. Vorhandene Premium-Grafiken im Warnungscenter bleiben erhalten. Keine neue YAML-Option.
- DRA: Versionsmarker, Browser-Einstieg, Modul-Cache-Version, Source/Runtime-Kopien und Runtime-Manifest aktualisiert. Nicht geänderte Assets und sonstige Runtime-Dateien bleiben im ursprünglichen Git-Baum.

## QA (lokal, synthetisch)
74/74 gezielte JS-Tests bestanden:
`node --test frontend/tests/test-wsp3861-message-center.mjs frontend/tests/test-dwd-005-messages.mjs frontend/tests/test-hazards.mjs frontend/tests/test-dwd-004-warning-status.mjs frontend/tests/test-v3813-dwd-warnings.mjs frontend/tests/test-warning-center.mjs`.
Syntaxprüfung der vorhandenen aktuellen JS-Module bestanden. Neue Prüfungen: Nebelindiz/Prognose, mehrere amtliche IDs, unbekanntes Ereignis, regional/örtlich, abgelaufen, stale, Messhinweis, Escape, Quellenstatus, aufklappen/lesen/aktualisieren/minimieren. Letzter Test nutzt DOM-Stubs, keinen echten Browser.

**Offen / nicht als bestanden behauptet:** Chromium ist hier nicht installiert (System-Wrapper verweist auf fehlende Browser-Binärdatei). Git-Checkout scheitert an TLS-Zertifikatskette; aktuelle Textdateien wurden über den GitHub-Connector exakt vom Basiscommit eingelesen. Vollständiges Installations-ZIP, portable Einzel-HTML-Datei mit vollständigen Grafiken und echte Browser-Screenshots konnten nicht erstellt werden. Kein CI, keine VM109-/VM101-Installation. Gezielte echte Browser- und Geräteabnahme bleibt offen. Der DEV-Git-Baum ist der DRA-Kandidat, nicht ein freigegebener FINAL-Stand.

## Manuelle Abnahme
1. Nebelindiz in AIE: keine gesonderte Möglichkeitszeile.
2. Aktive Warnung: Wetter-Meldungen farblich hervorgehoben, Anzahl auch nach Lesen und Minimieren sichtbar.
3. Mehrere lokale/regionale Warnungen: einzeln aufklappbar, genaue Meldung öffnet sich im Warnungscenter.
4. Keine Warnung / eingeschränkte Quelle: keine zusätzliche Kopfzeile; Quellenstatus über Warnungscenter erreichbar.
5. Mobile 360–390 px, Tablet, Desktop; Warnungszeile und Dropdown bleiben im sichtbaren Kartenfluss; vorhandener DWD-Kartenplatz und PRO/Standard-Wechsel.
6. WR abwesend: Standardkarte unverändert. Keine Änderung der DWD-Abdeckungsberechnung.
Rückfall: WSP 3.8.60, c3acc7ac381d48b7608dac489828422367e3ac74. STOPP zur manuellen DEV-Abnahme; kein FINAL.
