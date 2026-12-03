from pathlib import Path
import sys
from playwright.sync_api import sync_playwright
p=Path(__file__).resolve().parents[1];out=Path(sys.argv[1]) if len(sys.argv)>1 else p/'previews';out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox']);page=browser.new_page(viewport={'width':1366,'height':768},reduced_motion='reduce');page.set_default_timeout(6000);errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.evaluate("()=>{const store=new Map();Object.defineProperty(window,'localStorage',{value:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,String(v))},configurable:true});Object.defineProperty(navigator,'clipboard',{value:{writeText:async t=>{window.copied=t}},configurable:true})}")
    page.set_content((p/'demo-standalone.html').read_text());page.wait_for_function("window.demoCard && demoCard.shadowRoot.querySelector('[data-sky] svg')")
    page.evaluate("document.querySelector('main').style.width='100%';window.gear=demoCard.shadowRoot.querySelector('[data-diag-gear]')")
    for w,h in [(1366,768),(820,1180),(390,844),(320,640)]:
        page.set_viewport_size({'width':w,'height':h})
        for view in ['one_pager','master','clean','climate','wind','rain','astronomy','ambient']:
            page.evaluate(f"demoCard._setPreset('{view}')");page.wait_for_timeout(40)
            assert page.locator('.diag-header').is_visible();assert page.locator('[data-diag-gear]').is_visible();assert page.locator('.diag-separator:visible').count()==(2 if w>=820 else 1);assert not page.locator('.foot [data-diagnostics]').is_visible();assert page.locator('[data-status]').inner_text()=='15/15 verfügbar'
            assert page.evaluate('demoCard.shadowRoot.querySelector("[data-diag-gear]")===gear&&gear.querySelector("img").naturalWidth===256')
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),(w,view,'overflow')
            assert page.evaluate('''()=>{let r=demoCard.shadowRoot,b=r.querySelector('ha-card').getBoundingClientRect();return [...r.querySelectorAll('.diag-header button,.diag-separator,[data-status]')].filter(e=>e.getClientRects().length).every(e=>{let a=e.getBoundingClientRect();return a.left>=b.left-1&&a.right<=b.right+1&&a.width>0})}'''),(w,view,'header clip')
            page.locator('[data-diag-gear]').click();assert not page.locator('.menu').is_visible()
        print('all eight views',w,h,'PASS',flush=True)
        page.evaluate("demoCard._setPreset('one_pager');window.scrollTo(0,0)")
        page.locator('[data-status]').click();assert page.locator('.diag-entity').count()==15
        row=page.locator('.diag-entity').first;title=row.locator('.diag-entity-title');copy=row.locator('.diag-copy');date=row.locator('.diag-updated');rects=[x.bounding_box() for x in [title,copy,date]]
        if w>=820:assert max(x['y']+x['height']/2 for x in rects)-min(x['y']+x['height']/2 for x in rects)<2,(w,rects)
        else:assert rects[0]['y']<rects[1]['y']<rects[2]['y'],(w,rects)
        assert row.locator('.diag-updated-prefix').is_visible()==(w==1366 or w<570)
        copy.click();assert page.evaluate('window.copied')=='sensor.demo_temperature';assert copy.get_attribute('data-copy-state')=='ok';assert copy.locator('.diag-copy-feedback').inner_text()=='Kopiert'
        page.evaluate("demoHass.states[demoCard._id('temperature')].last_updated=new Date(Date.now()+3600000).toISOString();demoCard._update()");assert copy.get_attribute('data-copy-state')=='ok';page.screenshot(path=str(out/f'preview-availability-{w}.png'))
        # sticky title at the bottom of the scrollable table
        page.evaluate('demoCard.shadowRoot.querySelector(".menubox").scrollTop=9999');assert page.locator('[data-close-menu]').is_visible();assert page.locator('[data-close-menu]').bounding_box()['y']>=0
        page.locator('[data-close-menu]').click();page.locator('[data-diagnostic=voltage]').click();page.locator('.diag-history-svg').wait_for();page.locator('[data-close-menu]').click()
        page.locator('ha-card').screenshot(path=str(out/f'preview-onepager-{w}.png'))
    page.set_viewport_size({'width':1280,'height':1000});page.evaluate("demoCard._setPreset('master');window.scrollTo(0,0)");page.locator('ha-card').screenshot(path=str(out/'preview-master.png'))
    assert not errors,errors;browser.close();print('V2.0.4 global header, reserved gear, dividers, responsive availability, exact copy and live refresh PASS')
