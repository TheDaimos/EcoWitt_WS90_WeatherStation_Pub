"""V3.6.1 DEV instrument regression (Claude): compass (ice-blue light-wind tip, amber stage, GewitterRadar
spread arc with afterglow, gust flutter, real-time spring on slow frames), freely turning weather carousel with
spring and momentum, and the upward-opening lunar window in the Master preset. Real HA/iPad acceptance stays
with the operator."""
import argparse,functools,http.server,json,sys,threading
from pathlib import Path
R=Path(__file__).resolve().parents[1];F=R/'frontend'
sys.path.insert(0,str(F/'tests'))
from playwright.sync_api import sync_playwright
from browser_support import launch
ap=argparse.ArgumentParser();ap.add_argument('--browser',default='chromium');a=ap.parse_args()
out=R/'deliveries/V3.6.11/qa'/a.browser;out.mkdir(parents=True,exist_ok=True)
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*x):pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(H,directory=str(F)));threading.Thread(target=srv.serve_forever,daemon=True).start()
results={};errors=[]
def check(name,ok,info=None):
    results[name]=bool(ok)
    if not ok:print('FAIL',name,json.dumps(info,ensure_ascii=False)[:600],flush=True)
def page(b,w,h,reduced=False):
    p=b.new_page(viewport={'width':w,'height':h},reduced_motion='reduce' if reduced else 'no-preference');p.on('pageerror',lambda e:errors.append(str(e)))
    p.goto(f'http://127.0.0.1:{srv.server_port}/demo.html');p.wait_for_function('window.demoCard&&demoCard.shadowRoot.querySelector(".overview")',timeout=60000)
    p.evaluate("document.querySelector('.note')&&(document.querySelector('.note').style.display='none')")
    p.evaluate(CLOSE);return p
CLOSE="()=>{for(const m of demoCard.shadowRoot.querySelectorAll('dialog.menu[open]'))m.querySelector('[data-close-menu]')?.click();}"
# Wind in km/h, written in each entity's own unit (the demo reports m/s); every call is a fresh recorder sample.
WIND="""([d,s,g,dt=0])=>{const h=demoCard._rawHass,c=demoCard._config.entities,F={'m/s':3.6,'km/h':1,mph:1.609344,kn:1.852,kt:1.852,knots:1.852,'ft/s':1.09728};
 const t=new Date(Date.now()+dt).toISOString(),put=(k,v)=>{const st=h.states[c[k]],f=k==='wind_direction'?1:F[String(st.attributes?.unit_of_measurement||'').toLowerCase()]||1;st.state=String(k==='wind_direction'?v:v/f);st.last_updated=t;st.last_changed=t;};
 put('wind_direction',d);put('wind_speed',s);put('wind_gust',g);demoCard.hass={...h,states:{...h.states}};}"""
COMP="""()=>{const v=demoCard.shadowRoot.querySelector('#compass'),q=id=>v.querySelector('#'+id),main=q('outer-bearing-arc-group').querySelectorAll('path')[1];
 return {stage:v.dataset.stage,arc:v.dataset.arc||'',color:v.dataset.arcColor||'',spread:Number(v.dataset.spread||0),tip:Number(q('needle-ice-tip').getAttribute('opacity')),
  tipInNeedle:!!q('compass-needle').querySelector('#needle-ice-tip'),fill:q('needle-target').getAttribute('fill'),targetD:q('needle-target').getAttribute('d'),
  outer:Number(q('outer-bearing-arc-group').getAttribute('opacity')),main:Number(main.getAttribute('opacity')||0),stroke:main.getAttribute('stroke'),
  marker:Number(q('bearing-target').getAttribute('opacity')),arcRot:q('outer-bearing-arc-group').getAttribute('transform'),needle:q('compass-needle').getAttribute('transform')}}"""
ANGLE="()=>{const m=/rotate\\(([-0-9.e]+)/.exec(demoCard.shadowRoot.querySelector('#compass-needle').getAttribute('transform'));return m?Number(m[1]):NaN}"
with sync_playwright() as pw:
    b=launch(getattr(pw,a.browser))
    # --- compass stages, ice tip and original needle ---------------------------------------------------------
    p=page(b,1440,1000);p.evaluate("demoCard._setPreset('compact')");p.wait_for_timeout(400)
    orig=p.evaluate("()=>demoCard.shadowRoot.querySelector('#needle-target').getAttribute('d')")
    stages={}
    TIPLEN="()=>Number(demoCard.shadowRoot.querySelector('#ice-tip-2').getAttribute('offset'))"
    for kmh in (3,12,25,45,80,130):
        p.evaluate(WIND,[210,kmh,kmh]);p.wait_for_timeout(250);g=p.evaluate(COMP);g['len']=p.evaluate(TIPLEN);stages[kmh]=g
    check('needle-original-geometry',all(g['targetD']==orig=='M140 34 L154 124 Q156 132 146 140 L140 132 L134 140 Q124 132 126 124 Z' for g in stages.values()),orig)
    # Operator choice (variant A, 08.12.2026): clearly visible ice blue over more than half of the source half at light wind.
    check('stage-light-wind-neutral-with-ice-tip',stages[3]['stage']=='Neutral' and stages[3]['fill']=='url(#needleNeutral)' and stages[3]['tip']>=.99 and stages[3]['len']>=.55 and stages[3]['tipInNeedle'],stages[3])
    check('ice-tip-grows-with-wind',stages[12]['len']>stages[3]['len'],[stages[3]['len'],stages[12]['len']])
    check('stage-blue-no-tip',stages[25]['stage']=='Blue' and stages[25]['tip']==0,stages[25])
    check('stage-amber-39-62',stages[45]['stage']=='Amber' and stages[45]['fill']=='url(#needleAmber)',stages[45])
    check('stage-red-and-purple-unchanged',stages[80]['stage']=='Red' and stages[130]['stage']=='Purple',[stages[80]['stage'],stages[130]['stage']])
    tip=p.evaluate("()=>{const s=[...demoCard.shadowRoot.querySelectorAll('#needleIceTip stop')].map(e=>[+e.getAttribute('offset'),+e.getAttribute('stop-opacity')]);return s}")
    check('ice-tip-starts-at-tip-and-fades',tip[0][0]==0 and tip[0][1]>.8 and tip[-1][1]==0 and .5<tip[-1][0]<=.8,tip)
    leg=p.evaluate("()=>[...demoCard.shadowRoot.querySelectorAll('.legend span')].map(s=>s.textContent)")
    check('legend-shows-amber-stage',leg==['< 20','20+','39+','62+','118+ km/h'],leg)
    # Amber is skipped (never wrong) when an operator configured red below 39 km/h.
    p.evaluate("()=>{demoCard._config={...demoCard._config,compass:{...(demoCard._config.compass||{}),color_thresholds:{blue:10,red:30,purple:60}}}}")
    p.evaluate(WIND,[210,35,35]);p.wait_for_timeout(200);check('amber-respects-custom-red',p.evaluate(COMP)['stage']=='Red')
    p.close()
    # --- spread arc (GewitterRadar arcs + ring marker), afterglow ----------------------------------------------
    p=page(b,1440,1000);p.evaluate("demoCard._setPreset('compact')");p.wait_for_timeout(300)
    p.evaluate("()=>{const t=demoCard._spring.trail;t.dir.length=t.spd.length=t.gust.length=0;t.fetched=Date.now();}")
    for i,d in enumerate([200,215,190,230,205,220,195]):p.evaluate(WIND,[d,30,42,i*1000]);p.wait_for_timeout(60)
    g=p.evaluate(COMP)
    check('arc-active-in-needle-colour',g['arc']=='active' and g['outer']==1 and g['main']>.9 and g['color']=='Blue' and g['stroke']=='url(#arcBlueFade)' and g['marker']>.9,g)
    check('arc-width-is-direction-spread',20<=g['spread']<=60,g['spread'])
    rot=float(g['arcRot'].split('(')[1].split()[0]);check('arc-centred-on-mean-direction',190<=rot<=230,rot)
    p.evaluate(WIND,[210,1,2,8000]);p.wait_for_timeout(200);g=p.evaluate(COMP)
    check('afterglow-faint-after-last-gust',g['arc']=='afterglow' and 0<g['main']<=.2 and g['outer']==1,g)
    g=p.evaluate("()=>{demoCard._spring._arcs(Date.now()+31*60000);return demoCard.shadowRoot.querySelector('#outer-bearing-arc-group').getAttribute('opacity')}")
    check('afterglow-gone-after-30-min',g=='0',g)
    g=p.evaluate("()=>{demoCard._spring._arcs(Date.now()+15*60000);const v=demoCard.shadowRoot.querySelector('#outer-bearing-arc-group path:nth-child(2)');return Number(v.getAttribute('opacity'))}")
    check('afterglow-decays',0<g<.1,g)
    p.evaluate("()=>{demoCard._config={...demoCard._config,compass:{...(demoCard._config.compass||{}),spread_arc:false}}}");p.evaluate(WIND,[210,30,40,9000]);p.wait_for_timeout(200)
    check('arc-can-be-switched-off',p.evaluate(COMP)['outer']==0)
    p.close()
    # --- gust flutter and real-time spring ----------------------------------------------------------------------
    p=page(b,1440,1000);p.evaluate("demoCard._setPreset('compact')");p.evaluate(WIND,[90,20,45]);p.wait_for_timeout(2500)
    ang=p.evaluate(f"()=>new Promise(r=>{{const v=[],f={ANGLE};const t=setInterval(()=>{{v.push(f());if(v.length>=30){{clearInterval(t);r(v)}}}},60)}})")
    spread=max(ang)-min(ang);check('gust-flutter-moves-needle',0.15<spread<12 and all(abs(((x-90+540)%360)-180)<12 for x in ang),[round(spread,2),ang[:5]])
    p.evaluate(WIND,[90,20,20]);p.wait_for_timeout(2500)
    ang=p.evaluate(f"()=>new Promise(r=>{{const v=[],f={ANGLE};const t=setInterval(()=>{{v.push(f());if(v.length>=15){{clearInterval(t);r(v)}}}},60)}})")
    check('no-flutter-without-gust-gap',max(ang)-min(ang)<.05,[max(ang)-min(ang)])
    # Real time: a 180° swing settles in about the same time with 100 ms frames as with normal frames.
    SWING="""(slow)=>new Promise(res=>{const sc=demoCard._spring,raf=window.requestAnimationFrame;
     if(slow)window.requestAnimationFrame=cb=>setTimeout(()=>cb(performance.now()),100);
     sc.stop();sc._compassVisualAzimuth=0;sc._compassTargetAzimuth=0;sc._flutterX=0;const t0=performance.now();sc._animateCompassAzimuth(180,a=>sc._render(a));
     (function w(){const v=sc._compassVisualAzimuth;if(Math.abs(v-180)<2&&!sc._compassAnimationFrame||performance.now()-t0>8000){window.requestAnimationFrame=raf;return res(Math.round(performance.now()-t0));}setTimeout(w,20)})()})"""
    p.evaluate(WIND,[0,0,0]);p.wait_for_timeout(300)
    fast=p.evaluate(SWING,False);slow=p.evaluate(SWING,True)
    check('spring-real-time-on-slow-frames',slow<8000 and fast<8000 and slow<=fast*1.6+250,{'normal_ms':fast,'slow_ms':slow})
    p.close()
    p=page(b,1440,1000,reduced=True);p.evaluate("demoCard._setPreset('compact')");p.evaluate(WIND,[120,20,45]);p.wait_for_timeout(600)
    ang=p.evaluate(f"()=>new Promise(r=>{{const v=[],f={ANGLE};const t=setInterval(()=>{{v.push(f());if(v.length>=12){{clearInterval(t);r(v)}}}},60)}})")
    check('reduced-motion-no-flutter',max(ang)-min(ang)<.01 and abs(ang[0]-120)<.01,ang[:3])
    p.close()
    # --- carousel: free drag, momentum, spring onto a whole icon ------------------------------------------------
    MANY="""()=>{const h=demoCard._rawHass,st=h.states['sensor.wetterstation_wetterzustand'];st.state='dew_possible';st.attributes.nebenzustaende=['cold','sunny_possible','fog_possible','frost','hoarfrost_possible','mist_possible','wet_unknown','precip_recent'];demoCard.hass={...h,states:{...h.states}}}"""
    STATE="""()=>{const el=demoCard.shadowRoot.querySelector('[data-aie-center]'),vis=[...el.querySelectorAll(':scope>button[data-aie-open]')].filter(b=>b.style.display!=='none');
     const box=el.getBoundingClientRect();return {free:el.dataset.free||'',carousel:el.dataset.carousel,rot:demoCard._aieRotation||0,phi:el._phi,height:Math.round(box.height),
      slots:vis.map(b=>b.style.getPropertyValue('--slot')),primary:vis.filter(b=>b.classList.contains('aie-primary')).map(b=>b.dataset.aieOpen),
      x:Object.fromEntries(vis.map(b=>{const r=b.getBoundingClientRect();return [b.dataset.aieOpen,Math.round(r.left+r.width/2)]})),count:vis.length}}"""
    # weather icons load asynchronously: measure the strip only once every icon image is decoded
    IMGS="""()=>Promise.all([...demoCard.shadowRoot.querySelectorAll('[data-aie-center] img')].map(i=>i.decode().catch(()=>0))).then(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))"""
    SETTLE="""()=>new Promise(res=>{const el=demoCard.shadowRoot.querySelector('[data-aie-center]'),t0=performance.now();(function f(){if(el.dataset.free!=='true'||performance.now()-t0>4000)return res(Math.round(performance.now()-t0));setTimeout(f,30)})()})"""
    for w in (1440,820,390):
        p=page(b,w,900);p.evaluate(MANY);p.wait_for_timeout(900);p.evaluate(CLOSE);p.evaluate(IMGS)
        s0=p.evaluate(STATE)
        if s0['carousel']!='true':check(f'carousel-present-{w}',False,s0);p.close();continue
        center=p.evaluate("()=>{const b=demoCard.shadowRoot.querySelector('[data-aie-center] button.aie-primary').getBoundingClientRect();return [b.left+b.width/2,b.top+b.height/2]}")
        x,y=center;name=[k for k,v in s0['x'].items() if abs(v-x)<3]
        p.mouse.move(x,y);p.mouse.down();p.mouse.move(x-20,y,steps=2);p.mouse.move(x-40,y,steps=3)
        mid=p.evaluate(STATE)
        moved=(s0['x'][name[0]]-mid['x'].get(name[0],s0['x'][name[0]])) if name else 0
        check(f'carousel-drag-follows-finger-{w}',mid['free']=='true' and 20<=moved<=70 and abs(mid['height']-s0['height'])<=1,{'moved':moved,'mid':mid})
        p.mouse.move(x-45,y,steps=2);p.wait_for_timeout(120);p.mouse.up()
        ms=p.evaluate(SETTLE);s1=p.evaluate(STATE)
        check(f'carousel-hold-then-release-no-fling-{w}',s1['rot']==s0['rot'],[s0['rot'],s1['rot']])
        check(f'carousel-settles-on-whole-icon-{w}',ms<4000 and s1['free']=='' and float(s1['phi'] or 0)==round(float(s1['phi'] or 0)) and len(s1['primary'])==1 and all(v.lstrip('-').isdigit() for v in s1['slots']),{'ms':ms,'s1':s1})
        # The grid row height follows the centred icon (only the main state carries its subtitle): at most 1 px, as before V3.6.1.
        check(f'carousel-height-steady-{w}',abs(s1['height']-s0['height'])<=1,[s0['height'],s1['height']])
        # fling: a quick swipe keeps turning (momentum) and still ends on a whole icon
        r0=s1['rot'];p.mouse.move(x,y);p.mouse.down()
        for i in range(1,7):p.mouse.move(x-i*50,y);p.wait_for_timeout(16)
        p.mouse.up();p.evaluate(SETTLE);s2=p.evaluate(STATE)
        check(f'carousel-fling-momentum-{w}',s2['free']=='' and s2['rot']-r0>=2,{'from':r0,'to':s2['rot']})
        # every rotation shows the same number of icons (the strip never changes its slots while it turns)
        counts=set()
        for i in range(s0['count']+3):
            p.evaluate("()=>demoCard.shadowRoot.querySelector('.aie-next').click()");p.evaluate(SETTLE);counts.add(p.evaluate(STATE)['count'])
        check(f'carousel-constant-icon-count-{w}',len(counts)==1,sorted(counts))
        # keyboard
        r=p.evaluate(STATE)['rot'];p.evaluate("()=>demoCard.shadowRoot.querySelector('[data-aie-center] button.aie-primary').focus()");p.keyboard.press('ArrowRight');p.evaluate(SETTLE)
        check(f'carousel-arrow-key-{w}',p.evaluate(STATE)['rot']==r+1)
        p.close()
    p=page(b,1440,900,reduced=True);p.evaluate(MANY);p.wait_for_timeout(900);p.evaluate(CLOSE)
    r=p.evaluate(STATE)['rot'];p.evaluate("()=>demoCard.shadowRoot.querySelector('.aie-next').click()");g=p.evaluate(STATE)
    check('carousel-reduced-motion-calm-step',g['free']=='' and g['rot']==r+1,g);p.close()
    # --- lunar window in Master opens upwards --------------------------------------------------------------------
    ZONE="""()=>{const r=demoCard.shadowRoot,cv=r.querySelector('canvas.weather-glass'),c=cv.style.clipPath||cv.style.webkitClipPath||'',m=(cv.style.maskImage||'')+(cv.style.webkitMaskImage||'');
     if(m.includes('fill%3D%22black%22'))return true;if(!/^path\\(evenodd/.test(c))return false;const n=(c.match(/-?\\d+(\\.\\d+)?/g)||[]).map(Number),me=r.querySelector('.moon-cycle'),mc=me.getBoundingClientRect(),
     t=getComputedStyle(me).transform,ty=t&&t!=='none'?new DOMMatrixReadOnly(t).m42:0,o=cv.getBoundingClientRect(),x=Math.round(mc.left-o.left)-3,y=Math.round(Math.min(mc.top,mc.top-ty)-o.top)-3;return n.length>=7&&n[5]>=x&&n[5]<=x+60&&Math.abs(n[6]-y)<=1}"""
    STABLE="""()=>Promise.all([...demoCard.shadowRoot.querySelectorAll('img')].map(i=>i.decode().catch(()=>0))).then(()=>new Promise(res=>{const c=demoCard.shadowRoot.querySelector('ha-card'),t0=performance.now();let h=c.getBoundingClientRect().height,since=t0;
     (function f(){const now=performance.now(),x=c.getBoundingClientRect().height;if(x!==h){h=x;since=now;}if(now-since>=500||now-t0>5000)return res(Math.round(now-t0));setTimeout(f,50)})()}))"""
    GEO="""()=>{const r=demoCard.shadowRoot,R=e=>{const b=e.getBoundingClientRect();return {t:Math.round(b.top),b:Math.round(b.bottom),l:Math.round(b.left),r:Math.round(b.right)}};
     return {card:R(r.querySelector('ha-card')),sky:R(r.querySelector('.sky-panel')),cyc:R(r.querySelector('.moon-cycle')),tog:R(r.querySelector('.sky-panel [data-lunar-toggle]')),up:r.querySelector('.lunar-dock').hasAttribute('data-lunar-up'),open:r.querySelector('.lunar-dock').dataset.open}}"""
    for w in (1600,1024,390):
        p=page(b,w,900);p.evaluate("()=>{localStorage.setItem('wsp.lunar.glass','off')}");p.evaluate("demoCard._setPreset('master')");p.wait_for_timeout(600)
        if p.evaluate("demoCard.shadowRoot.querySelector('.lunar-dock').dataset.open")=='true':p.evaluate("demoCard.shadowRoot.querySelector('.sky-panel [data-lunar-toggle]').click()");p.wait_for_timeout(500)
        # measure on a settled card: every image decoded and the card height unchanged for 500 ms (WebKit CI loads late)
        p.evaluate(STABLE);g0=p.evaluate(GEO);p.evaluate("demoCard.shadowRoot.querySelector('.sky-panel [data-lunar-toggle]').click()");p.wait_for_timeout(600);g1=p.evaluate(GEO)
        check(f'master-lunar-opens-upwards-{w}',g1['up'] and g1['open']=='true' and g1['cyc']['b']<=g1['tog']['t'] and g1['cyc']['t']>=g1['sky']['t'],g1)
        check(f'master-lunar-height-invariant-{w}',g1['card']['b']-g1['card']['t']==g0['card']['b']-g0['card']['t'] and g1['tog']==g0['tog'],[g0,g1])
        check(f'master-lunar-clear-zone-{w}',p.evaluate(ZONE))
        p.evaluate("demoCard.shadowRoot.querySelector('.sky-panel [data-lunar-toggle]').click()");p.wait_for_timeout(600)
        check(f'master-lunar-closes-{w}',p.evaluate(GEO)['open']=='false' and not p.evaluate(ZONE))
        p.close()
    # fallback: if the window does not fit above, the original in-flow layout stays (re-checked on every sensor update and resize)
    p=page(b,1440,900);p.evaluate("demoCard._setPreset('master')");p.wait_for_timeout(500)
    p.evaluate("()=>{const s=document.createElement('style');s.textContent='.moon-cycle{min-height:2400px!important}';demoCard.shadowRoot.appendChild(s)}");p.evaluate('demoCard._update()');p.wait_for_timeout(300)
    check('master-lunar-fallback-in-flow',not p.evaluate(GEO)['up'],p.evaluate(GEO));p.close()
    # other presets keep their behaviour
    p=page(b,1440,900);p.evaluate("demoCard._setPreset('one_pager')");p.wait_for_timeout(500)
    check('one-pager-lunar-unchanged',not p.evaluate(GEO)['up']);p.close()
    # --- V3.6.13 One-Pager: wind values left / compass right, compass +25 %, climate values as large as pressure/light/rain ---
    OPW="""()=>{const r=demoCard.shadowRoot,q=s=>r.querySelector(s),b=q('.wind-module .windbody'),d=q('.wind-module .dial').getBoundingClientRect(),v=q('.wind-module .windread').getBoundingClientRect(),pan=q('.wind-module').getBoundingClientRect();
     const ref=[...r.querySelectorAll('.grid>.panel:not(.wind-module):not(.humidity-module)>.value')].filter(e=>e.offsetParent).map(e=>parseFloat(getComputedStyle(e).fontSize));
     const hum=[...r.querySelectorAll('.humidity-module .dual .reading')].filter(e=>e.offsetParent).map(e=>({fs:parseFloat(getComputedStyle(e).fontSize),over:e.scrollWidth>e.clientWidth+1||e.getBoundingClientRect().right>e.closest('.panel').getBoundingClientRect().right+1,small:!!e.querySelector('small'),text:e.textContent}));
     return {areas:getComputedStyle(b).gridTemplateAreas,size:b.dataset.size,dialMax:parseFloat(getComputedStyle(q('.wind-module .dial')).maxWidth),valuesLeft:v.right<=d.left+2,inPanel:d.right<=pan.right+1&&d.left>=pan.left-1,ref,hum,
      overflow:Math.max(0,q('.overview').scrollHeight-q('.overview').clientHeight)}}"""
    BASE_DIAL={'':{'compact':92,'premium':132,'maximized':190},'tight':{'compact':78,'premium':106,'maximized':138},'ultra':{'compact':68,'premium':90,'maximized':116},'wide':{'compact':58,'premium':78,'maximized':98}}
    for w,h in [(1440,900),(1194,834),(834,1194),(390,844)]:
        p=page(b,w,h);p.evaluate("demoCard._setPreset('one_pager')");p.wait_for_timeout(700)
        ov=p.evaluate("()=>demoCard.shadowRoot.querySelector('.overview').dataset");mode='wide' if ov.get('oneWide')=='true' else 'ultra' if ov.get('oneUltra')=='true' else 'tight' if ov.get('oneTight')=='true' else ''
        for size in ['compact','premium','maximized']:
            p.evaluate(f"()=>{{demoCard.shadowRoot.querySelector('.windbody').dataset.size='{size}'}}");p.wait_for_timeout(250);g=p.evaluate(OPW)
            check(f'one-pager-wind-values-left-{w}-{size}',g['areas']=='"values dial"' and g['valuesLeft'] and g['inPanel'],g)
            check(f'one-pager-compass-plus-25-{w}-{size}',g['dialMax']==round(BASE_DIAL[mode][size]*1.25),[mode,g['dialMax']])
        g=p.evaluate(OPW)
        check(f'one-pager-climate-values-prominent-{w}',len(g['hum'])>=2 and g['ref'] and all(x['fs']>=min(max(g['ref']),24)-0.5 and not x['over'] and x['small'] for x in g['hum']),g)
        if w==834:p.screenshot(path=str(out/'one-pager-wind-climate-834.png'))
        p.close()
    # --- V3.6.16: calm <-> wind never resizes the compass / card (the jump that rebuilt the glass), any speed or direction ---
    WSTATE="""()=>{const r=demoCard.shadowRoot,q=s=>r.querySelector(s),H=e=>Math.round(e.getBoundingClientRect().height*10)/10;return {dial:H(q('.wind-module .dial')),shell:H(q('.shell')),wrap:[...r.querySelectorAll('.wind-module .windread [data-beaufort]>span:first-child')].some(e=>e.getClientRects().length>1)}}"""
    for w,h in [(390,844),(1440,900)]:
        for preset in ['master','wind','one_pager']:
            p=page(b,w,h);p.evaluate(f"demoCard._setPreset('{preset}')");p.wait_for_timeout(500);seen=[]
            for sp,ang in [(0,250),(5,250),(34,250),(12.3,0),(0,90),(88.8,200)]:
                p.evaluate(f"()=>window.changeWind({ang},{sp},{sp})");p.wait_for_timeout(900);seen.append(p.evaluate(WSTATE))
            check(f'wind-layout-stable-{preset}-{w}',len({x['dial'] for x in seen})==1 and len({x['shell'] for x in seen})==1 and not any(x['wrap'] for x in seen),seen)
            p.close()
    # the glass keeps its droplet pattern on a small size change
    p=page(b,390,844);p.evaluate("demoCard._setPreset('master')");p.wait_for_timeout(500)
    g0=p.evaluate("()=>{const g=demoCard._glass;window.__pat=g?.pattern;return !!g}")
    if g0:
        p.evaluate("()=>{const s=document.createElement('style');s.textContent='.wind-module{padding-bottom:14px!important}';demoCard.shadowRoot.appendChild(s)}");p.wait_for_timeout(800)
        check('glass-pattern-kept-on-small-resize',p.evaluate("()=>demoCard._glass.pattern===window.__pat&&!!window.__pat"))
    p.close()
    # --- V3.6.16: detail tiles — four statistics in one row, chart gains the row; gold chevron enlarges the chart ---
    def open_detail(p,key,ready):
        # the native demo may (re)open its setup wizard after a reload: close dialogs and retry the tile tap
        for _ in range(4):
            p.evaluate(CLOSE);p.evaluate(f"()=>[...demoCard.shadowRoot.querySelectorAll('.panel [data-open={key}]')].find(b=>b.offsetParent)?.click()")
            try:p.wait_for_function(ready,timeout=6000);p.wait_for_timeout(500);return True
            except Exception:p.wait_for_timeout(500)
        diag=p.evaluate("""()=>{const r=demoCard.shadowRoot,d=r.querySelector('.detail'),pan=r.querySelector('.detail .panel');return {err:demoCard._wspSyncError||'',detail:!!d&&!d.hidden,ov:!!r.querySelector('.overview')?.hidden,
         kids:pan?[...pan.children].map(c=>[c.className,Math.round(c.getBoundingClientRect().height),getComputedStyle(c).position]):null,base:pan?._wspChartBase?.h??null,retry:pan?._wspRetry??null,
         ds:pan?{...pan.dataset}:null,btn:!!r.querySelector('.wsp-chart-size'),dialogs:[...r.querySelectorAll('dialog[open]')].length}}""")
        print('OPEN_DETAIL_FAILED',key,json.dumps(diag,ensure_ascii=False)[:1500],flush=True);return False
    DET="""()=>{const pan=demoCard.shadowRoot.querySelector('.detail .panel'),q=s=>pan.querySelector(s),R=e=>e.getBoundingClientRect(),g=q(':scope>.statgrid'),cells=g?[...g.children]:[];
     return {tall:pan.dataset.wspChart||'',panel:Math.round(R(pan).height),chart:Math.round(R(q(':scope>.chart')).height),chartTop:Math.round(R(q(':scope>.chart')).top),valTop:Math.round(R(q(':scope>.value')).top),valBottom:Math.round(R(q(':scope>.value')).bottom),
      rows:new Set(cells.map(x=>Math.round(R(x).top))).size,n:cells.length,gw:g?Math.round(R(g).width):0,gcols:g?.dataset.wspCols||'',gtc:g?getComputedStyle(g).gridTemplateColumns:'',err:demoCard._wspSyncError||'',cut:cells.some(x=>x.scrollWidth>x.clientWidth+1),btn:!!q('.wsp-chart-size'),detail:!!demoCard.shadowRoot.querySelector('.detail'),history:!!demoCard.shadowRoot.querySelector('.detail [data-history-view],.history-view')}}"""
    for w in (390,1024):
        p=page(b,w,900);p.evaluate("()=>{try{localStorage.removeItem([...Object.keys(localStorage)].find(k=>k.startsWith('wsp.detail.chart'))||'-')}catch{}}")
        if not open_detail(p,'temperature',"()=>demoCard.shadowRoot.querySelector('.detail .panel>.wsp-chart-size')"):check(f'detail-open-{w}',False);p.close();continue
        a0=p.evaluate(DET)
        # Root cause V3.6.17 (WebKit CI): the chevron lived INSIDE .chart; when history data arrives the card repaints the chart
        # (_paint: innerHTML!==html -> rewrite), which dropped the chevron until the next sensor update. In WebKit the data
        # arrived after the last update, so it never came back. Now it is the chart's sibling and survives every repaint.
        keep=p.evaluate("""async()=>{const r=demoCard.shadowRoot,lost=[];
         for(let i=0;i<2;i++){r.querySelector('.detail [data-period=temperature]').click();await new Promise(x=>setTimeout(x,1500));lost.push(!r.querySelector('.detail .panel>.wsp-chart-size'));}
         const c=r.querySelector('.detail .panel>.chart'),b=r.querySelector('.detail .panel>.wsp-chart-size'),cb=c.getBoundingClientRect(),bb=b?.getBoundingClientRect();
         return {lost,inChart:!!c.querySelector('.wsp-chart-size'),btn:!!b,inside:!!bb&&bb.left>=cb.left-8&&bb.right<=cb.right+8&&bb.top>=cb.top&&bb.bottom<=cb.bottom+2}}""")
        check(f'detail-chevron-survives-chart-repaint-{w}',not any(keep['lost']) and not keep['inChart'] and keep['btn'] and keep['inside'],keep)
        p.evaluate("""async()=>{const r=demoCard.shadowRoot;for(let n=0;n<12&&!/heute/i.test(r.querySelector('.detail [data-period-label=temperature]')?.textContent||'heute');n++){r.querySelector('.detail [data-period=temperature]').click();await new Promise(x=>setTimeout(x,800));}}""")
        p.wait_for_timeout(800);a0=p.evaluate(DET)
        check(f'detail-stats-one-row-{w}',a0['n']==4 and a0['rows']==1 and not a0['cut'],a0)
        # V3.6.19 (WebKit CI 48423956651): statistics may arrive after the last card update; the layout must follow by itself
        late=p.evaluate("""async()=>{const g=demoCard.shadowRoot.querySelector('.detail .panel>.statgrid'),html=g.innerHTML;delete g.dataset.wspCols;g.innerHTML='';
         await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));g.innerHTML=html;await new Promise(r=>setTimeout(r,300));
         return {cols:g.dataset.wspCols||'',rows:new Set([...g.children].map(x=>Math.round(x.getBoundingClientRect().top))).size}}""")
        check(f'detail-stats-follow-late-data-{w}',late['rows']==1 and (late['cols']=='row' or w!=390),late)
        check(f'detail-chart-gains-row-{w}',a0['chart']>=(225 if w==390 else 205) and a0['btn'] and not a0['tall'],a0)
        p.evaluate("()=>demoCard.shadowRoot.querySelector('.detail .wsp-chart-size').click()");p.wait_for_timeout(500);a1=p.evaluate(DET)
        check(f'detail-chart-tall-{w}',a1['tall']=='tall' and a1['detail'] and a1['chart']>a0['chart']+40 and a1['chartTop']<=a1['valTop']+6 and a1['panel']==a0['panel'],[a0,a1])
        p.reload();p.wait_for_function('window.demoCard&&demoCard.shadowRoot.querySelector(".overview")',timeout=60000);p.wait_for_timeout(800);p.evaluate(CLOSE)
        if not open_detail(p,'temperature',"()=>demoCard.shadowRoot.querySelector('.detail .panel>.wsp-chart-size')"):check(f'detail-reopen-{w}',False);p.close();continue
        check(f'detail-chart-tall-remembered-{w}',p.evaluate(DET)['tall']=='tall')
        p.evaluate("()=>demoCard.shadowRoot.querySelector('.detail .wsp-chart-size').click()");p.wait_for_timeout(400)
        check(f'detail-chart-toggles-back-{w}',p.evaluate(DET)['tall']=='' and p.evaluate(DET)['chart']==a0['chart'])
        p.wait_for_function("()=>demoCard.shadowRoot.querySelector('[data-back]')",timeout=20000);p.evaluate("()=>demoCard.shadowRoot.querySelector('[data-back]').click()");p.wait_for_function("()=>[...demoCard.shadowRoot.querySelectorAll('.panel [data-open=wind_speed]')].some(b=>b.offsetParent)",timeout=20000);p.wait_for_timeout(500)
        ok=open_detail(p,'wind_speed',"()=>demoCard.shadowRoot.querySelector('.detail .panel[data-panel^=wind]>.chart')||demoCard.shadowRoot.querySelector('.detail .wind-module')")
        check(f'detail-wind-no-chart-toggle-{w}',ok and not p.evaluate(DET)['btn'])
        if w==390:p.screenshot(path=str(out/'detail-v3616-390.png'))
        p.close()
    # --- V3.6.16: two weather states (Android video): the side icon must not flicker or flip at the ring's seam ---
    TWO="""()=>{const h=demoCard._rawHass,st=h.states['sensor.wetterstation_wetterzustand'];st.state='dew_possible';st.attributes.nebenzustaende=['dark'];demoCard.hass={...h,states:{...h.states}};}"""
    THREE="""()=>{const h=demoCard._rawHass,st=h.states['sensor.wetterstation_wetterzustand'];st.state='dew_possible';st.attributes.nebenzustaende=['dark','mist_possible'];demoCard.hass={...h,states:{...h.states}};}"""
    REC="""(dir)=>new Promise(res=>{const el=demoCard.shadowRoot.querySelector('[data-aie-center]'),out=[];const t0=performance.now();
     const f=()=>{const bs=[...el.querySelectorAll(':scope>button[data-aie-open]')].filter(b=>b.style.display!=='none');const box=el.getBoundingClientRect();
      out.push(bs.map(b=>{const r=b.getBoundingClientRect();return [b.querySelector('.name')?.textContent,Math.round(r.left+r.width/2-box.left-box.width/2),+(getComputedStyle(b).opacity)]}));
      if(performance.now()-t0<1800)requestAnimationFrame(f);else res(out)};
     demoCard.shadowRoot.querySelector(dir==='next'?'.aie-next':'.aie-prev').click();requestAnimationFrame(f);})"""
    # V3.7.0: exactly two states are shown side by side (main state larger), no carousel, no arrows
    PAIR="""()=>{const el=demoCard.shadowRoot.querySelector('[data-aie-center]'),box=el.getBoundingClientRect(),bs=[...el.querySelectorAll(':scope>button[data-aie-open]')].filter(b=>getComputedStyle(b).display!=='none');
     return {car:el.dataset.carousel||'',pair:el.dataset.pair||'',nav:[...demoCard.shadowRoot.querySelectorAll('.aie-prev,.aie-next')].map(x=>!x.hidden&&getComputedStyle(x).display!=='none'&&x.getBoundingClientRect().width>0),
      items:bs.map(b=>{const r=b.getBoundingClientRect(),i=b.querySelector('img')?.getBoundingClientRect(),n=b.querySelector('.name');return {main:b.dataset.aieRank==='0',cx:r.left+r.width/2-box.left-box.width/2,l:r.left,r:r.right,img:i?.width||0,op:+getComputedStyle(b).opacity,cut:n?n.scrollWidth>n.clientWidth+1:false,hidden:b.getAttribute('aria-hidden')}})}}"""
    for w in (390,834,1440):
        p=page(b,w,900);p.evaluate(TWO);p.wait_for_timeout(1500);p.evaluate(CLOSE);r=p.evaluate(PAIR)
        it=r['items'];main=[x for x in it if x['main']];side=[x for x in it if not x['main']]
        ok=len(it)==2 and len(main)==1 and r['pair']=='true' and r['car']!='true' and not any(r['nav'])
        if ok:
            m,sd=main[0],side[0];gap=sd['l']-m['r'];mid=(m['cx']+sd['cx'])/2
            ok=m['cx']<sd['cx'] and .55<=sd['img']/m['img']<=.85 and -2<=gap<=180 and abs(mid)<=60 and all(x['op']>.95 and not x['cut'] and x['hidden'] is None for x in it)
        check(f'two-states-pair-main-larger-{w}',ok,r)
        p.evaluate(THREE);p.wait_for_timeout(1500);r3=p.evaluate("()=>{const el=demoCard.shadowRoot.querySelector('[data-aie-center]');return [el.dataset.carousel||'',el.dataset.pair||'']}")
        p.evaluate(TWO);p.wait_for_timeout(1500);r2=p.evaluate(PAIR)
        check(f'two-states-pair-carousel-roundtrip-{w}',r3==['true',''] and r2['pair']=='true' and r2['car']!='true',[r3,r2['pair'],r2['car']])
        p.close()
    for w in (412,1024):
        p=page(b,w,900);p.evaluate(THREE);p.wait_for_timeout(1200);p.evaluate(CLOSE)
        ring=p.evaluate("()=>{const el=demoCard.shadowRoot.querySelector('[data-aie-center]');return [el.dataset.carousel,el.querySelectorAll(':scope>button[data-aie-open]').length]}")
        res=[]
        for d in ['next','next','prev']:
            fr=p.evaluate(REC,d);fades={};low={}
            for f in fr:
                for nme,x,o in f:
                    if o<.5 and not low.get(nme):fades[nme]=fades.get(nme,0)+1
                    low[nme]=o<.5
            # at rest (carousel no longer free-turning), sampled over ~0.5 s: both icons fully visible and in place
            rest=p.evaluate("""()=>new Promise(res=>{const el=demoCard.shadowRoot.querySelector('[data-aie-center]'),t0=performance.now();const wait=()=>{if(el.dataset.free!=='true'||performance.now()-t0>4000){const out=[],t1=performance.now();
              const f=()=>{out.push([...el.querySelectorAll(':scope>button[data-aie-open]')].filter(b=>b.style.display!=='none').map(b=>+getComputedStyle(b).opacity));if(performance.now()-t1<500)requestAnimationFrame(f);else res(out)};requestAnimationFrame(f);}else requestAnimationFrame(wait)};wait();})""")
            res.append({'fades':fades,'end':fr[-1],'tailmin':min((o for f in rest for o in f),default=0),'restcount':sorted({len(f) for f in rest})})
        check(f'carousel-three-states-no-edge-flicker-{w}',ring[0]=='true' and ring[1]>=3 and all(r['tailmin']>.95 and r['restcount'] and min(r['restcount'])>=2 for r in res),[ring,res])
        p.close()
    # other presets keep values right of the compass unless configured
    p=page(b,1440,900);p.evaluate("demoCard._setPreset('wind')");p.wait_for_timeout(500)
    check('wind-preset-layout-unchanged',p.evaluate("()=>getComputedStyle(demoCard.shadowRoot.querySelector('.wind-module .windbody')).gridTemplateAreas")!='"values dial"');p.close()
    # --- V3.6.6 Gläserne Instrumente: glass tiles in every preset, menu switch, persistence, off = original tiles --------
    PANELS="()=>[...demoCard.shadowRoot.querySelectorAll('section.panel,.view-hero')].filter(e=>e.offsetParent).map(e=>{const c=getComputedStyle(e);return [c.backgroundImage,c.backdropFilter||c.webkitBackdropFilter||'',c.boxShadow]})"
    GI="()=>demoCard.shadowRoot.querySelector('.shell').dataset.glassInstruments"
    p=page(b,1440,900);p.evaluate("()=>localStorage.clear()");p.reload();p.wait_for_function('window.demoCard&&demoCard.shadowRoot.querySelector(".overview")',timeout=60000);p.wait_for_timeout(1200);p.evaluate(CLOSE)
    orig=p.evaluate(PANELS);check('glass-instruments-default-off',p.evaluate(GI)=='off' and orig and all('rgba(22, 32, 50' not in x[0] for x in orig),p.evaluate(GI))
    p.evaluate("()=>demoCard.shadowRoot.querySelector('[data-diag-gear]').click()");p.wait_for_timeout(500)
    btn=p.evaluate("()=>[...demoCard.shadowRoot.querySelectorAll('[data-aie-glass-instruments]')].map(b=>[b.dataset.aieGlassInstruments,b.getAttribute('aria-pressed'),b.textContent])")
    check('glass-instruments-menu-switch',btn==[['off','true','Aus'],['on','false','An']],btn)
    p.evaluate("()=>demoCard.shadowRoot.querySelector('[data-aie-glass-instruments=on]').click()");p.wait_for_timeout(300)
    check('glass-instruments-menu-pressed',p.evaluate("()=>demoCard.shadowRoot.querySelector('[data-aie-glass-instruments=on]').getAttribute('aria-pressed')")=='true')
    p.evaluate(CLOSE);p.wait_for_timeout(300)
    for preset in ['one_pager','master','compact','clean','climate','wind','rain','astronomy','ambient']:
        p.evaluate(f"demoCard._setPreset('{preset}')");p.wait_for_timeout(450);g=p.evaluate(PANELS)
        check(f'glass-instruments-tiles-{preset}',p.evaluate(GI)=='on' and g and all('rgba(22, 32, 50, 0.46)' in x[0] and 'blur' in x[1] for x in g),g[:2])
    # the sky layer stays below the tiles and covers the whole card, so its effects run on behind them
    sky=p.evaluate("()=>{const r=demoCard.shadowRoot,s=r.querySelector('canvas.weather-sky').getBoundingClientRect(),c=r.querySelector('.shell').getBoundingClientRect();return [Math.round(s.top-c.top),Math.round(s.height-c.height),getComputedStyle(r.querySelector('canvas.weather-sky')).zIndex]}")
    check('glass-instruments-sky-spans-card',sky[0]==0 and sky[1]==0,sky)
    p.evaluate("demoCard._setPreset('one_pager')");p.wait_for_timeout(300);p.reload();p.wait_for_function('window.demoCard&&demoCard.shadowRoot.querySelector(".overview")',timeout=60000);p.wait_for_timeout(1200);p.evaluate(CLOSE)
    check('glass-instruments-persist',p.evaluate(GI)=='on')
    p.evaluate("()=>demoCard.shadowRoot.querySelector('[data-diag-gear]').click()");p.wait_for_timeout(500);p.evaluate("()=>demoCard.shadowRoot.querySelector('[data-aie-glass-instruments=off]').click()");p.evaluate(CLOSE);p.wait_for_timeout(300)
    check('glass-instruments-off-restores-original',p.evaluate(GI)=='off' and p.evaluate(PANELS)==orig,p.evaluate(PANELS)[:1])
    p.close()
    # --- V3.6.6 operator round 2: period buttons, period window, compact Master tiles, Außenklima -------------------
    p=page(b,1240,1000);p.evaluate("demoCard._setPreset('master')");p.evaluate("demoCard._setCompassSize('maximized')");p.wait_for_timeout(900)
    M=p.evaluate("""()=>{const R=demoCard.shadowRoot,h=e=>Math.round(e.getBoundingClientRect().height),ps=[...R.querySelectorAll('.grid>section.panel')];
     return {periods:[...R.querySelectorAll('.grid .period')].filter(e=>e.offsetParent).map(h),hist:[...R.querySelectorAll('.grid .wind-history-head')].map(h),
      wind:getComputedStyle(R.querySelector('.wind-module .windbody')).gridTemplateAreas,row:h(ps[0]),keys:[...R.querySelectorAll('.grid>.panel .summary .series-key')].filter(e=>e.offsetParent).length,
      name:R.querySelector('.humidity-module .panel-header .name')?.textContent,esz:!!R.querySelector('.humidity-module .panel-header .name .wsp-eszett'),
      zone:(()=>{const b=R.querySelector('[data-panel] .period, .wind-module .period'),i=b.querySelector('ha-icon'),x=b.getBoundingClientRect(),y=i.getBoundingClientRect(),c=getComputedStyle(i);return [Math.round(y.width/x.width*100),Math.round(y.height-x.height),c.backgroundImage.includes('svg')]})()}}""")
    check('period-buttons-one-height',len(set(M['periods']+M['hist']))==1 and M['periods'][0]>=32,M)
    check('period-chevron-gold-zone',M['zone'][0]>=30 and abs(M['zone'][1])<=2 and M['zone'][2],M['zone'])
    check('master-wind-values-beside-compass',"dial values" in M['wind'] or "values dial" in M['wind'],M['wind'])
    check('master-top-row-compact',M['row']<=620,M['row'])
    check('tile-line-keys-removed',M['keys']==0,M['keys'])
    check('aussenklima-keeps-eszett',M['name']=='Außenklima' and M['esz'],M)
    # tap on the chevron zone opens the choice; a tap on the label steps to the next period
    btn=p.locator('weather-station-premium .wind-module .period').first;bb=btn.bounding_box()
    lab0=p.evaluate("()=>demoCard.shadowRoot.querySelector('.wind-module .period span').textContent")
    p.mouse.click(bb['x']+bb['width']*.9,bb['y']+bb['height']/2);p.wait_for_timeout(400)
    W=p.evaluate("""()=>{const R=demoCard.shadowRoot,m=R.querySelector('.menu[open]'),box=m?.querySelector('.menubox'),ch=[...(m?.querySelectorAll('.choice')||[])].map(e=>Math.round(e.getBoundingClientRect().height)),t=m?.querySelector('.menutitle'),c=box?getComputedStyle(box):null;
     return {open:!!m,choices:ch,blur:c?(c.backdropFilter||c.webkitBackdropFilter||''):'',indent:t?parseFloat(getComputedStyle(t).paddingLeft):0,period:Math.round(R.querySelector('.wind-module .period').getBoundingClientRect().height)}}""")
    check('period-chevron-opens-choice',W['open'] and len(W['choices'])==7,W)
    check('period-window-glass-and-indent',W['open'] and 'blur' in W['blur'] and W['indent']>=16,W)
    check('period-choices-wind-button-height',W['open'] and all(abs(x-W['period'])<=1 for x in W['choices']),W)
    p.evaluate(CLOSE);p.wait_for_timeout(300);p.mouse.click(bb['x']+bb['width']*.2,bb['y']+bb['height']/2);p.wait_for_timeout(500)
    lab1=p.evaluate("()=>demoCard.shadowRoot.querySelector('.wind-module .period span').textContent")
    check('period-label-tap-steps',lab1!=lab0 and not p.evaluate("!!demoCard.shadowRoot.querySelector('.menu[open]')"),[lab0,lab1])
    # every tile chevron is the gold carousel chevron, inset from the right edge (operator 08.12.2026, 20:54)
    G=p.evaluate("""()=>{const R=demoCard.shadowRoot,s=getComputedStyle(R.querySelector('.wind-history-head>span')),i=getComputedStyle(R.querySelector('.wind-module .period>ha-icon'));return [s.backgroundImage.includes('svg'),s.fontSize,i.backgroundPositionX,s.backgroundPositionX]}""")
    check('tile-chevrons-gold-inset',G[0] and G[1]=='0px' and '24px' in G[2] and '26px' in G[3],G)
    # history view: compact gust link with the gold chevron, roomier back button
    p.evaluate("demoCard._detail('wind_speed')");p.wait_for_timeout(700)
    D=p.evaluate("""()=>{const R=demoCard.shadowRoot,h=R.querySelector('.detail .hint[data-open]'),b=R.querySelector('.detail [data-back]'),hb=h.getBoundingClientRect(),bb=b.getBoundingClientRect(),cs=getComputedStyle(b);return {w:Math.round(hb.width),h:Math.round(hb.height),chev:!!h.querySelector('.wsp-chev'),text:h.textContent,back:[Math.round(bb.height),parseFloat(cs.fontSize)],full:Math.round(R.querySelector('.detail').getBoundingClientRect().width)}}""")
    check('history-gust-link-compact',D['chev'] and D['text']=='Böen-Historie' and D['w']<=300 and D['h']>=32 and D['w']<D['full']/2,D)
    check('history-back-button-roomy',D['back'][0]>=38 and D['back'][1]<=13,D)
    p.close()
    # --- V3.6.9: humidity spectrum frame (old bronze nine-slice) fits narrow phones, also with enlarged system text -------------
    HK="(s=>'wsp.humidity.'+s+':'+(demoCard._id('humidity')||demoCard._config.title||'card'))"
    for w,frame in ((360,'bronze'),(390,'bronze'),(412,'bronze'),(360,'steel'),(390,'steel'),(412,'steel')):
        p=page(b,w,900);p.evaluate(f"()=>{{localStorage.setItem({HK}('frame'),'{frame}');demoCard._setPreset('master')}}");p.wait_for_timeout(700);p.evaluate("demoCard._update()");p.wait_for_timeout(200)
        for big in (False,True):
            if big:p.evaluate("()=>{const st=document.createElement('style');st.textContent='.humidity-module .spectrum-ticks{font-size:14px!important}.humidity-module .humidity-instrument .value{font-size:64px!important}.humidity-module .label{font-size:17px!important}';demoCard.shadowRoot.appendChild(st)}");p.wait_for_timeout(300)
            H=p.evaluate("""()=>{const R=demoCard.shadowRoot,m=R.querySelector('.humidity-module'),w=m.querySelector('.spectrum-wrap'),i=m.querySelector('.humidity-instrument'),t=m.querySelector('.spectrum-ticks'),pa=m.getBoundingClientRect(),a=w.getBoundingClientRect(),b=i.getBoundingClientRect(),c=t.getBoundingClientRect(),cs=getComputedStyle(w);
             return {fits:a.left>=b.left-.5&&a.right<=b.right+.5&&b.right<=pa.right&&c.right<=pa.right&&t.scrollWidth<=t.clientWidth+1,steel:cs.backgroundImage.includes('steel-bezel'),bronze:cs.borderImageSource.includes('data:image/webp'),frame:i.dataset.frame,h:Math.round(a.height),a:[a.left,a.right],b:[b.left,b.right],p:[pa.left,pa.right]}}""")
            check(f'humidity-frame-fits-{frame}-{w}'+('-large-text' if big else ''),H['fits'] and not H['steel'] and H['bronze'] and H['frame']==frame and 60<=H['h']<=74,H)
        p.close()
    # --- V3.6.10: tap cycles Digital → Edelstahl → Bronze → Historie; double tap on the spectrum switches the platinum marker ---
    p=page(b,1240,900);p.evaluate(f"()=>{{for(const k of ['frame','marker'])localStorage.removeItem({HK}(k));localStorage.setItem(demoCard._humidityKey(),'digital');demoCard._setPreset('master')}}");p.wait_for_timeout(600);p.evaluate("demoCard._restoreHumidity();demoCard._update()");p.wait_for_timeout(300)
    ST="()=>{const b=demoCard.shadowRoot.querySelector('.humidity-instrument');return [b.dataset.mode,b.dataset.mode==='spectrum'?b.dataset.frame:'',b.dataset.marker]}"
    inst=p.locator('weather-station-premium .humidity-instrument [data-humidity-label]').first
    seq=[p.evaluate(ST)[0]]
    for _ in range(4):
        inst.click();p.wait_for_timeout(450);x=p.evaluate(ST);seq.append(x[0] if x[0]!='spectrum' else x[1])
    # Master shows the humidity chart all the time, so "Historie" would look exactly like "Digital" there and is skipped
    check('humidity-tap-cycle-master',seq==['digital','steel','bronze','digital','steel'],seq)
    D3=p.evaluate("()=>{const m=demoCard.shadowRoot.querySelector('.humidity-module');return [...m.querySelectorAll('.dual>div')].map(d=>[d.querySelector('.label')?.innerText.trim(),d.querySelector('.reading')?.innerText.replace(/\\s+/g,'')])}")
    HV=p.evaluate("()=>demoCard.shadowRoot.querySelector('.humidity-instrument .value[data-live=humidity]').innerText.replace(/\\s+/g,'')")
    check('humidity-value-between-dew-and-spread',len(D3)==3 and D3[0][0].startswith('Taupunkt') and D3[1][1]==HV and D3[2][0] in ('Taupunktabstand','ΔT') and not p.evaluate("()=>demoCard.shadowRoot.querySelector('.humidity-instrument>.value').offsetParent"),[D3,HV])
    m0=p.evaluate(ST);wl=p.locator('weather-station-premium .humidity-instrument .spectrum-wrap');wl.scroll_into_view_if_needed();p.wait_for_timeout(150);bb=wl.bounding_box()
    p.mouse.dblclick(bb['x']+bb['width']*.4,bb['y']+bb['height']/2);p.wait_for_timeout(450);m1=p.evaluate(ST)
    check('humidity-double-tap-marker',m0[0]=='spectrum' and m0[1]=='steel' and m1[:2]==m0[:2] and m1[2]!=m0[2] and m0[2]=='lens',[m0,m1])
    MK=p.evaluate("""()=>{const R=demoCard.shadowRoot,b=R.querySelector('.humidity-instrument'),l=b.querySelector('.wsp-lens'),n=b.querySelector('.wsp-needles'),sc=b.querySelector('.wsp-scale');return {lens:getComputedStyle(l).display,needles:getComputedStyle(n).display,lsrc:l.src.startsWith('data:image/svg+xml'),nums:sc?sc.querySelectorAll('i').length:0,v:b.querySelector('.wsp-marker').dataset.v,hum:b.querySelector('.spectrum-pointer').style.getPropertyValue('--hum')}}""")
    check('humidity-platinum-markers',MK['needles']=='block' and MK['lens']=='none' and MK['lsrc'] and MK['nums']==9 and MK['v']==str(round(float(MK['hum'].rstrip('%')))),MK)
    p.reload();p.wait_for_function('window.demoCard&&demoCard.shadowRoot.querySelector(".overview")',timeout=60000);p.wait_for_timeout(1200);p.evaluate("demoCard._setPreset('master')");p.wait_for_timeout(500)
    check('humidity-choices-persist',p.evaluate(ST)==['spectrum','steel','needles'],p.evaluate(ST))
    # where the chart is hidden outside "Historie" (preset clean), the history step stays in the cycle
    p.evaluate(f"()=>{{localStorage.setItem(demoCard._humidityKey(),'digital');localStorage.setItem({HK}('frame'),'steel');demoCard._setPreset('clean')}}");p.wait_for_timeout(600);p.evaluate("demoCard._restoreHumidity();demoCard._update()");p.wait_for_timeout(300)
    seq=[p.evaluate(ST)[0]]
    for _ in range(4):
        p.evaluate("()=>demoCard.shadowRoot.querySelector('.humidity-instrument').click()");p.wait_for_timeout(450);x=p.evaluate(ST);seq.append(x[0] if x[0]!='spectrum' else x[1])
    check('humidity-tap-cycle-clean',seq==['digital','steel','bronze','history','digital'],seq);p.close()
    # --- V3.6.9: after civil dusk the sun's highlighted event reads as the night state, not "Es wird dunkel" ---------------
    import datetime as _dt
    for hh,expect in ((21,'night'),(11,'day')):
        p=b.new_page(viewport={'width':1240,'height':900});p.on('pageerror',lambda e:errors.append(str(e)));p.clock.install(time=_dt.datetime(2026,12,8,hh,45,tzinfo=_dt.timezone.utc))
        p.goto(f'http://127.0.0.1:{srv.server_port}/demo.html');p.clock.run_for(3000);p.wait_for_function('window.demoCard&&demoCard.shadowRoot.querySelector(".overview")',timeout=60000)
        p.clock.run_for(2500);p.evaluate("demoCard._setPreset('master')");p.clock.run_for(1500);p.evaluate("demoCard._update()");p.clock.run_for(800)
        ev=p.evaluate("()=>[...demoCard.shadowRoot.querySelectorAll('.sky-panel .event-list')[0].querySelectorAll('.event-item')].map(e=>[e.classList.contains('is-active'),e.querySelector('span').textContent,e.querySelector('b').textContent])")
        act=[x for x in ev if x[0]]
        if expect=='night':check('sun-night-status',act and act[0][1]=='Nacht' and act[0][2].startswith('seit ') and not any(x[1]=='Es wird dunkel' and x[0] for x in ev),ev)
        else:check('sun-day-status-unchanged',act and act[0][1]=='Sonnenhöchststand' and not any(x[2].startswith('seit') for x in ev) and any(x[1]=='Es wird dunkel' for x in ev),ev)
        p.close()
    # --- V3.6.6 carousel ring by touch (iPad landscape, all states fit): a finger drag turns it (Chromium touch input) ---
    if a.browser=='chromium':
        ctx=b.new_context(viewport={'width':1194,'height':834},has_touch=True,is_mobile=False);p=ctx.new_page();p.on('pageerror',lambda e:errors.append(str(e)))
        p.goto(f'http://127.0.0.1:{srv.server_port}/demo.html');p.wait_for_function('window.demoCard&&demoCard.shadowRoot.querySelector(".overview")',timeout=60000);p.wait_for_timeout(1500);p.evaluate(CLOSE)
        p.evaluate(MANY.replace("['cold','sunny_possible','fog_possible','frost','hoarfrost_possible','mist_possible','wet_unknown','precip_recent']","['cold','fog_possible']"));p.wait_for_timeout(900);p.evaluate(CLOSE);p.evaluate(SETTLE)
        s0=p.evaluate(STATE);cdp=ctx.new_cdp_session(p)
        cx,cy=p.evaluate("()=>{const b=demoCard.shadowRoot.querySelector('[data-aie-center] button.aie-primary').getBoundingClientRect();return [b.left+b.width/2,b.top+b.height/2]}")
        cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':cx,'y':cy}]})
        for i in range(1,13):cdp.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':cx-i*14,'y':cy+1}]});p.wait_for_timeout(16)
        cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]});p.evaluate(SETTLE);s1=p.evaluate(STATE)
        check('carousel-ring-touch-turns-ipad',s0['carousel']=='true' and s1['rot']!=s0['rot'] and s1['free']=='' and not p.evaluate("!!demoCard.shadowRoot.querySelector('.menu[open]')"),{'s0':s0,'s1':s1})
        ctx.close()
    b.close()
srv.shutdown()
check('no-page-errors',not errors,errors[:3])
(out/'instruments-v361.json').write_text(json.dumps({'browser':a.browser,'results':results},indent=1)+'\n')
bad=[k for k,v in results.items() if not v]
print(('FAIL' if bad else 'PASS'),a.browser,len(results),'instrument checks',bad[:12])
sys.exit(1 if bad else 0)
