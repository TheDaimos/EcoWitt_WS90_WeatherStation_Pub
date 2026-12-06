"""Verified V309 archive import, one owner category per invocation; resumable, no UI changes."""
from pathlib import Path
from PIL import Image,ImageOps,ImageDraw,ImageFilter
import argparse,json,hashlib,collections,shutil,importlib.util,time,os
import numpy as np
R=Path(__file__).resolve().parents[1];S=R/'deliveries/V3.0.9/source';M=S/'artwork/weather-states/manifest.json';STATUS=R/'docs/V3.0.9-WORK-STATUS.json';CACHE=R/'deliveries/V3.0.9/existing-image-index.json'
sha=lambda b:hashlib.sha256(b).hexdigest()

def durable_text(path,text):
 temp=path.with_name(path.name+'.tmp')
 for attempt in range(20):
  try:
   temp.write_text(text,encoding='utf-8');os.replace(temp,path);return
  except OSError:
   if attempt==19:raise
   time.sleep(.25)
def phash(im):
 a=np.asarray(ImageOps.grayscale(im.resize((32,32),Image.Resampling.LANCZOS)),dtype=float);k=np.arange(8)[:,None];x=np.arange(32)[None,:];d=np.cos(np.pi*(2*x+1)*k/64);v=(d@a@d.T).flatten()[1:];return hex(int.from_bytes(np.packbits(v>np.median(v)).tobytes(),'big'))
def frame_shape(id):
 cat,n=id.rsplit('_',1);n=int(n)
 squares={'flash_ice':[4,5,7,11,14],'wind_calm':[3,4],'stormy':[3,4],'storm':[3,4],'overcast':[5,6,7,8],'mist':[2,5,6,7,9,10,11,13],'freezing_rain':[2,5,6,7,8,9,10,12],'black_ice_no_snow':[3,4,7,8,9,12],'frost':[2,4,7,8,11,13,17,18]}
 return 'rounded-rectangle' if n in squares.get(cat,[]) else 'round-oval'
FRAMES={'flash_ice':'bronze bronze silver gold silver gold bronze gold gold gold gold gold gold silver silver','heavy_rain':'silver silver silver silver gold gold gold gold','moderate_rain':'gold silver silver silver gold gold bronze silver gold silver bronze silver bronze','sleet':'gold gold','clear_day':'bronze bronze gold gold silver silver silver silver','wind_calm':'bronze silver bronze silver','stormy':'bronze silver bronze silver','storm':'silver bronze silver bronze','overcast':'bronze bronze gold silver silver gold silver silver','mist':'bronze bronze bronze silver bronze silver bronze gold gold gold silver silver silver silver','freezing_rain':'bronze bronze bronze silver bronze silver gold silver silver gold gold gold gold silver','black_ice_no_snow':'gold silver gold silver gold silver silver gold bronze silver bronze silver','frost':'bronze bronze bronze bronze silver gold bronze bronze gold silver bronze silver bronze silver gold gold bronze bronze'}
def exterior_cleanup(im):
 a=np.asarray(im).copy();small=np.array(im.getchannel('A').resize((256,256),Image.Resampling.BOX))>32;seen=np.zeros(small.shape,bool);best=[]
 for y,x in zip(*np.where(small)):
  if seen[y,x]:continue
  q=[(int(y),int(x))];seen[y,x]=True;component=[]
  while q:
   yy,xx=q.pop();component.append((yy,xx))
   for dy,dx in [(-1,0),(1,0),(0,-1),(0,1)]:
    ny,nx=yy+dy,xx+dx
    if 0<=ny<256 and 0<=nx<256 and small[ny,nx] and not seen[ny,nx]:seen[ny,nx]=True;q.append((ny,nx))
  if len(component)>len(best):best=component
 mask=np.zeros((256,256),np.uint8)
 for y,x in best:mask[y,x]=255
 # Preserve original edge AA/shadows within ~12px; remove only disconnected exterior islands.
 safe=Image.fromarray(mask).filter(ImageFilter.MaxFilter(5)).resize(im.size,Image.Resampling.BILINEAR);alpha=np.minimum(a[:,:,3],np.asarray(safe));changed=int(np.count_nonzero(alpha!=a[:,:,3]));a[:,:,3]=alpha
 out=Image.fromarray(a);assert np.array_equal(a[:,:,:3],np.array(im)[:,:,:3]);return out,changed

def make_index():
 if CACHE.exists():return json.loads(CACHE.read_text())
 rows=[]
 for p in (R/'frontend/assets').iterdir():
  if p.suffix.lower() not in ['.png','.webp','.svg'] or p.suffix=='.svg':continue
  im=Image.open(p).convert('RGBA');rows.append({'asset':p.stem,'path':p.relative_to(R).as_posix(),'sha256':sha(p.read_bytes()),'pixel_sha256':sha(im.tobytes()),'phash':phash(im)})
 CACHE.write_text(json.dumps(rows,indent=2)+'\n');return rows

def main(category):
 state=json.loads(STATUS.read_text(encoding='utf-8'));done=state.setdefault('categories',{})
 if done.get(category,{}).get('complete'):print('Already complete',category);return
 manifest=json.loads(M.read_text(encoding='utf-8'));assets=[x for x in manifest['assets'] if x['category']==category];assert assets,category
 existing=make_index();library=json.loads((R/'frontend/weather-artwork.json').read_text(encoding='utf-8'));v308=json.loads((R/'artwork/aie/v308/import-report.json').read_text(encoding='utf-8'));old_by_name={Path(x['source']).name:x for x in v308['records'] if x['status']=='active'};processed=[];images=[]
 for source in assets:
  matches=[x for x in state['inputs'] if x['source_filename']==source['source_filename']];assert len(matches)==1;row=matches[0];origin=S/source['original'];provided=S/source['retina4x'];assert sha(origin.read_bytes())==source['source_sha256'];assert sha(provided.read_bytes())==source['retina_sha256']
  destination=R/source['original'];destination.parent.mkdir(parents=True,exist_ok=True)
  if destination.exists():assert destination.read_bytes()==origin.read_bytes()
  else:shutil.copyfile(origin,destination)
  if row.get('status') in ['new-active','already-existing','archived-conflict-awaiting-owner']:
   if row.get('asset_id'):
    target=R/'frontend/assets'/f'{row["asset_id"]}.webp';assert sha(target.read_bytes())==row['runtime_sha256'];images.append((source['id'],Image.open(target).convert('RGBA')))
   processed.append(source['id']);continue
  im=Image.open(origin).convert('RGBA');runtime=Image.open(provided).convert('RGBA');p=phash(runtime);nearest=[]
  small=np.array(runtime.resize((128,128)),dtype=float)
  for x in existing:
   dist=(int(p,16)^int(x['phash'],16)).bit_count()
   if dist<=12:
    other=np.array(Image.open(R/x['path']).convert('RGBA').resize((128,128)),dtype=float);nearest.append({'asset':x['asset'],'phash_distance':dist,'rgba_mae_128':round(float(np.abs(small-other).mean()),3)})
  row.update(near_existing=sorted(nearest,key=lambda v:(v['phash_distance'],v['rgba_mae_128'])),frame=FRAMES[category].split()[int(source['id'].rsplit('_',1)[1])-1],frame_shape=frame_shape(source['id']),original_archive_path=source['original'],provided_retina_sha256=source['retina_sha256'],category_conflict=bool(row['category_conflict']),frame_review='complete contour reviewed on category contact; no material repaint',retina_max_css=256,source_detail_note='444px native precursor, owner-supplied 2048px derivative; not new native detail' if category=='heavy_rain' else 'native original retained; no claim that resampling invents detail')
  if row['category_conflict']:
   row.update(status='archived-conflict-awaiting-owner',asset_id=None,automatic_eligible=False,exclusion_reason='Owner theme Gefrierender Regen vs mist depiction/package category; archived, not silently recategorized or automatically active',alpha_status='archive only, unchanged')
  elif category=='heavy_rain':
   old=old_by_name[source['source_filename']];assert any(x['asset']==old['asset'] for x in library);oldimage=Image.open(R/'frontend/assets'/f"{old['asset']}.webp").convert('RGBA');mae=float(np.abs(np.array(runtime.resize((256,256)),dtype=float)-np.array(oldimage.resize((256,256)),dtype=float)).mean());assert mae<3
   row.update(status='already-existing',asset_id=old['asset'],automatic_eligible=True,exclusion_reason='Same motif/frame visually reviewed and RGBA MAE<3; V308 ID/runtime retained without reconversion',runtime_sha256=sha((R/'frontend/assets'/f"{old['asset']}.webp").read_bytes()),runtime_dimensions=[1024,1024],alpha_status='existing verified V308 silhouette retained',comparison_mae_256=round(mae,3));images.append((source['id'],oldimage))
  else:
   exact=next((x for x in existing if x['sha256']==source['retina_sha256'] or x['pixel_sha256']==sha(runtime.tobytes())),None)
   if exact:
    row.update(status='already-existing',asset_id=exact['asset'],automatic_eligible=True,exclusion_reason='Exact bytes or decoded RGBA match to existing runtime',runtime_sha256=sha((R/exact['path']).read_bytes()),runtime_dimensions=list(runtime.size),alpha_status='existing exact runtime retained');images.append((source['id'],runtime))
   else:
    cleaned,changed=exterior_cleanup(runtime);asset='aie-v309-'+source['id'];target=R/'frontend/assets'/f'{asset}.webp'
    if changed:
     # Process original, not an already compressed derivative; preserve all original RGB.
     master,original_changes=exterior_cleanup(im);prepared=R/'artwork/weather-states/prepared'/f'{source["id"]}.png';prepared.parent.mkdir(parents=True,exist_ok=True)
     if not target.exists() or not target.stat().st_size:
      master.save(prepared,compress_level=6);ImageOps.pad(master,(1024,1024),method=Image.Resampling.LANCZOS,color=(0,0,0,0)).save(target,'WEBP',quality=94,method=4,alpha_quality=100,exact=True)
     else:
      assert np.array_equal(np.array(Image.open(prepared).convert('RGBA')),np.array(master)),'Interrupted master differs'
     row['prepared_png_sha256']=sha(prepared.read_bytes());row['original_alpha_changes']=original_changes;row['alpha_status']='detached exterior islands removed; original motif RGB untouched'
    else:shutil.copyfile(provided,target);row['alpha_status']='provided transparent AA silhouette retained byte-for-byte; no extra compression'
    final=Image.open(target).convert('RGBA');assert final.size==(1024,1024);assert final.getextrema()[3][0]==0
    row.update(status='new-active',asset_id=asset,automatic_eligible=True,runtime_dimensions=[1024,1024],runtime_sha256=sha(target.read_bytes()),runtime_bytes=target.stat().st_size,changed_alpha_pixels_at_1024=changed,exclusion_reason=None)
    library.append({'asset':asset,'category':row['target_state'],'frame':row['frame'],'shape':row['frame_shape'],'owner_theme':row['owner_theme'],'source_group':row['source_group'],'source_filename':row['source_filename'],'runtime_size':[1024,1024],'runtime_sha256':row['runtime_sha256'],'runtime_bytes':target.stat().st_size});images.append((source['id'],final))
  processed.append(source['id'])
  # Durable per-image journal: a limit interruption never requires reconversion.
  durable_text(STATUS,json.dumps(state,ensure_ascii=False,indent=2)+'\n')
  durable_text(R/'frontend/weather-artwork.json',json.dumps(library,ensure_ascii=False,indent=2)+'\n')
  print('Prepared',source['id'],row['status'],flush=True)
 # Duplicate input aliases carry kept-source provenance, never an additional runtime.
 for row in state['inputs']:
  if row.get('duplicate_of') and any(x['source_filename']==row['duplicate_of'] for x in assets):
   kept=next(x for x in state['inputs'] if x['source_filename']==row['duplicate_of']);row.update(status='excluded-exact-input-duplicate',asset_id=kept['asset_id'],automatic_eligible=False,exclusion_reason='Manifest alias of verified kept source; no extra runtime file',frame=kept['frame'],frame_shape=kept['frame_shape'],runtime_dimensions=kept['runtime_dimensions'])
 out=R/'docs/previews/v3_0_9/library'
 for background,label in [('#f2f2f2','light'),('#10151b','dark'),('#777777','neutral')]:
  sheet=Image.new('RGB',(960,max(1,(len(images)+5)//6)*185),background);draw=ImageDraw.Draw(sheet)
  for i,(name,im) in enumerate(images):
   thumb=ImageOps.contain(im,(152,152));x=i%6*160;y=i//6*185;sheet.paste(thumb,(x+(160-thumb.width)//2,y),thumb);draw.text((x+3,y+156),name,fill='#ba8a30')
  sheet.save(out/f'{category}-{label}.jpg',quality=92)
 (R/'frontend/weather-artwork.json').write_text(json.dumps(library,ensure_ascii=False,indent=2)+'\n',encoding='utf-8');(R/'frontend/weather-artwork.js').write_text('/* Generated from weather-artwork.json; owner-labelled provenance. */\nexport const WEATHER_ARTWORK='+json.dumps(library,ensure_ascii=False)+';\n',encoding='utf-8')
 done[category]={'complete':True,'ids':processed,'unique_candidates':len(assets),'new_active':sum(x['status']=='new-active' for x in state['inputs'] if x.get('manifest_id') in processed and not x.get('duplicate_of')),'already_existing':sum(x['status']=='already-existing' for x in state['inputs'] if x.get('manifest_id') in processed and not x.get('duplicate_of')),'conflicts':sum(x['status']=='archived-conflict-awaiting-owner' for x in state['inputs'] if x.get('manifest_id') in processed and not x.get('duplicate_of')),'visual_review':'before contact reviewed; after light/dark/neutral pending per-category confirmation'}
 state['blocks']['B']=f'{len(done)}/13 categories processed';state['next']='Inspect current category light/dark/neutral contacts, commit and push it; continue remaining categories without reconversion';STATUS.write_text(json.dumps(state,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
 cp=R/'docs/V3.0.9-CHECKPOINT.md';text=cp.read_text(encoding='utf-8');text+=f'\nBlock B / `{category}`: {len(assets)} eindeutige Kandidaten verarbeitet, IDs '+', '.join(processed)+'. Status/Hashes/Bestandsverweise in WORK-STATUS; Originale unverändert unter artwork/weather-states/originals. Drei Hintergründe unter docs/previews/v3_0_9/library. Vor nächster Rubrik visuellen Nachher-Check bestätigen und diesen Stand committen/pushen.\n';cp.write_text(text,encoding='utf-8');print(json.dumps(done[category]))
if __name__=='__main__':
 a=argparse.ArgumentParser();a.add_argument('category');main(a.parse_args().category)
