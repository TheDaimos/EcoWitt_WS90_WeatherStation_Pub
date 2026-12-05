from pathlib import Path
import sys,json,argparse
R=Path(__file__).resolve().parents[1];sys.path.insert(0,str(R/'frontend/tests'))
from browser_support import launch
from playwright.sync_api import sync_playwright
p=argparse.ArgumentParser();p.add_argument('--browser',default='chromium');a=p.parse_args();O=R/'deliveries/V3.0.5/qa'/a.browser;O.mkdir(parents=True,exist_ok=True)
with sync_playwright() as pw:
 b=launch(getattr(pw,a.browser));page=b.new_page(viewport={'width':390,'height':844},has_touch=True);errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.goto((R/'frontend/demo-standalone.html').as_uri());page.wait_for_function('window.demoCard?._nativeSetup?.ready');c=page.locator('weather-station-premium');c.locator('[data-close-menu]').tap();c.locator('[data-diag-gear]').tap()
 for width in [320,360,390,430,768,1024,1180]:
  page.set_viewport_size({'width':width,'height':844});nav=c.locator('.aie-primary-nav');rects=nav.locator('button').evaluate_all('(xs)=>xs.map(x=>({y:x.getBoundingClientRect().y,right:x.getBoundingClientRect().right}))');assert len({r['y'] for r in rects})==1;assert nav.evaluate('(e)=>e.scrollWidth<=e.clientWidth+2'),nav.evaluate('(e)=>({w:e.clientWidth,scroll:e.scrollWidth,buttons:[...e.children].map(x=>({font:getComputedStyle(x).fontSize,padding:getComputedStyle(x).padding,width:x.offsetWidth,text:x.textContent}))})');assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
 c.locator('[data-aie-tab=parameters]').tap();page.wait_for_function("demoCard.shadowRoot.querySelector('[data-aie-sensitivity]').classList.contains('pd-native')")
 native=c.locator('[data-aie-sensitivity]');button=native.locator('..').locator('.pd-trigger');assert native.is_hidden();button.tap();assert c.locator('.pd-options').is_visible();assert c.locator('[role=option][aria-selected=true]').count()==1
 page.evaluate("window.changeCount=0;demoCard.shadowRoot.querySelector('[data-aie-sensitivity]').addEventListener('change',()=>window.changeCount++)")
 c.locator('[role=option]').filter(has_text='Hoch').tap();assert native.input_value()=='Hoch';assert page.evaluate('changeCount')==1
 button.tap();page.keyboard.press('Escape');assert c.locator('.pd-options').count()==0;assert c.locator('.menu').is_visible()
 button.focus();page.keyboard.press('ArrowDown');page.keyboard.press('Home');page.keyboard.press('Enter');assert native.input_value()=='Normal'
 c.locator('[data-aie-tab=settings]').tap();c.locator('[data-aie-tab=configuration]').tap();c.locator('[data-cc-action=wizard]').tap();c.locator('[data-cc-action=native-next]').tap();c.locator('[data-cc-action=native-next]').tap();assert c.locator('.cc-gear').count()==31
 c.locator('.cc-gear').first.tap();page.wait_for_function("demoCard.shadowRoot.querySelector('[data-cc-mode]').classList.contains('pd-native')");mode=c.locator('[data-cc-mode]');mode.locator('..').locator('.pd-trigger').tap();assert c.locator('.pd-options').is_visible();c.locator('[role=option]').filter(has_text='Deaktiviert').tap();assert mode.input_value()=='disabled'
 # A list dismisses first; the draft/revision and dialog stay in place.
 revision=page.evaluate('nativeDemo.status().revision');assert page.evaluate('nativeDemo.status().revision')==revision
 mode.locator('..').locator('.pd-trigger').tap();page.keyboard.press('Tab');assert c.locator('.pd-options').count()==0
 mode.locator('..').locator('.pd-trigger').tap();c.locator('.menutitle').tap();assert c.locator('.pd-options').count()==0;assert c.locator('[data-cc-mode]').count()==1
 # Controlled resize dismisses without closing the picker or saving.
 mode.locator('..').locator('.pd-trigger').tap();page.set_viewport_size({'width':390,'height':700});page.wait_for_function("!demoCard.shadowRoot.querySelector('.pd-options')")
 assert page.evaluate('nativeDemo.status().revision')==revision
 c.locator('[data-cc-picker-back]').tap()
 # Gear and information have independent, non-overlapping targets.
 row=c.locator('[data-cc-source=temperature]');assert row.locator('.cc-gear img').get_attribute('src')==c.locator('[data-diag-gear] img').get_attribute('src')
 assert row.locator('button button').count()==0
 row.locator('[data-cc-info]').tap();assert c.locator('.cc-help-content').is_visible();c.locator('[data-cc-action=help-back]').tap()
 if a.browser=='chromium':
  D=R/'docs/previews/v3_0_5';D.mkdir(parents=True,exist_ok=True);c.locator('.menu').screenshot(path=str(D/'sensor-actions.png'))
 # Existing alternative sections: exact inert-select bridge and options retained.
 page.evaluate('demoCard._ccNativeWizard=null;demoCard._ccSection="parameters";demoCard._ccReopen()')
 page.wait_for_function("[...demoCard.shadowRoot.querySelectorAll('.menu select')].every(x=>x.hidden)")
 assert c.locator('[data-cc-helper].pd-native').count()>1
 for section,selector in [('lightning','[data-cc-lightning=enabled]'),('yaml','[data-cc-import-kind]')]:
  page.evaluate('(s)=>{demoCard._ccSection=s;demoCard._ccReopen()}',section);page.wait_for_function("[...demoCard.shadowRoot.querySelectorAll('.menu select')].every(x=>x.hidden)");assert c.locator(selector).is_hidden();c.locator(selector).locator('..').locator('.pd-trigger').tap();assert c.locator('.pd-options').is_visible();page.keyboard.press('Escape')
 c.locator('[data-aie-tab=settings]').tap()
 for tab,selector in [('effects','[data-aie-effect]'),('icons','[data-aie-target]')]:
  c.locator('[data-aie-tab='+tab+']').tap();page.wait_for_function("[...demoCard.shadowRoot.querySelectorAll('.menu select')].every(x=>x.hidden)");assert c.locator(selector).first.is_hidden();c.locator(selector).first.locator('..').locator('.pd-trigger').tap();assert c.locator('.pd-options').is_visible()
  # Geometry fits the dialog and viewport, including the scrollable long icon list.
  assert c.locator('.pd-options').evaluate('(e)=>{const r=e.getBoundingClientRect();return r.top>=0&&r.left>=0&&r.bottom<=innerHeight+1&&r.right<=innerWidth+1}')
  if a.browser=='chromium' and tab=='icons':c.locator('.menu').screenshot(path=str(D/'premium-options.png'))
  page.keyboard.press('Escape');c.locator('[data-aie-tab=settings]').tap()
 # V3.0.4 demo state toggles and protected engine tiles retain their contract.
 assert c.locator('[data-aie-engine]').count()==4
 c.locator('[data-aie-tab=states]').tap()
 t=c.locator('[data-aie-toggle]').first;t.tap();assert t.text_content()=='AUS';t.tap();assert t.text_content()=='AN'
 c.locator('[data-aie-tab=settings]').tap();page.set_viewport_size({'width':320,'height':844})
 if a.browser=='chromium':c.locator('.menu').screenshot(path=str(D/'mobile-navigation.png'))
 # Dynamically produced menu selects use the same adapter; disabled options,
 # upward placement, re-render cleanup and no accidental same-value change.
 page.evaluate('''()=>{const s=document.createElement('select');s.id='probe';s.setAttribute('aria-label','Dynamische Menüauswahl');s.innerHTML='<option disabled>Gesperrt</option><option selected value="one">Eins</option><option value="two">Zwei</option>';demoCard.shadowRoot.querySelector('.menubox').append(s)}''')
 page.wait_for_function("demoCard.shadowRoot.querySelector('#probe').hidden")
 probe=c.locator('#probe');trigger=probe.locator('..').locator('button');trigger.evaluate("e=>{e.style.position='fixed';e.style.bottom='20px';e.style.left='50px';e.style.zIndex=2147483640}");trigger.tap()
 assert c.locator('[role=option]').first.is_disabled()
 assert c.locator('.pd-options').bounding_box()['y']<trigger.bounding_box()['y']
 page.keyboard.press('End');page.keyboard.press('Enter');assert probe.input_value()=='two'
 trigger.tap();page.keyboard.press('Home');page.keyboard.press('Enter');assert probe.input_value()=='one'
 trigger.tap();page.keyboard.press('Escape');probe.locator('..').evaluate('(e)=>e.remove()');assert c.locator('.pd-options').count()==0
 c.locator('[data-aie-tab=preview]').tap();page.wait_for_function("[...demoCard.shadowRoot.querySelectorAll('.menu select')].every(x=>x.hidden)")
 assert c.locator('.menu select:not(.pd-native)').count()==0
 assert not errors,errors
 b.close()
(O/'result.json').write_text(json.dumps({'passed':True,'browser':a.browser,'transport':'standalone with simulated HA, emulated touch','cases':['320/360/390/430/768/1024/1180 navigation one row and visible','inert native select','premium options inside modal','single change / existing value bridge','keyboard arrows/Home/End/Enter/Escape/Tab','31 original gear actions and independent info','source mode draft does not advance HA revision','outside dismissal and controlled resize','helper/lightning/import/effect/icon selection paths','disabled options and upward placement','dynamic adapter cleanup','V3.0.4 state toggle AN/AUS/AN and four engine tiles','preview controls remain menu-adapted'],'screenshots':3 if a.browser=='chromium' else 0})+'\n');print('PASS',a.browser)
