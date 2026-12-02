from pathlib import Path
from playwright.sync_api import sync_playwright
p=Path(__file__).resolve().parents[1]; html=(p/'demo-standalone.html').read_text()
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox']);page=b.new_page(viewport={'width':1280,'height':1000});errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.set_content(html);page.wait_for_function("window.demoCard && demoCard.shadowRoot.querySelector('[data-sky] svg') && demoCard.shadowRoot.querySelector('[data-chart=temperature] svg')");page.wait_for_timeout(300)
 assert page.locator('header .effect-controls').count()==1
 assert page.locator('.humidity-instrument').get_attribute('data-mode')=='spectrum'
 page.locator('.humidity-instrument').click();assert page.locator('.humidity-instrument').get_attribute('data-mode')=='digital'
 page.locator('.humidity-instrument').click();assert page.locator('.humidity-instrument').get_attribute('data-mode')=='history';assert page.locator('.humidity-module .chart').is_visible()
 page.locator('.humidity-instrument').click();assert page.locator('.humidity-instrument').get_attribute('data-mode')=='spectrum'
 page.evaluate('changeWind(93,0,1.8)');assert page.evaluate('()=>{changeWind(210,30,40);return demoCard._spring._compassVisualAzimuth}')==93;page.wait_for_timeout(300);v=page.evaluate('demoCard._spring._compassVisualAzimuth');assert 93<v<210,v
 page.evaluate('demoCard.hass={...demoHass}');page.wait_for_timeout(1600);assert abs(page.evaluate('demoCard._spring._compassVisualAzimuth')-210)<8
 page.evaluate('changeWind(210,125,140)');assert page.locator('#needle-target').get_attribute('fill')=='url(#needlePurple)'
 for width,expected in [(360,1),(390,1),(768,2),(1024,3),(1280,3)]:
  page.set_viewport_size({'width':width,'height':1000});page.wait_for_timeout(120);cols=page.locator('.grid').evaluate("el=>getComputedStyle(el).gridTemplateColumns.split(' ').length");assert cols==expected,(width,cols);assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),width
  if width in (390,1280):page.screenshot(path=str(p/f'preview-{width}.png'),full_page=True)
 page.evaluate("changeWeather('frost')");assert page.evaluate('demoCard._glass.mode')=='frost';page.locator('[data-wipe]').click();assert page.evaluate('demoCard._glass.active');box=page.locator('canvas.weather-glass').bounding_box();page.mouse.move(box['x']+80,box['y']+200);page.mouse.down();page.mouse.move(box['x']+180,box['y']+300,steps=8);page.mouse.up();assert page.evaluate('demoCard._glass.wiped');page.locator('[data-wipe]').click();page.locator('[data-effects]').click();assert page.evaluate('demoCard._glass.mode')=='off';assert not errors,errors
 print('Browser passed: calm-to-wind intermediate frames, unchanged HA update, purple, header, 3 modes, layout 360/390/768/1024/1280, frost wipe and effects off')
 b.close()
