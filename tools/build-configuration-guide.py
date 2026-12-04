"""Build the compact V2.4.0 configuration PDF from the actual source catalog."""
import json,re
from pathlib import Path
from xml.sax.saxutils import escape
from reportlab.lib import colors
from reportlab.lib.enums import TA_LEFT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet,ParagraphStyle
from reportlab.lib.units import mm
from reportlab.platypus import SimpleDocTemplate,Paragraph,Spacer,Table,TableStyle,PageBreak,KeepTogether

R=Path(__file__).resolve().parents[1];F=R/'frontend'
model=(F/'configuration-model.js').read_text(encoding='utf-8')
def data(name):return json.loads(re.search(r'export const '+name+r'=(\{.*?\n\});',model,re.S).group(1))
sources=data('SOURCE_SPECS');params=data('PARAMETER_SPECS');helpers=data('HELPER_SPECS')
styles=getSampleStyleSheet();styles.add(ParagraphStyle(name='BodyWSP',fontName='Helvetica',fontSize=9.5,leading=13,spaceAfter=8,textColor=colors.HexColor('#17232f')))
styles.add(ParagraphStyle(name='CellWSP',fontName='Helvetica',fontSize=8,leading=10,spaceAfter=2))
styles['Heading1'].textColor=colors.HexColor('#243b50');styles['Heading1'].fontSize=23;styles['Heading1'].leading=27
styles['Heading2'].textColor=colors.HexColor('#72552a');styles['Heading2'].fontSize=14;styles['Heading2'].spaceBefore=10
story=[]
def text(value):story.append(Paragraph(escape(value),styles['BodyWSP']))
def title(value):story.append(Paragraph(escape(value),styles['Heading1']));story.append(Spacer(1,5*mm))
def heading(value):story.append(Paragraph(escape(value),styles['Heading2']))
def table(rows,widths):
    t=Table([[Paragraph(escape(str(v)),styles['CellWSP']) for v in row] for row in rows],colWidths=widths,repeatRows=1,hAlign='LEFT')
    t.setStyle(TableStyle([('VALIGN',(0,0),(-1,-1),'TOP'),('BACKGROUND',(0,0),(-1,0),colors.HexColor('#e5eaf0')),('LINEBELOW',(0,0),(-1,0),1,colors.HexColor('#b39965')),('ROWBACKGROUNDS',(0,1),(-1,-1),[colors.white,colors.HexColor('#f6f7f9')]),('BOTTOMPADDING',(0,0),(-1,-1),6),('TOPPADDING',(0,0),(-1,-1),6)]));story.append(t)
title('Weather Station Premium')
heading('V2.4.0 DEV · Configuration Center')
text('Konfigurations- und Migrationsanleitung | 04.12.2026 | Frontend und PKG 2.4.0')
text('Einmalig die PKG installieren; Quellen und AIE-Einstellungen danach zentral in Home Assistant verwalten. Bestehende Premium-Oberfläche, Originalgrafiken, Darstellungsprofile und alle drei Wetter-Renderer bleiben erhalten.')
heading('In sechs Schritten einrichten')
for line in ['1. Aktuelle persönliche PKG, Karten-YAML, Frontend und HA-/Statistik-Backup sichern. Allgemeine Beispieldatei enthält keine persönlichen Zuordnungen.', '2. Bestehende PKG lokal migrieren. Genau eine Wetterstations-PKG laden; alte Dateien außerhalb des Package-Verzeichnisses aufbewahren. HA-Konfiguration prüfen und neu starten.', '3. Vollständigen Frontendsatz mit allen JS-Dateien und assets installieren. Dashboard-Ressource: /local/js/weather_station_premium_card/weather-station-premium.js?v=2.4.0', '4. Bisherige Karte weiterverwenden. Zahnrad > Configuration Center > Einrichtungsassistent. Vorhandene Quellen und Helfer prüfen.', '5. Datenquellen suchen, zuordnen oder bewusst deaktivieren. Einheiten, Verfügbarkeit und erreichbaren AIE-Funktionsumfang kontrollieren.', '6. Bestätigen und speichern. Auf HA-Bestätigung warten; danach dieselbe Konfiguration auf anderen Geräten öffnen.']:
    text(line)
heading('Berechtigung und Sicherung')
text('Speichern benötigt einen HA-Administrator. Die WebSocket-Event-API prüft das serverseitig. Andere Benutzer können die Konfiguration ansehen und exportieren. Vor jeder erfolgreichen Übernahme wird der vorherige Stand gesichert; auch der erste erkannte Ausgangsstand. Keine Browser-Schreibzugriffe auf HA-Dateien.')
text('Diese DEV-Version wurde mit tatsächlichen Templates und Browserprozessen geprüft. Eigene reale HA-/Recorder-/Registry-/Scheduler-/iPad-Abnahme steht aus. Die Demo verwendet simulierte Daten.')
story.append(PageBreak())
title('Sensoren und Einheiten')
text('Alle Quellen sind für den Gesamtbetrieb optional. Regeln benötigen weiterhin ihre jeweiligen Messgrößen. Eine deaktivierte Zuordnung bleibt gespeichert und wird nicht ausgewertet. Das Info-i erklärt Zweck, Einheiten, Abhängigkeiten und Alternativen.')
main=['temperature','humidity','dew_point','wind_speed','wind_gust','wind_direction','rain','rain_detected','pressure','illuminance','uv_index']
table([['Quelle','Erwartete Einheit','Verwendung']]+[[sources[k]['label'],sources[k]['unit'],sources[k]['uses']] for k in main],[45*mm,42*mm,87*mm])
heading('Verfügbarkeit ist kein Funk-Lebenszeichen')
text('Ein gespeicherter Wert beweist keine aktuelle Gerätekommunikation. Der Heartbeat wertet echte last_reported-Reports aktiver physischer Stationsquellen aus, auch bei unverändertem Wert. Warnung standardmäßig nach 120 s, offline nach 300 s. Helfer, Sonne/Mond und externe Blitze sind keine WS90-Lebenszeichen.')
story.append(PageBreak())
title('Zusatzquellen und Alternativen')
other=[k for k in sources if k not in main]
table([['Quelle','Einheit / Typ','Verwendung']]+[[sources[k]['label'],sources[k]['unit'],sources[k]['uses']] for k in other],[45*mm,42*mm,87*mm])
heading('Berechnet oder automatisch')
text('Taupunkt: Magnus-Näherung aus Temperatur und Feuchte; Kennzeichnung berechnet. Eingabegrenzen -45 bis 60 °C, 0 < rF <= 100 %. Ohne gültige Eingaben unbekannt. Kein gemessener Frostpunkt und keine neue Recorder-Zeitreihe unter einer erfundenen Sensor-ID.')
text('Sonne: AIE nutzt bei Berechnung die vorhandene HA-Sonnenintegration. Grafische Kurven und Mondpositionen bleiben in der originalen lokalen Ephemeride. Mond: vorhandene Eigenberechnung und HA-Mondphase. Automatisch bevorzugt eine geeignete konfigurierte Entität.')
story.append(PageBreak())
title('Parameter und Helfer')
text('Leeres Parameterfeld übernimmt das bestehende Empfindlichkeitsprofil. Die Tabelle nennt Normal-Standards. Gering/Hoch verwenden weiterhin die bestehenden Profilwerte. Jedes Feld besitzt ein konkretes Info-i.')
table([['Parameter','Standard','Bereich']]+[[s['label'],s['default'],str(s['min'])+' bis '+str(s['max'])] for s in params.values()],[105*mm,28*mm,41*mm])
heading('Zentrale Helfer und Konsistenz')
text('Heartbeat-Warnung: Standard 120 s, 30 bis 1800 s. Offline: Standard 300 s, 60 bis 3600 s und mindestens Warnung + 10 s. AIE-Pause und deaktivierte Effektzuordnung standardmäßig AUS. Empfindlichkeit: Normal, Gering oder Hoch. Bestehende Werte werden übernommen; Helfer und Unique-IDs bleiben bestehen.')
text('Oberer Lichtindex mindestens unterer + 0,1; starker Niederschlag mindestens mäßiger + 0,5 mm/h; Dunkelheits-Austritt mindestens Eintritt + 5 lx. Zusammengehörige Werte werden gemeinsam übernommen. Rein lokale Engine-, Icon-, Ansichts- und Maskierungspräferenzen bleiben lokal.')
story.append(PageBreak())
title('Migration, YAML und Rückfall')
heading('Bestehende persönliche PKG migrieren')
text('Im Repository: python tools/migrate-v240.py --input alte_pkg.yaml --output ecowitt_ws90_pkg_v2_4_0.yaml --card alte_karte.yaml')
text('Python mit PyYAML ist nur für diese lokale Dateimigration erforderlich, keine neue HA-Integration. --card ergänzt Anzeigequellen. Eingangsdatei und vorhandene Ausgaben werden nicht überschrieben; keine Daten werden hochgeladen. Unbekannte zusätzliche Template-Entitäten werden gemeldet statt entfernt. Erneute Migration einer V2.4.0 bleibt inhaltlich unverändert.')
text('Erhalten: Entitäts-/Unique-IDs, Regenzähler, Mess-/Statistikklassen, bisherige Helferdefinitionen und Initialisierungspolitik. Aktuell geladene persönliche PKG verwenden; eine ältere lokal vorliegende Referenz ist kein Ersatz für die jüngste aktive Datei. Nach Migration tatsächliche IDs und eventuelle frühere _2-Kollisionen in HA prüfen; Registry nicht löschen.')
heading('Import und Export')
text('Export enthält reine Configuration-Center-Daten mit schema: 1. YAML und JSON dieses Formats sind importierbar. Der schlanke YAML-Parser akzeptiert eindeutige Mappings und skalare Werte mit Zweier-Einrückung. Keine Tags, Anker, Listen, Mehrzeilen-YAML oder serverseitige Template-/Automationslogik.')
text('Kartenimport übernimmt einen entities-Ausschnitt, optional mit type/title/subtitle. Vollständige bestehende Karten mit weiteren Layoutoptionen unverändert behalten. Ein Import bleibt nach erfolgreicher Prüfung zunächst Entwurf; erst Bestätigen und speichern ändert HA.')
heading('Sicherung und Konflikte')
text('HA hält einen vorherigen gültigen Stand. Wiederherstellen lädt einen prüfbaren Entwurf. Zusätzlich YAML herunterladen und lokal sichern; der Export enthält persönliche Zuordnungen. Bei zwei Geräten verhindert die erwartete Revision das unbemerkte Überschreiben: Konflikt melden, neu laden, vergleichen, erneut bestätigen.')
text('Rückfall: alte persönliche PKG und vollständiges bisheriges Frontend samt alter Ressource wiederherstellen, Konfiguration prüfen und HA neu starten. Helfer und Registry erhalten. Der neue Konfigurationssensor ersetzt das ursprüngliche Datei-Backup nicht.')
story.append(PageBreak())
title('Teilbetrieb und Gewitter')
table([['Anzeige','Bedeutung']]+[[a,b] for a,b in [('Aktiv und verfügbar','Gültiger Messwert und unterstützte Einheit'),('Bewusst deaktiviert','Zuordnung erhalten; keine Auswertung'),('Nicht eingerichtet','Entitätsmodus ohne Zuordnung'),('Vorübergehend nicht verfügbar','Fehlend, unknown, unavailable oder Restore-Zustand'),('Ungültiger Messwert','Zahl, Zustand oder Wertebereich ungeeignet'),('Nicht unterstützte Einheit','Keine Umdeutung zu 0'),('Berechnet','Gekennzeichnete Ableitung oder automatischer Ersatz')]],[58*mm,116*mm])
heading('Teilbetrieb statt Gesamtausfall')
text('Fehlende Temperatur, Wind-, Regen- oder UV-Quelle setzt nur die abhängigen Bewertungen aus. Nicht bewertbar bedeutet keine Wetterfreiheit und keinen Wert 0. AIC-Analyse und Konfigurationsprüfung nennen die Einschränkungen. Gültige Quellen werden automatisch wieder einbezogen; nach Quellenwechsel/Unterbrechung müssen betroffene Fenster aus neuen Berichten entstehen.')
text('Sind bewusst keine physischen Quellen eingerichtet, lautet Kommunikation deaktiviert und Qualität nicht_eingerichtet. Ein tatsächlicher vollständiger Stations-Kommunikationsausfall behält die bisherige Offline-Sperre. Externe Blitzmeldungen heben sie nicht als Stations-Lebenszeichen auf.')
heading('Gewitter: bestehende Ereigniserkennung')
text('Standard AUS. Entfernung und steigender Zähler erforderlich, Azimut optional. Radius > 0 bis 1000 km, Standard 10 km. Nachlauf 1 bis 180 min, Standard 30. Unverändert: 2-s-Korrelation, 15-s-Frische, Reset-/Start-/Reconnect-Baseline und Doppelmeldungsabwehr. Sehr schnelle Meldungen können in HA-Snapshots zusammenfallen. Kein Warnsystem; fehlende Meldungen beweisen keine Gewitterfreiheit. Keine Änderung der Blitzanimationen.')
heading('Speicher und dokumentierte Grenzen')
text('Revision im Zustand, Konfiguration/Sicherung in den wiederhergestellten Attributen eines triggerbasierten HA-Sensors. Maximal 24.000 Zeichen pro Konfiguration, keine 255-Zeichen-JSON-Trunkierung. Eine gemeinsame Station pro HA-Konfigurationssensor. Tatsächliche Neustart-, Restore-, Recorder- und Geräteabnahme bleibt Betreiberaufgabe. Ausführliche Primärquellen und Hinweise: CONFIGURATION.md sowie docs/V2.4.0-MIGRATION.md im Repository.')

def footer(canvas,doc):
    w,h=A4;canvas.setStrokeColor(colors.HexColor('#b39965'));canvas.line(18*mm,16*mm,w-18*mm,16*mm);canvas.setFont('Helvetica',8);canvas.setFillColor(colors.HexColor('#536475'));canvas.drawString(18*mm,11*mm,'Weather Station Premium | V2.4.0 DEV | 04.12.2026');canvas.drawRightString(w-18*mm,11*mm,str(doc.page))
out=F/'Configuration-Center-V2.4.0.pdf'
SimpleDocTemplate(str(out),pagesize=A4,leftMargin=18*mm,rightMargin=18*mm,topMargin=18*mm,bottomMargin=23*mm,title='Weather Station Premium V2.4.0 Configuration Center',author='Weather Station Premium',pageCompression=1).build(story,onFirstPage=footer,onLaterPages=footer)
print(out)
