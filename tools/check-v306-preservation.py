"""Focused immutable V3.0.4 boundary and generated runtime verification."""
import hashlib,json,subprocess,sys
from pathlib import Path
from delivery_support import canonical_bytes
R=Path(__file__).resolve().parents[1];BASE='f3ac5e482f37815ee697f94f6ea40b46e671d452'
sha=lambda b:hashlib.sha256(b).hexdigest()
proof=json.loads((R/'docs/V3.0.4-PRESERVATION.json').read_text())
for path,digest in proof['sha256'].items():assert sha(canonical_bytes(R/path))==digest,path
paths=subprocess.check_output(['git','ls-tree','-r','--name-only',BASE],cwd=R,text=True).splitlines()
protected={p for p in paths if Path(p).suffix.lower() in {'.png','.webp','.svg','.jpg','.jpeg'} or 'pkg' in p.lower() and Path(p).suffix in {'.yaml','.yml'}}
protected.update('frontend/'+p for p in ['weather-effects.js','weather-effects-classic.js','weather-effects-plus.js','premium-buttons.js','station-controls.js','configuration-model.js','diagnostics.js','views.js','astronomy.js','moon-material.js'])
protected.update(p for p in paths if p.startswith('custom_components/weather_station_premium/') and '/www/' not in p and Path(p).name not in {'const.py','build_info.py','manifest.json'})
for path in sorted(protected):
 old=subprocess.check_output(['git','show',BASE+':'+path],cwd=R);current=canonical_bytes(R/path)
 assert old==current,path
 proof['sha256'][path]=sha(current)
old=subprocess.check_output(['git','show',BASE+':frontend/weather-station-premium.js'],cwd=R).decode()
new=(R/'frontend/weather-station-premium.js').read_text(encoding='utf-8')
style=lambda s:s.split('this.shadowRoot.innerHTML=`<style>')[1].split('</style>')[0]
assert style(old)==style(new).replace('${lunarRefinementCSS}',''),'station/instrument CSS changed'

allowed_methods=(' _lunarKey(){',' _restoreLunar(){',' _syncLunar(',' _moonCycle(){',' _updateSky(){')
def boundary(text):
 text=text.replace('${lunarRefinementCSS}','').replace('<span class="lunar-summary" data-lunar-summary></span>','').replace('3.0.6','3.0.5')
 return '\n'.join(line for line in text.splitlines() if not line.startswith('import ') and not line.startswith(allowed_methods))
assert boundary(old)==boundary(new),'change outside lunar methods/imports/slot'

manifest=json.loads((R/'custom_components/weather_station_premium/www/runtime-manifest.json').read_text())
for path,item in manifest['files'].items():
 raw=canonical_bytes(R/'frontend'/path);assert sha(raw)==item['sha256'];assert raw==canonical_bytes(R/'custom_components/weather_station_premium/www/runtime'/path)
assert len(manifest['files'])==88
proof.update(reference_commit=BASE,files_unchanged=len(proof['sha256']),runtime_copy_files=88,instrument_layout_css_unchanged=True,backend_unchanged_except_version_metadata=True)
(R/'docs/V3.0.6-PRESERVATION.json').write_text(json.dumps(proof,indent=2)+'\n')
print('PASS protected hashes:',len(proof['sha256']),'runtime copies:',len(manifest['files']))
