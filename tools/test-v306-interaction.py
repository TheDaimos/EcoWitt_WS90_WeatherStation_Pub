"""Focused V3.0.6 workflow, payload and lunar acceptance in simulated HA."""
from pathlib import Path
import json,sys,argparse
R=Path(__file__).resolve().parents[1];sys.path.insert(0,str(R/'frontend/tests'))
from browser_support import launch
from playwright.sync_api import sync_playwright
args=argparse.ArgumentParser();args.add_argument('--browser',default='chromium');a=args.parse_args();O=R/'deliveries/V3.0.6/qa'/a.browser;O.mkdir(parents=True,exist_ok=True)
with sync_playwright() as pw:
 b=launch(getattr(pw,a.browser));p=b.new_page(viewport={'width':390,'height':844},has_touch=True);errors=[];p.on('pageerror',lambda e:errors.append(str(e)));p.goto((R/'frontend/demo-standalone.html').as_uri());p.wait_for_function('window.demoCard?._nativeSetup?.ready');c=p.locator('weather-station-premium');c.locator('[data-close-menu]').tap();c.locator('[data-diag-gear]').tap();c.locator('[data-aie-tab=configuration]').tap()
 p.evaluate('''()=>{window.applies=[];window.realWS=demoHass.callWS;demoHass.callWS=async q=>{if(q.type==='weather_station_premium/apply')applies.push(structuredClone(q));return realWS(q)};demoCard.hass={...demoHass,states:{...demoHass.states}}}''')
 # All closed is real persisted state; edit from a reopened group.
 for group in c.locator('details[data-cc-group][open]').evaluate_all('(xs)=>xs.map(x=>x.dataset.ccGroup)'):c.locator('[data-cc-group='+group+']>summary').tap()
 p.wait_for_function("(()=>{const s=JSON.parse(localStorage.getItem(Object.keys(localStorage).find(k=>k.startsWith('wsp.sensor-ui:'))))?.sources;return s&&['outdoor','wind','rain'].every(k=>s[k]===false)})()")
 p.evaluate('demoCard._ccReopen()');assert c.locator('details[data-cc-group][open]').count()==0
 c.locator('[data-cc-group=outdoor]>summary').tap();row=c.locator('[data-cc-source=temperature]');row.locator('.cc-gear').tap();assert c.locator('.cc-picker').is_visible();before=p.evaluate('nativeDemo.status()');c.locator('[data-cc-select]').first.tap();assert c.locator('.cc-picker').is_visible();assert p.evaluate('applies.length')==0
 # Same entity does not silently change mode; no-op Back writes nothing.
 c.locator('[data-cc-picker-back]').tap();assert p.evaluate('applies.length')==0
 row.locator('.cc-gear').tap();mode=c.locator('[data-cc-mode]');mode.locator('..').locator('.pd-trigger').tap();c.locator('[role=option]').filter(has_text='Deaktiviert').tap();assert p.evaluate('applies.length')==0
 # Unrelated local drafts/device selection must never enter a role transaction.
 p.evaluate("demoCard._ccRoleEdit.previous.helpers.sensitivity='Hoch';demoCard._ccDevice='unconfirmed-device'")
 c.locator('[data-cc-picker-back]').tap()
 try:p.wait_for_function('applies.length===1&&!demoCard._ccRoleEdit',timeout=8000)
 except Exception:
  print(p.evaluate('({calls:applies.length,error:demoCard.shadowRoot.querySelector("[data-cc-feedback]")?.textContent,draft:demoCard._ccDraft?.sources.temperature,edit:demoCard._ccRoleEdit})'));raise
 after=p.evaluate('nativeDemo.status()');payload=p.evaluate('applies[0]')
 assert payload['configuration']['helpers']==before['configuration']['helpers'];assert payload['device_id']==before['device_id'];assert payload['complete']==before['setup_complete'];assert payload['expected_revision']==before['revision'];assert after['revision']==before['revision']+1
 changed=[k for k in before['configuration']['sources'] if before['configuration']['sources'][k]!=payload['configuration']['sources'][k]];assert changed==['temperature'],changed
 assert p.evaluate('demoCard._ccDraft.helpers.sensitivity')=='Hoch'
 assert c.locator('[data-cc-group=outdoor]').get_attribute('open') is not None;assert c.locator('[data-cc-group=wind]').get_attribute('open') is None
 # Missing active source is a warning; disabled optional is neutral, badge agrees.
 p.evaluate("demoCard._ccDraft.sources.humidity={mode:'entity',entity:'sensor.demo_missing'};demoCard._ccReopen()")
 assert c.locator('[data-cc-live=humidity]').get_attribute('data-status')=='warning';assert c.locator('[data-cc-warning=outdoor]').text_content()=='! 1'
 assert c.locator('[data-cc-live=temperature]').get_attribute('data-status')=='neutral'
 row.locator('[data-cc-info]').tap();c.locator('[data-cc-action=help-back]').tap();assert c.locator('[data-cc-group=wind]').get_attribute('open') is None
 if a.browser=='chromium':
  D=R/'docs/previews/v3_0_6';D.mkdir(parents=True,exist_ok=True);c.locator('.menu').screenshot(path=str(D/'sensor-workflow.png'))
 # Source overview uses the identical Back writer and explicit cancel.
 c.locator('[data-aie-tab=settings]').tap();c.locator('[data-aie-tab=sources]').tap();c.locator('[data-aie-source-edit=temperature]').tap();count=p.evaluate('applies.length');mode=c.locator('[data-cc-mode]');mode.locator('..').locator('.pd-trigger').tap();c.locator('[role=option]').filter(has_text='Externe Entität').tap();c.locator('[data-cc-action=role-cancel]').tap();assert p.evaluate('applies.length')==count;assert c.locator('[data-me-row]').count()==31
 # Wizard picker remains a draft even on Back.
 c.locator('[data-aie-tab=settings]').tap();c.locator('[data-aie-tab=configuration]').tap();c.locator('[data-cc-action=wizard]').tap();c.locator('[data-cc-action=native-next]').tap();c.locator('[data-cc-action=native-next]').tap();c.locator('[data-cc-group=outdoor]>summary').tap() if c.locator('[data-cc-group=outdoor]').get_attribute('open') is None else None
 c.locator('.cc-gear').first.tap();mode=c.locator('[data-cc-mode]');mode.locator('..').locator('.pd-trigger').tap();c.locator('[role=option]').filter(has_text='Deaktiviert').tap();c.locator('[data-cc-picker-back]').tap();assert p.evaluate('applies.length')==count;assert p.evaluate('demoCard._ccNativeWizard')==3
 c.locator('[data-close-menu]').tap()
 # Every profile that already includes lunar content gets the same persistent toggle.
 for profile in ['master','clean','astronomy','one_pager']:
  p.evaluate('(x)=>demoCard._setPreset(x)',profile);toggle=c.locator('[data-lunar-toggle]');assert toggle.is_visible();toggle.tap();assert toggle.get_attribute('aria-expanded')=='true';assert c.locator('[data-moon-index]').count()==8;assert c.locator('.moon-cycle').get_attribute('aria-hidden')=='false'
  if a.browser=='chromium' and profile=='master':c.locator('[data-lunar-dock]').screenshot(path=str(D/'mobile-moon-open.png'))
  toggle.tap();assert toggle.get_attribute('aria-expanded')=='false'
 p.reload();p.wait_for_function('window.demoCard?._nativeSetup?.ready');c=p.locator('weather-station-premium');c.locator('[data-close-menu]').tap();assert c.locator('[data-lunar-toggle]').get_attribute('aria-expanded')=='false'
 assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
 if a.browser=='chromium':c.locator('[data-lunar-dock]').screenshot(path=str(D/'mobile-moon-closed.png'))
 assert not errors,errors;b.close()
(O/'result.json').write_text(json.dumps({'passed':True,'browser':a.browser,'simulated_HA':True,'real_device':False,'cases':['persistent all-closed/mixed groups','separate gear/info','candidate draft; Back single-role payload','no-op and explicit cancel','unrelated helper/device/complete preservation','warning count','wizard no write','lunar profiles / eight phases / reload','no horizontal overflow']},indent=2)+'\n');print('PASS',a.browser)
