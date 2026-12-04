"""Build the current complete public installation and self-contained demo.

Private source files are never searched for or included. Personal PKG integration
requires the separately supplied reference and is deliberately a separate step.
"""
import argparse
import hashlib
import json
import re
import shutil
import subprocess
import sys
import zipfile
from pathlib import Path
from delivery_support import canonical_bytes,runtime_hashes

ROOT=Path(__file__).resolve().parents[1]
FRONTEND=ROOT/'frontend'
VERSION=re.search(r"VERSION='([^']+)'",(FRONTEND/'weather-station-premium.js').read_text(encoding='utf-8')).group(1)
PKG_VERSION=re.search(r'\n      version: ([0-9.]+)',(FRONTEND/'ecowitt_ws90_pkg.yaml').read_text(encoding='utf-8')).group(1)
PKG_NAME='ecowitt_ws90_pkg_v'+PKG_VERSION.replace('.','_')+'.yaml'
def sha(raw):return hashlib.sha256(raw).hexdigest()

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output',type=Path,default=ROOT/('deliveries/V'+VERSION))
    parser.add_argument('--qa',type=Path,help='Directory containing the current complete regression results')
    parser.add_argument('--report',type=Path,help='Generated test report to embed without modifying tracked source')
    args=parser.parse_args()
    out=args.output.resolve();out.mkdir(parents=True,exist_ok=True)
    qa=(args.qa or out/'qa').resolve()
    validation=json.loads((qa/'results.json').read_text(encoding='utf-8'))
    assert validation['tests'] and all(row['passed'] for row in validation['tests']),'Validation has failures'
    assert validation['runtime_hashes']==runtime_hashes(ROOT),'Runtime changed after validation; rerun the affected checks'
    subprocess.run([sys.executable,str(FRONTEND/'build-demo.py')],check=True,cwd=ROOT)
    commit=subprocess.check_output(['git','rev-parse','HEAD'],cwd=ROOT,text=True).strip()
    entries={}
    prefix='weather_station_premium_card/'
    for path in FRONTEND.rglob('*'):
        if not path.is_file() or '__pycache__' in path.parts or 'previews' in path.parts:continue
        if path.name.startswith('preview-') and path.suffix.lower()=='.png':continue
        relative=path.relative_to(FRONTEND).as_posix()
        if relative=='ecowitt_ws90_pkg.yaml':relative=PKG_NAME
        if path.suffix.lower() not in {'.js','.mjs','.py','.json','.md','.yaml','.html','.webp','.svg','.txt','.png','.jpg','.jpeg','.gif','.woff','.woff2','.css','.jinja','.pdf'}:continue
        if any(word in relative.lower() for word in ('personal','private','.local.','secret')):raise SystemExit('Unexpected private path: '+relative)
        entries[prefix+relative]=canonical_bytes(path)
    if args.report:entries[prefix+'TESTS.md']=canonical_bytes(args.report)
    entries[prefix+'ecowitt_ws90_card.yaml']=entries[prefix+'beispiel.yaml']
    if VERSION=='2.4.0':
        entries[prefix+'MIGRATION.md']=canonical_bytes(ROOT/'docs/V2.4.0-MIGRATION.md')
        entries[prefix+'tools/migrate-v240.py']=canonical_bytes(ROOT/'tools/migrate-v240.py')
    diagnostic=ROOT/'docs/diagnostics/ws90_heartbeat_diagnose.jinja'
    if diagnostic.exists():entries[prefix+'diagnostics/ws90_heartbeat_diagnose.jinja']=canonical_bytes(diagnostic)
    metadata={'product':'Weather Station Premium','version':VERSION+' DEV','source_commit':commit,
              'aie_pkg_version':PKG_VERSION,
              'repository':'TheDaimos/EcoWitt_WS90_WeatherStation_Pub','branch':'feature/v1.3-premium-redesign',
              'personal_configuration_included':False,'original_engine_sources_preserved':True,'classic_engine_rendering_preserved':True,'engine_changes':'V2.4.0: all three renderer files unchanged from V2.3.2; configuration/AIE source resolution only',
              'source_tree_clean':not bool(subprocess.check_output(['git','status','--porcelain'],cwd=ROOT,text=True).strip()),
              'validation_checks':len(validation['tests']),'validation_passed':True,
              'golden_masters':'Preserved in repository and separate rollback, not copied into the HA runtime directory.'}
    entries[prefix+'SOURCE.json']=(json.dumps(metadata,indent=2)+'\n').encode()
    entries[prefix+'VALIDATION.json']=(json.dumps(validation,indent=2)+'\n').encode()
    manifest={name:{'sha256':sha(raw),'bytes':len(raw)} for name,raw in sorted(entries.items())}
    entries[prefix+'SHA256SUMS.json']=(json.dumps(manifest,indent=2)+'\n').encode()
    archive=out/f'Weather-Station-Premium-V{VERSION}-DEV.zip'
    with zipfile.ZipFile(archive,'w',compression=zipfile.ZIP_DEFLATED,compresslevel=9) as z:
        for name,raw in sorted(entries.items()):
            info=zipfile.ZipInfo(name,date_time=(2026,12,4,0,0,0))
            info.compress_type=zipfile.ZIP_DEFLATED;info.external_attr=0o100644<<16
            z.writestr(info,raw,compresslevel=9)
    with zipfile.ZipFile(archive) as z:
        assert z.testzip() is None
        assert len(z.namelist())==len(set(z.namelist()))
        for name,record in manifest.items():assert sha(z.read(name))==record['sha256'],name
        assert prefix+'moon-material.js' in z.namelist()
        assert prefix+'station-controls.js' in z.namelist()
        assert prefix+'premium-buttons.js' in z.namelist()
        assert prefix+'sky-evidence.js' in z.namelist()
        assert prefix+PKG_NAME in z.namelist()
        assert not any('pkg_v'+PKG_VERSION in name for name in z.namelist())
    demo=out/f'Weather-Station-Premium-V{VERSION}-DEV-Demo.html'
    demo.write_bytes(entries[prefix+'demo-standalone.html'])
    (out/f'V{VERSION}-TESTS.md').write_bytes(entries[prefix+'TESTS.md'])
    previews=out/f'Weather-Station-Premium-V{VERSION}-Previews.zip'
    with zipfile.ZipFile(previews,'w',compression=zipfile.ZIP_DEFLATED,compresslevel=9) as z:
        z.writestr('results.json',json.dumps(validation,indent=2)+'\n')
        folders=[(qa/'test-v222','regression-chromium'),(qa/'webkit','regression-webkit'),(qa/'ci-chromium','ci-chromium'),(qa/'ci-webkit','ci-webkit'),(qa/'comparisons','before-after')]
        for folder,label in folders:
            for path in sorted(folder.rglob('*')):
                if path.is_file() and (path.suffix.lower()=='.png' or path.name=='measurements.json'):z.writestr(label+'/'+path.relative_to(folder).as_posix(),path.read_bytes())
    artifacts=[archive,demo,out/f'V{VERSION}-TESTS.md',previews]
    if VERSION=='2.4.0':
        for name,raw in [(PKG_NAME,entries[prefix+PKG_NAME]),('Weather-Station-Premium-V2.4.0-Konfiguration.pdf',entries[prefix+'Configuration-Center-V2.4.0.pdf']),('V2.4.0-MIGRATION.md',entries[prefix+'MIGRATION.md'])]:
            destination=out/name;destination.write_bytes(raw);artifacts.append(destination)
    sums={p.name:{'sha256':sha(p.read_bytes()),'bytes':p.stat().st_size} for p in artifacts}
    (out/'SHA256SUMS.json').write_text(json.dumps({'source_commit':commit,'artifacts':sums},indent=2)+'\n',encoding='utf-8')
    print(json.dumps({'archive':str(archive),'source_commit':commit,'files':len(entries),'sha256':sums[archive.name]['sha256']},indent=2))

if __name__=='__main__':main()
