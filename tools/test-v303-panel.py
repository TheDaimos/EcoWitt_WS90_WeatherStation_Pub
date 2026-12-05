"""Native host and Lovelace share the unchanged app; simulated HA transport."""
import argparse,functools,http.server,json,sys,threading
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'frontend/tests'))
from browser_support import launch
from playwright.sync_api import sync_playwright

def fixture():
    html=(ROOT/'frontend/demo.html').read_text(encoding='utf-8')
    html=html.replace("import './weather-station-premium.js';", "import '/weather_station_premium/runtime/weather-station-premium.js?v=3.0.3';\nimport '/weather_station_premium/panel.js?v=3.0.3';")
    html=html.replace("from './tests/native-demo.js'", "from '/frontend/tests/native-demo.js'")
    html=html.replace('installNativeDemo(card,hass,entities,states);', "card._nativeSetupSeen=true;installNativeDemo(card,hass,entities,states);")
    return html.replace('</script>', """
+const host=document.createElement('weather-station-premium-panel');window.nativePanel=host;
+card.id='lovelace-fixture';card.style.display='none';
+host.panel={config:{card_config:card._yamlConfig}};
+hass.connection={connected:true};
+const transport=hass.callWS;hass.callWS=async q=>{const r=await transport(q);host.hass={...hass,states:{...states}};return r};
+document.querySelector('main').append(host);host.hass={...hass,states:{...states}};
+document.querySelector('.note').style.display='none';document.body.style.display='block';document.querySelector('main').style.cssText='width:100%;max-width:none;padding:0';
+</script>""".replace('\n+','\n'))

class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*args):pass
    def do_GET(self):
        if self.path=='/favicon.ico':
            self.send_response(204);self.end_headers();return
        if self.path=='/panel-test.html':
            raw=fixture().encode();self.send_response(200);self.send_header('Content-Type','text/html; charset=utf-8');self.send_header('Content-Length',str(len(raw)));self.end_headers();self.wfile.write(raw);return
        if self.path.startswith('/weather_station_premium/'):
            self.path='/custom_components/weather_station_premium/www/'+self.path.removeprefix('/weather_station_premium/')
        super().do_GET()

def main():
    p=argparse.ArgumentParser();p.add_argument('--browser',required=True);p.add_argument('--out',type=Path,required=True);a=p.parse_args();a.out.mkdir(parents=True,exist_ok=True)
    server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Handler,directory=str(ROOT)));threading.Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as pw:
            browser=launch(getattr(pw,a.browser));page=browser.new_page(viewport={'width':1180,'height':820},has_touch=True,reduced_motion='reduce')
            errors=[];bad=[];page.on('pageerror',lambda e:errors.append(str(e)));page.on('response',lambda r:bad.append([r.status,r.url]) if r.status>=400 else None)
            page.goto(f'http://127.0.0.1:{server.server_port}/panel-test.html');page.wait_for_function('nativePanel?._card?._nativeSetup?.ready')
            card=page.locator('weather-station-premium-panel').locator('weather-station-premium')
            card.locator('[data-close-menu]').tap();card.locator('[data-diag-gear]').tap()
            assert card.locator('[data-aie-engine]').count()==4
            for tab in ['states','icons','effects','preview','sources','parameters','system','management','configuration']:
                assert card.locator('[data-aie-tab='+tab+']').count()==1,tab
            # Menu-only skin: station header buttons retain prior CSS; compact labels are centered.
            card.locator('[data-aie-tab=parameters]').tap()
            assert card.locator('label[for=aie-heartbeat-warn]').evaluate('(e)=>getComputedStyle(e).textAlign')=='center'
            before=card.locator('[data-aie-toggle]').first.bounding_box();card.locator('[data-aie-toggle]').first.tap()
            assert card.locator('[data-aie-toggle]').first.bounding_box()['height']==before['height']
            card.locator('[data-aie-tab=settings]').tap();card.locator('[data-aie-tab=sources]').tap()
            assert card.locator('[data-me-row]').count()==31
            assert card.locator('[data-me-row=co] [data-aie-copy]').is_disabled()
            page.evaluate("Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>{window.copiedWsp=text}},configurable:true})")
            card.locator('[data-me-row=temperature] [data-aie-copy]').tap()
            assert page.evaluate('window.copiedWsp')=='sensor.demo_temperature'
            page.evaluate("navigator.clipboard.writeText=async()=>{throw Error('denied')};document.execCommand=()=>false")
            card.locator('[data-me-row=temperature] [data-aie-copy]').tap()
            assert 'Kopieren nicht verfügbar' in card.locator('[data-aie-feedback]').inner_text()
            card.locator('[data-aie-source-edit=temperature]').tap()
            search=card.locator('[data-cc-search]');search.fill('f582');search.evaluate('(e)=>e.dataset.keep="yes"')
            page.evaluate('nativePanel.hass={...demoHass,states:{...demoHass.states}}')
            assert search.input_value()=='f582' and search.get_attribute('data-keep')=='yes'
            card.locator('[data-cc-info="source:temperature"]').last.tap()
            assert card.locator('.cc-help').count()==1
            assert 'Temperatur' in card.locator('.cc-help .menutitle').first.text_content()
            card.locator('[data-close-menu]').tap()
            assert card.locator('[data-cc-search]').input_value()=='f582'
            card.locator('[data-cc-results] button').first.tap()
            assert page.evaluate("demoHass.states['sensor.wetterstation_konfiguration'].state==='1'") # only prior explicit toggle
            card.locator('[data-cc-action=role-cancel]').tap()
            assert card.locator('[data-me-row]').count()==31
            card.locator('[data-aie-source-edit=temperature]').tap();card.locator('[data-cc-action=role-propose]').tap()
            assert page.evaluate("demoHass.states['sensor.wetterstation_konfiguration'].state==='1'")
            card.locator('[data-cc-action=role-cancel]').tap()
            card.locator('[data-aie-source-edit=temperature]').tap();card.locator('[data-cc-results] button').first.tap();card.locator('[data-cc-action=role-save]').tap()
            page.wait_for_function("demoHass.states['sensor.wetterstation_konfiguration'].state==='2'")
            assert card.locator('[data-me-row]').count()==31
            assert page.evaluate("demoCard._id('temperature')===nativePanel._card._id('temperature')")
            page.set_viewport_size({'width':390,'height':844})
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
            assert card.locator('[data-close-menu]').is_visible()
            # Screens only after functional checks. Two delivered images overall.
            if a.browser=='chromium':page.screenshot(path=str(a.out/'sensor-overview-mobile.png'))
            card.locator('[data-aie-tab=settings]').tap();page.set_viewport_size({'width':1180,'height':820})
            if a.browser=='chromium':page.screenshot(path=str(a.out/'menu-desktop.png'))
            card.locator('[data-aie-tab=configuration]').tap();card.locator('[data-cc-action=wizard]').tap()
            card.locator('[data-cc-action=native-next]').tap();card.locator('[data-cc-action=native-next]').tap()
            assert card.locator('[data-cc-source]').count()==31
            assert 'Innenklima' in card.locator('[data-cc-root]').inner_text() and 'Luftqualität' in card.locator('[data-cc-root]').inner_text()
            card.locator('[data-close-menu]').tap()
            assert not errors and not bad,(errors,bad)
            browser.close()
    finally:server.shutdown();server.server_close()
    result={'passed':True,'browser':a.browser,'transport':'simulated HA / touchscreen emulation, no real Android or iPad','cases':['menu inventory / four original engine tiles','centered heartbeat labels / invariant toggle height','31 German source rows, clipboard exact value and failure feedback','existing role selector / draft cancellation / single-role proposal / explicit save','contextual help query/focus preservation, live updates','four-step wizard / optional indoor and air groups','390x844 and 1180x820 without horizontal page overflow'],'screenshots':2 if a.browser=='chromium' else 0}
    (a.out/'result.json').write_text(json.dumps(result,indent=2)+'\n');print(json.dumps(result))
if __name__=='__main__':main()
