"""Final V309 library audit; hashes, owner topics, silhouette preservation and duplicates."""
from pathlib import Path
from PIL import Image,ImageOps,ImageDraw
import json,hashlib,importlib.util,collections
import numpy as np
R=Path(__file__).resolve().parents[1];S=R/'docs/V3.0.9-WORK-STATUS.json'
sha=lambda b:hashlib.sha256(b).hexdigest()
spec=importlib.util.spec_from_file_location('cat',R/'tools/import-v309-category.py');m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
def main():
 s=json.loads(S.read_text(encoding='utf-8'));assert len(s['inputs'])==126 and len(s['categories'])==13
 assert all(x['complete'] and x['visual_review'].startswith('Passed') for x in s['categories'].values())
 rows=[x for x in s['inputs'] if not x.get('duplicate_of')];assert len(rows)==124
 counts=collections.Counter(x['status'] for x in rows);assert sum(counts.values())==124 and len([x for x in rows if x['category_conflict']])==3
 library=json.loads((R/'frontend/weather-artwork.json').read_text(encoding='utf-8'));ids=[x['asset'] for x in library];assert len(ids)==len(set(ids))
 decoded={};phashes={};pixels={};near=[];old_near=[]
 for x in rows:
  original=R/x['original_archive_path'];assert sha(original.read_bytes())==x['source_sha256'],original
  im=Image.open(original).convert('RGBA');assert sha(im.tobytes())==x['pixel_sha256'];pixels[x['manifest_id']]=x['pixel_sha256'];phashes[x['manifest_id']]=m.phash(im)
  if x['status']=='archived-conflict-awaiting-owner':assert not x['automatic_eligible'] and x['asset_id'] is None;continue
  assert x['asset_id'] in ids;target=R/'frontend/assets'/f"{x['asset_id']}.webp";assert sha(target.read_bytes())==x['runtime_sha256'];runtime=Image.open(target).convert('RGBA');assert runtime.size==(1024,1024) and runtime.getextrema()[3][0]==0
  decoded[x['manifest_id']]=np.array(runtime.resize((128,128)),dtype=float)
  prepared=R/'artwork/weather-states/prepared'/f"{x['manifest_id']}.png"
  if prepared.exists():
   a=np.array(im);b=np.array(Image.open(prepared).convert('RGBA'));assert np.array_equal(a[:,:,:3],b[:,:,:3]);assert np.all(b[:,:,3]<=a[:,:,3]);x['motif_RGB_preserved_in_master']=True
  x['runtime_4x_at_256_css']=True
  for n in x.get('near_existing',[]):
   if n['phash_distance']<=12 and n['rgba_mae_128']<18:old_near.append({'candidate':x['manifest_id'],**n,'decision':x.get('exclusion_reason') or 'retained pending visual comparison'})
 for i,a in enumerate(rows):
  for b in rows[i+1:]:
   if pixels[a['manifest_id']]==pixels[b['manifest_id']]:raise AssertionError(('unresolved pixel duplicate',a['manifest_id'],b['manifest_id']))
   dist=(int(phashes[a['manifest_id']],16)^int(phashes[b['manifest_id']],16)).bit_count()
   if dist<=12 and a['manifest_id'] in decoded and b['manifest_id'] in decoded:
    mae=float(np.abs(decoded[a['manifest_id']]-decoded[b['manifest_id']]).mean())
    if mae<18:near.append({'a':a['manifest_id'],'b':b['manifest_id'],'phash_distance':dist,'rgba_mae_128':round(mae,3),'same_frame':(a['frame'],a['frame_shape'])==(b['frame'],b['frame_shape']),'decision':'review contact; frame/material/motif variants are not duplicates solely by hash'})
 report={'version':'3.0.9 DEV','archive_sha256':s['archive']['expected_sha256'],'inputs':126,'unique_candidates':124,'duplicate_input_aliases':2,'counts':dict(counts),'category_counts':s['categories'],'records':s['inputs'],'near_new_pairs':near,'near_existing_pairs':old_near,'exact_pixel_duplicates_among_124':0,'review_required':bool(near or [x for x in old_near if x['candidate'].split('_0')[0]!='heavy_rain'])}
 out=R/'artwork/weather-states';(out/'import-report.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
 # Exact archive manifest and checksum list retain provenance independently of derived runtime files.
 import shutil
 for name in ['manifest.json','SHA256SUMS.txt']:
  src=R/'deliveries/V3.0.9/source/artwork/weather-states'/name
  if src.exists():shutil.copyfile(src,out/('source-'+name))
 # Pair sheets show potential duplicates side by side, with IDs; no automatic deletion by pHash.
 pairs=[(x['a'],x['b']) for x in near]+[(x['candidate'],x['asset']) for x in old_near if not x['candidate'].startswith('heavy_rain')]
 lookup={x['manifest_id']:R/'frontend/assets'/f"{x['asset_id']}.webp" for x in rows if x.get('asset_id')}
 for start in range(0,len(pairs),12):
  part=pairs[start:start+12];sheet=Image.new('RGB',(800,len(part)*150),'#777777');d=ImageDraw.Draw(sheet)
  for i,(a,b) in enumerate(part):
   for j,key in enumerate([a,b]):
    p=lookup.get(key,R/'frontend/assets'/f'{key}.webp');im=ImageOps.contain(Image.open(p).convert('RGBA'),(130,130));sheet.paste(im,(j*400,i*150),im);d.text((j*400+135,i*150+55),key,fill='white')
  sheet.save(R/'docs/previews/v3_0_9/library'/f'dedupe-pairs-{start//12+1}.jpg',quality=92)
 print(json.dumps({'counts':dict(counts),'near_new':len(near),'near_existing':len(old_near),'pair_sheets':(len(pairs)+11)//12},indent=2))
if __name__=='__main__':main()
