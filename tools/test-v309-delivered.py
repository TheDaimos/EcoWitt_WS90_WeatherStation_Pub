"""Verify downloaded delivery bytes and smoke its installed ESM and standalone HTML."""
import hashlib,json,sys,zipfile
import re
from pathlib import Path
R=Path(__file__).resolve().parents[1];O=R/'deliveries/V3.0.9'
sys.path.insert(0,str(R/'frontend/tests'))
from browser_support import launch
from v309_support import runtime_server,open_fixture
from v307_cases import settings,sources,home,configuration
from playwright.sync_api import sync_playwright
from delivery_support import canonical_bytes
proof=json.loads((O/'SHA256SUMS.json').read_text())
digest=lambda b:hashlib.sha256(b).hexdigest()
for name,item in proof['artifacts'].items():
 raw=(O/name).read_bytes();assert digest(raw)==item['sha256'] and len(raw)==item['bytes'],name
with zipfile.ZipFile(O/'Weather-Station-Premium-V3.0.9-DEV.zip') as z:
 assert z.testzip() is None
 for name,item in json.loads(z.read('SHA256SUMS.json')).items():
  raw=z.read(name);assert digest(raw)==item['sha256'] and len(raw)==item['bytes'],name
 payload={n:{'sha256':digest(z.read(n)),'bytes':len(z.read(n))} for n in z.namelist() if n.startswith('custom_components/')}
 assert payload==proof['managed_sha256'] and len(payload)==proof['managed_files']
 remote=json.loads((O/'ci-qa/dra-remote.json').read_text());assert payload==remote['payload']
 for name,item in payload.items():assert digest(canonical_bytes(R/name))==item['sha256'],name
 for name in payload:
  if name.endswith('.js'):
   for path in re.findall(r"(?:from\s*|import\s*)['\"]([^'\"]+)['\"]",z.read(name).decode()):
    if path.startswith('.'):
     from posixpath import normpath,join,dirname
     assert normpath(join(dirname(name),path.split('?',1)[0])) in payload,(name,path)
 target=(O/'extracted').resolve()
 for name in z.namelist():
  path=(target/name).resolve();assert path.is_relative_to(target)
  path.parent.mkdir(parents=True,exist_ok=True);path.write_bytes(z.read(name))
results=[]
with runtime_server(target/'custom_components/weather_station_premium') as url,sync_playwright() as pw:
 for name in ['chromium','webkit']:
  b=launch(getattr(pw,name));p,c=open_fixture(b,url);errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
  assert c.locator('.diag-meters').is_visible();before=p.evaluate('JSON.stringify(nativeDemo.status())')
  settings(c);sources(c);c.locator('[data-me-row=temperature] [data-sensor-visibility]').tap()
  assert c.locator('[data-panel=temperature]').first.is_hidden();home(c);configuration(c)
  assert c.locator('[data-cc-source=temperature] [data-sensor-visibility]').get_attribute('aria-pressed')=='false'
  c.locator('[data-cc-source=temperature] .cc-gear').tap()
  assert c.locator('.sv-line [data-sensor-visibility]').get_attribute('aria-pressed')=='false'
  c.locator('[data-cc-picker-back]').tap();assert p.evaluate('JSON.stringify(nativeDemo.status())')==before
  home(c);c.locator('[data-aie-tab=icons]').tap()
  def choose(card,selector,label):
   card.locator(selector).locator('..').locator('.pd-trigger').tap();card.locator('[role=option]').filter(has_text=label).last.tap()
  choose(c,'[data-icon-filter]','Nach Rubriken gruppiert');assert c.locator('[data-icon-group]').count()>5
  choose(c,'[data-aie-target]','Blitzeis bei Sonnenaufgang möglich')
  choose(c,'[data-icon-method]','Automatisch nach Rubrik');assert c.locator('[data-icon-method]').input_value()=='auto'
  assert '/aie-v309-flash_ice_' in c.locator('.icon-current img').get_attribute('src')
  # Actual delivered artifact: largest weather-icon step in all supported major layouts.
  c.locator('[data-close-menu]').tap()
  maximum=0
  for width in [320,390,768,1024,1440]:
   p.set_viewport_size({'width':width,'height':1024})
   for profile in ['one_pager','master','clean','astronomy']:
    p.evaluate('(x)=>demoCard._setPreset(x)',profile)
    value=p.evaluate("""async()=>{const m=await import('/custom_components/weather_station_premium/www/runtime/aie.js?v=3.0.9');let n=0;for(const size of ['small','medium','large','maximized']){m.setWeatherIconSize(demoCard,id=>'/custom_components/weather_station_premium/www/runtime/assets/'+id+'.webp',size);for(const img of demoCard.shadowRoot.querySelectorAll('[data-aie-open] img')){const b=img.getBoundingClientRect();n=Math.max(n,b.width,b.height)}}return n}""")
    maximum=max(maximum,value)
  assert 0<maximum<=256,maximum
  if name=='chromium':c.screenshot(path=str(R/'docs/previews/v3_0_9/delivered-runtime.png'))
  assert not errors,errors;p.close()
  d=b.new_page(has_touch=True);d.goto((O/'Weather-Station-Premium-V3.0.9-DEV-Demo.html').as_uri())
  d.wait_for_function("window.nativeDemo?.status().ready&&demoCard.frontendVersion==='3.0.9 DEV'")
  card=d.locator('weather-station-premium').first
  if card.locator('dialog[open]').count():card.locator('[data-close-menu]').tap()
  settings(card);sources(card)
  card.locator('[data-me-row=temperature] [data-sensor-visibility]').tap()
  assert card.locator('[data-panel=temperature]').first.is_hidden()
  card.locator('[data-close-menu]').tap();d.evaluate("changeWeather('sunrise_ice')")
  assert card.locator('[data-aie-open=sunrise_ice_possible]').is_visible()
  settings(card);card.locator('[data-aie-tab=icons]').tap();choose(card,'[data-icon-filter]','Nach Rubriken gruppiert')
  assert card.locator('[data-icon-group]').count()>5;b.close()
  results.append({'browser':name,'installed_esm':True,'standalone':True,'three_controls':True,'no_backend_write':True,'actual_artifact_icon_groups_and_auto_mode':True,'standalone_sunrise_simulation':True,'largest_weather_icon_css':maximum,'minimum_retina_factor':1024/maximum})
report={'source_commit':proof['source_commit'],'passed':True,'managed_files':len(payload),'all_external_and_internal_hashes':True,'remote_payload_identical':True,'browsers':results,'real_device':False}
(O/'ci-qa/delivered-smoke.json').write_text(json.dumps(report,indent=2)+'\n');print(json.dumps(report,indent=2))
