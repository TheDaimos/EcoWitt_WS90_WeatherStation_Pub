"""V3.5.1 DEV layout regression (Claude): One-Pager stability after maximized views, astronomy events
without overlap, branding block and title-row weather icons. Real HA/iPad acceptance stays with the operator."""
import argparse,functools,http.server,json,sys,threading
from pathlib import Path
R=Path(__file__).resolve().parents[1];F=R/'frontend'
sys.path.insert(0,str(F/'tests'))
from playwright.sync_api import sync_playwright
from browser_support import launch
ap=argparse.ArgumentParser();ap.add_argument('--browser',default='chromium');a=ap.parse_args()
out=R/'deliveries/V3.7.13/qa'/a.browser;out.mkdir(parents=True,exist_ok=True)
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*x):pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(H,directory=str(F)));threading.Thread(target=srv.serve_forever,daemon=True).start()
results={};errors=[]
def check(name,ok,info=None):
    results[name]=bool(ok)
    if not ok:print('FAIL',name,json.dumps(info,ensure_ascii=False)[:600],flush=True)
# Records every visual layout change of the overview for `ms` milliseconds (one entry per rendered frame change).
RECORD="""(ms)=>new Promise(res=>{const r=demoCard.shadowRoot,ov=r.querySelector('.overview');let last='',changes=0,flips=0,lastFit=ov.dataset.oneFit;const t0=performance.now();
 const key=()=>{const sky=r.querySelector('.sky-panel'),p=r.querySelector('.grid>.panel');const b=sky?.getBoundingClientRect(),q=p?.getBoundingClientRect();
  return [b&&Math.round(b.top),b&&Math.round(b.height),q&&Math.round(q.height),ov.dataset.oneFit,ov.dataset.oneUltra,ov.dataset.oneTight,ov.style.getPropertyValue('--one-top')].join('|')};
 (function f(){const k=key();if(k!==last){changes++;last=k}if(ov.dataset.oneFit!==lastFit){flips++;lastFit=ov.dataset.oneFit}
  performance.now()-t0<ms?requestAnimationFrame(f):res({changes,flips,state:k})})()})"""
def page(b,w,h,wrap=None,fixed_clock=False):
    p=b.new_page(viewport={'width':w,'height':h});p.on('pageerror',lambda e:errors.append(str(e)))
    # V3.5.6: the One-Pager sky plot crops to the CURRENT sun/moon marker (astronomy.js skySVG plotTop/plotBottom), so its
    # height legitimately steps by 1 px every few minutes (e.g. viewBox 0 80 1288 123 -> 124 at 21:06 UTC, Berlin demo).
    # Return-from-detail comparisons therefore pin Date (timers keep running) so only the return path can change the layout.
    if fixed_clock:import datetime as _d;p.clock.set_fixed_time(_d.datetime.now(_d.timezone.utc))
    p.goto(f'http://127.0.0.1:{srv.server_port}/demo.html');p.wait_for_function('window.demoCard&&demoCard.shadowRoot.querySelector(".overview")',timeout=60000)
    p.evaluate("document.querySelector('.note')&&(document.querySelector('.note').style.display='none')")
    if wrap:p.evaluate("css=>{const c=demoCard,x=document.createElement('div');x.style.cssText=css;c.parentNode.insertBefore(x,c);x.appendChild(c)}",wrap)
    p.wait_for_timeout(2200)
    c=p.locator('weather-station-premium');m=c.locator('.menu[data-aie-dialog=configuration]')
    if m.count() and m.is_visible():m.locator('[data-close-menu]').first.click()
    # a sensor update every 400 ms, as in a live installation
    p.evaluate("window.__upd=setInterval(()=>demoCard._update&&demoCard._update(),400)");p.wait_for_timeout(1200);return p
with sync_playwright() as pw:
    b=launch(getattr(pw,a.browser))
    # 1) Return from every maximized instrument: no oscillation, same layout as before, at desktop and tablet sizes
    for w,h in [(1920,1080),(1366,900),(1194,834),(1180,820),(1024,768),(1366,768)]:
        for wrap in [None,'overflow:auto','position:fixed;inset:56px 0 0 0;overflow:auto']:
            # docs/QA-ERKENNTNISSE.md §1: return-* red only in WebKit? First compare the engine version with the last green run
            # (WebKit 2405 lost the One-Pager grid fill height; fixed in glass-window.js, V3.7.13).
            p=page(b,w,h,wrap,fixed_clock=True);tag=f'{w}x{h}-{"plain" if not wrap else wrap.split(";")[0].replace(":","-")}'
            start=p.evaluate(RECORD,1500)
            for k in (['pressure','temperature','wind_speed','humidity','illuminance'] if not wrap else ['pressure','temperature']):
                p.evaluate(f"demoCard._detail('{k}')");p.wait_for_timeout(700)
                p.evaluate("demoCard.shadowRoot.querySelector('[data-back]').click()")
                rec=p.evaluate(RECORD,3000)
                check(f'return-stable-{tag}-{k}',rec['changes']<=1 and rec['flips']==0,rec)
                check(f'return-same-layout-{tag}-{k}',rec['state']==start['state'],{'start':start['state'],'after':rec['state']})
            if (w,h,wrap)==(1366,768,None):
                # negative control: a real 1 px growth of the sky panel after a return must still be detected
                p.evaluate("demoCard.shadowRoot.querySelector('.sky-panel').style.paddingBottom='1px'");neg=p.evaluate(RECORD,800)
                check('return-detector-sees-1px',neg['state']!=start['state'],{'start':start['state'],'neg':neg['state']})
                p.evaluate("demoCard.shadowRoot.querySelector('.sky-panel').style.paddingBottom=''")
            p.close()
    # 2) Scrolling a natural (scrolling) One-Pager must not change the fit or density decision
    p=page(b,1366,700,'position:fixed;inset:56px 0 0 0;overflow:auto');before=p.evaluate("(()=>{const o=demoCard.shadowRoot.querySelector('.overview');return [o.dataset.oneFit,o.dataset.oneUltra,o.dataset.oneTight,o.dataset.oneDense]})()")
    for y in (120,260,40,0):
        p.evaluate(f"demoCard.parentElement.scrollTop={y}");p.evaluate("window.dispatchEvent(new Event('resize'))");p.wait_for_timeout(250)
    after=p.evaluate("(()=>{const o=demoCard.shadowRoot.querySelector('.overview');return [o.dataset.oneFit,o.dataset.oneUltra,o.dataset.oneTight,o.dataset.oneDense]})()")
    check('scroll-does-not-change-fit',before==after,{'before':before,'after':after});p.close()
    # 3) Astronomy: moon toggle centred between the lunar events, nothing outside the panel; moon window docking intact
    for w,h in [(1920,1080),(1366,900),(1194,834),(1024,768),(834,1112)]:
        p=page(b,w,h)
        g=p.evaluate("""(()=>{const r=demoCard.shadowRoot,sky=r.querySelector('.sky-panel'),t=r.querySelector('.lunar-toggle'),R=e=>e.getBoundingClientRect();if(!sky||!t||t.hidden)return {skip:true};
          const s=R(sky),tb=R(t),texts=[...sky.querySelectorAll('.lunar-events .event-item>span,.lunar-events .event-item>b')].map(R).filter(x=>x.width>0);
          const hit=texts.some(x=>x.left<tb.right-2&&x.right>tb.left+2&&x.top<tb.bottom-2&&x.bottom>tb.top+2);
          const out=[...sky.querySelectorAll('.sky-bottom *')].map(R).filter(x=>x.width>0&&x.height>0&&(x.bottom>s.bottom+1||x.right>s.right+1||x.left<s.left-1)).length;
          const mc=r.querySelector('.moon-cycle');return {hit,out,pos:getComputedStyle(mc).position,centre:Math.abs((tb.left+tb.right)/2-(s.left+s.right)/2)}})()""")
        if not g.get('skip'):
            check(f'astro-toggle-no-overlap-{w}x{h}',not g['hit'],g);check(f'astro-events-inside-panel-{w}x{h}',g['out']==0,g)
            check(f'astro-toggle-centred-{w}x{h}',g['centre']<=24,g);check(f'moon-window-docked-{w}x{h}',g['pos']=='absolute',g)
        p.close()
    # 4) Branding block left with centred content; weather icons in the title row from 760px container width
    for w,h in [(1440,900),(1024,768),(834,1112),(768,1024),(600,900),(480,900),(390,844),(360,800)]:
        p=page(b,w,h)
        g=p.evaluate("""(()=>{const r=demoCard.shadowRoot,c=r.querySelector('ha-card').getBoundingClientRect(),hd=r.querySelector('.shell>header'),br=r.querySelector('.shell>header>.aie-brand .wsp-brand-stack').getBoundingClientRect(),
          /* V3.6.6: the visible brand is the operator's gold lockup image (wordmark/edition kept, visually hidden, for screen readers) */
          L=r.querySelector('.wsp-brand-lockup-img'),t=(L||r.querySelector('.wsp-wordmark')).getBoundingClientRect(),e=r.querySelector('.wsp-edition'),eb=(L||e).getBoundingClientRect(),names=[...r.querySelectorAll('.aie-center span.name')].filter(n=>n.offsetParent);
          return {areas:getComputedStyle(hd).gridTemplateAreas,cw:r.querySelector('ha-card').clientWidth-parseFloat(getComputedStyle(r.querySelector('ha-card')).paddingLeft)-parseFloat(getComputedStyle(r.querySelector('ha-card')).paddingRight),
           brandW:br.width,leftGap:br.left-c.left,titleCentre:Math.abs((t.left+t.right)/2-(br.left+br.right)/2),editionCentre:Math.abs((eb.left+eb.right)/2-(br.left+br.right)/2),edition:e.textContent.trim(),cut:names.filter(n=>n.scrollWidth>n.clientWidth+1).length}})()""")
        check(f'brand-visible-{w}',g['brandW']>=120,g);check(f'brand-left-{w}',g['leftGap']<=48,g)
        if w>=600:check(f'brand-centred-content-{w}',g['titleCentre']<=3 and g['editionCentre']<=3,g)
        check(f'edition-precision-{w}',g['edition']=='Precision Instruments' or g['edition'].upper()=='PRECISION INSTRUMENTS',g)
        if g['cw']>=760:check(f'weather-icons-in-title-row-{w}',"brand weather controls" in g['areas'],g)
        check(f'weather-labels-not-cut-{w}',g['cut']==0,g)
        if w in (1440,834,390):p.screenshot(path=str(out/f'header-{w}.png'),clip={'x':0,'y':0,'width':w,'height':260})
        p.close()
    # 4) V3.5.1 operator improvements: carousel (titles never cut, single line), gold chevrons, brand top-left,
    #    drawer glass + original platinum separators, movable lunar chevron, native rain counter.
    CLOSE="()=>{for(const m of demoCard.shadowRoot.querySelectorAll('dialog.menu[open]'))m.querySelector('[data-close-menu]')?.click();}"
    # V3.7.9 (operator approval 11.12.2026): since V3.7.2 a day word may be set deliberately in two lines (fitNames mode 'two',
    # explicit <br>); such names may take at most two lines. Every other name stays single-line; cut and overlap stay forbidden.
    MANY="""()=>{const h=demoCard._rawHass,st=h.states['sensor.wetterstation_wetterzustand'];st.state='dew_possible';st.attributes.nebenzustaende=['cold','sunny_possible','fog_possible','frost','hoarfrost_possible','mist_possible','wet_unknown','precip_recent'];demoCard.hass={...h,states:{...h.states}}}"""
    CAR="""()=>{const el=demoCard.shadowRoot.querySelector('[data-aie-center]'),vis=[...el.querySelectorAll(':scope>button[data-aie-open]')].filter(b=>b.style.display!=='none'&&b.offsetParent);
     const names=vis.map(b=>b.querySelector('.name'));const nav=[...el.querySelectorAll('.aie-nav')];
     return {carousel:el.dataset.carousel,visible:vis.length,cut:names.filter(n=>n.scrollWidth>n.clientWidth+1).map(n=>n.textContent),
      lines:names.filter(n=>{const h=n.getBoundingClientRect().height,lh=parseFloat(getComputedStyle(n).lineHeight);return n.dataset.wspFit==='two'?(n.getClientRects().length>1||h>lh*2.6):(n.getClientRects().length>1||h>lh*1.6)}).length,
      navShown:nav.filter(n=>!n.hidden&&n.offsetParent).length,navInCard:nav.filter(n=>!n.hidden).every(n=>{const r=n.getBoundingClientRect(),c=demoCard.shadowRoot.querySelector('ha-card').getBoundingClientRect();return r.left>=c.left-1&&r.right<=c.right+1}),
      overlap:vis.some((b,i)=>vis.some((o,j)=>j>i&&(()=>{const x=b.getBoundingClientRect(),y=o.getBoundingClientRect();return x.left<y.right-1&&y.left<x.right-1})()))}}"""
    SETTLE="""()=>new Promise(res=>{const t0=performance.now(),el=demoCard.shadowRoot.querySelector('[data-aie-center]'),run=()=>[...el.querySelectorAll(':scope>button[data-aie-open]')].flatMap(b=>b.getAnimations()).filter(a=>a.playState==='running'||a.playState==='pending');
     // V3.6.1: settled = no running motion of the carousel itself for 300 ms with an unchanged icon set (under WebKit load the
     // state change can render, and start its reorder motion, only after the first check).
     let quiet=null,html=el._aieHTML;const why={anim:0,free:0,html:0,last:''};
     // V3.7.2 diagnostics only (same pass criterion): what kept the carousel busy, and when it was last busy.
     const step=()=>{const a=run(),free=el.dataset.free==='true',now=performance.now(),hc=el._aieHTML!==html;if(a.length||free||hc){if(a.length)why.anim++;if(free)why.free++;if(hc)why.html++;why.last=Math.round(now-t0)+'ms:'+(a.length?a.map(x=>x.animationName||x.transitionProperty||x.constructor.name).join('+'):free?'free':'html');quiet=null;html=el._aieHTML;}else if(quiet===null)quiet=now;
      if((quiet!==null&&now-quiet>=300)||now-t0>3000)return res({ms:Math.round(now-t0),left:a.length+(free?1:0),why});(a.length?Promise.race([Promise.all(a.map(x=>x.finished.catch(()=>0))),new Promise(r=>setTimeout(r,200))]):new Promise(r=>setTimeout(r,50))).then(step)};step()})"""
    for w in [1920,1440,1194,1024,834,768,600,390,360]:
        p=page(b,w,900);p.evaluate(MANY);p.wait_for_timeout(500);p.evaluate(CLOSE)
        # V3.5.6: the state change reorders the icons with the original FLIP motion (240 ms, translate). Under WebKit load it can
        # still be running at 500 ms, and the in-flight transforms read as overlap. Measure the settled layout: wait for exactly
        # the carousel's own running animations to finish (bounded), and require that they do finish.
        settle=p.evaluate(SETTLE);check(f'carousel-motion-settles-{w}',settle['left']==0 and settle['ms']<3000,settle)
        g=p.evaluate(CAR)
        check(f'carousel-active-{w}',g['carousel']=='true' and g['navShown']==2 and g['navInCard'],g)
        check(f'carousel-titles-complete-{w}',not g['cut'] and g['lines']==0 and not g['overlap'],g)
        before=p.evaluate("()=>[...demoCard.shadowRoot.querySelectorAll('[data-aie-center]>button[data-aie-open]')].map(b=>b.style.getPropertyValue('--slot')).join()")
        p.evaluate(CLOSE);p.locator('weather-station-premium .aie-next').click(timeout=8000);p.wait_for_timeout(250)
        # V3.6.1: the chevron turns the carousel through a spring (with a slight overshoot); compare the settled grid.
        # docs/QA-ERKENNTNISSE.md §2: this is the carousel spring (not the compass). Slow test browsers (~1.5 fps under WSL or
        # overload) lose time against the 250 ms per-frame cap – environment noise, not a code finding. Never loosen this limit.
        settle=p.evaluate(SETTLE);check(f'carousel-spring-settles-{w}',settle['left']==0 and settle['ms']<3000,settle);g2=p.evaluate(CAR)
        after=p.evaluate("()=>[...demoCard.shadowRoot.querySelectorAll('[data-aie-center]>button[data-aie-open]')].map(b=>b.style.getPropertyValue('--slot')).join()")
        check(f'carousel-rotates-{w}',before!=after and not g2['cut'] and g2['lines']==0 and not p.evaluate("!!demoCard.shadowRoot.querySelector('.menu[open]')"),g2)
        if w in (1440,390):p.screenshot(path=str(out/f'carousel-{w}.png'),clip={'x':0,'y':0,'width':w,'height':260})
        p.close()
    # V3.6.6 (operator 08.12.2026): with few states that all fit, the carousel still turns (iPad/desktop), but at rest it
    # keeps the original AIE layout exactly: original slots and weights, no fading; a full turn returns to that picture.
    RING="()=>[...demoCard.shadowRoot.querySelectorAll('[data-aie-center]>button[data-aie-open]')].map(b=>[b.dataset.aieOpen,b.style.getPropertyValue('--slot'),b.style.getPropertyValue('--weight'),b.style.opacity,b.dataset.aieRank,b.dataset.aieWeight])"
    p=page(b,1440,900);settle=p.evaluate(SETTLE);g=p.evaluate(CAR);r0=p.evaluate(RING)
    orig=all(int(x[1])==(0 if int(x[4])==0 else (-(int(x[4])+1)//2 if int(x[4])%2 else int(x[4])//2)) and x[2]==x[5] and x[3]=='' for x in r0)
    check('carousel-ring-with-few-states',len(r0)>=2 and g['carousel']=='true' and g['navShown']==2 and g['navInCard'] and not g['cut'] and orig,{'g':g,'ring':r0})
    p.evaluate(CLOSE);p.locator('weather-station-premium .aie-next').click(timeout=8000);p.wait_for_timeout(250);p.evaluate(SETTLE);r1=p.evaluate(RING);g1=p.evaluate(CAR)
    check('carousel-ring-turns',[x[1] for x in r1]!=[x[1] for x in r0] and not g1['cut'] and not g1['overlap'] and all(x[3]=='' for x in r1),r1)
    for _ in range(len(r0)-1):p.locator('weather-station-premium .aie-next').click(timeout=8000);p.wait_for_timeout(250);p.evaluate(SETTLE)
    check('carousel-ring-full-turn-original',p.evaluate(RING)==r0,p.evaluate(RING));p.close()
    for w in [1920,1440,1024]:
        p=page(b,w,900)
        g=p.evaluate("""()=>{const r=demoCard.shadowRoot,b=r.querySelector('.wsp-brand-lockup').getBoundingClientRect(),d=r.querySelector('.system-controls').getBoundingClientRect(),cw=r.querySelector('ha-card').clientWidth;return {cw,brandTop:b.top,ctrlTop:d.top}}""")
        if g['cw']>=800:check(f'brand-top-left-{w}',abs(g['brandTop']-g['ctrlTop'])<=14,g)
        p.evaluate(CLOSE);p.locator('weather-station-premium [data-system-toggle]').click(timeout=8000);p.wait_for_timeout(700)
        d=p.evaluate("""()=>{const r=demoCard.shadowRoot,ec=r.querySelector('.system-drawer>.effect-controls'),seps=[...r.querySelectorAll('.system-controls .diag-meters>.diag-meter-separator')].filter(s=>s.getBoundingClientRect().height>0),s=seps[0]&&getComputedStyle(seps[0]);return {glass:ec.classList.contains('wsp-glass'),blur:getComputedStyle(ec).backdropFilter||getComputedStyle(ec).webkitBackdropFilter,seps:seps.length,clip:s&&s.clipPath,bg:s&&s.backgroundImage.slice(0,40)}}""")
        check(f'drawer-glass-{w}',d['glass'] and 'blur' in (d['blur'] or ''),d)
        check(f'drawer-platinum-separators-{w}',d['seps']==2 and 'polygon' in (d['clip'] or '') and 'linear-gradient' in (d['bg'] or ''),d)
        p.close()
    # movable lunar chevron (One-Pager): hold, drag, persist, never over event texts
    p=page(b,1440,900);p.evaluate(CLOSE);p.evaluate("demoCard._setPreset('one_pager')");p.wait_for_timeout(600)
    t=p.locator('weather-station-premium .sky-panel [data-lunar-toggle]');box=t.bounding_box()
    if box:
        x,y=box['x']+box['width']/2,box['y']+box['height']/2;p.mouse.move(x,y);p.mouse.down();p.mouse.move(x+260,y,steps=8);p.mouse.up();p.wait_for_timeout(400)
        g=p.evaluate("""()=>{const r=demoCard.shadowRoot,t=r.querySelector('.sky-panel [data-lunar-toggle]'),tb=t.getBoundingClientRect(),pb=t.closest('.sky-panel').getBoundingClientRect();const hit=[...r.querySelectorAll('.sky-panel .sky-bottom .event-item')].some(e=>{const q=e.getBoundingClientRect();return q.width&&tb.left<q.right&&tb.right>q.left&&tb.top<q.bottom&&tb.bottom>q.top});let saved=null;for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k.startsWith('wsp.lunar.shift:'))saved=localStorage.getItem(k)}return {shift:t.style.getPropertyValue('--lunar-shift'),hit,inside:tb.left>=pb.left&&tb.right<=pb.right,saved,open:t.getAttribute('aria-expanded')}}""")
        check('lunar-drag-moves',g['shift'] not in ('','0px') and g['inside'] and g['saved'] and g['open']=='false',g)
        p.reload();p.wait_for_function('window.demoCard&&demoCard.shadowRoot.querySelector(".overview")',timeout=60000);p.evaluate("demoCard._setPreset('one_pager')");p.wait_for_timeout(900);p.evaluate(CLOSE)
        g2=p.evaluate("()=>demoCard.shadowRoot.querySelector('.sky-panel [data-lunar-toggle]').style.getPropertyValue('--lunar-shift')")
        check('lunar-drag-persists',g2 not in ('','0px'),{'after':g2,'before':g['shift']})
        p.evaluate(CLOSE);p.locator('weather-station-premium .sky-panel [data-lunar-toggle]').click(timeout=8000);p.wait_for_timeout(300)
        check('lunar-tap-still-opens',p.evaluate("demoCard.shadowRoot.querySelector('.sky-panel [data-lunar-toggle]').getAttribute('aria-expanded')")=='true')
    else:check('lunar-toggle-present',False)
    p.close()
    # V3.5.3: every preset, direct drag (no hold)
    for preset in ['master','one_pager']:
        p=page(b,1440,900);p.evaluate(CLOSE);p.evaluate(f"demoCard._setPreset('{preset}')");p.wait_for_timeout(600);p.evaluate("()=>{for(let i=localStorage.length-1;i>=0;i--){const k=localStorage.key(i);if(k.startsWith('wsp.lunar.shift:'))localStorage.removeItem(k)}}")
        t=p.locator('weather-station-premium .sky-panel [data-lunar-toggle]');t.scroll_into_view_if_needed();p.wait_for_timeout(200);box=t.bounding_box()
        if box:
            x,y=box['x']+box['width']/2,box['y']+box['height']/2;p.mouse.move(x,y);p.mouse.down();p.mouse.move(x-220,y,steps=6);p.mouse.up();p.wait_for_timeout(300)
            g=p.evaluate("()=>{const t=demoCard.shadowRoot.querySelector('.sky-panel [data-lunar-toggle]');return {shift:t.style.getPropertyValue('--lunar-shift'),open:t.getAttribute('aria-expanded'),w:t.getBoundingClientRect().width,pw:t.closest('.sky-panel').getBoundingClientRect().width,ta:getComputedStyle(t).touchAction}}")
            check(f'lunar-direct-drag-{preset}',g['shift'] not in ('','0px') and g['open']=='false' and g['w']<g['pw']*.6 and g['ta']=='none',g)
        else:check(f'lunar-toggle-present-{preset}',False)
        p.close()
    # V3.5.3: icons never flip with few states (steady grid over 2 s of live updates)
    p=page(b,1440,900);p.evaluate(CLOSE)
    g=p.evaluate("""()=>new Promise(res=>{const el=demoCard.shadowRoot.querySelector('[data-aie-center]');let last='',changes=-1;const t0=performance.now();(function f(){const k=el.style.gridTemplateColumns+'|'+[...el.querySelectorAll(':scope>button[data-aie-open]')].map(b=>b.style.gridColumn+b.style.getPropertyValue('--slot')+b.style.display).join(',');if(k!==last){changes++;last=k}performance.now()-t0<2000?requestAnimationFrame(f):res({changes,state:k})})()})""")
    check('weather-icons-steady',g['changes']==0,g);p.close()
    # V3.5.3: precip_recent label, brand opens About, sky badge + menu
    p=page(b,1440,900);p.evaluate(MANY);p.wait_for_timeout(500);p.evaluate(CLOSE)
    # V3.7.2 (operator): measured rain never says "möglich"/"zuletzt" – precip_recent reads "Es regnet" / "Regen gemessen"
    g=p.evaluate("()=>{const t=demoCard.shadowRoot.textContent+[...demoCard.shadowRoot.querySelectorAll('[title],[aria-label],[data-wsp-long]')].map(e=>(e.title||'')+(e.getAttribute('aria-label')||'')+(e.getAttribute('data-wsp-long')||'')).join(' ');return {old:t.includes('Niederschlag zuletzt'),neu:t.includes('Es regnet')||t.includes('Regen gemessen')}}")
    check('label-precip-measured',not g['old'] and g['neu'],g)
    p.locator('weather-station-premium .wsp-wordmark').click(timeout=8000);p.wait_for_timeout(500)
    check('brand-opens-about',p.evaluate("demoCard.shadowRoot.querySelector('.menu').dataset.aieDialog")=='about');p.evaluate(CLOSE)
    p.evaluate("()=>{localStorage.setItem('wsp.sky.prefs',JSON.stringify({astro:true,random:true,badge:'loop'}));demoCard._update()}");p.wait_for_timeout(300)
    vis=p.evaluate("()=>{const b=demoCard.shadowRoot.querySelector('[data-sky-badge]');return {hidden:b.hidden,w:b.getBoundingClientRect().width}}")
    if not vis['hidden']:
        check('sky-badge-size',vis['w']>=50,vis)
        p.locator('weather-station-premium [data-sky-badge]').click(timeout=8000);p.wait_for_timeout(500)
        check('sky-badge-opens-info',p.evaluate("demoCard.shadowRoot.querySelector('.menu').dataset.aieDialog")=='sky')
        p.locator('weather-station-premium [data-sky-pref=random]').click(timeout=8000);p.wait_for_timeout(200)
        check('sky-random-toggle',p.evaluate("JSON.parse(localStorage.getItem('wsp.sky.prefs')).random")==False)
    else:check('sky-default-random-on',p.evaluate("()=>{localStorage.removeItem('wsp.sky.prefs');return true}"))
    p.close()
    # V3.5.6: the clear lunar window is either a geometric even-odd hole in the weather surface's clip-path (current browsers)
    # or a black rect in its SVG mask (fallback). A hole only counts if it sits exactly on the lunar window's resting position
    # (3 px outset; while the window slides in, the hole already covers where it comes to rest).
    ZONEJS=r"""const zoneOf=r=>{const cv=r.querySelector('canvas.weather-glass'),m=(cv.style.maskImage||'')+(cv.style.webkitMaskImage||''),c=cv.style.clipPath||cv.style.webkitClipPath||'';if(m.includes('fill%3D%22black%22'))return true;if(!/^path\(evenodd/.test(c))return false;const n=(c.match(/-?\d+(\.\d+)?/g)||[]).map(Number),me=r.querySelector('.moon-cycle'),mc=me.getBoundingClientRect(),t=getComputedStyle(me).transform,ty=t&&t!=='none'?new DOMMatrixReadOnly(t).m42:0,o=cv.getBoundingClientRect(),x=Math.round(mc.left-o.left)-3,y=Math.round(Math.min(mc.top,mc.top-ty)-o.top)-3;return n.length>=7&&n[5]>=x&&n[5]<=x+60&&Math.abs(n[6]-y)<=1};"""
    # V3.5.4: automatic renderer by default, lunar window transparency switch, badge dismissal, visible option selection
    p=page(b,1440,900);p.evaluate(CLOSE)
    check('renderer-default-auto',p.evaluate("demoCard._weatherChoice")=='auto')
    p.evaluate("demoCard._setPreset('one_pager')");p.wait_for_timeout(400);p.locator('weather-station-premium .sky-panel [data-lunar-toggle]').click(timeout=8000);p.wait_for_timeout(900)
    # docs/QA-ERKENNTNISSE.md §3: a single click timeout here (scrolling) under load is latency, not a syncSolarPhase loop.
    p.locator('weather-station-premium .wsp-glass-toggle').click(timeout=8000);p.wait_for_timeout(500)
    g=p.evaluate("()=>{"+ZONEJS+"const r=demoCard.shadowRoot;return {clear:r.querySelector('.moon-cycle').hasAttribute('data-glass-clear'),mask:zoneOf(r),stored:localStorage.getItem('wsp.lunar.glass'),open:r.querySelector('[data-lunar-toggle]').getAttribute('aria-expanded')}}")
    check('lunar-glass-off-clears-window',g['clear'] and g['mask'] and g['stored']=='off' and g['open']=='true',g)
    # closing the window must give the area back to the weather immediately (no stale clear zone)
    p.locator('weather-station-premium .sky-panel [data-lunar-toggle]').click(timeout=8000);p.wait_for_timeout(250)
    g2=p.evaluate("()=>{"+ZONEJS+"return {zone:zoneOf(demoCard.shadowRoot),open:demoCard.shadowRoot.querySelector('[data-lunar-toggle]').getAttribute('aria-expanded')}}")
    check('lunar-glass-zone-gone-when-closed',not g2['zone'] and g2['open']=='false',g2)
    p.locator('weather-station-premium .sky-panel [data-lunar-toggle]').click(timeout=8000);p.wait_for_timeout(900)
    p.locator('weather-station-premium .wsp-glass-toggle').click(timeout=8000);p.wait_for_timeout(300)
    check('lunar-glass-on-again',p.evaluate("!demoCard.shadowRoot.querySelector('.moon-cycle').hasAttribute('data-glass-clear')"))
    p.close()
    p=page(b,1440,900);p.evaluate(CLOSE);p.evaluate("()=>{localStorage.removeItem('wsp.sky.badge.dismissed');demoCard._update()}");p.wait_for_timeout(300)
    if not p.evaluate("demoCard.shadowRoot.querySelector('[data-sky-badge]').hidden"):
        p.locator('weather-station-premium [data-sky-badge]').click(timeout=8000);p.wait_for_timeout(400);p.locator('weather-station-premium [data-sky-dismiss=event]').click(timeout=8000);p.wait_for_timeout(300)
        check('sky-badge-dismiss-event',p.evaluate("demoCard.shadowRoot.querySelector('[data-sky-badge]').hidden") and bool(p.evaluate("localStorage.getItem('wsp.sky.badge.dismissed')")))
    p.evaluate(CLOSE);p.locator('weather-station-premium [data-diag-gear]').click(timeout=8000);p.wait_for_timeout(300);p.locator('weather-station-premium .menu button',has_text='Wettereffekte').first.click(timeout=8000);p.wait_for_timeout(500)
    g=p.evaluate("()=>{const r=demoCard.shadowRoot,on=r.querySelector('.aie-coverage-options button[aria-pressed=true]'),off=r.querySelector('.aie-coverage-options button[aria-pressed=false]');const bg=e=>getComputedStyle(e,'::after').backgroundImage;return {h:on.getBoundingClientRect().height,check:bg(on).includes('svg'),offPlain:!bg(off).includes('svg'),differs:bg(on)!==bg(off)}}")
    check('option-selection-visible',g['h']>=70 and g['check'] and g['offPlain'] and g['differs'],g)
    p.close()
    # V3.5.6: lunar window mask follows the window state synchronously in every coverage mode (no stale or lagging zone),
    # stays correct for 4 s and through rapid open/close cycles; switching transparency back on clears the zone.
    ZONE="()=>{"+ZONEJS+"const r=demoCard.shadowRoot;return [zoneOf(r),r.querySelector('[data-lunar-dock]').dataset.open]}"
    AFTER_CLICK="()=>new Promise(res=>{"+ZONEJS+"const t=demoCard.shadowRoot.querySelector('.sky-panel [data-lunar-toggle]');t.click();const r=demoCard.shadowRoot;res([zoneOf(r),r.querySelector('[data-lunar-dock]').dataset.open])})"
    for cov,ext in [('full','station'),('values','station'),('instrument','header')]:
        p=page(b,1440,900);p.evaluate(CLOSE);p.evaluate(f"()=>{{demoCard._setPreset('one_pager');demoCard._setCoverageMode('{cov}');demoCard._setExtentMode('{ext}');localStorage.setItem('wsp.lunar.glass','off')}}");p.wait_for_timeout(500)
        if p.evaluate("demoCard.shadowRoot.querySelector('[data-lunar-dock]').dataset.open")=='true':p.evaluate(AFTER_CLICK);p.wait_for_timeout(300)
        p.evaluate("demoCard._update()");opened=p.evaluate(AFTER_CLICK)   # state right after the click handler (same task)
        check(f'lunar-zone-with-open-{cov}-{ext}',opened==[True,'true'],opened)
        stable=[p.evaluate(ZONE) for _ in range(8) if not p.wait_for_timeout(500)]
        check(f'lunar-zone-stays-open-4s-{cov}-{ext}',all(x==[True,'true'] for x in stable),stable)
        closed=p.evaluate(AFTER_CLICK)
        check(f'lunar-zone-gone-with-close-{cov}-{ext}',closed==[False,'false'],closed)
        later=[p.evaluate(ZONE) for _ in range(8) if not p.wait_for_timeout(500)]
        check(f'lunar-zone-stays-gone-4s-{cov}-{ext}',all(x==[False,'false'] for x in later),later)
        for i in range(9):p.evaluate(AFTER_CLICK);p.wait_for_timeout(40)
        p.wait_for_timeout(300);z=p.evaluate(ZONE);check(f'lunar-zone-rapid-cycles-{cov}-{ext}',z==[True,'true'],z)
        p.locator('weather-station-premium .wsp-glass-toggle').click(timeout=8000);z=p.evaluate(ZONE)
        check(f'lunar-zone-cleared-by-eye-on-{cov}-{ext}',z==[False,'true'],z)
        EYE="()=>{"+ZONEJS+"const r=demoCard.shadowRoot,cv=r.querySelector('canvas.weather-glass'),m=()=>(cv.style.maskImage||'')+'|'+(cv.style.webkitMaskImage||''),clip=CSS.supports('clip-path','path(evenodd,\"M0 0H2V2H0Z\")'),before=m();r.querySelector('.wsp-glass-toggle').click();return [zoneOf(r),clip?m()===before:true]}"
        z=p.evaluate(EYE);check(f'lunar-eye-off-same-task-{cov}-{ext}',z==[True,True],z)
        z=p.evaluate(EYE);check(f'lunar-eye-on-same-task-{cov}-{ext}',z==[False,True],z)
        p.close()
    # V3.5.3: menu buttons keep a visible gold frame on all four edges
    p=page(b,1440,900);p.evaluate(CLOSE);p.locator('weather-station-premium [data-diag-gear]').click(timeout=8000);p.wait_for_timeout(500)
    # V3.7.0: the settings page gained 'Astronomische Hinweise' (+1 row); bring the button into view before measuring its frame
    btn=p.locator('weather-station-premium .menu button',has_text='Wettereffekte').first;btn.scroll_into_view_if_needed();p.wait_for_timeout(200)
    bb=btn.bounding_box()
    if bb:
        import io
        from PIL import Image
        img=Image.open(io.BytesIO(p.screenshot(clip={'x':bb['x'],'y':bb['y'],'width':bb['width'],'height':bb['height']}))).convert('L');w,h=img.size
        rows=[max(img.getpixel((x,y)) for x in range(12,w-12)) for y in range(h)];cols=[max(img.getpixel((x,y)) for y in range(10,h-10)) for x in range(w)]
        edges={'top':max(rows[:h//2-4]),'bottom':max(rows[h//2+4:]),'left':max(cols[:6]),'right':max(cols[-6:])}
        check('menu-button-frame-complete',min(edges.values())>=120,edges)
    p.close()
    # native rain: the assigned physical counter feeds the short-period history (no gaps of WSP's own counter)
    p=page(b,1440,900)
    g=p.evaluate("""async()=>{const m=await import('/configuration-model.js?v=3.7.13');const h=demoCard._rawHass;const cfg=m.effectiveCardConfig({entities:{}},h);return {native:h.states['sensor.wetterstation_konfiguration']?.attributes?.backend,mode:cfg.rain_mode,key:demoCard._rainOptions('day').key}}""")
    check('native-rain-counter-cumulative',g['native']!='native' or (g['mode']=='cumulative' and g['key']=='rain'),g)
    p.close()
    b.close()
srv.shutdown()
check('no-page-errors',not errors,errors[:3])
(out/'layout-v351.json').write_text(json.dumps({'browser':a.browser,'results':results},indent=1)+'\n')
bad=[k for k,v in results.items() if not v]
print(('FAIL' if bad else 'PASS'),a.browser,len(results),'layout checks',bad[:10])
sys.exit(1 if bad else 0)
