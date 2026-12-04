"""One focused integration run; --only retries affected checks without repeating others."""
import argparse,hashlib,json,os,subprocess,sys,time
from pathlib import Path
from delivery_support import canonical_bytes
R=Path(__file__).resolve().parents[1];Q=R/'deliveries/V3.0.0/qa'

def preservation():
    baseline=json.loads((R/'docs/V2.4.0-VALIDATION.json').read_text())['runtime_hashes']
    for path,digest in baseline.items():assert hashlib.sha256(canonical_bytes(R/path)).hexdigest()==digest,path
    manifest=json.loads((R/'custom_components/weather_station_premium/www/runtime-manifest.json').read_text())
    for path,record in manifest['files'].items():
        raw=(R/'custom_components/weather_station_premium/www/runtime'/path).read_bytes()
        assert raw==canonical_bytes(R/'frontend'/path),path
        assert hashlib.sha256(raw).hexdigest()==record['sha256']
    # Assets/Golden Masters outside the served tree also remain at their original commit.
    diff=subprocess.check_output(['git','diff','841dc8b59c8e6af7f00e0497811e8bce7a5e7e6c','--','artwork','frontend'],cwd=R)
    assert not diff,'Existing frontend or original artwork modified'
    proof={'source_commit':manifest['source_commit'],'source_files_unchanged':len(baseline),'served_files_byte_identical':len(manifest['files']),'original_artwork_and_entire_frontend_diff':'empty','source_sha256':baseline,'frontend_version':'2.4.0','pkg_version':'2.4.0','integration_version':'3.0.0'}
    (Q/'preservation.json').write_text(json.dumps(proof,indent=2)+'\n')

def main():
    p=argparse.ArgumentParser();p.add_argument('--only');a=p.parse_args();Q.mkdir(parents=True,exist_ok=True)
    rows={r['test']:r for r in json.loads((Q/'results.json').read_text())['tests']} if a.only and (Q/'results.json').exists() else {}
    checks=[('host-syntax',['node','--check','custom_components/weather_station_premium/www/panel.js']),('ha-core',[sys.executable,'-m','pytest','-q','--junitxml='+str(Q/'ha-core.xml')]),('dra-consumer',[sys.executable,'tools/test-v300-dra.py'])]
    checks += [('panel-'+b,[sys.executable,'tools/test-v300-panel.py','--browser',b,'--out',str(Q/b)]) for b in ['chromium','webkit']]
    selected=set(a.only.split(',')) if a.only else None
    for name,cmd in checks:
        if selected and name not in selected:continue
        print('RUN',name,flush=True);start=time.monotonic();run=subprocess.run(cmd,cwd=R,capture_output=True,text=True,encoding='utf-8',errors='replace',env={**os.environ,'PYTHONIOENCODING':'utf-8'})
        (Q/(name+'.log')).write_text(run.stdout+run.stderr,encoding='utf-8')
        rows[name]={'test':name,'passed':run.returncode==0,'seconds':round(time.monotonic()-start,2)}
        (Q/'results.json').write_text(json.dumps({'tests':list(rows.values())},indent=2)+'\n')
        print('PASS' if run.returncode==0 else 'FAIL',name,run.stdout[-1600:],run.stderr[-5500:],flush=True)
        if run.returncode:return run.returncode
    preservation();print('PASS: V2.4.0 preserved; unchanged frontend, PKG, renderers, original and runtime assets');return 0

if __name__=='__main__':raise SystemExit(main())
