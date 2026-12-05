"""Focused category persistence, scroll/focus, status and regression checks."""
from pathlib import Path
import json,sys,argparse
R=Path(__file__).resolve().parents[1];sys.path.insert(0,str(R/'frontend/tests'))
from browser_support import launch
from playwright.sync_api import sync_playwright
args=argparse.ArgumentParser();args.add_argument('--browser',default='chromium');a=args.parse_args();O=R/'deliveries/V3.0.6/qa'/a.browser;O.mkdir(parents=True,exist_ok=True)
with sync_playwright() as pw:
 b=launch(getattr(pw,a.browser));p=b.new_page(viewport={'width':390,'height':844},has_touch=True);p.goto((R/'frontend/demo-standalone.html').as_uri());p.wait_for_function('window.demoCard?._nativeSetup?.ready');c=p.locator('weather-station-premium');c.locator('[data-close-menu]').tap();c.locator('[data-diag-gear]').tap();c.locator('[data-aie-tab=configuration]').tap()
 c.locator('[data-cc-group=wind]>summary').tap();c.locator('[data-cc-group=system]>summary').tap();row=c.locator('[data-cc-source=voltage]');row.locator('.cc-gear').scroll_into_view_if_needed();old=row.bounding_box()['y'];row.locator('.cc-gear').tap();c.locator('[data-cc-action=role-cancel]').tap();p.evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');assert abs(row.bounding_box()['y']-old)<3,(old,row.bounding_box())
 assert p.evaluate("demoCard.shadowRoot.activeElement?.matches('[data-cc-source=voltage] .cc-gear')")
 row.locator('[data-cc-info]').tap();c.locator('[data-cc-action=help-back]').tap();p.evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');assert abs(row.bounding_box()['y']-old)<3,(old,row.bounding_box())
 row.locator('.cc-gear').tap();c.locator('.cc-picker [data-cc-info]').tap();c.locator('[data-cc-action=help-back]').tap();p.wait_for_function("demoCard.shadowRoot.querySelectorAll('.cc-picker .pd-trigger').length===1");c.locator('.cc-picker .pd-trigger').tap();assert c.locator('.pd-options').is_visible();p.keyboard.press('Escape');c.locator('[data-cc-action=role-cancel]').tap()
 p.reload();p.wait_for_function('window.demoCard?._nativeSetup?.ready');c=p.locator('weather-station-premium');c.locator('[data-close-menu]').tap();c.locator('[data-diag-gear]').tap();c.locator('[data-aie-tab=configuration]').tap();assert c.locator('[data-cc-group=wind]').get_attribute('open') is None;assert c.locator('[data-cc-group=system]').get_attribute('open') is not None
 # Status and warning counter share sourceStatus; unknown lightning is no event,
 # a valid zero is retained, inactive optional roles do not count as errors.
 p.evaluate('''()=>{const v=demoCard._ccDraft,h=demoCard._rawHass;v.sources.temperature={entity:'sensor.synthetic_bad',mode:'entity'};h.states['sensor.synthetic_bad']={state:'12',attributes:{unit_of_measurement:'bad'}};v.sources.lightning_counter={entity:'sensor.synthetic_flash',mode:'entity'};h.states['sensor.synthetic_flash']={state:'unknown',attributes:{unit_of_measurement:''}};v.sources.indoor_humidity={entity:'sensor.synthetic_zero',mode:'entity'};h.states['sensor.synthetic_zero']={state:'0',attributes:{unit_of_measurement:'%'}};demoCard._ccReopen()}''')
 assert c.locator('[data-cc-live=temperature]').get_attribute('data-status')=='warning';assert c.locator('[data-cc-warning=outdoor]').text_content()=='! 1';assert c.locator('[data-cc-live=lightning_counter]').get_attribute('data-status')=='neutral';assert c.locator('[data-cc-warning=lightning]').text_content()=='';assert c.locator('[data-cc-live=indoor_humidity]').get_attribute('data-status')=='neutral';assert '0 %' in c.locator('[data-cc-live=indoor_humidity]').text_content()
 if a.browser=='chromium':
  D=R/'docs/previews/v3_0_6';D.mkdir(parents=True,exist_ok=True);c.locator('[data-cc-group=outdoor]').scroll_into_view_if_needed();c.locator('.menu').screenshot(path=str(D/'sensor-workflow.png'))
 c.locator('[data-aie-tab=settings]').tap();nav=c.locator('.aie-primary-nav');assert nav.evaluate('(e)=>e.scrollWidth<=e.clientWidth+2');assert c.locator('[data-aie-engine]').count()==4;c.locator('[data-aie-tab=states]').tap();toggle=c.locator('[data-aie-toggle]').first;toggle.tap();assert toggle.text_content()=='AUS';toggle.tap();assert toggle.text_content()=='AN'
 b.close()
(O/'ui-state.json').write_text(json.dumps({'passed':True,'browser':a.browser,'simulated_HA':True,'cases':['scroll/role focus restored after cancel and info','mixed categories survive reload','unit warning / neutral optional / no-event / valid zero','single-row navigation and four engine tiles','demo AN/AUS/AN regression']},indent=2)+'\n');print('PASS UI state',a.browser)
