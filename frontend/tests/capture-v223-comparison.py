"""Capture matching actual old/new views; input baseline must be the preserved V2.2.2."""
import argparse,json,sys
from pathlib import Path
from playwright.sync_api import sync_playwright
from browser_support import launch

p=argparse.ArgumentParser();p.add_argument('--baseline',type=Path,required=True);p.add_argument('--out',type=Path,required=True);p.add_argument('--browser',default='chromium');a=p.parse_args()
F=Path(__file__).resolve().parents[1];out=a.out.resolve()/a.browser;out.mkdir(parents=True,exist_ok=True);data=[]
with sync_playwright() as pw:
    browser=launch(getattr(pw,a.browser))
    for label,frontend in [('before-v222',a.baseline.resolve()),('after-v223',F)]:
        dest=out/label;dest.mkdir(exist_ok=True)
        page=browser.new_page(viewport={'width':390,'height':844},device_scale_factor=2,reduced_motion='reduce')
        page.set_default_timeout(12000);errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.add_init_script('Date.now=()=>1796328000000')
        page.goto((frontend/'demo-standalone.html').as_uri());page.wait_for_function('window.demoCard && demoCard._glass')
        page.evaluate("document.querySelector('.note').style.display='none';demoHass.states[demoCard._id('signal_strength')].state='-102';demoCard.hass={...demoHass,states:{...demoHass.states}};demoCard._effectsEnabled=false;demoCard._updateEffects();demoCard._setPreset('one_pager')")
        page.wait_for_timeout(350)
        page.locator('ha-card').screenshot(path=str(dest/'phone-layout.png'),scale='css')
        page.locator('.shell>header').screenshot(path=str(dest/'phone-header.png'),scale='css')
        heads=[]
        for size in ['small','medium','large','maximized']:
            page.evaluate('s=>demoCard._setIconSize(s)',size);page.wait_for_timeout(100)
            info=page.evaluate("""()=>{let r=demoCard.shadowRoot,p=r.querySelector('.grid>.panel'),icon=p.querySelector('[data-icon-size-toggle]'),name=p.querySelector('.name'),i=icon.getBoundingClientRect(),n=name.getBoundingClientRect(),b=p.getBoundingClientRect(),c=r.querySelector('ha-card').getBoundingClientRect();return {width:i.width,top:i.top-b.top,left:i.left-b.left,titleTop:n.top-b.top,gap:n.left-i.right,inset:b.left-c.left}}""")
            heads.append({'size':size,**info});page.locator('.grid>.panel .panel-header').first.screenshot(path=str(dest/f'heading-{size}.png'),scale='css')
        page.evaluate("demoCard._setIconSize('medium')")
        page.locator('[data-info=temperature]').click();page.locator('.menubox').screenshot(path=str(dest/'temperature-info.png'),scale='css');page.locator('[data-close-menu]').click()
        page.locator('[data-diag-gear]').click();page.locator('.menubox').screenshot(path=str(dest/'settings.png'),scale='css');page.locator('[data-close-menu]').click()
        page.locator('[data-lunar-toggle]').click();page.locator('.sky-panel').screenshot(path=str(dest/'moon-open.png'),scale='css');page.locator('[data-lunar-toggle]').click()
        page.set_viewport_size({'width':1180,'height':820});page.evaluate("document.querySelector('main').style.cssText='width:calc(100% - 72px);margin:56px 8px 0 64px;padding:0';demoCard._syncAdaptive()")
        page.wait_for_timeout(300);page.locator('[data-system-toggle]').click();page.evaluate('demoCard._effectsEnabled=true;demoCard._updateEffects()')
        page.locator('.system-drawer').screenshot(path=str(dest/'drawer-active.png'),scale='css');page.locator('[data-effects]').screenshot(path=str(dest/'effects-active.png'),scale='css')
        page.locator('[data-effects]').click();page.locator('[data-effects]').screenshot(path=str(dest/'effects-inactive.png'),scale='css')
        assert not errors,errors
        data.append({'phase':label,'heads':heads,'errors':errors});page.close();print('Captured paired views:',a.browser,label,flush=True)
    browser.close()
before,after=data
for previous,current in zip(before['heads'],after['heads']):
    assert previous['width']==current['width'] and abs(previous['gap']-current['gap'])<.1,(previous,current)
    current['change']={'top':round(current['top']-previous['top'],2),'left':round(current['left']-previous['left'],2)}
    assert 4<=current['change']['top']<=6 and 4<=current['change']['left']<=6,(previous,current)
(out/'measurements.json').write_text(json.dumps(data,indent=2)+'\n',encoding='utf-8')
print(json.dumps(after['heads'],indent=2),flush=True)
