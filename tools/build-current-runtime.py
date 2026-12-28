"""Synchronize the current managed frontend without altering artwork or identities."""
from pathlib import Path
import hashlib
import json

ROOT=Path(__file__).resolve().parents[1]

def build():
    target=ROOT/'custom_components/weather_station_premium/www/runtime'
    manifest_path=target.parent/'runtime-manifest.json'
    manifest=json.loads(manifest_path.read_text(encoding='utf-8'))
    paths=set(manifest['files'])|{'warning-assessment.js','warning-center.js','warning-artwork.js','welcome.js','map-engine.js','touch-guard.js'}
    records={}
    for name in sorted(paths):
        source=ROOT/'frontend'/name
        raw=source.read_bytes()
        if source.suffix in ('.js','.mjs','.json','.css'):
            raw=raw.replace(b'\r\n',b'\n')
        destination=target/name
        destination.parent.mkdir(parents=True,exist_ok=True)
        if not destination.exists() or destination.read_bytes()!=raw:
            destination.write_bytes(raw)
        records[name]={'sha256':hashlib.sha256(raw).hexdigest(),'bytes':len(raw)}
    actual={p.relative_to(target).as_posix() for p in target.rglob('*') if p.is_file()}
    assert actual==set(records),'Unexpected runtime file; inspect before deleting anything'
    manifest.update(frontend_version=(ROOT/'VERSION').read_text().split()[0],files=records)
    manifest_path.write_text(json.dumps(manifest,indent=2)+'\n',encoding='utf-8',newline='\n')
    print('Verified/synchronized',len(records),'managed frontend files')

if __name__=='__main__':build()
