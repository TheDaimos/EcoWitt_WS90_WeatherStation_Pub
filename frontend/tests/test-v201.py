from pathlib import Path
from playwright.sync_api import sync_playwright
p=Path(__file__).resolve().parents[1]
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox'])
    page=browser.new_page(viewport={'width':1280,'height':1000});errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.evaluate("()=>{const store=new Map();Object.defineProperty(window,'localStorage',{value:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,String(v))},configurable:true})}")
    page.set_content((p/'demo-standalone.html').read_text());page.wait_for_function("window.demoCard && demoCard.shadowRoot.querySelector('[data-chart=humidity] .dual-axis')")
    box="()=>[...demoCard.shadowRoot.querySelectorAll('.effect-controls button')].map(e=>{let b=e.getBoundingClientRect();return [b.x,b.y-e.closest('header').getBoundingClientRect().y,b.width,b.height]})"
    for w in [1920,1280,768,600,390,320]:
        page.set_viewport_size({'width':w,'height':1000});page.wait_for_timeout(80);a=page.evaluate(box);page.locator('[data-effects]').click();assert a==page.evaluate(box),('toolbar shift',w);page.evaluate("demoCard._setPreset('astronomy')");assert a==page.evaluate(box),('preset shift',w);page.evaluate("demoCard._setPreset('master')")
    page.set_viewport_size({'width':1280,'height':1000});page.locator('[data-info=rain]').click();page.wait_for_timeout(100);assert 'Niederschlagssensor' in page.locator('.menu').inner_text();page.evaluate('demoCard._update()');assert 'Zählermodus' in page.locator('.menu').inner_text();assert 'verfügbar' not in page.locator('.rain-setup-row').first.inner_text() or 'Niederschlagssensor' in page.locator('.rain-setup-row').first.inner_text();assert page.locator('.premium-close-icon').evaluate('e=>e.naturalWidth===512');page.locator('[data-close-menu]').click()
    page.evaluate("demoCard._setPreset('wind');changeWind(157.5,0,3.2)");assert page.locator('.windread').inner_text().count('Windstill')==1;assert not page.locator('.windread .wind-cardinal').count();assert page.locator('[data-direction]').inner_text()==''
    for w in [1280,768,600,390,320]:
        page.set_viewport_size({'width':w,'height':900});page.wait_for_timeout(70)
        for size in ['compact','premium','maximized']:
            page.evaluate('(s)=>demoCard._setCompassSize(s,false)',size)
            for speed in [0,14.76,112]:
                page.evaluate('(s)=>changeWind(157.5,s,120)',speed);page.wait_for_timeout(30)
                result=page.evaluate("()=>[...demoCard.shadowRoot.querySelectorAll('.windread .reading,[data-beaufort]')].map(e=>[e.textContent,e.clientWidth,e.scrollWidth])")
                assert all(x[2]<=x[1]+2 for x in result),(w,size,speed,result)
    page.evaluate("window.spring=demoCard._spring;demoCard._setPreset('one_pager');document.querySelector('main').style.width='100%'")
    for w,h in [(1920,1080),(1366,768),(1280,800),(1024,768),(768,1024),(820,1180),(390,844),(320,640)]:
        page.set_viewport_size({'width':w,'height':h});page.wait_for_timeout(150)
        assert page.locator('.grid > .panel:visible').count()==6
        assert page.evaluate('demoCard._spring===spring')
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),(w,h)
        assert page.evaluate("()=>[...demoCard.shadowRoot.querySelectorAll('.windread .reading,[data-beaufort]')].every(e=>e.scrollWidth<=e.clientWidth+2)"),(w,h,'wind overflow')
        sizes=page.evaluate(box);page.locator('[data-effects]').click();assert sizes==page.evaluate(box),(w,h,'onepager toolbar shift')
        if w in [1920,1366,1280,1024,820]:assert page.locator('ha-card').bounding_box()['y']+page.locator('ha-card').bounding_box()['height']<=h+1,(w,h,'fit')
        assert page.locator('[data-lunar-toggle]').get_attribute('aria-expanded')=='false'
        a=page.evaluate('document.documentElement.scrollHeight');b=page.locator('ha-card').bounding_box()['height'];page.locator('[data-lunar-toggle]').click();page.wait_for_timeout(300);assert page.locator('.moon-cycle').is_visible();assert page.locator('.moon-cycle-item').count()==8;assert page.locator('[data-lunar-toggle] img').evaluate('e=>e.naturalWidth===512');assert abs(page.locator('ha-card').bounding_box()['height']-b)<1;assert page.evaluate('document.documentElement.scrollHeight')==a,(w,h)
        if w in [1280,768]:page.locator('ha-card').screenshot(path=str(p/f'preview-onepager-lunar-{w}.png'))
        page.locator('[data-lunar-toggle]').click();page.locator('.moon-cycle').wait_for(state="hidden",timeout=3000);assert not page.locator('.moon-cycle').is_visible();assert page.locator('ha-card').bounding_box()['height']==b
        print(w,h,'card height',round(b),'orientation',page.locator('.overview').get_attribute('data-one-orientation'),flush=True)
        if w in [1280,768,1366]:page.locator('ha-card').screenshot(path=str(p/f'preview-onepager-{w}.png'))
    page.evaluate("demoCard.setConfig({...demoCard._config,view:{preset:'one_pager',remember:false},one_pager:{show_history:false,show_astronomy:false,show_moon_phases:false}});demoCard.hass=demoHass")
    assert not page.locator('[data-chart=humidity]').is_visible();assert not page.locator('.sky-panel').is_visible();assert not page.locator('[data-lunar-toggle]').is_visible();assert not errors,errors
    print('V2.0.1 adaptive layout, stable controls, no lunar scroll, rain labels and wind: PASS');browser.close()
