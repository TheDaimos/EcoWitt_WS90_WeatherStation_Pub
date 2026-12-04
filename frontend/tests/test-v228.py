"""Focused spatial effect and real Wischen/Klar regression."""
import argparse, functools, http.server, io, threading
from pathlib import Path
from PIL import Image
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
    page=browser.new_page(viewport={'width':1024,'height':768},device_scale_factor=1,reduced_motion='reduce',has_touch=True)
    page.set_default_timeout(30000)
    errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    def tap(selector):
        loc=page.locator(selector).first
        if args.browser=='chromium':
            loc.click();return
        loc.scroll_into_view_if_needed();old=None
        for _ in range(20):
            b=loc.bounding_box()
            if b and old and all(abs(b[k]-old[k])<=1 for k in ('x','y','width','height')):
                x=b['x']+b['width']/2;y=b['y']+b['height']/2
                assert loc.evaluate("(e,p)=>{const hit=e.getRootNode().elementFromPoint(p.x,p.y);return hit===e||e.contains(hit)}",{'x':x,'y':y}),(selector,'covered',b)
                page.touchscreen.tap(x,y);return
            old=b;page.wait_for_timeout(100)
        raise AssertionError((selector,'unstable'))
    page.goto(url+'/demo.html');page.wait_for_function('window.demoCard && demoCard._coverageMask')
    page.evaluate("document.querySelector('.note').style.display='none';document.querySelector('main').style.cssText='width:100%;padding:0'")
    assert page.evaluate("demoCard._extent==='station' && demoCard._systemSnapshot().frontend===demoCard.frontendVersion")
    tap('[data-diag-gear]');tap('[data-aie-tab=effects]')
    assert page.locator('[data-aie-extent]').count()==2
    page.evaluate("window.originalGlass=demoCard._glass")
    tap('[data-aie-extent=header]')
    assert page.evaluate("demoCard._glass===originalGlass && demoCard._extent==='header'")
    tap('[data-close-menu]')
    page.reload();page.wait_for_function("window.demoCard && demoCard._coverageMask && demoCard._extent==='header'")
    page.evaluate("document.querySelector('.note').style.display='none';document.querySelector('main').style.cssText='width:100%;padding:0'")
    for engine in ['living','classic']:
        page.evaluate("e=>demoCard._setWeatherEngine(e,false)",engine)
        assert page.evaluate("demoCard._extent==='header'")
        for preset in ['one_pager','master','clean','climate','wind','rain','astronomy','ambient']:
            page.evaluate("p=>demoCard._setPreset(p)",preset)
            for coverage in ['full','values','instrument']:
                assert page.evaluate("""m=>{const c=demoCard;c._setCoverageMode(m);c._coverageMask.refresh();const s=decodeURIComponent(c._coverageMask.surface.style.maskImage);return s.includes('id="extent"')&&s.includes('stop-opacity=".15"')&&(s.includes('<ellipse ')===(m!=='full'))}""",coverage),(engine,preset,coverage)
        page.evaluate("demoCard._setPreset('one_pager');demoCard._setCoverageMode('full');demoCard._effectsEnabled=false;demoCard._updateEffects()")
        page.wait_for_timeout(350)
        page.evaluate("""()=>{const r=demoCard.shadowRoot;r.querySelector('.weather-glass').style.background='rgb(255,0,255)';demoCard._stopAdaptive();demoCard._stopSkyResize();clearInterval(demoCard._effectsTimer)}""")
        card=page.locator('ha-card')
        coords=page.evaluate("""()=>{const r=demoCard.shadowRoot,c=r.querySelector('ha-card').getBoundingClientRect(),h=r.querySelector('.shell > header').getBoundingClientRect();return {top:[14,Math.floor(h.top-c.top+25)],bottom:[14,Math.floor(c.height-40)]}}""")
        pixels={}
        for extent in ['station','header']:
            page.evaluate("m=>demoCard._setExtentMode(m)",extent);page.wait_for_timeout(150)
            im=Image.open(io.BytesIO(card.screenshot())).convert('RGB')
            pixels[extent]={k:im.getpixel(tuple(pt)) for k,pt in coords.items()}
        dist=lambda a,b:sum(abs(x-y) for x,y in zip(a,b))
        assert all(dist(v,(255,0,255))<12 for v in pixels['station'].values()),pixels
        assert dist(pixels['header']['top'],pixels['station']['top'])<12 and dist(pixels['header']['bottom'],pixels['station']['bottom'])>90,pixels
        page.evaluate("demoCard._coverageMask.surface.style.removeProperty('background');demoCard._initAdaptive();demoCard._effectsEnabled=true;demoCard._updateEffects();demoCard._setExtentMode('header')")
        for state,mode in [('fog_possible','fog'),('snow_possible','snow'),('heavy_rain','rain'),('dew_possible','dew'),('ice','frost')]:
            page.evaluate("""([state,mode])=>{const c=demoCard,s=demoHass.states['sensor.wetterstation_wetterzustand'];s.state=state;s.attributes.nebenzustaende=[];Object.assign(s.attributes.messwerte,{temperature:mode==='snow'||mode==='frost'?-2.4:5,humidity:99,dew_delta:.1});c.hass={...demoHass,states:{...demoHass.states}};c._updateEffects()}""",[state,mode])
            assert page.evaluate("demoCard._glass.mode")==mode,(engine,state)
            if not page.locator('[data-wipe]').is_visible():tap('[data-system-toggle]')
            assert page.locator('[data-wipe]').is_enabled() and page.locator('[data-clear-glass]').is_enabled(),(engine,mode)
            tap('[data-wipe]');assert page.evaluate("demoCard._glass.active")
            tap('[data-system-toggle]')
            page.locator('.shell > header').scroll_into_view_if_needed();page.wait_for_timeout(500)
            b=page.locator('.shell>.weather-glass').bounding_box()
            x=b['x']+b['width']*.45;y=b['y']+90
            assert page.evaluate('([x,y])=>demoCard.shadowRoot.elementFromPoint(x,y)===demoCard._glass.canvas',[x,y]),(engine,mode,'header wipe hit target',x,y)
            page.mouse.move(x,y);page.mouse.down();page.mouse.move(x+50,y+25,steps=6);page.mouse.up()
            assert page.evaluate("demoCard._glass.wiped"),(engine,mode,'wipe')
            tap('[data-system-toggle]');tap('[data-wipe]');assert not page.evaluate("demoCard._glass.active")
            tap('[data-clear-glass]');assert page.evaluate("demoCard._glass.wiped"),(engine,mode,'clear')
            assert page.evaluate("""()=>{const g=demoCard._glass;return g.mask?g.mask.getContext('2d').getImageData(0,0,1,1).data[3]===0:g.drops.length===0&&g.stuck.length===0}"""),(engine,mode,'clear content')
            tap('[data-system-toggle]')
        page.evaluate("demoCard._effectsEnabled=false;demoCard._updateEffects()")
        tap('[data-system-toggle]');assert not page.locator('[data-wipe]').is_enabled() and not page.locator('[data-clear-glass]').is_enabled();tap('[data-system-toggle]')
        print('PASS',args.browser,engine,'8 presets x 3 protection modes, actual spatial alpha, 5 real wipe/clear interactions',flush=True)
    page.evaluate("demoCard._setWeatherEngine('living',false)")
    tap('[data-diag-gear]');tap('[data-aie-tab=preview]');page.wait_for_function("demoCard._effectsPreview?.coverage")
    tap('[data-aie-extent=station]');assert page.evaluate("demoCard._extent==='station'&&demoCard._effectsPreview.coverage.extent==='station'")
    tap('[data-aie-extent=header]');assert page.evaluate("demoCard._extent==='header'&&demoCard._effectsPreview.coverage.extent==='header'")
    tap('[data-close-menu]')
    assert not errors,errors
    browser.close()
finally:
 server.shutdown();server.server_close()
print('PASS: spatial modes, real pixel falloff, persisted preference and live/preview interaction',args.browser)
