"""Targeted live lightning assignment through the existing renderer interface."""
import argparse, functools, http.server, threading
from pathlib import Path
from playwright.sync_api import sync_playwright
from browser_support import launch
p=argparse.ArgumentParser();p.add_argument('--browser',default='chromium');p.add_argument('--out',type=Path,required=True);args=p.parse_args()
F=Path(__file__).resolve().parents[1];OUT=args.out.resolve();OUT.mkdir(parents=True,exist_ok=True)
class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Handler,directory=str(F)))
threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}'
try:
 with sync_playwright() as pw:
    browser=launch(getattr(pw,args.browser))
    page=browser.new_page(viewport={'width':1024,'height':768},device_scale_factor=1,reduced_motion='no-preference')
    page.set_default_timeout(20000)
    errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(url+'/demo.html');page.wait_for_function("window.demoCard && demoCard._glass")
    for tier in ['living','livingplus','classic']:
        page.evaluate("tier=>{changeWeather('clear');demoCard._effectsEnabled=true;demoCard._setWeatherEngine(tier,false);demoCard._updateEffects();const g=demoCard._glass;window.flashCalls=0;if(g.lightning){const real=g.lightning.bind(g);g.lightning=()=>{window.flashCalls++;real()}}}",tier)
        page.evaluate("changeWeather('thunderstorm')")
        assert page.evaluate("demoCard._glass.env.storm===true && demoCard._glass.mode==='clear' && demoCard._glass.env.rainFloor===0"),tier
        assert page.locator('.aie-primary').get_attribute('data-aie-open')=='thunderstorm'
        assert page.evaluate("flashCalls")== (0 if tier=='classic' else 1),tier
        page.evaluate("demoCard._updateEffects();demoCard._updateEffects()")
        assert page.evaluate("flashCalls")== (0 if tier=='classic' else 1),'duplicate report'
        page.wait_for_timeout(50);page.evaluate("changeWeather('thunderstorm_rain')")
        assert page.evaluate("demoCard._glass.env.storm===true && demoCard._glass.mode==='rain' && demoCard._glass.env.rainFloor===12"),tier
        assert page.evaluate("flashCalls")== (0 if tier=='classic' else 2),tier
        if tier!='classic':
            assert page.evaluate("demoCard._glass.D.storm===true")
            page.locator('ha-card').screenshot(path=str(OUT/f'{tier}-thunderstorm.png'))
        page.evaluate("demoCard._effectsEnabled=false;demoCard._updateEffects()")
        assert page.evaluate("demoCard._glass.env.storm===false && demoCard._glass.mode==='off'")
        page.evaluate("demoCard._effectsEnabled=true;demoCard._updateEffects();changeWeather('clear')")
        assert page.evaluate("demoCard._glass.env.storm===false")
        page.evaluate("changeWeather('thunderstorm');changeCommunication('offline',400)")
        assert page.evaluate("demoCard._glass.env.storm===false")
        page.evaluate("changeCommunication('online');changeWeather('clear')")
    page.goto(url+'/demo-standalone.html');page.wait_for_function("window.demoCard && demoCard._glass")
    page.evaluate("demoCard._setWeatherEngine('livingplus',false);changeWeather('thunderstorm')")
    assert page.evaluate("demoCard._glass.env.storm===true && demoCard._glass.D.storm===true")
    assert not errors,errors
    browser.close()
finally:
 server.shutdown();server.server_close()
print('PASS: living/living+/classic assignment, no synthetic rain, actual strike calls, deduplication, effects off/offline, standalone',args.browser)
