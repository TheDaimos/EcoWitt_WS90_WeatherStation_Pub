"""Actual file:// artifact in both engines: approved About, real settings entry, legal and local assets."""
import json,sys,shutil
from pathlib import Path
from playwright.sync_api import sync_playwright
R=Path(__file__).resolve().parents[1];f=R/'frontend/demo-standalone.html';out=R/'deliveries/V3.6.12/qa';sys.path.insert(0,str(R/'frontend/tests'))
from browser_support import launch
from v350_support import check_dashboard_tips
results=[]
out.mkdir(parents=True,exist_ok=True)
# Preserve the exact generated demo separately from test results, including on failure.
shutil.copy2(f,out/'Weather-Station-Premium-V3.6.12-DEV-Demo.html')
with sync_playwright() as pw:
    for name in ('chromium','webkit'):
        b=launch(getattr(pw,name));p=b.new_page(viewport={'width':1024,'height':900},has_touch=True,reduced_motion='reduce');errors=[];external=[]
        p.on('pageerror',lambda e:errors.append(str(e)));p.on('request',lambda r:external.append(r.url) if r.url.startswith(('http://','https://')) else None)
        p.route('http://**/*',lambda route:route.abort());p.route('https://**/*',lambda route:route.abort())
        p.goto(f.as_uri(),wait_until='domcontentloaded',timeout=60000);p.wait_for_function("window.nativeDemo?.status().ready&&demoCard.frontendVersion==='3.6.12 DEV'",timeout=60000);p.wait_for_load_state('load',timeout=60000)
        c=p.locator('weather-station-premium');c.screenshot(path=str(out/('standalone-'+name+'.png')))
        # Dismiss the actual first-run welcome dialog through its visible close control.
        welcome=c.locator('.menu[data-aie-dialog=configuration]')
        if welcome.is_visible():
            welcome.locator('[data-close-menu]').tap()
            welcome.wait_for(state='hidden')
        # Demo starts with the drawer collapsed; open its real toggle before using gear.
        gear=c.locator('[data-diag-gear]')
        if not gear.is_visible():c.locator('[data-system-toggle]').tap()
        gear.scroll_into_view_if_needed();gear.tap();c.locator('[data-aie-tab=about]').tap()
        dialog=c.locator('.menu');frame=dialog.frame_locator('[data-wsp-project-hub]')
        frame.locator('[data-project=wsp]').wait_for();assert frame.locator('[data-project]').count()==6
        assert frame.locator('.ck-logo').get_attribute('src').startswith('data:image/webp;base64,')
        assert frame.locator('.ck-logo').evaluate('(el)=>el.decode().then(()=>el.naturalWidth===384)')
        assert frame.locator('.logo-wsp').get_attribute('src').startswith('data:image/png;base64,')
        assert frame.locator('.logo-wsp').evaluate('(el)=>el.decode().then(()=>el.naturalWidth===512)')
        assert dialog.locator('#wsp-about-nav').evaluate("(n)=>{const a=[...n.querySelectorAll('button,a')],r=n.getBoundingClientRect();return a.every(e=>{const s=getComputedStyle(e),b=e.getBoundingClientRect();return s.backgroundImage==='none'&&s.boxShadow==='none'&&parseFloat(s.borderTopWidth)===0&&b.left>=r.left-1&&b.right<=r.right+1&&b.top>=r.top-1&&b.bottom<=r.bottom+1})&&n.scrollWidth<=n.clientWidth+1&&n.querySelector('.wsp-nav-info img').getBoundingClientRect().width>=32&&n.querySelector('[data-close-menu] img').getBoundingClientRect().width===38}")
        assert dialog.locator('.menubox').evaluate("(el)=>{const s=getComputedStyle(el);return parseFloat(s.borderTopWidth)===0&&s.backgroundImage==='none'}")
        dialog.screenshot(path=str(out/('standalone-about-'+name+'.png')))
        check_dashboard_tips(p,frame,1024,lambda:dialog.screenshot(path=str(out/('standalone-dashboard-tips-'+name+'.png'))))
        dialog.locator('[data-aie-hub-jump=projects]').tap()
        p.wait_for_function("(()=>{const f=demoCard.shadowRoot.querySelector('[data-wsp-project-hub]'),d=f.contentDocument,s=d.scrollingElement,t=d.getElementById('projects'),r=t.getBoundingClientRect(),pad=parseFloat(d.defaultView.getComputedStyle(s).scrollPaddingTop)||0,want=Math.max(0,Math.min(s.scrollHeight-s.clientHeight,s.scrollTop+r.top-pad));return Math.abs(s.scrollTop-want)<=3&&r.top<f.clientHeight&&r.bottom>0})()",timeout=10000)
        dialog.locator('[data-aie-hub-jump=contact]').tap()
        p.wait_for_function("(()=>{const f=demoCard.shadowRoot.querySelector('[data-wsp-project-hub]');const r=f.contentDocument.getElementById('contact').getBoundingClientRect();return r.top>=-1&&r.bottom<=f.clientHeight+1})()",timeout=10000)
        dialog.locator('[data-aie-tab=license]').tap()
        assert 'Der ursprüngliche Urheber muss' in dialog.locator('.wsp-legal').inner_text()
        assert '3.6.12 DEV' in dialog.locator('.wsp-about-version').inner_text()
        dialog.locator('.wsp-license-details summary').tap();assert dialog.locator('[data-wsp-license-text] h4').count()==7 and dialog.locator('[data-wsp-license-text]').is_visible()
        dialog.locator('.me-back').tap();assert dialog.get_attribute('data-aie-dialog')=='about'
        dialog.locator('[data-close-menu]').tap()
        assert not errors,errors;assert not external,external
        results.append({'passed':True,'browser':name,'bytes':f.stat().st_size,'about_interaction':True,'project_hub_interaction':True,'external_requests':external});b.close()
(out/'standalone.json').write_text(json.dumps(results,indent=2)+'\n');print('PASS standalone Chromium/WebKit, actual About and six-project Hub, offline request guard')
