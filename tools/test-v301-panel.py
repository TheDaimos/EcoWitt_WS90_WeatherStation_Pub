"""Native host and Lovelace share the unchanged app; simulated HA transport."""
import argparse,functools,http.server,json,sys,threading
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'frontend/tests'))
from browser_support import launch
from playwright.sync_api import sync_playwright

def fixture():
    html=(ROOT/'frontend/demo.html').read_text(encoding='utf-8')
    html=html.replace("import './weather-station-premium.js';", "import '/weather_station_premium/runtime/weather-station-premium.js?v=3.0.1';\nimport '/weather_station_premium/panel.js?v=3.0.1';")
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
            browser=launch(getattr(pw,a.browser));page=browser.new_page(viewport={'width':1180,'height':820},reduced_motion='reduce')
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
                card.locator('[data-cc-action=native-next]').click();card.locator('[data-cc-native-mode=new]').click()
                card.locator('[data-cc-native-device]').select_option('');card.locator('[data-cc-action=native-next]').click()
                assert card.locator('[data-cc-mode=temperature]').input_value()=='disabled'
                assert card.locator('[data-cc-entity=temperature]').input_value()==''
                card.locator('[data-cc-action=native-cancel]').click()
                assert page.evaluate("demoHass.states['sensor.wetterstation_konfiguration'].state")=='0'
                assert page.evaluate("demoHass.states['sensor.wetterstation_konfiguration'].attributes.config.sources.temperature.entity")=='sensor.demo_temperature'
                assert not errors,errors
                browser.close();(a.out/'new-manual-mode.json').write_text(json.dumps({'passed':True,'scenario':'explicit new/manual starts with no physical proposal, cancellation preserves native state','transport':'simulated HA','screenshots':0})+'\n');print('PASS: new/manual setup and cancellation');return

            card.locator('[data-cc-action=native-next]').click()
            card.locator('[data-cc-native-mode=keep]').click()
            card.locator('[data-cc-native-device]').select_option('demo_station')
            card.locator('[data-cc-action=native-next]').click()
            assert card.locator('[data-cc-source]').count()==23
            assert card.locator('[data-cc-reason]').count()==23
            card.locator('[data-cc-mode=voltage]').select_option('disabled')
            card.locator('[data-cc-action=native-cancel]').click()
            assert page.evaluate("demoHass.states['sensor.wetterstation_konfiguration'].state")=='0'
            card.locator('[data-cc-action=wizard]').click()
            card.locator('[data-cc-action=native-next]').click();card.locator('[data-cc-native-mode=keep]').click()
            card.locator('[data-cc-action=native-next]').click()
            card.locator('[data-cc-mode=voltage]').select_option('disabled')
            if a.browser=='chromium':page.screenshot(path=str(a.out/'setup-desktop.png'))
            page.set_viewport_size({'width':390,'height':844});page.wait_for_timeout(100)
            if a.browser=='chromium':page.screenshot(path=str(a.out/'setup-mobile.png'))
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
            card.locator('[data-cc-action=native-next]').click();card.locator('[data-cc-action=native-next]').click()
            card.locator('[data-cc-action=native-finish]').click()
            page.wait_for_function("demoHass.states['sensor.wetterstation_konfiguration'].state==='1'")
            assert page.evaluate("demoCard._id('voltage')===nativePanel._card._id('voltage') && demoCard._id('voltage')===''")
            assert page.evaluate("demoHass.states['sensor.wetterstation_konfiguration'].attributes.setup.complete")
            page.set_viewport_size({'width':1180,'height':820})
            # Reverse direction: the existing Lovelace card writes the same state.
            page.evaluate("demoCard.style.display='block';nativePanel.style.display='none'")
            old=page.locator('#lovelace-fixture');old.locator('[data-diag-gear]').click();old.locator('[data-aie-tab=configuration]').click()
            old.locator('[data-cc-mode=voltage]').select_option('entity');old.locator('[data-cc-action=save]').click()
            page.wait_for_function("demoHass.states['sensor.wetterstation_konfiguration'].state==='2'")
            assert page.evaluate("nativePanel._card._id('voltage')==='sensor.demo_voltage' && demoCard._id('voltage')==='sensor.demo_voltage'")
            old.locator('[data-close-menu]').click()
            page.evaluate("demoCard.style.display='none';nativePanel.style.display='block';nativePanel.hass={...demoHass,states:{...demoHass.states}}")
            assert page.evaluate('nativePanel._card===originalPanelCard')
            card.locator('[data-diag-gear]').click();card.locator('[data-aie-tab=configuration]').click()
            page.evaluate("demoHass.user.is_admin=false;nativePanel.hass={...demoHass,states:{...demoHass.states}}")
            card.locator('[data-cc-section=check]').click();assert card.locator('[data-cc-action=save]').is_disabled()
            assert page.evaluate("demoHass.callWS({type:'fire_event'}).then(()=>false,()=>true)")
            card.locator('[data-close-menu]').click()
            page.evaluate("demoHass.user.is_admin=true;nativePanel.hass={...demoHass,connection:{connected:false}}")
            assert 'Keine Verbindung' in panel.locator('.host-status').inner_text()
            page.evaluate('nativePanel.hass={...demoHass,states:{}}')
            assert 'Native Weather-Station-Premium-Integration' in panel.locator('.host-status').inner_text()
            page.evaluate('nativePanel.hass={...demoHass,states:{...demoHass.states}};nativePanel.remove();document.querySelector("main").append(nativePanel)')
            page.wait_for_function('nativePanel._card?._glass')
            assert page.evaluate('nativePanel._card!==originalPanelCard && originalPanelCard.isConnected===false')
            assert panel.locator('.host-status').is_hidden()

            page.set_viewport_size({'width':390,'height':844});page.wait_for_timeout(150)
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
            card.locator('[data-diag-gear]').click();card.locator('[data-aie-tab=configuration]').click()
            assert card.locator('[data-cc-source]').count()==23

            assert len(modules)==1,modules
            assert not bad,bad
            assert not errors,errors
            browser.close()
    finally:server.shutdown();server.server_close()
    report={'browser':a.browser,'passed':True,'desktop':'1180x820','mobile':'390x844','source':'existing WSP with native configuration adapter and 6-step wizard','transport':'simulated HA; not a VM/Companion acceptance','configuration':'wizard cancellation, native confirmation, sidebar/card reciprocal reads; same revisions 1/2','admin':'UI and simulated event rejection; actual PKG unchanged','lifecycle':'sensor update retains instance; detach/attach recreates cleanly','modules':1,'http_errors':0,'page_errors':0,'screenshots':2 if a.browser=='chromium' else 0}
    (a.out/'result.json').write_text(json.dumps(report,indent=2)+'\n');print(json.dumps(report))

if __name__=='__main__':main()
