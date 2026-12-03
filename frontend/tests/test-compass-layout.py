from pathlib import Path
from playwright.sync_api import sync_playwright
from browser_support import launch, control
p=Path(__file__).resolve().parents[1]
with sync_playwright() as pw:
    browser=launch(pw.chromium)
    page=browser.new_page(viewport={'width':1280,'height':1000});errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.evaluate("()=>{const store=new Map();Object.defineProperty(window,'localStorage',{value:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,String(v))},configurable:true})}");page.set_content((p/'demo-standalone.html').read_text(encoding='utf-8'));page.wait_for_function("window.demoCard && demoCard.shadowRoot.querySelector('[data-chart=wind_speed] svg')")
    dial=page.locator('.wind-module .dial');body=page.locator('.windbody');chart=page.locator('.wind-module .chart');panel=page.locator('.wind-module')
    for width in [360,390,768,1024,1280]:
        page.set_viewport_size({'width':width,'height':1000});page.wait_for_timeout(150)
        # Wait for the responsive ResizeObserver pass, rather than sampling a
        # previous multi-column geometry during a viewport change.
        page.wait_for_function("()=>{const r=demoCard.shadowRoot,c=r.querySelector('[data-chart=wind_speed]'),p=r.querySelector('.wind-module');return c.getBoundingClientRect().width>=p.clientWidth*.8}")
        sizes={};chart_sizes=[]
        for mode in ['compact','premium','maximized']:
            page.evaluate('(m)=>demoCard._setCompassSize(m)',mode);page.wait_for_timeout(50)
            sizes[mode]=dial.locator('svg').bounding_box()['width'];r=chart.bounding_box();chart_sizes.append((r['width'],r['height']))
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),width
            assert page.locator('.windread [data-live=wind_speed]').is_visible() and page.locator('.windread [data-live=wind_gust]').is_visible()
        print(width,sizes,chart_sizes)
        assert sizes['compact']<sizes['premium']<sizes['maximized'],(width,sizes)
        assert len(set(chart_sizes))==1,(width,chart_sizes)
    page.evaluate("demoCard._setCompassSize('premium'); window.oldSpring=demoCard._spring;window.oldSvg=demoCard.shadowRoot.querySelector('#compass');window.oldChart=demoCard.shadowRoot.querySelector('[data-chart=wind_speed] svg');changeWind(210,30,40)")
    page.wait_for_timeout(80);dial.click();assert body.get_attribute('data-size')=='maximized';assert page.evaluate("demoCard._spring===oldSpring && demoCard.shadowRoot.querySelector('#compass')===oldSvg && demoCard.shadowRoot.querySelector('[data-chart=wind_speed] svg')===oldChart")
    page.wait_for_timeout(1900);assert abs(page.evaluate('demoCard._spring._compassVisualAzimuth')-210)<8
    chart.click();assert page.locator('.detail').is_visible();page.locator('[data-back]').click();assert body.get_attribute('data-size')=='maximized'
    page.evaluate("demoCard._restoreCompassSize()")
    assert body.get_attribute('data-size')=='maximized'
    assert not errors,errors
    page.evaluate("demoCard._setCompassSize('premium')");panel.screenshot(path=str(p/'preview-compass-premium.png'));page.evaluate("demoCard._setCompassSize('maximized')");panel.screenshot(path=str(p/'preview-compass-maximized.png'))
    page.set_viewport_size({'width':390,'height':1000});page.wait_for_timeout(150);panel.screenshot(path=str(p/'preview-compass-mobile.png'))
    print('Compass layout, stable DOM and animation, history, size restore passed');browser.close()
