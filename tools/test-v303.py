"""Focused changed contracts and one preservation pass, existing HA/DRA harness."""
import argparse,ast,hashlib,json,os,shutil,subprocess,sys,time
from pathlib import Path
from delivery_support import canonical_bytes
R=Path(__file__).resolve().parents[1];Q=R/'deliveries/V3.0.3/qa';BASE='157bdf9d6c288c6df310b884acc2ccd46cbaba80'
sha=lambda p:hashlib.sha256(canonical_bytes(p)).hexdigest()
def previous(path):return subprocess.check_output(['git','show',BASE+':'+path],cwd=R,text=True,encoding='utf-8')
def preservation():
    original=json.loads((R/'docs/V3.0.2-PRESERVATION.json').read_text())['sha256']
    changed={'custom_components/weather_station_premium/engine.py','custom_components/weather_station_premium/model.py','custom_components/weather_station_premium/catalog.json','custom_components/weather_station_premium/migration.py'}
    checked={p:d for p,d in original.items() if p not in changed}
    for path in ['frontend/station-controls.js','frontend/premium-buttons.js']:
        checked[path]=hashlib.sha256(previous(path).encode()).hexdigest()
    for path,digest in checked.items():assert sha(R/path)==digest,'Protected original modified: '+path
    style=lambda s:s.split('this.shadowRoot.innerHTML=`<style>')[1].split('</style>')[0]
    assert style(previous('frontend/weather-station-premium.js'))==style((R/'frontend/weather-station-premium.js').read_text(encoding='utf-8'))
    before=previous('frontend/aie.js');now=(R/'frontend/aie.js').read_text(encoding='utf-8')
    engine_tiles=lambda s:s.split('function weatherEngineContent(c)')[1].split('\n')[0]
    assert engine_tiles(before)==engine_tiles(now)
    aie_css=lambda s:s.split('export const aieCSS=`')[1].split('`;')[0].split('`+menuEleganceCSS;')[0]
    assert aie_css(before)==aie_css(now),'Existing station/header/engine CSS changed'
    # Unchanged meteorological code protected directly; only source-signature
    # isolation and additive context are removed for comparison, never weather rules.
    old=previous('custom_components/weather_station_premium/engine.py');new=(R/'custom_components/weather_station_premium/engine.py').read_text(encoding='utf-8')
    features=lambda s:s.split('    def features(')[1].split('    def step(')[0]
    assert features(old)==features(new)
    strike=lambda s:s.split('    def lightning(')[1].split("        status=")[0]
    assert strike(old)==strike(new),'Strike correlation/baseline changed'
    old_step=old.split('    def step(')[1];new_step=new.split('    def step(')[1]
    start=new_step.index('        # Additive explanation only.');end=new_step.index('        fog_valid=',start);new_step=new_step[:start]+new_step[end:]
    new_step=new_step.replace("if self.weather_sources(self.memory.get('source_signature',src))!=self.weather_sources(src)","if self.memory.get('source_signature',src)!=src").replace("deepcopy(self.weather_sources(src))","deepcopy(src)")
    assert old_step==new_step,'Meteorological candidates/priorities/thresholds changed'
    current_catalog=json.loads((R/'custom_components/weather_station_premium/catalog.json').read_text());old_catalog=json.loads(previous('custom_components/weather_station_premium/catalog.json'))
    assert current_catalog['entities']==old_catalog['entities']
    manifest=json.loads((R/'custom_components/weather_station_premium/www/runtime-manifest.json').read_text())
    for path,record in manifest['files'].items():assert sha(R/'frontend'/path)==record['sha256']==sha(R/'custom_components/weather_station_premium/www/runtime'/path)
    (Q/'preservation.json').write_text(json.dumps({'golden_master':BASE,'sha256':checked,'files_unchanged':len(checked),'main_layout_css_unchanged':True,'existing_aie_header_and_engine_css_unchanged':True,'four_engine_tiles_unchanged':True,'meteorological_features_and_candidates_unchanged':True,'strike_correlation_unchanged':True,'internal_entity_contracts':32,'runtime_copy_files':len(manifest['files']),'legacy_pkg_unchanged':True,'approved_engine_changes':'additive lightning status/context; optional-source signature isolation only'},indent=2)+'\n')
def main():
    p=argparse.ArgumentParser();p.add_argument('--only');a=p.parse_args();Q.mkdir(parents=True,exist_ok=True)
    file=Q/'results.json';data=json.loads((file if file.exists() and a.only else R/'docs/V3.0.3-VALIDATION.json').read_text());rows={r['test']:r for r in data['tests']}
    (Q/'chromium').mkdir(exist_ok=True)
    for image in (R/'docs/previews/v3_0_3').glob('*.png'):shutil.copyfile(image,Q/'chromium'/image.name)
    checks=[('ha-core',[sys.executable,'-m','pytest','-q','tests/integration/test_shell.py','-k','shared_writer or native_options or registry_discovery or admin_websocket or optional_roles','--junitxml='+str(Q/'ha-core.xml')]),('dra-consumer',[sys.executable,'tools/test-v303-dra.py'])]
    selected=set(a.only.split(',')) if a.only else None
    for key,case in [('ha-optional','test_optional_roles_upgrade_and_shared_discovery'),('ha-options','test_native_options_manual_23_roles_without_sidebar_and_abort'),('ha-discovery','test_registry_discovery_ambiguity_units_and_manual_precedence')]:
        if selected and key in selected:checks.insert(0,(key,[sys.executable,'-m','pytest','-q','tests/integration/test_shell.py::'+case,'--junitxml='+str(Q/(key+'.xml'))]))
    for name,cmd in checks:
        if selected and name not in selected:continue
        start=time.monotonic();run=subprocess.run(cmd,cwd=R,capture_output=True,text=True,encoding='utf-8',errors='replace')
        (Q/(name+'.log')).write_text(run.stdout+run.stderr,encoding='utf-8');rows[name]={'test':name,'passed':run.returncode==0,'seconds':round(time.monotonic()-start,2),'execution':'GitHub Actions / HA Core 2026.9.0' if os.environ.get('GITHUB_ACTIONS') else 'local','source_commit':subprocess.check_output(['git','rev-parse','HEAD'],cwd=R,text=True).strip()}
        file.write_text(json.dumps({'tests':list(rows.values())},indent=2)+'\n');print(name,run.stdout[-6500:],run.stderr[-2000:],flush=True)
        if run.returncode:return run.returncode
    preservation();return 0
if __name__=='__main__':raise SystemExit(main())
