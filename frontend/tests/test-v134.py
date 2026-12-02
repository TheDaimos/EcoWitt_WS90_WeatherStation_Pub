from pathlib import Path
from playwright.sync_api import sync_playwright
p=Path(__file__).resolve().parents[1]
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox']);page=b.new_page(viewport={'width':1280,'height':1000});errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.set_content((p/'demo-standalone.html').read_text());page.wait_for_function("window.demoCard && demoCard.shadowRoot.querySelector('[data-chart=wind_speed] svg')")
    page.evaluate("demoCard._setPreset('wind');window.oldSpring=demoCard._spring;window.oldSvg=demoCard.shadowRoot.querySelector('#compass')")
    for w in [390,768,1024,1280,1920]:
        page.set_viewport_size({'width':w,'height':1000});page.wait_for_timeout(160);a=page.locator('.wind-main').bounding_box();c=page.locator('.wind-history').bounding_box();assert (c['x']>a['x']+a['width']-1)==(w>=1024),(w,a,c)
        sizes=[];charts=[]
        for mode in ['compact','premium','maximized']:
            page.evaluate('(m)=>demoCard._setCompassSize(m)',mode);page.wait_for_timeout(50);sizes.append(page.locator('.dial svg').bounding_box()['width']);r=page.locator('.wind-history .chart').bounding_box();charts.append((r['width'],r['height']))
        assert sizes[0]<sizes[1]<sizes[2],(w,sizes);assert len(set(charts))==1,(w,charts);assert page.evaluate('demoCard._spring===oldSpring && demoCard.shadowRoot.querySelector("#compass")===oldSvg');assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    page.set_viewport_size({'width':1280,'height':1000});page.evaluate("demoCard._setCompassSize('premium');changeWeather('clear')");page.wait_for_timeout(150);page.locator('ha-card').screenshot(path=str(p/'v134-wind.png'))
    for preset in ['clean','ambient','master']:
        page.evaluate('(v)=>demoCard._setPreset(v)',preset)
        for weather,mode in [('sunny','sunny'),('stars','stars'),('fog','fog'),('rain','rain'),('dew','dew'),('frost','frost')]:
            page.evaluate('(w)=>changeWeather(w)',weather);assert page.locator('.shell').get_attribute('data-atmosphere')==mode,(preset,weather,page.locator('.shell').get_attribute('data-atmosphere'))
            if preset in ['clean','ambient'] and weather in ['sunny','stars','fog','rain','frost']:
                page.wait_for_timeout(80);page.locator('.view-hero').screenshot(path=str(p/f'v134-{preset}-{weather}.png'))
        page.locator('[data-effects]').click();assert page.locator('.shell').get_attribute('data-atmosphere')=='off';assert page.evaluate('demoCard._glass.mode')=='off';page.locator('[data-effects]').click()
    page.evaluate("changeWeather('clear');demoCard._setPreset('rain')");page.wait_for_timeout(200);assert page.locator('.climate-extra').is_visible();assert 'g/m³' in page.locator('[data-absolute-humidity]').inner_text();assert page.locator('.humidity-module .chart').is_visible();page.locator('.humidity-module').screenshot(path=str(p/'v134-rain-climate.png'))
    for preset in ['clean','astronomy']:
        page.evaluate('(p)=>demoCard._setPreset(p)',preset);page.wait_for_timeout(100);assert page.locator('.phase-moon').is_visible();assert page.locator('.phase-moon').evaluate('e=>e.complete && e.naturalWidth===320');assert page.locator('.skymap svg image').count()==1;assert page.locator('.skymap').bounding_box()['width']>1000;assert page.locator('.skymap svg').bounding_box()['width']>1000
        page.locator('.sky-panel').screenshot(path=str(p/f'v134-{preset}-sky.png'))
    page.set_viewport_size({'width':390,'height':1000});page.wait_for_timeout(200);assert page.locator('.skymap svg').bounding_box()['width']<400;page.locator('.sky-panel').screenshot(path=str(p/'v134-sky-mobile.png'))
    assert not errors,errors;print('V1.3.4: wide/narrow wind layout, three sizes, stable chart/DOM, 18 weather/preset combinations, switch off, climate, full-width sky, original moon image and mobile passed');b.close()
