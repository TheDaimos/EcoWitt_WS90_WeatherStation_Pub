"""Synchronize the current managed frontend without altering artwork or identities."""
from pathlib import Path
import hashlib
import json
import re

ROOT=Path(__file__).resolve().parents[1]

def build():
    target=ROOT/'custom_components/weather_station_premium/www/runtime'
    manifest_path=target.parent/'runtime-manifest.json'
    manifest=json.loads(manifest_path.read_text(encoding='utf-8'))
    paths=set(manifest['files'])|{'warning-assessment.js','warning-center.js','warning-artwork.js','welcome.js','map-engine.js','touch-guard.js'}
    # V3.9.2 WSP-LUNAR-ENGINE-001: two lunar masters replace 16 phase/blood images in three tiers;
    # Extra High of lockup/chevrons as lossless WebP (3.8.67 FINAL hybrid). Originals: artwork/originals/.
    retired=re.compile(r'^assets/(moon-[0-7]\.(png|webp)|astronomy/blood-moon/.*|quality/(normal|high)/(moon-[0-7]\.webp|astronomy/blood-moon/.*)|(wsp-brand-lockup|system-chevron-left|system-chevron-right)\.png)$')
    removed=sorted(p for p in paths if retired.match(p))
    paths-=set(removed)
    paths|={'lunar-view.js'}|{'lunar-engine/'+f.name for f in (ROOT/'frontend/lunar-engine').glob('*.js')}
    paths|={'assets/lunar/'+f.name for f in (ROOT/'frontend/assets/lunar').glob('*.webp')}
    paths|={'assets/quality/extra/'+f.name for f in (ROOT/'frontend/assets/quality/extra').glob('*.webp')}
    for name in removed:
        stale=target/name
        if stale.exists():stale.unlink()
    for d in sorted({p.parent for p in target.rglob('*')},key=lambda x:-len(x.parts)):
        if d.is_dir() and d!=target and not any(d.iterdir()):d.rmdir()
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
