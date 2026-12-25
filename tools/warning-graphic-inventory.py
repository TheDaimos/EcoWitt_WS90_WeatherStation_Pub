"""Inspect actual runtime paths and usable alpha bounds; never upscale an image."""
from pathlib import Path
from PIL import Image
import json
import subprocess
from urllib.parse import urlparse,unquote

ROOT=Path(__file__).resolve().parents[1]
script="""import {HAZARD_ART} from './frontend/warning-artwork.js';import {graphicAsset} from './frontend/graphic-quality.js';
const names=[...new Set([...Object.values(HAZARD_ART),'info','close-premium','system-chevron-silver'])];
console.log(JSON.stringify(names.flatMap(name=>['normal','high','extra'].map(quality=>({name,quality,url:graphicAsset(name,quality)})))));"""
rows=json.loads(subprocess.check_output(['node','--input-type=module','-e',script],cwd=ROOT,text=True))
for row in rows:
    raw=unquote(urlparse(row.pop('url')).path).lstrip('/')
    image=Image.open(raw).convert('RGBA');box=image.getbbox()
    usable=(box[2]-box[0],box[3]-box[1]) if box else (0,0)
    css=44 if row['name']=='close-premium' else 24 if row['name']=='info' else 16 if row['name']=='system-chevron-silver' else 64
    row.update(native=list(image.size),usable=list(usable),max_css_px=css,usable_factor=round(min(usable)/css,2))
assert all(row['usable_factor']>=4 for row in rows),rows
target=ROOT/'docs/dwd/WARNCENTER-GRAFIKINVENTAR.json';target.parent.mkdir(exist_ok=True,parents=True)
target.write_text(json.dumps({'new_artwork':False,'upscaled':False,'method':'actual graphicAsset paths; native pixels and nontransparent alpha bounds','limitations':['Generic premium weather emblem for flood/storm surge; no dedicated new flood artwork created.'],'images':rows},indent=2)+'\n',encoding='utf-8')
print('4x verified:',len(rows),'actual quality paths; minimum usable factor',min(r['usable_factor'] for r in rows))
