"""V3.5.1 DEV layout regression (Claude): One-Pager stability after maximized views, astronomy events
without overlap, branding block and title-row weather icons. Real HA/iPad acceptance stays with the operator."""
import argparse,functools,http.server,json,sys,threading
from pathlib import Path
R=Path(__file__).resolve().parents[1];F=R/'frontend'
sys.path.insert(0,str(F/'tests'))
from playwright.sync_api import sync_playwright
from browser_support import launch
ap=argparse.ArgumentParser();ap.add_argument('--browser',default='chromium');a=ap.parse_args()
out=R/'deliveries/V3.5.1/qa'/a.browser;out.mkdir(parents=True,exist_ok=True)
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
def page(b,w,h,wrap=None):
    p=b.new_page(viewport={'width':w,'height':h});p.on('pageerror',lambda e:errors.append(str(e)))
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
            p=page(b,w,h,wrap);tag=f'{w}x{h}-{"plain" if not wrap else wrap.split(";")[0].replace(":","-")}'
            start=p.evaluate(RECORD,1500)
            for k in (['pressure','temperature','wind_speed','humidity','illuminance'] if not wrap else ['pressure','temperature']):
                p.evaluate(f"demoCard._detail('{k}')");p.wait_for_timeout(700)
                p.evaluate("demoCard.shadowRoot.querySelector('[data-back]').click()")
                rec=p.evaluate(RECORD,3000)
                check(f'return-stable-{tag}-{k}',rec['changes']<=1 and rec['flips']==0,rec)
                check(f'return-same-layout-{tag}-{k}',rec['state']==start['state'],{'start':start['state'],'after':rec['state']})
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
          t=r.querySelector('.wsp-wordmark').getBoundingClientRect(),e=r.querySelector('.wsp-edition'),eb=e.getBoundingClientRect(),names=[...r.querySelectorAll('.aie-center span.name')].filter(n=>n.offsetParent);
          return {areas:getComputedStyle(hd).gridTemplateAreas,cw:r.querySelector('ha-card').clientWidth-parseFloat(getComputedStyle(r.querySelector('ha-card')).paddingLeft)-parseFloat(getComputedStyle(r.querySelector('ha-card')).paddingRight),
           brandW:br.width,leftGap:br.left-c.left,titleCentre:Math.abs((t.left+t.right)/2-(br.left+br.right)/2),editionCentre:Math.abs((eb.left+eb.right)/2-(br.left+br.right)/2),edition:e.textContent.trim(),cut:names.filter(n=>n.scrollWidth>n.clientWidth+1).length}})()""")
        check(f'brand-visible-{w}',g['brandW']>=120,g);check(f'brand-left-{w}',g['leftGap']<=48,g)
        if w>=600:check(f'brand-centred-content-{w}',g['titleCentre']<=3 and g['editionCentre']<=3,g)
        check(f'edition-precision-{w}',g['edition']=='Precision Instruments' or g['edition'].upper()=='PRECISION INSTRUMENTS',g)
        if g['cw']>=760:check(f'weather-icons-in-title-row-{w}',"brand weather controls" in g['areas'],g)
        check(f'weather-labels-not-cut-{w}',g['cut']==0,g)
        if w in (1440,834,390):p.screenshot(path=str(out/f'header-{w}.png'),clip={'x':0,'y':0,'width':w,'height':260})
        p.close()
    b.close()
srv.shutdown()
check('no-page-errors',not errors,errors[:3])
(out/'layout-v351.json').write_text(json.dumps({'browser':a.browser,'results':results},indent=1)+'\n')
bad=[k for k,v in results.items() if not v]
print(('FAIL' if bad else 'PASS'),a.browser,len(results),'layout checks',bad[:10])
sys.exit(1 if bad else 0)
