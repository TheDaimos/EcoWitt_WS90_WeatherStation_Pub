from pathlib import Path
from playwright.sync_api import sync_playwright
p=Path(__file__).resolve().parents[1]
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox'])
    page=browser.new_page(viewport={'width':1280,'height':1000});errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.set_content((p/'demo-standalone.html').read_text());page.wait_for_function("window.demoCard && demoCard.shadowRoot.querySelector('.moon-cycle-item.is-current')")
    page.evaluate("demoCard._setPreset('astronomy');changeWeather('clear')")
    for width in [1920,1280,768,390,360,320]:
        page.set_viewport_size({'width':width,'height':1000});page.wait_for_timeout(120)
        assert page.evaluate('''()=>{let b=[...demoCard.shadowRoot.querySelectorAll('.effect-controls button')].map(e=>e.getBoundingClientRect());return b.length===4&&b.every(x=>Math.abs(x.top-b[0].top)<1&&x.right<=innerWidth)}'''),width
        assert page.evaluate('''()=>[...demoCard.shadowRoot.querySelectorAll('.effect-controls button')].every(e=>e.scrollWidth<=e.clientWidth+1)'''),('button overflow',width)
        assert page.evaluate("getComputedStyle(demoCard.shadowRoot.querySelector('.solar-events')).textAlign==='center'&&getComputedStyle(demoCard.shadowRoot.querySelector('.lunar-events')).textAlign==='center'")
        assert page.evaluate("['.moon-cycle','.moon-cycle-grid','.moon-cycle-item','.sky-panel'].every(s=>getComputedStyle(demoCard.shadowRoot.querySelector(s)).overflow==='visible')")
    page.evaluate('''()=>{window.baseConfig=demoCard._config;window.setMoon=(calc,integ,state,halo=true)=>{demoCard.setConfig({...baseConfig,view:{preset:'astronomy',remember:false},astronomy:{enabled:true,calculated:calc,moon_integration:integ,moon_entity:'sensor.test_moon',moon_halo:{enabled:halo,intensity:.7}}});demoCard.hass={...demoHass,states:{...demoHass.states,'sensor.test_moon':{state}}}}}''')
    for i,state in enumerate(['new_moon','waxing_crescent','first_quarter','waxing_gibbous','full_moon','waning_gibbous','last_quarter','waning_crescent']):
        page.evaluate('(s)=>setMoon(true,true,s)',state)
        assert page.locator('.moon-cycle-item[aria-current=true]').get_attribute('data-moon-index')==str(i)
        assert page.locator('[data-moon-source]').inner_text()=='Quelle: HA Moon'
        assert page.evaluate("[...demoCard.shadowRoot.querySelectorAll('.moon-cycle-item:not(.is-current)')].every(e=>Number(e.style.getPropertyValue('--lunar-halo'))===0)")
        if i in (0,4): assert float(page.locator('.is-current').evaluate("e=>e.style.getPropertyValue('--lunar-halo')"))== (0 if i==0 else .7)
    page.evaluate("setMoon(true,true,'unavailable')");assert 'Fallback' not in page.locator('[data-moon-source]').inner_text();assert 'nicht verfügbar' in page.locator('[data-moon-source]').inner_text();assert page.locator('.is-current').count()==1
    page.evaluate("demoCard.hass={...demoHass,states:{...demoHass.states,'sensor.test_moon':{state:'full_moon'}}}");assert page.locator('.is-current').get_attribute('data-moon-index')=='4'
    page.evaluate("setMoon(true,false,'new_moon')");assert page.locator('[data-moon-source]').inner_text()=='Quelle: Eigenberechnung'
    page.evaluate("setMoon(false,true,'unavailable')");assert page.locator('.is-current').count()==0
    page.evaluate("setMoon(false,false,'full_moon')");assert not page.locator('.moon-cycle').is_visible()
    page.evaluate("setMoon(false,true,'full_moon',false)");assert float(page.locator('.is-current').evaluate("e=>e.style.getPropertyValue('--lunar-halo')"))==0
    page.evaluate("setMoon(true,true,'full_moon')");page.wait_for_timeout(750)
    for width in [1280,390]:
        page.set_viewport_size({'width':width,'height':1000});page.wait_for_timeout(200);page.locator('.sky-panel').screenshot(path=str(p/f'preview-v137-moon-{width}.png'));page.locator('header').screenshot(path=str(p/f'preview-v137-toolbar-{width}.png'))
    assert not errors,errors
    print('V1.3.7: 6 widths, toolbar, alignment, halo unclipped, 8 phases, all source combinations, live recovery, halo off: passed');browser.close()
