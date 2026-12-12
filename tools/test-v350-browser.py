"""Actual managed ESM, Chromium/WebKit, deterministic simulated HA, no live installation."""
import argparse,json,sys
from datetime import datetime,timezone
from pathlib import Path
from playwright.sync_api import sync_playwright
R=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(R/'frontend/tests'))
from browser_support import launch
from v350_support import runtime_server,open_fixture,check_dashboard_tips
a=argparse.ArgumentParser();a.add_argument('--browser',required=True);a=a.parse_args()
out=R/'deliveries/V3.7.12/qa'/a.browser;out.mkdir(parents=True,exist_ok=True)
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
    b=launch(getattr(pw,a.browser))
    # Cold, isolated frontend start: no native sidebar or Lovelace resource import.
    cold=b.new_page();cold.goto(url.rsplit('/',1)[0]+'/empty')
    cold.evaluate("""()=>{window.__wspLoader=import('/custom_components/weather_station_premium/www/card-loader.js?v=3.7.12')}""")
    cold.wait_for_timeout(100)
    ok('automatic-loader-waits-for-ha-root',cold.evaluate("!customElements.get('weather-station-premium')"))
    cold.evaluate("customElements.define('home-assistant',class extends HTMLElement{})")
    cold.wait_for_function("!!customElements.get('weather-station-premium')",timeout=30000)
    ok('automatic-card-without-sidebar-or-manual-resource',cold.evaluate("document.createElement('weather-station-premium').frontendVersion==='3.7.12 DEV'&&window.customCards.some(c=>c.type==='weather-station-premium')"))
    cold.close()
    p,c=open_fixture(b,url,width=1024);errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
    p.evaluate("demoCard._setPreset('master')")
    e=p.evaluate("""async()=>{const {dayEvents}=await import('/custom_components/weather_station_premium/www/runtime/astronomy.js?v=3.0.11');const t=Date.parse('2026-12-04T23:00:00Z');const c=demoCard._hass.config;const {dawn,rise,set,dusk}=dayEvents(t,t+86400000,c.latitude,c.longitude);return {dawn,rise,set,dusk}}""")
    # V3.7.2 (operator): human light phase, one source for icon and astronomy line (0/-6/-12 ° bands, sunset band at -0.833 °)
    for t,k,label,words in [(e['dawn']+120000,'twilight','dawn',('Morgendämmerung','Es wird hell','Morgengrauen')),(e['set']+120000,'twilight','sunset',('Sonnenuntergang','Die Sonne geht')),(e['dusk']+120000,'night','late-eve',('Einbrechende Nacht','Später Abend','Blaue Stunde'))]:
        update(p,t,k);p.wait_for_timeout(300);p.clock.run_for(100) if hasattr(p.clock,'run_for') else None
        icon=c.locator('[data-aie-open='+k+'] .name').get_attribute('data-wsp-long');solar=c.locator('[data-solar-phase] b').inner_text()
        ok('live-'+label,icon in words)
        ok('solar-'+label,solar==icon)
    update(p,datetime(2026,12,5,21,52,tzinfo=timezone.utc).timestamp()*1000,'night')
    # V3.6.9: the night relabel follows the sky render (same frame or the next one); wait for it, bounded.
    try:p.wait_for_function("()=>{const s=[...demoCard.shadowRoot.querySelectorAll('.solar-events .event-item>span')];return s.length===5&&s[4].textContent==='Nacht'}",timeout=4000)
    except Exception:pass
    labels=c.locator('.solar-events .event-item>span').all_text_contents()
    # V3.6.9 (operator): after civil dusk the reached dusk event reads as the night state with its time ("Nacht · seit …").
    ok('all-event-labels',labels==['Es wird hell','Sonnenaufgang','Sonnenhöchststand','Sonnenuntergang','Nacht'])
    ok('night-since-dusk',c.locator('.solar-events .event-item.is-active>b').inner_text().startswith('seit '))
    ok('end-tooltip','Ende der bürgerlichen Abenddämmerung' in c.locator('.solar-events .event-item>span').last.get_attribute('title'))
    ok('position-title','Azimut' in c.locator('[data-sun]').get_attribute('title'))
    astronomy=c.locator('[data-info=astronomy]')
    astronomy.scroll_into_view_if_needed()
    astronomy.tap()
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
            # V3.6.6: the operator's gold lockup image replaces the typeset wordmark/edition (kept, visually hidden, for screen readers).
            ok(preset+'-brand-single-row-'+str(width),c.locator('header').evaluate("""h=>{const b=h.querySelector('.wsp-brand-lockup'),d=h.querySelector('.system-controls'),L=b.querySelector('.wsp-brand-lockup-img'),w=b.querySelector('.wsp-wordmark'),e=b.querySelector('.wsp-edition'),r=b.getBoundingClientRect(),q=d.getBoundingClientRect(),l=L?L.getBoundingClientRect():{width:0,height:1};return !!L&&!!L.naturalWidth&&l.width>=90&&Math.abs(l.width/l.height-1080/377)<.06&&!b.querySelector('.brandimg')&&w.textContent==='Weather Station'&&e.textContent==='Precision Instruments'&&w.getBoundingClientRect().width<=1&&e.getBoundingClientRect().width<=1&&Math.abs(b.querySelector('.wsp-brand-stack').getBoundingClientRect().left-h.getBoundingClientRect().left-parseFloat(getComputedStyle(h).paddingLeft))<=4&&l.left>=r.left-1&&r.right<=q.left+1&&Math.min(r.bottom,q.bottom)>Math.max(r.top,q.top)}"""))
            if width in (320,390,1024):c.locator('header').screenshot(path=str(out/('header-'+preset+'-'+str(width)+'.png')))
            if width in (390,1024):c.locator('.sky-panel').screenshot(path=str(out/(preset+'-'+str(width)+'.png')))
    # UI-01: original graphics occupy the middle header cell on wide cards.
    p.set_viewport_size({'width':1440,'height':900})
    p.evaluate("demoCard._setPreset('one_pager')")
    ok('wide-header-three-cells',c.locator('header').evaluate("""h=>{const b=h.querySelector('.wsp-brand-stack').getBoundingClientRect(),w=h.querySelector('.aie-center').getBoundingClientRect(),d=h.querySelector('.system-controls').getBoundingClientRect();return b.right<=w.left+2&&w.right<=d.left+2&&Math.min(b.bottom,w.bottom,d.bottom)>Math.max(b.top,w.top,d.top)}"""))
    # UI-02: actual shared detail-back click path, monitor fit and row geometry.
    for width,height in [(1133,744),(1194,834)]:
        p.set_viewport_size({'width':width,'height':height})
        for instrument in ['pressure','rain','wind_speed','humidity','temperature']:
            p.evaluate("k=>demoCard._detail(k)",instrument)
            ok('detail-visible-'+instrument+'-'+str(width),c.locator('.detail').is_visible())
            c.locator('[data-back]').tap()
            p.wait_for_timeout(500)
            result=p.evaluate("""async()=>{const ov=demoCard.shadowRoot.querySelector('.overview');let changes=0;const obs=new MutationObserver(rs=>changes+=rs.length);obs.observe(ov,{attributes:true,attributeFilter:['data-one-fit']});const sizes=[];for(let i=0;i<20;i++){sizes.push([ov.getBoundingClientRect().height,ov.querySelector('.sky-panel').getBoundingClientRect().height]);await new Promise(r=>setTimeout(r,50));}obs.disconnect();return {changes,spread:Math.max(...sizes.map(s=>s[0]))-Math.min(...sizes.map(s=>s[0])),skySpread:Math.max(...sizes.map(s=>s[1]))-Math.min(...sizes.map(s=>s[1]))}}""")
            ok('detail-return-stable-'+instrument+'-'+str(width),result['changes']==0 and result['spread']<=3 and result['skySpread']<=3)
    for width in [320,390,768,1024,1440]:
        p.set_viewport_size({'width':width,'height':844 if width<768 else 768})
        c.locator('[data-diag-gear]').tap()
        item=c.locator('[data-aie-tab=about]')
        ok('about-menu-'+str(width),item.count()==1 and 'Über Weather Station Premium' in item.inner_text())
        if width in (390,1024):c.locator('.menu').screenshot(path=str(out/('settings-'+str(width)+'.png')))
        before=p.evaluate("JSON.stringify(demoCard._rawHass.states['sensor.wetterstation_konfiguration'])")
        item.tap();dialog=c.locator('.menu');frame=dialog.frame_locator('[data-wsp-project-hub]')
        frame.locator('[data-project=wsp]').wait_for()
        ok('about-direct-hub-'+str(width),dialog.get_attribute('data-aie-dialog')=='about' and frame.locator('[data-project]').count()==6)
        ok('about-credit-'+str(width),frame.locator('.project-credit').inner_text()=='Konzept und Entwicklung: Christian Köhler')
        ok('about-logo-'+str(width),frame.locator('.ck-logo').evaluate('(el)=>el.decode().then(()=>el.naturalWidth===384)'))
        ok('about-logo-first-'+str(width),frame.locator('.ck-logo').evaluate("(el)=>el.getBoundingClientRect().bottom<=el.parentElement.querySelector('.project-credit').getBoundingClientRect().top"))
        ok('about-fit-'+str(width),dialog.locator('.menubox').evaluate("(el)=>el.scrollWidth<=el.clientWidth+1"))
        ok('gr-frame-no-silver-'+str(width),dialog.locator('.menubox').evaluate("(el)=>{const s=getComputedStyle(el);return parseFloat(s.borderTopWidth)===0&&s.backgroundImage==='none'&&s.backgroundColor==='rgb(8, 17, 27)'}"))
        ok('gr-header-flat-icons-and-fit-'+str(width),dialog.locator('#wsp-about-nav').evaluate("(n)=>{const a=[...n.querySelectorAll('button,a')],r=n.getBoundingClientRect();return a.every(e=>{const s=getComputedStyle(e),b=e.getBoundingClientRect();return s.backgroundImage==='none'&&s.boxShadow==='none'&&parseFloat(s.borderTopWidth)===0&&b.left>=r.left-1&&b.right<=r.right+1&&b.top>=r.top-1&&b.bottom<=r.bottom+1})&&n.scrollWidth<=n.clientWidth+1&&n.querySelector('.wsp-nav-info img').getBoundingClientRect().width>=32&&n.querySelector('[data-close-menu] img').getBoundingClientRect().width===38}"))
        ok('project-hub-fit-'+str(width),frame.locator('html').evaluate('(el)=>el.scrollWidth<=el.clientWidth+1'))
        ok('project-hub-logo-'+str(width),frame.locator('.logo-wsp').evaluate('(el)=>el.decode().then(()=>el.naturalWidth===512)'))
        ok('project-hub-public-links-'+str(width),frame.locator('[data-project=wr] a').first.get_attribute('href')=='https://github.com/TheDaimos/weather-router-pub' and frame.locator('[data-project=gps] a').count()==0 and frame.locator('[data-project=wsp] a').first.get_attribute('href')=='https://github.com/TheDaimos/EcoWitt_WS90_WeatherStation')
        if width in (390,1024):dialog.screenshot(path=str(out/('about-'+str(width)+'.png')))
        check_dashboard_tips(p,frame,width,lambda:dialog.screenshot(path=str(out/('dashboard-tips-'+str(width)+'.png'))) if width in (390,1024) else None)
        ok('dashboard-tips-yaml-copy-and-responsive-'+str(width))
        dialog.locator('[data-aie-hub-jump=projects]').tap()
        p.wait_for_function("(()=>{const f=demoCard.shadowRoot.querySelector('[data-wsp-project-hub]'),d=f.contentDocument,s=d.scrollingElement,t=d.getElementById('projects'),r=t.getBoundingClientRect(),pad=parseFloat(d.defaultView.getComputedStyle(s).scrollPaddingTop)||0,want=Math.max(0,Math.min(s.scrollHeight-s.clientHeight,s.scrollTop+r.top-pad));return Math.abs(s.scrollTop-want)<=3&&r.top<f.clientHeight&&r.bottom>0})()",timeout=10000)
        dialog.locator('[data-aie-hub-jump=contact]').tap()
        p.wait_for_function("(()=>{const f=demoCard.shadowRoot.querySelector('[data-wsp-project-hub]');const r=f.contentDocument.getElementById('contact').getBoundingClientRect();return r.top>=0&&r.bottom<=f.clientHeight+1})()",timeout=10000)
        ok('project-hub-navigation-'+str(width))
        dialog.locator('[data-aie-tab=license]').tap()
        ok('about-legal-'+str(width),dialog.get_attribute('data-aie-dialog')=='license' and 'Der ursprüngliche Urheber muss' in dialog.locator('.wsp-legal').inner_text())
        ok('about-version-'+str(width),'3.7.12 DEV' in dialog.locator('.wsp-about-version').inner_text())
        dialog.locator('.wsp-license-details summary').tap()
        ok('about-license-'+str(width),dialog.locator('[data-wsp-license-text] h4').count()==7 and dialog.locator('[data-wsp-license-text]').is_visible() and 'ausnahmslos an erster Stelle' in dialog.locator('[data-wsp-license-text]').inner_text())
        ok('about-no-write-'+str(width),p.evaluate("JSON.stringify(demoCard._rawHass.states['sensor.wetterstation_konfiguration'])")==before)
        if width==390:dialog.screenshot(path=str(out/'about-license-390.png'))
        dialog.locator('.me-back').tap()
        ok('about-legal-back-'+str(width),dialog.get_attribute('data-aie-dialog')=='about')
        dialog.locator('[data-close-menu]').tap()
    ok('official-demo-title',c.locator('header .brand .title').text_content()=='Weather Station')
    c.locator('[data-diag-gear]').tap();c.locator('[data-aie-tab=about]').tap();p.keyboard.press('Escape')
    ok('about-escape',not c.locator('.menu').evaluate('(m)=>m.open'))
    if errors:print('PAGE ERRORS',errors[:6],flush=True)
    ok('no-page-errors',not errors)
    b.close()
(out/'terminology.json').write_text(json.dumps({'browser':a.browser,'passed':True,'checks':cases,'real_device':False},indent=2)+'\n')
print('PASS',a.browser,len(cases),'browser checks')
