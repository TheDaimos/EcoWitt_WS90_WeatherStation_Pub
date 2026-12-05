import argparse,json,sys
from pathlib import Path
R=Path(__file__).resolve().parents[1];sys.path.insert(0,str(R/'frontend/tests'))
from browser_support import launch
from v307_support import runtime_server,open_fixture
from v307_cases import browser_cases
from playwright.sync_api import sync_playwright
args=argparse.ArgumentParser();args.add_argument('--browser',default='chromium');args.add_argument('--group',default='D');a=args.parse_args();O=R/'deliveries/V3.0.7/qa'/a.browser;O.mkdir(parents=True,exist_ok=True);results=[]
def passed(case):results.append({'case':case,'passed':True})
def shot(c,name):
 if a.browser=='chromium':
  d=R/'docs/previews/v3_0_7';d.mkdir(parents=True,exist_ok=True);c.screenshot(path=str(d/name))
with runtime_server() as url,sync_playwright() as pw:
 b=launch(getattr(pw,a.browser));p,c=open_fixture(b,url);errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
 if a.group=='D':
  p.evaluate('''()=>{const h=demoCard._rawHass,v=h.states['sensor.wetterstation_konfiguration'].attributes.config;window.diagConfig=v;v.sources.battery={entity:'sensor.synthetic_battery',mode:'entity'};v.sources.voltage={entity:'sensor.synthetic_voltage',mode:'entity'};v.sources.signal_strength={entity:'',mode:'disabled'};v.helpers.pause=true;h.states['sensor.wetterstation_wetterzustand'].state='disabled';h.states['sensor.synthetic_battery']={state:'56',attributes:{unit_of_measurement:'%'}};h.states['sensor.synthetic_voltage']={state:'5.1',attributes:{unit_of_measurement:'V'}};h.states['sensor.synthetic_signal']={state:'-102',attributes:{unit_of_measurement:'dBm'}};demoCard.hass={...h,states:{...h.states}}}''')
  assert c.locator('[data-diagnostic=battery]').is_visible();assert c.locator('[data-diagnostic=voltage]').is_visible();assert '56 %' in c.locator('[data-diagnostic=battery]').inner_text();assert '5,1 V' in c.locator('[data-diagnostic=voltage]').inner_text();assert c.locator('[data-diagnostic=signal_strength]').count()==0;passed('D01');shot(c.locator('header'),'header.png')
  for roles in [[],['battery'],['voltage'],['signal_strength'],['battery','voltage','signal_strength']]:
   p.evaluate('''roles=>{for(const [k,id] of [['battery','sensor.synthetic_battery'],['voltage','sensor.synthetic_voltage'],['signal_strength','sensor.synthetic_signal']])diagConfig.sources[k]={entity:roles.includes(k)?id:'',mode:roles.includes(k)?'entity':'disabled'};demoCard.hass={...demoCard._rawHass,states:{...demoCard._rawHass.states}}}''',roles)
   for k in ['battery','voltage','signal_strength']:assert c.locator('[data-diagnostic='+k+']').count()==int(k in roles)
  passed('D02')
  p.evaluate('demoCard.setConfig({...demoCard._yamlConfig,show_diagnostics:false})');assert c.locator('.diag-meters').is_hidden();p.evaluate('demoCard.setConfig({...demoCard._yamlConfig,show_diagnostics:true})');assert c.locator('.diag-meters').is_visible()
  for state,text in [('unknown','—'),('unavailable','—'),('0','0 %')]:
   p.evaluate('(state)=>{demoCard._rawHass.states["sensor.synthetic_battery"].state=state;demoCard.hass={...demoCard._rawHass,states:{...demoCard._rawHass.states}}}',state);assert text in c.locator('[data-diagnostic=battery]').inner_text()
  for width in [320,360,390,480,768,900,1024,1440]:
   p.set_viewport_size({'width':width,'height':844});assert c.locator('[data-diagnostic=voltage]').is_visible();assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
  passed('D03');assert p.evaluate('demoCard.frontendVersion')=='3.0.7 DEV';assert p.evaluate('nativeDemo.status().backend_version')=='3.0.7';passed('D04')
 if a.group=='I':
  other=b.new_page();other.goto(url.replace('/fixture','/empty'));other.evaluate("""async()=>{customElements.define('weather-station-premium',class extends HTMLElement{setConfig(c){this._config=c}get frontendVersion(){return '3.0.5 DEV'}set hass(x){this._hass=x}});await import('/custom_components/weather_station_premium/www/panel.js?v=3.0.7');window.panel=document.createElement('weather-station-premium-panel');document.body.append(panel);panel.hass={states:{},user:{is_admin:false}}}""");other.wait_for_function('panel._card');assert '3.0.5 DEV' in other.locator('weather-station-premium-panel').locator('.host-status').inner_text();assert '3.0.7 DEV' in other.locator('weather-station-premium-panel').locator('.host-status').inner_text();other.close();passed('D04-registered-class')
 if a.group!='D':browser_cases(a.group,p,c,passed,shot,url)
 assert not errors,errors;b.close()
(O/(a.group+'.json')).write_text(json.dumps({'browser':a.browser,'passed':True,'execution':'actual installed ESM runtime over HTTP, simulated HA/touch','results':results,'real_device':False},indent=2)+'\n');print('PASS',a.group,a.browser)
