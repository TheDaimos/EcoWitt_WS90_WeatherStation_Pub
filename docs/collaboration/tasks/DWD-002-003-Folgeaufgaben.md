# DWD-Folgeaufgaben — Warteschlange
Nicht parallel zu DWD-001 beginnen. Erst nach gemeinsamer Abnahme der Pilotansicht freigegeben. Aufwand vor Beginn kurz einschätzen; bei fehlender V1-Fähigkeit nicht neue WR-Funktionalität erfinden.

## DWD-002 · Prognose (MOSMIX)
Separate wählbare Premium-View für amtliche punktbezogene Prognose, klar getrennt von aktuellen CDC- und lokalen Messungen. Zeitbezug, Modelllauf/Prognosezeit, Einheit, Gültigkeit und Datenalter anzeigen, soweit Vertrag vorhanden. Kompakte Zeitübersicht nur bei tatsächlich angebotenen Prognose-Zeitreihen; ansonsten verfügbare Punktprognose transparent darstellen oder fehlende Fähigkeit dokumentieren. Keine künstlich erzeugten Stundenwerte. WR optional, vorhandene Session und Style wiederverwenden. Design, Standalone-Vorschau, gezielte Prüfung und REVIEW-Checkpoint analog DWD-001.

## DWD-003 · Straßenwetter (GMA/BUFR + SWSMOS)
Separate Premium-View für verfügbare Straßenmessungen und Fahrbahnprognosen. Messwerte und Vorhersage räumlich/zeitlich klar trennen; Messstelle, Entfernung, Datenzeit und Vorhersagegültigkeit nur aus bestätigten Daten. Fahrbahntemperatur und vom Provider gemeldeter Fahrbahnzustand; optionale weitere vorhandene Messgrößen. Keine eigenständige Glättewarnung aus einzelnen Messwerten oder Aussage zur tatsächlichen Sicherheit einer Straße. Keine neue Vollkarte, kein neuer Provider. Vorhandene Straßenwetter-Details prüfen und wiederverwenden; keine Duplikate oder zusätzlichen Poller. Design, Vorschau, gezielte Prüfung und REVIEW-Checkpoint analog DWD-001.

Beide Aufträge: Bestandsschutz, autarke WSP, keine direkte DWD-Kommunikation, keine Gesamtregression, kein Release ohne Freigabe. Bearbeiter und konkrete technische Anforderungen erst nach Abnahme des Piloten festlegen.
