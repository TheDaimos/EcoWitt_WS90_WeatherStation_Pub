"""Append two integration pages; preserve all six existing configuration pages."""
import io
from pathlib import Path
from reportlab.lib import colors
from reportlab.lib.styles import getSampleStyleSheet,ParagraphStyle
from reportlab.lib.enums import TA_LEFT
from reportlab.platypus import SimpleDocTemplate,Paragraph,Spacer,PageBreak
from pypdf import PdfReader,PdfWriter
R=Path(__file__).resolve().parents[1]

def main():
    output=io.BytesIO();styles=getSampleStyleSheet()
    styles.add(ParagraphStyle(name='WSPBody',fontName='Helvetica',fontSize=10.5,leading=15,spaceAfter=12,textColor=colors.HexColor('#243447'),alignment=TA_LEFT))
    story=[]
    def title(s):story.extend([Paragraph(s,styles['Title']),Spacer(1,14)])
    def body(s):story.append(Paragraph(s,styles['WSPBody']))
    title('V3.0.0 DEV: Installation und Sidebar')
    body('<b>Integrationshülle 3.0.0, Frontend und AIE-PKG unverändert 2.4.0.</b> Dieser Anhang ergänzt das unveränderte Konfigurationshandbuch auf den ersten sechs Seiten. Wetterdarstellung, Sensor-/Info-i-Dokumentation und Configuration Center bleiben gültig.')
    body('<b>1. Sichern.</b> Persönliche PKG, HA-Backup, zentrale Konfiguration, Karten-YAML und bisherige Moduladresse lokal sichern. Eine bestehende V2.4.0-PKG weiterverwenden. Ältere persönliche PKG nur mit tools/migrate-v240.py nach der bestehenden Migrationsanleitung lokal überführen. Allgemeine PKG niemals über eine persönliche installieren.')
    body('<b>2. Integration installieren.</b> Den bestehenden DRA-Weg verwenden. Als manuelle Installationsvariante enthält die ZIP den Ordner custom_components/weather_station_premium. Nur diesen Ordner nach /config/custom_components kopieren. Die separate allgemeine PKG ist eine Beilage; die Integration erzeugt allein keine Wetterentitäten und schreibt keine HA-YAML.')
    body('<b>3. Ressource einmal umstellen.</b> Unter Dashboards / Ressourcen die alte WSP-Moduladresse durch folgende Adresse ersetzen, Typ JavaScript-Modul:')
    body('<b>/weather_station_premium/runtime/<br/>weather-station-premium.js?v=2.4.0</b>')
    body('Alte und neue WSP-Moduladresse nicht parallel laden. Andere Ressourcen erhalten. Nach freigegebenem HA-Neustart Browser bzw. Companion-Webview vollständig neu laden. Bestehende Lovelace-Karten mit type: custom:weather-station-premium bleiben nutzbar.')
    body('<b>4. Einrichten.</b> Geräte &amp; Dienste / Integration hinzufügen / Weather Station Premium. Vorhandene vollständige Karten-YAML in das Objektfeld übernehmen, um Titel, Layout und Optionen zu bewahren, oder ausdrücklich Standarddarstellung wählen. Sidebar: /weather-station-premium. Quellen/Parameter weiterhin im vorhandenen Configuration Center bearbeiten. Es gibt keine zweite fachliche Konfiguration.')
    story.append(PageBreak());title('V3.0.0 DEV: DRA und sicherer Rückfall')
    body('<b>DRA V2 DEV 0.1.126 als geprüfter Vertrag.</b> Im bestehenden Katalog Projekt hinzufügen: TheDaimos/EcoWitt_WS90_WeatherStation_Pub. Produkt-ID ecowitt_ws90_weatherstation_pub, HA-Domain weather_station_premium. Den Branch feature/v1.3-premium-redesign im vorhandenen Auswahlfeld wählen, keinen Commit manuell eingeben und kein separates Uploadverfahren nutzen.')
    body('DRA liest deploy-relay.json, fixiert den Commit und verwaltet ausschließlich custom_components/weather_station_premium. Modus repository_contents mit Staging, Integritätsprüfung und Sicherung vor Austausch. Die automatische Kanalempfehlung wird vom Defaultbranch gelesen; Main bleibt unverändert. Deshalb den realen DEV-Branch ausdrücklich auswählen.')
    body('<b>Freigabe und Grenzen.</b> Nur VM109 nach ausdrücklicher Betreiberfreigabe installieren. Ziel, aktuelle Version und freie Testumgebung bestätigen. Vorschau, Zielkonflikte und Backup prüfen. HA-Konfiguration kontrollieren; angezeigten Neustart nur nach Freigabe ausführen. VM101 sowie laufende GR-/WR-Tests bleiben unangetastet. GitHub-Bereitstellung bedeutet noch keine Registrierung auf einem echten HA.')
    body('<b>Update und Fehler.</b> Bei späteren echten Updates DRA-Backup/Restore für den vollständigen verwalteten Integrationsordner verwenden. Bei Fehler Status und Sicherung prüfen; nicht blind erneut starten. DRA-Dateisicherungen ersetzen kein HA-Backup von PKG, Konfiguration, Helfern und Recorder.')
    body('<b>Erste Migration zurücknehmen.</b> Es gibt noch keinen früheren DRA-WSP-Integrationsrelease. Integration/Sidebar sauber entfernen, ursprüngliche Lovelace-Moduladresse und vorhandenes V2.4.0-Kartenpaket wiederherstellen; Browser neu laden. Persönliche PKG, Zuordnungen, Revisionen, zentrale Sicherung und Statistiken nicht löschen oder auf einen alten Stand zurücksetzen.')
    body('<b>Abnahme offen.</b> Echte VM109-Installation, Neustart, Historien, Heartbeat, Recorder sowie Smartphone/Tablet/Companion durch Betreiber prüfen. Demo und Browsernachweise verwenden simulierte HA-Daten. Keine FINAL-/PROD-Freigabe, keine HACS-Veröffentlichung. HA-Core-API-Basis: 2026.9.0.')
    body('Vollständige Schritte und Liefernachweise: docs/V3.0.0-INSTALLATION.md und docs/V3.0.0-DEV-HANDOFF.md im DEV-Repository.')
    def footer(canvas,doc):
        canvas.setFont('Helvetica',8);canvas.setFillColor(colors.HexColor('#5b6d80'));canvas.drawString(44,28,'Weather Station Premium | Integrationsanhang | 2026-12-04');canvas.drawRightString(550,28,str(doc.page+6))
    SimpleDocTemplate(output,pagesize=(595,842),leftMargin=44,rightMargin=44,topMargin=40,bottomMargin=48).build(story,onFirstPage=footer,onLaterPages=footer)
    base=PdfReader(R/'frontend/Configuration-Center-V2.4.0.pdf');extra=PdfReader(output);assert len(base.pages)==6 and len(extra.pages)==2
    writer=PdfWriter();writer.append(base);writer.append(extra);writer.add_metadata({'/Title':'Weather Station Premium - Konfiguration 2.4.0 und Integration 3.0.0 DEV','/Author':'Weather Station Premium'})
    target=R/'docs/Configuration-Integration-V3.0.0.pdf';writer.write(target)
    check=PdfReader(target);assert len(check.pages)==8
    for i in range(6):assert check.pages[i].extract_text()==base.pages[i].extract_text()
    print('Created 8 pages; original 6 pages retained:',target)

if __name__=='__main__':main()
