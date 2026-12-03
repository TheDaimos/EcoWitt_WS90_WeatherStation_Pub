"""V2.2.3 actual Chromium/WebKit CI and responsive checks; simulated HA only."""
import argparse,json,sys
from pathlib import Path
from playwright.sync_api import sync_playwright
from browser_support import launch

parser=argparse.ArgumentParser();parser.add_argument('--browser',default='chromium');parser.add_argument('--out',type=Path,required=True)
args=parser.parse_args();F=Path(__file__).resolve().parents[1];OUT=args.out.resolve();OUT.mkdir(parents=True,exist_ok=True)
records=[];menus=[]
style_js="""el=>{const s=getComputedStyle(el);return {background:s.backgroundImage,shadow:s.boxShadow,color:s.color,weight:s.fontWeight,spacing:s.letterSpacing,before:getComputedStyle(el,'::before').backgroundImage,after:getComputedStyle(el,'::after').backgroundImage,outline:s.outlineStyle,opacity:s.opacity}}"""
profiles=[('phone-small',320,640,0),('android-360',360,800,0),('iphone-390',390,844,0),('android-414',414,896,0),('small-tablet',480,900,0),('ipad-portrait',820,1180,56),('ipad-1024',1024,768,56),('ipad-sidebar',1024,768,256),('ipad-landscape',1180,820,56),('desktop',1440,900,256)]
with sync_playwright() as pw:
    browser=launch(getattr(pw,args.browser));page=browser.new_page(viewport={'width':1180,'height':820},device_scale_factor=2,reduced_motion='reduce',has_touch=True)
    page.set_default_timeout(12000);errors=[];page.on('pageerror',lambda error:errors.append(str(error)))
    page.add_init_script('Date.now=()=>1796328000000')
    page.goto((F/'demo-standalone.html').as_uri());page.wait_for_function('window.demoCard && demoCard._glass')
    page.evaluate("document.querySelector('.note').style.display='none';demoHass.states[demoCard._id('signal_strength')].state='-102';demoCard.hass={...demoHass,states:{...demoHass.states}};demoCard._effectsEnabled=false;demoCard._updateEffects()")
    for name,w,h,sidebar in profiles:
        page.set_viewport_size({'width':w,'height':h})
        page.evaluate("sidebar=>{document.body.style.display='block';document.querySelector('main').style.cssText=`width:calc(100% - ${sidebar+16}px);margin:56px 8px 0 ${sidebar+8}px;padding:0`;demoCard._setPreset('one_pager')}",sidebar)
        page.wait_for_timeout(350)
        result=page.evaluate("""()=>{let r=demoCard.shadowRoot,q=s=>r.querySelector(s),box=el=>{let b=el.getBoundingClientRect();return {x:b.x,y:b.y,width:b.width,height:b.height,right:b.right,bottom:b.bottom}},card=box(q('ha-card'));return {card,fit:q('.overview').dataset.oneFit,overflow:document.documentElement.scrollWidth-innerWidth,panels:[...r.querySelectorAll('.grid>.panel,.overview>.sky-panel')].map(e=>({...box(e),scroll:e.scrollWidth-e.clientWidth})),mini:[...r.querySelectorAll('.system-mini :is(.diag-name,.diag-value)')].map(e=>{let range=document.createRange();range.selectNodeContents(e);let b=range.getBoundingClientRect(),owner=e.closest('button').getBoundingClientRect();return {text:e.textContent,width:b.width,available:owner.width,inside:b.left>=owner.left-1&&b.right<=owner.right+1,clipped:getComputedStyle(e).overflow==='hidden'}}),title:box(q('.aie-brand .title')),controls:box(q('.system-controls')),chevron:box(q('.system-chevron img')),gear:box(q('.diag-gear img'))}}""")
        result['profile']=name;records.append(result)
        assert result['overflow']<=1,(name,result)
        assert len(result['panels'])==7
        assert all(p['right']<=result['card']['right']+1 for p in result['panels']),(name,'outside frame',result)
        assert all(not e['clipped'] and e['inside'] and e['width']<=e['available']+1 for e in result['mini']),(name,'mini clipping',result['mini'])
        assert result['title']['right']<=result['controls']['x']+1,(name,'brand/status overlap',result)
        if w-sidebar-16<480:
            for panel in result['panels']:
                left=panel['x']-result['card']['x'];right=result['card']['right']-panel['right']
                assert abs(left-right)<1 and 12<=left<=14,(name,'mobile inset',left,right)
        if w>h and w-sidebar-16>=720:
            assert result['fit']=='true' and result['card']['bottom']<=h-6,(name,'lost one-page fit',result)
        page.locator('ha-card').screenshot(path=str(OUT/f'{name}-closed.png'))
        page.locator('[data-system-toggle]').click();page.wait_for_timeout(100)
        page.evaluate('demoCard.hass={...demoHass,states:{...demoHass.states}}')
        assert page.evaluate('demoCard._systemOpen')
        page.locator('ha-card').screenshot(path=str(OUT/f'{name}-drawer.png'))
        page.locator('[data-system-toggle]').click()
        print('PASS responsive inset, mini labels and drawer:',name,flush=True)

    page.set_viewport_size({'width':1180,'height':820})
    page.evaluate("document.querySelector('main').style.cssText='width:calc(100% - 72px);margin:56px 8px 0 64px;padding:0';demoCard._setPreset('one_pager')")
    for size in ['small','medium','large','maximized']:
        page.evaluate('s=>demoCard._setIconSize(s)',size);page.wait_for_timeout(150)
        heads=page.evaluate("""()=>[...demoCard.shadowRoot.querySelectorAll('.grid>.panel')].map(p=>{let icon=p.querySelector('[data-icon-size-toggle]'),header=p.querySelector('.panel-header'),i=icon.getBoundingClientRect(),b=p.getBoundingClientRect();return {size:i.width,top:i.top-b.top,left:i.left-b.left,gap:getComputedStyle(p.querySelector('.instrument-heading')).gap}})""")
        assert len({h['size'] for h in heads})==1,(size,heads)
        assert all(h['top']>=10 and h['left']>=10 for h in heads),(size,'header too close',heads)
        records.append({'icon_size':size,'headings':heads})
    page.evaluate("demoCard._setIconSize('medium');demoCard._lunarOpen=false;demoCard._syncLunar()")
    page.wait_for_timeout(250);height=page.locator('ha-card').bounding_box()['height']
    page.locator('[data-lunar-toggle]').click()
    assert page.locator('[data-info=astronomy]').is_disabled() and not page.locator('[data-info=astronomy]').is_visible()
    assert page.evaluate("demoCard.shadowRoot.querySelector('[data-info=astronomy]').inert")
    assert abs(page.locator('ha-card').bounding_box()['height']-height)<1
    page.locator('.sky-panel').screenshot(path=str(OUT/'moon-open-info-hidden.png'))
    page.locator('[data-lunar-toggle]').click();assert page.locator('[data-info=astronomy]').is_visible() and page.locator('[data-info=astronomy]').is_enabled()

    page.locator('[data-system-toggle]').click();page.evaluate('demoCard._effectsEnabled=true;demoCard._updateEffects()')
    active=page.locator('[data-effects]').evaluate(style_js)
    reference=(F/'tests/fixtures/premium-buttons-v221.css').read_text(encoding='utf-8')
    original=page.evaluate("""({css,read})=>{let host=document.createElement('div');document.body.append(host);let root=host.attachShadow({mode:'open'});root.innerHTML='<style>'+css+'</style><div class="effect-controls"><button aria-pressed="true"><span class="platinum-label">Effekte AN</span></button></div>';let result=eval('('+read+')')(root.querySelector('button'));host.remove();return result}""",{'css':reference,'read':style_js})
    for key in ['background','shadow','color','weight','before','after']:assert active[key]==original[key],('original active changed',key,active[key],original[key])
    page.locator('[data-effects]').screenshot(path=str(OUT/'effects-active-original-face.png'))
    page.locator('[data-effects]').click();inactive=page.locator('[data-effects]').evaluate(style_js)
    assert inactive['background']!=active['background'] and inactive['before']==active['before']
    page.locator('[data-effects]').screenshot(path=str(OUT/'effects-inactive.png'))
    page.locator('[data-effects]').click();page.locator('[data-system-toggle]').click()

    def inventory(name):
        entries=page.locator('.menu :is(button,select,summary)').evaluate_all("""els=>els.map(e=>{let s=getComputedStyle(e);return {tag:e.tagName,text:e.textContent.trim().slice(0,100),close:e.hasAttribute('data-close-menu'),disabled:e.disabled||false,active:e.getAttribute('aria-pressed')==='true'||e.getAttribute('aria-current')==='true'||e.classList.contains('active'),face:s.backgroundImage,frame:getComputedStyle(e,'::before').backgroundImage,opacity:s.opacity}})""")
        assert entries,(name,'empty inventory')
        for entry in entries:
            if entry['close']:continue
            assert '212, 170, 105' in (entry['face'] if entry['tag']=='SELECT' else entry['frame']),(name,'CI missing',entry)
            if entry['active']:assert '24, 76, 129' in entry['face'],(name,'active CI missing',entry)
            if entry['disabled']:assert float(entry['opacity'])<=.42,(name,'disabled state',entry)
        menus.append({'menu':name,'controls':entries})

    page.locator('[data-diag-gear]').click()
    for tab in ['current','analysis','journal','settings','states','parameters','icons','effects','sources','preview']:
        page.locator(f'[data-aie-tab="{tab}"]').first.click();page.wait_for_timeout(150)
        inventory(tab)
        if tab=='current':
            page.locator('.menu summary').click();inventory('current-technical-expanded')
            expanded=page.locator('.menu summary').evaluate(style_js)
            assert expanded['background']==active['background'],'Expanded technical control lost active blue'
        if tab in ['settings','states','preview']:page.locator('.menubox').screenshot(path=str(OUT/f'menu-{tab}.png'))
    page.locator('[data-aie-tab=settings]').first.click()
    enabled=page.locator('[data-aie-toggle="input_boolean.wsp_aie_pause"]')
    assert enabled.get_attribute('aria-pressed')=='true';enabled.click();assert enabled.get_attribute('aria-pressed')=='false';enabled.click()
    page.keyboard.press('Tab');enabled.focus();assert enabled.evaluate("e=>getComputedStyle(e).outlineStyle")=='solid'
    page.locator('[data-aie-reset=all]').click();inventory('factory-reset-confirmation')
    page.locator('[data-close-menu]').click()
    for instrument in ['temperature','wind_speed','humidity','illuminance','pressure','astronomy','rain']:
        page.locator(f'[data-info="{instrument}"]').first.click();inventory('info-'+instrument)
        frames=page.locator('.menubox').evaluate("el=>({before:getComputedStyle(el,'::before').content,after:getComputedStyle(el,'::after').content,border:getComputedStyle(el).borderTopWidth})")
        assert frames['before'] in ['none','normal'] and frames['after'] in ['none','normal'],('duplicate contour',frames)
        assert frames['border']=='4px'
        if instrument in ['temperature','wind_speed','humidity']:page.locator('.menubox').screenshot(path=str(OUT/f'info-{instrument}.png'))
        page.locator('[data-close-menu]').click()
    page.evaluate('demoCard._openViewMenu()');inventory('views');page.locator('[data-close-menu]').click()
    page.evaluate("demoCard._openMenu('temperature')");inventory('history-periods');page.locator('[data-close-menu]').click()
    for diagnostic in ['voltage','battery','signal_strength','availability']:
        if diagnostic=='availability':page.locator('[data-system-toggle]').click()
        page.locator(f'[data-diagnostic="{diagnostic}"]').first.click();page.wait_for_timeout(150);inventory('diagnostic-'+diagnostic);page.locator('[data-close-menu]').click()
    page.locator('[data-system-toggle]').click()
    page.locator('.system-compact').screenshot(path=str(OUT/'header-controls.png'))
    page.locator('.grid>.panel[data-panel=temperature] .panel-header').screenshot(path=str(OUT/'instrument-heading.png'))
    # Actual DPR samples preserve the original transparent bitmap; no re-drawn source.
    for dpr in [1,2,3]:
        sample=browser.new_page(viewport={'width':390,'height':844},device_scale_factor=dpr,reduced_motion='reduce')
        sample.goto((F/'demo-standalone.html').as_uri());sample.wait_for_function('window.demoCard && demoCard._glass')
        sample.locator('.system-chevron').screenshot(path=str(OUT/f'chevron-dpr-{dpr}.png'));sample.close()
    page.evaluate("changeCommunication('offline')")
    assert page.evaluate('demoCard._skyEvidence.source==="astronomy" && !demoCard._skyEvidence.assessed')
    assert page.locator('[data-sky-evidence]').is_visible()
    assert 'Bewölkung unbekannt' in page.locator('[data-sky-evidence]').text_content()
    page.locator('ha-card').screenshot(path=str(OUT/'offline-astronomical-night.png'))
    page.evaluate("changeCommunication('online')")
    assert page.locator('[data-sky-evidence]').is_hidden()
    assert not errors,errors
    browser.close()
(OUT/'measurements.json').write_text(json.dumps({'browser':args.browser,'profiles':records,'menus':menus,'active_style':active,'errors':errors,'real_devices_tested':False},indent=2)+'\n',encoding='utf-8')
print('PASS: V2.2.3 source-exact blue CI, recursive menus, mini status, mobile inset, four icon sizes, lunar info exclusion and single dialog frame; '+args.browser,flush=True)
