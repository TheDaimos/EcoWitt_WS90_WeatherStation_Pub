"""Run current-source checks; report actual results, never import old pass records."""
import ast,hashlib,json,os,shutil,subprocess,sys,tempfile
from pathlib import Path
R=Path(__file__).resolve().parents[1];O=R/'deliveries/V3.0.17/qa';O.mkdir(parents=True,exist_ok=True)
BASE='c41941aa2cdd439926cfab02afd02abf14bff27b';P='custom_components/weather_station_premium/'
results=[]
def run(name,args,cwd=R,env=None):
    rc=subprocess.run(args,cwd=cwd,env=env).returncode
    results.append({'test':name,'passed':rc==0,'returncode':rc})
    (O/'results.json').write_text(json.dumps({'source_commit':git('rev-parse','HEAD').decode().strip(),'tests':results},indent=2)+'\n')
    if rc:raise SystemExit(rc)
def git(*a):return subprocess.check_output(['git',*a],cwd=R)
def check():
    m=json.loads((R/P/'www/runtime-manifest.json').read_text());files=m['files']
    runtime=R/P/'www/runtime';assert set(files)=={p.relative_to(runtime).as_posix() for p in runtime.rglob('*') if p.is_file()}
    for p,item in files.items():
        raw=(runtime/p).read_bytes();assert raw==(R/'frontend'/p).read_bytes(),p;assert {'bytes':len(raw),'sha256':hashlib.sha256(raw).hexdigest()}==item,p
    for p in (R/P).rglob('*'):
        if p.suffix=='.py':ast.parse(p.read_bytes(),filename=str(p))
        elif p.suffix=='.js':subprocess.run(['node','--input-type=module','--check'],input=p.read_bytes(),check=True)
        elif p.suffix=='.json':json.loads(p.read_bytes())
    # Exact asset and AIE/PKG preservation against the latest branding checkpoint.
    # Integration-only dashboard update: keep prior weather modules/assets unchanged.
    prev='c6d6ce72226c976405d7bd0aa52f5e1f8070a675'
    changed=set(git('diff','--name-only',prev,'HEAD','--','frontend',P).decode().splitlines())
    runtime_allowed={P+x for x in ['__init__.py','build_info.py','const.py','manifest.json','www/panel.js','www/card-loader.js','www/runtime-manifest.json','www/runtime/about.js','www/runtime/aie.js','www/runtime/weather-station-premium.js','www/runtime/assets/wsp-header-emblem.webp']}
    frontend_allowed={'frontend/about.js','frontend/aie.js','frontend/weather-station-premium.js','frontend/demo.html','frontend/build-demo.py','frontend/beispiel.yaml','frontend/CHANGELOG.md','frontend/tests/native-demo.js','frontend/tests/v317_support.py','frontend/tests/test-v317-about.mjs','frontend/assets/wsp-header-emblem.webp'}
    assert changed<=runtime_allowed|frontend_allowed,changed-(runtime_allowed|frontend_allowed)
    assert not git('diff','--name-only',prev,'HEAD','--','frontend/assets',P+'www/runtime/assets',P+'brand').strip()
    old_card=git('show',prev+':frontend/weather-station-premium.js').replace(b'3.0.16',b'3.0.17')
    assert (R/'frontend/weather-station-premium.js').read_bytes()==old_card,'Approved header/card changed beyond version/cache markers'
    old_about=git('show',prev+':frontend/about.js').decode('utf-8')
    current_about=(R/'frontend/about.js').read_text(encoding='utf-8')
    assert current_about==old_about.replace("const local=PROJECT_HUB_HTML.replace('</style>'", "const local=PROJECT_HUB_HTML.replace('<head>',`<head><meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; script-src 'none'; style-src 'unsafe-inline'; img-src 'self' data:; base-uri 'none'; form-action 'none'; frame-src 'none'; connect-src 'none'; object-src 'none'\">`).replace('</style>'").replace('sandbox="allow-same-origin allow-popups allow-popups-to-escape-sandbox"','sandbox="allow-same-origin allow-scripts allow-popups allow-popups-to-escape-sandbox"').replace('3.0.16','3.0.17'),'Unapproved About change'
    paths=['frontend/assets','artwork','frontend/weather-artwork.js','frontend/weather-artwork.json','frontend/AIE-assets.json',P+'brand',P+'www/runtime/assets',P+'engine.py',P+'sunrise_ice.py',P+'runtime.py',P+'model.py','frontend/ecowitt_ws90_pkg.yaml','deploy-relay.json','deploy-relay-channel.json']
    allowed={prefix+name for prefix in ('frontend/assets/',P+'www/runtime/assets/') for name in ('ck-logo.webp','project-hub-icons.webp','project-hub-wsp.png','wsp-header-emblem.webp')}
    for path in paths:
        changed=set(git('diff','--name-only',BASE,'HEAD','--',path).decode().splitlines())
        assert changed<=allowed,(path,changed)
    assert set(git('diff','--name-only',BASE,'HEAD','--','frontend/assets',P+'www/runtime/assets').decode().splitlines())==allowed
    assert not git('diff','--name-only',BASE,'HEAD','--','frontend/astronomy.js','frontend/weather-catalog.js','frontend/icon-library.js','frontend/weather-effects.js','frontend/weather-effects-plus.js','frontend/sensor-ui.js','frontend/sensor-visibility.js','frontend/configuration-model.js',P+'catalog.json',P+'api.py',P+'config_flow.py').strip()
    assert (R/'VERSION').read_text().strip()=='3.0.17 DEV' and m['frontend_version']=='3.0.17'
    assert json.loads((R/P/'manifest.json').read_text())['version']=='3.0.17'
    # Native catalog metadata changes may only affect label/help strings.
    a=json.loads(git('show',BASE+':'+P+'catalog.json'));b=json.loads((R/P/'catalog.json').read_text())
    for name in ('parameter_specs',):
        for k in a[name]:
            for v in ('label','help'):
                if v in a[name][k]:b[name][k][v]=a[name][k][v]
    assert a==b
    (O/'preservation.json').write_text(json.dumps({'baseline':BASE,'runtime_files':len(files),'existing_assets_and_engine_unchanged':True,'added_author_project_hub_and_header_emblem_assets_only':True,'catalog_numeric_contract_unchanged':True,'paths':paths},indent=2)+'\n')
check()
results.append({'test':'runtime-and-preservation','passed':True})
for name in ['test-v317-about.mjs','test-v311-terminology.mjs','test-v310-sensor-status.mjs','test-history.mjs','test-effects-astronomy.mjs','test-aie-journal.mjs','test-moon-selection.mjs']:
    run(name,['node',str(R/'frontend/tests'/name)])
# Existing historical HA test had 3.0.3 / 31-role assumptions. Use an isolated
# copy of the exact current integration; adapt only those documented constants.
with tempfile.TemporaryDirectory(prefix='wsp-ha317-') as tmp:
    t=Path(tmp);shutil.copytree(R/P,t/P);shutil.copytree(R/'tests',t/'tests');shutil.copyfile(R/'pytest.ini',t/'pytest.ini')
    p=t/'tests/integration/test_shell.py';s=p.read_text()
    for before,after,count in [("attributes['backend_version']=='3.0.3'","attributes['backend_version']=='3.0.17'",1),("len(result['data_schema'].schema)==62","len(result['data_schema'].schema)==66",2),("len(entry.options['backup']['sources'])==31","len(entry.options['backup']['sources'])==33",1)]:
        assert s.count(before)==count,before;s=s.replace(before,after)
    p.write_text(s)
    run('native-ha-core',[sys.executable,'-m','pytest','-q','tests/integration','--junitxml='+str(O/'ha-junit.xml')],t,{**os.environ,'PYTHONPATH':str(t)})
for browser in ('chromium','webkit'):
    run('terminology-'+browser,[sys.executable,'tools/test-v317-browser.py','--browser',browser])
run('dra-consumer',[sys.executable,'tools/test-v317-dra.py'])
run('dra-remote',[sys.executable,'tools/verify-v317-remote.py'])
run('standalone-demo-build',[sys.executable,'frontend/build-demo.py'])
run('standalone-demo-smoke',[sys.executable,'tools/test-v317-demo.py'])
print('PASS',len(results),'test groups')
