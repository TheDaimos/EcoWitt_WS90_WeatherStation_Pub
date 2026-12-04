# Atmospheric Intelligence Engine (AIE) · Zustandskatalog V2.3.1 DEV

Der Hauptzustand ist der erste erlaubte und bestätigte Kandidat in der nachstehenden Priorität. Weitere Kandidaten bleiben in `nebenzustaende`; der Header zeigt die beiden höchstpriorisierten Neben-Zustände. Die Zustandsbezeichnungen sind absichtlich qualifiziert, wenn keine direkte Messung möglich ist. Keine Prozentwahrscheinlichkeiten.

## Hauptzustände, Reihenfolge und Auswertungsregeln

| Schlüssel | Anzeige | Kategorie | Regel (Normalprofil; nur bei gültigen Daten) |
|---|---|---|---|
| `thunderstorm` | Gewitter im Radius | Externe Blitzmeldung | Neuer validierter Zähleranstieg mit zeitnaher Entfernung ≤ konfigurierter Radius; Nachlauf ab letzter relevanter Meldung. Keine Aussage über lokalen Regen. |
| `freezing_rain_possible` | Gefrierender Regen möglich | Indiz | Validierte jüngste Zählerzunahme, −2 bis +1 °C und Feuchtesignal; Niederschlagsphase/Oberfläche unbekannt |
| `heavy_rain` | Starker Niederschlag | Zählerauswertung | Jüngste Zunahme und ca. 15-min-Hochrechnung ≥10 mm/h |
| `storm` | Sturm | Windmittel | 10-min-Stichprobenmittel ≥75 km/h |
| `storm_gust` | Sturmböen | Messwert | Aktuelle oder in 10-min-Stichproben beobachtete Böe ≥75 km/h |
| `ice` | Glättepotenzial | Indiz | Luft ≤2 °C und Feuchtesignal, jüngster Niederschlag oder hohe RH/Taupunktnähe |
| `snow_possible` | Schneefall möglich | Indiz | Jüngste Zählerzunahme, Feuchttemperatur ≤0 °C und Lufttemperatur ≤2 °C |
| `sleet_possible` | Schneeregen möglich | Indiz | Jüngste Zählerzunahme, Feuchttemperatur >0 bis 2 °C und Lufttemperatur ≤4 °C |
| `precip_recent` | Niederschlag zuletzt gemessen | Zählerauswertung | Jüngste messbare Zunahme, aber 15-min-Intensität noch nicht verfügbar |
| `moderate_rain` | Mäßiger Niederschlag | Zählerauswertung | Jüngste Zunahme, Intensität ≥2,5 und <10 mm/h |
| `drizzle_possible` | Nieselregen möglich | Indiz | Feuchtesignal und sehr geringe gemessene Intensität ≤0,5 mm/h |
| `light_rain` | Leichter Niederschlag | Zählerauswertung | Jüngste Zunahme und Intensität <2,5 mm/h; kann zugleich Nieselindiz sein |
| `fog_possible` | Nebelverdacht | Indiz | RH ≥95 %, Taupunktabstand ≤1 K, Wind ≤5 km/h über ca. 10 min; Hysterese und Ausschaltverzögerung |
| `mist_possible` | Dunstpotenzial | Indiz | RH ≥90 %, Abstand ≤2 K, Windmittel ≤10 km/h, kein aktiver Nebelverdacht |
| `hoarfrost_possible` | Reifpotenzial | Indiz | Luft ≤2 °C, Taupunkt ≤0 °C, RH ≥90 %, Windmittel ≤5 km/h, kein gemessener jüngster Niederschlag |
| `severe_frost` | Starker Luftfrost | Temperatur | ≤−10 °C |
| `frost` | Luftfrost | Temperatur | <0 °C oberhalb −10 °C |
| `dew_possible` | Tau wahrscheinlich | Indiz | Feuchtesignal, kein validierter jüngster Niederschlag, RH ≥95 %, Abstand ≤1 K; Hysterese bis RH ≥93 % / Abstand ≤1,5 K; nach 3 min bestätigt, auch ohne fertige Wind-/Regenfenster; Nieselregen nicht ausgeschlossen |
| `wet_unknown` | Feuchtesignal – Ursache offen | Binärsignal | Feuchtesignal aktiv, kein gemessener jüngster Niederschlag und Tau-Kriterien nicht erfüllt oder Daten fehlen |
| `stormy` | Stürmisch | Windmittel | 62 bis <75 km/h |
| `windy` | Windig | Windmittel | 29 bis <62 km/h |
| `extreme_heat` | Starke Hitze | Temperatur | ≥35 °C (Hitzegrenze +5 K) |
| `heat` | Hitze | Temperatur | ≥30 °C und <35 °C |
| `dark` | Lokale Dunkelheit | Lokale Lichtmessung + Astronomie | Sonne <0°, Lux ≤10 und UV ≤0,1 über 2 min; Austritt ab 30 lx mit Bestätigung; unabhängig von Dämmerung |
| `low_sun` | Tiefer Sonnenstand | Astronomie | Sonnenhöhe 0…10°; keine astronomische Dämmerung und keine Wolkenmessung |
| `night` | Nacht | Astronomisch | Sonnenhöhe <−6°; keine Aussage über Bewölkung |
| `twilight` | Bürgerliche Dämmerung | Astronomie | Sonnenhöhe −6° bis unter 0°; lokale Dunkelheit bleibt separat |
| `partly_cloudy_possible` | Wechselnd / aufgelockert möglich | Indiz | 15-min-Lichtindex-Schwankung ≥0,45 (vor den übrigen Helligkeitsregeln) oder mittlerer Index |
| `sunny_possible` | Sonnig wahrscheinlich | Indiz | Sonnenhöhe >10°, 15-min-Lichtindex ≥0,65 ohne starke Schwankung |
| `overcast_possible` | Bedeckt wahrscheinlich | Indiz | Sonnenhöhe >10°, Lichtindex ≤0,25 ohne starke Schwankung |
| `calm` | Windstill | Windmittel | <1 km/h |
| `cold` | Kalt | Temperatur | 0 bis 5 °C |

Zusätzliche technische Zustände: `disabled` = AIE pausiert; `unknown` = Wetterlage offen (kein ausreichend belegter erlaubter Kandidat); `unavailable` = HA-Entität fehlt bzw. nicht verfügbar. Die UI kennzeichnet eingeschränkte oder unzureichende Daten gesondert.

## Messfenster und Bewertung

Die Zustände werden aus lokalen WS90-Messwerten abgeleitet. Windgeschwindigkeit, Temperatur und Zählerdifferenz sind messwertbasiert; die Intensität wird aus einer zeitlichen Stichprobe geschätzt. Windmittel ist ein Mittel der Minutenstichproben, keine zertifizierte 10-min-Dauerwindmessung nach WMO. Zählerzunahme ≥0,05 mm dient als numerische Toleranz bei der nominalen 0,1-mm-Auflösung. Die 2,5- und 10-mm/h-Grenzen sind einstellbare AIE-Klassen, keine amtlichen Starkregenwarnkriterien. Luftdrucktrend und UV werden als Analysewerte angezeigt, ohne automatisch Gewitter, Wetterfronten oder Bewölkung zu behaupten.

**Lichtindex**: Messwert lx geteilt durch `120000 × sin(Sonnenhöhe)` für Sonnenhöhe >10°, anschließend ca. 15-min-Mittel. Dies ist eine grobe Referenz, kein physikalisch kalibriertes Klarhimmelmodell. Lokale Verschattung, Bewölkung, Sensorabweichungen, Jahreszeit und Verschmutzung können den Index verändern. Es kann bei niedriger Sonne, fehlender Historie oder schlechten Daten kein Helligkeitszustand abgeleitet werden. Sonnenhöhe stammt aus HA `sun.sun`.

**Feuchttemperatur:** Stull-Näherung für −20 bis +50 °C und 5–99 % RH (bei 100 % RH entspricht sie der Lufttemperatur). Sie beschreibt eine thermodynamische Näherung am Messort, nicht das vollständige vertikale Temperaturprofil. Schneefall, Schneeregen und gefrierender Regen können nicht eindeutig unterschieden werden. Ein WS90-Niederschlagssensor erfasst Schnee möglicherweise nicht zuverlässig. Die Zustände sind folglich nur Indizien, keine zuverlässigen Detektoren.

## Parameterprofile

| Schlüssel | Gering | Normal | Hoch | Bedeutung |
|---|---:|---:|---:|---|
| `rh` | 97 | 95 | 93 | Nebel-Mindestfeuchte % |
| `td` | 0,7 | 1 | 1,5 | Nebel-Taupunktabstand K |
| `wind` | 3 | 5 | 8 | Nebel-Windmaximum km/h |
| `hold` | 20 | 10 | 5 | Nebel-Mindestdauer min |
| `light_low` | 0,20 | 0,25 | 0,30 | Lichtindex bedeckt |
| `light_high` | 0,80 | 0,65 | 0,55 | Lichtindex sonnig |
| `ice` | 1 | 2 | 3 | Glätte-Lufttemperaturgrenze °C |
| `rain_mod` | 2,5 | 2,5 | 2,5 | Mäßiger Niederschlag mm/h |
| `rain_high` | 10 | 10 | 10 | Starker Niederschlag mm/h |
| `heat` | 30 | 30 | 30 | Hitze °C |

Nebelpotenzial ist separat `sehr hoch`, wenn persistente Bedingungen, RH ≥97 %, Abstand ≤0,5 K und Windmittel ≤3 km/h zusammentreffen; `hoch` für aktive Profilschwellen, `mittel` bei den allgemein begünstigenden Bedingungen, sonst `gering`. Kondensationspotenzial: hoch ab RH 95 % und Abstand ≤1 K; mittel ab RH 90 % und Abstand ≤2 K. Potenzial ist eine qualitative Bewertungsstufe, keine Wahrscheinlichkeit.

## Nicht gemessen / nicht bestätigt

Keine Sichtweite, kein Wolkenbedeckungsgrad, keine Oberflächen- oder Straßentemperatur, keine Schneehöhe, keine verlässliche Niederschlagsphase, keine Blitz-/Hagelerkennung. Alle Glätte- und Frost-Indizien sind nicht als amtliche Warnung zu verwenden. Die WS90 stellt mit ihren Messgrößen eine lokale, unkalibrierte Datengrundlage zur Verfügung; die AIE ist eine heuristische Zustandsbewertung. Für belastbare Kalibrierung benötigen wir spätere Vergleichsbeobachtungen vor Ort.

## V2.2.2 — Bestätigung, Lücken und Kurztexte

Gefahren und validierter Niederschlagsbeginn wirken sofort. Eine positive Zählerzunahme aus gültigen benachbarten Stichproben liefert `precip_recent`, auch wenn noch kein vollständiges Fünf-/Fünfzehnminutenfenster existiert. Eine Intensität wird erst mit echter Abdeckung abgeleitet. Nebel erhält keine zweite Verzögerung zusätzlich zur bisherigen Persistenz. Kondensation und allgemeine Zustände werden standardmäßig drei Minuten bestätigt, Lichtzustände zwei Minuten. Lokale Dunkelheit hat eine eigene Lux-Hysterese.

Kommunikationsstatus und Eingangsgültigkeit sind getrennt. Unveränderte Einzelwerte bleiben bei Gerätekommunikation gültig; ohne neuen Report wird eine historische Lücke gespeichert. Offline/unknown erscheinen im Journal als Datenlücke / nicht bewertet, ohne Wetterereignis-Icon. Die frühere Einzelwert-Altersgrenze `fresh` gilt nicht mehr.

Im One-Pager gelten kurze, weiterhin qualifizierte Beschriftungen, beispielsweise Tau möglich, Feuchtesignal, Nebelverdacht, Dunkelheit und Sonne tief. Die ausführlichen Bezeichnungen und Begründungen bleiben im AIC, Journal und in Tooltips erhalten. Windstill wird dort nicht zusätzlich neben dem Beaufort-Wert wiederholt.
