# DWD-006 — PRO-Modus und Ansichtstausch
Status: QUEUED (angelegt 2026-12-17, Entscheidung von Christian Köhler). Bearbeiter offen. Nach Realabnahme von DWD-001/DWD-004 beginnen; Rahmen für DWD-005. Keine Release-, FINAL- oder PROD-Freigabe.

## Grundlage
`docs/dwd/ENTSCHEIDUNGEN-V3.8.md` §6.1–6.7 (Branch `review/v3.8-dwd-konzept`). DWD ausschließlich über WeatherRouter; ohne WR arbeitet WSP unverändert mit allem Bestehenden.

## Umfang
1. **PRO-Modus:** Wird ein kompatibler, betriebsbereiter WeatherRouter mit mindestens einer nutzbaren Capability erkannt, wechselt WSP in den PRO-Modus. PRO-Stempel im Kopf nach `MASTER-HANDOFF-DWD.md` §10.7 (Zustandslogik, Entprellung, keine Anzeige nur wegen installierter Integration). Produktname bleibt „Weather Station Premium“ (AGENTS.md); PRO ist ein Statusmerkmal, keine Edition.
2. **Ansichtstausch:** Im PRO-Modus werden die Standardansichten vorrangig durch ihre DWD-Gegenstücke ersetzt (z. B. `master` → `master_dwd`). Fällt WR weg: automatischer Rückfall auf das Standard-Gegenstück, keine veralteten PRO-Daten.
3. **Umschalter „DWD / Standard“:** In jeder DWD-Ansicht mit Standard-Gegenstück; wechselt direkt in dieselbe Ansicht ohne DWD-Inhalte und zurück. Wahl pro Ansicht gemerkt. „DWD · Wetterübersicht“ hat keinen Umschalter. **Nur im PRO-Modus sichtbar; ohne erkannten WR kein Umschalter.** Position: Vorschlag klein neben dem Ansichtstitel im Stil von Chevron/Info-i, ohne zusätzliche Zeile; endgültig nach Vorschau.
4. **Standort-ID:** An den Stellen, die für den Ansichtstausch und die DWD-Abfragen ohnehin angefasst werden, den Standort als Parameter durchreichen statt fest „HA-Bezugsstandort“ (§6.7); heute nur `home`, keine sichtbare Änderung.
5. **Menüfilterung (späterer Schritt, nicht Teil der ersten Lieferung):** Im PRO-Modus zeigt das Menü nur die DWD-Ansichten, ohne WR nur die Standardansichten. Während der Entwicklung bleiben alle Ansichten sichtbar.

## Nicht Teil
Kein Opt-in-Pop-up (§6.5 entfällt). Keine neuen Datenabrufe, keine Änderung an WR, AIE, Effekten oder Originalansichten. Kein Meldungsfenster/Beobachtungsraum (DWD-005).

## Abnahme
Designvorschau (PRO-Stempel, Umschalterposition) mit simulierten, gekennzeichneten Daten auf 390 px und Desktop vor der Umsetzung. Gezielte Tests: WR erkannt/nicht erkannt/Ausfall, Tausch und Rückfall, Umschalter-Merken pro Ansicht, kein Umschalter ohne WR, bestehende Ansichtsidentitäten unverändert. Realabnahme auf HA DEV (VM109) durch Christian.
