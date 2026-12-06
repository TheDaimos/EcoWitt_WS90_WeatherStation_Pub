"""Lossless official emblem assets; no AI editing, no software/version changes."""
from pathlib import Path
from PIL import Image,ImageOps,ImageDraw,ImageFont
import hashlib,json,shutil,subprocess
R=Path(__file__).resolve().parents[1]
BASE=Path('C:/Git/Backup/Weather Station/CI/EcoWitt_WS90_Grafikfamilie_Version_1_HiRes')
SOURCES=[BASE/'02_HiRes_PNG/01_hauptemblem_2048.png',BASE/'01_Original_PNG/01_hauptemblem.png',BASE/'03_WebP_1024/01_hauptemblem_1024.webp']
OUT=R/'docs/assets/branding';FINAL=R/'deliveries/branding/final-repo';sha=lambda b:hashlib.sha256(b).hexdigest()
def main():
 assert all(p.is_file() for p in SOURCES),'Exact owner source missing; stop, no search'
 out=OUT;out.mkdir(parents=True,exist_ok=True);records=[]
 for p in SOURCES:
  im=Image.open(p).convert('RGBA');dest=out/'originals'/p.name;dest.parent.mkdir(exist_ok=True);shutil.copyfile(p,dest);assert p.read_bytes()==dest.read_bytes()
  records.append({'filename':p.name,'source_path':str(p),'archived':dest.relative_to(R).as_posix(),'bytes':p.stat().st_size,'sha256':sha(p.read_bytes()),'dimensions':list(im.size),'mode':'RGBA','alpha_range':list(im.getextrema()[3])})
 master=Image.open(SOURCES[0]).convert('RGBA');assert master.size==(1939,2048)
 square=Image.new('RGBA',(2048,2048));square.paste(master,((2048-master.width)//2,0));assert square.crop((54,0,54+1939,2048)).tobytes()==master.tobytes()
 for n in [2048,1024,512,256,128,64,32]:
  im=square if n==2048 else square.resize((n,n),Image.Resampling.LANCZOS);im.save(out/f'emblem-{n}.png',compress_level=9)
  assert Image.open(out/f'emblem-{n}.png').convert('RGBA').tobytes()==im.tobytes()
 # HA requires tightly trimmed subject, padded only as necessary to maintain square aspect.
 trimmed=master.crop(master.getbbox());native=R/'custom_components/weather_station_premium/brand';native_outputs=[]
 for n,name in [(256,'icon.png'),(512,'icon@2x.png')]:
  im=ImageOps.contain(trimmed,(n,n),Image.Resampling.LANCZOS);canvas=Image.new('RGBA',(n,n));canvas.paste(im,((n-im.width)//2,(n-im.height)//2));canvas.save(native/name,compress_level=9);native_outputs.append((native/name).relative_to(R).as_posix())
 try:font=ImageFont.truetype('C:/Windows/Fonts/arial.ttf',18)
 except OSError:font=ImageFont.load_default()
 sheet=Image.new('RGB',(1160,1160));draw=ImageDraw.Draw(sheet)
 for section,(bg,fg) in enumerate([('#f4f4f4','#151515'),('#121820','#eeeeee')]):
  y0=section*580;draw.rectangle((0,y0,1160,y0+580),fill=bg);draw.text((18,y0+12),'Official emblem / PNG output sizes / '+('light' if section==0 else 'dark'),font=font,fill=fg)
  for i,n in enumerate([2048,1024,512,256,128,64,32]):
   x=i%4*290;y=y0+48+i//4*260;im=Image.open(out/f'emblem-{n}.png').convert('RGBA');preview=ImageOps.contain(im,(230,230)) if n>230 else im;sheet.paste(preview,(x+(290-preview.width)//2,y),preview);draw.text((x+22,y+236),f'{n} x {n} PNG',font=font,fill=fg)
 sheet.save(out/'contact-light-dark.png',compress_level=6)
 # FINAL is an announcement repository: copy public graphics only, no reports/tools/DRA/runtime.
 dest=FINAL/'docs/assets/branding';dest.mkdir(parents=True,exist_ok=True)
 for p in out.rglob('*'):
  if p.is_file():q=dest/p.relative_to(out);q.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(p,q)
 markup='<p align="center">\n  <img src="docs/assets/branding/emblem-1024.png" width="280" alt="Weather Station Premium – offizielles EcoWitt WS90 Emblem">\n</p>\n\n'
 for root in [R,FINAL]:
  p=root/'README.md';before=p.read_bytes();assert b'docs/assets/branding/emblem-1024.png' not in before;p.write_bytes(markup.encode()+before);assert p.read_bytes()[len(markup.encode()):]==before
 public={p.relative_to(R).as_posix():{'sha256':sha(p.read_bytes()),'bytes':p.stat().st_size,'dimensions':list(Image.open(p).size)} for p in out.rglob('*') if p.is_file()}
 for p,item in public.items():assert sha((FINAL/p).read_bytes())==item['sha256']
 report={'task':'Official branding only; no new software release','reference_version':'3.0.10 DEV','DEV_before':'51370bf987aac27a2703478d3caad2adc7d2176c','FINAL_before':'e6cc8a4d4344693dacb29e2e9279b27186a435ce','selected_master':records[0]['archived'],'sources':records,'public_assets':public,'native_assets':{p:{'sha256':sha((R/p).read_bytes()),'dimensions':list(Image.open(R/p).size)} for p in native_outputs},'master_detail_statement':'Provided original is 768x811. Largest supplied PNG is 1939x2048; native detail at 2048 is not established. Square output sizes are formats, not native-detail claims.','master_2048_square':'Master RGBA pixels identical; only 54/55 transparent side columns added. Smaller outputs proportional Lanczos, PNG encoding lossless.','native_trim':'Only fully transparent outside margins trimmed before proportional HA 256/512 output. No compass point or nonzero-alpha pixel cropped.','webp_note':'Attachment preview showed colored lines; actual Pillow-decoded neutral contact is clean. WebP archived unchanged, lossless PNG used as source.','no_variant_design_changes':True,'public_directories_identical':True,'readme_original_bytes_preserved':True,'no_new_version_or_delivery_rebuild':True}
 (R/'docs/BRANDING-ASSETS.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf-8');print(json.dumps({'public_graphics':len(public),'native_icons':len(native_outputs),'original_hashes':[x['sha256'] for x in records]},indent=2))
if __name__=='__main__':main()
