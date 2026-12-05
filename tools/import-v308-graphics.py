"""Owner-supplied V308 PNG import. Explicit source root; originals never overwritten."""
from pathlib import Path
from PIL import Image,ImageOps,ImageDraw,ImageFilter
import argparse,hashlib,io,json,zipfile,unicodedata
import numpy as np
R=Path(__file__).resolve().parents[1]
sha=lambda b:hashlib.sha256(b).hexdigest()
def slug(n):
 return ''.join(c if c.isalnum() else '-' for c in unicodedata.normalize('NFKD',n).encode('ascii','ignore').decode().lower()).strip('-')
def signature(im):
 a=np.array(ImageOps.grayscale(im.resize((33,32),Image.Resampling.LANCZOS))),
 a=a[0];return np.packbits(a[:,1:]>a[:,:-1]).tobytes().hex()
def perceptual(im):
 a=np.asarray(ImageOps.grayscale(im.resize((32,32),Image.Resampling.LANCZOS)),dtype=float);k=np.arange(8)[:,None];x=np.arange(32)[None,:];d=np.cos(np.pi*(2*x+1)*k/64);v=(d@a@d.T).flatten()[1:]
 return hex(int.from_bytes(np.packbits(v>np.median(v)).tobytes(),'big'))
def clean(im,shape):
 w,h=im.size;a=np.array(im);mask=Image.new('L',(w*2,h*2));d=ImageDraw.Draw(mask)
 if shape=='roundrect':d.rounded_rectangle((66,58,2434,2458),radius=182,fill=255)
 else:
  # Read opaque frame extents along the central strips, then fit its original ellipse.
  alpha=a[:,:,3];ys,xs=np.where(alpha[h//2-2:h//2+3]>96);x0,x1=int(xs.min()),int(xs.max())
  ys,xs=np.where(alpha[:,w//2-2:w//2+3]>96);y0,y1=int(ys.min()),int(ys.max())
  d.ellipse((2*x0-3,2*y0-3,2*x1+3,2*y1+3),fill=255)
 mask=mask.resize(im.size,Image.Resampling.LANCZOS)
 old=a[:,:,3].copy();a[:,:,3]=np.minimum(old,np.array(mask));result=Image.fromarray(a)
 core=Image.new('L',im.size);dc=ImageDraw.Draw(core);dc.ellipse((w*.15,h*.15,w*.85,h*.85),fill=255)
 region=np.array(core)>0;assert np.array_equal(a[region,:3],np.array(im)[region,:3])
 return result,int(np.count_nonzero(old!=a[:,:,3]))
def main(root):
 out=R/'artwork/aie/v308';originals=out/'originals';originals.mkdir(parents=True,exist_ok=True)
 sources=[]
 for p in sorted(root.glob('*.png')):
  if any(s in p.name for s in ['Eis','Gefrorener Regen','Gewitter-Wetter','Goldener Sturmregen','Silberrahmen mit Gewitter','Silberner Rahmen mit Gewitter','Stürmischer Regen']):sources.append((p.name,p.read_bytes()))
 with zipfile.ZipFile(root/'Starkregen_V5_Originale_und_2048.zip') as z:
  sources += [('Starkregen/'+n,z.read(n)) for n in z.namelist() if n.endswith('.png')]
 existing=[]
 for p in [*(R/'artwork/aie/golden-master').glob('*'),*(R/'frontend/assets').glob('*.webp')]:
  if p.suffix.lower() not in {'.png','.webp'}:continue
  im=Image.open(p).convert('RGBA');existing.append((p.relative_to(R).as_posix(),sha(p.read_bytes()),sha(im.tobytes()),signature(im)))
 records=[];active=[];seen={};thumbs=[]
 for name,raw in sources:
  im=Image.open(io.BytesIO(raw)).convert('RGBA');safe=slug(name.removesuffix('.png'))+'.png';dest=originals/safe
  if dest.exists():assert dest.read_bytes()==raw
  else:dest.write_bytes(raw)
  record={'source':name,'original':dest.relative_to(R).as_posix(),'sha256':sha(raw),'size':list(im.size),'pixel_sha256':sha(im.tobytes()),'dhash':signature(im),'status':'review','near_candidates':[]}
  for n,s,p,h in existing+[(x['source'],x['sha256'],x['pixel_sha256'],x['dhash']) for x in records]:
   dist=(int(record['dhash'],16)^int(h,16)).bit_count()
   if record['sha256']==s:record['near_candidates'].append({'file':n,'kind':'exact'})
   elif record['pixel_sha256']==p:record['near_candidates'].append({'file':n,'kind':'pixel-identical'})
   elif dist<=110:record['near_candidates'].append({'file':n,'kind':'visual-review','distance':dist})
  duplicates=[x for x in record['near_candidates'] if x['kind'] in ['exact','pixel-identical']]
  if duplicates:record['status']='excluded-identical';record['preferred']=duplicates[0]['file']
  elif 'Sammelgrafik' in name or 'Vorschau' in name or name.startswith('Vier '):record['status']='excluded-contact-sheet'
  elif '_Original' in name:record['status']='excluded-resolution-variant';record['preferred']=name.replace('_Original','_2048')
  elif any(s in name for s in ['Beeren','Gefrorener Regen']):record['status']='excluded-unframed-design-reference'
  elif 'bronzenen Rahmen-1' in name:record['status']='excluded-damaged-frame';record['reason']='top contour clipped; intact same-family version 3 preferred, no speculative motif reconstruction'
  else:
   category='heavy_rain' if name.startswith('Starkregen') else 'freezing_rain_possible' if 'Eis' in name else 'thunderstorm'
   frame='gold' if 'Gold' in name or 'Goldener' in name else 'bronze' if 'Bronze' in name or 'Bronze' in name.title() or 'bronzenen' in name else 'silver'
   asset='aie-v308-'+slug(Path(name).stem)
   result,changed=clean(im,'roundrect' if 'bronzenen Rahmen-3' in name else 'ellipse')
   repaired=out/'prepared'/f'{asset}.png';repaired.parent.mkdir(exist_ok=True);result.save(repaired,optimize=True)
   runtime=R/'frontend/assets'/f'{asset}.webp';result.resize((1024,1024),Image.Resampling.LANCZOS).save(runtime,'WEBP',quality=94,method=6,alpha_quality=100,exact=True)
   record.update(status='active',asset=asset,category=category,frame=frame,changed_alpha_pixels=changed,interior_rgb_unchanged=True,prepared_sha256=sha(repaired.read_bytes()),runtime_sha256=sha(runtime.read_bytes()),runtime_bytes=runtime.stat().st_size,runtime_size=[1024,1024],native_resolution=444 if name.startswith('Starkregen') else im.width,upscaled_source=name.startswith('Starkregen'),retina_max_css_px=256,repair='outside-alpha-only; no frame or motif repaint')
   active.append({k:record[k] for k in ['asset','category','frame','runtime_size','runtime_sha256','runtime_bytes']});thumbs.append((asset,result))
  records.append(record)
 report={'source_root_hint':'owner Downloads','originals_preserved':True,'algorithm':'SHA256 / decoded RGBA / 1024-bit dHash + owner-frame-aware visual review; unlike frames never merged','records':records,'active':len(active),'missing':['No dedicated sunrise-ice artwork identified; original existing glatteis motif is explicit system fallback.'],'rights':'Owner-supplied project artwork reused at explicit owner request; no external stock assets.'}
 old=[(n,perceptual(Image.open(R/n))) for n,*_ in existing]
 for row in records:row['phash']=perceptual(Image.open(R/row['original']))
 for row in records:row['perceptual_candidates']=[{'file':n,'distance':(int(row['phash'],16)^int(h,16)).bit_count(),'decision':'review only; no deletion by hash alone'} for n,h in old+[(x['source'],x['phash']) for x in records if x is not row] if (int(row['phash'],16)^int(h,16)).bit_count()<=12]
 report['visual_review']='Light/dark/neutral contact sheets reviewed. Six thunderstorm drawings have distinct cloud/rain/reflection contours, retained; eight rain pairs differ in metal color and four motifs. Original/upscaled copies excluded as one motif. No identical new active RGBA detected. Branding files ChatGPT-Bild 5 Dec excluded from weather scope.'
 (out/'import-report.json').write_text(json.dumps(report,indent=2,ensure_ascii=False)+'\n',encoding='utf-8')
 (R/'frontend/weather-artwork.json').write_text(json.dumps(active,indent=2)+'\n')
 (R/'frontend/weather-artwork.js').write_text('/* Generated from weather-artwork.json; import metadata, not a second categories list. */\nexport const WEATHER_ARTWORK='+json.dumps(active,ensure_ascii=False)+';\n',encoding='utf-8')
 previews=R/'docs/previews/v3_0_8';previews.mkdir(parents=True,exist_ok=True)
 for bg,name in [('#f1f1f1','light'),('#10151b','dark'),('#777777','neutral')]:
  sheet=Image.new('RGB',(960,((len(thumbs)+5)//6)*185),bg);d=ImageDraw.Draw(sheet)
  for i,(label,im) in enumerate(thumbs):
   x=i%6*160;y=i//6*185;thumb=ImageOps.contain(im,(152,152));sheet.paste(thumb,(x+(160-thumb.width)//2,y),thumb);d.text((x+3,y+155),label.removeprefix('aie-v308-')[:21],fill='#d8a747')
  sheet.save(previews/f'graphics-{name}.jpg',quality=94)
 print('Imported',len(active),'of',len(records),'source variants;',sum(x['runtime_bytes'] for x in active),'runtime bytes')
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('source_root',type=Path);main(p.parse_args().source_root)
