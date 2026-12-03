"""Dual renderers: Chromium standalone demo, simulated HA. No live HA."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import sys
p=Path(__file__).resolve().parents[1]; out=Path(sys.argv[1]) if len(sys.argv)>1 else p/'previews'; out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox'])
    page=browser.new_page(viewport={'width':1366,'height':1000});errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.set_default_timeout(12000)
    page.evaluate("()=>{const store=new Map();Object.defineProperty(window,'localStorage',{value:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)},configurable:true})}");page.set_content((p/'demo-standalone.html').read_text(),timeout=30000);page.wait_for_function("window.demoCard && demoCard._glass");page.evaluate("document.querySelector('main').style.width='100%'")
    assert page.evaluate("demoCard._weatherEngine==='living' && demoCard._glass.constructor.name==='WeatherGlass'")
    page.evaluate("changeWeather('rain');window.previousGlass=demoCard._glass;window.previousState=demoHass.states['sensor.wetterstation_wetterzustand'].state;window.previousCompass=demoCard._spring")
    page.wait_for_timeout(1200)
    page.locator('[data-diag-gear]').click();page.locator('[data-aie-engine=classic]').click();assert page.locator('[data-aie-engine=classic]').get_attribute('aria-pressed')=='true'
    assert page.evaluate("demoCard._weatherEngine==='classic' && demoCard._glass.constructor.name==='ClassicWeatherGlass' && previousGlass.dead && previousGlass.raf===0 && demoCard._glass.mode==='rain' && demoCard._spring===previousCompass")
    assert page.evaluate("demoHass.states['sensor.wetterstation_wetterzustand'].state===previousState && demoCard.shadowRoot.querySelector('canvas.weather-sky').hidden")
    page.locator('.menu').screenshot(path=str(out/'v2.2.1-settings-classic.png'))
    page.locator('[data-close-menu]').click();page.wait_for_timeout(250)
    page.locator('ha-card').screenshot(path=str(out/'v2.2.1-classic-rain-desktop.png'))
    for weather in ['fog','snow','rain']:
        page.evaluate(f"changeWeather('{weather}')");page.wait_for_timeout(250)
        before=page.evaluate('demoCard._glass.canvas.toDataURL()');page.wait_for_timeout(1200)
        assert page.evaluate('demoCard._glass.canvas.toDataURL()')==before,weather
    page.locator('[data-clear-glass]').click();assert page.evaluate('demoCard._glass.wiped===true')
    page.locator('[data-wipe]').click();assert page.evaluate('demoCard._glass.active===true')
    page.locator('[data-wipe]').click();assert not page.evaluate('demoCard._glass.active')
    page.evaluate("demoCard.setConfig(demoCard._config)");assert page.evaluate("demoCard._weatherEngine==='classic'")
    page.locator('[data-diag-gear]').click();page.locator('[data-aie-tab=preview]').click();assert page.evaluate("demoCard._glass.paused===true&&demoCard._effectsPreview.glass.constructor.name==='WeatherGlass'")
    page.locator('[data-wgp-preset="1"]').click();page.wait_for_timeout(700)
    assert page.evaluate("demoCard._weatherEngine==='classic' && demoCard._effectsPreview.glass.D.stars>0.5")
    page.locator('[data-aie-tab=settings]').last.click();assert page.evaluate("demoCard._effectsPreview===null && demoCard._glass.paused===false")
    page.locator('[data-close-menu]').click();page.locator('[data-effects]').click();assert page.evaluate("demoCard._glass.mode==='off'")
    page.evaluate("window.oldClassic=demoCard._glass;window.classicDestroyed=false;const oldDestroy=oldClassic.destroy.bind(oldClassic);oldClassic.destroy=()=>{window.classicDestroyed=true;oldDestroy()};window.sameCompass=demoCard._spring")
    page.locator('[data-diag-gear]').click();page.locator('[data-aie-engine=living]').click();assert page.locator('[data-aie-engine=living]').get_attribute('aria-pressed')=='true';assert page.evaluate("classicDestroyed && demoCard._glass.mode==='off' && demoCard._spring===sameCompass && !demoCard.shadowRoot.querySelector('canvas.weather-sky').hidden")
    page.locator('[data-close-menu]').click();page.locator('[data-effects]').click();page.evaluate("changeWeather('rain')");page.wait_for_timeout(1800);assert page.evaluate("demoCard._glass.mode==='rain' && demoCard._glass.drops.length>0")
    page.locator('ha-card').screenshot(path=str(out/'v2.2.1-living-rain-desktop.png'))
    print('Engine lifecycle, Classic still frames, wipe, persistence and preview passed',flush=True)
    # Separate layout sweep from costly live animation in software-only Chromium.
    page.locator('[data-effects]').click();assert page.evaluate("demoCard._glass.mode==='off'")
    page.emulate_media(reduced_motion='reduce')
    for engine in ['classic','living']:
        page.locator('[data-diag-gear]').click();page.locator(f'[data-aie-engine={engine}]').click();page.locator('[data-close-menu]').click()
        for width in [320,390,820,1366]:
            page.set_viewport_size({'width':width,'height':900})
            checks=page.evaluate("""engine=>['master','one_pager','clean','climate','wind','rain','astronomy','ambient'].map(preset=>{demoCard._setPreset(preset);return [preset,demoCard._weatherEngine===engine && demoCard._glass.mode==='off' && document.documentElement.scrollWidth<=innerWidth]})""",engine)
            assert all(v for _,v in checks),(engine,width,checks)
        page.evaluate("demoCard._setPreset('one_pager')")
        print('8 views × 4 widths:',engine,flush=True)
    page.set_viewport_size({'width':390,'height':900});page.locator('[data-diag-gear]').click();assert page.locator('[data-aie-engine=living]').is_visible();page.locator('.menu').screenshot(path=str(out/'v2.2.1-settings-390.png'));page.locator('[data-close-menu]').click()
    page.evaluate("demoCard.setConfig(demoCard._config)");assert page.evaluate("demoCard._weatherEngine==='living'")
    page.evaluate("localStorage.removeItem(demoCard._weatherEngineKey());demoCard.setConfig({...demoCard._config,weather_effects:{engine:'classic'}})");assert page.evaluate("demoCard._weatherEngine==='classic'")
    page.evaluate("demoCard._setWeatherEngine('living');demoCard.setConfig(demoCard._config)");assert page.evaluate("demoCard._weatherEngine==='living'");page.evaluate('demoCard._resetWeatherEngine()');assert page.evaluate("demoCard._weatherEngine==='classic'")
    assert not errors,errors
    browser.close()
print('V2.2.1: both renderers, 64 view/width combinations, static scenes, wiping, persistence, lifecycle, independent Living preview, global off, and YAML default/reset passed.')
