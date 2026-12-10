# Fireworks Simulation Engine · browser lifecycle tests (simulated, headless). Real device acceptance stays with the owner.
# Run: python3 labs/fireworks/tests/browser.test.py [--browser chromium|webkit]
import argparse, functools, http.server, os, socketserver, threading, sys
from playwright.sync_api import sync_playwright
ap=argparse.ArgumentParser();ap.add_argument('--browser',default='chromium');a=ap.parse_args()
ROOT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..')
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*x):pass
srv=socketserver.TCPServer(('127.0.0.1',0),functools.partial(Q,directory=ROOT));port=srv.server_address[1]
threading.Thread(target=srv.serve_forever,daemon=True).start()
ok=fail=0
def check(c,i,m=''):
    global ok,fail
    if c: ok+=1
    else: fail+=1;print('FAIL',i,m)
with sync_playwright() as p:
    bt=getattr(p,a.browser);args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] if a.browser=='chromium' else []
    b=bt.launch(args=args);pg=b.new_page(viewport={'width':1100,'height':700})
    errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
    url=f'http://127.0.0.1:{port}/index.html'
    pg.goto(url+'?paused=1&single=peony');pg.wait_for_function('window.__fwReady',timeout=30000)
    r=pg.evaluate("__fw.stats().renderer");check(r in('webgl2','canvas2d'),'boot',r);print('renderer',r)
    # I01 compositor contract: transparent canvas, no pointer events, no layout change
    st=pg.evaluate("(()=>{const c=document.querySelector('.fw-canvas'),s=getComputedStyle(c);return {pe:s.pointerEvents,pos:s.position}})()")
    check(st['pe']=='none' and st['pos']=='absolute','I01',st)
    # something is drawn after a break (non-empty output)
    lit=pg.evaluate("""async()=>{const e=__fw;e.sim.advance(3.4);e.render();await new Promise(r=>requestAnimationFrame(r));return e.list.ns}""");check(lit>500,'V02 drawn',lit)
    shot=pg.locator('#stage').screenshot();check(len(shot)>20000,'V02 pixels',len(shot))
    # L01 pause/resume: no catch-up burst
    t=pg.evaluate("""async()=>{const e=__fw;e.start();await new Promise(r=>setTimeout(r,400));e.pause();const t0=e.sim.t;await new Promise(r=>setTimeout(r,1200));const t1=e.sim.t;e.resume();await new Promise(r=>setTimeout(r,300));return [t0,t1,e.sim.t]}""")
    check(abs(t[1]-t[0])<1e-6,'L01 paused',t);check(t[2]-t[1]<.45,'L01 no catch-up',t)
    # L02 stop/restart: exactly one loop (sim time grows ~1x real time, not 2x)
    d=pg.evaluate("""async()=>{const e=__fw;e.stop();e.start();e.stop();e.start();e.start();const a=e.sim.t,ra=performance.now();await new Promise(r=>setTimeout(r,1000));return [(e.sim.t-a),(performance.now()-ra)/1000]}""")
    check(d[0]<d[1]*1.25,'L02 single loop',d)
    # L04 resize: canvas follows the host, camera keeps aspect (no distortion)
    pg.set_viewport_size({'width':700,'height':900});pg.wait_for_timeout(300)
    rs=pg.evaluate("(()=>{const e=__fw;e.resize(true);const c=e.canvas,b=e.host.getBoundingClientRect();return [c.width/c.height,b.width/b.height]})()")
    check(abs(rs[0]-rs[1])<.02,'L04 aspect',rs)
    pg.set_viewport_size({'width':1100,'height':700});pg.wait_for_timeout(300)
    # A02 reduced light: strobe disabled when the reduced option is on
    pg.check('#reduced');s=pg.evaluate("[__fw.opts.strobe,__fw.opts.flash]");check(s[0] is False and s[1]<=.35,'A02',s);pg.uncheck('#reduced')
    # L08 context loss → controlled fallback to Canvas2D, output not empty
    if r=='webgl2':
        f=pg.evaluate("""async()=>{const e=__fw;const gl=e.r.gl;gl.getExtension('WEBGL_lose_context').loseContext();await new Promise(r=>setTimeout(r,500));e.sim.reset();e.sim.load([]);e.sim.single('chrysanthemum',2,0);e.sim.advance(3.5);e.render();return [e.r.kind,e.list.ns,document.querySelectorAll('.fw-canvas').length]}""")
        check(f[0]=='canvas2d' and f[1]>100 and f[2]==1,'L08 fallback',f)
    # L03 destroy releases everything
    g=pg.evaluate("(()=>{const e=__fw;e.destroy();return [document.querySelectorAll('.fw-canvas').length,e.running]})()");check(g==[0,False],'L03 destroy',g)
    # forced Canvas2D renderer draws the same lists
    pg.goto(url+'?paused=1&renderer=2d&single=willow');pg.wait_for_function('window.__fwReady',timeout=30000)
    c=pg.evaluate("(()=>{const e=__fw;e.sim.advance(6);e.render();return [e.r.kind,e.list.ns]})()");check(c[0]=='canvas2d' and c[1]>500,'2D renderer',c)
    # S05 calendar preview plans chunks and shows intensity
    pg.goto(url+'?paused=1');pg.wait_for_function('window.__fwReady',timeout=30000)
    pg.fill('#calAt','2026-12-31T23:59');pg.click('#bCal');pg.wait_for_timeout(1500)
    cal=pg.evaluate("[__fw.sim.events.length,document.getElementById('calDiag').textContent]");check(cal[0]>40 and 'countdown' in cal[1],'S05 calendar',cal)
    check(not errs,'no page errors',errs)
    b.close()
print(f'PASS {a.browser} fireworks browser {ok} checks' if not fail else f'FAIL {a.browser} fireworks browser {fail} of {ok+fail}');sys.exit(1 if fail else 0)
