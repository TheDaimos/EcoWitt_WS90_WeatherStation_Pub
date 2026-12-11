"""V3.7.0 DEV layout regression (Claude): wind direction in the serif aged-gold design, AIE settings
(glass instruments + astronomical hints side by side on wide dialogs, stacked on mobile, explanations below),
centred statistics blocks (one row where they fit, otherwise a centred 2x2) with the saved height going to the
chart, climate dew-point readings, centred lone last mini tile without unit wraps, and the reset buttons in
the gear menu. Real HA/iPad acceptance stays with the operator."""
import argparse,functools,http.server,json,sys,threading
from pathlib import Path
R=Path(__file__).resolve().parents[1];F=R/'frontend'
sys.path.insert(0,str(F/'tests'))
from playwright.sync_api import sync_playwright
from browser_support import launch
ap=argparse.ArgumentParser();ap.add_argument('--browser',default='chromium');a=ap.parse_args()
out=R/'deliveries/V3.7.10/qa'/a.browser;out.mkdir(parents=True,exist_ok=True)
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*x):pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(H,directory=str(F)));threading.Thread(target=srv.serve_forever,daemon=True).start()
results={};errors=[]
def check(name,ok,info=None):
    results[name]=bool(ok)
    if not ok:print('FAIL',name,json.dumps(info,ensure_ascii=False)[:600],flush=True)
CLOSE="()=>{for(const m of demoCard.shadowRoot.querySelectorAll('dialog.menu[open]'))m.querySelector('[data-close-menu]')?.click();}"
def page(b,w,h=900):
    p=b.new_page(viewport={'width':w,'height':h});p.on('pageerror',lambda e:errors.append(str(e)))
    p.goto(f'http://127.0.0.1:{srv.server_port}/demo.html');p.wait_for_function('window.demoCard&&demoCard.shadowRoot.querySelector(".overview")',timeout=60000)
    p.evaluate("document.querySelector('.note')&&(document.querySelector('.note').style.display='none')");p.wait_for_timeout(600);p.evaluate(CLOSE);return p
def preset(p,name):p.evaluate(f"demoCard._setPreset('{name}')");p.wait_for_timeout(900);p.evaluate(CLOSE)
VERSION="""async()=>{const v=[...document.querySelectorAll('script[type=module]')].map(s=>s.src).join(' ');return v}"""
DIALOG="""async(tab)=>{const m=await import('./aie.js?v=3.7.10');m.aieDialog(demoCard,n=>'assets/'+n+'.webp',tab);await new Promise(r=>setTimeout(r,400));}"""
with sync_playwright() as pw:
    b=launch(getattr(pw,a.browser))
    # --- wind direction text: serif aged gold like the Beaufort label, capitals kept, glyphs not clipped -----------
    p=page(b,1440);preset(p,'wind')
    for spd in (5,34):
        p.evaluate(f"()=>window.changeWind&&window.changeWind(200,{spd},{spd+6})");p.wait_for_timeout(900)
        w=p.evaluate("""()=>{const e=[...demoCard.shadowRoot.querySelectorAll('.wind-cardinal')].find(x=>x.getClientRects().length);if(!e)return null;const cs=getComputedStyle(e),r=e.getBoundingClientRect(),rg=document.createRange();rg.selectNodeContents(e);const t=rg.getBoundingClientRect();
         return {cls:e.className,font:cs.fontFamily,tt:cs.textTransform,fill:cs.webkitTextFillColor||cs.color,clip:cs.backgroundClip||cs.webkitBackgroundClip,text:e.textContent,over:t.right-r.right}}""")
        check(f'wind-cardinal-serif-gold-{spd}',w and 'metal-gold' in w['cls'] and 'georgia' in w['font'].lower() and w['tt']=='uppercase' and 'text' in w['clip'] and w['text']==w['text'].upper() and w['over']<=1,w)
    p.close()
    # --- AIE settings: glass instruments + astronomical hints in two columns (desktop/iPad), stacked on mobile -----
    for vw,cols in ((390,1),(834,2),(1280,2)):
        p=page(b,vw);p.evaluate(DIALOG,'settings')
        s=p.evaluate("""()=>{const m=demoCard.shadowRoot.querySelector('.menu'),pair=m.querySelector('.aie-setting-pair'),kids=pair?[...pair.children]:[];const R=e=>e.getBoundingClientRect();
         const sz=m.querySelector('.aie-setting:has(.aie-size-options)'),sm=sz?.querySelector(':scope>small'),opts=sz?.querySelector('.aie-size-options');
         return {n:kids.length,tops:kids.map(k=>Math.round(R(k).top)),lefts:kids.map(k=>Math.round(R(k).left)),astro:!!m.querySelector('[data-aie-astro-hints]'),glass:!!pair?.querySelector('[data-aie-glass],[data-aie-glass-instruments]'),
          smallBelow:!!sm&&!!opts&&R(sm).top>=R(opts).bottom-1,smallCenter:sm?getComputedStyle(sm).textAlign:''}}""")
        # V3.7.2: a third switch ("Lockere Sprüche") sits centred in its own row below the pair on wide dialogs
        two=s['n']==3 and s['tops'][0]==s['tops'][1] and s['lefts'][0]<s['lefts'][1] and s['tops'][2]>s['tops'][0]
        stacked=s['n']==3 and s['tops'][0]<s['tops'][1]<s['tops'][2]
        check(f'aie-settings-pair-{vw}',s['astro'] and (two if cols==2 else stacked),s)
        check(f'aie-icon-size-explanation-below-{vw}',s['smallBelow'] and s['smallCenter']=='center',s)
        if vw==1280:
            t=p.evaluate("""async()=>{const m=demoCard.shadowRoot.querySelector('.menu'),btn=v=>m.querySelector(`[data-aie-astro-hints="${v?'on':'off'}"]`);const a=await import('./weather-astro.js?v=3.7.10');const before=a.astroHintsOn();
             btn(!before).click();await new Promise(r=>setTimeout(r,400));const mid=a.astroHintsOn(),pressed=btn(mid).getAttribute('aria-pressed');btn(before).click();await new Promise(r=>setTimeout(r,400));return [before,mid,a.astroHintsOn(),pressed]}""")
            check('aie-astro-hints-toggle-roundtrip',t[0]!=t[1] and t[2]==t[0] and t[3]=='true',t)
        p.close()
    # --- statistics blocks: centred, one row where they fit, otherwise centred 2x2; nothing clipped -----------------
    STATS="""()=>[...demoCard.shadowRoot.querySelectorAll('.overview .panel .statgrid')].filter(g=>g.getClientRects().length&&g.children.length>=2).map(g=>{const R=e=>e.getBoundingClientRect(),gb=R(g),cs=[...g.children];
     const L=Math.min(...cs.map(c=>R(c).left)),Rr=Math.max(...cs.map(c=>R(c).right));return {cols:g.dataset.wspCols||'',n:cs.length,rows:new Set(cs.map(c=>Math.round(R(c).top))).size,
      off:Math.round(((L+Rr)/2)-(gb.left+gb.width/2)),cut:cs.some(c=>[...c.querySelectorAll('*')].some(x=>x.scrollWidth>x.clientWidth+1&&getComputedStyle(x).overflow!=='visible')),align:getComputedStyle(cs[0]).textAlign,
      panel:g.closest('.panel')?.dataset.panel||''}})"""
    for name in ('climate','master'):
        for vw in (390,834,1440):
            p=page(b,vw);preset(p,name);p.wait_for_timeout(1500);st=p.evaluate(STATS)
            good=bool(st) and all(g['cols'] in ('row','pair') and g['align']=='center' and abs(g['off'])<=6 and not g['cut'] and (g['rows']==1 if g['cols']=='row' else g['rows']<=2) for g in st)
            check(f'stats-centered-{name}-{vw}',good,st)
            if vw==1440:check(f'stats-one-row-desktop-{name}',sum(g['cols']=='row' for g in st)>=max(1,len(st)//2),st)
            p.close()
    # --- climate: dew point readings readable and not oversized ------------------------------------------------------
    for vw in (390,1440):
        p=page(b,vw);preset(p,'climate');p.wait_for_timeout(800)
        d=p.evaluate("""()=>[...demoCard.shadowRoot.querySelectorAll('.overview .humidity-module .dual .reading')].filter(e=>e.getClientRects().length).map(e=>({fs:parseFloat(getComputedStyle(e).fontSize),wrap:e.getClientRects().length>1||e.scrollWidth>e.clientWidth+1}))""")
        check(f'climate-dual-readings-{vw}',bool(d) and all(18<=x['fs']<=30 and not x['wrap'] for x in d),d)
        p.close()
    # --- small tiles: lone last tile centred, readings never wrap their unit ----------------------------------------
    for vw in (390,834):
        p=page(b,vw);preset(p,'wind');p.wait_for_timeout(800)
        t=p.evaluate("""()=>{const box=[...demoCard.shadowRoot.querySelectorAll('.view-summary,.hero-metrics')].find(x=>x.getClientRects().length);if(!box)return null;const R=e=>e.getBoundingClientRect(),bb=R(box);
         const tiles=[...box.querySelectorAll('.mini-metric')].filter(x=>x.getClientRects().length),rows={};for(const x of tiles){const k=Math.round(R(x).top);(rows[k]=rows[k]||[]).push(x);}
         const ks=Object.keys(rows).map(Number).sort((a,b)=>a-b),last=rows[ks[ks.length-1]]||[],full=rows[ks[0]]||[];const L=Math.min(...last.map(x=>R(x).left)),Rr=Math.max(...last.map(x=>R(x).right));
         return {rows:ks.length,first:full.length,last:last.length,off:Math.round((L+Rr)/2-(bb.left+bb.width/2)),wrap:tiles.some(x=>{const r=x.querySelector('.reading');return r&&r.getClientRects().length>1})}}""")
        ok=t and not t['wrap'] and (t['last']==t['first'] or abs(t['off'])<=8)
        check(f'mini-tiles-last-row-centered-{vw}',ok,t)
        p.close()
    # --- V3.7.2: human weather words over the icons: no clipped or colliding names, warnings amber, fun switch ---------
    SETW="""([main,others,mw])=>{const h=demoCard._rawHass,st=h.states['sensor.wetterstation_wetterzustand'];st.state=main;st.attributes.nebenzustaende=others;st.attributes.messwerte={...(st.attributes.messwerte||{}),...mw};demoCard.hass={...h,states:{...h.states}};}"""
    NAMES="""()=>{const v=[...demoCard.shadowRoot.querySelectorAll('[data-aie-center]>button[data-aie-open]')].filter(b=>getComputedStyle(b).display!=='none'&&b.getClientRects().length);const head=demoCard.shadowRoot.querySelector('.shell>header').getBoundingClientRect();
     const rects=v.map(b=>{const n=b.querySelector('.name'),rg=document.createRange();rg.selectNodeContents(n);const r=rg.getBoundingClientRect();return {k:b.dataset.aieOpen,t:n.textContent,fit:n.dataset.wspFit||'',warn:n.hasAttribute('data-wsp-warn'),color:getComputedStyle(n).color,l:r.left,r:r.right,top:r.top,bot:r.bottom,lines:n.getClientRects().length?Math.round(r.height/(parseFloat(getComputedStyle(n).lineHeight)||14)):0}});
     rects.sort((a,b)=>a.l-b.l);let overlap=false;for(let i=0;i+1<rects.length;i++)if(rects[i].r>rects[i+1].l-4&&rects[i].bot>rects[i+1].top&&rects[i+1].bot>rects[i].top)overlap=true;
     return {rects,overlap,clipTop:rects.some(x=>x.top<head.top-1),maxLines:Math.max(0,...rects.map(x=>x.lines))}}"""
    for vw in (390,834,1440):
        p=page(b,vw);p.evaluate(SETW,['dew_possible',['storm','heavy_rain','thunderstorm','gusty'],{'wind10':80,'rain_rate':35,'gust10':40}]);p.wait_for_timeout(1500);p.evaluate(CLOSE)
        r=p.evaluate(NAMES);warn=[x for x in r['rects'] if x['warn']];assert all(x['warn'] for x in r['rects'] if x['k'] in ('storm','heavy_rain'))
        check(f'words-no-overlap-or-clip-{vw}',r['rects'] and not r['overlap'] and not r['clipTop'] and r['maxLines']<=2,r)
        # V3.7.2 (operator): floating astronomy badge – phone ≈ -30 % in the motto row, iPad below the gear; motto centred on
        # the full width and never underneath the badge; badge inside the title bar and not squeezed to the edge
        fb=p.evaluate("""()=>{const r=demoCard.shadowRoot,hd=r.querySelector('.shell>header').getBoundingClientRect(),bd=r.querySelector('.wsp-sky-badge'),sp=r.querySelector('.wsp-motto>span');if(!bd||bd.hidden)return {hidden:true};
          const b=bd.getBoundingClientRect(),m=sp?.getBoundingClientRect(),g=r.querySelector('[data-diag-gear]')?.getBoundingClientRect();
          return {float:bd.dataset.wspFloat||'',w:Math.round(b.width),inside:b.left>=hd.left+4&&b.right<=hd.right+1&&b.top>=hd.top&&b.bottom<=hd.bottom+1,
           overlap:!!(m&&sp.textContent&&m.left<b.right&&b.left<m.right&&m.top<b.bottom&&b.top<m.bottom),centred:!sp?.textContent||Math.abs((m.left+m.right)/2-(hd.left+hd.right)/2)<=3,
           belowGear:!!g&&b.top>=g.bottom-1&&Math.abs((b.left+b.right)/2-(g.left+g.right)/2)<=Math.max(8,b.width/2)}}""")
        if not fb.get('hidden'):
            want={'390':'phone','834':'gear','1440':''}[str(vw)]
            check(f'badge-float-{vw}',fb['float']==want and fb['inside'] and not fb['overlap'] and (want!='phone' or fb['centred']) and (fb['w']<=42 if want=='phone' else True) and (fb['belowGear'] if want=='gear' else True),fb)
        check(f'words-warnings-amber-{vw}',warn and all(x['warn'] and x['color'] in ('rgb(242, 165, 74)',) for x in warn),warn)
        if vw==390:
            p.evaluate(SETW,['summer_day',[],{'temperature':27,'dew_point':12}]);p.wait_for_timeout(1200)
            words=set()
            for on in ('off','on'):
                p.evaluate(DIALOG,'settings');p.evaluate(f"()=>demoCard.shadowRoot.querySelector('.menu [data-aie-fun=\\'{on}\\']').click()");p.wait_for_timeout(700);p.evaluate(CLOSE);p.wait_for_timeout(500)
                words.add((on,p.evaluate("()=>demoCard.shadowRoot.querySelector('[data-aie-center]>button.aie-primary .name').dataset.wspLong"),p.evaluate("()=>demoCard.shadowRoot.querySelector('.wsp-motto')?.textContent||''")))
            d={o:(w,m) for o,w,m in words}
            # V3.7.2: icons keep the plain term; the platinum motto carries the saying and disappears with "Lockere Sprüche: Aus"
            check('words-fun-switch-motto',d['off']==('Sommertag','') and d['on'][0]=='Sommertag' and d['on'][1] not in ('','Sommertag'),list(words))
            mh=p.evaluate("()=>{const m=demoCard.shadowRoot.querySelector('.wsp-motto'),s=m?.firstElementChild,r=s?.getBoundingClientRect(),h=demoCard.shadowRoot.querySelector('.shell>header').getBoundingClientRect();return m?{lines:s.getClientRects().length,inHeader:r.top>=h.top-1&&r.bottom<=h.bottom+1,fill:getComputedStyle(s).webkitTextFillColor}:null}")
            check('words-motto-one-line-in-header',mh and mh['lines']<=1 and mh['inHeader'],mh)
            ph=p.evaluate("()=>{const e=demoCard.shadowRoot.querySelector('[data-solar-phase]');return e?[e.textContent,e.title]:null}")
            check('words-astronomy-light-phase',ph is None or (ph[0]=='' or ('Sonne' in ph[1] and '°' in ph[1])),ph)
        p.close()
    # --- gear menu: reset functions with clear names; restore disabled without a saved assignment ------------------
    p=page(b,1280);p.evaluate(DIALOG,'management')
    m=p.evaluate("""()=>[...demoCard.shadowRoot.querySelectorAll('.menu .wsp-reset-group button')].map(b=>[b.textContent.trim(),b.disabled,b.dataset.aieConfigAction||b.dataset.aieReset||''])""")
    names=[x[0] for x in m]
    check('reset-buttons-named',names==['Einrichtung erneut durchlaufen …','Sensorzuordnung zurücksetzen …','Letzte Zuordnung wiederherstellen …','Werkseinstellungen …'] and [x[2] for x in m]==['wizard','reinitialize','backup','all'],m)
    has=p.evaluate("()=>(demoCard._rawHass||demoCard._hass).states['sensor.wetterstation_konfiguration']?.attributes?.backup?.schema===1")
    check('reset-restore-disabled-without-backup',m[2][1]==(not has),[m,has])
    p.close()
    b.close()
srv.shutdown()
check('no-page-errors',not errors,errors[:3])
(out/'layout-v370.json').write_text(json.dumps({'browser':a.browser,'results':results},indent=1)+'\n')
bad=[k for k,v in results.items() if not v]
print(('FAIL' if bad else 'PASS'),a.browser,len(results),'V3.7 layout checks',bad[:12])
sys.exit(1 if bad else 0)
