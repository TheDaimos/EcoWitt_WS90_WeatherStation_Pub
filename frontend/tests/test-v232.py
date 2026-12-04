"""Smartphone header, original separator material, live controls; desktop remains separate."""
import argparse, functools, http.server, threading
from pathlib import Path
from playwright.sync_api import sync_playwright
from browser_support import launch
p=argparse.ArgumentParser();p.add_argument('--browser',default='chromium');p.add_argument('--out',type=Path,required=True);p.add_argument('--standalone-local',action='store_true');args=p.parse_args()
F=Path(__file__).resolve().parents[1];OUT=args.out.resolve();OUT.mkdir(parents=True,exist_ok=True)
class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a):pass
server=None
if not args.standalone_local:
    server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Handler,directory=str(F)))
    threading.Thread(target=server.serve_forever,daemon=True).start()
geometry='''()=>{const r=demoCard.shadowRoot,q=s=>r.querySelector(s),box=e=>{let b=e.getBoundingClientRect();return {left:b.left,right:b.right,top:b.top,bottom:b.bottom,width:b.width,height:b.height}},txt=e=>{let t=document.createRange();t.selectNodeContents(e);return box(t)},b=q('.aie-brand'),s=q('.mobile-brand-divider'),c=q('.system-controls');return {brand:box(b),header:box(q('header')),controls:box(c),line:box(s),lineBg:getComputedStyle(s).backgroundImage,lineClip:getComputedStyle(s).clipPath,lineDisplay:getComputedStyle(s).display,brandDisplay:getComputedStyle(b).display,logo:box(q('.brandimg')),eyebrow:txt(q('.eyebrow')),title:txt(q('.title')),sub:txt(q('.sub')),edition:txt(q('.view-edition')),weather:box(q('.aie-center')),meters:[...r.querySelectorAll('.system-mini .diag-button')].map(e=>({box:box(e),label:txt(e.querySelector('.diag-name')),value:txt(e.querySelector('.diag-value'))})),chevron:box(q('[data-system-toggle]')),gear:box(q('[data-diag-gear]')),overflow:document.documentElement.scrollWidth-innerWidth}}'''
try:
 with sync_playwright() as pw:
    browser=launch(getattr(pw,args.browser))
    page=browser.new_page(viewport={'width':390,'height':844},device_scale_factor=2,reduced_motion='reduce',has_touch=True)
    page.set_default_timeout(20000);errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    if args.standalone_local:page.set_content((F/'demo-standalone.html').read_text(encoding='utf-8'))
    else:page.goto(f'http://127.0.0.1:{server.server_port}/demo.html')
    page.wait_for_function('window.demoCard && demoCard._glass')
    page.evaluate("document.querySelector('.note').style.display='none';document.querySelector('main').style.cssText='width:100%;padding:0';demoCard._effectsEnabled=false;demoCard._updateEffects()")
    profiles=0
    for preset in ['one_pager','master','clean','climate','wind','rain','astronomy','ambient']:
        page.evaluate('p=>demoCard._setPreset(p)',preset)
        for w in [320,360,390,430,480,590]:
            page.set_viewport_size({'width':w,'height':844});page.wait_for_timeout(90)
            x=page.evaluate(geometry);b=x['brand'];c=x['controls'];s=x['line'];g=x['logo']
            assert x['brandDisplay']=='grid' and x['lineDisplay']=='block' and 'linear-gradient' in x['lineBg'] and 'polygon' in x['lineClip'],(preset,w,x)
            assert b['right']<=s['left']+1 and s['right']<=c['left']+1 and abs((b['top']+b['bottom'])/2-(c['top']+c['bottom'])/2)<2,(preset,w,'row overlap',x)
            assert x['eyebrow']['left']<=g['left']+1 and abs(x['edition']['left']-g['left'])<1.1 and x['title']['left']>=g['right']-1 and x['sub']['left']>=g['right']-1,(preset,w,'brand ordering',x)
            assert all(x[k]['right']<=b['right']+1 for k in ['eyebrow','title','sub','edition']),(preset,w,'brand text overflow',x)
            assert len(x['meters'])==3 and all(m['box']['height']>=43 and m['label']['right']<=m['box']['right']+1 and m['value']['right']<=m['box']['right']+1 for m in x['meters']),(preset,w,'meter clipping',x)
            assert x['weather']['top']>=max(b['bottom'],c['bottom'])-1 and x['gear']['right']<=x['header']['right']+1 and x['overflow']<=1,(preset,w,'layout overflow',x)
            profiles+=1
    page.evaluate("demoCard._setPreset('one_pager')")
    # Standard demo margin as additional narrow-card case.
    page.set_viewport_size({'width':320,'height':844});page.evaluate("document.querySelector('main').style.padding='16px'");page.wait_for_timeout(100)
    x=page.evaluate(geometry);assert x['title']['right']<=x['brand']['right']+1 and x['gear']['right']<=x['header']['right']+1,x
    page.evaluate("document.querySelector('main').style.padding='0'")
    page.set_viewport_size({'width':390,'height':844});page.wait_for_timeout(160)
    page.locator('header').screenshot(path=str(OUT/'mobile-header-390.png'))
    page.screenshot(path=str(OUT/'mobile-view-390.png'))
    page.locator('[data-system-toggle]').click();assert page.locator('[data-system-toggle]').get_attribute('aria-expanded')=='true'
    page.wait_for_timeout(120)
    drawer=page.locator('.system-drawer').bounding_box();assert drawer and drawer['x']>=-1 and drawer['x']+drawer['width']<=391,drawer
    page.locator('[data-system-toggle]').click();assert page.locator('[data-system-toggle]').get_attribute('aria-expanded')=='false'
    page.locator('.system-mini [data-diagnostic=voltage]').click();assert page.locator('.menu').is_visible();page.locator('[data-close-menu]').click()
    page.locator('[data-diag-gear]').click();assert page.locator('.menu').is_visible();page.locator('[data-close-menu]').click()
    # Weather gallery hidden and diagnostic settings disabled must not reserve phantom rows.
    page.evaluate("demoCard.setConfig({...demoCard._config,aie:{...demoCard._config.aie,enabled:false},show_diagnostics:false})")
    page.wait_for_timeout(100)
    x=page.evaluate(geometry);assert x['weather']['width']==0 and x['lineDisplay']=='block' and x['header']['height']<110,x
    assert not page.locator('.system-mini .diag-meters').is_visible()
    page.evaluate("demoCard.setConfig({...demoCard._config,aie:{...demoCard._config.aie,enabled:true},show_diagnostics:true})")
    for w in [768,1024,1440]:
        page.set_viewport_size({'width':w,'height':900});page.wait_for_timeout(150)
        x=page.evaluate(geometry);assert x['brandDisplay']=='flex' and x['lineDisplay']=='none',(w,x)
    assert not errors,errors
    browser.close()
finally:
 if server:server.shutdown();server.server_close()
print(f'PASS: {profiles} mobile preset/width combinations, narrow demo, original metal line, drawer/diagnostics/settings, hidden gallery, desktop/tablet isolation ({args.browser})')
