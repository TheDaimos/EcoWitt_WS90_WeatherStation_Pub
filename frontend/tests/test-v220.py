"""V2.2.0: Wetterglas engine, sky layer and the 'Wetterglas · Effekt-Prototyp' settings tab (simulated HA demo)."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import sys
p=Path(__file__).resolve().parents[1];out=Path(sys.argv[1]) if len(sys.argv)>1 else p/'previews';out.mkdir(exist_ok=True,parents=True)
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox']);page=b.new_page(viewport={'width':430,'height':1400},device_scale_factor=2);errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.set_default_timeout(12000)
 page.goto((p/'demo-standalone.html').as_uri());page.wait_for_timeout(1200)
 page.evaluate("document.querySelector('main')&&(document.querySelector('main').style.width='100%')")
 assert page.evaluate("!!demoCard.shadowRoot.querySelector('.shell>canvas.weather-sky')"),'sky canvas'
 assert page.evaluate("demoCard._glass.sky===demoCard.shadowRoot.querySelector('canvas.weather-sky')"),'sky attached'
 # API compatibility
 for m in ['setMode','setWipe','clearAll','tick','destroy','update','lightning','pause']:assert page.evaluate(f"typeof demoCard._glass.{m}==='function'"),m
 # AIE gate: rain mode animates drops; clear mode adds none
 page.evaluate("changeWeather('rain')");page.wait_for_timeout(4000);assert page.evaluate("demoCard._glass.mode")=='rain';assert page.evaluate("demoCard._glass.drops.length")>20
 assert page.evaluate("demoCard._glass.D.rain")>=.4
 page.locator('ha-card').screenshot(path=str(out/'v2.2.0-rain-390.png'))
 page.evaluate("changeWeather('snow')");page.wait_for_timeout(4000);assert page.evaluate("demoCard._glass.mode")=='snow';assert page.evaluate("demoCard._glass.flakes.length")>20
 page.evaluate("changeWeather('frost')");page.wait_for_timeout(3000);assert page.evaluate("demoCard._glass.tips.length+demoCard._glass.frostLen")>0
 # wipe still works on the new engine
 page.locator('[data-wipe]').click();assert page.evaluate('demoCard._glass.active');box=page.locator('canvas.weather-glass').bounding_box();page.mouse.move(box['x']+80,box['y']+400);page.mouse.down();page.mouse.move(box['x']+250,box['y']+500,steps=8);page.mouse.up();assert page.evaluate('demoCard._glass.wiped');page.locator('[data-wipe]').click()
 # effects off clears everything
 page.locator('[data-effects]').click();assert page.evaluate("demoCard._glass.mode")=='off';assert page.evaluate("demoCard._glass.drops.length")==0;page.locator('[data-effects]').click()
 # settings tab
 page.locator('[data-diag-gear]').click();page.locator('[data-aie-tab=preview]').click();page.wait_for_timeout(600)
 assert page.locator('[data-wgp-stage]').is_visible();assert page.locator('.wgp-badge').inner_text().lower().startswith('vorschau')
 assert page.evaluate("demoCard._glass.paused===true"),'live glass paused'
 assert page.locator('[data-wgp-preset]').count()==10
 for i,mode in [(3,'rain'),(8,'snow'),(7,'frost'),(5,'dew'),(6,'fog'),(1,'clear')]:
  page.locator(f'[data-wgp-preset="{i}"]').click();page.wait_for_timeout(250);assert page.evaluate("demoCard._effectsPreview.glass.mode")==mode,(i,mode)
 page.locator('[data-wgp-preset="1"]').click();page.wait_for_timeout(2500);assert page.evaluate("demoCard._effectsPreview.glass.D.stars")>.5
 page.locator('.menu').screenshot(path=str(out/'v2.2.0-preview-stars.png'))
 page.locator('[data-wgp-preset="3"]').click();page.wait_for_timeout(4000);assert page.evaluate("demoCard._effectsPreview.glass.drops.filter(d=>d.mov).length")>0,'running drops'
 page.locator('.menu').screenshot(path=str(out/'v2.2.0-preview-storm.png'))
 page.fill('#wgp-t','-5');page.locator('#wgp-t').dispatch_event('input');page.wait_for_timeout(200);assert page.evaluate("demoCard._effectsPreview.glass.mode")=='snow'
 page.locator('[data-wgp-wipe]').click();assert page.evaluate("demoCard._effectsPreview.glass.active")==False or page.evaluate("demoCard._effectsPreview.glass.mode")!='snow'
 page.locator('[data-aie-tab=icons]').click();assert page.evaluate("demoCard._effectsPreview===null");assert page.evaluate("demoCard._glass.paused===false"),'live glass resumed'
 page.locator('[data-aie-tab=preview]').click();page.locator('.menu [data-close-menu]').first.click();assert page.evaluate("demoCard._effectsPreview===null")
 # reduced motion: still frame, no animation loop
 page.emulate_media(reduced_motion='reduce');page.reload();page.wait_for_timeout(1000);page.evaluate("changeWeather('rain')");page.wait_for_timeout(1200);assert page.evaluate("demoCard._glass.reduced===true&&demoCard._glass.raf===0")
 for w in [320,390,820,1366]:
  page.set_viewport_size({'width':w,'height':900});page.wait_for_timeout(200);assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),w
 assert not errors,errors
 b.close()
print('V2.2.0 Wetterglas tests passed')
