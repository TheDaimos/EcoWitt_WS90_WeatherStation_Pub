"""V2.2.9: actual astronomical crossings, stable rotating nodes and compact views."""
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
    page.goto(url+'/demo.html');page.wait_for_function("window.demoCard && demoCard.shadowRoot.querySelector('[data-horizon-body=sun]')")
    page.evaluate("document.querySelector('.note').style.display='none';document.querySelector('main').style.cssText='width:100%;padding:0';demoCard._effectsEnabled=false;demoCard._updateEffects()")
    cases=page.evaluate("""async()=>{const {celestial,horizonState,dayEvents}=await import('./astronomy.js?v=2.2.9');const checks=[[1,0,2,'above'],[-1,0,2,'below'],[.5,-1,1,'rising'],[-.5,1,-1,'setting'],[0,-1,1,'rising'],[0,1,-1,'setting'],[NaN,0,1,'unknown']];for(const [a,b,c,expected] of checks)if(horizonState(a,b,c)!==expected)throw Error('boundary '+expected);const {latitude:lat,longitude:lon}=demoHass.config,start=Date.parse('2026-12-04T00:00:00+01:00'),out={sun:{},moon:{}};for(let t=start;t<start+86400000;t+=60000){const c=celestial(t,lat,lon),b=celestial(t-60000,lat,lon),a=celestial(t+60000,lat,lon);for(const k of ['sun','moon']){const state=horizonState(c[k].alt,b[k].alt,a[k].alt);out[k][state]??=t;}}return out}""")
    for body in ['sun','moon']:
        assert set(cases[body])=={'above','below','rising','setting'},cases
    page.evaluate("demoCard._setPreset('astronomy');window.realNow=Date.now")
    for body in ['sun','moon']:
        selector=f'[data-horizon-body={body}]'
        page.evaluate("body=>window.originalHorizon=demoCard.shadowRoot.querySelector('[data-horizon-body='+body+']')",body)
        for state in ['below','rising','above','setting']:
            page.evaluate("t=>{Date.now=()=>t;demoCard._skyMinute=null;demoCard._updateSky()}",cases[body][state])
            loc=page.locator(selector);assert loc.get_attribute('data-horizon-state')==state,(body,state)
            assert page.evaluate("body=>window.originalHorizon===demoCard.shadowRoot.querySelector('[data-horizon-body='+body+']')",body),'recreated indicator'
            assert loc.get_attribute('role')=='img' and 'Horizont' in loc.get_attribute('aria-label')
            assert loc.locator('.horizon-arrow').evaluate("e=>getComputedStyle(e).transitionDuration")=='0.42s'
            # WebKit may defer the first animation frame on a busy runner.
            # Keep the 420ms CSS assertion above and wait for the real end state.
            expected=-1 if state in ['below','setting'] else 1
            page.wait_for_function("""([body,expected,line])=>{const el=demoCard.shadowRoot.querySelector('[data-horizon-body='+body+']');const m=new DOMMatrix(getComputedStyle(el.querySelector('.horizon-arrow')).transform);return Math.abs(m.a-expected)<.02&&Math.abs(Number(getComputedStyle(el.querySelector('.horizon-line')).opacity)-line)<.02}""",arg=[body,expected,1 if state in ['rising','setting'] else 0],timeout=5000)
            angle=loc.locator('.horizon-arrow').evaluate("e=>new DOMMatrix(getComputedStyle(e).transform).a")
            assert abs(angle-(-1 if state in ['below','setting'] else 1))<.02,(body,state,angle)
            opacity=float(loc.locator('.horizon-line').evaluate("e=>getComputedStyle(e).opacity"))
            assert abs(opacity-(1 if state in ['rising','setting'] else 0))<.02,(body,state,opacity)
            loc.screenshot(path=str(OUT/f'{body}-{state}.png'))
    for preset in ['one_pager','master','clean','astronomy']:
        for w,h in [(390,844),(768,1024),(1024,768)]:
            page.set_viewport_size({'width':w,'height':h})
            page.evaluate("p=>{demoCard._setPreset(p);demoCard._skyMinute=null;demoCard._updateSky()}",preset)
            page.wait_for_timeout(160)
            for body in ['sun','moon']:
                loc=page.locator(f'[data-horizon-body={body}]')
                assert loc.is_visible(),(preset,w,body)
                b=loc.bounding_box();assert b['width']>60 and b['height']>=12,(preset,w,body,b)
                assert loc.evaluate("e=>getComputedStyle(e).clipPath")== 'none',(preset,w,body)
    page.emulate_media(reduced_motion='reduce')
    assert page.locator('[data-horizon-body=sun] .horizon-arrow').evaluate("e=>getComputedStyle(e).transitionDuration")=='0s'
    page.evaluate("Date.now=realNow")
    page.goto(url+'/demo-standalone.html');page.wait_for_function("window.demoCard && demoCard.shadowRoot.querySelector('[data-horizon-body=moon]')")
    assert page.locator('[data-horizon-body=sun]').count()==1
    assert not errors,errors
    browser.close()
finally:
 server.shutdown();server.server_close()
print('PASS: 8 real sun/moon states, stable DOM, rotation and horizon bar, 12 responsive astronomy combinations, reduced motion and standalone',args.browser)
