"""Actual browser V2.2.2 regression, with simulated HA, sidebar and app chrome.

No assertion here claims real iPad/Safari or HA Core/device verification.
"""
import json
import os
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright
from browser_support import launch

FRONTEND=Path(__file__).resolve().parents[1]
OUT=Path(sys.argv[1]) if len(sys.argv)>1 else FRONTEND/'previews/v2.2.2'
OUT.mkdir(parents=True,exist_ok=True)
profiles=[('desktop',1440,900,256),('ipad-landscape',1180,820,56),
          ('ipad-1024',1024,768,56),('ha-sidebar',1024,768,256),
          ('ipad-portrait',820,1180,56),('phone',390,844,0),('phone-small',320,640,0)]
measurements=[]
BROWSER=os.environ.get('WSP_TEST_BROWSER','chromium')
with sync_playwright() as pw:
    browser=launch(getattr(pw,BROWSER))
    page=browser.new_page(viewport={'width':1440,'height':900},reduced_motion='reduce')
    page.set_default_timeout(12000)
    errors=[]
    page.on('pageerror',lambda error:errors.append(str(error)))
    page.goto((FRONTEND/'demo-standalone.html').as_uri())
    page.wait_for_function('window.demoCard && demoCard._glass')
    page.evaluate("demoCard._effectsEnabled=false;demoCard._updateEffects();document.querySelector('.note').style.display='none'")
    for name,width,height,sidebar in profiles:
        page.set_viewport_size({'width':width,'height':height})
        page.evaluate("sidebar=>{document.body.style.display='block';let main=document.querySelector('main');main.style.cssText=`width:calc(100% - ${sidebar+16}px);margin:56px 8px 0 ${sidebar+8}px;padding:0`;demoCard._setPreset('one_pager')}",sidebar)
        page.wait_for_timeout(250)
        info=page.evaluate("""()=>{const r=demoCard.shadowRoot,q=s=>r.querySelector(s),box=el=>{const b=el.getBoundingClientRect();return {x:b.x,y:b.y,width:b.width,height:b.height,right:b.right,bottom:b.bottom}};return {card:box(q('ha-card')),header:box(q('header')),brand:box(q('.aie-brand')),weather:box(q('.aie-center')),controls:box(q('.system-controls')),fit:q('.overview').dataset.oneFit,panels:[...r.querySelectorAll('.grid>.panel,.overview>.sky-panel')].filter(el=>!el.hidden).map(el=>({name:el.dataset.panel||el.className,...box(el),scroll:el.scrollWidth-el.clientWidth})),overflow:document.documentElement.scrollWidth-innerWidth}}""")
        info['profile']=name
        measurements.append(info)
        assert info['overflow']<=1,(name,'horizontal overflow',info)
        assert len(info['panels'])==7,(name,info)
        assert all(p['right']<=info['card']['right']+1 for p in info['panels']),(name,'panel outside card',info)
        if width-sidebar-16>=720 and width>height:
            assert info['fit']=='true',(name,'landscape fit missing',info)
            assert info['card']['bottom']<=height-6,(name,'bottom clipped',info)
            assert info['brand']['right']<=info['weather']['x']+1 and info['weather']['right']<=info['controls']['x']+1,(name,'header overlap',info)
            assert all(p['scroll']<=2 for p in info['panels']),(name,'instrument horizontal overflow',info)
            astronomy=page.evaluate("""()=>{const p=demoCard.shadowRoot.querySelector('.sky-panel'),b=p.getBoundingClientRect();return [...p.querySelectorAll('.event-item')].map(e=>({label:e.textContent,bottom:e.getBoundingClientRect().bottom,right:e.getBoundingClientRect().right,panelBottom:b.bottom,panelRight:b.right}))}""")
            assert all(e['bottom']<=e['panelBottom']+1 and e['right']<=e['panelRight']+1 for e in astronomy),(name,'Astronomy events clipped',astronomy)
        page.locator('ha-card').screenshot(path=str(OUT/f'{name}-closed.png'))
        before=page.locator('ha-card').bounding_box()
        page.evaluate('window.savedGlass=demoCard._glass;window.savedSpring=demoCard._spring')
        page.locator('[data-system-toggle]').click()
        page.wait_for_timeout(100)
        assert page.locator('[data-system-toggle]').get_attribute('aria-expanded')=='true'
        assert page.locator('[data-effects]').is_visible() and page.locator('[data-diag-gear]').is_visible()
        for _ in range(3):
            page.evaluate('demoCard.hass={...demoHass,states:{...demoHass.states}}')
        assert page.evaluate('demoCard._systemOpen && demoCard._glass===savedGlass && demoCard._spring===savedSpring')
        after=page.locator('ha-card').bounding_box()
        assert all(abs(before[k]-after[k])<1 for k in ('x','y','width','height')),(name,'drawer reflow',before,after)
        page.locator('ha-card').screenshot(path=str(OUT/f'{name}-drawer.png'))
        page.locator('[data-system-toggle]').click()
        assert page.locator('[data-system-toggle]').get_attribute('aria-expanded')=='false'
        print('PASS layout + persistent drawer:',name,flush=True)

    # Four synchronized, distinct instrument icon sizes, including the compact landscape.
    page.set_viewport_size({'width':1180,'height':820})
    page.evaluate("document.querySelector('main').style.cssText='width:calc(100% - 72px);margin:56px 8px 0 64px;padding:0';demoCard._setPreset('one_pager')")
    sizes=[]
    for size in ['small','medium','large','maximized']:
        page.evaluate('size=>demoCard._setIconSize(size)',size)
        page.wait_for_timeout(100)
        widths=page.evaluate("[...demoCard.shadowRoot.querySelectorAll('[data-icon-size-toggle] .instrument-icon')].map(el=>el.getBoundingClientRect().width)")
        assert max(widths)-min(widths)<1,(size,widths)
        sizes.append(widths[0])
    assert sizes==sorted(set(sizes)),sizes
    page.evaluate("demoCard._setIconSize('medium');demoCard._lunarOpen=false;demoCard._syncLunar()")
    page.wait_for_timeout(250)  # Allow ResizeObserver to settle after icon/viewport changes.
    before=page.locator('ha-card').bounding_box()
    page.locator('[data-lunar-toggle]').click()
    assert page.evaluate('demoCard._lunarOpen')
    assert page.locator('ha-card').bounding_box()==before,'Moon overlay changes card height'
    page.locator('ha-card').screenshot(path=str(OUT/'ipad-moon-overlay.png'))
    page.locator('[data-lunar-toggle]').click()
    print('PASS four icon sizes + upward moon overlay:',sizes,flush=True)

    # Actual source timing, then explicit-open state across HA card reconfiguration.
    page.emulate_media(reduced_motion='no-preference')
    page.locator('[data-system-toggle]').click()
    page.wait_for_timeout(100)
    assert page.evaluate("getComputedStyle(demoCard.shadowRoot.querySelector('.system-chevron img')).transform!=='none'")
    page.wait_for_timeout(450)
    page.evaluate('demoCard.setConfig(demoCard._config)')
    assert page.evaluate('demoCard._systemOpen')
    assert page.locator('[data-system-toggle]').get_attribute('aria-expanded')=='true'
    page.locator('[data-system-toggle]').click()
    page.emulate_media(reduced_motion='reduce')
    page.wait_for_timeout(250)
    print('PASS animated chevron and retained open state across setConfig',flush=True)

    for engine in ['classic','living']:
        page.evaluate('engine=>{demoCard._setWeatherEngine(engine);demoCard._effectsEnabled=true;changeWeather("dew")}',engine)
        page.wait_for_timeout(400)
        assert page.evaluate('demoCard._glass.mode')=='dew'
        bounds=page.evaluate("""()=>{const r=demoCard.shadowRoot,canvas=r.querySelector('.weather-glass').getBoundingClientRect();return [...r.querySelectorAll('.grid>.panel,.overview>.sky-panel')].every(el=>{const b=el.getBoundingClientRect();return b.left>=canvas.left&&b.top>=canvas.top&&b.right<=canvas.right+1&&b.bottom<=canvas.bottom+1})}""")
        assert bounds,'Glass does not cover all seven instruments'
        assert page.evaluate("Number(getComputedStyle(demoCard.shadowRoot.querySelector('.weather-glass')).zIndex)>Number(getComputedStyle(demoCard.shadowRoot.querySelector('.sky-panel')).zIndex||0) || getComputedStyle(demoCard.shadowRoot.querySelector('.sky-panel')).zIndex==='auto'")
        page.locator('[data-system-toggle]').click()
        page.locator('[data-wipe]').click()
        assert page.evaluate('demoCard._glass.active')
        sky=page.locator('.sky-panel .skymap>svg').bounding_box()
        page.mouse.move(sky['x']+sky['width']*.45,sky['y']+sky['height']*.4)
        page.mouse.down()
        page.mouse.move(sky['x']+sky['width']*.65,sky['y']+sky['height']*.6,steps=6)
        page.mouse.up()
        assert page.evaluate('demoCard._glass.wiped'),'Cannot wipe Sun & Moon pane'
        page.locator('[data-wipe]').click()
        page.locator('[data-clear-glass]').click()
        assert page.evaluate('demoCard._glass.wiped')
        page.locator('[data-system-toggle]').click()
        if engine=='living':
            coverage=page.evaluate('demoCard._glass.prot.reduce((a,b)=>a+b,0)/demoCard._glass.prot.length')
            assert coverage<.4,('Module-sized protected holes',coverage)
        page.evaluate('changeWeather("fog")')
        page.wait_for_timeout(400)
        painted=page.evaluate("""()=>{const r=demoCard.shadowRoot,c=demoCard._glass.canvas,b=c.getBoundingClientRect(),ctx=c.getContext('2d'),sx=c.width/b.width,sy=c.height/b.height;return [...r.querySelectorAll('.grid>.panel,.overview>.sky-panel')].map(el=>{const p=el.getBoundingClientRect(),x=Math.max(0,Math.floor((p.left-b.left+3)*sx)),y=Math.max(0,Math.floor((p.top-b.top+3)*sy)),w=Math.min(c.width-x,Math.floor((p.width-6)*sx)),h=Math.min(c.height-y,Math.floor((p.height-6)*sy)),data=ctx.getImageData(x,y,w,h).data;let count=0;for(let i=3;i<data.length;i+=16)if(data[i]>0)count++;return {name:el.dataset.panel||'astronomy',painted:count}})}""")
        assert all(p['painted']>0 for p in painted),(engine,'unpainted instrument',painted)
        page.locator('ha-card').screenshot(path=str(OUT/f'{engine}-fog-pane.png'))
        page.evaluate('window.oldGlass=demoCard._glass;window.destroyed=false;const original=oldGlass.destroy.bind(oldGlass);oldGlass.destroy=()=>{window.destroyed=true;original()}')
        page.evaluate('engine=>demoCard._setWeatherEngine(engine=== "living" ? "classic" : "living")',engine)
        assert page.evaluate('destroyed && demoCard._glass!==oldGlass')
        assert page.evaluate('!oldGlass.raf'),'Old renderer loop remains active'
        print('PASS glass coverage, sky wiping, cleanup:',engine,flush=True)

    for value in ['unknown','unavailable','','null','[]','{broken']:
        page.evaluate('value=>{demoHass.states["input_text.wsp_aie_effects"].state=value;changeWeather("rain")}',value)
        assert page.evaluate('demoCard._glass.mode')=='rain',value
    print('PASS default effect mapping survives invalid JSON',flush=True)
    page.evaluate('window.astronomyBefore=demoCard.shadowRoot.querySelector("[data-sun]").textContent;changeSolar(0,3.2)')
    for engine in ['classic','living']:
        page.evaluate('engine=>demoCard._setWeatherEngine(engine)',engine)
        assert page.evaluate('demoCard._glass.env.localLight')=='dark'
        assert page.evaluate('demoCard.shadowRoot.querySelector("[data-sun]").textContent===astronomyBefore')
    page.locator('[data-diag-gear]').click()
    page.locator('[data-aie-tab=analysis]').click()
    page.locator('.aie-technical summary').click()
    page.evaluate('changeCommunication("offline",301)')
    assert page.evaluate('demoCard._glass.mode')=='clear'
    assert 'offline' in page.locator('[data-aie-technical-values]').inner_text()
    assert page.locator('.aie-technical').get_attribute('open') is not None
    page.locator('[data-close-menu]').click()
    page.evaluate('changeCommunication("online",0);changeWeather("rain")')
    assert page.evaluate('demoCard._glass.mode')=='rain'
    print('PASS separate light in both engines, unchanged astronomy, live AIC diagnostics and offline suppression/recovery',flush=True)
    assert not errors,errors
    browser.close()
(OUT/'measurements.json').write_text(json.dumps(measurements,indent=2),encoding='utf-8')
print(f'V2.2.2 {BROWSER} measurements/screenshots complete; real HA/iPad tests not performed.',flush=True)
