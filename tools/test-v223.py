"""Run V2.2.3 checks serially; preserve actual results and stdout for review."""
import argparse
import json
import os
import subprocess
import sys
import time
from pathlib import Path
from delivery_support import runtime_hashes

ROOT=Path(__file__).resolve().parents[1]
def main():
    sys.stdout.reconfigure(encoding='utf-8')
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output',type=Path,default=ROOT/'deliveries/V2.2.3/qa')
    parser.add_argument('--only',help='Comma-separated check names to rerun')
    args=parser.parse_args();out=args.output.resolve();out.mkdir(parents=True,exist_ok=True)
    env={**os.environ,'PYTHONUTF8':'1'}
    checks=[('build-demo',[sys.executable,'tools/build-demo.py'])]
    checks += [('syntax-'+p.name,['node','--check',str(p.relative_to(ROOT))]) for p in sorted((ROOT/'frontend').glob('*.js'))]
    checks += [(name,['node','frontend/tests/'+name]) for name in ['test-diagnostics.mjs','test-effects-astronomy.mjs','test-history.mjs','test-moon-selection.mjs','test-rain-setup.mjs','test-aie-journal.mjs','test-sky-evidence.mjs']]
    checks += [(name,[sys.executable,'frontend/tests/'+name]) for name in ['test-aie-pkg.py','test-aie-heartbeat.py','test-preserved-assets.py','test-v222-modules.py']]
    checks += [(name,[sys.executable,'frontend/tests/'+name,str(out/name.removesuffix('.py'))]) for name in ['test-v222.py','test-v221.py','test-views.py','test-v203.py','test-aie.py','test-v220.py','test-browser.py','test-compass-layout.py','test-v222-compass.py']]
    checks += [('test-v222-webkit',[sys.executable,'frontend/tests/test-v222.py',str(out/'webkit')])]
    checks += [(name,[sys.executable,'frontend/tests/'+name]) for name in ['test-heartbeat-diagnostic.py','test-v223-assets.py']]
    checks += [('test-analysis-pkg',[sys.executable,'tools/test-analysis-pkg.py'])]
    checks += [('test-v223-'+browser,[sys.executable,'frontend/tests/test-v223.py','--browser',browser,'--out',str(out/('ci-'+browser))]) for browser in ['chromium','webkit']]
    results=[]
    if args.only:
        names=set(args.only.split(','))
        unknown=names-{name for name,_ in checks}
        if unknown:parser.error('Unknown checks: '+', '.join(sorted(unknown)))
        checks=[check for check in checks if check[0] in names]
        if (out/'results.json').exists():
            results=[row for row in json.loads((out/'results.json').read_text(encoding='utf-8'))['tests'] if row['test'] not in names]
    for name,cmd in checks:
        print('RUN',name,flush=True);start=time.monotonic()
        run_env={**env,'WSP_TEST_BROWSER':'webkit'} if name=='test-v222-webkit' else env
        run=subprocess.run(cmd,cwd=ROOT,env=run_env,capture_output=True,text=True,encoding='utf-8',errors='replace')
        elapsed=round(time.monotonic()-start,2)
        (out/(name+'.log')).write_text(run.stdout+run.stderr,encoding='utf-8')
        results.append({'test':name,'passed':run.returncode==0,'exit_code':run.returncode,'seconds':elapsed})
        print(('PASS' if run.returncode==0 else 'FAIL'),name,elapsed,'s',flush=True)
        if run.returncode:print((run.stdout+run.stderr)[-6000:],flush=True)
        (out/'results.json').write_text(json.dumps({'date':'2026-12-03','tests':results,'runtime_hashes':runtime_hashes(ROOT)},indent=2)+'\n',encoding='utf-8')
    failed=[r['test'] for r in results if not r['passed']]
    print(json.dumps({'checks':len(results),'failed':failed,'results':str(out/'results.json')},indent=2),flush=True)
    raise SystemExit(bool(failed))

if __name__=='__main__':main()
