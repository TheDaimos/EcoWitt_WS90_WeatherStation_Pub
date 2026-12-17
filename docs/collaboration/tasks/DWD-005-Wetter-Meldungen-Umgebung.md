# DWD-005 — Wetter-Meldungen, Umgebung, Annäherung und Radar-Kartenebene
Status: QUEUED (angelegt 2026-12-17, Wunsch von Christian Köhler). Bearbeiter offen. Erst nach Abnahme von DWD-001/DWD-004 beginnen; jede Stufe einzeln freigeben. Planungsauftrag, keine Umsetzungs-, Vertrags- oder Releasefreigabe.

## Grundlagen
- Architektur und PRO-Modus: `docs/dwd/ENTSCHEIDUNGEN-V3.8.md` §6 (Branch `review/v3.8-dwd-konzept`). Alle Daten ausschließlich über WeatherRouter (Consumer V1), kein direkter DWD-Abruf, keine eigene Radarimplementierung in WSP. Ohne WR: keine dieser Funktionen, WSP unverändert.
- Fachliche Planung: `docs/dwd/MASTER-HANDOFF-DWD.md` §8.4 A–D (Rain Approach, Nebel, Frost/Straße/Eis, Schnee), §10.2/10.5/10.6 (DWD-Karte, Verwaltungsgrenzen, Bronzefarben), §10.8 (räumliche Wetterintelligenz/Nowcasting), §10.9 (Radar-Bodenmessdaten-Fusion).
- Darstellung nur in DWD-Ansichten (PRO-Modus).

## Ziel
Die Wetterentwicklung im Umkreis von etwa 30–50 km um den HA-Standort sichtbar machen, z. B. „Gewitter 24 km Südwest“, „Regen an Messstelle 12 km West (letzte 10 min)“, später „Regen in ca. 15–25 min erwartet“ oder „Schneefall 8 km Nord, zieht vorbei“.

## Stufen
1. **Meldungsfenster „Wetter-Meldungen“ + Gewitter.** Ein- und ausblendbares Fenster in den DWD-Ansichten, Knopf im Kopf im Premium-Stil mit Zähler neuer Meldungen, Zustand gemerkt. Verlauf mit neuester Meldung oben: Uhrzeit, Symbol, kurze Aussage, Quellenzeile. Erste Quelle: vorhandene WR-Capabilities `weather.lightning.observed.nearest_distance`, `.nearest_azimuth`, `.events` (Entfernung, Richtung, Annäherung, Abzug). Beobachtete Blitze getrennt von amtlicher Gewitterwarnung.
2. **Radar als Kartenebene.** DWD-Karte nach §10.2 (helle Basiskarte, Standortmarker, Umkreisringe 30/50 km, Bronze-/Goldgrenzen nach §10.5/10.6) mit WR-Niederschlagsebene (`weather.precipitation.layer` bzw. `weather.radar.precipitation`) und Blitzereignissen. Rein visuelle Ebene: keine Zahlen, Ankünfte oder Meldungen aus Kachelpixeln ableiten. Datenzeit/Quelle/Abdeckung sichtbar; GewitterRadar als technische Referenz, keine GR-Dateien ändern oder ungeprüft kopieren; Rendern/Abruf bei geschlossener Ansicht pausieren.
3. **Stationsring 30–50 km.** Meldungen aus DWD-Bodenstationen im Umkreis (CDC-Niederschlag, Wind, Temperatur) als reine Beobachtung mit Messstelle, Entfernung, Richtung, Messintervall und Alter. Voraussetzung: entsprechende WR-Capability (WR-Phase 2a.3 / §10.9); fehlt sie, nicht in WSP nachbauen.
4. **Annäherung und Vorbeiziehen.** „nahend / voraussichtlich treffend / vorbeiziehend / abziehend / nicht bewertbar“ mit Zeitfenstern statt minutengenauem Countdown. Voraussetzung: numerische Radar-/Nowcastdaten und Bewegung aus WR sowie Validierung gegen WS90 und Radar (Ankunfts-/Endzeitfehler, Fehlalarme, Vorbeiziehen). Bodenwind allein ist kein Zugweg.
5. **Optional:** HA-Ereignis bzw. Push-Benachrichtigung, eigener Schritt nach gesonderter Freigabe.

## Regeln für Meldungen
- Drei Arten klar unterscheidbar (Symbol/Farbe/Text): Beobachtung, amtliche Warnung, Prognose. Prognosen nie als Messung, fremde Messstelle nie als lokale Messung.
- Neue Meldung nur bei echter Änderung: neues Ereignis, Entfernungsstufe überschritten (z. B. 30 → 20 → 10 km), Richtungswechsel, Ende. Hysterese gegen Pendeln an Grenzen; Ablauf alter Meldungen nach einigen Stunden.
- WSP-Sprachregeln (`frontend/weather-words.js`, Konzept §7.3); „zieht vorbei“ und Ankunftszeiten nur mit belegter räumlicher Evidenz, sonst „nicht bewertbar“. Amtliche Warntexte unverändert.
- Erste Ausbaustufe: Verlauf in der Kartensitzung. Geräteübergreifende/persistente Meldungen später im Integrations-Backend, keine Wetterdaten in LocalStorage.
- Keine Koordinaten, Rohpayloads oder privaten Daten in Exporten oder diesem Repository.

## Mehrfachstandorte berücksichtigen
Weitere Standorte (Heimatort, Handy, andere Orte) folgen später, siehe `docs/dwd/ENTSCHEIDUNGEN-V3.8.md` §6.7. Schon jetzt: Meldungen, Sitzungen, Kartenmarker und Abfragen je Standort-ID führen (heute nur `home`); Meldungen tragen intern die Standort-ID, damit später der Ortsname angezeigt werden kann. Umkreis und Entfernungsstufen beziehen sich auf den jeweiligen Standort. Diagnoseexport mit Auswahlfeld „Standortdaten an/aus“ (Standard aus); Standortdaten nie im Repository.

## Abnahme je Stufe
Designvorschau mit simulierten, gekennzeichneten Daten (Mobil 390 px und Desktop), gezielte Tests für geändertes Verhalten, ohne WR keine Abrufe und keine Anzeige. Realabnahme auf HA DEV (VM109) durch Christian.
