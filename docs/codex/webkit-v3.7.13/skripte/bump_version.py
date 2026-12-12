"""Version/cache markers only. Historical JS comments and weather wording stay intact."""
import hashlib,json,subprocess,sys
from pathlib import Path
r=Path(sys.argv[1]);changed=[]
files=subprocess.check_output(['git','ls-files'],cwd=r,text=True).splitlines()
for name in files:
 p=r/name
 if name.startswith(('docs/','artwork/','deliveries/')) or '/assets/' in name or '/runtime/' in name or p.suffix.lower() not in ['.py','.js','.mjs','.json','.html','.yaml','.yml'] and name!='VERSION':continue
 if name in ['frontend/beispiel.yaml','custom_components/weather_station_premium/www/runtime-manifest.json']:continue
 raw=p.read_bytes();s=raw.decode('utf-8');new=s
 if name.startswith('frontend/') and p.suffix=='.js' and '/tests/' not in name:
  new=s.replace('?v=3.7.12','?v=3.7.13')
  if name=='frontend/weather-station-premium.js':new=new.replace("VERSION='3.7.12'","VERSION='3.7.13'").replace('Weather Station Premium 3.7.12 DEV','Weather Station Premium 3.7.13 DEV')
 elif name=='tools/v351-exact-pairs.json':new=s.replace('?v=3.7.12','?v=3.7.13')
 elif name=='VERSION' or name.startswith(('tools/','frontend/tests/','.github/workflows/','custom_components/')) or name=='frontend/demo.html':new=s.replace('3.7.12','3.7.13')
 if new!=s:p.write_bytes(new.encode('utf-8'));changed.append(name)
manifest=r/'custom_components/weather_station_premium/www/runtime-manifest.json';m=json.loads(manifest.read_text());m['frontend_version']='3.7.13'
for name in m['files']:
 src=r/'frontend'/name;raw=src.read_bytes();dest=r/'custom_components/weather_station_premium/www/runtime'/name
 if dest.read_bytes()!=raw:dest.write_bytes(raw)
 m['files'][name]={'sha256':hashlib.sha256(raw).hexdigest(),'bytes':len(raw)}
manifest.write_bytes((json.dumps(m,indent=2,ensure_ascii=False)+'\n').encode('utf-8'))
print('Updated version/cache files:',len(changed))
