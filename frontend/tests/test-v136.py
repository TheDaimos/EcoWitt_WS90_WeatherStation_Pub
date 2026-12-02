from pathlib import Path
from playwright.sync_api import sync_playwright
p=Path(__file__).resolve().parents[1]
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox'])
    page=browser.new_page(viewport={'width':1280,'height':1000});errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.set_content((p/'demo-standalone.html').read_text());page.wait_for_function("window.demoCard && demoCard.shadowRoot.querySelector('.moon-cycle-item.is-current')")
    page.evaluate("demoCard._setPreset('astronomy');changeWeather('clear')")
    for width in [1280,768,390,360,320]:
        page.set_viewport_size({'width':width,'height':1000});page.wait_for_timeout(180)
        assert page.locator('.moon-cycle-item').count()==8
        assert page.locator('.moon-cycle-item[aria-current=true]').count()==1
        assert page.evaluate("[...demoCard.shadowRoot.querySelectorAll('.moon-cycle-img')].every(i=>i.complete&&i.naturalWidth===320)")
        assert page.evaluate("(()=>{let e=demoCard.shadowRoot.querySelector('.moon-cycle');return e.scrollWidth<=e.clientWidth+2&&e.getBoundingClientRect().right<=innerWidth})()")
        assert page.evaluate("getComputedStyle(demoCard.shadowRoot.querySelector('.moon-cycle-grid')).gridTemplateColumns.split(' ').length") == (8 if width>=800 else 4)
        if width in (1280,390):page.locator('.sky-panel').screenshot(path=str(p/f'preview-moon-{width}.png'))
    page.set_viewport_size({'width':1280,'height':1000});page.evaluate("demoCard._setPreset('master')");page.wait_for_timeout(180)
    assert page.locator('.panel-header img').first.bounding_box()['width']>=60
    page.locator('ha-card').screenshot(path=str(p/'preview-master-icons.png'))
    for idx in range(8):
        page.evaluate('(i)=>demoCard._markMoonPhase({phase:i/8})',idx)
        assert page.locator('.moon-cycle-item[aria-current=true]').get_attribute('data-moon-index')==str(idx)
    page.evaluate('demoCard._markMoonPhase(null)');assert page.locator('.moon-cycle-item[aria-current=true]').count()==0
    assert not errors,errors
    print('Moon phase images, 5 responsive widths, 8 active classes, missing location and larger icons: passed');browser.close()
