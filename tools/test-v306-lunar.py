"""Only released lunar lifecycle/container behavior and unchanged header contract."""
from pathlib import Path
import json,sys,argparse
R=Path(__file__).resolve().parents[1];sys.path.insert(0,str(R/'frontend/tests'))
from browser_support import launch
from playwright.sync_api import sync_playwright
args=argparse.ArgumentParser();args.add_argument('--browser',default='chromium');a=args.parse_args();O=R/'deliveries/V3.0.6/qa'/a.browser;O.mkdir(parents=True,exist_ok=True)
with sync_playwright() as pw:
 b=launch(getattr(pw,a.browser));p=b.new_page(viewport={'width':390,'height':844},has_touch=True);p.goto((R/'frontend/demo-standalone.html').as_uri());p.wait_for_function('window.demoCard?._nativeSetup?.ready');c=p.locator('weather-station-premium');c.locator('[data-close-menu]').tap();p.evaluate("demoCard._setPreset('master')");toggle=c.locator('[data-lunar-toggle]');toggle.tap();assert toggle.get_attribute('aria-expanded')=='true';p.evaluate('demoCard._build();demoCard._update()');assert toggle.get_attribute('aria-expanded')=='true'
 p.reload();p.wait_for_function('window.demoCard?._nativeSetup?.ready');c=p.locator('weather-station-premium');c.locator('[data-close-menu]').tap();assert c.locator('[data-lunar-toggle]').get_attribute('aria-expanded')=='true'
 for width in [320,390,768,1024,1180]:
  p.set_viewport_size({'width':width,'height':844});assert c.locator('[data-moon-index]').count()==8;assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
  assert c.locator('.moon-label-word').evaluate_all('(xs)=>xs.every(x=>x.scrollWidth<=x.clientWidth+1)')
 p.set_viewport_size({'width':390,'height':844});p.evaluate("demoCard._setPreset('one_pager')");c.locator('[data-lunar-toggle]').scroll_into_view_if_needed();p.evaluate('new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))');height=c.locator('ha-card').evaluate('(e)=>e.scrollHeight');document_height=p.evaluate('document.documentElement.scrollHeight');c.locator('[data-lunar-toggle]').tap();c.locator('[data-lunar-toggle]').tap();assert c.locator('ha-card').evaluate('(e)=>e.scrollHeight')==height,(height,c.locator('ha-card').evaluate('(e)=>e.scrollHeight'));assert p.evaluate('document.documentElement.scrollHeight')==document_height
 assert c.locator('[data-info=astronomy]').is_disabled();c.locator('[data-lunar-toggle]').tap();assert not c.locator('[data-info=astronomy]').is_disabled()
 assert c.locator('.lunar-summary').is_visible();assert '%' in c.locator('.lunar-summary').text_content()
 if a.browser=='chromium':c.locator('[data-lunar-dock]').screenshot(path=str(R/'docs/previews/v3_0_6/mobile-moon-closed.png'))
 p.evaluate("demoCard.setConfig({...demoCard._yamlConfig,one_pager:{...demoCard._yamlConfig.one_pager,remember_moon:false}});demoCard._update()");assert c.locator('[data-lunar-toggle]').get_attribute('aria-expanded')=='false';c.locator('[data-lunar-toggle]').tap();p.evaluate('demoCard._build();demoCard._update()');assert c.locator('[data-lunar-toggle]').get_attribute('aria-expanded')=='false'
 p.evaluate("demoCard.setConfig({...demoCard._yamlConfig,one_pager:{...demoCard._yamlConfig.one_pager,show_moon_phases:false}});demoCard._update()");assert c.locator('[data-lunar-toggle]').is_hidden();assert c.locator('.moon-cycle').get_attribute('aria-hidden')=='true'
 p.evaluate("demoCard.setConfig({...demoCard._yamlConfig,astronomy:false});demoCard._update()");assert c.locator('[data-lunar-dock]').count()==0
 # Header markup responds only to confirmed entity mapping, with original labels.
 p.evaluate("demoCard._config.entities.voltage='sensor.demo_voltage';demoCard._config.entities.battery='sensor.demo_battery';demoCard._config.entities.signal_strength='sensor.demo_signal_strength';demoCard._build();demoCard._update()")
 assert all(c.locator('[data-diagnostic='+k+']').count()==1 for k in ['voltage','battery','signal_strength'])
 p.evaluate("demoCard._config.entities.voltage='';demoCard._build();demoCard._update()");assert c.locator('[data-diagnostic=voltage]').count()==0
 b.close()
(O/'lunar.json').write_text(json.dumps({'passed':True,'browser':a.browser,'simulated_HA':True,'cases':['open survives rebuild/reload/profiles','320/390/768/1024/1180 label bounds','One-Pager dimensions invariant','original info interaction restored','remember_moon false','show_moon_phases false / astronomy false','header original mapping-dependent markup']},indent=2)+'\n');print('PASS lunar',a.browser)
