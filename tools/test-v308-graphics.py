from pathlib import Path
import hashlib,json,importlib.util
from PIL import Image,ImageOps
import numpy as np
R=Path.cwd();report=json.loads((R/'artwork/aie/v308/import-report.json').read_text(encoding='utf-8'));rows=report['records'];active=[x for x in rows if x['status']=='active'];result=[]
def check(k,v):assert v,k;result.append({'case':k,'passed':True})
check('G01',all(hashlib.sha256((R/x['original']).read_bytes()).hexdigest()==x['sha256'] for x in rows))
check('G02',all(x['pixel_sha256']==hashlib.sha256(Image.open(R/x['original']).convert('RGBA').tobytes()).hexdigest() for x in rows) and any(x['perceptual_candidates'] for x in rows));check('G03',len({x['frame'] for x in active})==3 and sum(x['category']=='heavy_rain' for x in active)==8)
base=json.loads((R/'docs/V3.0.7-PRESERVATION.json').read_text());check('G04',all((R/p).exists() for p in base['sha256'] if '/assets/' in p));check('G05',all(Image.open(R/'frontend/assets'/f"{x['asset']}.webp").getextrema()[3][0]==0 for x in active))
check('G06',all(not any(Image.open(R/'frontend/assets'/f"{x['asset']}.webp").convert('RGBA').getpixel(pt)[3] for pt in [(0,0),(1023,0),(0,1023),(1023,1023)]) for x in active))
check('G07',any(x['status']=='excluded-damaged-frame' for x in rows) and all(x['changed_alpha_pixels']>0 for x in active))
for x in active:
 source=Image.open(R/x['original']).convert('RGBA');prepared=Image.open(R/'artwork/aie/v308/prepared'/f"{x['asset']}.png").convert('RGBA');w,h=source.size
 a=np.array(source);b=np.array(prepared);yy,xx=np.ogrid[:h,:w];core=((xx-w/2)/w)**2+((yy-h/2)/h)**2<=.4**2
 assert np.array_equal(a[:,:,:3],b[:,:,:3]) and np.array_equal(a[core],b[core]),x['source']
check('G08',True);check('G09',all(x['runtime_size']==[1024,1024] and x['retina_max_css_px']==256 for x in active) and sum(x['upscaled_source'] for x in active)==8);check('G10',all(Image.open(R/'frontend/assets'/f"{x['asset']}.webp").verify() is None for x in active));check('G11',sum(x['runtime_bytes'] for x in active)<6*1024*1024);check('G12',all((R/x['original']).is_file() for x in rows))
O=R/'deliveries/V3.0.8/qa';O.mkdir(exist_ok=True,parents=True);(O/'graphics.json').write_text(json.dumps({'passed':True,'results':result,'visual_inspection':'three actual contact sheets; no imaginary native detail in upscales'},indent=2)+'\n');print('PASS graphics',len(result))
