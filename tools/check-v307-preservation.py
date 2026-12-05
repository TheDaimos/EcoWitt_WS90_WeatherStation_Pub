"""V3.0.6 protection plus the exact authorized display-only source boundary."""
import hashlib,json,subprocess,re
from pathlib import Path
from delivery_support import canonical_bytes
R=Path(__file__).resolve().parents[1];BASE='1eb6e5534ae78a86bbac2831abc8b6d46e3dd1a5'
sha=lambda b:hashlib.sha256(b).hexdigest()
old=lambda p:subprocess.check_output(['git','show',BASE+':'+p],cwd=R)
paths=subprocess.check_output(['git','ls-tree','-r','--name-only',BASE],cwd=R,text=True).splitlines()
protected={p for p in paths if Path(p).suffix.lower() in {'.png','.webp','.svg','.jpg','.jpeg'} or 'pkg' in p.lower() and Path(p).suffix in {'.yaml','.yml'}}
protected.update('frontend/'+p for p in ['weather-effects.js','weather-effects-classic.js','weather-effects-plus.js','premium-buttons.js','station-controls.js','configuration-model.js','views.js','astronomy.js','moon-material.js','lunar-refinement.js','compass.js','history.js','premium-dropdown.js'])
protected.update(p for p in paths if p.startswith('custom_components/weather_station_premium/') and '/www/' not in p and Path(p).name not in {'const.py','build_info.py','manifest.json'})
hashes={}
for path in sorted(protected):
 current=canonical_bytes(R/path);assert current==old(path),path;hashes[path]=sha(current)
before=old('frontend/weather-station-premium.js').decode();after=(R/'frontend/weather-station-premium.js').read_text(encoding='utf-8')
style=lambda s:s.split('this.shadowRoot.innerHTML=`<style>')[1].split('</style>')[0]
assert style(before)==style(after).replace('${visibilityCSS}',''),'original station CSS changed'
markup=lambda s:s.split('</style><ha-card>')[1].split('\n _iconSizeKey')[0]
assert markup(before)==markup(after),'original station markup changed'
names=['_lunarKey','_restoreLunar','_syncLunar','_moonCycle','_markMoonPhase','_updateSky','_setSkyMarkup','_skyCoordinates','_effectEnv','_updateEffects','_fetchSeries','_historyScale','_historyFactor','_rainOptions','_load','_fitWind','_id','_reading','_head','_panel','_hist']
for name in names:
 pattern=r'^ (?:async )?'+re.escape(name)+r'\(.*$';a=re.search(pattern,before,re.M);b=re.search(pattern,after,re.M);assert a and b and a.group()==b.group(),name
a=before[before.index("const rain=k==='rain'",before.index(' _paint(')):].split('\n\n')[0];b=after[after.index("const rain=k==='rain'",after.index(' _paint(')):].split('\n\n')[0]
assert a==re.sub(r'(?<![.\w])set\(', 'this._set(', b),'history rendering mathematics changed'
for name in ['_update','_period','_setPeriod']:
 pattern=r'^ '+re.escape(name)+r'\(.*$';a=re.search(pattern,before,re.M).group();b=re.search(pattern,after,re.M).group().replace('syncVisibility(this,asset);','').replace('this._periods[displayPeriodKey(this,k)]','this._periods[k]');assert a==b,name
adaptive=lambda s:s[s.index(' _syncAdaptive(){'):s.index(' _setPreset(')]
assert adaptive(before)==adaptive(after).replace('syncVisibility(this,asset);',''),'adaptive measurement/lunar call changed'
cc_before=old('frontend/configuration-center.js').decode();cc_after=(R/'frontend/configuration-center.js').read_text(encoding='utf-8')
for start,end in [('function collect(', 'export function updateConfigurationLive'),('export function updateConfigurationLive','export async function centralHelperWrite'),('export async function beginRoleEdit','function assignmentReason')]:
 assert cc_before[cc_before.index(start):cc_before.index(end)]==cc_after[cc_after.index(start):cc_after.index(end)].replace('button:not([data-sensor-visibility]),input,select','button,input,select'),start
diagnostic_before=old('frontend/diagnostics.js').decode();diagnostic_after=(R/'frontend/diagnostics.js').read_text(encoding='utf-8')
diagnostic_after=re.sub(r'^import .*?;\n','',diagnostic_after,flags=re.M).replace('\n[data-system-controls] .diag-meters[hidden],[data-system-controls] .diag-separator[hidden]{display:none!important}\n','')
diagnostic_after=diagnostic_after.replace("card._config.show_diagnostics!==false&&[...header.querySelectorAll('[data-diagnostic]')].some(b=>roleVisible(card,b.dataset.diagnostic))", "card._config.show_diagnostics===true&&!!header.querySelector('[data-diagnostic]')")
assert diagnostic_before==diagnostic_after,'diagnostic graphics/history/solar logic changed'
manifest=json.loads((R/'custom_components/weather_station_premium/www/runtime-manifest.json').read_text())
for path,item in manifest['files'].items():
 raw=canonical_bytes(R/'frontend'/path);assert sha(raw)==item['sha256'];assert raw==canonical_bytes(R/'custom_components/weather_station_premium/www/runtime'/path)
assert len(manifest['files'])==91
proof={'reference_commit':BASE,'sha256':hashes,'files_unchanged':len(hashes),'runtime_copy_files':91,'meteorological_features_and_candidates_unchanged':True,'backend_unchanged_except_version_metadata':True,'original_station_css_and_markup_unchanged':True,'lunar_and_compass_functions_unchanged':True,'raw_history_fetch_and_render_math_unchanged':True,'single_role_writer_and_workflow_unchanged':True,'diagnostic_material_history_solar_unchanged':True,'allowed_changes':'display gates, diagnostic default/hidden semantics, category persistence, authorized sensor row layout and eye controls'}
(R/'docs/V3.0.7-PRESERVATION.json').write_text(json.dumps(proof,indent=2)+'\n');print('PASS',len(hashes),'protected files, 91 runtime copies and authorized source boundaries')
