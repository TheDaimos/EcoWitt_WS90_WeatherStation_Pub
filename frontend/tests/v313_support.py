"""Serve the real installed modules with the existing standalone HA simulation."""
import functools,http.server,threading,contextlib
from pathlib import Path
R=Path(__file__).resolve().parents[2]
@contextlib.contextmanager
def runtime_server(component=None):
 html=(R/'frontend/demo.html').read_text(encoding='utf-8').replace("import './weather-station-premium.js';","import '/custom_components/weather_station_premium/www/runtime/weather-station-premium.js?v=3.0.13';").replace("from './tests/native-demo.js'","from '/frontend/tests/native-demo.js'").replace('show_diagnostics:true,','').replace('installNativeDemo(card,hass,entities,states,','card._nativeSetupSeen=true;installNativeDemo(card,hass,entities,states,')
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
 page=browser.new_page(viewport={'width':width,'height':844},has_touch=True,reduced_motion='reduce');page.set_default_timeout(30000);page.goto(url,wait_until='domcontentloaded',timeout=60000);page.wait_for_function("window.nativeDemo?.status().ready&&demoCard.frontendVersion==='3.0.13 DEV'",timeout=60000);page.wait_for_load_state('load',timeout=60000);return page,page.locator('weather-station-premium').first
