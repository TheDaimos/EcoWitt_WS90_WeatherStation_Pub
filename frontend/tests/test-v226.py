"""Focused V2.2.6 browser regression with real assets and simulated HA states."""
import argparse, functools, http.server, io, json, threading
from PIL import Image
from pathlib import Path
from playwright.sync_api import sync_playwright
from browser_support import launch

parser=argparse.ArgumentParser()
parser.add_argument('--browser',default='chromium')
parser.add_argument('--out',type=Path,required=True)
args=parser.parse_args()
F=Path(__file__).resolve().parents[1]
OUT=args.out.resolve();OUT.mkdir(parents=True,exist_ok=True)
class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*args):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Handler,directory=str(F)))
threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}'
records=[]
try:
    with sync_playwright() as pw:
        browser=launch(getattr(pw,args.browser))
        page=browser.new_page(viewport={'width':1440,'height':1000},device_scale_factor=1,reduced_motion='reduce',has_touch=True)
        page.set_default_timeout(30000)
        def click(selector):
            loc=page.locator(selector)
            if args.browser!='webkit':
                loc.click()
                return
            # WebKit touch profiles: scroll normally and verify the actual target
            # rectangle before a physical touchscreen tap; never dispatch JS clicks.
            loc.wait_for(state='visible')
            loc.evaluate("e=>e.scrollIntoView({block:'nearest',inline:'nearest'})")
            previous=None
            for attempt in range(12):
                box=loc.bounding_box()
                if box and previous and all(abs(box[k]-previous[k])<=1 for k in ('x','y','width','height')):
                    x=box['x']+box['width']/2;y=box['y']+box['height']/2
                    assert loc.evaluate("(e,p)=>{const hit=e.getRootNode().elementFromPoint(p.x,p.y);return hit===e||e.contains(hit)}",{'x':x,'y':y}),(selector,'covered',box)
                    page.touchscreen.tap(x,y)
                    return
                previous=box;page.wait_for_timeout(100)
            raise AssertionError((selector,'unstable WebKit target',previous))
        errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
        page.goto(url+'/demo.html');page.wait_for_function('window.demoCard && demoCard._glass')
        page.evaluate("""()=>{document.querySelector('.note').style.display='none';const s=demoHass.states['sensor.wetterstation_wetterzustand'];s.state='ice';s.attributes.nebenzustaende=['mist_possible','hoarfrost_possible','cold','night','wet_unknown','dark'];Object.assign(s.attributes.messwerte,{temperature:-2.4,humidity:97,dew_delta:.4,wind10:0});demoCard.hass={...demoHass,states:{...demoHass.states}};demoCard._effectsEnabled=true;demoCard._updateEffects()}""")
        assert page.evaluate("demoCard._glass.mode==='frost'"),'ice must select existing frost renderer'
        assert page.evaluate("""()=>{const r=demoCard.shadowRoot,b=r.querySelector('.aie-primary');demoHass.states['sensor.wetterstation_wetterzustand'].attributes.messwerte.humidity=96;demoCard.hass={...demoHass,states:{...demoHass.states}};return b===r.querySelector('.aie-primary')}"""),'live measurement update must preserve the weather button'
        page.evaluate("demoCard._effectsEnabled=false;demoCard._updateEffects()")
        for w,h in [(360,800),(390,844),(480,900),(768,1024),(1024,768),(1440,1000)]:
            page.set_viewport_size({'width':w,'height':h})
            page.evaluate("document.querySelector('main').style.cssText='width:100%;padding:0';demoCard._setPreset('one_pager')")
            page.wait_for_timeout(250)
            measured=[]
            for size in ['small','medium','large','maximized']:
                print('PROFILE',args.browser,w,h,size,flush=True)
                click('[data-diag-gear]')
                click('[data-aie-weather-size='+size+']')
                assert page.locator('[data-aie-weather-size='+size+']').get_attribute('aria-pressed')=='true'
                click('[data-close-menu]')
                page.wait_for_timeout(120)
                result=page.evaluate("""()=>{const r=demoCard.shadowRoot,q=s=>r.querySelector(s),box=e=>{let b=e.getBoundingClientRect();return {left:b.left,right:b.right,top:b.top,bottom:b.bottom,width:b.width,height:b.height}},card=box(q('ha-card')),main=q('.aie-primary'),brand=q('.aie-brand .title'),controls=q('.system-controls');return {card,brand:box(brand),controls:box(controls),size:q('.aie-center').dataset.weatherSize,overflow:document.documentElement.scrollWidth-innerWidth,icons:[...r.querySelectorAll('.aie-center button')].filter(e=>getComputedStyle(e).display!=='none').map(e=>({state:e.dataset.aieOpen,rank:Number(e.dataset.aieRank),label:box(e.querySelector('.name')),img:box(e.querySelector('img')),loaded:e.querySelector('img').complete&&e.querySelector('img').naturalWidth>0})),panels:[...r.querySelectorAll('.grid>.panel,.overview>.sky-panel')].map(box)}}""")
                assert result['size']==size and result['overflow']<=1,(w,size,result)
                assert result['brand']['left']>=result['card']['left']+18 and result['brand']['right']<=result['card']['right']-18,(w,size,'branding bounds',result['brand'])
                count=3 if w-36<=620 else 5 if w-36<=1050 else 7
                assert len(result['icons'])==count,(w,size,result['icons'])
                main=result['icons'][0]
                assert main['state']=='ice' and main['loaded'],result
                assert all(i['loaded'] and i['label']['bottom']<=i['img']['top']+1 for i in result['icons']),(w,size,'labels')
                assert all(i['img']['left']>=result['card']['left'] and i['img']['right']<=result['card']['right'] for i in result['icons']),(w,size,'icon bounds')
                assert all(i['img']['width']<=main['img']['width']+1 for i in result['icons']),result
                # The actual painting surface must reach the outside of the bezel,
                # while the instruments have the same gutter as their neighbours.
                geometry=page.evaluate("""()=>{const r=demoCard.shadowRoot,q=s=>r.querySelector(s),box=e=>{const b=e.getBoundingClientRect();return {left:b.left,right:b.right,top:b.top,bottom:b.bottom,width:b.width,height:b.height}},card=q('ha-card'),shell=q('.shell'),grid=q('.grid'),overview=q('.overview'),surface=q('.weather-glass'),layout=getComputedStyle(grid).display==='contents'?overview:grid;return {card:box(card),shell:box(shell),glass:box(surface),sky:box(q('.weather-sky')),frame:parseFloat(getComputedStyle(card,'::before').borderLeftWidth),gap:parseFloat(getComputedStyle(layout).columnGap),background:getComputedStyle(shell).backgroundImage,pointer:getComputedStyle(surface).pointerEvents}}""")
                assert geometry['frame']==18 and geometry['gap']==7,geometry
                assert geometry['background']!='none' and geometry['pointer']=='none',geometry
                for layer in ['shell','glass','sky']:
                    assert all(abs(geometry[layer][edge]-geometry['card'][edge])<=1 for edge in ['left','right','top','bottom']),(w,size,layer,geometry)
                rims=page.evaluate("""()=>{const c=getComputedStyle(demoCard.shadowRoot.querySelector('ha-card'));return Object.fromEntries(['left','right','top','bottom'].map(k=>[k,parseFloat(c.getPropertyValue('--rim-'+k))]))}""")
                assert rims=={'left':12,'right':6,'top':12,'bottom':10},rims
                expected=rims['left']+geometry['gap']
                assert abs(min(p['left'] for p in result['panels'])-result['card']['left']-expected)<=1,(w,size,'left gutter',geometry,result)
                assert abs(result['card']['right']-max(p['right'] for p in result['panels'])-rims['right']-geometry['gap'])<=1,(w,size,'right gutter',geometry,result)
                result['surface_geometry']=geometry
                measured.append(main['img']['width']);records.append({'viewport':[w,h],'size':size,**result})
            assert all(b>a+1 for a,b in zip(measured,measured[1:])),(w,'size stages not distinct',measured)
            if w in [390,768,1440]:page.locator('ha-card').screenshot(path=str(OUT/f'{w}-maximal.png'))
        page.set_viewport_size({'width':1024,'height':768})
        click('[data-diag-gear]');click('[data-aie-weather-size=medium]');click('[data-close-menu]')
        b=page.locator('.aie-primary img').bounding_box();page.mouse.move(b['x']+b['width']/2,b['y']+b['height']/2);page.mouse.down();page.wait_for_timeout(700);page.mouse.up()
        assert page.locator('.aie-center').get_attribute('data-weather-size')=='large'
        assert not page.locator('.menu').is_visible(),'hold must not open details'
        page.evaluate("""()=>{const old=demoCard._hass.callApi;demoCard._hass.callApi=(method,url)=>url.includes('wetterstation_wetterzustand')?Promise.resolve([[{state:'unknown',last_changed:new Date(Date.now()-95000).toISOString()},{state:'ice',last_changed:new Date(Date.now()-60000).toISOString()}]]):old(method,url)}""")
        click('.aie-primary img');assert page.locator('.menu').is_visible(),'normal tap must open details'
        page.locator('.aie-journal-gap').wait_for(state='visible')
        assert '< 1 min' in page.locator('.aie-journal-gap').locator('..').text_content()
        assert abs(page.locator('.aie-journal-gap').bounding_box()['width']-page.locator('.aie-journal-row img').first.bounding_box()['width'])<=1,'journal icon column alignment'
        click('[data-close-menu]')
        # Confirm actual stacking, not merely a CSS z-index number. Temporarily
        # enable hit testing on the glass to check the topmost element, restore
        # pointer transparency and use real clicks to open every info dialog.
        page.set_viewport_size({'width':1024,'height':768})
        page.evaluate("""()=>{const s=demoHass.states['sensor.wetterstation_wetterzustand'];s.state='fog_possible';s.attributes.nebenzustaende=[];Object.assign(s.attributes.messwerte,{temperature:5,humidity:99,dew_delta:.1,wind10:0});demoCard.hass={...demoHass,states:{...demoHass.states}};demoCard._effectsEnabled=true;demoCard._updateEffects()}""")
        for engine in ['living','classic']:
            page.evaluate("engine=>demoCard._setWeatherEngine(engine,false)",engine)
            assert page.evaluate("demoCard._glass.mode==='fog'")
            page.wait_for_timeout(200)
            page.locator('ha-card').screenshot(path=str(OUT/f'1024-fog-{engine}.png'))
            for name in ['temperature','wind_speed','rain','humidity','illuminance','pressure','astronomy']:
                selector=f'[data-info="{name}"]'
                loc=page.locator(selector).first
                loc.scroll_into_view_if_needed()
                actual=loc.evaluate("""e=>{const root=e.getRootNode(),glass=root.querySelector('.weather-glass'),b=e.getBoundingClientRect(),x=b.left+b.width/2,y=b.top+b.height/2,prior=glass.style.pointerEvents;try{glass.style.pointerEvents='auto';const above=root.elementFromPoint(x,y)===glass;glass.style.pointerEvents='none';const hit=root.elementFromPoint(x,y);return {above,clickable:hit===e||e.contains(hit),info:getComputedStyle(e).zIndex,glass:getComputedStyle(glass).zIndex}}finally{glass.style.pointerEvents=prior}}""")
                assert actual['above'] and actual['clickable'] and int(actual['info'])<int(actual['glass']),(engine,name,actual)
                click(selector);assert page.locator('.menu').is_visible(),(engine,name,'no info dialog')
                click('[data-close-menu]')
        page.evaluate("demoCard._effectsEnabled=false;demoCard._updateEffects()")
        page.locator('ha-card').screenshot(path=str(OUT/'1024-effects-off.png'))
        # Compare actual pixels against the unmasked ORIGINAL and against the
        # exact same surface without a bezel. No renderer or artwork changes.
        card=page.locator('ha-card')
        page.evaluate("demoCard._glass.pause?.(true);demoCard._stopAdaptive();demoCard._stopSkyResize();clearInterval(demoCard._effectsTimer)")
        normal=Image.open(io.BytesIO(card.screenshot())).convert('RGB')
        page.evaluate("""()=>{const st=document.createElement('style');st.id='rim-pixel-probe';st.textContent='ha-card::before{clip-path:none!important}';demoCard.shadowRoot.append(st)}""")
        original=Image.open(io.BytesIO(card.screenshot())).convert('RGB')
        page.evaluate("demoCard.shadowRoot.querySelector('#rim-pixel-probe').textContent='ha-card::before{visibility:hidden!important}'")
        bare=Image.open(io.BytesIO(card.screenshot())).convert('RGB')
        page.evaluate("demoCard.shadowRoot.querySelector('#rim-pixel-probe').remove()")
        assert normal.size==original.size==bare.size
        w,h=normal.size
        delta=lambda a,b:sum(abs(x-y) for x,y in zip(a,b))
        # Sample only straight runs, avoiding corners and instrument content.
        for side,points in [('left',[(14,y) for y in range(60,h-60,25)]),('right',[(w-10,y) for y in range(60,h-60,25)]),('top',[(x,14) for x in range(60,w-60,25)]),('bottom',[(x,h-14) for x in range(60,w-60,25)])]:
            assert all(delta(normal.getpixel(p),bare.getpixel(p))<=6 for p in points),(side,'inner backing still opaque')
            assert any(delta(original.getpixel(p),bare.getpixel(p))>15 for p in points),(side,'probe failed to sample original backing')
        for side,points in [('left',[(5,y) for y in range(60,h-60,25)]),('right',[(w-3,y) for y in range(60,h-60,25)]),('top',[(x,5) for x in range(60,w-60,25)]),('bottom',[(x,h-4) for x in range(60,w-60,25)])]:
            assert all(delta(normal.getpixel(p),original.getpixel(p))<=6 for p in points),(side,'metal changed')
        normal.save(OUT/'1024-bezel-trimmed.png')
        original.save(OUT/'1024-bezel-original-backing.png')
        print('PASS: actual inner-backing pixels transparent on all four sides; outer metal pixels preserved',flush=True)
        page.reload();page.wait_for_function('window.demoCard && demoCard._glass')
        assert page.locator('.aie-center').get_attribute('data-weather-size')=='large','persisted independent icon size'
        page.goto(url+'/demo-standalone.html');page.wait_for_function('window.demoCard && demoCard._glass')
        click('[data-diag-gear]');click('[data-aie-weather-size=small]');click('[data-close-menu]')
        assert page.locator('.aie-center').get_attribute('data-weather-size')=='small'
        assert not errors,errors
        browser.close()
finally:
    server.shutdown();server.server_close()
(OUT/'measurements.json').write_text(json.dumps({'browser':args.browser,'profiles':records,'real_devices_tested':False},indent=2)+'\n',encoding='utf-8')
print('PASS: 24 responsive size combinations, real HTTP modules, long press, tap, persistence, frost assignment, full-bleed surface, matching tile gutters, 14 actual info interactions below glass and standalone demo',args.browser)
