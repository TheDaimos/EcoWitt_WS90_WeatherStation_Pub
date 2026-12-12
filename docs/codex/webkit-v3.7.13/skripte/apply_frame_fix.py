"""Apply one exact protected pair and refresh mirror/manifest/source evidence."""
import hashlib,json,shutil,time
from pathlib import Path
base=Path(__file__).resolve().parent;repo=base/'repo';e=base/'evidence'
old='  const elapsed=last===null?1/60:Math.min(.25,Math.max(.001,(ts-last)/1000));last=ts;const n=Math.max(1,Math.ceil(elapsed*240)),dt=elapsed/n;'
new='  // V3.7.13: catch up measured 500-850 ms WebKit frames in the same 240 Hz sub-steps; ordinary frames and spring constants stay identical.\n'+old.replace('Math.min(.25,','Math.min(1,')
front=repo/'frontend/aie.js';runtime=repo/'custom_components/weather_station_premium/www/runtime/aie.js'
raw=front.read_bytes();assert raw==runtime.read_bytes();text=raw.decode('utf-8');assert text.count(old)==1 and new not in text
snapshot=json.loads((e/'source-snapshot.json').read_bytes());before=snapshot['managed_tree_sha256']
shutil.copy2(e/'source-snapshot.json',e/'source-snapshot-candidate-A.json')
backup=base/'candidate-A';backup.mkdir(exist_ok=True)
for path in [front,repo/'custom_components/weather_station_premium/www/runtime-manifest.json',repo/'frontend/demo-standalone.html']:
    shutil.copy2(path,backup/path.name)
pairs_file=repo/'tools/v351-exact-pairs.json';pairs=json.loads(pairs_file.read_bytes());pairs['frontend/aie.js'].append([old,new])
pairs_file.write_bytes((json.dumps(pairs,ensure_ascii=False,indent=1)+'\n').encode('utf-8'))
updated=text.replace(old,new).encode('utf-8');front.write_bytes(updated);runtime.write_bytes(updated)
manifest_file=repo/'custom_components/weather_station_premium/www/runtime-manifest.json';manifest=json.loads(manifest_file.read_bytes())
manifest['files']['aie.js']={'sha256':hashlib.sha256(updated).hexdigest(),'bytes':len(updated)}
manifest_file.write_bytes((json.dumps(manifest,ensure_ascii=False,indent=2)+'\n').encode('utf-8'))
for path in snapshot['files']:
    data=(repo/path).read_bytes();snapshot['files'][path]={'sha256':hashlib.sha256(data).hexdigest(),'bytes':len(data)}
snapshot['managed_tree_sha256']=hashlib.sha256(json.dumps(snapshot['files'],sort_keys=True,separators=(',',':')).encode()).hexdigest()
snapshot['candidate']='B: explicit fill + FLIP cleanup + real-time spring catch-up'
(e/'source-snapshot.json').write_bytes((json.dumps(snapshot,indent=2)+'\n').encode())
change={'changed_epoch':time.time(),'before_payload_tree_sha256':before,'after_payload_tree_sha256':snapshot['managed_tree_sha256'],'pair_file':'tools/v351-exact-pairs.json','protected_file':'frontend/aie.js','old':old,'new':new,'tests_changed':False}
(e/'frame-source-change.json').write_bytes((json.dumps(change,indent=2)+'\n').encode())
print(json.dumps({'before':before,'after':snapshot['managed_tree_sha256'],'aie':manifest['files']['aie.js'],'additional_exact_pairs':1},indent=2))
