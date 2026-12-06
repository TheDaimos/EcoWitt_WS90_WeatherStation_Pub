"""V309 final source preservation against V308; no meteorological/renderer changes."""
from pathlib import Path
import hashlib,json,subprocess,re
from delivery_support import canonical_bytes
R=Path(__file__).resolve().parents[1];BASE='b967819159d75748d1fbd36386fe890b69168f41';D='f250fdb10fa48a56366f3f8928da6cd5abee5232'
old=lambda p,ref=BASE:subprocess.check_output(['git','show',ref+':'+p],cwd=R)
sha=lambda b:hashlib.sha256(b).hexdigest()
normalize=lambda b:re.sub(rb'\?v=3\.0\.\d+',b'?v=VERSION',b)
paths=subprocess.check_output(['git','ls-tree','-r','--name-only',BASE],cwd=R,text=True).splitlines()
protected={p for p in paths if p.startswith('frontend/assets/') or 'pkg' in p.lower() and Path(p).suffix in {'.yaml','.yml'}}
protected.update('frontend/'+p for p in ['weather-effects.js','weather-effects-classic.js','weather-effects-plus.js','premium-buttons.js','station-controls.js','views.js','astronomy.js','moon-material.js','lunar-refinement.js','compass.js','history.js','premium-dropdown.js','diagnostics.js','sensor-ui.js','sensor-visibility.js','configuration-model.js'])
protected.update(p for p in paths if p.startswith('custom_components/weather_station_premium/') and '/www/' not in p and Path(p).name not in ['manifest.json','const.py','build_info.py'])
hashes={}
for p in sorted(protected):
 raw=canonical_bytes(R/p);assert normalize(raw)==normalize(old(p)),p;hashes[p]=sha(raw)
# Completed block D is an immutable reference; only import cache keys may change.
for p in ['frontend/aie.js','frontend/configuration-center.js','frontend/menu-elegance.js']:
 assert normalize(canonical_bytes(R/p))==normalize(old(p,D)),p+' completed block D'
before=normalize(old('frontend/weather-station-premium.js')).decode();after=normalize(canonical_bytes(R/'frontend/weather-station-premium.js')).decode()
style=lambda s:s.split('this.shadowRoot.innerHTML=`<style>')[1].split('</style>')[0]
markup=lambda s:s.split('</style><ha-card>')[1].split('\n _iconSizeKey')[0]
assert style(before)==style(after);assert markup(before)==markup(after)
# Only displayed frontend version is allowed to change in the main card.
assert before.replace('3.0.8','3.0.9')==after,'main card behavior changed'
manifest=json.loads((R/'custom_components/weather_station_premium/www/runtime-manifest.json').read_text())
for p,item in manifest['files'].items():
 raw=canonical_bytes(R/'frontend'/p);assert sha(raw)==item['sha256'];assert raw==canonical_bytes(R/'custom_components/weather_station_premium/www/runtime'/p),p
proof={'passed':True,'reference_commit':BASE,'block_D_reference_commit':D,'sha256':hashes,'files_unchanged':len(hashes),'runtime_copy_files':len(manifest['files']),'original_station_css_and_markup_unchanged':True,'native_AIE_heartbeat_diagnostics_unchanged':True,'block_D_unchanged':True,'single_role_writer_and_workflow_unchanged':True,'allowed_changes':'new weather artwork/catalogue, missing artwork fallback, already validated block D and version/build/transport metadata'}
(R/'docs/V3.0.9-PRESERVATION.json').write_text(json.dumps(proof,indent=2)+'\n');print('PASS',len(hashes),'protected files and',len(manifest['files']),'runtime copies')
