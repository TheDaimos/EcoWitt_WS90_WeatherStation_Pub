"""Focused smoke test of the downloaded deliverable, including save rejection."""
from pathlib import Path
import json,sys
R=Path(__file__).resolve().parents[1];O=R/'deliveries/V3.0.5';sys.path.insert(0,str(R/'frontend/tests'))
from browser_support import launch
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
 b=launch(pw.chromium);p=b.new_page(viewport={'width':390,'height':844},has_touch=True);errors=[];p.on('pageerror',lambda e:errors.append(str(e)));p.goto((O/'Weather-Station-Premium-V3.0.5-DEV-Demo.html').as_uri());p.wait_for_function('window.demoCard?._nativeSetup?.ready');c=p.locator('weather-station-premium');c.locator('[data-close-menu]').tap();c.locator('[data-diag-gear]').tap();c.locator('[data-aie-tab=parameters]').tap()
 sensitivity=c.locator('[data-aie-sensitivity]');sensitivity.locator('..').locator('.pd-trigger').tap();c.locator('[role=option]').filter(has_text='Hoch').tap();assert sensitivity.input_value()=='Hoch'
 assert p.evaluate('nativeDemo.status().configuration.helpers.sensitivity')=='Normal'
 # Same selection produces no duplicate change or persistence.
 p.evaluate("window.changes=0;demoCard.shadowRoot.querySelector('[data-aie-sensitivity]').addEventListener('change',()=>changes++)")
 sensitivity.locator('..').locator('.pd-trigger').tap();c.locator('[role=option]').filter(has_text='Hoch').tap();assert p.evaluate('changes')==0
 p.evaluate("window.originalWS=demoHass.callWS;demoHass.callWS=async()=>{throw Error('simulated reject')};demoCard.hass={...demoHass,states:{...demoHass.states}}")
 c.locator('[data-aie-save=sensitivity]').tap();p.wait_for_function("demoCard.shadowRoot.querySelector('[data-aie-feedback]').textContent.includes('simulated reject')")
 assert sensitivity.input_value()=='Hoch';assert p.evaluate('nativeDemo.status().configuration.helpers.sensitivity')=='Normal'
 p.evaluate('demoHass.callWS=originalWS;demoCard.hass={...demoHass,states:{...demoHass.states}}');c.locator('[data-aie-save=sensitivity]').tap();p.wait_for_function("nativeDemo.status().configuration.helpers.sensitivity==='Hoch'")
 # Reopen reads the confirmed backend helper; reset uses the existing handler.
 c.locator('[data-aie-tab=settings]').tap();c.locator('[data-aie-tab=parameters]').tap();assert c.locator('.pd-trigger').first.text_content()=='Hoch'
 c.locator('[data-aie-tab=settings]').tap();c.locator('[data-aie-tab=management]').tap();c.locator('[data-aie-reset=all]').tap();c.locator('[data-aie-reset=confirm]').tap();p.wait_for_function("nativeDemo.status().configuration.helpers.sensitivity==='Normal'")
 c.locator('[data-aie-tab=parameters]').tap();assert c.locator('.pd-trigger').first.text_content()=='Normal'
 c.locator('[data-aie-tab=settings]').tap();c.locator('[data-aie-tab=sources]').tap();c.locator('[data-aie-source-edit=temperature]').tap();revision=p.evaluate('nativeDemo.status().revision');original=p.evaluate('nativeDemo.status().configuration.sources.temperature.mode')
 mode=c.locator('[data-cc-mode]');mode.locator('..').locator('.pd-trigger').tap();c.locator('[role=option]').filter(has_text='Deaktiviert').tap();assert p.evaluate('nativeDemo.status().revision')==revision
 c.locator('[data-cc-action=role-cancel]').tap();assert c.locator('[data-me-row]').count()==31;assert p.evaluate('nativeDemo.status().configuration.sources.temperature.mode')==original
 assert not errors,errors;b.close()
result={'passed':True,'actual_downloaded_demo':True,'browser':'chromium','real_device':False,'screenshots':0,'cases':['no change on repeated choice','explicit save / simulated rejection / retry','live helper update and reopen','existing full reset reflected by premium control','role draft cancel preserves backend revision and mapping']}
(O/'DEMO-VERIFIED.json').write_text(json.dumps(result,indent=2)+'\n');print('PASS downloaded V3.0.5 demo')
