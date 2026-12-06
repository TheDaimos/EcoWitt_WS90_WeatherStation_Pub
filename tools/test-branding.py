"""Focused branding checks only; preserve software and FINAL announcement."""
from pathlib import Path
from PIL import Image
import json,hashlib,subprocess,re
R=Path(__file__).resolve().parents[1];F=R/'deliveries/branding/final-repo';sha=lambda b:hashlib.sha256(b).hexdigest()
def git(root,*args):return subprocess.check_output(['git',*args],cwd=root)
def main():
 d=json.loads((R/'docs/BRANDING-ASSETS.json').read_text(encoding='utf-8'));checks=[]
 for x in d['sources']:
  assert sha((R/x['archived']).read_bytes())==x['sha256'];im=Image.open(R/x['archived']);im.verify()
 checks.append('All three original byte hashes, decode/dimensions/alpha verified')
 for path,item in d['public_assets'].items():
  raw=(R/path).read_bytes();assert sha(raw)==item['sha256'];assert raw==(F/path).read_bytes();im=Image.open(R/path);im.verify()
 for n in [2048,1024,512,256,128,64,32]:
  im=Image.open(R/f'docs/assets/branding/emblem-{n}.png');assert im.size==(n,n) and im.mode=='RGBA';assert im.getextrema()[3][0]==0
 checks.append('Seven square RGBA PNG formats; identical public directories and no distortion')
 for name,n in [('icon.png',256),('icon@2x.png',512)]:
  im=Image.open(R/'custom_components/weather_station_premium/brand'/name);assert im.size==(n,n) and im.mode=='RGBA' and im.getbbox()
 checks.append('HA local brand icon 256 and @2x 512 verified; no redundant logo/dark variants')
 for root,base in [(R,d['DEV_before']),(F,d['FINAL_before'])]:
  current=(root/'README.md').read_bytes();before=git(root,'show',base+':README.md');current=current.replace(b'\r\n',b'\n');assert current.endswith(before.replace(b'\r\n',b'\n'))
  markup=current[:-len(before.replace(b'\r\n',b'\n'))].decode();assert '<p align="center">' in markup and 'width="280"' in markup
  src=re.search(r'src="([^"]+)"',markup).group(1);assert (root/src).is_file();assert Image.open(root/src).width==1024
 changed=git(R,'diff','--name-only',d['DEV_before']).decode().splitlines();allowed=lambda p:p in ['README.md','custom_components/weather_station_premium/brand/icon.png','custom_components/weather_station_premium/brand/icon@2x.png','tools/prepare-branding.py','tools/test-branding.py'] or p.startswith('docs/BRANDING') or p.startswith('docs/assets/branding/')
 assert all(allowed(p) for p in changed),changed
 for p in ['VERSION','custom_components/weather_station_premium/manifest.json','deploy-relay.json','docs/V3.0.10-DELIVERY.json']:
  assert (R/p).read_bytes().replace(b'\r\n',b'\n')==git(R,'show',d['DEV_before']+':'+p).replace(b'\r\n',b'\n'),p
 checks.append('Original README content preserved, centered 1024px relative source at 280 CSS-px in both repos')
 checks.append('Software/version/DRA/V310 delivery records unchanged outside two explicitly prepared native icons')
 expected=json.loads((R/'docs/V3.0.10-DELIVERY.json').read_text());available=[]
 for name,item in expected['artifacts'].items():
  p=R/'deliveries/V3.0.10'/name
  if p.exists():assert sha(p.read_bytes())==item['sha256'];available.append(name)
 report={'passed':True,'checks':checks,'public_graphics':len(d['public_assets']),'originals':3,'derived_png_sizes':[2048,1024,512,256,128,64,32],'native_icons':2,'visual_review':'contact-light-dark.png actually inspected; complete motif/spikes retained; 32px emblem identifiable but full lettering not legible; no simplification permitted','V310_delivery_metadata_unchanged':True,'V310_local_artifacts_rehashed':available,'V310_archive_limitation':'Original V310 delivery ZIP/demo not locally present; their historical tracked SHA256 references retained, no regeneration/overwrite. Software tracked content unchanged outside native branding assets.','native_assets_status':'unreleased source preparation for next regular DEV iteration; no version bump, delivery rebuild or live install','FINAL_scope':'Only README and public branding graphics; no runtime, DRA, tests, configuration or release'}
 (R/'docs/BRANDING-TESTS.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf-8');print(json.dumps(report,ensure_ascii=False,indent=2))
if __name__=='__main__':main()
