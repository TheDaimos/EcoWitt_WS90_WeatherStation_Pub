# Weather Station Premium — Entwicklungsübergabe · DWD-Pilot
Stand: 2026-12-17. Verantwortlich für Anforderungen und Abnahme: Christian Köhler (Urheber); technische Bearbeitung des ersten Auftrags: Claude (übernommen von Codex am 2026-12-17).
Basis: develop/v3.8, V3.8.16 DEV, Commit 1dee88aa627882f1ba228f64d1c5a49c16e2450e.
Arbeitszweig: feature/v3.8-dwd-view-pilot. Separater, jederzeit verwerfbarer Pilot; keine DRA- oder Release-Promotion vor Abnahme. Aktuell nur Auftragsdokumentation, noch keine Runtime-Änderung.

## Aufgaben
| ID | Auftrag | Status | Zuständig |
|---|---|---|---|
| DWD-001 | [DWD · Wetterübersicht](tasks/DWD-001-Wetteruebersicht.md) | IN_PROGRESS | Claude |
| DWD-002 | [DWD · Prognose](tasks/DWD-002-003-Folgeaufgaben.md) | QUEUED – erst nach Abnahme 001 | offen |
| DWD-003 | [DWD · Straßenwetter](tasks/DWD-002-003-Folgeaufgaben.md) | QUEUED – erst nach Abnahme 001 | offen |

## Arbeitsregeln (Pilot)
- AGENTS.md und die unmittelbar relevanten Design- und V3.8-Dokumente lesen; keine Repository-Gesamtanalyse. Die V3.8-Regeln und alle Schutzmechanismen gelten unverändert.
- Remote-HEAD von Pilotzweig und develop/v3.8 vor Beginn prüfen. Neue relevante DEV-Änderungen konfliktfrei übernehmen oder Konflikt melden; keine fremden Änderungen überschreiben, kein Force-Push. Genau einen Bearbeiter pro Aufgabe, den Status vor Start auf IN_PROGRESS ändern und sichern.
- Bestehende acht Originalansichten und die acht DWD-Kopien, Einstellungen, Assets, AIE und lokale Messwerte unverändert erhalten. Keine Eingriffe in WR, V3.7, FINAL/main, PROD. Kein direkter DWD-Netzabruf.
- Budgetschonend: bestehende Bausteine verwenden, gezielte Tests nur für geändertes Verhalten; keine Gesamtregression, keine privaten Actions ohne Freigabe. Schutzgates nicht umgehen. Vorschau als Zwischenabnahme, keine vorzeitige installierbare Release-Version.
- Nach jedem sinnvollen Teilstand (spätestens ca. 10–15 Minuten, sofern möglich) speichern, Diff prüfen, committen und auf den separaten Pilotzweig pushen; Remote-HEAD verifizieren. Keine künstlichen Gesamtbuilds je Checkpoint. WIP klar markieren.
- Diese Datei fortlaufend um Status, tatsächlichen Commit (vorangegangener Quellcommit, kein selbstreferenzieller Hash), geänderte Module, Tests, Vorschaupfade, offene Fragen und konkreten nächsten Schritt ergänzen. Bei Unterbrechung kann Claude oder ChatGPT am letzten gesicherten Stand übernehmen. Keine Zugangsdaten, privaten Entitäten, Standorte oder privaten Screenshots in diesem öffentlichen Repository.
- Rückfragen hier mit Datum, Bearbeiter, konkreter Frage und Lösungsvorschlag hinterlegen. Entscheidungen in derselben Datei dokumentieren. Keine parallelen Änderungen am gleichen Auftrag.
- Nach DWD-001 echten interaktiven Vorschau-Build und aussagekräftige Browserbilder (mit simulierten, gekennzeichneten Daten) sichern, Status REVIEW setzen und STOPP. ChatGPT und Betreiber nehmen Design und Verhalten ab. Bei Ablehnung: gezielte Überarbeitung oder alternative Implementierung aus der unveränderten Basis auf separatem Zweig; bisherigen Versuch als Rückfall erhalten.
- Erst nach ausdrücklicher Abnahme die geeigneten Änderungen nach develop/v3.8 übernehmen, freie DEV-Identität prüfen und die projektüblichen DRA-Artefakte/Prüfungen liefern. Keine Installation oder Neustarts ohne Betreiber.

## Letzter Arbeitsstand
2026-12-17 · Claude: DWD-001 übernommen (Auftrag von Christian, abgestimmt mit ChatGPT). Basis geprüft: Pilotzweig 7a5e2a8 enthält develop/v3.8 1dee88a (V3.8.16 DEV) vollständig; keine neueren DEV-Änderungen. Noch keine Runtime-Änderung. Nächster Schritt: relevante Ansichts-/WR-Module lesen, dann Ansicht umsetzen.

## Rückfragen und Entscheidungen
- Entscheidung: Pilotansicht zusätzlich zu allen bestehenden Ansichten; kein Ersatz des Bestands.
- Entscheidung: DWD-002/003 zunächst nur als Warteschlange.
