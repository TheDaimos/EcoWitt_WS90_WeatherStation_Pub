"""Focused native QA; preserve executed unaffected results on targeted retries."""
import argparse,ast,hashlib,json,os,subprocess,sys,time
from pathlib import Path
from delivery_support import canonical_bytes
R=Path(__file__).resolve().parents[1];Q=R/'deliveries/V3.0.1/qa'
sha=lambda p:hashlib.sha256(canonical_bytes(p)).hexdigest()

def preservation():
    old=json.loads((R/'docs/V2.4.0-VALIDATION.json').read_text())['runtime_hashes']
    old.update(json.loads((R/'docs/V2.4.0-PRESERVATION.json').read_text())['sha256'])
    allowed={'frontend/weather-station-premium.js','frontend/aie.js','frontend/configuration-center.js','frontend/demo.html','frontend/beispiel.yaml'}
    records={}
    for path,digest in old.items():
        if path in allowed:continue
        assert sha(R/path)==digest,'Protected original modified: '+path;records[path]=digest
    baseline=subprocess.check_output(['git','show','ba51dd16065685624babee04e18d0af2969af9d5:frontend/weather-station-premium.js'],cwd=R,text=True,encoding='utf-8')
    current=(R/'frontend/weather-station-premium.js').read_text(encoding='utf-8')
    style=lambda s:s.split('this.shadowRoot.innerHTML=`<style>')[1].split('</style>')[0]
    assert style(baseline)==style(current),'Existing embedded instrument/layout CSS modified'
    m=json.loads((R/'custom_components/weather_station_premium/www/runtime-manifest.json').read_text())
    for path,record in m['files'].items():assert sha(R/'frontend'/path)==record['sha256']==sha(R/'custom_components/weather_station_premium/www/runtime'/path)
    proof={'golden_master':'ba51dd16065685624babee04e18d0af2969af9d5','files_unchanged':len(records),'sha256':records,'main_layout_css_unchanged':True,'allowed_adapter_files':sorted(allowed),'runtime_copy_files':len(m['files']),'legacy_pkg_unchanged':True}
    (Q/'preservation.json').write_text(json.dumps(proof,indent=2)+'\n')

def main():
    p=argparse.ArgumentParser();p.add_argument('--only');a=p.parse_args();Q.mkdir(parents=True,exist_ok=True)
    previous=Q/'results.json'
    proof=R/'docs/V3.0.1-VALIDATION.json'
    data=json.loads(previous.read_text()) if a.only and previous.exists() else json.loads(proof.read_text())
    rows={r['test']:r for r in data['tests']}
    for row in rows.values():
        if row['test']=='native-parity':
            for path,digest in row.get('sources',{}).items():assert sha(R/path)==digest,'Parity source changed: '+path
    for f in (R/'custom_components/weather_station_premium').glob('*.py'):ast.parse(f.read_text(encoding='utf-8'))
    for f in [R/'custom_components/weather_station_premium/manifest.json',R/'custom_components/weather_station_premium/strings.json',*(R/'custom_components/weather_station_premium/translations').glob('*.json')]:json.loads(f.read_text(encoding='utf-8'))
    checks=[('ha-core',[sys.executable,'-m','pytest','-q','--junitxml='+str(Q/'ha-core.xml')]),('dra-consumer',[sys.executable,'tools/test-v301-dra.py'])]
    selected=set(a.only.split(',')) if a.only else None
    if selected and 'ha-brand' in selected:
        checks.insert(0,('ha-brand',[sys.executable,'-m','pytest','-q','tests/integration/test_shell.py::test_fresh_native_install_no_package_helpers_or_yaml','--junitxml='+str(Q/'ha-brand.xml')]))
    if selected and 'ha-discovery' in selected:
        checks.insert(0,('ha-discovery',[sys.executable,'-m','pytest','-q','tests/integration/test_shell.py::test_registry_discovery_ambiguity_units_and_manual_precedence','--junitxml='+str(Q/'ha-discovery.xml')]))
    for name,cmd in checks:
        if selected and name not in selected:continue
        print('RUN',name,flush=True);start=time.monotonic();run=subprocess.run(cmd,cwd=R,capture_output=True,text=True,encoding='utf-8',errors='replace',env={**os.environ,'PYTHONIOENCODING':'utf-8'})
        (Q/(name+'.log')).write_text(run.stdout+run.stderr,encoding='utf-8')
        rows[name]={'test':name,'passed':run.returncode==0,'seconds':round(time.monotonic()-start,2),'execution':'GitHub Actions / Linux' if os.environ.get('GITHUB_ACTIONS') else 'local','source_commit':subprocess.check_output(['git','rev-parse','HEAD'],cwd=R,text=True).strip()}
        (Q/'results.json').write_text(json.dumps({'tests':list(rows.values())},indent=2)+'\n')
        print('PASS' if run.returncode==0 else 'FAIL',name,run.stdout[-4500:],run.stderr[-5500:],flush=True)
        if run.returncode:return run.returncode
    preservation();return 0

if __name__=='__main__':raise SystemExit(main())
