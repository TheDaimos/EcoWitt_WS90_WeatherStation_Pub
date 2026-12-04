"""Two native setup pages, followed by the six unchanged configuration pages."""
import io
from pathlib import Path
from reportlab.lib import colors
from reportlab.lib.styles import getSampleStyleSheet,ParagraphStyle
from reportlab.platypus import SimpleDocTemplate,Paragraph,Spacer,PageBreak
from pypdf import PdfReader,PdfWriter
R=Path(__file__).resolve().parents[1]

def main():
    output=io.BytesIO();styles=getSampleStyleSheet();styles.add(ParagraphStyle(name='WSPBody',fontName='Helvetica',fontSize=10.5,leading=15,spaceAfter=12,textColor=colors.HexColor('#243447')))
    story=[]
    def title(s):story.extend([Paragraph(s,styles['Title']),Spacer(1,14)])
    def body(s):story.append(Paragraph(s,styles['WSPBody']))
    title('V3.0.1 DEV: Native Einrichtung')
    body('<b>Keine separate PKG erforderlich.</b> Die native AIE und Benutzeroberfläche tragen Version 3.0.1 DEV; Wetterregeln und meteorologische Attribute entsprechen weiterhin der Referenz 2.4.0. Die bisherigen sechs Konfigurationsseiten folgen unverändert als Referenzteil. Deren PKG-Installationshinweise gelten ausschließlich für Legacy/Rückfall, nicht für den nativen Erststart.')
    body('<b>1. DRA aktualisieren.</b> Vorhandenes Produkt Weather Station Premium, Repository TheDaimos/EcoWitt_WS90_WeatherStation_Pub und Branch feature/v1.3-premium-redesign wählen. Vorschau, Zielordner und Backup prüfen. DRA ersetzt nur custom_components/weather_station_premium mit vollständigem Backend, Brand-Dateien und Frontend. Keine Packages oder configuration.yaml werden geschrieben.')
    body('<b>2. HA neu starten.</b> Neue Python-Dateien benötigen einen freigegebenen HA-Neustart nach Konfigurationsprüfung. VM109 nur nach Betreiberfreigabe; VM101 bleibt unverändert. Bestehende V3.0.0-Integration weiterverwenden, neue unter Geräte &amp; Dienste hinzufügen.')
    body('<b>3. Gemeinsame Ressource.</b> Alte WSP-Moduladresse einmalig durch folgende Adresse ersetzen, Typ JavaScript-Modul. Nicht beide Adressen parallel laden; Browser/Companion-Webview vollständig neu laden:')
    body('<b>/weather_station_premium/runtime/<br/>weather-station-premium.js?v=3.0.1</b>')
    body('<b>4. Premium-Assistent.</b> Beim ersten unbestätigten Aufruf werden 32 tatsächlich registrierte interne Sensor-/Binary-Sensor-Verträge geprüft. Dazu kommen fünf native Konfigurationsentitäten. Systemprüfung, bestehende/neue Einrichtung, HA-Gerät oder manuell, alle 23 Rollen, Zusammenfassung und Bestätigung führen zur Wetterstation.')
    body('Vorschläge verwenden Registry- und State-Metadaten. Gleichwertige Treffer bleiben mehrdeutig; kein Raten nach _2. Weitere Quellen aus anderen Geräten und vollständige manuelle Zuordnung bleiben möglich. Optionale Quellen deaktivieren/berechnen. Änderungen sind Entwürfe bis zur Bestätigung; Abbruch speichert nichts. Keine Messwerte werden erfunden.')
    story.append(PageBreak());title('V3.0.1 DEV: Bearbeiten und Rückfall')
    body('<b>Jederzeit konfigurieren.</b> Geräte &amp; Dienste / WSP / Konfigurieren bietet Assistent, Stationswechsel, alle 23 Sensorrollen, Parameter/Helfer/Effekte, Systemdiagnose und Sidebar-/Darstellungsoptionen. Funktioniert bei abgeschalteter Sidebar. WSP-Zahnrad / Configuration Center verwendet dieselbe Konfiguration und erhält Info-i, Gewitter, Prüfung, Import/Export und Backup.')
    body('<b>Ein zentraler Stand.</b> ConfigEntry.options hält Konfiguration, Revision und letzte Sicherung. Bestätigung validiert das gesamte Modell atomar mit erwarteter Revision. Nur HA-Administratoren konfigurieren; lokale HA-Automationen sind vertrauenswürdige Serveraktionen. Keine zweite PKG-Autorität und keine Dateischreib-API. Sensorwechsel benötigt keinen HA-Neustart. Unload/Reload behält Einstellungen und notwendige Laufzeitfenster.')
    body('<b>Bestehende aktive PKG: kontrollierter Stopp.</b> Vor Übergabe unveränderte persönliche PKG, HA-Backup, zentrale Konfiguration, Revision sowie tatsächliche Registry-/Statistik-IDs sichern. Native Werte gewinnen; Legacy wird nur einmal gelesen. Bei aktiven alten Produzenten oder fremden Registry-Identitäten registriert die Integration keine konkurrierenden Sensoren. Keine _2-Duplikate, keine pauschalen Löschungen.')
    body('Ein identischer unique_id garantiert beim Plattformwechsel keinen Historienerhalt. Eine automatische Template-zu-Nativ-Registry-/Recorder-Übernahme ist nicht freigegeben. Den alten WSP-Produzenten nur gezielt nach Betreiberprüfung deaktivieren und Originaldatei behalten. Bei ungeklärten Identitäten nicht umschalten; docs/V3.0.1-MIGRATION.md enthält Ablauf, Kompatibilitätsmatrix und offene Grenzen.')
    body('<b>Automationen und Rückfall.</b> Alte input_*-Domains sind nicht identisch mit number/select/switch. Ziele/Dienste bewusst anpassen; andere Einstellungen über den zentralen nativen Konfigurationsdienst mit erwarteter Revision schreiben. DRA restauriert nur Integrationsdateien, kein HA-/Registry-/Recorder-Backup. Vor Reaktivierung einer alten PKG native Produzenten sauber stoppen und den überprüften Identitäts-Rückweg verwenden.')
    body('<b>DEV-Abnahme.</b> Standalone-Demo und Browserbilder simulieren HA-Daten. Echte VM109-Migration, Neustart, Recorder, Sensorwerte/Heartbeat und Smartphone/iPad/Companion bleiben nach Betreiberfreigabe zu prüfen. Keine PROD-/FINAL-Freigabe. Vollständige Quellen, Nachweise und Prüfsummen: docs/V3.0.1-DEV-HANDOFF.md.')
    def footer(canvas,doc):
        canvas.setFont('Helvetica',8);canvas.setFillColor(colors.HexColor('#5b6d80'));canvas.drawString(44,28,'Weather Station Premium | Native Ergänzung | 2026-12-05');canvas.drawRightString(550,28,str(doc.page))
    SimpleDocTemplate(output,pagesize=(595,842),leftMargin=44,rightMargin=44,topMargin=40,bottomMargin=48).build(story,onFirstPage=footer,onLaterPages=footer)
    base=PdfReader(R/'frontend/Configuration-Center-V2.4.0.pdf');extra=PdfReader(output);assert len(base.pages)==6 and len(extra.pages)==2
    writer=PdfWriter();writer.append(extra);writer.append(base);writer.add_metadata({'/Title':'Weather Station Premium - Native Einrichtung 3.0.1 DEV und Konfigurationsreferenz','/Author':'Weather Station Premium'})
    target=R/'docs/Configuration-Native-V3.0.1.pdf';writer.write(target);check=PdfReader(target);assert len(check.pages)==8
    for i in range(6):assert check.pages[i+2].extract_text()==base.pages[i].extract_text()
    print('Created 8 pages; six original reference pages unchanged')

if __name__=='__main__':main()
