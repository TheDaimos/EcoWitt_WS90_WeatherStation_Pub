"""Reuse the verified repository-contents install format; no HA writes."""
import hashlib,json,subprocess,sys,zipfile,shutil
from pathlib import Path
from delivery_support import canonical_bytes
R=Path(__file__).resolve().parents[1];O=R/'deliveries/V3.0.4';Q=O/'qa'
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
    preservation=json.loads((Q/'preservation.json').read_text());assert preservation['meteorological_features_and_candidates_unchanged'] and preservation['runtime_copy_files']==85
    source={'source_commit':commit,'repository':'TheDaimos/EcoWitt_WS90_WeatherStation_Pub','branch':'feature/v1.3-premium-redesign','integration_version':'3.0.4 DEV','frontend_version':'3.0.4','backend_version':'3.0.4','meteorological_reference_version':'2.4.0','requires_pkg':False,'dra_mode':'repository_contents','dra_project_id':'ecowitt_ws90_weatherstation_pub','domain':'weather_station_premium','personal_configuration_included':False,'real_HA_installation':'not performed; V3.0.1 basic operation accepted by owner, new Android/VM109 acceptance remains open','real_device_acceptance':'open'}
    report='# V3.0.4 DEV · Prüfnachweis\n\nQuellcommit: '+commit+'\n\nMenüadapter, Titel, Auswahl-/Touchfeedback, kompaktere Dialogprofile und Demo-Helfersynchronisation. Browserprüfungen in Chromium/WebKit mit simuliertem HA: inverse Toggle AN/AUS/AN, AIE-Schalter, Titel, gespeicherte Sensorauswahl, Abbruch, Smartphone/iPad-Viewports. V3.0.3-Taste selbst war schaltbar; die getrennte Demo-Wetterberechnung las jedoch alte Helfer. Native Backenddateien/Rollen/Renderer/Originalassets/Stations-CSS sind per Hash geschützt. Keine reale Geräteabnahme. DRA aktualisiert echtes V3.0.3-Payload und restauriert es isoliert vollständig. Tatsächlicher Remote-Abruf und Prüfsummen separat. Reale VM109-/Android-/iPad-Abnahme offen.\n'
    (O/'V3.0.4-TESTS.md').write_text(report,encoding='utf-8')
    entries.update({'deploy-relay.json':canonical_bytes(R/'deploy-relay.json'),'deploy-relay-channel.json':canonical_bytes(R/'deploy-relay-channel.json'),'INSTALLATION.md':canonical_bytes(R/'docs/V3.0.4-INSTALLATION.md'),'V3.0.4-MIGRATION.md':canonical_bytes(R/'docs/V3.0.4-MIGRATION.md'),'SOURCE.json':(json.dumps(source,indent=2)+'\n').encode(),'VALIDATION.json':(json.dumps(result,indent=2)+'\n').encode(),'TESTS.md':report.encode()})
    entries['SHA256SUMS.json']=(json.dumps({p:{'sha256':sha(b),'bytes':len(b)} for p,b in entries.items()},indent=2)+'\n').encode()
    archive(O/'Weather-Station-Premium-V3.0.4-DEV.zip',entries)
    subprocess.run([sys.executable,'frontend/build-demo.py'],cwd=R,check=True)
    (O/'Weather-Station-Premium-V3.0.4-DEV-Demo.html').write_bytes((R/'frontend/demo-standalone.html').read_bytes())
    pictures={p.name:p.read_bytes() for p in (Q/'chromium').glob('*.png')};assert len(pictures)<=4
    archive(O/'Weather-Station-Premium-V3.0.4-Previews.zip',pictures)
    shutil.copyfile(R/'docs/V3.0.4-INSTALLATION.md',O/'V3.0.4-INSTALLATION.md');shutil.copyfile(R/'docs/V3.0.4-MIGRATION.md',O/'V3.0.4-MIGRATION.md')
    artifacts={p.name:{'sha256':sha(p.read_bytes()),'bytes':p.stat().st_size} for p in O.iterdir() if p.is_file() and p.suffix in {'.zip','.html','.md'}}
    (O/'SHA256SUMS.json').write_text(json.dumps({**source,'artifacts':artifacts,'managed_files':len(managed),'managed_sha256':managed,'zip_validation':'All entries read back and verified; true manual installation variant, not a source archive'},indent=2)+'\n')
    print(json.dumps({'source_commit':commit,'managed_files':len(managed),'install_zip':artifacts['Weather-Station-Premium-V3.0.4-DEV.zip']},indent=2))
if __name__=='__main__':main()
