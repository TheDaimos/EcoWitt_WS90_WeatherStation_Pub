"""Sparse eight-second wind reports and unrelated simulated HA updates."""
from pathlib import Path
from playwright.sync_api import sync_playwright
from browser_support import launch,control

F=Path(__file__).resolve().parents[1]
with sync_playwright() as pw:
    browser=launch(pw.chromium)
    page=browser.new_page(viewport={'width':1180,'height':820})
    errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto((F/'demo-standalone.html').as_uri())
    page.wait_for_function('window.demoCard&&demoCard._glass')
    control(page,'[data-effects]').click()
    page.locator('[data-system-toggle]').click()
    assert page.evaluate('demoCard._glass.mode')=='off'
    page.evaluate('window.springBefore=demoCard._spring;window.needleBefore=demoCard.shadowRoot.querySelector("#compass-needle");changeWind(359,8,12)')
    page.wait_for_timeout(2200)
    for angle,sign in [(1,1),(359,-1)]:
        delta=page.evaluate("""angle=>{const before=demoCard._spring._compassVisualAzimuth;changeWind(angle,8,12);return demoCard._spring._compassVisualAzimuth-before}""",angle)
        assert abs(delta)<.001,'Sensor report snapped the rendered needle'
        page.wait_for_timeout(100)
        moved=page.evaluate("angle=>{const start=angle===1?359:1;return ((demoCard._spring._compassVisualAzimuth-start+540)%360)-180}",angle)
        assert abs(moved)<15 and moved*sign>0,('Wrong angular path',angle,moved)
        velocity_delta=page.evaluate('''()=>{const before=demoCard._spring._compassAngularVelocity;const id=demoCard._id("battery");demoHass.states[id]={...demoHass.states[id],state:"99"};demoCard.hass={...demoHass,states:{...demoHass.states}};return demoCard._spring._compassAngularVelocity-before}''')
        assert abs(velocity_delta)<1e-9,'Unrelated HA update reset the moving needle velocity'
        # A report approximately every eight seconds, with unrelated HA state updates between.
        for _ in range(10):
            page.wait_for_timeout(790)
            page.evaluate('demoCard.hass={...demoHass,states:{...demoHass.states}}')
            assert page.evaluate('demoCard._spring===springBefore&&demoCard.shadowRoot.querySelector("#compass-needle")===needleBefore')
        error=page.evaluate('angle=>Math.abs(((demoCard._spring._compassVisualAzimuth-angle+540)%360)-180)',angle)
        assert error<.5,(angle,error)
    for speed,color in [(8,'Neutral'),(30,'Blue'),(80,'Red'),(125,'Purple')]:
        page.evaluate('speed=>changeWind(359,speed,speed)',speed)
        assert page.locator('#needle-target').get_attribute('fill')==f'url(#needle{color})'
    page.evaluate('window.disconnectedGlass=demoCard._glass;demoCard.remove()')
    assert page.evaluate('!demoCard._spring._compassAnimationFrame && demoCard._spring._compassAngularVelocity===0 && disconnectedGlass.dead && !disconnectedGlass.raf && !demoCard._adaptiveFrame && !demoCard._skyResizeFrame')
    page.evaluate('document.querySelector("main").append(demoCard)')
    assert page.evaluate('demoCard._glass!==disconnectedGlass && demoCard._glass.mode==="off"')
    page.emulate_media(reduced_motion='reduce')
    page.evaluate('changeWind(130,20,30)')
    assert page.evaluate('demoCard._spring._compassVisualAzimuth===130 && !demoCard._spring._compassAnimationFrame')
    assert not errors,errors
    browser.close()
print('PASS: 359→1 and 1→359 shortest paths, eight-second reports, unrelated HA updates, stable DOM/velocity lifecycle, all four metals, disconnect/reattach cleanup and reduced motion')
