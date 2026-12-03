from pathlib import Path
import sys
part=sys.argv[1] if len(sys.argv)>1 else "all"
assert part in ("all","master","onepager")
from playwright.sync_api import sync_playwright
p=Path(__file__).resolve().parents[1]
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox'])
    page=browser.new_page(viewport={'width':1280,'height':1000},reduced_motion='reduce');page.set_default_timeout(5000);errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.evaluate("()=>{window.testStore=new Map();Object.defineProperty(window,'localStorage',{value:{getItem:k=>testStore.get(k)??null,setItem:(k,v)=>testStore.set(k,String(v))},configurable:true})}")
    page.set_content((p/'demo-standalone.html').read_text());page.wait_for_function("window.demoCard && demoCard.shadowRoot.querySelector('[data-chart=humidity] .dual-axis')")
    page.evaluate("changeWeather('clear');demoCard._setPreset('master');window.spring=demoCard._spring;window.compass=demoCard.shadowRoot.querySelector('#compass');window.iconNodes=[...demoCard.shadowRoot.querySelectorAll('.overview .instrument-icon')]")
    measure="()=>[...demoCard.shadowRoot.querySelectorAll('.overview .instrument-icon')].filter(e=>e.getClientRects().length).map(e=>Math.round(e.getBoundingClientRect().width))"
    check="()=>[...demoCard.shadowRoot.querySelectorAll('.overview .instrument-heading')].filter(e=>e.getClientRects().length).every(e=>{let b=e.getBoundingClientRect(),t=e.querySelector('[data-open]').getBoundingClientRect(),i=e.querySelector('[data-icon-size-toggle]').getBoundingClientRect();return t.left>=i.right-1&&t.right<=b.right+1&&e.scrollWidth<=e.clientWidth+2})"
    assert page.locator('.shell').get_attribute('data-icon-size')=='medium'
    if part in ("all","master"):
        for key,expect in [('temperature','large'),('wind_speed','maximized'),('humidity','small'),('rain','medium')]:
            page.locator(f'[data-icon-size-toggle={key}]').click();assert page.locator('.shell').get_attribute('data-icon-size')==expect;assert page.locator('.overview').is_visible();assert len(set(page.evaluate(measure)))==1
            assert page.locator('.icon-size-overlay.size-feedback').inner_text() in ['Klein','Mittel','Groß','Maximiert']
        assert page.evaluate('demoCard._spring===spring && demoCard.shadowRoot.querySelector("#compass")===compass && iconNodes.every((n,i)=>n===demoCard.shadowRoot.querySelectorAll(".overview .instrument-icon")[i])')
        control="()=>[...demoCard.shadowRoot.querySelectorAll('.overview .premium-info-icon,.brandimg')].filter(e=>e.getClientRects().length).map(e=>e.getBoundingClientRect().width)"
        for width,height in [(1920,1080),(1280,1000),(1024,768),(768,1024),(600,900),(390,844),(320,640)]:
            page.set_viewport_size({'width':width,'height':height});page.wait_for_timeout(60);sizes=[];base=page.evaluate(control)
            for size in ['small','medium','large','maximized']:
                page.evaluate('(s)=>demoCard._setIconSize(s)',size);v=page.evaluate(measure);sizes.append(v[0]);assert len(v)==6 and len(set(v))==1,(width,size,v);assert page.evaluate(check),(width,size,'heading overflow');assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),(width,size,'page overflow');assert base==page.evaluate(control),(width,size,'control changed')
            assert sizes==sorted(set(sizes)),(width,sizes);print('master',width,sizes,flush=True)
    if part=="master":
        assert not errors,errors;print("V2.0.2 master: PASS");browser.close();sys.exit(0)
    page.set_viewport_size({'width':1280,'height':1000});page.evaluate("demoCard._setIconSize('large');demoCard._setPreset('wind')");assert page.evaluate(measure)==[96];page.locator('.overview .panel-header [data-open=wind_speed]').click();assert page.locator('.detail').is_visible();assert round(page.locator('.detail .instrument-icon').bounding_box()['width'])==96;page.locator('[data-back]').click();assert page.locator('.overview').is_visible()
    print('detail navigation PASS',flush=True)
    page.evaluate("demoCard._setPreset('master');demoCard._setIconSize('maximized');demoCard.setConfig(demoCard._config);demoCard.hass=demoHass")
    assert page.locator('.shell').get_attribute('data-icon-size')=='maximized'
    page.evaluate("demoCard.setConfig({...demoCard._config,icons:{size:'small',remember_size:false,tap_action:'history'}});demoCard.hass=demoHass")
    assert page.locator('.shell').get_attribute('data-icon-size')=='small';page.locator('[data-icon-size-toggle=temperature]').click();assert page.locator('.detail').is_visible();page.locator('[data-back]').click()
    page.evaluate("demoCard._setIconSize('large');demoCard.setConfig(demoCard._config);demoCard.hass=demoHass");assert page.locator('.shell').get_attribute('data-icon-size')=='small'
    page.evaluate("demoCard.setConfig({...demoCard._config,icons:{size:'invalid',remember_size:false}});demoCard.hass=demoHass");assert page.locator('.shell').get_attribute('data-icon-size')=='medium'
    print('config and persistence PASS',flush=True)
    page.evaluate("demoCard._setPreset('one_pager');document.querySelector('main').style.width='100%';window.spring=demoCard._spring")
    for width,height in [(1920,1080),(1366,768),(1280,800),(1024,768),(768,1024),(820,1180),(390,844),(320,640),(768,1600),(1600,1800)]:
        page.set_viewport_size({'width':width,'height':height});page.wait_for_timeout(80);sizes=[]
        for size in ['small','medium','large','maximized']:
            page.evaluate('(s)=>demoCard._setIconSize(s)',size);page.wait_for_timeout(30);v=page.evaluate(measure);assert len(v)==6 and len(set(v))==1,(width,size,v);sizes.append(v[0]);assert page.evaluate(check),(width,size,'heading overflow');assert page.evaluate('document.documentElement.scrollWidth<=innerWidth');assert page.evaluate('demoCard._spring===spring')
            b=page.locator('ha-card').bounding_box()
            # V2.0.3 deliberately prioritizes full-width astronomy over forcing a one-screen fit.
            # Keep horizontal/heading/size checks; report any necessary vertical scroll.
            if b['height']>height:print('vertical scroll fallback',width,height,size,round(b['height']),flush=True)
        assert sizes==sorted(set(sizes)),(width,sizes);print('onepager',width,height,sizes,flush=True)
    page.set_viewport_size({'width':1280,'height':800});page.wait_for_timeout(80);b=page.locator('ha-card').bounding_box()['height'];page.locator('[data-lunar-toggle]').click();assert page.locator('.moon-cycle').is_visible();assert page.locator('ha-card').bounding_box()['height']==b;page.locator('[data-lunar-toggle]').click()
    page.evaluate("demoCard._setPreset('master');changeWeather('clear');demoCard._setIconSize('medium')");page.set_viewport_size({'width':1280,'height':1000});page.wait_for_timeout(100)
    for size in ['small','medium','large','maximized']:
        page.evaluate('(s)=>demoCard._setIconSize(s)',size);page.locator('[data-panel=temperature] .panel-header').screenshot(path=str(p/f'preview-icon-{size}.png'))
    assert not errors,errors;print('V2.0.2: synchronous cycle, 28 master and 40 onepager combinations, detail, config and persistence, controls and spring: PASS');browser.close()
