"""A committed write with lost acknowledgement must not create another backup."""
from pathlib import Path
import json,sys
R=Path(__file__).resolve().parents[1];sys.path.insert(0,str(R/'frontend/tests'))
from browser_support import launch
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
 b=launch(pw.chromium);p=b.new_page(viewport={'width':390,'height':844},has_touch=True);p.goto((R/'frontend/demo-standalone.html').as_uri());p.wait_for_function('window.demoCard?._nativeSetup?.ready');c=p.locator('weather-station-premium');c.locator('[data-close-menu]').tap();c.locator('[data-diag-gear]').tap();c.locator('[data-aie-tab=sources]').tap();c.locator('[data-aie-source-edit=temperature]').tap()
 p.evaluate('''()=>{window.count=0;window.original=demoHass.callWS;demoHass.callWS=async q=>{const result=await original(q);if(q.type==='weather_station_premium/apply'){count++;return new Promise(()=>{})}return result};demoCard.hass={...demoHass,states:{...demoHass.states}}}''')
 c.locator('[data-cc-mode]').locator('..').locator('.pd-trigger').tap();c.locator('[role=option]').filter(has_text='Deaktiviert').tap();c.locator('[data-cc-picker-back]').tap();p.wait_for_function("demoCard.shadowRoot.querySelector('[data-cc-feedback]')?.textContent.includes('Keine HA-Bestätigung')",timeout=12000);assert p.evaluate('count')==1
 assert c.locator('[data-cc-mode]').input_value()=='disabled';assert not c.locator('[data-cc-picker-back]').is_disabled();c.locator('[data-cc-picker-back]').tap();p.wait_for_function('!demoCard._ccRoleEdit');assert p.evaluate('count')==1;assert p.evaluate('demoCard._ccRevision===nativeDemo.status().revision')
 b.close()
o=R/'deliveries/V3.0.6/qa/uncertain.json';o.parent.mkdir(parents=True,exist_ok=True);o.write_text(json.dumps({'passed':True,'simulated_HA':True,'browser':'chromium','cases':['server commits but acknowledgement lost','draft/pending survives source-driven DOM rebuild','retry reads confirmed source and revision; no second write or backup']},indent=2)+'\n');print('PASS uncertain acknowledgement reconciliation')
