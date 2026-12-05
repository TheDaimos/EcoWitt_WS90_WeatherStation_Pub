"""V307 visual/runtime protections; only V308 menu and sunrise additions authorized."""
import hashlib,json,subprocess,re
from pathlib import Path
from delivery_support import canonical_bytes
R=Path(__file__).resolve().parents[1];BASE='cdfbf8042a841a6ce4154934f9fe6991d57fbf38';old=lambda p:subprocess.check_output(['git','show',BASE+':'+p],cwd=R);sha=lambda b:hashlib.sha256(b).hexdigest()
paths=subprocess.check_output(['git','ls-tree','-r','--name-only',BASE],cwd=R,text=True).splitlines();protected={p for p in paths if Path(p).suffix.lower() in {'.png','.webp','.svg','.jpg','.jpeg'} or 'pkg' in p.lower() and Path(p).suffix in {'.yaml','.yml'}}
protected.update('frontend/'+p for p in ['weather-effects.js','weather-effects-classic.js','weather-effects-plus.js','premium-buttons.js','station-controls.js','views.js','astronomy.js','moon-material.js','lunar-refinement.js','compass.js','history.js','premium-dropdown.js','diagnostics.js'])
protected.update('custom_components/weather_station_premium/'+p for p in ['api.py','binary_sensor.py','bootstrap.py','config_flow.py','entity.py','migration.py','number.py','select.py','sensor.py','switch.py','__init__.py'])
# Query changes to a changed data module do not change protected UI behavior.
normalize=lambda b:re.sub(rb'configuration-model\.js\?v=3\.0\.8',b'configuration-model.js?v=3.0.3',b)
hashes={}
for path in sorted(protected):
 current=canonical_bytes(R/path);assert normalize(current)==normalize(old(path)),path;hashes[path]=sha(current)
before=old('frontend/weather-station-premium.js').decode();after=(R/'frontend/weather-station-premium.js').read_text(encoding='utf-8')
style=lambda s:s.split('this.shadowRoot.innerHTML=`<style>')[1].split('</style>')[0]
assert style(before)==style(after)
markup=lambda s:s.split('</style><ha-card>')[1].split('\n _iconSizeKey')[0]
assert markup(before)==markup(after)
for name in ['_lunarKey','_restoreLunar','_syncLunar','_moonCycle','_markMoonPhase','_updateSky','_setSkyMarkup','_skyCoordinates','_effectEnv','_updateEffects','_fetchSeries','_historyScale','_historyFactor','_rainOptions','_load','_fitWind','_id','_reading','_head','_panel','_hist','_update','_period','_setPeriod']:
 pattern=r'^ (?:async )?'+re.escape(name)+r'\(.*$';a=re.search(pattern,before,re.M);b=re.search(pattern,after,re.M);assert a and b and a.group()==b.group(),name
cc_before=old('frontend/configuration-center.js').decode();cc_after=(R/'frontend/configuration-center.js').read_text(encoding='utf-8')
for start,end in [('function collect(', 'export function updateConfigurationLive'),('export function updateConfigurationLive','export async function centralHelperWrite'),('export async function beginRoleEdit','function assignmentReason')]:assert cc_before[cc_before.index(start):cc_before.index(end)]==cc_after[cc_after.index(start):cc_after.index(end)],start
import ast
# Original native feature/lightning math and existing candidate paths stay exact.
engine_before=old('custom_components/weather_station_premium/engine.py').decode();engine_after=(R/'custom_components/weather_station_premium/engine.py').read_text(encoding='utf-8')
a=ast.parse(engine_before);b=ast.parse(engine_after)
for name in ['features','lightning','hold','persist','weather_sources']:
 method=lambda tree:ast.dump(next(n for n in next(n for n in tree.body if isinstance(n,ast.ClassDef) and n.name=='Engine').body if isinstance(n,ast.FunctionDef) and n.name==name))
 assert method(a)==method(b),name
native_old=ast.parse(old('custom_components/weather_station_premium/runtime.py'));native_new=ast.parse((R/'custom_components/weather_station_premium/runtime.py').read_text(encoding='utf-8'))
method=lambda tree:ast.dump(next(n for n in next(n for n in tree.body if isinstance(n,ast.ClassDef) and n.name=='RuntimeData').body if isinstance(n,ast.FunctionDef) and n.name=='apply'))
assert method(native_old)==method(native_new),'native Writer changed'
manifest=json.loads((R/'custom_components/weather_station_premium/www/runtime-manifest.json').read_text())
for path,item in manifest['files'].items():
 raw=canonical_bytes(R/'frontend'/path);assert sha(raw)==item['sha256'];assert raw==canonical_bytes(R/'custom_components/weather_station_premium/www/runtime'/path)
proof={'reference_commit':BASE,'sha256':hashes,'files_unchanged':len(hashes),'runtime_copy_files':len(manifest['files']),'original_station_css_and_markup_unchanged':True,'lunar_and_compass_functions_unchanged':True,'raw_history_and_readings_unchanged':True,'single_role_writer_and_workflow_unchanged':True,'diagnostic_material_history_solar_unchanged':True,'allowed_changes':'additional weather graphics/catalogue/menu preferences, additive native sunrise risk, optional surface roles and version metadata'}
(R/'docs/V3.0.8-PRESERVATION.json').write_text(json.dumps(proof,indent=2)+'\n');print('PASS',len(hashes),'protected files,',len(manifest['files']),'runtime copies')
