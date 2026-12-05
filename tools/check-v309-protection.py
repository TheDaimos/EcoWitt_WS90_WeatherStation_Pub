"""V309 menu checkpoint: unchanged protected code/assets and existing write handlers."""
from pathlib import Path
import hashlib,json,subprocess
from delivery_support import canonical_bytes
R=Path(__file__).resolve().parents[1];BASE='cab1ef900897dc91769c8ccbd97e9f8f5e152585';old=lambda p:subprocess.check_output(['git','show',BASE+':'+p],cwd=R);sha=lambda b:hashlib.sha256(b).hexdigest();paths=subprocess.check_output(['git','ls-tree','-r','--name-only',BASE],cwd=R,text=True).splitlines()
protected=[p for p in paths if p.startswith('custom_components/weather_station_premium/') or p.startswith('frontend/') and (Path(p).suffix in ['.png','.webp','.svg'] or Path(p).name in ['weather-station-premium.js','weather-effects.js','weather-effects-classic.js','weather-effects-plus.js','premium-dropdown.js','premium-buttons.js','station-controls.js','compass.js','history.js','astronomy.js','lunar-refinement.js','sensor-ui.js','sensor-visibility.js','configuration-model.js']) or 'pkg' in p.lower() and Path(p).suffix in ['.yaml','.yml']]
hashes={}
for name in protected:
 raw=canonical_bytes(R/name);assert raw==old(name),name;hashes[name]=sha(raw)
for name,marker in [('frontend/aie.js','export async function aieClick'),('frontend/configuration-center.js','function collect(')]:
 before=old(name).decode();after=(R/name).read_text(encoding='utf-8');assert before[before.index(marker):]==after[after.index(marker):],name+' writer/validation path'
proof={'stage':'WIP menu source only; installed integration still unchanged V308, not V309 delivery','passed':True,'reference_commit':BASE,'protected_files':hashes,'unchanged_count':len(hashes),'aie_click_handlers_unchanged':True,'configuration_collect_and_writers_unchanged':True}
(R/'docs/V3.0.9-MENU-PRESERVATION.json').write_text(json.dumps(proof,indent=2)+'\n');print('PASS',len(hashes),'unchanged protected files, existing write/validation handlers')
