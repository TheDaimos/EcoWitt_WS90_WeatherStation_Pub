"""Reproduce the observed paths using the unchanged V3.0.6 installed modules."""
import functools,http.server,threading,sys,json,zipfile,subprocess
from pathlib import Path
R=Path(__file__).resolve().parents[1];sys.path.insert(0,str(R/'frontend/tests'))
from browser_support import launch
from playwright.sync_api import sync_playwright
html=(R/'frontend/demo.html').read_text(encoding='utf-8').replace("import './weather-station-premium.js';","import '/custom_components/weather_station_premium/www/runtime/weather-station-premium.js?v=3.0.6';").replace("from './tests/native-demo.js'","from '/frontend/tests/native-demo.js'").replace('show_diagnostics:true,','').replace('installNativeDemo(card,hass,entities,states,','card._nativeSetupSeen=true;installNativeDemo(card,hass,entities,states,')
archive=zipfile.ZipFile(R/'deliveries/V3.0.6/Weather-Station-Premium-V3.0.6-DEV.zip')
native_demo=subprocess.check_output(['git','show','1eb6e5534ae78a86bbac2831abc8b6d46e3dd1a5:frontend/tests/native-demo.js'],cwd=R)
class Handler(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
 def do_GET(self):
  if self.path.startswith('/custom_components/weather_station_premium/'):
   name=self.path.split('?',1)[0].lstrip('/');self.send_response(200);self.send_header('Content-Type','text/javascript' if name.endswith('.js') else self.guess_type(name));self.end_headers();self.wfile.write(archive.read(name));return
  if self.path.startswith('/frontend/tests/native-demo.js'):
   self.send_response(200);self.send_header('Content-Type','text/javascript');self.end_headers();self.wfile.write(native_demo);return
  if self.path=='/fixture':
   raw=html.encode();self.send_response(200);self.send_header('Content-Type','text/html; charset=utf-8');self.end_headers();self.wfile.write(raw);return
  super().do_GET()
s=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Handler,directory=str(R)));threading.Thread(target=s.serve_forever,daemon=True).start()
with sync_playwright() as pw:
 b=launch(pw.chromium);p=b.new_page(viewport={'width':390,'height':844},has_touch=True);p.goto(f'http://127.0.0.1:{s.server_port}/fixture');p.wait_for_function("window.demoCard?._rawHass?.states?.['sensor.wetterstation_konfiguration']?.attributes?.backend==='native'");c=p.locator('weather-station-premium')
 if c.locator('.menu').is_visible():c.locator('[data-close-menu]').tap()
 p.evaluate('''()=>{const h=demoCard._rawHass,v=h.states['sensor.wetterstation_konfiguration'].attributes.config;v.sources.battery={entity:'sensor.synthetic_battery',mode:'entity'};v.sources.voltage={entity:'sensor.synthetic_voltage',mode:'entity'};v.sources.signal_strength={entity:'',mode:'disabled'};v.helpers.pause=true;h.states['sensor.wetterstation_wetterzustand'].state='disabled';h.states['sensor.synthetic_battery']={state:'56',attributes:{unit_of_measurement:'%'}};h.states['sensor.synthetic_voltage']={state:'5.1',attributes:{unit_of_measurement:'V'}};demoCard.hass={...h,states:{...h.states}}}''')
 diagnostics=p.evaluate("({version:demoCard.frontendVersion,show:demoCard._config.show_diagnostics??null,battery:demoCard._id('battery'),voltage:demoCard._id('voltage'),meterHidden:demoCard.shadowRoot.querySelector('.diag-meters').hidden,display:getComputedStyle(demoCard.shadowRoot.querySelector('.diag-meters')).display})")
 c.locator('[data-diag-gear]').tap();c.locator('[data-aie-tab=configuration]').tap()
 groups=p.evaluate('''()=>{const d=demoCard.shadowRoot.querySelector('[data-cc-group=outdoor]');d.querySelector('summary').click();demoCard._ccReopen();return {reopened:demoCard.shadowRoot.querySelector('[data-cc-group=outdoor]').open,stored:localStorage.getItem(Object.keys(localStorage).find(x=>x.startsWith('wsp.sensor-ui:')))}}''')
 b.close()
s.shutdown();o=R/'deliveries/V3.0.7/qa';o.mkdir(parents=True,exist_ok=True);(o/'baseline.json').write_text(json.dumps({'runtime':'1eb6e5534ae78a86bbac2831abc8b6d46e3dd1a5','execution':'actual installed V3.0.6 modules over HTTP; simulated HA','diagnostics':diagnostics,'immediate_group_reopen':groups,'live_HA':False},indent=2)+'\n');print(json.dumps({'diagnostics':diagnostics,'groups':groups}))
