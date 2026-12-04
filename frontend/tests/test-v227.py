"""V2.2.7 global coverage: real compositor pixels, all presets, both engines."""
import argparse, functools, http.server, io, json, threading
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
presets=['one_pager','master','clean','climate','wind','rain','astronomy','ambient']
modes=['full','values','instrument']
records=[]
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
    assert page.evaluate("demoCard._coverage==='values'")
    tap('[data-diag-gear]');tap('[data-aie-tab=effects]')
    assert page.locator('[data-aie-coverage]').count()==3
    page.evaluate("window.originalGlass=demoCard._glass")
    tap('[data-aie-coverage=instrument]')
    assert page.evaluate("demoCard._glass===originalGlass && demoCard._coverage==='instrument'")
    assert page.locator('[data-aie-coverage=instrument]').get_attribute('aria-pressed')=='true'
    tap('[data-close-menu]')
    page.reload();page.wait_for_function("window.demoCard && demoCard._coverageMask && demoCard._coverage==='instrument'")
    page.evaluate("""()=>{document.querySelector('.note').style.display='none';document.querySelector('main').style.cssText='width:100%;padding:0';demoCard._effectsEnabled=false;demoCard._updateEffects()}""")
    for engine in ['living','classic']:
        page.evaluate("e=>{demoCard._effectsEnabled=false;demoCard._setWeatherEngine(e,false);demoCard._updateEffects()}",engine)
        assert page.evaluate("demoCard._coverage==='instrument'")
        for preset in presets:
            page.evaluate("p=>demoCard._setPreset(p)",preset)
            page.wait_for_timeout(120)
            for mode in modes:
                result=page.evaluate("""mode=>{const c=demoCard,root=c.shadowRoot,glass=c._glass,mask=c._coverageMask;c._setCoverageMode(mode);mask.refresh();const canvas=mask.surface,css=getComputedStyle(canvas),shell=root.querySelector('.shell'),logo=root.querySelector('.aie-brand .brandimg'),over=root.querySelector('.overview'),src=canvas.style.maskImage;return {mode:c._coverage,preset:shell.dataset.preset,engine:c._weatherEngine,stable:c._glass===glass,logoVisible:logo.getBoundingClientRect().width>0&&getComputedStyle(logo).display!=='none',logoZ:Number(getComputedStyle(logo).zIndex),overZ:Number(getComputedStyle(over).zIndex),glassZ:Number(css.zIndex),pointer:css.pointerEvents,masked:css.maskImage!=='none',ellipses:(decodeURIComponent(src).match(/<ellipse /g)||[]).length,legacyProtection:!!c._glass.protectSel}}""",mode)
                assert result['preset']==preset and result['mode']==mode and result['stable'],result
                assert result['logoVisible'] and result['logoZ']>result['glassZ']>result['overZ'] and result['pointer']=='none',result
                assert not result['legacyProtection'],result
                assert result['masked']==(mode!='full'),result
                assert (result['ellipses']>0)==(mode!='full'),result
                records.append(result)
            assert records[-1]['ellipses']>=records[-2]['ellipses'],(engine,preset,records[-2:])
        page.evaluate("demoCard._setPreset('one_pager');demoCard._setCoverageMode('instrument')")
        # Detail view uses the same compositor and must not mask hidden overview nodes.
        page.evaluate("demoCard._detail('temperature');demoCard._coverageMask.refresh()")
        assert page.evaluate("!demoCard.shadowRoot.querySelector('.detail').hidden && demoCard._coverageMask.surface.style.maskImage.includes('data:image/svg')")
        page.evaluate("demoCard._setPreset('one_pager');demoCard._setCoverageMode('full')")
        # Actual pixel comparison with a controlled, temporary solid probe.
        # The weather engines are off; this is a test of their common compositor.
        page.wait_for_timeout(300)
        page.evaluate("""()=>{const r=demoCard.shadowRoot,canvas=r.querySelector('.weather-glass');canvas.style.background='rgb(255,0,255)';demoCard._stopAdaptive();demoCard._stopSkyResize();clearInterval(demoCard._effectsTimer)}""")
        card=page.locator('ha-card')
        pts=page.evaluate("""()=>{const r=demoCard.shadowRoot,card=r.querySelector('ha-card').getBoundingClientRect(),panel=r.querySelector('[data-panel=temperature]'),center=(e,text=false)=>{let b=e.getBoundingClientRect();if(text){let walker=document.createTreeWalker(e,NodeFilter.SHOW_TEXT);while(walker.nextNode()){const n=walker.currentNode;if(n.textContent.trim()){const range=document.createRange();range.selectNodeContents(n);const q=range.getBoundingClientRect();if(q.width&&q.height){b=q;break}}}}return [Math.floor(b.left+b.width/2-card.left),Math.floor(b.top+b.height/2-card.top)]};return {value:center(panel.querySelector('[data-live=temperature]'),true),icon:center(panel.querySelector('.instrument-icon')),title:center(panel.querySelector('.name'),true),info:center(panel.querySelector('[data-info]')),logo:center(r.querySelector('.brandimg')),gap:[14,Math.floor(card.height/2)]}}""")
        pixels={}
        for mode in modes:
            page.evaluate("m=>{demoCard._setCoverageMode(m);demoCard._coverageMask.refresh()}",mode)
            page.wait_for_timeout(180)
            im=Image.open(io.BytesIO(card.screenshot())).convert('RGB')
            pixels[mode]={k:im.getpixel(tuple(pt)) for k,pt in pts.items()}
        magenta=(255,0,255)
        dist=lambda a,b:sum(abs(x-y) for x,y in zip(a,b))
        for k in ['value','icon','title','info','gap']:
            assert dist(pixels['full'][k],magenta)<=8,(engine,k,pixels)
        assert dist(pixels['values']['value'],magenta)>30,(engine,'value alpha',pixels)
        for k in ['icon','title','info','gap']:
            assert dist(pixels['values'][k],magenta)<=12,(engine,k,pixels)
        for k in ['value','icon','title']:
            assert dist(pixels['instrument'][k],magenta)>25,(engine,k,pixels)
        for k in ['info','gap']:
            assert dist(pixels['instrument'][k],magenta)<=12,(engine,k,pixels)
        assert all(dist(pixels['full']['logo'],pixels[m]['logo'])<=5 for m in modes),pixels
        page.evaluate("demoCard._coverageMask.surface.style.removeProperty('background');demoCard._initAdaptive();demoCard._effectsEnabled=true;demoCard._updateEffects()")
        for mode in modes:
            page.evaluate("m=>demoCard._setCoverageMode(m)",mode);page.wait_for_timeout(220)
            card.screenshot(path=str(OUT/f'{engine}-{mode}.png'))
        # Info remains clickable with the weather above it.
        tap('[data-info=temperature]');assert page.locator('.menu').is_visible();tap('[data-close-menu]')
        print('PASS',args.browser,engine,'8 presets x 3 modes, detail, alpha pixels, logo and info',flush=True)
    page.evaluate("demoCard._setWeatherEngine('living',false)")
    tap('[data-diag-gear]');tap('[data-aie-tab=preview]')
    page.wait_for_function("demoCard._effectsPreview?.coverage")
    page.evaluate("window.previewGlass=demoCard._effectsPreview.glass;window.liveGlass=demoCard._glass")
    for mode in modes:
        tap('[data-aie-coverage='+mode+']')
        page.wait_for_timeout(180)
        assert page.evaluate("""m=>{const c=demoCard,p=c._effectsPreview;return c._coverage===m&&p.coverage.mode===m&&p.glass===previewGlass&&c._glass===liveGlass&&(getComputedStyle(p.coverage.surface).maskImage!=='none')===(m!=='full')}""",mode)
    tap('[data-close-menu]');assert page.evaluate("!demoCard._effectsPreview")
    page.goto(url+'/demo-standalone.html');page.wait_for_function("window.demoCard && demoCard._coverageMask && demoCard._coverage==='instrument'")
    tap('[data-diag-gear]');tap('[data-aie-tab=effects]');tap('[data-aie-coverage=full]');tap('[data-close-menu]')
    assert page.evaluate("demoCard._coverageMask.surface.style.maskImage===''")
    assert not errors,errors
    browser.close()
finally:
 server.shutdown();server.server_close()
(OUT/'coverage-measurements.json').write_text(json.dumps({'browser':args.browser,'profiles':records,'real_devices_tested':False},indent=2)+'\n',encoding='utf-8')
print('PASS: 48 preset/engine/mode combinations, actual alpha pixels, real menu interaction and persistence, preview and standalone',args.browser)
