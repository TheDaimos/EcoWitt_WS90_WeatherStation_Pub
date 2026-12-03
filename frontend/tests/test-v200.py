from pathlib import Path
from playwright.sync_api import sync_playwright
p=Path(__file__).resolve().parents[1]
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox'])
    page=browser.new_page(viewport={'width':1280,'height':1000});errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.set_content((p/'demo-standalone.html').read_text());page.wait_for_function("window.demoCard && demoCard.shadowRoot.querySelector('[data-chart=humidity] .dual-axis')")
    page.evaluate("changeWeather('rain');demoCard._setPreset('climate');demoCard._humidityView('digital');demoCard._update()")
    assert page.locator('.humidity-module [data-chart=humidity]').is_visible()
    assert 'Feuchte · %' in page.locator('.humidity-module .axis-unit-row').inner_text()
    assert 'Taupunkt · °C' in page.locator('.humidity-module .axis-unit-row').inner_text()
    assert page.locator('.humidity-module .series-band').count()>0
    assert page.locator('.humidity-module [data-series=dew_point]').count()>0
    assert 'Ø Taupunkt im Zeitraum' in page.locator('[data-summary=humidity]').inner_text()
    assert page.locator('[data-effects]').evaluate("e=>getComputedStyle(e,'::before').backgroundImage.includes('rgb(212, 170, 105)') && getComputedStyle(e).backgroundImage.includes('radial-gradient')")
    for w in [1920,1280,768,600,390,360,320]:
        page.set_viewport_size({'width':w,'height':1000});page.wait_for_timeout(100)
        assert page.evaluate('''()=>{let b=[...demoCard.shadowRoot.querySelectorAll('.effect-controls button')],r=b[0].getBoundingClientRect();return b.every(e=>Math.abs(e.getBoundingClientRect().top-r.top)<2&&e.scrollWidth<=e.clientWidth+2)}'''),('toolbar',w)
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),w
        assert page.locator('.humidity-module [data-chart=humidity]').is_visible()
        if w in [1280,390]: page.locator('.humidity-module').screenshot(path=str(p/f'preview-climate-v200-{w}.png'))
    page.set_viewport_size({'width':1280,'height':1000});page.locator('.effect-controls').screenshot(path=str(p/'preview-toolbar-v200.png'))
    page.evaluate("demoCard._setPreset('master');demoCard._update()")
    for k in ['temperature','humidity','wind_speed','pressure','illuminance']:
        page.wait_for_function(f"demoCard.shadowRoot.querySelector('[data-chart={k}] .series-glow')")
        assert page.locator(f'[data-chart={k}] .series-band,[data-chart={k}] .series-area').count()>0,k
    assert page.locator('[data-chart=rain] .rain-column').count()>0
    page.locator('[data-chart=humidity]').click();assert page.locator('.detail .dual-axis').is_visible();assert page.locator('.detail [data-series=dew_point]').count()>0
    assert page.evaluate("()=>{let ids=[...demoCard.shadowRoot.querySelectorAll('linearGradient[id^=wsp-chart]')].map(e=>e.id);return ids.length===new Set(ids).size}")
    page.locator('[data-back]').click()
    page.evaluate("""()=>{let d=demoCard.shadowRoot.querySelector('[data-chart=humidity]')._weatherData;window.original=d;let v=d.values.slice(0,5).map((z,i)=>({...z,v:[90,92,null,94,96][i]}));demoCard._paint('humidity',{...d,values:v,companion:{...d.companion,values:[5,3,null,3,5]}})}""")
    assert page.locator('[data-chart=humidity] .series-band').count()==3
    assert page.locator('[data-chart=humidity] [data-series=humidity]').count()==2
    page.evaluate("demoCard._paint('humidity',{...original,companion:undefined})")
    assert page.locator('[data-chart=humidity] .dual-axis').count()==0
    assert 'Taupunktverlauf nicht verfügbar' in page.locator('[data-summary=humidity]').inner_text()
    assert not errors,errors
    print('V2.0.0: dual-axis, seven widths, all chart styles, isolated gradients, missing data and crossings, toolbar: PASS')
    browser.close()
