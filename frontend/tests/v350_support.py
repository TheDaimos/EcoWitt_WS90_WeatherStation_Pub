"""Serve the real installed modules with the existing standalone HA simulation."""
import functools,http.server,threading,contextlib
from pathlib import Path
R=Path(__file__).resolve().parents[2]
@contextlib.contextmanager
def runtime_server(component=None):
 html=(R/'frontend/demo.html').read_text(encoding='utf-8').replace("import './weather-station-premium.js';","import '/custom_components/weather_station_premium/www/runtime/weather-station-premium.js?v=3.7.11';").replace("from './tests/native-demo.js'","from '/frontend/tests/native-demo.js'").replace('show_diagnostics:true,','').replace('installNativeDemo(card,hass,entities,states,','card._nativeSetupSeen=true;installNativeDemo(card,hass,entities,states,')
 class Handler(http.server.SimpleHTTPRequestHandler):
  def log_message(self,*args):pass
  def do_GET(self):
   if self.path=='/empty':
    self.send_response(200);self.send_header('Content-Type','text/html');self.end_headers();self.wfile.write(b'<!doctype html><body></body>');return
   if self.path=='/fixture':
    self.send_response(200);self.send_header('Content-Type','text/html; charset=utf-8');self.end_headers();self.wfile.write(html.encode());return
   if component and self.path.startswith('/custom_components/weather_station_premium/'):
    path=Path(component)/self.path.split('?',1)[0].removeprefix('/custom_components/weather_station_premium/');raw=path.read_bytes();self.send_response(200);self.send_header('Content-Type','text/javascript' if path.suffix=='.js' else self.guess_type(str(path)));self.end_headers();self.wfile.write(raw);return
   super().do_GET()
 server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Handler,directory=str(R)));threading.Thread(target=server.serve_forever,daemon=True).start()
 try:yield f'http://127.0.0.1:{server.server_port}/fixture'
 finally:server.shutdown()
def open_fixture(browser,url,width=390):
 page=browser.new_page(viewport={'width':width,'height':844},has_touch=True,reduced_motion='reduce');page.set_default_timeout(30000);page.goto(url,wait_until='domcontentloaded',timeout=60000);page.wait_for_function("window.nativeDemo?.status().ready&&demoCard.frontendVersion==='3.7.11 DEV'",timeout=60000);page.wait_for_load_state('load',timeout=60000);return page,page.locator('weather-station-premium').first

def check_dashboard_tips(page,frame,width,shot=None):
 """Real rendered guide and user taps. Spy on clipboard, not an actual OS clipboard write."""
 import yaml
 from playwright.sync_api import expect
 tips=frame.locator('#dashboard-tips')
 assert tips.count()==1 and tips.get_attribute('open') is None
 # Confirm the CSP prevents execution of inline scripts and event attributes;
 # the existing trusted parent callbacks must still receive real user taps.
 assert frame.locator('meta[http-equiv="Content-Security-Policy"]').count()==1
 assert "script-src 'none'" in frame.locator('meta[http-equiv="Content-Security-Policy"]').get_attribute('content')
 assert frame.locator('html').evaluate("""el=>{const d=el.ownerDocument,w=d.defaultView,s=d.createElement('script'),b=d.createElement('button');w.__wspCspProbe=0;s.textContent='window.__wspCspProbe=1';d.head.append(s);b.setAttribute('onclick','window.__wspCspProbe=2');d.body.append(b);b.click();s.remove();b.remove();return w.__wspCspProbe===0}""")
 tips.locator('summary').tap()
 assert tips.get_attribute('open') is not None
 assert frame.locator('html').evaluate('(el)=>el.scrollWidth<=el.clientWidth+1')
 assert tips.locator('summary').evaluate("(el)=>{const s=el.querySelector('strong'),r=el.getBoundingClientRect(),t=s.getBoundingClientRect();return t.left>=r.left&&t.right<=r.right&&s.scrollWidth<=s.clientWidth+1}")
 assert tips.locator('[data-wsp-copy]').count()==3
 assert 'Dashboard-Ressource' not in tips.inner_text()
 assert 'JavaScript-Modul' not in tips.inner_text()
 assert tips.locator('[data-wsp-copy=resource]').count()==0
 assert tips.locator('[data-wsp-copy=resource-yaml]').count()==0
 assert tips.locator('[data-wsp-copy] img').first.evaluate('(el)=>el.decode().then(()=>el.naturalWidth>0)')
 ids=['card','view','dashboard']
 vals={k:tips.locator('#wsp-code-'+k).text_content() for k in ids}
 card=yaml.safe_load(vals['card']);view=yaml.safe_load(vals['view']);dash=yaml.safe_load(vals['dashboard'])
 assert card['type']=='custom:weather-station-premium' and 'entities' not in card
 assert view['type']=='panel' and view['cards']==[card] and view['icon']=='mdi:weather-partly-cloudy'
 assert dash['views']==[view]
 if shot:tips.locator('summary').scroll_into_view_if_needed();shot()
 page.evaluate("""()=>{window.__wspClip=[];window.__wspOldClip=Object.getOwnPropertyDescriptor(navigator,'clipboard');Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async t=>{window.__wspClip.push(t)}}})}""")
 try:
  for i,k in enumerate(ids):
   button=tips.locator('[data-wsp-copy='+k+']')
   button.evaluate("""b=>{const d=b.ownerDocument,w=d.defaultView;w.__wspEvents=[];for(const type of ['pointerdown','pointerup','touchstart','touchend','touchcancel','click','focusin'])d.addEventListener(type,e=>{if(w.__wspEvents.length<100)w.__wspEvents.push({type,target:e.target?.outerHTML?.slice(0,200),trusted:e.isTrusted,defaultPrevented:e.defaultPrevented,x:e.clientX,y:e.clientY})},true)}""")
   button.tap()
   try:
    expect(tips.locator('#wsp-copy-status-'+k)).to_have_text('Kopiert ✓')
   except Exception:
    print('COPY FAILURE',width,k,flush=True)
    print('IFRAME TRACE',button.evaluate("""b=>{const d=b.ownerDocument,w=d.defaultView,r=b.getBoundingClientRect();return {events:w.__wspEvents,rect:r.toJSON(),hit:d.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.outerHTML?.slice(0,500),viewport:[w.innerWidth,w.innerHeight],scroll:[w.scrollX,w.scrollY],active:d.activeElement?.outerHTML?.slice(0,200),ready:d.readyState,status:d.querySelector('#wsp-copy-status-'+b.dataset.wspCopy)?.textContent}}"""),flush=True)
    print('HOST TRACE',page.evaluate("""()=>{const f=demoCard.shadowRoot.querySelector('[data-wsp-project-hub]');return {frame:f.getBoundingClientRect().toJSON(),dialog:demoCard.shadowRoot.querySelector('.menu').getBoundingClientRect().toJSON(),clipboard:window.__wspClip,viewport:[innerWidth,innerHeight],frameDoc:f.contentDocument?.readyState}}"""),flush=True)
    page.screenshot(path=str(R/'deliveries/V3.7.11/qa/clipboard-failure.png'))
    raise
   assert page.evaluate('window.__wspClip')==[vals[j] for j in ids[:i+1]]
  # Force the unavailable/denied API path. Verify the actual fallback text
  # and positive/negative result feedback; the OS clipboard is not touched.
  if width==390 or width==1024:
   page.evaluate("""()=>{Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async()=>{throw Error('denied')}}});window.__wspExecOld=document.execCommand;document.execCommand=cmd=>{const el=demoCard.shadowRoot.activeElement;window.__wspFallback=el?.value;return cmd==='copy'}}""")
   try:
    tips.locator('[data-wsp-copy=card]').tap()
    expect(tips.locator('#wsp-copy-status-card')).to_have_text('Kopiert ✓')
    assert page.evaluate('window.__wspFallback')==vals['card']
    page.evaluate('document.execCommand=()=>false')
    tips.locator('[data-wsp-copy=card]').tap()
    expect(tips.locator('#wsp-copy-status-card')).to_contain_text('manuell kopieren')
   finally:page.evaluate('document.execCommand=window.__wspExecOld;delete window.__wspExecOld;delete window.__wspFallback')
 finally:
  page.evaluate("""()=>{if(window.__wspOldClip)Object.defineProperty(navigator,'clipboard',window.__wspOldClip);else delete navigator.clipboard;delete window.__wspOldClip;delete window.__wspClip}""")
 tips.locator('summary').tap()
 assert tips.get_attribute('open') is None
