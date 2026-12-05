"""Native host and Lovelace share the unchanged app; simulated HA transport."""
import argparse,functools,http.server,json,sys,threading
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'frontend/tests'))
from browser_support import launch
from playwright.sync_api import sync_playwright

def fixture():
    html=(ROOT/'frontend/demo.html').read_text(encoding='utf-8')
    html=html.replace("import './weather-station-premium.js';", "import '/weather_station_premium/runtime/weather-station-premium.js?v=3.0.2';\nimport '/weather_station_premium/panel.js?v=3.0.2';")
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
    p=argparse.ArgumentParser();p.add_argument('--browser',required=True);p.add_argument('--only-new',action='store_true');p.add_argument('--out',type=Path,required=True);a=p.parse_args();a.out.mkdir(parents=True,exist_ok=True)
    server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Handler,directory=str(ROOT)));threading.Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as pw:
            browser=launch(getattr(pw,a.browser));page=browser.new_page(viewport={'width':1180,'height':820},reduced_motion='reduce',has_touch=a.only_new)
            errors=[];bad=[];modules=[]
            page.on('pageerror',lambda e:errors.append(str(e)))
            page.on('response',lambda r:bad.append([r.status,r.url]) if r.status>=400 else modules.append(r.url) if '/weather-station-premium.js' in r.url else None)
            page.goto(f'http://127.0.0.1:{server.server_port}/panel-test.html')
            page.wait_for_function('window.nativePanel?._card?._glass && window.demoCard?._glass')
            panel=page.locator('weather-station-premium-panel');card=panel.locator('weather-station-premium')
            page.evaluate('window.originalPanelCard=nativePanel._card')
            assert page.evaluate('nativePanel._card.constructor===demoCard.constructor')
            assert page.evaluate('nativePanel._card._yamlConfig.title===demoCard._yamlConfig.title')
            page.wait_for_function("nativePanel._card._ccNativeWizard===1 && !!nativePanel._card._nativeSetup")
            assert '32 / 32' in card.locator('[data-cc-root]').inner_text()
            if a.only_new:
                page.set_viewport_size({'width':390,'height':844})
                card.locator('[data-close-menu]').tap()
                card.locator('[data-diag-gear]').tap();card.locator('[data-aie-tab=configuration]').tap()
                card.locator('[data-cc-action=reinitialize]').tap()
                card.locator('[data-cc-action=native-next]').tap()
                card.locator('[data-cc-picker=device]').tap()
                card.locator('[data-cc-select=""]').tap()
                card.locator('[data-cc-action=native-next]').tap()
                assert page.evaluate("nativePanel._card._ccDraft.sources.temperature.mode==='disabled'")
                assert page.evaluate("demoHass.states['sensor.wetterstation_konfiguration'].state==='0'")
                card.locator('[data-cc-picker=temperature]').first.tap()
                card.locator('[data-cc-results] button').first.tap()
                assert page.evaluate("nativePanel._card._ccDraft.sources.temperature.mode==='entity'")
                card.locator('[data-cc-action=native-next]').tap()
                card.locator('[data-cc-action=native-finish]').tap()
                page.wait_for_function("demoHass.states['sensor.wetterstation_konfiguration'].state==='1'")
                assert page.evaluate("!!demoHass.states['sensor.wetterstation_konfiguration'].attributes.backup")
                assert not errors and not bad,(errors,bad)
                browser.close();(a.out/'touch-manual.json').write_text(json.dumps({'passed':True,'scenario':'Chromium touchscreen emulation; fresh manual draft, visible source choice by tap, explicit confirmation and backup','real_Android':False,'screenshots':0})+'\n');print('PASS touch/manual reinitialization');return
            card.locator('[data-cc-action=native-next]').click()
            card.locator('[data-cc-picker=device]').click()
            card.locator('[data-cc-search]').fill('ws90')
            assert card.locator('[data-cc-select=demo_station]').is_visible()
            assert card.locator('[data-cc-select=pc]').count()==0
            card.locator('[data-cc-search]').fill('')
            card.locator('[data-cc-all-devices]').check()
            assert card.locator('[data-cc-select=pc]').is_visible()
            card.locator('[data-cc-search]').fill('f582')
            card.locator('[data-cc-select=demo_station]').click()
            card.locator('[data-cc-action=native-next]').click()
            assert card.locator('[data-cc-source]').count()==23
            card.locator('[data-cc-picker=temperature]').first.click()
            assert card.locator('[data-cc-results] button').count()>0
            search=card.locator('[data-cc-search]');search.fill('f582')
            # Live update must not replace the input, focus or selector scroll.
            search.evaluate('(el)=>{el.dataset.kept="yes"}')
            page.evaluate('nativePanel.hass={...demoHass,states:{...demoHass.states}}')
            assert search.get_attribute('data-kept')=='yes' and search.input_value()=='f582'
            card.locator('[data-cc-results] button').first.click()
            card.locator('[data-cc-picker=temperature]').first.click()
            search=card.locator('[data-cc-search]');search.fill('no matching source')
            assert 'Keine passenden Treffer' in card.locator('[data-cc-results]').inner_text()
            search.press('Escape')
            assert card.locator('[data-cc-picker-host] section').count()==0
            card.locator('summary').filter(has_text='System & Alternativen').click()
            card.locator('[data-cc-picker=voltage]').click()
            card.locator('[data-cc-mode=voltage]').select_option('disabled')
            card.locator('[data-cc-picker-back]').click()
            if a.browser=='chromium':page.screenshot(path=str(a.out/'setup-desktop.png'))
            page.set_viewport_size({'width':390,'height':844});page.wait_for_timeout(150)
            card.locator('[data-cc-picker=pressure]').click()
            if a.browser=='chromium':page.screenshot(path=str(a.out/'selector-mobile.png'))
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
            assert card.locator('[data-close-menu]').is_visible()
            card.locator('[data-cc-picker-back]').click()
            assert card.locator('[data-cc-action=native-next]').bounding_box()['y']<844
            card.locator('[data-cc-action=native-next]').click()
            card.locator('[data-cc-action=native-finish]').click()
            page.wait_for_function("demoHass.states['sensor.wetterstation_konfiguration'].state==='1'")
            assert page.evaluate("demoHass.states['sensor.wetterstation_konfiguration'].attributes.setup.complete")
            assert page.evaluate("demoCard._id('voltage')===nativePanel._card._id('voltage') && demoCard._id('voltage')===''")
            card.locator('[data-diag-gear]').click();card.locator('[data-aie-tab=configuration]').click()
            card.locator('[data-cc-action=reinitialize]').click()
            card.locator('[data-close-menu]').click()
            assert page.evaluate("demoHass.states['sensor.wetterstation_konfiguration'].state==='1'")
            assert page.evaluate("demoHass.states['sensor.wetterstation_konfiguration'].attributes.setup.complete")
            card.locator('[data-diag-gear]').click();card.locator('[data-aie-tab=configuration]').click()
            assert card.locator('[data-cc-root]').inner_text().startswith('Configuration Center')
            card.locator('[data-cc-action=wizard]').click()
            card.locator('[data-cc-action=native-next]').click();card.locator('[data-cc-action=native-next]').click()
            assert page.evaluate("nativePanel._card._ccDraft.sources.temperature.entity===demoHass.states['sensor.wetterstation_konfiguration'].attributes.config.sources.temperature.entity")
            card.locator('[data-close-menu]').click()
            assert page.evaluate('nativePanel._card===originalPanelCard')
            page.set_viewport_size({'width':1180,'height':820})
            assert len(modules)==1,modules
            assert not bad,bad
            assert not errors,errors
            browser.close()
    finally:server.shutdown();server.server_close()
    report={'browser':a.browser,'passed':True,'desktop':'1180x820','mobile':'390x844','source':'existing WSP with native configuration adapter and 4-step wizard','transport':'simulated HA; not a VM/Companion acceptance','configuration':'role/device substring selection, empty/current values, candidate changes, native confirmation; draft cancellation, explicit revision 1','admin':'actual authorization covered by focused HA Core tests, not this browser fixture','lifecycle':'sensor update retains instance, search/focus and draft','modules':1,'http_errors':0,'page_errors':0,'screenshots':2 if a.browser=='chromium' else 0}
    (a.out/'result.json').write_text(json.dumps(report,indent=2)+'\n');print(json.dumps(report))

if __name__=='__main__':main()
