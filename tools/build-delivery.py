"""Build the complete public V2.2.2 installation and self-contained demo.

Private source files are never searched for or included. Personal PKG integration
requires the separately supplied reference and is deliberately a separate step.
"""
import argparse
import hashlib
import json
import shutil
import subprocess
import sys
import zipfile
from pathlib import Path
from delivery_support import canonical_bytes,runtime_hashes

ROOT=Path(__file__).resolve().parents[1]
FRONTEND=ROOT/'frontend'
VERSION='2.2.2'
def sha(raw):return hashlib.sha256(raw).hexdigest()

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output',type=Path,default=ROOT/'deliveries/V2.2.2')
    parser.add_argument('--qa',type=Path,help='Directory containing tools/test-v222.py results')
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
        if relative=='ecowitt_ws90_pkg.yaml':relative='ecowitt_ws90_pkg_v2_2_2.yaml'
        if path.suffix.lower() not in {'.js','.mjs','.py','.json','.md','.yaml','.html','.webp','.svg','.txt','.png','.jpg','.jpeg','.gif','.woff','.woff2'}:continue
        if any(word in relative.lower() for word in ('personal','private','.local.','secret')):raise SystemExit('Unexpected private path: '+relative)
        entries[prefix+relative]=canonical_bytes(path)
    entries[prefix+'ecowitt_ws90_card.yaml']=entries[prefix+'beispiel.yaml']
    metadata={'product':'Weather Station Premium','version':VERSION+' DEV','source_commit':commit,
              'repository':'TheDaimos/EcoWitt_WS90_WeatherStation_Pub','branch':'feature/v1.3-premium-redesign',
              'personal_configuration_included':False,'original_engine_sources_preserved':True,
              'source_tree_clean':not bool(subprocess.check_output(['git','status','--porcelain'],cwd=ROOT,text=True).strip()),
              'validation_checks':len(validation['tests']),'validation_passed':True,
              'golden_masters':'Preserved in repository and separate rollback, not copied into the HA runtime directory.'}
    entries[prefix+'SOURCE.json']=(json.dumps(metadata,indent=2)+'\n').encode()
    entries[prefix+'VALIDATION.json']=(json.dumps(validation,indent=2)+'\n').encode()
    manifest={name:{'sha256':sha(raw),'bytes':len(raw)} for name,raw in sorted(entries.items())}
    entries[prefix+'SHA256SUMS.json']=(json.dumps(manifest,indent=2)+'\n').encode()
    archive=out/'Weather-Station-Premium-V2.2.2-DEV.zip'
    with zipfile.ZipFile(archive,'w',compression=zipfile.ZIP_DEFLATED,compresslevel=9) as z:
        for name,raw in sorted(entries.items()):
            info=zipfile.ZipInfo(name,date_time=(2026,12,3,0,0,0))
            info.compress_type=zipfile.ZIP_DEFLATED;info.external_attr=0o100644<<16
            z.writestr(info,raw,compresslevel=9)
    with zipfile.ZipFile(archive) as z:
        assert z.testzip() is None
        assert len(z.namelist())==len(set(z.namelist()))
        for name,record in manifest.items():assert sha(z.read(name))==record['sha256'],name
        assert prefix+'moon-material.js' in z.namelist()
        assert prefix+'station-controls.js' in z.namelist()
        assert prefix+'ecowitt_ws90_pkg_v2_2_2.yaml' in z.namelist()
        assert not any('pkg_v2.2.2' in name for name in z.namelist())
    demo=out/'Weather-Station-Premium-V2.2.2-DEV-Demo.html'
    demo.write_bytes(entries[prefix+'demo-standalone.html'])
    (out/'V2.2.2-TESTS.md').write_bytes(entries[prefix+'TESTS.md'])
    previews=out/'Weather-Station-Premium-V2.2.2-Previews.zip'
    with zipfile.ZipFile(previews,'w',compression=zipfile.ZIP_DEFLATED,compresslevel=9) as z:
        z.writestr('results.json',json.dumps(validation,indent=2)+'\n')
        for folder,label in [(qa/'test-v222','chromium'),(qa/'webkit','webkit')]:
            for path in sorted(folder.glob('*')):
                if path.suffix.lower()=='.png' or path.name=='measurements.json':z.writestr(label+'/'+path.name,path.read_bytes())
    sums={p.name:{'sha256':sha(p.read_bytes()),'bytes':p.stat().st_size} for p in (archive,demo,out/'V2.2.2-TESTS.md',previews)}
    (out/'SHA256SUMS.json').write_text(json.dumps({'source_commit':commit,'artifacts':sums},indent=2)+'\n',encoding='utf-8')
    print(json.dumps({'archive':str(archive),'source_commit':commit,'files':len(entries),'sha256':sums[archive.name]['sha256']},indent=2))

if __name__=='__main__':main()
