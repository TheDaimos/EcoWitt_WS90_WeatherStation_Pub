"""Build/verify the actual DRA DEV payloads; never install, configure or restart HA."""
import argparse
import hashlib
import json
from pathlib import Path
import subprocess
import zipfile

def sha(raw):return hashlib.sha256(raw).hexdigest()

def package(repo,domain,version,output,reports=None,demo=None):
    repo=repo.resolve();output.mkdir(parents=True,exist_ok=True)
    component=f'custom_components/{domain}/'
    inputs=[component.rstrip('/'),'deploy-relay.json','deploy-relay-channel.json','CHANGELOG.md','README.md','LICENSE','LICENSE.md','THIRD_PARTY_NOTICES.md']
    if domain=='weather_station_premium':
        inputs+=['HANDOVER.md','frontend/beispiel.yaml','frontend/ecowitt_ws90_pkg.yaml']+(reports or ['docs/dwd/WARNCENTER-V3.8.60.md','docs/dwd/WARNCENTER-GRAFIKINVENTAR.json'])
    else:inputs+=['docs/WARNING_CENTER_2026-12-24.md','docs/WARNING_AREA_LIVE_2026-12-24.json','docs/INTEGRATION_CONTRACT.md']
    git=lambda *args:subprocess.check_output(['git',*args],cwd=repo)
    assert not git('status','--porcelain','--untracked-files=no','--',*inputs),'Commit delivery inputs before packaging'
    commit=git('rev-parse','HEAD').decode().strip()
    names=git('ls-files','-z','--',*inputs).decode().split('\0')
    files={}
    for name in filter(None,names):
        p=repo/name;raw=p.read_bytes()
        if '/www/runtime/' not in name and (p.name in ('LICENSE','LICENSE.md') or p.suffix in ('.py','.js','.json','.md','.yaml','.txt','.css','.jinja')):
            raw=raw.replace(b'\r\n',b'\n')
        files[name]=raw
    manifest=json.loads(files[component+'manifest.json']);assert manifest['version']==version
    if 'LICENSE' in files and 'LICENSE.md' in files:assert files['LICENSE']==files['LICENSE.md']
    relay=json.loads(files['deploy-relay.json']);channel=json.loads(files['deploy-relay-channel.json'])
    expected='develop/v3.8' if domain=='weather_station_premium' else 'deploy/dev'
    assert channel['recommended']['ref']==expected
    managed={name:raw for name,raw in files.items() if name.startswith(component)}
    assert len(managed)<=relay['policy']['max_files']
    assert sum(map(len,managed.values()))<=relay['policy']['max_uncompressed_bytes']
    for name,raw in managed.items():
        assert not any(part in ('__pycache__','.git','.codex','.codex-attachments') for part in Path(name).parts)
        if name.endswith('.py'):compile(raw,name,'exec')
    if domain=='weather_station_premium':
        runtime=json.loads(files[component+'www/runtime-manifest.json']);assert runtime['frontend_version']==version
        for name,record in runtime['files'].items():
            raw=files[component+'www/runtime/'+name];assert sha(raw)==record['sha256'] and len(raw)==record['bytes']
        files['ecowitt_ws90_card.yaml']=files['frontend/beispiel.yaml']
        files['ecowitt_ws90_pkg.yaml']=files['frontend/ecowitt_ws90_pkg.yaml']
    if demo:
        assert demo.is_file() and ('V'+version) in demo.name
        files['demo/'+demo.name]=demo.read_bytes()
    evidence=dict(project=domain,version=version,channel='DEV',branch=expected,source_commit=commit,
        managed_files=len(managed),managed_bytes=sum(map(len,managed.values())),installed=False,
        sha256={name:sha(raw) for name,raw in sorted(files.items())})
    files['SOURCE.json']=(json.dumps(evidence,indent=2)+'\n').encode()
    label='Weather-Station-Premium-V'+version if domain=='weather_station_premium' else 'WeatherRouter-'+version
    archive=output/(label+'-DEV-Install.zip')
    with zipfile.ZipFile(archive,'w',compression=zipfile.ZIP_DEFLATED,compresslevel=4) as z:
        for name,raw in sorted(files.items()):
            info=zipfile.ZipInfo(name,(2026,12,24,0,0,0));info.compress_type=zipfile.ZIP_DEFLATED;info.external_attr=0o100644<<16
            z.writestr(info,raw)
    with zipfile.ZipFile(archive) as z:
        assert z.testzip() is None
        for name,raw in files.items():assert sha(z.read(name))==sha(raw)
    result={k:v for k,v in evidence.items() if k!='sha256'}
    result.update(path=str(archive),bytes=archive.stat().st_size,sha256=sha(archive.read_bytes()))
    (output/(label+'-DELIVERY.json')).write_text(json.dumps(result,indent=2)+'\n',encoding='utf-8')
    print(json.dumps(result))

if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--repo',type=Path,required=True);p.add_argument('--domain',required=True);p.add_argument('--version',required=True);p.add_argument('--output',type=Path,required=True);p.add_argument('--report',action='append');p.add_argument('--demo',type=Path);a=p.parse_args()
    package(a.repo,a.domain,a.version,a.output,a.report,a.demo)
