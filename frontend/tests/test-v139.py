from pathlib import Path
from playwright.sync_api import sync_playwright
p=Path(__file__).resolve().parents[1]
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox'])
    page=browser.new_page(viewport={'width':1280,'height':1000});errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.set_content((p/'demo-standalone.html').read_text());page.wait_for_function("window.demoCard && demoCard.shadowRoot.querySelector('[data-summary=rain] .period-result')")
    page.evaluate("changeWeather('clear');demoCard._setPreset('astronomy');demoCard._update()")
    for w in [1920,1280,768,600,390,360,320]:
        page.set_viewport_size({'width':w,'height':1000});page.wait_for_timeout(120)
        assert page.evaluate('''()=>{let s=demoCard.shadowRoot,a=s.querySelector('[data-status]').getBoundingClientRect(),b=s.querySelector('[data-effect-state]').getBoundingClientRect();return a.top>=b.bottom-1&&Math.abs(a.right-b.right)<2}'''),('header',w)
        assert page.locator('.solar-events .event-item').count()==5 and page.locator('.lunar-events .event-item').count()==2
        assert page.evaluate('''()=>[...demoCard.shadowRoot.querySelectorAll('.event-item')].every(e=>[...e.querySelectorAll('span,b')].every(t=>t.getBoundingClientRect().left>=e.getBoundingClientRect().left-1&&t.getBoundingClientRect().right<=e.getBoundingClientRect().right+1))'''),('event overflow',w)
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),w
        assert 'lokale Näherung' not in page.locator('.sky-panel').inner_text()
    page.locator('[data-info=astronomy]').click();assert 'Lokale Näherung' in page.locator('.menu').inner_text();assert 'Lunar Halo' in page.locator('.menu').inner_text();page.locator('[data-close-menu]').click()
    # Fix clock to sample daytime only for screenshots and active event validation.
    page.evaluate("window.realNow=Date.now;Date.now=()=>Date.parse('2026-12-03T08:39:00+01:00');demoCard._skyMinute=null;demoCard._updateSky()")
    assert page.locator('.solar-events .is-active').inner_text().startswith('Sonnenaufgang')
    assert page.locator('.lunar-events .is-active').inner_text().startswith('Mondaufgang')
    assert page.locator('.solar-events .is-active').evaluate("e=>getComputedStyle(e,'::before').height==='5px'&&getComputedStyle(e,'::before').backgroundImage.includes('rgb(255, 227, 161)')")
    assert page.locator('.lunar-events .is-active').evaluate("e=>getComputedStyle(e,'::before').backgroundImage.includes('rgb(136, 182, 236)')")
    for w in [1280,390]:
        page.set_viewport_size({'width':w,'height':1000});page.wait_for_timeout(150);page.locator('.sky-panel').screenshot(path=str(p/f'preview-astronomy-v139-{w}.png'))
    page.evaluate('Date.now=realNow;demoCard._setPreset("wind");changeWind(157.5,0,3.2)')
    for w in [1920,1280,768,600,390,360,320]:
        page.set_viewport_size({'width':w,'height':1000});page.wait_for_timeout(100)
        for mode in ['compact','premium','maximized']:
            page.evaluate('(m)=>demoCard._setCompassSize(m,false)',mode);page.wait_for_timeout(40)
            assert page.evaluate('''()=>[...demoCard.shadowRoot.querySelectorAll('.windread .reading,.windread .label,.wind-measure')].every(e=>e.scrollWidth<=e.clientWidth+2||getComputedStyle(e).display==='inline')'''),(w,mode)
            assert page.locator('.windread .label').first.inner_text()=='Windgeschwindigkeit'
            assert page.evaluate('''()=>[...demoCard.shadowRoot.querySelectorAll('.windread .wind-measure small')].every(e=>getComputedStyle(e).whiteSpace==='nowrap')''')
    page.set_viewport_size({'width':1280,'height':1000});page.evaluate("demoCard._setCompassSize('premium',false)");assert float(page.locator('.size-label').evaluate('e=>getComputedStyle(e).opacity'))==0
    page.locator('.wind-module .dial').click();page.wait_for_timeout(650);assert page.locator('.size-label').inner_text()=='Maximiert';assert float(page.locator('.size-label').evaluate('e=>getComputedStyle(e).opacity'))>.8
    before=page.locator('.wind-history').bounding_box();page.wait_for_timeout(2550);assert float(page.locator('.size-label').evaluate('e=>getComputedStyle(e).opacity'))==0;after=page.locator('.wind-history').bounding_box();assert abs(before['y']-after['y'])<1
    page.locator('.wind-module').screenshot(path=str(p/'preview-wind-v139.png'))
    page.evaluate("demoCard._setPreset('rain')");page.wait_for_function("demoCard.shadowRoot.querySelector('[data-chart=rain] .rain-label-layer')")
    page.evaluate('''()=>{const d=demoCard.shadowRoot.querySelector('[data-chart=rain]')._weatherData;demoCard._paint('rain',{...d,values:[0,.2,.1,.01,0,.1,.1,0].map((v,i)=>({v,t:d.start+i*(d.end-d.start)/8})),sum:.51})}''')
    assert page.locator('.rain-bar-label').count()==5
    assert page.locator('.rain-bar-label.above').count()==1
    assert page.locator('.rain-bar-label.inside').count()==4
    assert page.locator('.rain-bar-label.inside').first.is_visible()
    page.locator('[data-panel=rain]').screenshot(path=str(p/'preview-rain-v139.png'))
    page.set_viewport_size({'width':320,'height':1000});page.wait_for_timeout(100);assert not page.locator('.rain-bar-label').first.is_visible()
    assert not errors,errors;print('V1.3.9: 7 widths, original GR rules, event highlights and info, wind measurements, feedback and rain label geometry passed');browser.close()
