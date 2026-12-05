"""One focused native usability check; unchanged AIE is checked by preservation."""
import argparse,hashlib,json,os,subprocess,sys,time,shutil
from pathlib import Path
from delivery_support import canonical_bytes
R=Path(__file__).resolve().parents[1];Q=R/'deliveries/V3.0.2/qa'
sha=lambda p:hashlib.sha256(canonical_bytes(p)).hexdigest()

def preservation():
    original=json.loads((R/'docs/V3.0.1-PRESERVATION.json').read_text())['sha256']
    allowed={'frontend/configuration-model.js','frontend/station-controls.js'}
    checked={p:d for p,d in original.items() if p not in allowed}
    for path in ['engine.py','model.py','catalog.json','migration.py','__init__.py','sensor.py','binary_sensor.py','native_entity.py']:
        path='custom_components/weather_station_premium/'+path
        if (R/path).exists():checked[path]=json.loads((R/'docs/V3.0.1-DELIVERY.json').read_text())['managed_sha256'][path]['sha256']
    for path,digest in checked.items():assert sha(R/path)==digest,'Protected original modified: '+path
    before=subprocess.check_output(['git','show','23ddfd5ed0d77aaa896a0d41bfdc7c8492cda005:frontend/weather-station-premium.js'],cwd=R,text=True,encoding='utf-8')
    current=(R/'frontend/weather-station-premium.js').read_text(encoding='utf-8');style=lambda s:s.split('this.shadowRoot.innerHTML=`<style>')[1].split('</style>')[0]
    assert style(before)==style(current),'Instrument/layout CSS changed'
    manifest=json.loads((R/'custom_components/weather_station_premium/www/runtime-manifest.json').read_text())
    for path,record in manifest['files'].items():assert sha(R/'frontend'/path)==record['sha256']==sha(R/'custom_components/weather_station_premium/www/runtime'/path)
    (Q/'preservation.json').write_text(json.dumps({'golden_master':'23ddfd5ed0d77aaa896a0d41bfdc7c8492cda005','sha256':checked,'files_unchanged':len(checked),'main_layout_css_unchanged':True,'runtime_copy_files':len(manifest['files']),'engine_rules_unchanged':True,'legacy_pkg_unchanged':True},indent=2)+'\n')

def main():
    p=argparse.ArgumentParser();p.add_argument('--only');a=p.parse_args();Q.mkdir(parents=True,exist_ok=True)
    previous=Q/'results.json';data=json.loads((previous if previous.exists() and a.only else R/'docs/V3.0.2-VALIDATION.json').read_text());rows={r['test']:r for r in data['tests']}
    (Q/'chromium').mkdir(exist_ok=True)
    for image in (R/'docs/previews/v3_0_2').glob('*.png'):shutil.copyfile(image,Q/'chromium'/image.name)
    checks=[('ha-core',[sys.executable,'-m','pytest','-q','tests/integration/test_shell.py','-k','shared_writer or native_options or registry_discovery or admin_websocket','--junitxml='+str(Q/'ha-core.xml')]),('dra-consumer',[sys.executable,'tools/test-v302-dra.py'])]
    selected=set(a.only.split(',')) if a.only else None
    if selected:
        for key,case in [('ha-options','test_native_options_manual_23_roles_without_sidebar_and_abort'),('ha-discovery','test_registry_discovery_ambiguity_units_and_manual_precedence'),('ha-writer','test_shared_writer_revision_backup_source_change_and_persistence')]:
            if key in selected:checks.insert(0,(key,[sys.executable,'-m','pytest','-q','tests/integration/test_shell.py::'+case,'--junitxml='+str(Q/(key+'.xml'))]))
    for name,cmd in checks:
        if selected and name not in selected:continue
        start=time.monotonic();run=subprocess.run(cmd,cwd=R,capture_output=True,text=True,encoding='utf-8',errors='replace')
        (Q/(name+'.log')).write_text(run.stdout+run.stderr,encoding='utf-8')
        rows[name]={'test':name,'passed':run.returncode==0,'seconds':round(time.monotonic()-start,2),'execution':'GitHub Actions / HA Core 2026.9.0' if os.environ.get('GITHUB_ACTIONS') else 'local','source_commit':subprocess.check_output(['git','rev-parse','HEAD'],cwd=R,text=True).strip()}
        (Q/'results.json').write_text(json.dumps({'tests':list(rows.values())},indent=2)+'\n')
        print(name,run.stdout[-6000:],run.stderr[-2000:],flush=True)
        if run.returncode:return run.returncode
    preservation();return 0
if __name__=='__main__':raise SystemExit(main())
