"""Read-only audit of existing native artwork used by WSP-WELCOME-001."""
import json,subprocess,hashlib
from pathlib import Path
from urllib.parse import urlparse,unquote
from PIL import Image
ROOT=Path(__file__).resolve().parents[1]
# Maximum CSS box; contain aspect ratio determines actual raster footprint.
BOX={'wsp-brand-lockup':(228.8,None),'wsp-pro-stamp':(56,None),'weather':(48,48),'aie-04-wolke-tropfen':(48,48),'aie-03-schnee-glaettewarnung':(48,48),'aie-03-nebel-strassenverkehr':(48,48),'close-premium':(34,34),'system-chevron-silver':(18,18)}
script="import {graphicAsset} from './frontend/graphic-quality.js'; console.log(JSON.stringify("+json.dumps(list(BOX))+".flatMap(name=>['normal','high','extra'].map(quality=>({name,quality,url:graphicAsset(name,quality)})))));"
rows=json.loads(subprocess.check_output(['node','--input-type=module','-e',script],cwd=ROOT))
for row in rows:
 p=Path(unquote(urlparse(row.pop('url')).path).lstrip('/'));im=Image.open(p).convert('RGBA');w,h=im.size;x,y,a,b=im.getbbox();cw,ch=BOX[row['name']];ch=ch or cw*h/w;scale=min(cw/w,ch/h);css=[w*scale,h*scale];factor=min((a-x)/css[0],(b-y)/css[1]);raw=p.read_bytes()
 rel=p.relative_to(ROOT).as_posix();original=subprocess.check_output(['git','show','f8271ed:'+rel],cwd=ROOT);assert original==raw,'Original changed'
 row.update(path=rel,native=[w,h],usable=[a-x,b-y],max_css=[round(v,3) for v in css],effective_factor=round(factor,3),pass_4x=factor>=4,sha256=hashlib.sha256(raw).hexdigest(),provenance='Existing unchanged project original/runtime at f8271ed; graphic-quality.js resolver; no generated or upscaled artwork')
 assert row['pass_4x'],row
report=dict(version='3.8.63',new_artwork=False,upscaled=False,method='Actual graphicAsset resolver; nontransparent alpha bounds / actual contain footprint, both dimensions, all three tiers',frame='Existing platinum AIE gradient formula, resolution-independent CSS; unchanged original graphics',images=rows)
out=ROOT/'docs/WSP-WELCOME-001-GRAFIKINVENTAR.json';out.write_text(json.dumps(report,indent=2,ensure_ascii=False)+'\n',encoding='utf-8');print(len(rows),'variants; minimum factor',min(r['effective_factor'] for r in rows))
