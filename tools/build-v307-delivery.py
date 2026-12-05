"""Reuse the verified repository-contents install format; no HA writes."""
import hashlib,json,subprocess,sys,zipfile,shutil
from pathlib import Path
from delivery_support import canonical_bytes
R=Path(__file__).resolve().parents[1];O=R/'deliveries/V3.0.7';Q=O/'qa'
sha=lambda b:hashlib.sha256(b).hexdigest()

def archive(path,entries):
    with zipfile.ZipFile(path,'w',zipfile.ZIP_DEFLATED,compresslevel=9) as z:
        for name,raw in sorted(entries.items()):
            i=zipfile.ZipInfo(name,(2026,12,5,0,0,0));i.compress_type=zipfile.ZIP_DEFLATED;i.external_attr=0o100644<<16;z.writestr(i,raw)
    with zipfile.ZipFile(path) as z:
        assert z.testzip() is None
        for name,raw in entries.items():assert z.read(name)==raw

def main():
    result=json.loads((Q/'results.json').read_text());required={'interaction','dra-consumer'}
    assert required<={r['test'] for r in result['tests'] if r['passed']} and all(r['passed'] for r in result['tests'])
    assert not subprocess.check_output(['git','status','--porcelain'],cwd=R,text=True).strip()
    commit=subprocess.check_output(['git','rev-parse','HEAD'],cwd=R,text=True).strip()
    prefix='custom_components/weather_station_premium/'
    entries={p.relative_to(R).as_posix():canonical_bytes(p) for p in (R/prefix).rglob('*') if p.is_file() and '__pycache__' not in p.parts}
    managed={p:{'sha256':sha(b),'bytes':len(b)} for p,b in entries.items()}
    remote=json.loads((Q/'dra-remote.json').read_text());assert remote['source_commit']==commit and remote['payload']==managed
    preservation=json.loads((Q/'preservation.json').read_text());assert preservation['meteorological_features_and_candidates_unchanged'] and preservation['runtime_copy_files']==91
    source={'source_commit':commit,'repository':'TheDaimos/EcoWitt_WS90_WeatherStation_Pub','branch':'feature/v1.3-premium-redesign','integration_version':'3.0.7 DEV','frontend_version':'3.0.7','backend_version':'3.0.7','meteorological_reference_version':'2.4.0','requires_pkg':False,'dra_mode':'repository_contents','dra_project_id':'ecowitt_ws90_weatherstation_pub','domain':'weather_station_premium','personal_configuration_included':False,'real_HA_installation':'not performed; V3.0.1 basic operation accepted by owner, new Android/VM109 acceptance remains open','real_device_acceptance':'open'}
    report='# V3.0.7 DEV · Prüfbericht\n\nQuellcommit: '+commit+'\n\nEchte installierte ESM-Runtime mit simuliertem HA in Chromium/WebKit geprüft: D01–D04, C01–C07, V01–V09 und L01–L06, ergänzende Karten-/Benutzer-/Wizard-Isolierung und Altklassen-Versionswarnung. Responsive Breiten 320 bis 1440 CSS-px, Touch/Tastatur, reduced-motion und unterschiedliche Card-Breiten. V3.0.6-Pfade für Diagnose-Default und verzögertes Gruppenspeichern reproduziert. Sichtbarkeit bleibt ein lokaler Anzeigefilter ohne Quellen-/Backend-Write. Geschützte Renderer, native Fachlogik, Writer, Historienabruf/-mathematik, Kompass, Lunar-Funktionen, Original-CSS/Markup und bisherige Grafiken separat nachgewiesen. Bestehende DRA-Pipeline mit Originalclient und isoliertem Update/Backup/Restore von V3.0.6. Siehe VALIDATION.json, PRESERVATION und Handoff für Einzelbelege/Grenzen. Keine reale Android-/iPad-/VM109-/Recorder-Abnahme oder Live-Neustart.\n'
    (O/'V3.0.7-TESTS.md').write_text(report,encoding='utf-8')
    entries.update({'beispiel.yaml':canonical_bytes(R/'frontend/beispiel.yaml'),'deploy-relay.json':canonical_bytes(R/'deploy-relay.json'),'deploy-relay-channel.json':canonical_bytes(R/'deploy-relay-channel.json'),'INSTALLATION.md':canonical_bytes(R/'docs/V3.0.7-INSTALLATION.md'),'V3.0.7-MIGRATION.md':canonical_bytes(R/'docs/V3.0.7-MIGRATION.md'),'SOURCE.json':(json.dumps(source,indent=2)+'\n').encode(),'VALIDATION.json':(json.dumps(result,indent=2)+'\n').encode(),'TESTS.md':report.encode()})
    entries['SHA256SUMS.json']=(json.dumps({p:{'sha256':sha(b),'bytes':len(b)} for p,b in entries.items()},indent=2)+'\n').encode()
    archive(O/'Weather-Station-Premium-V3.0.7-DEV.zip',entries)
    subprocess.run([sys.executable,'frontend/build-demo.py'],cwd=R,check=True)
    (O/'Weather-Station-Premium-V3.0.7-DEV-Demo.html').write_bytes((R/'frontend/demo-standalone.html').read_bytes())
    pictures={p.name:p.read_bytes() for p in (Q/'chromium').glob('*.png')};assert len(pictures)<=6
    archive(O/'Weather-Station-Premium-V3.0.7-Previews.zip',pictures)
    shutil.copyfile(R/'docs/V3.0.7-INSTALLATION.md',O/'V3.0.7-INSTALLATION.md');shutil.copyfile(R/'docs/V3.0.7-MIGRATION.md',O/'V3.0.7-MIGRATION.md')
    shutil.copyfile(R/'frontend/beispiel.yaml',O/'V3.0.7-BEISPIEL.yaml')
    artifacts={p.name:{'sha256':sha(p.read_bytes()),'bytes':p.stat().st_size} for p in O.iterdir() if p.is_file() and p.suffix in {'.zip','.html','.md','.yaml'}}
    (O/'SHA256SUMS.json').write_text(json.dumps({**source,'artifacts':artifacts,'managed_files':len(managed),'managed_sha256':managed,'zip_validation':'All entries read back and verified; true manual installation variant, not a source archive'},indent=2)+'\n')
    print(json.dumps({'source_commit':commit,'managed_files':len(managed),'install_zip':artifacts['Weather-Station-Premium-V3.0.7-DEV.zip']},indent=2))
if __name__=='__main__':main()
