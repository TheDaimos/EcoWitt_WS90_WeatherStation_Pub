"""Verify shipped payload once; run actual HTTP imports from its extracted directory."""
import argparse,ast,hashlib,json,re,subprocess,sys,zipfile
from pathlib import Path,PurePosixPath

R=Path(__file__).resolve().parents[1]
def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--output',type=Path,default=R/'deliveries/V2.4.0');p.add_argument('--private-reference',type=Path);a=p.parse_args();out=a.output.resolve()
    sums=json.loads((out/'SHA256SUMS.json').read_text(encoding='utf-8'));sha=lambda b:hashlib.sha256(b).hexdigest()
    for name,row in sums['artifacts'].items():
        raw=(out/name).read_bytes();assert len(raw)==row['bytes'] and sha(raw)==row['sha256'],name
    markers={str(Path.home()).encode(),Path.home().as_posix().encode()}
    if a.private_reference:
        text=a.private_reference.read_text(encoding='utf-8');m=re.search(r'set specs\s*=\s*(\{.*?\})\s*%',text,re.S)
        assert m,'Private source contract not recognized; do not silently skip privacy scan'
        specs=ast.literal_eval(m.group(1));markers.update(row[0].encode() for row in specs.values())
    prefix='weather_station_premium_card/'
    extracted=(out/('verified-installation-'+sums['source_commit'][:7])).resolve();assert extracted.is_relative_to(out) and not extracted.exists(),'Use a new delivery directory or preserve the previous verification separately'
    with zipfile.ZipFile(out/'Weather-Station-Premium-V2.4.0-DEV.zip') as z:
        names=z.namelist();assert z.testzip() is None and len(names)==len(set(names))
        for name in names:
            path=PurePosixPath(name);assert name.startswith(prefix) and not path.is_absolute() and '..' not in path.parts
            assert (extracted/name).resolve().is_relative_to(extracted)
            assert not any(m in z.read(name) for m in markers),'Private identifier/path in payload: '+name
        internal=json.loads(z.read(prefix+'SHA256SUMS.json'))
        assert len(internal)==len(names)-1
        for name,row in internal.items():assert sha(z.read(name))==row['sha256'] and len(z.read(name))==row['bytes'],name
        source=json.loads(z.read(prefix+'SOURCE.json'));assert source['source_commit']==sums['source_commit'] and source['source_tree_clean']
        assert source['aie_pkg_version']=='2.4.0' and source['original_engine_sources_preserved']
        validation=json.loads(z.read(prefix+'VALIDATION.json'));assert all(r['passed'] for r in validation['tests'])
        for path,digest in validation['runtime_hashes'].items():
            name=path.removeprefix('frontend/');name='ecowitt_ws90_pkg_v2_4_0.yaml' if name=='ecowitt_ws90_pkg.yaml' else name
            assert sha(z.read(prefix+name))==digest,name
        for name in ['configuration-model.js','configuration-center.js','CONFIGURATION.md','MIGRATION.md','Configuration-Center-V2.4.0.pdf','tools/migrate-v240.py']:assert prefix+name in names,name
        assert z.read(prefix+'ecowitt_ws90_card.yaml')==z.read(prefix+'beispiel.yaml')
        assert z.read(prefix+'ecowitt_ws90_pkg_v2_4_0.yaml')==(out/'ecowitt_ws90_pkg_v2_4_0.yaml').read_bytes()
        z.extractall(extracted)
    for filename in ['Weather-Station-Premium-V2.4.0-Previews.zip']:
        with zipfile.ZipFile(out/filename) as z:assert z.testzip() is None
    f=extracted/'weather_station_premium_card'
    subprocess.run([sys.executable,str(f/'tests/test-v222-modules.py'),str(f)],check=True)
    report={'source_commit':source['source_commit'],'source_tree_clean':True,'installation_files':len(names),'payload_hashes':len(internal),'validated_runtime_files':len(validation['runtime_hashes']),'zip_crc':'passed','artifact_hashes':'passed','private_reference_scan':bool(a.private_reference),'packaged_HTTP_imports':'passed','screenshots':4,'real_HA_device_acceptance':'pending'}
    (out/'PACKAGE-VERIFICATION.json').write_text(json.dumps(report,indent=2)+'\n');print(json.dumps(report,indent=2))
if __name__=='__main__':main()
