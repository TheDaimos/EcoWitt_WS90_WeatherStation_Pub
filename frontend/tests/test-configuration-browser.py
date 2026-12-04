"""Representative Configuration Center interactions, real browsers, simulated HA transport."""
import argparse,json
from pathlib import Path
from playwright.sync_api import sync_playwright
from browser_support import launch

p=argparse.ArgumentParser();p.add_argument('--browser',default='chromium');p.add_argument('--out',type=Path,required=True);a=p.parse_args();a.out.mkdir(parents=True,exist_ok=True)
F=Path(__file__).resolve().parents[1]
with sync_playwright() as pw:
    browser=launch(getattr(pw,a.browser));page=browser.new_page(viewport={'width':1180,'height':820},reduced_motion='reduce')
    errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto((F/'demo-standalone.html').as_uri());page.wait_for_function('window.demoCard && demoCard._glass')
    page.locator('[data-diag-gear]').click();page.locator('[data-aie-tab=configuration]').click()
    assert page.locator('[data-cc-source]').count()==23
    assert page.locator('[data-cc-section]').count()==6
    assert page.locator('[data-cc-entity=temperature]').evaluate("e=>getComputedStyle(e).backgroundImage").startswith('linear-gradient(')
    assert page.locator('[data-cc-info="source:temperature"]').evaluate("e=>getComputedStyle(e).backgroundImage")=='none'
    page.locator('[data-cc-mode=voltage]').select_option('disabled')
    page.locator('[data-cc-action=save]').click()
    page.wait_for_function("demoHass.states['sensor.wetterstation_konfiguration'].state==='1'")
    assert page.evaluate("demoHass.states['sensor.wetterstation_konfiguration'].attributes.config.sources.voltage.mode")=='disabled'
    assert page.evaluate("demoHass.states['sensor.wetterstation_konfiguration'].attributes.config.sources.voltage.entity")=='sensor.demo_voltage'
    assert page.evaluate("demoCard._id('voltage')")==''
    page.wait_for_function("demoCard.shadowRoot.querySelector('[data-cc-feedback]').textContent.includes('Zentral')")
    # A second card reads HA's state, without needing local browser settings.
    page.evaluate("localStorage.clear();window.second=document.createElement('weather-station-premium');document.querySelector('main').append(second);second.setConfig(demoCard._yamlConfig);second.hass=demoCard._rawHass")
    assert page.evaluate("second._id('voltage')")==''
    page.evaluate('second.remove()')
    page.locator('[data-cc-mode=voltage]').select_option('entity');page.locator('[data-cc-action=save]').click()
    page.wait_for_function("demoHass.states['sensor.wetterstation_konfiguration'].state==='2'")
    assert page.evaluate("demoCard._id('voltage')")=='sensor.demo_voltage'
    page.locator('[data-cc-section=parameters]').click();assert page.locator('[data-cc-param]').count()==14
    page.locator('[data-cc-helper=heartbeat_offline]').fill('50');page.locator('[data-cc-action=save]').click()
    assert page.evaluate("demoHass.states['sensor.wetterstation_konfiguration'].state")=='2'
    page.locator('[data-cc-helper=heartbeat_offline]').fill('300')
    page.locator('[data-cc-section=lightning]').click();assert page.locator('[data-cc-lightning]').count()==3
    page.locator('[data-cc-section=yaml]').click();assert 'schema: 1' in page.locator('[data-cc-yaml]').input_value()
    page.locator('[data-cc-yaml]').fill('automation:\n  action: !include bad.yaml')
    page.locator('[data-cc-action=import]').click();assert 'zulässig' in page.locator('[data-cc-feedback]').inner_text()
    page.locator('[data-cc-section=backup]').click();page.locator('[data-cc-action=backup]').click()
    assert page.evaluate("demoCard._ccDraft.sources.voltage.mode")=='disabled'
    page.locator('[data-cc-action=reload]').count() # Backup restores a draft, not HA state.
    assert page.evaluate("demoHass.states['sensor.wetterstation_konfiguration'].state")=='2'
    page.locator('[data-cc-section=sources]').click()
    page.screenshot(path=str(a.out/'configuration-desktop.png'))
    page.set_viewport_size({'width':390,'height':844});page.wait_for_timeout(150)
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    page.screenshot(path=str(a.out/'configuration-mobile.png'))
    page.locator('[data-cc-info="source:temperature"]').click()
    assert 'Frost' in page.locator('[data-cc-root]').inner_text()
    assert page.locator('.premium-close-icon').is_visible()
    page.locator('[data-cc-action=back]').click();page.locator('[data-cc-action=wizard]').click()
    assert '1/6' in page.locator('[data-cc-root]').inner_text()
    page.locator('[data-cc-action=wizard-next]').click();assert '2/6' in page.locator('[data-cc-root]').inner_text()
    page.locator('[data-cc-action=back]').click()
    page.evaluate("demoHass.user.is_admin=false;demoCard.hass={...demoCard._rawHass,user:demoHass.user}")
    page.locator('[data-cc-section-select]').select_option('check');assert page.locator('[data-cc-action=save]').is_disabled()
    assert not errors,errors
    browser.close()
(a.out/'result.json').write_text(json.dumps({'browser':a.browser,'passed':True,'desktop':'1180x820','mobile':'390x844','transport':'simulated admin event with HA state echo; backend templates tested separately','screenshots':2})+'\n')
print('PASS: existing settings navigation, 23 searchable sources, central persistence/second-card read, deactivate/reactivate, validation, YAML rejection, backup draft, contextual info, wizard, mobile fit and read-only user')
