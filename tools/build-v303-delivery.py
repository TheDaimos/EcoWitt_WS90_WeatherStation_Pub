"""Reuse the verified repository-contents install format; no HA writes."""
import hashlib,json,subprocess,sys,zipfile,shutil
from pathlib import Path
from delivery_support import canonical_bytes
R=Path(__file__).resolve().parents[1];O=R/'deliveries/V3.0.3';Q=O/'qa'
sha=lambda b:hashlib.sha256(b).hexdigest()

def archive(path,entries):
    with zipfile.ZipFile(path,'w',zipfile.ZIP_DEFLATED,compresslevel=9) as z:
        for name,raw in sorted(entries.items()):
            i=zipfile.ZipInfo(name,(2026,12,5,0,0,0));i.compress_type=zipfile.ZIP_DEFLATED;i.external_attr=0o100644<<16;z.writestr(i,raw)
    with zipfile.ZipFile(path) as z:
        assert z.testzip() is None
        for name,raw in entries.items():assert z.read(name)==raw

def main():
    result=json.loads((Q/'results.json').read_text());required={'panel-chromium','panel-webkit','ha-core','dra-consumer','configuration-model','lightning-context'}
    assert required<={r['test'] for r in result['tests'] if r['passed']} and all(r['passed'] for r in result['tests'])
    assert not subprocess.check_output(['git','status','--porcelain'],cwd=R,text=True).strip()
    commit=subprocess.check_output(['git','rev-parse','HEAD'],cwd=R,text=True).strip()
    prefix='custom_components/weather_station_premium/'
    entries={p.relative_to(R).as_posix():canonical_bytes(p) for p in (R/prefix).rglob('*') if p.is_file() and '__pycache__' not in p.parts}
    managed={p:{'sha256':sha(b),'bytes':len(b)} for p,b in entries.items()}
    remote=json.loads((Q/'dra-remote.json').read_text());assert remote['source_commit']==commit and remote['payload']==managed
    preservation=json.loads((Q/'preservation.json').read_text());assert preservation['meteorological_features_and_candidates_unchanged'] and preservation['runtime_copy_files']==85
    source={'source_commit':commit,'repository':'TheDaimos/EcoWitt_WS90_WeatherStation_Pub','branch':'feature/v1.3-premium-redesign','integration_version':'3.0.3 DEV','frontend_version':'3.0.3','backend_version':'3.0.3','meteorological_reference_version':'2.4.0','requires_pkg':False,'dra_mode':'repository_contents','dra_project_id':'ecowitt_ws90_weatherstation_pub','domain':'weather_station_premium','personal_configuration_included':False,'real_HA_installation':'not performed; V3.0.1 basic operation accepted by owner, new Android/VM109 acceptance remains open','real_device_acceptance':'open'}
    report=('# V3.0.3 DEV · gezielter Prüfbericht\n\nQuellcommit: `'+commit+'`. Datum: 05.12.2026.\n\n'
        'Menüs: aufgabenorientierte Navigation, unveränderte vier Engine-Kacheln, flachere separate Aktionsflächen/Touchzonen, zentrierte Heartbeat-Zeilen, deutsche Sensorübersicht mit unverfälschten IDs, originaler GR-Copy-Schriftrolle und direktem bestehendem Rollen-Selektor. Edit ist ausdrücklich eine dezente Text-Übergangslösung. Alle bisherigen Zugänge/Parameter/Quellenmodi/Reset-Sicherheitsabfrage bleiben erreichbar.\n\n'
        'Lokal: geänderte Gewitterdiagnose gezielt mit vorhandener PackageFixture gegen die echte V3.0.2-Python-Engine verglichen. Bedeckt ohne Regen, sonniger Widerspruch und fehlender lokaler Kontext erhalten bestätigte Meldung. Stale/Reset/Radius/Nachlauf/Startup-Parität, Offline/Pause und optionale Quellen ohne Fenster-/Heartbeat-/Quotenwirkung geprüft. Kein historischer Voll-AIE-Lauf. Node: nichtdestruktiver 23→31-Import/Export, deaktivierte Defaults und ereignisspezifische Statussemantik.\n\n'
        'HA Core 2026.9.0 / Python 3.14 / vorhandener Harness 0.13.362: fünf gezielte Fälle zu Writer/Revision/Backup/Reload, nativen 31-Rollen-Optionen ohne Sidebar, Registry-Kandidaten, Admin-Grenze sowie tatsächlicher 23→31-Migration mit erhaltener Revision/Backup/kompatiblen Optionen, CO/CO₂/VOC/Partikel-Trennung und unveränderten 32 internen Entitäten. JUnit/Quellcommit je ausgeführtem Lauf siehe VALIDATION/QA.\n\n'
        'Chromium/WebKit mit simuliertem HA und Touchscreen-Emulation: Navigation, vier Engine-Kacheln, zentrierte Labels, gleiche Toggle-Höhen, 31 deutsche Sensorzeilen, Clipboardwert und Fehlerpfad mit kontrolliertem Clipboard-Stub, bestehender Selektor/Abbruch/Einzelvorschlag/Bestätigung, kontextuelle Hilfe und Liveupdate ohne Entwurfsverlust, vier Wizard-Schritte, mobile/desktop Overflow-Prüfung. Zwei ausgelieferte Bilder, insgesamt vier erzeugt. Letzte eng begrenzte Text-/Navigation-/Außenklickkorrektur zusätzlich an der tatsächlichen Standalone-Demo ohne weitere Bilder prüfen; Nachweis im Lieferbeleg. Kein realer Android/iPad-Test.\n\n'
        'Bestandsschutz einmalig: vorhandene Renderer, Original-/Runtime-Assets, Legacy-PKG, station-controls.js, premium-buttons.js, Instrumenten-/Layout-CSS und bestehende Header-/Engine-CSS unverändert. Meteorologische Features und Kandidaten einschließlich Prioritäten/Schwellen außerhalb additiver Kontextzeilen bytegleich; Blitzkorrelation/Baseline unverändert. 85 Runtime-Dateien sind identische Kopien der einen Frontend-Quelle. Zusätzliches 256×256-Copy-Original aus GR 5798b534dd35f69fc0ba2bf7d8a0d5f0df6b4897 unverändert. Keine Gesundheits-/CO-/Lüftungslogik, neue Stationskachel oder zusätzliche Sensorentität.\n\n'
        'DRA: unveränderte Produktionsengine acd3bab4d87411cbdec6f1e76ea4f132ea98465e, echtes V3.0.2-Payload 157bdf9d6c288c6df310b884acc2ccd46cbaba80 nach V3.0.3 und vollständig zurück in isoliertem Verzeichnis. Persönliche PKG-Fixture/anderes Produkt unberührt. Vollständiger echter GitHub-/DRA-DEV-Abruf und Hashvergleich mit Installationsvariante. Genau ein bestehender CI-Job; keine neue Pipeline oder Abhängigkeit.\n\n'
        'Grenzen: echte VM109-/Android-/iPad-/Recorder-Abnahme und Neustart nur nach Betreiberfreigabe. VM101/Main/fremde Projekte unberührt. Bestehende Legacy-Identitätssperre bleibt. V3.0.2 versteht die neuen 31 Rollen nicht; Dateirollback allein ist kein HA-Konfigurationsrollback. Vorherigen vollständigen HA-Sicherungsstand bzw. nachweislich kompatiblen 23-Rollen-Konfigurationsstand behalten. Keine Registry-/Recorder-Löschung. Kein FINAL-/PROD-/HACS-Release.\n\n'+ '\n'.join('- PASS '+r['test'] for r in result['tests'])+'\n')
    (O/'V3.0.3-TESTS.md').write_text(report,encoding='utf-8')
    entries.update({'deploy-relay.json':canonical_bytes(R/'deploy-relay.json'),'deploy-relay-channel.json':canonical_bytes(R/'deploy-relay-channel.json'),'INSTALLATION.md':canonical_bytes(R/'docs/V3.0.3-INSTALLATION.md'),'V3.0.3-MIGRATION.md':canonical_bytes(R/'docs/V3.0.3-MIGRATION.md'),'SOURCE.json':(json.dumps(source,indent=2)+'\n').encode(),'VALIDATION.json':(json.dumps(result,indent=2)+'\n').encode(),'TESTS.md':report.encode()})
    entries['SHA256SUMS.json']=(json.dumps({p:{'sha256':sha(b),'bytes':len(b)} for p,b in entries.items()},indent=2)+'\n').encode()
    archive(O/'Weather-Station-Premium-V3.0.3-DEV.zip',entries)
    subprocess.run([sys.executable,'frontend/build-demo.py'],cwd=R,check=True)
    (O/'Weather-Station-Premium-V3.0.3-DEV-Demo.html').write_bytes((R/'frontend/demo-standalone.html').read_bytes())
    pictures={p.name:p.read_bytes() for p in (Q/'chromium').glob('*.png')};assert len(pictures)==2
    archive(O/'Weather-Station-Premium-V3.0.3-Previews.zip',pictures)
    shutil.copyfile(R/'docs/V3.0.3-INSTALLATION.md',O/'V3.0.3-INSTALLATION.md');shutil.copyfile(R/'docs/V3.0.3-MIGRATION.md',O/'V3.0.3-MIGRATION.md')
    artifacts={p.name:{'sha256':sha(p.read_bytes()),'bytes':p.stat().st_size} for p in O.iterdir() if p.is_file() and p.suffix in {'.zip','.html','.md'}}
    (O/'SHA256SUMS.json').write_text(json.dumps({**source,'artifacts':artifacts,'managed_files':len(managed),'managed_sha256':managed,'zip_validation':'All entries read back and verified; true manual installation variant, not a source archive'},indent=2)+'\n')
    print(json.dumps({'source_commit':commit,'managed_files':len(managed),'install_zip':artifacts['Weather-Station-Premium-V3.0.3-DEV.zip']},indent=2))
if __name__=='__main__':main()
