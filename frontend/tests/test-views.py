from pathlib import Path
from playwright.sync_api import sync_playwright
p=Path(__file__).resolve().parents[1]
views=['master','clean','climate','wind','rain','astronomy','ambient']
expected={'master':6,'clean':0,'climate':3,'wind':1,'rain':3,'astronomy':1,'ambient':0}
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox'])
    page=browser.new_page(viewport={'width':1280,'height':1000});errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.evaluate("()=>{const store=new Map();Object.defineProperty(window,'localStorage',{value:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,String(v))},configurable:true})}")
    page.set_content((p/'demo-standalone.html').read_text());page.wait_for_function("window.demoCard && demoCard.shadowRoot.querySelector('[data-chart=wind_speed] svg')")
    page.wait_for_function("demoCard.shadowRoot.querySelector('[data-series=wind_gust]') && demoCard.shadowRoot.querySelector('[data-series=dew_point]')")
    assert 'Max. Böe' in page.locator('.wind-module [data-stats]').inner_text()
    page.evaluate("window.oldSpring=demoCard._spring;window.oldSvg=demoCard.shadowRoot.querySelector('#compass');window.oldChart=demoCard.shadowRoot.querySelector('[data-chart=wind_speed] svg')")
    for width in [360,390,768,1024,1280]:
        page.set_viewport_size({'width':width,'height':1000})
        for view in views:
            page.locator('[data-view-menu]').click();assert page.locator('[data-view-choice]').count()==8
            page.locator(f'[data-view-choice={view}]').click();page.wait_for_timeout(80)
            assert page.locator('.overview').get_attribute('data-preset')==view
            assert page.locator('.grid > .panel:visible').count()==expected[view],(view,width)
            if view=='ambient':assert page.locator('.hero-metrics .mini-metric:visible').count()==3
            if view=='clean':assert page.locator('.hero-metrics .mini-metric:visible').count()==8
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),(view,width)
            assert page.evaluate("()=>{const ov=demoCard.shadowRoot.querySelector('.overview'),r=ov.getBoundingClientRect();return [...ov.querySelectorAll('.panel:not([hidden]),.mini-metric:not([hidden]),.view-hero:not([hidden])')].filter(e=>e.getClientRects().length).every(e=>{const b=e.getBoundingClientRect();return b.right<=r.right+1&&b.left>=r.left-1&&e.scrollWidth<=e.clientWidth+2})}"),(view,width,'overflow')
            assert page.evaluate("demoCard._spring===oldSpring && demoCard.shadowRoot.querySelector('#compass')===oldSvg")
            if width==1280 or width==390:
                # Screenshot capture is separate from the functional regression contract.
                pass
    print('35 original view/width combinations passed; checking navigation and spring',flush=True)
    page.evaluate("demoCard._setPreset('wind');demoCard._setCompassSize('maximized');changeWind(220,28,40)")
    page.wait_for_timeout(120);pos=page.evaluate('demoCard._spring._compassVisualAzimuth');assert pos!=220
    page.evaluate("demoCard._setPreset('clean');demoCard._setPreset('wind')");assert page.evaluate('demoCard._spring===oldSpring');assert page.locator('.windbody').get_attribute('data-size')=='maximized'
    page.wait_for_timeout(1900);assert abs(page.evaluate('demoCard._spring._compassVisualAzimuth')-220)<8
    page.evaluate("demoCard._setPreset('clean')");page.locator('.hero-value').click();assert page.locator('.detail').is_visible();page.locator('[data-back]').click();assert page.locator('.overview').get_attribute('data-preset')=='clean'
    page.evaluate("demoCard._setPreset('ambient');demoCard.setConfig(demoCard._config)");assert page.locator('.overview').get_attribute('data-preset')=='ambient'
    page.evaluate("demoCard.setConfig({...demoCard._config,view:{preset:'rain',remember:false,density:'detailed'}})");assert page.locator('.overview').get_attribute('data-preset')=='rain';assert page.locator('.overview').get_attribute('data-density')=='detailed'
    page.evaluate("demoCard.setConfig({...demoCard._config,view:{preset:'not-a-view',remember:false}})");assert page.locator('.overview').get_attribute('data-preset')=='master'
    page.evaluate("changeWeather('frost')");page.locator('[data-clear-glass]').click();assert page.evaluate("demoCard._glass.wiped && demoCard._glass.frost.getContext('2d').getImageData(10,10,1,1).data[3]===0 && Math.max(...demoCard._glass.fog)<0.01")
    assert not errors,errors
    print('35 view/width combinations, menu, no overflow, shared compass, detail back, storage and density: passed')
    browser.close()
