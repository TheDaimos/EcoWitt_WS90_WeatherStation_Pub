"""Create a complete, verified manual DEV install ZIP, standalone and QA evidence."""
import hashlib,json,subprocess,zipfile,shutil
from pathlib import Path
from delivery_support import canonical_bytes
R=Path(__file__).resolve().parents[1];O=R/'deliveries/V3.6.11';Q=O/'qa';P='custom_components/weather_station_premium/'
sha=lambda b:hashlib.sha256(b).hexdigest()
def rec(b):return {'sha256':sha(b),'bytes':len(b)}
def archive(path,entries):
    with zipfile.ZipFile(path,'w',zipfile.ZIP_DEFLATED) as z:
        for name,raw in sorted(entries.items()):
            i=zipfile.ZipInfo(name,(2026,12,6,0,0,0));i.compress_type=zipfile.ZIP_DEFLATED;i.external_attr=0o100644<<16;z.writestr(i,raw)
    with zipfile.ZipFile(path) as z:
        assert z.testzip() is None and len(z.namelist())==len(entries) and set(z.namelist())==set(entries)
        for name,raw in entries.items():assert z.read(name)==raw
result=json.loads((Q/'results.json').read_text());assert all(r['passed'] for r in result['tests'])
mode=json.loads((Q/'qa-mode.json').read_text())['mode'] if (Q/'qa-mode.json').exists() else 'full'
assert len(result['tests'])>=(15 if mode=='full' else 8)
commit=subprocess.check_output(['git','rev-parse','HEAD'],cwd=R,text=True).strip();assert result['source_commit']==commit
paths=subprocess.check_output(['git','ls-tree','-r','--name-only',commit,P],cwd=R,text=True).splitlines()
entries={p:canonical_bytes(R/p) for p in paths}
managed={p:rec(b) for p,b in entries.items()}
remote=json.loads((Q/'dra-remote.json').read_text());assert remote['source_commit']==commit and remote['payload']==managed
source={'source_commit':commit,'repository':'TheDaimos/EcoWitt_WS90_WeatherStation_Pub','branch':'develop/v3.6','version':'3.6.11 DEV','requires_pkg':False,'personal_configuration_included':False,'real_device_acceptance':'open','dra_mode':'repository_contents'}
report='V3.6.11 DEV – ausgeführte QA ('+('vollständig' if mode=='full' else 'Schnellbereitstellung: Gate, Node, DRA und nur betroffene Chromium-Suiten')+')\n\nCommit: '+commit+'\n\n'+'\n'.join('- PASS '+r['test'] for r in result['tests'])+'\n\nReal HA device/VM109, iPad and phone acceptance remain open. No live installation or FINAL release.\n'
(O/'TESTS.md').write_text(report)
entries.update({'beispiel.yaml':canonical_bytes(R/'frontend/beispiel.yaml'),'deploy-relay.json':canonical_bytes(R/'deploy-relay.json'),'deploy-relay-channel.json':canonical_bytes(R/'deploy-relay-channel.json'),'INSTALLATION.md':canonical_bytes(R/'docs/V3.5.0-INSTALLATION.md'),'SOURCE.json':(json.dumps(source,indent=2)+'\n').encode(),'VALIDATION.json':(json.dumps(result,indent=2)+'\n').encode(),'TESTS.md':report.encode()})
for name in ['LICENSE','LICENSE.md','AUTHORS.md','COPYRIGHT.md','BRANDING.md','THIRD_PARTY_NOTICES.md']:
    entries[name]=canonical_bytes(R/name);assert entries[name]==entries[P+name]
entries['SHA256SUMS.json']=(json.dumps({p:rec(b) for p,b in entries.items()},indent=2)+'\n').encode()
archive(O/'Weather-Station-Premium-V3.6.11-DEV.zip',entries)
shutil.copyfile(R/'frontend/demo-standalone.html',O/'Weather-Station-Premium-V3.6.11-DEV-Demo.html')
pictures={p.relative_to(Q).as_posix():p.read_bytes() for p in Q.rglob('*.png')};assert pictures or mode!='full'
if pictures:archive(O/'Weather-Station-Premium-V3.6.11-Previews.zip',pictures)
shutil.copyfile(R/'docs/V3.5.0-INSTALLATION.md',O/'INSTALLATION.md')
shutil.copyfile(R/'frontend/beispiel.yaml',O/'BEISPIEL.yaml')
artifacts={p.name:rec(p.read_bytes()) for p in O.iterdir() if p.is_file()}
(O/'SHA256SUMS.json').write_text(json.dumps({**source,'artifacts':artifacts,'managed_files':len(managed),'managed_sha256':managed,'zip_validation':'All entries read back and verified'},indent=2)+'\n')
print(json.dumps({'source_commit':commit,'managed_files':len(managed),'artifacts':artifacts},indent=2))
