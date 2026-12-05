"""Focused V309 premium-form checks on canonical ESM with existing simulated HA."""
import argparse,functools,http.server,threading,contextlib,json,sys
from pathlib import Path
R=Path(__file__).resolve().parents[1];sys.path.insert(0,str(R/'frontend/tests'))
from browser_support import launch
from playwright.sync_api import sync_playwright
parser=argparse.ArgumentParser();parser.add_argument('--dialog',choices=['aie','lightning','effects'],required=True);parser.add_argument('--phase',choices=['before','after'],default='after');parser.add_argument('--browser',default='chromium');parser.add_argument('--layout-only',action='store_true');a=parser.parse_args();O=R/'deliveries/V3.0.9/qa';O.mkdir(parents=True,exist_ok=True);P=R/'docs/previews/v3_0_9';P.mkdir(exist_ok=True,parents=True)
html=(R/'frontend/demo.html').read_text(encoding='utf-8').replace("import './weather-station-premium.js';","import '/frontend/weather-station-premium.js';").replace("from './tests/native-demo.js'","from '/frontend/tests/native-demo.js'").replace('installNativeDemo(card,hass,entities,states,','card._nativeSetupSeen=true;installNativeDemo(card,hass,entities,states,')
class Handler(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
 def do_GET(self):
  if self.path=='/fixture':self.send_response(200);self.send_header('Content-Type','text/html; charset=utf-8');self.end_headers();self.wfile.write(html.encode());return
  super().do_GET()
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Handler,directory=str(R)));threading.Thread(target=server.serve_forever,daemon=True).start();results=[]
with sync_playwright() as pw:
 b=launch(getattr(pw,a.browser));p=b.new_page(viewport={'width':390,'height':844},has_touch=True,reduced_motion='reduce');p.set_default_timeout(10000);errors=[];p.on('pageerror',lambda e:errors.append(str(e)));p.goto(f'http://127.0.0.1:{server.server_port}/fixture');p.wait_for_function('window.nativeDemo?.status().ready');c=p.locator('weather-station-premium').first
 c.locator('[data-diag-gear]').tap()
 if a.dialog=='lightning':c.locator('[data-aie-tab=parameters]').tap();c.locator('[data-aie-config-section=lightning]').tap()
 else:c.locator('[data-aie-tab='+('parameters' if a.dialog=='aie' else 'effects')+']').tap()
 p.wait_for_timeout(150)
 if a.phase=='after':
  form=c.locator('[data-form='+a.dialog+']');assert form.count()==1
  for width,height in [(320,740),(360,800),(390,844),(430,900),(768,1024),(1024,768),(1440,900)]:
   p.set_viewport_size({'width':width,'height':height});p.wait_for_timeout(30);assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
   for row in form.locator('.pf-row').all():
    assert row.evaluate('(e)=>e.scrollWidth<=e.clientWidth+1');label=row.locator('.pf-label');assert label.evaluate('(e)=>getComputedStyle(e).textAlign')=='left'
   for trigger in form.locator('.pd-trigger').all():assert 43<=trigger.bounding_box()['height']<=46
  results.append('U-layout widths320..1440, portrait/landscape, touch44, no overflow')
  label=form.locator('.pf-label label').first if form.locator('.pf-label label').count() else form.locator('.pf-label').first;original=label.inner_html();label.evaluate('(e)=>e.textContent="Sehr lange eindeutige Feldbeschriftung mit zusätzlicher Erklärung ".repeat(4)');p.set_viewport_size({'width':320,'height':740});assert form.evaluate('(e)=>e.scrollWidth<=e.clientWidth+1');label.evaluate('(e,s)=>e.innerHTML=s',original);results.append('U-long labels without clipping or horizontal overflow')
  p.set_viewport_size({'width':390,'height':844})
  dropdown=form.locator('.pd-trigger').first
  if dropdown.count():
   dropdown.tap();assert c.locator('[role=listbox]').is_visible();p.keyboard.press('Escape');assert c.locator('[role=listbox]').count()==0;assert dropdown.evaluate('(e)=>e.getRootNode().activeElement===e');results.append('U04 shared listbox, Escape/focus, no native select')
   dropdown.tap();c.locator('.menutitle>span').tap();assert c.locator('[role=listbox]').count()==0
   select=form.locator('select').first;old=select.input_value();original=select.locator('option:checked').text_content();revision=p.evaluate('nativeDemo.status().revision');dropdown.focus();p.keyboard.press('ArrowDown');p.keyboard.press('End');p.keyboard.press('Enter');assert p.evaluate('nativeDemo.status().revision')==revision;dropdown.tap();c.locator('[role=option]').filter(has_text=original).tap();assert select.input_value()==old;results.append('U04 keyboard choice, outside touch and no immediate write')
  assert all(not x.is_visible() for x in form.locator('select').all())
  if not a.layout_only:
   if a.dialog=='aie':
    revision=p.evaluate('nativeDemo.status().revision');c.locator('[data-aie-heartbeat=warn]').fill('120');c.locator('[data-aie-heartbeat=offline]').fill('300');c.locator('[data-aie-heartbeat-save]').tap();p.wait_for_function('(r)=>nativeDemo.status().revision===r+1',arg=revision);revision+=1
    c.locator('[data-aie-heartbeat=offline]').fill('100');c.locator('[data-aie-heartbeat-save]').tap();assert p.evaluate('nativeDemo.status().revision')==revision;assert 'Offline' in c.locator('[data-aie-feedback]').inner_text();results.append('U05 heartbeat grouped write and rejected invalid range');c.locator('[data-aie-tab=settings]').tap();c.locator('[data-aie-tab=parameters]').tap()
   elif a.dialog=='effects':
    revision=p.evaluate('nativeDemo.status().revision');c.locator('[data-aie-save=effects]').tap();p.wait_for_function('(r)=>nativeDemo.status().revision===r+1',arg=revision);results.append('U05 unchanged effects writer')
   else:
    assert form.locator('[data-cc-info]').count()==3;form.locator('[data-cc-info]').first.tap();assert c.locator('[data-cc-action=help-back]').is_visible();c.locator('[data-cc-action=help-back]').tap();results.append('U05 original per-field Info/back');revision=p.evaluate('nativeDemo.status().revision');c.locator('[data-cc-lightning=radius_km]').fill('15');c.locator('[data-cc-action=save]').tap();p.wait_for_function('(r)=>nativeDemo.status().revision===r+1',arg=revision);assert p.evaluate('nativeDemo.status().configuration.lightning.radius_km')==15;results.append('U05 existing confirmed full-config writer')

 if a.browser=='chromium':
    toggle=form.locator('.pd-trigger').first;toggle.tap();c.locator('[role=option]').filter(has_text='AN').tap();c.locator('.menu').screenshot(path=str(P/'lightning-on.png'));toggle.tap();c.locator('.menu').screenshot(path=str(P/'lightning-open.png'));p.keyboard.press('Escape');toggle.tap();c.locator('[role=option]').filter(has_text='AUS').tap()
 if a.browser=='chromium':c.locator('.menu').screenshot(path=str(P/(a.dialog+'-'+a.phase+'.png')))
 assert not errors,errors;b.close()
server.shutdown();(O/(a.dialog+'-'+a.phase+'-'+a.browser+('-layout' if a.layout_only else '')+'.json')).write_text(json.dumps({'passed':True,'dialog':a.dialog,'phase':a.phase,'browser':a.browser,'execution':'canonical ESM / existing simulated HA; no installed V309 artifact yet','results':results,'real_device':False},indent=2)+'\n');print('PASS',a.dialog,a.phase,a.browser)
