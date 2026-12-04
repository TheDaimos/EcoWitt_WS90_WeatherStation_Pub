"""Run focused DEV checks, generate current evidence and build complete public installation."""
import hashlib, json, os, subprocess, sys, time, zipfile
from pathlib import Path
from delivery_support import runtime_hashes

ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'deliveries/V2.3.2'
QA=OUT/'qa';QA.mkdir(parents=True,exist_ok=True)
rows=[]
checks=[('build-demo',[sys.executable,'tools/build-demo.py'])]
checks += [('syntax-'+p.name,['node','--check',str(p)]) for p in sorted((ROOT/'frontend').glob('*.js'))]
checks += [(n,['node','frontend/tests/'+n]) for n in ['test-aie-journal.mjs','test-effects-astronomy.mjs','test-sky-evidence.mjs','test-v224.mjs','test-lightning.mjs']]
checks += [(n,[sys.executable,'frontend/tests/'+n]) for n in ['test-preserved-assets.py','test-aie-pkg.py','test-aie-heartbeat.py','test-v222-modules.py','test-lightning-pkg.py']]
checks += [('mobile-header-'+b,[sys.executable,'frontend/tests/test-v232.py','--browser',b,'--out',str(QA/('ci-'+b)/'mobile-header')]) for b in ['chromium','webkit']]
for name,cmd in checks:
    print('RUN',name,flush=True)
    t=time.monotonic();run=subprocess.run(cmd,cwd=ROOT,capture_output=True,text=True,encoding='utf-8',errors='replace')
    (QA/(name+'.log')).write_text(run.stdout+run.stderr,encoding='utf-8')
    rows.append({'test':name,'passed':run.returncode==0,'exit_code':run.returncode,'seconds':round(time.monotonic()-t,2)})
    print(('PASS' if run.returncode==0 else 'FAIL'),name,run.stdout[-1800:],run.stderr[-4000:],flush=True)
    (QA/'results.json').write_text(json.dumps({'tests':rows,'runtime_hashes':runtime_hashes(ROOT)},indent=2)+'\n',encoding='utf-8')
    if run.returncode:raise SystemExit(run.returncode)
sha=subprocess.check_output(['git','rev-parse','HEAD'],cwd=ROOT,text=True).strip()
base='119fda9e851bc367f502dddbb5bf5a1a9b2e6df4'
for name in ['weather-effects.js','weather-effects-plus.js','weather-effects-classic.js','aie.js','ecowitt_ws90_pkg.yaml','station-controls.js','diagnostics.js']:
    current=(ROOT/'frontend'/name).read_bytes()
    old=subprocess.check_output(['git','show',base+':frontend/'+name],cwd=ROOT)
    assert current==old,name+' changed'
report='# V2.3.2 DEV – executed remote tests\n\nSource: '+sha+'\n\n'+str(len(rows))+' focused checks passed in simulated HA with actual Chromium and WebKit. New: 48 mobile preset/width combinations per browser, original separator, visible text and controls, narrow demo, hidden gallery, desktop/tablet isolation. Renderer, AIE, PKG and diagnostics sources byte-identical to V2.3.1. Previous complete weather and lightning suites passed in V2.3.1; not repeated for this layout-only revision. Real-device acceptance pending. Public package is generic and disabled by default; private mapping not included.\n\n'+'\n'.join('- PASS '+r['test'] for r in rows)+'\n'
report_path=QA/'test-report.md';report_path.write_text(report,encoding='utf-8')
assert not subprocess.check_output(['git','status','--porcelain'],cwd=ROOT,text=True).strip(),'Tracked checkout changed during tests'
subprocess.run([sys.executable,'tools/build-delivery.py','--output',str(OUT),'--qa',str(QA),'--report',str(report_path)],cwd=ROOT,check=True)
archive=OUT/'Weather-Station-Premium-V2.3.2-DEV.zip'
unpacked=OUT/'unpacked'
with zipfile.ZipFile(archive) as z:
    assert z.testzip() is None
    z.extractall(unpacked)
f=unpacked/'weather_station_premium_card'
manifest=json.loads((f/'SHA256SUMS.json').read_text())
for name,record in manifest.items():
    raw=(unpacked/name).read_bytes();assert hashlib.sha256(raw).hexdigest()==record['sha256'],name
subprocess.run([sys.executable,str(f/'tests/test-v222-modules.py'),str(f)],check=True)
subprocess.run([sys.executable,str(f/'tests/test-preserved-assets.py')],check=True)
(OUT/'PACKAGE-VERIFICATION.txt').write_text('Source '+sha+'\nCRC and '+str(len(manifest))+' payload hashes passed. Extracted HTTP ES modules and preserved assets tests passed.\n',encoding='utf-8')
print('COMPLETE',sha,len(rows),'checks',len(manifest),'package hashes',flush=True)
