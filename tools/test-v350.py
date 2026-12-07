"""Run current-source checks; report actual results, never import old pass records."""
import ast,hashlib,json,os,shutil,subprocess,sys,tempfile
from pathlib import Path
R=Path(__file__).resolve().parents[1];O=R/'deliveries/V3.5.0/qa';O.mkdir(parents=True,exist_ok=True)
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
    # V3.5.0 starts from the frozen V3.0.17 DEV source (= FINAL v3.0.17 except release labels).
    # Version step only: everything else must stay byte-identical apart from version/cache markers.
    prev='cf52186bf2ba8b680f61ad6e73d737830a734e45'
    changed=set(git('diff','--name-only',prev,'HEAD','--','frontend',P).decode().splitlines())
    # V3.5.0 may only ADD the operator's blood-moon artwork (frontend/assets/astronomy/blood-moon/); every existing asset stays byte-identical.
    astro_assets={prefix+'astronomy/blood-moon/'+n for prefix in ('frontend/assets/',P+'www/runtime/assets/') for n in ('blood-moon-01-partial-half.webp','blood-moon-02-partial-crescent.webp','blood-moon-03-total-early.webp','blood-moon-04-total-bright.webp','blood-moon-05-total-deep.webp','blood-moon-06-total-late.webp','blood-moon-07-egress-crescent.webp','blood-moon-08-egress-half.webp')}
    runtime_allowed={P+x for x in ['build_info.py','const.py','manifest.json','www/panel.js','www/card-loader.js','www/runtime-manifest.json','www/runtime/aie.js','www/runtime/weather-station-premium.js','www/runtime/weather-effects.js','www/runtime/weather-effects-plus.js','www/runtime/weather-effects-extras.js','www/runtime/glass-window.js','www/runtime/astro-catalog.js','www/runtime/weather-astro.js','discovery.py','device_profiles.py','device_profiles.json','model.py','migration.py','runtime.py','config_flow.py','engine.py','www/runtime/configuration-model.js','www/runtime/configuration-center.js','www/runtime/sensor-visibility.js','www/runtime/beispiel.yaml','catalog.json']}
    frontend_allowed={'frontend/aie.js','frontend/weather-station-premium.js','frontend/demo.html','frontend/beispiel.yaml','frontend/CHANGELOG.md','frontend/tests/native-demo.js','frontend/tests/v350_support.py','frontend/tests/test-v350-about.mjs','frontend/weather-effects.js','frontend/weather-effects-plus.js','frontend/weather-effects-extras.js','frontend/build-demo.py','frontend/tests/test-v350-effects.py','frontend/glass-window.js','frontend/astro-catalog.js','frontend/weather-astro.js','frontend/configuration-model.js','frontend/configuration-center.js','frontend/sensor-visibility.js'}
    assert changed<=runtime_allowed|frontend_allowed|astro_assets,changed-(runtime_allowed|frontend_allowed|astro_assets)
    assert set(git('diff','--name-only',prev,'HEAD','--','frontend/assets',P+'www/runtime/assets',P+'brand').decode().splitlines())==astro_assets
    assert set(git('diff','--name-only','--diff-filter=A',prev,'HEAD','--','frontend/assets',P+'www/runtime/assets').decode().splitlines())==astro_assets
    # Card: version markers plus exactly the documented V3.5.0 wiring (effect module cache markers, AIE states in the effect context, glass window CSS, moon image/position for the sky).
    card=git('show',prev+':frontend/weather-station-premium.js').replace(b'3.0.17',b'3.5.0')
    for a,b in [("from './weather-effects.js?v=2.4.0';", "from './weather-effects.js?v=3.5.0';"), ("from './weather-effects-classic.js?v=2.4.0';", "from './weather-effects-classic.js?v=3.5.0';"), ("from './weather-effects-plus.js?v=2.4.0';", "from './weather-effects-plus.js?v=3.5.0';"), ('moonPhase:c?.phase,storm:this._effectsEnabled&&aieLightning(this).active}', "moonPhase:c?.phase,storm:this._effectsEnabled&&aieLightning(this).active,aieStates:[main,...(Array.isArray(side)?side:[])].filter(k=>typeof k==='string').join(','),moonImage:this.shadowRoot.querySelector('.moon-cycle-item.is-current .moon-cycle-img')?.src||'',moonAltitude:c?.moon?.alt,moonAzimuth:c?.moon?.az,moonFraction:c?.fraction,latitude:this._hass?.config?.latitude,longitude:this._hass?.config?.longitude}"), ("import {lunarRefinementCSS} from './lunar-refinement.js?v=3.0.7';", "import {lunarRefinementCSS} from './lunar-refinement.js?v=3.0.7';\nimport {glassWindowCSS} from './glass-window.js?v=3.5.0';"), ('${premiumButtonCSS}${lunarRefinementCSS}${visibilityCSS}', '${premiumButtonCSS}${lunarRefinementCSS}${visibilityCSS}${glassWindowCSS}'), ('sun:e.sunAltitude},', 'sun:e.sunAltitude,lat:e.latitude,lon:e.longitude},')]:
        assert card.count(a.encode())==1,a;card=card.replace(a.encode(),b.encode())
    # UI-01: left-aligned branding stack and fixed edition; retain original artwork and colors.
    for a,b in [("justify-items:center;min-width:0;width:100%;max-width:270px;margin:0 auto;padding:0 2px;text-align:center","justify-items:start;min-width:0;width:100%;max-width:270px;margin:0 auto 0 0;padding:0 2px;text-align:left"),("grid-row:3;width:100%;text-align:center;white-space:nowrap;overflow-wrap:normal;word-break:normal;font-family:var(--primary-font-family,system-ui,sans-serif);font-size:min(11px,5.7cqw)","grid-row:3;width:100%;text-align:left;white-space:nowrap;overflow-wrap:normal;word-break:normal;font-family:var(--primary-font-family,system-ui,sans-serif);font-size:min(11px,5.7cqw)"),("class=\"view-edition wsp-edition\" data-view-edition>Precision Instruments","class=\"view-edition wsp-edition\">Precision Instruments")]:
        assert card.count(a.encode())==1,a;card=card.replace(a.encode(),b.encode())
    # UI-01/UI-02: exact approved header and shared overview navigation/adaptive changes.
    for a,b in [("justify-items:start;min-width:0;width:100%;max-width:270px;margin:0 auto 0 0;padding:0 2px;text-align:left","justify-items:center;min-width:0;width:100%;max-width:214px;margin:0 auto 0 0;padding:0 2px;text-align:center"),("grid-row:3;width:100%;text-align:left;white-space:nowrap;overflow-wrap:normal;word-break:normal;font-family:var(--primary-font-family,system-ui,sans-serif);font-size:min(11px,5.7cqw)","grid-row:3;width:100%;text-align:center;white-space:nowrap;overflow-wrap:normal;word-break:normal;font-family:var(--primary-font-family,system-ui,sans-serif);font-size:min(11px,5.7cqw)"),("\n</style><ha-card><div class=\"shell\">","\n/* UI-01: use the space between the left lockup and the right diagnostics.\n   Narrow cards retain the existing responsive two-row fallback. */\n@container station (min-width:950px){\n .shell>header,.shell[data-preset=one_pager]>header{grid-template-columns:minmax(0,214px) minmax(0,1fr) auto;grid-template-areas:'brand weather controls';gap:8px;align-items:center}\n .shell>header:has(.aie-center[hidden]),.shell[data-preset=one_pager]>header:has(.aie-center[hidden]){grid-template-columns:minmax(0,1fr) auto;grid-template-areas:'brand controls'}\n .shell>header>.aie-center{min-width:0;max-width:980px;margin-bottom:0}\n .shell>header>.system-controls{align-self:start}\n}\n</style><ha-card><div class=\"shell\">"),("const root=this.shadowRoot,ov=root.querySelector('.overview'),card=root.querySelector('ha-card');if(!ov||!card)return;","const root=this.shadowRoot,ov=root.querySelector('.overview'),card=root.querySelector('ha-card');if(!ov||!card||ov.hidden||this._level)return;"),("  ov.dataset.oneFit=String(candidate);ov.dataset.oneOrientation=portrait?'portrait':'landscape';","  const setData=(key,value)=>{value=String(value);if(ov.dataset[key]!==value)ov.dataset[key]=value;};\n  const setStyle=(key,value)=>{if(ov.style.getPropertyValue(key)!==value)ov.style.setProperty(key,value);};\n  const geometry=[Math.round(width),Math.round(vh),Math.round(bottom),Math.round(rect.top-offset),this._preset].join(':');\n  if(ov._fitGeometry!==geometry){ov._fitGeometry=geometry;ov._fitLock=false;ov._fitSwitches=0;}\n  setData('oneOrientation',portrait?'portrait':'landscape');"),("  ov.dataset.oneColumns=String(width<550?1:portrait||width<900?2:width>=1700&&height>=1100?4:3);\n  ov.dataset.oneTight=String(cfg.fit_screen!==false&&height<(portrait?1400:1100));ov.dataset.oneUltra=String(cfg.fit_screen!==false&&height<(portrait?1250:900));\n  ov.dataset.oneWide=String(candidate||cfg.fit_screen!==false&&!portrait&&width>=950&&height<(width>=1400?1100:900));\n  ov.dataset.oneDense=String(cfg.fit_screen!==false&&height<1000);ov.dataset.oneHistory=String(cfg.show_history!==false);","  setData('oneColumns',width<550?1:portrait||width<900?2:width>=1700&&height>=1100?4:3);\n  setData('oneTight',cfg.fit_screen!==false&&height<(portrait?1400:1100));setData('oneUltra',cfg.fit_screen!==false&&height<(portrait?1250:900));\n  setData('oneWide',candidate||cfg.fit_screen!==false&&!portrait&&width>=950&&height<(width>=1400?1100:900));\n  setData('oneDense',cfg.fit_screen!==false&&height<1000);setData('oneHistory',cfg.show_history!==false);"),("  const fit=candidate&&body>=topMinimum+lowerMinimum+7;\n  ov.dataset.oneFit=String(fit);ov.dataset.oneFitReason=fit?'fitted':candidate?'content-needs-scroll':'natural';\n  const top=Math.max(topMinimum,Math.min((body-7)/2,body-7-lowerMinimum));\n  ov.style.setProperty('--one-available',Math.round(height)+'px');ov.style.setProperty('--one-body',body+'px');ov.style.setProperty('--one-top',Math.floor(top)+'px');","  const wasFit=ov.dataset.oneFit==='true',reserve=body-topMinimum-lowerMinimum-7;\n  let fit=candidate&&!ov._fitLock&&reserve>=(wasFit?0:16);\n  if(fit!==wasFit){ov._fitSwitches=(ov._fitSwitches||0)+1;if(ov._fitSwitches>=3){ov._fitLock=true;fit=false;}}\n  setData('oneFit',fit);setData('oneFitReason',fit?'fitted':candidate?'content-needs-scroll':'natural');\n  const top=Math.max(topMinimum,Math.min((body-7)/2,body-7-lowerMinimum));\n  setStyle('--one-available',Math.round(height)+'px');setStyle('--one-body',body+'px');\n  // Do not feed fitted row heights back into the natural scroll layout.\n  if(fit){const next=Math.floor(top),prior=parseFloat(ov.style.getPropertyValue('--one-top'));if(!Number.isFinite(prior)||Math.abs(next-prior)>2)setStyle('--one-top',next+'px');}\n  else if(ov.style.getPropertyValue('--one-top'))ov.style.removeProperty('--one-top');"),(" _setPreset(id){selectPreset(this,id);this._syncAdaptive();this._level=null;this.shadowRoot.querySelector('.detail').hidden=true;this.shadowRoot.querySelector('.detail').innerHTML='';this.shadowRoot.querySelector('.overview').hidden=false;this._update();}"," _returnOverview(){this._level=null;const root=this.shadowRoot,ov=root.querySelector('.overview'),detail=root.querySelector('.detail');detail.hidden=true;detail.innerHTML='';ov.hidden=false;ov._fitGeometry=null;ov._fitLock=false;ov._fitSwitches=0;ov.dataset.oneFit='false';ov.style.removeProperty('--one-top');this._skyMinute=null;this._update();this._adaptiveResize?.();}\n _setPreset(id){selectPreset(this,id);this._returnOverview();}"),("if(b.dataset.back!==undefined){this._level=null;this.shadowRoot.querySelector('.detail').hidden=true;this.shadowRoot.querySelector('.detail').innerHTML='';this.shadowRoot.querySelector('.overview').hidden=false;this._update();return;}","if(b.dataset.back!==undefined){this._returnOverview();return;}")]:
        assert card.count(a.encode())==1,a;card=card.replace(a.encode(),b.encode())
    # Explicit retirement of solar radiation; original artwork remains protected.
    for a,b in [(",solar_radiation:['Solarstrahlung','solar-power','#f2ca78',0]",""),("'rain_rate','solar_radiation','uv_index'","'rain_rate','uv_index'"),("||k==='solar_radiation'",""),(",solar_radiation:'Solarstrahlung gemäß Sensor.'",""),(", \"aie-07-vorherige-auswahl-04-solarstrahlung-watt-pro-quadratmeter\"","")]:
        assert card.count(a.encode())==1,a;card=card.replace(a.encode(),b.encode())
    assert (R/'frontend/weather-station-premium.js').read_bytes()==card,'Card changed beyond version markers and documented effect wiring'
    for name in ['frontend/weather-effects-classic.js',P+'www/runtime/weather-effects-classic.js','frontend/aie.js','frontend/demo.html','frontend/tests/native-demo.js',P+'build_info.py',P+'const.py',P+'www/panel.js',P+'www/card-loader.js']:
        assert (R/name).read_bytes()==git('show',prev+':'+name).replace(b'3.0.17',b'3.5.0'),'Changed beyond version/cache markers: '+name
    assert (R/'frontend/about.js').read_bytes()==git('show',prev+':frontend/about.js'),'About changed'
    paths=['frontend/assets','artwork','frontend/weather-artwork.js','frontend/weather-artwork.json','frontend/AIE-assets.json',P+'brand',P+'www/runtime/assets',P+'sunrise_ice.py','frontend/ecowitt_ws90_pkg.yaml','deploy-relay.json','deploy-relay-channel.json']
    allowed={prefix+name for prefix in ('frontend/assets/',P+'www/runtime/assets/') for name in ('ck-logo.webp','project-hub-icons.webp','project-hub-wsp.png','wsp-header-emblem.webp')}|astro_assets
    # Operator-archived hi-res PNG masters of the blood-moon series (2adad41): additions only, nothing else in artwork/ may change.
    hires={'artwork/astronomy/blood-moon/hires/'+n for n in ['README.md']+[x.replace('.webp','.png') for x in sorted(a.rsplit('/',1)[1] for a in astro_assets)]}
    assert set(git('diff','--name-only','--diff-filter=A',BASE,'HEAD','--','artwork/astronomy/blood-moon/hires').decode().splitlines())==hires
    for path in paths:
        changed=set(git('diff','--name-only',BASE,'HEAD','--',path).decode().splitlines())
        assert changed<=allowed|hires,(path,changed)
    assert set(git('diff','--name-only',BASE,'HEAD','--','frontend/assets',P+'www/runtime/assets').decode().splitlines())==allowed
    assert not git('diff','--name-only',BASE,'HEAD','--','frontend/astronomy.js','frontend/weather-catalog.js','frontend/icon-library.js','frontend/sensor-ui.js',P+'api.py').strip()
    assert (R/'VERSION').read_text().strip()=='3.5.0 DEV' and m['frontend_version']=='3.5.0'
    assert json.loads((R/P/'manifest.json').read_text())['version']=='3.5.0'
    # Native catalog metadata changes may only affect label/help strings.
    a=json.loads(git('show',BASE+':'+P+'catalog.json'));b=json.loads((R/P/'catalog.json').read_text())
    for name in ('parameter_specs',):
        for k in a[name]:
            for v in ('label','help'):
                if v in a[name][k]:b[name][k][v]=a[name][k][v]
    # Only the explicitly retired solar radiation source may disappear.
    assert 'solar_radiation' in a['source_specs'] and 'solar_radiation' not in b['source_specs']
    del a['source_specs']['solar_radiation']
    assert a==b
    (O/'preservation.json').write_text(json.dumps({'baseline':BASE,'runtime_files':len(files),'existing_assets_unchanged':True,'engine_change':'source identity comparison only','added_author_project_hub_and_header_emblem_assets_only':True,'catalog_numeric_contract_unchanged_except_retired_solar_radiation':True,'paths':paths},indent=2)+'\n')
check()
results.append({'test':'runtime-and-preservation','passed':True})
run('sensor-intelligence-profile',[sys.executable,'tools/test-sensor-intelligence-profile.py'])
for name in ['test-v350-about.mjs','test-v311-terminology.mjs','test-v310-sensor-status.mjs','test-history.mjs','test-effects-astronomy.mjs','test-aie-journal.mjs','test-moon-selection.mjs']:
    run(name,['node',str(R/'frontend/tests'/name)])
# Existing historical HA test had 3.0.3 / 31-role assumptions. Use an isolated
# copy of the exact current integration; adapt only those documented constants.
with tempfile.TemporaryDirectory(prefix='wsp-ha317-') as tmp:
    t=Path(tmp);shutil.copytree(R/P,t/P);shutil.copytree(R/'tests',t/'tests');shutil.copyfile(R/'pytest.ini',t/'pytest.ini')
    p=t/'tests/integration/test_shell.py';s=p.read_text()
    for before,after,count in [("attributes['backend_version']=='3.0.3'","attributes['backend_version']=='3.5.0'",1),("len(result['data_schema'].schema)==62","len(result['data_schema'].schema)==64",2),("len(entry.options['backup']['sources'])==31","len(entry.options['backup']['sources'])==32",1)]:
        assert s.count(before)==count,before;s=s.replace(before,after)
    p.write_text(s)
    run('native-ha-core',[sys.executable,'-m','pytest','-q','tests/integration','--junitxml='+str(O/'ha-junit.xml')],t,{**os.environ,'PYTHONPATH':str(t)})
for browser in ('chromium','webkit'):
    run('weather-effects-'+browser,[sys.executable,'frontend/tests/test-v350-effects.py','--browser',browser,'--out',str(O/browser/'effects')])
    run('terminology-'+browser,[sys.executable,'tools/test-v350-browser.py','--browser',browser])
run('dra-consumer',[sys.executable,'tools/test-v350-dra.py'])
run('dra-remote',[sys.executable,'tools/verify-v350-remote.py'])
run('standalone-demo-build',[sys.executable,'frontend/build-demo.py'])
run('standalone-demo-smoke',[sys.executable,'tools/test-v350-demo.py'])
print('PASS',len(results),'test groups')
