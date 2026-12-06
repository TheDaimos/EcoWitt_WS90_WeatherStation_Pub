"""Actual file:// artifact in both engines: approved About, real settings entry, legal and local assets."""
import json,sys,shutil
from pathlib import Path
from playwright.sync_api import sync_playwright
R=Path(__file__).resolve().parents[1];f=R/'frontend/demo-standalone.html';out=R/'deliveries/V3.0.12/qa';sys.path.insert(0,str(R/'frontend/tests'))
from browser_support import launch
results=[]
out.mkdir(parents=True,exist_ok=True)
# Preserve the exact generated demo separately from test results, including on failure.
shutil.copy2(f,out/'Weather-Station-Premium-V3.0.12-DEV-Demo.html')
with sync_playwright() as pw:
    for name in ('chromium','webkit'):
        b=launch(getattr(pw,name));p=b.new_page(viewport={'width':1024,'height':900},has_touch=True,reduced_motion='reduce');errors=[];external=[]
        p.on('pageerror',lambda e:errors.append(str(e)));p.on('request',lambda r:external.append(r.url) if r.url.startswith(('http://','https://')) else None)
        p.route('http://**/*',lambda route:route.abort());p.route('https://**/*',lambda route:route.abort())
        p.goto(f.as_uri(),wait_until='domcontentloaded',timeout=60000);p.wait_for_function("window.nativeDemo?.status().ready&&demoCard.frontendVersion==='3.0.12 DEV'",timeout=60000);p.wait_for_load_state('load',timeout=60000)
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
        dialog.screenshot(path=str(out/('standalone-about-'+name+'.png')))
        dialog.locator('[data-aie-hub-jump=projects]').tap()
        p.wait_for_function("demoCard.shadowRoot.querySelector('[data-wsp-project-hub]').contentDocument.getElementById('projects').getBoundingClientRect().top<100",timeout=10000)
        dialog.locator('[data-aie-tab=license]').tap()
        assert 'Der ursprüngliche Urheber muss' in dialog.locator('.wsp-legal').inner_text()
        assert '3.0.12 DEV' in dialog.locator('.wsp-about-version').inner_text()
        dialog.locator('.wsp-license-details summary').tap();assert dialog.locator('[data-wsp-license-text] h4').count()==7 and dialog.locator('[data-wsp-license-text]').is_visible()
        dialog.locator('.me-back').tap();assert dialog.get_attribute('data-aie-dialog')=='about'
        dialog.locator('[data-close-menu]').tap()
        assert not errors,errors;assert not external,external
        results.append({'passed':True,'browser':name,'bytes':f.stat().st_size,'about_interaction':True,'project_hub_interaction':True,'external_requests':external});b.close()
(out/'standalone.json').write_text(json.dumps(results,indent=2)+'\n');print('PASS standalone Chromium/WebKit, actual About and six-project Hub, offline request guard')
