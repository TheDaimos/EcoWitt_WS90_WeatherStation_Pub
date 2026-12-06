"""Actual managed ESM, Chromium/WebKit, deterministic simulated HA, no live installation."""
import argparse,json,sys
from datetime import datetime,timezone
from pathlib import Path
from playwright.sync_api import sync_playwright
R=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(R/'frontend/tests'))
from browser_support import launch
from v312_support import runtime_server,open_fixture
a=argparse.ArgumentParser();a.add_argument('--browser',required=True);a=a.parse_args()
out=R/'deliveries/V3.0.12/qa'/a.browser;out.mkdir(parents=True,exist_ok=True)
cases=[]
def ok(name,test=True):
    assert test,name
    cases.append(name)
def choose(c,selector,query):
    c.locator(selector).locator('..').locator('.pd-trigger').tap()
    search=c.locator('.pd-search')
    search.fill(query)
    matches=c.locator('.pd-option:visible')
    assert matches.count()==1,(query,matches.all_text_contents())
    matches.first.tap()
def update(p,t,k):
    p.clock.set_fixed_time(datetime.fromtimestamp(t/1000,timezone.utc))
    p.evaluate("""k=>{const h=demoCard._rawHass,st=h.states['sensor.wetterstation_wetterzustand'];st.state=k;st.attributes.nebenzustaende=[];demoCard._skyMinute=null;demoCard.hass={...h,states:{...h.states}}}""",k)
with runtime_server() as url,sync_playwright() as pw:
    b=launch(getattr(pw,a.browser));p,c=open_fixture(b,url);errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
    p.evaluate("demoCard._setPreset('master')")
    e=p.evaluate("""async()=>{const {dayEvents}=await import('/custom_components/weather_station_premium/www/runtime/astronomy.js?v=3.0.11');const t=Date.parse('2026-12-04T23:00:00Z');const c=demoCard._hass.config;const {dawn,rise,set,dusk}=dayEvents(t,t+86400000,c.latitude,c.longitude);return {dawn,rise,set,dusk}}""")
    for t,k,label in [(e['dawn']+120000,'twilight','Es wird hell'),(e['set']+120000,'twilight','Es wird dunkel'),(e['dusk']+120000,'night','Nacht')]:
        update(p,t,k)
        ok('live-'+label,c.locator('[data-aie-open='+k+'] .name').inner_text()==label)
        ok('solar-'+label,label in c.locator('[data-solar-phase]').inner_text())
    update(p,datetime(2026,12,5,21,52,tzinfo=timezone.utc).timestamp()*1000,'night')
    labels=c.locator('.solar-events .event-item>span').all_text_contents()
    ok('all-event-labels',labels==['Es wird hell','Sonnenaufgang','Sonnenhöchststand','Sonnenuntergang','Es wird dunkel'])
    ok('end-tooltip','Ende der bürgerlichen Abenddämmerung' in c.locator('.solar-events .event-item>span').last.get_attribute('title'))
    ok('position-title','Azimut' in c.locator('[data-sun]').get_attribute('title'))
    c.locator('[data-info=astronomy]').tap()
    info=c.locator('.menu')
    ok('info-context','Azimut' in info.locator('[data-solar-context]').inner_text())
    ok('info-phases','Nautische Dämmerung' in info.inner_text() and 'keine gemessenen Helligkeitswerte' in info.inner_text())
    info.screenshot(path=str(out/'astronomy-info.png'))
    c.locator('[data-close-menu]').tap()
    c.locator('[data-diag-gear]').tap();c.locator('[data-aie-tab=icons]').tap()
    choose(c,'[data-aie-target]','Bürgerliche Dämmerung')
    ok('old-term-search',c.locator('[data-aie-target]').input_value()=='twilight')
    ok('secondary-technical-text','Bürgerliche Dämmerung' in c.locator('.icon-current').inner_text())
    ok('icon-live-position','Azimut' in c.locator('.icon-current [data-solar-context]').inner_text())
    choose(c,'[data-icon-filter]','Bürgerliche Dämmerung')
    ok('filter-id-preserved',c.locator('[data-icon-filter]').input_value()=='twilight')
    motif=c.locator('[data-aie-icon]:not([disabled])').first
    aid=motif.get_attribute('data-aie-icon');motif.tap()
    ok('manual-assignment','Manuell' in c.locator('.icon-current').inner_text())
    ok('manual-stable-id',c.locator('[data-aie-icon][aria-pressed=true]').get_attribute('data-aie-icon')==aid)
    c.locator('.menu').screenshot(path=str(out/'icon-selection.png'))
    c.locator('[data-close-menu]').tap()
    c.locator('[data-aie-open=night]').tap()
    # Existing AIE nav current and analysis use the same terminology and contextual detail.
    if c.locator('[data-aie-tab=current]').count(): c.locator('[data-aie-tab=current]').tap()
    ok('current-night','Nacht' in c.locator('.menu').inner_text())
    ok('current-azimuth',c.locator('.menu [data-solar-context]').count()>0 and 'Azimut' in c.locator('.menu [data-solar-context]').first.inner_text())
    c.locator('[data-close-menu]').tap()
    for preset in ['master','one_pager']:
        p.evaluate('v=>demoCard._setPreset(v)',preset)
        for width in [320,360,390,480,768,900,1024,1440]:
            p.set_viewport_size({'width':width,'height':844 if width<768 else 768})
            p.evaluate('demoCard._skyMinute=null;demoCard._updateSky()')
            ok(preset+'-width-'+str(width),p.evaluate('document.documentElement.scrollWidth<=innerWidth'))
            ok(preset+'-event-labels-'+str(width),c.locator('.solar-events .event-item').count()==5)
            if width in (390,1024):c.locator('.sky-panel').screenshot(path=str(out/(preset+'-'+str(width)+'.png')))
    for width in [320,390,768,1024,1440]:
        p.set_viewport_size({'width':width,'height':844 if width<768 else 768})
        c.locator('[data-diag-gear]').tap()
        item=c.locator('[data-aie-tab=about]')
        ok('about-menu-'+str(width),item.count()==1 and 'Über Weather Station Premium' in item.inner_text())
        before=p.evaluate("JSON.stringify(demoCard._rawHass.states['sensor.wetterstation_konfiguration'])")
        item.tap();dialog=c.locator('.menu');logo=dialog.locator('.wsp-ck-logo')
        logo.wait_for();p.wait_for_function("demoCard.shadowRoot.querySelector('.wsp-ck-logo')?.naturalWidth>0")
        ok('about-credit-'+str(width),'Originalentwicklung und ursprünglicher Urheber:' in dialog.locator('[data-wsp-author]').inner_text() and 'Christian Köhler' in dialog.locator('[data-wsp-author]').inner_text())
        ok('about-version-'+str(width),'3.0.12 DEV' in dialog.locator('.wsp-about-version').inner_text())
        ok('about-fit-'+str(width),dialog.locator('.menubox').evaluate("(el)=>el.scrollWidth<=el.clientWidth+1"))
        if width in (390,1024):dialog.screenshot(path=str(out/('about-'+str(width)+'.png')))
        dialog.locator('.wsp-license-details summary').tap()
        ok('about-license-'+str(width),dialog.locator('[data-wsp-license-text] h4').count()==7 and dialog.locator('[data-wsp-license-text]').is_visible() and 'ausnahmslos an erster Stelle' in dialog.locator('[data-wsp-license-text]').inner_text())
        ok('about-no-write-'+str(width),p.evaluate("JSON.stringify(demoCard._rawHass.states['sensor.wetterstation_konfiguration'])")==before)
        if width==390:dialog.screenshot(path=str(out/'about-license-390.png'))
        dialog.locator('.me-back').tap()
        ok('about-back-'+str(width),dialog.get_attribute('data-aie-dialog')=='settings')
        dialog.locator('[data-close-menu]').tap()
    ok('official-demo-title',c.locator('header .brand .title').inner_text()=='Weather Station Premium')
    c.locator('[data-diag-gear]').tap();c.locator('[data-aie-tab=about]').tap();p.keyboard.press('Escape')
    ok('about-escape',not c.locator('.menu').evaluate('(m)=>m.open'))
    ok('no-page-errors',not errors)
    b.close()
(out/'terminology.json').write_text(json.dumps({'browser':a.browser,'passed':True,'checks':cases,'real_device':False},indent=2)+'\n')
print('PASS',a.browser,len(cases),'browser checks')
