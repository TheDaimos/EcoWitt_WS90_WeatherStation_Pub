import sys,json
from pathlib import Path
R=Path(__file__).resolve().parents[1];sys.path.insert(0,str(R/'frontend/tests'))
from v309_support import runtime_server,open_fixture
from browser_support import launch
from v307_cases import settings
from playwright.sync_api import sync_playwright
name=sys.argv[1] if len(sys.argv)>1 else 'chromium';results=[]
def ok(case,condition=True):assert condition,case;results.append({'case':case,'passed':True})
with runtime_server() as url,sync_playwright() as pw:
 b=launch(getattr(pw,name));p,c=open_fixture(b,url);errors=[];p.on('pageerror',lambda e:errors.append(str(e)));settings(c);c.locator('[data-aie-tab=icons]').tap()
 def choose(selector,label):
  control=c.locator(selector);control.locator('..').locator('.pd-trigger').tap();c.locator('[role=option]').filter(has_text=label).last.tap()
 count=c.locator('[data-aie-icon]').count();ok('I01',count>=168);choose('[data-icon-filter]','Nach Rubriken gruppiert');ok('I02',c.locator('[data-icon-group]').count()>5)
 group=c.locator('[data-icon-group=thunderstorm]');group.locator('summary').tap();ok('I05',group.get_attribute('open') is None)
 c.locator('[data-aie-tab=settings]').tap();c.locator('[data-aie-tab=icons]').tap();ok('I04',c.locator('[data-icon-filter]').input_value()=='grouped');ok('I05-reopen',c.locator('[data-icon-group=thunderstorm]').get_attribute('open') is None)
 choose('[data-icon-filter]','Gewitter im Radius');ok('I03',c.locator('[data-aie-icon]').count()>=6)
 choose('[data-aie-target]','Gewitter im Radius');ok('I06',c.locator('.icon-current').inner_text().find('Systembedingt')>=0);ok('I07',c.locator('.icon-current img').get_attribute('src').endswith('/weather.webp'))
 motif=c.locator('[data-aie-icon]').first.get_attribute('data-aie-icon');c.locator('[data-aie-icon]').first.tap();ok('I08',c.locator('[data-aie-icon][aria-pressed=true]').get_attribute('data-aie-icon')==motif and 'Manuell' in c.locator('.icon-current').inner_text())
 choose('[data-icon-method]','Automatisch nach Rubrik');auto=c.locator('.icon-current img').get_attribute('src');ok('I09',bool(auto));ok('I10','v309-' in auto)
 p.evaluate("(()=>{const h=demoCard._rawHass;h.states['sensor.wetterstation_wetterzustand'].state='thunderstorm';demoCard.hass={...h,states:{...h.states}}})()")
 c.locator('[data-close-menu]').tap();p.wait_for_timeout(200);src=c.locator('[data-aie-open=thunderstorm] img').get_attribute('src')
 p.evaluate("(()=>{const h=demoCard._rawHass;for(let i=0;i<10;i++)demoCard.hass={...h,states:{...h.states}}})()");ok('I11',src==c.locator('[data-aie-open=thunderstorm] img').get_attribute('src'))
 # Reload keeps the stored automatic epoch when weather has not changed.
 saved=p.evaluate("JSON.stringify(Object.entries(localStorage).filter(([k])=>k.startsWith('wsp.aie.icons:')))");p.reload();p.wait_for_function('window.nativeDemo?.status().ready');settings(c);c.locator('[data-aie-tab=icons]').tap();ok('I12',c.locator('[data-icon-method]').input_value()=='auto')
 choose('[data-icon-method]','Manuell');ok('I13',motif in c.locator('.icon-current img').get_attribute('src'))
 with p.expect_download() as info:c.locator('[data-icon-export]').tap()
 download=info.value;temp=R/'deliveries/V3.0.9/qa/icon-export.json';temp.parent.mkdir(parents=True,exist_ok=True);download.save_as(temp)
 c.locator('[data-aie-reset=icon]').tap();p.once('dialog',lambda d:d.accept());c.locator('[data-icon-import]').set_input_files(temp);p.wait_for_function("document.querySelector('weather-station-premium').shadowRoot.querySelector('[data-icon-method]').value==='manual'");ok('I14',motif in c.locator('.icon-current img').get_attribute('src'))
 # Native old mapping remains usable; renderer fallback rejects an unavailable asset.
 result=p.evaluate("""async()=>{const m=await import('/custom_components/weather_station_premium/www/runtime/icon-library.js?v=3.0.9');m.writeIconPreferences(demoCard,p=>{p._modes.thunderstorm='manual';p.thunderstorm='missing_file'});return m.resolveWeatherIcon(demoCard,'thunderstorm','weather')}""");ok('I15',result=='weather')
 choose('[data-aie-target]','Blitzeis bei Sonnenaufgang möglich');ok('A15',c.locator('.icon-current img').get_attribute('src').endswith('/aie-v309-flash_ice_10.webp'))
 for mode in ['Manuell','Automatisch nach Rubrik','Systembedingt']:choose('[data-icon-method]',mode)
 # Every imported owner category is available in both manual and same-category automatic paths.
 expected={}
 for item in json.loads((R/'frontend/weather-artwork.json').read_text(encoding='utf-8')):
  expected.setdefault(item['category'],[]).append(item['asset'])
 checks=p.evaluate("""async expected=>{
  const m=await import('/custom_components/weather_station_premium/www/runtime/icon-library.js?v=3.0.9');
  const d=await import('/custom_components/weather_station_premium/www/runtime/weather-catalog.js?v=3.0.9');
  const out=[];
  for(const [role,ids] of Object.entries(expected)){
   m.writeIconPreferences(demoCard,p=>{p._modes??={};p._frames??={};p._frames[role]='any';p._modes[role]='auto'});
   const pool=m.iconPool(demoCard,role);if(pool.length!==ids.length||ids.some(id=>!pool.includes(id)))throw Error(role+' incomplete pool');
   const chosen=m.resolveWeatherIcon(demoCard,role,d.WEATHER_DEFAULTS[role]);
   if(!ids.includes(chosen))throw Error(role+' wrong automatic category');
   for(let i=0;i<10;i++)if(m.resolveWeatherIcon(demoCard,role,d.WEATHER_DEFAULTS[role])!==chosen)throw Error('unstable '+role);
   for(const id of ids){m.writeIconPreferences(demoCard,p=>{p._modes[role]='manual';p[role]=id});if(m.resolveWeatherIcon(demoCard,role,d.WEATHER_DEFAULTS[role])!==id)throw Error('manual '+id)}
   m.writeIconPreferences(demoCard,p=>{p._modes[role]='system'});if(m.resolveWeatherIcon(demoCard,role,d.WEATHER_DEFAULTS[role])!==d.WEATHER_DEFAULTS[role])throw Error('system '+role);
   out.push(role);
  }
  demoCard._failedWeatherAssets??=new Set();demoCard._failedWeatherAssets.add(d.WEATHER_DEFAULTS.sunrise_ice_possible);
  if(m.resolveWeatherIcon(demoCard,'sunrise_ice_possible',d.WEATHER_DEFAULTS.sunrise_ice_possible)!=='aie-02-glatteis')throw Error('legacy sunrise fallback');
  demoCard._failedWeatherAssets.clear();return out;
 }""",expected)
 ok('B03-all-imported-category-pools',len(checks)>=13)
 # Pixel ratio is evaluated against the actual largest supported icon step, not a guessed viewport.
 max_css=p.evaluate("""async()=>{const m=await import('/custom_components/weather_station_premium/www/runtime/aie.js?v=3.0.9');let max=0;for(const size of ['small','medium','large','maximized']){m.setWeatherIconSize(demoCard,n=>'/custom_components/weather_station_premium/www/runtime/assets/'+n+'.webp',size);for(const img of demoCard.shadowRoot.querySelectorAll('.aie-weather-icon,.aie-icon img,[data-aie-open] img')){const r=img.getBoundingClientRect();max=Math.max(max,r.width,r.height)}}return max}""")
 ok('B02-rendered-4x',0<max_css<=256)

 for width in [320,360,390,480,768,900,1024,1440]:
  p.set_viewport_size({'width':width,'height':844 if width<768 else 768});ok('responsive-'+str(width),p.evaluate('document.documentElement.scrollWidth<=innerWidth'))
 if name=='chromium':c.locator('.menu').screenshot(path=str(R/'docs/previews/v3_0_9/icon-selection.png'))
 assert not errors,errors;b.close()
O=R/'deliveries/V3.0.9/qa'/name;O.mkdir(parents=True,exist_ok=True);(O/'icons.json').write_text(json.dumps({'passed':True,'browser':name,'results':results,'real_device':False},indent=2)+'\n');print('PASS icons',name,len(results))
