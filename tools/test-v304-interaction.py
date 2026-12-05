from pathlib import Path
import sys,json
R=Path(__file__).resolve().parents[1];O=R/'deliveries/V3.0.4';sys.path.insert(0,str(R/'frontend/tests'))
from browser_support import launch
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
 for name in ['chromium','webkit']:
  b=launch(getattr(pw,name));p=b.new_page(viewport={'width':1180,'height':820},has_touch=True);errors=[];p.on('pageerror',lambda e:errors.append(str(e)));p.goto((R/'frontend/demo-standalone.html').as_uri());p.wait_for_timeout(500);assert not errors,errors;p.wait_for_function('window.demoCard?._nativeSetup?.ready');c=p.locator('weather-station-premium');c.locator('[data-close-menu]').tap();c.locator('[data-diag-gear]').tap();c.locator('[data-aie-tab=states]').tap()
  for index in [0,1,2]:
   t=c.locator('[data-aie-toggle]').nth(index);t.tap();assert t.text_content()=='AUS';t.tap();assert t.text_content()=='AN'
  c.locator('[data-aie-tab=settings]').tap();c.locator('[data-aie-tab=parameters]').tap();assert c.locator('.menutitle>span').text_content()=='Wettererkennung · AIE'
  for i in [0,1]:
   t=c.locator('[data-aie-toggle]').nth(i);t.tap();assert t.text_content()=='AUS';t.tap();assert t.text_content()=='AN'
  c.locator('[data-aie-tab=settings]').tap();c.locator('[data-aie-tab=sources]').tap();c.locator('[data-aie-source-edit=temperature]').tap();assert c.locator('.menu').get_attribute('aria-label')=='Sensorzuordnung · Temperatur';assert c.locator('[data-cc-select][aria-pressed=true]').count()==1
  c.locator('[data-cc-action=role-cancel]').tap();assert c.locator('[data-me-row]').count()==31
  for size in [(390,844),(768,1024),(1024,768)]:
   p.set_viewport_size({'width':size[0],'height':size[1]});assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
  assert not errors,errors
  b.close()
O.mkdir(parents=True,exist_ok=True);(O/'browser.json').write_text(json.dumps({'passed':True,'browsers':['Chromium','WebKit'],'cases':['inverse toggle AN/AUS/AN and demo helpers','AIE toggles','dynamic titles','selected sensor on open','cancel preserves overview','mobile and iPad portrait/landscape emulation'],'real_device':False})+'\n');print('PASS focused V3.0.4 browser checks')

