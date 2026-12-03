from pathlib import Path
from playwright.sync_api import sync_playwright
p=Path(__file__).resolve().parents[1]
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox'])
    page=browser.new_page(viewport={'width':1280,'height':1000});errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.set_content((p/'demo-standalone.html').read_text());page.wait_for_function("window.demoCard && demoCard.shadowRoot.querySelector('[data-summary=temperature] .period-result') && demoCard.shadowRoot.querySelector('[data-summary=rain] .period-result')")
    page.evaluate("changeWeather('clear');demoCard._setPreset('master');demoCard._humidityView('history');demoCard._update()")
    page.wait_for_function("demoCard.shadowRoot.querySelector('[data-summary=humidity] .period-result')")
    for k in ['temperature','humidity','wind_speed','pressure','illuminance','rain']:
        loc=page.locator(f'[data-summary={k}] .period-result');assert loc.count()==1,k
        assert loc.locator('span').inner_text()==('Summe im Zeitraum' if k=='rain' else 'Ø im Zeitraum'),k
        assert loc.evaluate("e=>getComputedStyle(e).justifyContent==='center' && getComputedStyle(e).alignItems==='baseline'")
        assert 'Tag/Nacht' not in page.locator(f'[data-summary={k}]').inner_text()
    assert page.locator('[data-stats=rain]').inner_text()==''
    assert 'km/h' in page.locator('[data-summary=wind_speed] b').inner_text()
    page.wait_for_function("[...demoCard.shadowRoot.querySelectorAll('.instrument-icon,.premium-info-icon')].every(e=>e.complete&&e.naturalWidth>0)")
    for width in [1920,1280,1024,768,390,360,320]:
        page.set_viewport_size({'width':width,'height':1000});page.wait_for_timeout(120)
        assert page.evaluate('''()=>[...demoCard.shadowRoot.querySelectorAll('.panel-header')].filter(e=>e.getClientRects().length).every(e=>{let a=e.querySelector('.instrument-icon'),b=e.querySelector('.premium-info-icon');let r=e.getBoundingClientRect();return a&&b&&a.getBoundingClientRect().width>b.getBoundingClientRect().width&&b.getBoundingClientRect().right<=r.right+1&&e.scrollWidth<=e.clientWidth+2})'''),width
        assert page.evaluate('''()=>[...demoCard.shadowRoot.querySelectorAll('.period-result')].filter(e=>e.getClientRects().length).every(e=>{let a=e.firstElementChild.getBoundingClientRect(),b=e.lastElementChild.getBoundingClientRect(),r=e.getBoundingClientRect();return Math.abs((Math.min(a.left,b.left)+Math.max(a.right,b.right))/2-(r.left+r.right)/2)<3&&e.scrollWidth<=e.clientWidth+1})'''),width
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),width
    page.set_viewport_size({'width':1280,'height':1000});page.evaluate('changeWind(157.5,14.76,22.68)');wind=page.locator('.windread [data-live=wind_speed]');assert 'SSO' in wind.inner_text();assert '14,8' in wind.inner_text();assert page.locator('[data-direction]').inner_text()=='';assert 'Schwache Brise' in page.locator('[data-beaufort]').inner_text()
    for i,dir in enumerate(['N','NNO','NO','ONO','O','OSO','SO','SSO','S','SSW','SW','WSW','W','WNW','NW','NNW']):
        page.evaluate('(i)=>changeWind(i*22.5,14.76,22.68)',i);assert wind.locator('.wind-cardinal').inner_text()==dir
    page.evaluate('changeWind(157.5,0,2)');assert 'Windstill' not in wind.inner_text();assert 'SSO' not in wind.inner_text();assert page.locator('[data-beaufort]').inner_text().count('Windstill')==1;assert page.locator('[data-direction]').inner_text()==''
    page.evaluate('changeWind(NaN,14.76,22.68)');assert wind.locator('.wind-cardinal').count()==0
    page.evaluate("demoCard.setConfig({...demoCard._config,wind_unit:'m/s'});demoCard.hass=demoHass;changeWind(157.5,14.76,22.68)");page.wait_for_function("demoCard.shadowRoot.querySelector('[data-summary=wind_speed] b')?.textContent.includes('m/s')")
    assert '4,1' in wind.inner_text() and 'm/s' in wind.inner_text() and 'SSO' in wind.inner_text()
    page.evaluate("window.infoEntity=null;demoCard.addEventListener('hass-more-info',e=>window.infoEntity=e.detail.entityId)")
    page.locator('[data-info=temperature]').click();assert 'Zeitgewichteter Durchschnitt' in page.locator('.menu').inner_text();assert 'Datenabdeckung' in page.locator('.menu').inner_text();page.locator('[data-info-entity=temperature]').click();assert page.evaluate('infoEntity')=='sensor.demo_temperature';assert not page.locator('.menu').is_visible()
    page.locator('[data-info=rain]').click();assert 'Zählerdifferenzen' in page.locator('.menu').inner_text();assert page.locator('[data-rain-stat]').is_visible();page.locator('[data-close-menu]').click()
    page.wait_for_function("demoCard.shadowRoot.querySelector('[data-chart=temperature] svg')")
    page.evaluate("window.cached=demoCard.shadowRoot.querySelector('[data-chart=temperature]')._weatherData;demoCard._paint('temperature',{...cached,coverage:.25})");assert '25 %' in page.locator('[data-summary=temperature] .coverage-warning').inner_text()
    page.evaluate("demoCard._paint('temperature',{has:false,reason:'Keine Daten'})");assert page.locator('[data-summary=temperature] .period-result').count()==0
    page.evaluate("demoCard._paint('temperature',cached);demoCard._humidityView('history');demoCard._setPreset('master');changeWind(157.5,14.76,22.68)");page.wait_for_timeout(200)
    page.locator('.grid').screenshot(path=str(p/'preview-master-v138.png'));page.locator('[data-info=temperature]').click();page.locator('.menubox').screenshot(path=str(p/'preview-info-v138.png'));page.locator('[data-close-menu]').click()
    page.set_viewport_size({'width':390,'height':1000});page.wait_for_timeout(150);page.locator('.wind-module').screenshot(path=str(p/'preview-wind-v138-mobile.png'));page.locator('[data-panel=temperature]').screenshot(path=str(p/'preview-temperature-v138-mobile.png'))
    assert not errors,errors;print('V1.3.8: 6 instrument summaries, 7 widths, icons loaded, all 16 directions, calm/missing direction, both wind units, info dialog and HA event, rain wizard, coverage/missing data: passed');browser.close()
