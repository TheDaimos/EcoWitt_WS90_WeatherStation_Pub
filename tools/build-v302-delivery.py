"""Reuse the verified repository-contents install format; no HA writes."""
import hashlib,json,subprocess,sys,zipfile,shutil
from pathlib import Path
from delivery_support import canonical_bytes
R=Path(__file__).resolve().parents[1];O=R/'deliveries/V3.0.2';Q=O/'qa'
sha=lambda b:hashlib.sha256(b).hexdigest()

def archive(path,entries):
    with zipfile.ZipFile(path,'w',zipfile.ZIP_DEFLATED,compresslevel=9) as z:
        for name,raw in sorted(entries.items()):
            i=zipfile.ZipInfo(name,(2026,12,5,0,0,0));i.compress_type=zipfile.ZIP_DEFLATED;i.external_attr=0o100644<<16;z.writestr(i,raw)
    with zipfile.ZipFile(path) as z:
        assert z.testzip() is None
        for name,raw in entries.items():assert z.read(name)==raw

def main():
    result=json.loads((Q/'results.json').read_text());required={'panel-chromium','panel-webkit','ha-core','dra-consumer','native-statistics-adapter'}
    assert required<={r['test'] for r in result['tests'] if r['passed']} and all(r['passed'] for r in result['tests'])
    assert not subprocess.check_output(['git','status','--porcelain'],cwd=R,text=True).strip()
    commit=subprocess.check_output(['git','rev-parse','HEAD'],cwd=R,text=True).strip()
    prefix='custom_components/weather_station_premium/'
    entries={p.relative_to(R).as_posix():canonical_bytes(p) for p in (R/prefix).rglob('*') if p.is_file() and '__pycache__' not in p.parts}
    managed={p:{'sha256':sha(b),'bytes':len(b)} for p,b in entries.items()}
    remote=json.loads((Q/'dra-remote.json').read_text());assert remote['source_commit']==commit and remote['payload']==managed
    preservation=json.loads((Q/'preservation.json').read_text());assert preservation['engine_rules_unchanged'] and preservation['runtime_copy_files']==83
    source={'source_commit':commit,'repository':'TheDaimos/EcoWitt_WS90_WeatherStation_Pub','branch':'feature/v1.3-premium-redesign','integration_version':'3.0.2 DEV','frontend_version':'3.0.2','backend_version':'3.0.2','meteorological_reference_version':'2.4.0','requires_pkg':False,'dra_mode':'repository_contents','dra_project_id':'ecowitt_ws90_weatherstation_pub','domain':'weather_station_premium','personal_configuration_included':False,'real_HA_installation':'not performed; V3.0.1 basic operation accepted by owner, new Android/VM109 acceptance remains open','real_device_acceptance':'open'}
    report=('# V3.0.2 DEV · gezielter Prüfbericht\n\nQuellcommit: `'+commit+'`. Datum: 05.12.2026.\n\n'
        'WSP-Suchauswahl ersetzt die browserabhängige datalist. Gemeinsame rollenbezogene Kandidatenprüfung in discovery.py für native Optionen, WS-Setup und geänderte serverseitige Zuordnungen. Unveränderte bestehende Zuordnungen bleiben bei Metadatenverlust erhalten.\n\n'
        'HA Core 2026.9.0 / Python 3.14 / vorhandener Harness 0.13.362: vier gezielte Fälle zu Writer/Revision/Backup/Reload, nativen Optionen ohne Sidebar und abgebrochener Neuinitialisierung/Wiederherstellung, Registry-Filtern inklusive BTHome/Wind/Regen/externen Geräten/ungültigen Rollen, Admin-WS-/Service-Grenze. Keine Wiederholung unveränderter meteorologischer oder historischer Renderer-Suiten. JUnit und genaue Läufe siehe VALIDATION/QA.\n\n'
        'Chromium und WebKit lokal mit ausdrücklich simuliertem HA-/Registry-Transport: sichtbare Auswahl leer/bestehend, Suchnormalisierung, alle Geräte, Kandidatenwechsel, leere Treffer, Escape, Fokus/Entwurf bei Liveupdates, vier Schritte, explizite Bestätigung, erneute Einrichtung und abgebrochener frischer Quellenentwurf. Desktop 1180×820 und Smartphone 390×844, zwei ausgelieferte Bilder; insgesamt höchstens vier erzeugte Browserbilder. Letzte eng begrenzte Material-/Cache-Korrektur nochmals in Chromium geprüft. Kein realer Android-WebView-/iPad-Test.\n\n'
        'DRA: unveränderte Produktionsengine acd3bab4d87411cbdec6f1e76ea4f132ea98465e, echtes V3.0.1-Payload aus 23ddfd5ed0d77aaa896a0d41bfdc7c8492cda005 auf V3.0.2 und vollständig zurück in isoliertem Verzeichnis. Persönliche PKG-Fixture und anderes Produkt unverändert; echte GitHub-DEV-Dateien zusätzlich über bestehenden DRA-Quellweg vollständig abgerufen und mit Installationsvariante verglichen. Kein Live-HA-Deployment.\n\n'
        'Bestandsschutz: fachliche engine.py/model.py/catalog.json, Migrations-/Identitätssperre, Renderer/Original-/Runtime-Assets, Legacy-PKG und Instrumenten-/Layout-CSS unverändert. Nur eng gekapselte Einrichtungs-CSS, Quellen-/Statistik-Adapter, Kandidaten/Validierung, Diagnoseformatierung und Versionen geändert. 83 Runtime-Kopien stimmen mit Frontend überein. Kein neues Handbuch/PDF, keine Zusatzabhängigkeit oder zusätzlicher CI-Job.\n\n'
        'Grenzen: datalist als plausible Ursache ersetzt; echte Android-Ursache nicht behauptet. Native HA-Dropdowns verwenden unterstützte SelectSelector-Optionen mit serverseitig bestimmter Kandidatenliste; Suche/Bedienung der nativen HA-Komponente, kein eigenes HTML. Alle-Geräte-Umschaltung dort durch Formular-Weiter aktualisieren. Fehlende BTHome-Metadaten erklären bisherige fehlende Vorschläge plausibel; persönliche Sensorursache ohne aktuelle Registry-Diagnose offen. Legacy-Registry-/Recorder-Cutover weiterhin gesperrt bei Konflikten; tatsächliche VM109-Installation/Neustart und Recorder-/Smartphone-/iPad-Abnahme benötigen Betreiberfreigabe. VM101/Main/GR/WR/DRA/Toolkit unverändert. Kein FINAL-/PROD-/HACS-Release.\n\n'+ '\n'.join('- PASS '+r['test'] for r in result['tests'])+'\n')
    (O/'V3.0.2-TESTS.md').write_text(report,encoding='utf-8')
    entries.update({'deploy-relay.json':canonical_bytes(R/'deploy-relay.json'),'deploy-relay-channel.json':canonical_bytes(R/'deploy-relay-channel.json'),'INSTALLATION.md':canonical_bytes(R/'docs/V3.0.2-INSTALLATION.md'),'V3.0.1-MIGRATION.md':canonical_bytes(R/'docs/V3.0.1-MIGRATION.md'),'SOURCE.json':(json.dumps(source,indent=2)+'\n').encode(),'VALIDATION.json':(json.dumps(result,indent=2)+'\n').encode(),'TESTS.md':report.encode()})
    entries['SHA256SUMS.json']=(json.dumps({p:{'sha256':sha(b),'bytes':len(b)} for p,b in entries.items()},indent=2)+'\n').encode()
    archive(O/'Weather-Station-Premium-V3.0.2-DEV.zip',entries)
    subprocess.run([sys.executable,'frontend/build-demo.py'],cwd=R,check=True)
    (O/'Weather-Station-Premium-V3.0.2-DEV-Demo.html').write_bytes((R/'frontend/demo-standalone.html').read_bytes())
    pictures={p.name:p.read_bytes() for p in (Q/'chromium').glob('*.png')};assert len(pictures)==2
    archive(O/'Weather-Station-Premium-V3.0.2-Previews.zip',pictures)
    shutil.copyfile(R/'docs/V3.0.2-INSTALLATION.md',O/'V3.0.2-INSTALLATION.md');shutil.copyfile(R/'docs/V3.0.1-MIGRATION.md',O/'V3.0.2-MIGRATION.md')
    artifacts={p.name:{'sha256':sha(p.read_bytes()),'bytes':p.stat().st_size} for p in O.iterdir() if p.is_file() and p.suffix in {'.zip','.html','.md'}}
    (O/'SHA256SUMS.json').write_text(json.dumps({**source,'artifacts':artifacts,'managed_files':len(managed),'managed_sha256':managed,'zip_validation':'All entries read back and verified; true manual installation variant, not a source archive'},indent=2)+'\n')
    print(json.dumps({'source_commit':commit,'managed_files':len(managed),'install_zip':artifacts['Weather-Station-Premium-V3.0.2-DEV.zip']},indent=2))
if __name__=='__main__':main()
