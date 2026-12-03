from pathlib import Path
import sys
from playwright.sync_api import sync_playwright
from browser_support import launch, control
p=Path(__file__).resolve().parents[1]; out=Path(sys.argv[1]) if len(sys.argv)>1 else p/'previews';out.mkdir(exist_ok=True,parents=True)
with sync_playwright() as pw:
    browser=launch(pw.chromium);page=browser.new_page(viewport={'width':1366,'height':768},reduced_motion='reduce');page.set_default_timeout(6000);errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.evaluate("()=>{const store=new Map();Object.defineProperty(window,'localStorage',{value:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,String(v))},configurable:true})}")
    page.set_content((p/'demo-standalone.html').read_text(encoding='utf-8'));page.wait_for_function("window.demoCard && demoCard.shadowRoot.querySelector('[data-sky] svg') && demoCard.shadowRoot.querySelector('[data-chart=humidity] .dual-axis')")
    page.evaluate("demoCard._setPreset('one_pager');window.spring=demoCard._spring;document.querySelector('main').style.width='100%'")
    for w,h in [(1920,1080),(1440,900),(1366,768),(1280,800),(1024,768),(820,1180),(768,1024),(600,900),(390,844),(320,640)]:
        page.set_viewport_size({'width':w,'height':h});page.wait_for_timeout(100)
        assert page.locator('.grid > .panel:visible').count()==6
        assert page.locator('.diag-header').is_visible();assert not page.locator('.foot [data-diagnostics]').is_visible();assert control(page,'[data-status]').text_content().strip()=='15/15 verfügbar'
        assert page.evaluate('demoCard._spring===spring')
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),(w,h,'page overflow')
        layout=page.evaluate('''()=>{let r=demoCard.shadowRoot,q=s=>r.querySelector(s),b=s=>q(s).getBoundingClientRect(),svg=q('.skymap>svg'),v=svg.viewBox.baseVal,g=b('.skymap>svg'),m=b('.skymap'),d=b('.skydata'),a=b('[data-status]'),z=b('.diag-header');return {ratio:g.width/g.height,aspect:v.width/v.height,width:g.width/m.width,above:d.bottom<=g.top+1,header:z.right<=a.left+1||z.bottom<=a.top+1,fit:b('ha-card').bottom<=innerHeight+1}}''')
        assert layout['width']>=.95 and abs(layout['ratio']-layout['aspect'])<.02 and layout['above'] and layout['header'],(w,h,layout)
        # All controls have stable boxes across toggling weather effects.
        buttons="()=>[...demoCard.shadowRoot.querySelectorAll('.effect-controls button')].map(e=>{let b=e.getBoundingClientRect();return [Math.round(b.x-e.closest('header').getBoundingClientRect().x),Math.round(b.y-e.closest('header').getBoundingClientRect().y),Math.round(b.width),Math.round(b.height)]})";before=page.evaluate(buttons);control(page,'[data-effects]').click();assert before==page.evaluate(buttons),(w,h,'toolbar changed');control(page,'[data-effects]').click()
        card_h=page.locator('ha-card').bounding_box()['height'];scroll_h=page.evaluate('document.documentElement.scrollHeight');page.locator('[data-lunar-toggle]').click();page.locator('.moon-cycle').wait_for();assert page.locator('.moon-cycle-item').count()==8;assert abs(page.locator('ha-card').bounding_box()['height']-card_h)<1;assert page.evaluate('document.documentElement.scrollHeight')==scroll_h;page.locator('[data-lunar-toggle]').click();page.locator('.moon-cycle').wait_for(state='hidden')
        if w in (1366,820,390):page.locator('ha-card').screenshot(path=str(out/f'preview-onepager-{w}.png'),scale='css')
        print(w,h,'plot width',round(layout['width']*100),'%, viewport fit',layout['fit'],'height',round(card_h),flush=True)
    page.set_viewport_size({'width':1366,'height':768});page.evaluate('window.scrollTo(0,0)');page.wait_for_timeout(150)
    # Lux thresholds; no assumption of confirmed charging. Buttons remain stable.
    page.evaluate('changeSolar(24000,3.2)');assert page.locator('[data-diagnostic=voltage]').get_attribute('data-solar')=='bright';assert 'nicht bestätigt' in page.locator('[data-diagnostic=voltage]').get_attribute('title')
    page.evaluate('changeSolar(8000,3.2)');assert page.locator('[data-diagnostic=voltage]').get_attribute('data-solar')=='bright'
    page.evaluate('changeSolar(4000,3.2)');assert page.locator('[data-diagnostic=voltage]').get_attribute('data-solar')=='hidden'
    page.evaluate('changeSolar(8000,3.2)');assert page.locator('[data-diagnostic=voltage]').get_attribute('data-solar')=='hidden'
    page.evaluate('changeSolar(24000,3.2);demoCard._solarEvidence.samples=[{t:Date.now()-301000,v:3.0}];demoCard._update()');assert page.locator('[data-diagnostic=voltage]').get_attribute('data-solar')=='likely'
    for k in ('voltage','battery','signal_strength'):
        page.locator(f'[data-diagnostic={k}]').click();page.locator('.diag-history-svg').wait_for();assert 'Recorder' in page.locator('[data-diag-history]').inner_text();assert 'Minimum' in page.locator('[data-diag-history]').inner_text()
        for period in ('7d','month','year','24h'):
            page.locator(f'[data-diag-period="{period}"]').click();page.locator('.diag-history-svg').wait_for();assert page.locator(f'[data-diag-period="{period}"]').get_attribute('aria-pressed')=='true'
        if k=='voltage':page.screenshot(path=str(out/'preview-diagnostics.png'),scale='css')
        page.locator('[data-close-menu]').click();assert not page.locator('.menu').is_visible()
    control(page,'[data-status]').click();assert page.locator('.diag-entity').count()==15;assert page.locator('.diag-entity [data-ok=true]').count()==15;page.locator('[data-close-menu]').click()
    # Missing sensor and Recorder errors must be visible, not fabricated.
    page.evaluate("window.batteryID=demoCard._id('battery');window.savedBattery={...demoHass.states[batteryID]};demoHass.states[batteryID]={...savedBattery,state:'unavailable'};demoCard.hass={...demoHass,states:{...demoHass.states}}")
    assert page.locator('[data-diagnostic=battery]').get_attribute('data-available')=='false';assert control(page,'[data-status]').text_content().strip()=='14/15 verfügbar'
    control(page,'[data-status]').click();assert page.locator('.diag-entity [data-ok=false]').count()==1;page.locator('[data-close-menu]').click()
    page.evaluate("demoHass.states[batteryID]=savedBattery;demoCard.hass={...demoHass,callApi:async()=>{throw new Error('test failure')}}")
    page.locator('[data-diagnostic=battery]').click();page.wait_for_function("demoCard.shadowRoot.querySelector('[data-diag-history]').textContent.includes('konnte nicht geladen')");assert page.locator('.diag-history-svg').count()==0;page.locator('[data-close-menu]').click();page.evaluate('demoCard.hass=demoHass')
    # Rain-dialog regression: diagnostics must not overwrite scoped status nodes.
    if page.evaluate('demoCard._systemOpen'):page.locator('[data-system-toggle]').click()
    page.locator('[data-info=rain]').click();page.wait_for_timeout(100);a=page.locator('.rain-setup-row').first.inner_text();page.evaluate('demoCard._update()');assert page.locator('.rain-setup-row').first.inner_text()==a;page.locator('[data-close-menu]').click()
    # Four global icon sizes, feedback above tile stacking context, card clipping accounted for.
    for w,h in [(1366,768),(820,1180),(390,844),(320,640)]:
        page.set_viewport_size({'width':w,'height':h});page.wait_for_timeout(80);page.evaluate("demoCard._setIconSize('small',false)");
        for expected in ('Mittel','Groß','Maximiert','Klein'):
            page.locator('[data-icon-size-toggle=temperature]').click();overlay=page.locator('.shell>.icon-size-overlay');assert overlay.inner_text()==expected
            assert page.evaluate('''()=>{let r=demoCard.shadowRoot,box=r.querySelector('.icon-size-overlay').getBoundingClientRect(),c=r.querySelector('ha-card').getBoundingClientRect();return box.left>=c.left-1&&box.right<=c.right+1&&box.width>0}'''),(w,expected,'overlay clipping')
            assert page.evaluate("()=>new Set([...demoCard.shadowRoot.querySelectorAll('.overview .instrument-icon')].filter(e=>e.getClientRects().length).map(e=>Math.round(e.getBoundingClientRect().width))).size===1")
            if expected=='Maximiert' and w==1366:page.wait_for_timeout(300);page.locator('ha-card').screenshot(path=str(out/'preview-icon-overlay.png'),scale='css')
    page.set_viewport_size({'width':1280,'height':1000});page.evaluate("demoCard._setIconSize('medium',false);demoCard._setPreset('master');window.scrollTo(0,0)");page.wait_for_timeout(100);assert page.locator('.diag-header').is_visible();assert not page.locator('.foot [data-diagnostics]').is_visible();assert page.locator('.skymap>svg').get_attribute('viewBox').startswith('0 0 ');page.locator('ha-card').screenshot(path=str(out/'preview-master.png'),scale='css')
    assert not errors,errors;browser.close();print('V2.0.3: diagnostics, solar thresholds, scoped statuses, 10 responsive geometries, moon overlay, 16 icon interactions and master scope PASS')
