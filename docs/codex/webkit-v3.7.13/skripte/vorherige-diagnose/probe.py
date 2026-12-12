"""Read-only page diagnostics using the repository's original page()/RECORD helpers."""
import argparse, ast, datetime, json, os, sys
from pathlib import Path
ap=argparse.ArgumentParser();ap.add_argument('repo',type=Path);ap.add_argument('--browser',default='webkit');ap.add_argument('--at',default='2026-12-12T12:00:00+00:00');ap.add_argument('--label',required=True);ap.add_argument('--width',type=int,default=1920);ap.add_argument('--height',type=int,default=1080);ap.add_argument('--css',type=Path);ap.add_argument('--patch',type=Path);ap.add_argument('--carousel',action='store_true');ap.add_argument('--static',action='store_true');ap.add_argument('--wrap');ap.add_argument('--quiet',action='store_true');a=ap.parse_args()
base=Path(__file__).resolve().parent;out=base/'evidence'/a.label;out.mkdir(parents=True,exist_ok=True)
fixed=datetime.datetime.fromisoformat(a.at);real=datetime.datetime
class Fixed(real):
 @classmethod
 def now(cls,tz=None):return real.fromtimestamp(fixed.timestamp(),tz or datetime.timezone.utc)
datetime.datetime=Fixed
from playwright.sync_api import Browser,sync_playwright
from playwright.sync_api._generated import Clock
native_clock=bool(os.environ.get('WSP_DIAGNOSTIC_NATIVE_TIMERS'))
if native_clock:Clock.set_fixed_time=lambda self,*args,**kwargs:None
new_page=Browser.new_page
def pin(self,*args,**kw):
 p=new_page(self,*args,**kw)
 if native_clock:p.add_init_script('''{const NativeDate=Date,at='''+str(int(fixed.timestamp()*1000))+''';globalThis.Date=class extends NativeDate{constructor(...a){super(...(a.length?a:[at]))}static now(){return at}}}''')
 else:p.clock.set_fixed_time(fixed)
 return p
Browser.new_page=pin
test=a.repo.resolve()/'tools/test-v351-layout.py';tree=ast.parse(test.read_text(encoding='utf-8'));prefix=[]
for n in tree.body:
 if isinstance(n,ast.With):break
 prefix.append(n)
env={'__file__':str(test)};sys.argv=[str(test),'--browser',a.browser]
exec(compile(ast.Module(body=prefix,type_ignores=[]),str(test),'exec'),env)
if os.environ.get('WSP_DIAGNOSTIC_WEBKIT_EXECUTABLE'):
 env['launch']=lambda browser:browser.launch(headless=True,executable_path=os.environ['WSP_DIAGNOSTIC_WEBKIT_EXECUTABLE'])
for n in ast.walk(tree):
 if isinstance(n,ast.Assign) and any(isinstance(t,ast.Name) and t.id in ('CAR','MANY','SETTLE','CLOSE') for t in n.targets):
  exec(compile(ast.Module(body=[n],type_ignores=[]),str(test),'exec'),env)
SNAP=r"""()=>{const r=demoCard.shadowRoot,ov=r.querySelector('.overview'),rect=e=>{if(!e)return null;const b=e.getBoundingClientRect(),s=getComputedStyle(e);return {x:b.x,y:b.y,w:b.width,h:b.height,scroll:e.scrollHeight,client:e.clientHeight,style:e.getAttribute('style'),css:Object.fromEntries(['display','height','min-height','max-height','flex','align-self','align-items','grid-template-rows','grid-template-columns','box-sizing'].map(k=>[k,s.getPropertyValue(k)]))}};
return {time:performance.now(),data:{...ov.dataset},fit:ov._fitMeasurement,geometry:ov._fitGeometry,lock:ov._fitLock,switches:ov._fitSwitches,skyKey:demoCard._skyMinute,viewBox:r.querySelector('.skymap>svg')?.getAttribute('viewBox'),elements:Object.fromEntries(['ha-card','.shell>header','.overview','.grid','.grid>.panel','.sky-panel','.skybody','.skymap','.skymap>svg','.sky-bottom','.skytitle','.skydata'].map(sel=>[sel,rect(r.querySelector(sel))]))}}"""
FRAME=r"""ms=>new Promise(done=>{const r=demoCard.shadowRoot,o=r.querySelector('.overview'),start=performance.now(),rows=[];let last='';function frame(){const sky=r.querySelector('.sky-panel'),p=r.querySelector('.grid>.panel'),svg=r.querySelector('.skymap>svg'),map=r.querySelector('.skymap'),grid=r.querySelector('.grid'),k=[sky.getBoundingClientRect().top,sky.getBoundingClientRect().height,p.getBoundingClientRect().height,map.getBoundingClientRect().height,svg.getBoundingClientRect().height,o.dataset.oneFit,o.style.cssText,getComputedStyle(grid).gridTemplateRows].join('|');if(k!==last){rows.push({at:performance.now()-start,key:k,fit:o._fitMeasurement});last=k}if(performance.now()-start<ms)requestAnimationFrame(frame);else done(rows)}frame()})"""
CARDETAIL=r"""()=>{const e=demoCard.shadowRoot.querySelector('[data-aie-center]'),R=x=>{const b=x.getBoundingClientRect();return {x:b.x,y:b.y,w:b.width,h:b.height,right:b.right}},s=getComputedStyle(e);return {center:R(e),columns:s.gridTemplateColumns,gap:s.columnGap,style:e.style.cssText,data:{...e.dataset},items:[...e.querySelectorAll(':scope>button[data-aie-open]')].filter(b=>b.style.display!=='none'&&b.offsetParent).map(b=>{const n=b.querySelector('.name'),s=getComputedStyle(n);return {id:b.dataset.aieOpen,button:R(b),name:R(n),text:n.textContent,html:n.innerHTML,mode:n.dataset.wspFit,style:b.style.cssText,nstyle:n.style.cssText,font:s.font,weight:b.dataset.aieWeight,slot:b.style.getPropertyValue('--slot'),transform:getComputedStyle(b).transform}})}}"""
with sync_playwright() as pw:
 b=env['launch'](getattr(pw,a.browser));p=env['page'](b,a.width,a.height,a.wrap,True)
 if a.patch:p.evaluate(a.patch.read_text(encoding='utf-8'))
 if a.css:
  p.evaluate("css=>{const s=document.createElement('style');s.textContent=css;demoCard.shadowRoot.appendChild(s);demoCard._update()}",a.css.read_text());p.wait_for_timeout(1600)
 report={'repo':str(a.repo),'browser':a.browser,'at':a.at,'viewport':[a.width,a.height],'wrap':a.wrap,'css':str(a.css) if a.css else None,'executable_override':os.environ.get('WSP_DIAGNOSTIC_WEBKIT_EXECUTABLE'),'native_timers':native_clock,'before':p.evaluate(SNAP)}
 if a.static:
  markup=p.evaluate('demoCard.shadowRoot.innerHTML');style=p.evaluate("document.querySelector('style').textContent")
  q=b.new_page(viewport={'width':a.width,'height':a.height});q.set_content('<!doctype html><meta charset=utf-8><style>'+style+'</style><main><weather-station-premium></weather-station-premium></main>')
  q.evaluate("html=>{window.demoCard=document.querySelector('weather-station-premium');demoCard.attachShadow({mode:'open'}).innerHTML=html}",markup)
  q.evaluate("src=>{demoCard._setSkyMarkup=new Function('return ({'+src+'})._setSkyMarkup')()}",p.evaluate('demoCard._setSkyMarkup.toString()'));q.wait_for_timeout(800)
  report['staticBefore']=q.evaluate(SNAP)
  report['staticRows']=q.evaluate("""async()=>{const r=demoCard.shadowRoot,o=r.querySelector('.overview'),s=r.querySelector('.sky-panel'),map=r.querySelector('[data-sky]'),p=r.querySelector('.grid>.panel'),rows=[],snap=()=>({grid:getComputedStyle(o).gridTemplateRows,sky:s.getBoundingClientRect().height,panel:p.getBoundingClientRect().height});rows.push(snap());for(let i=0;i<5;i++){o.hidden=true;void s.offsetHeight;o.hidden=false;demoCard._setSkyMarkup(map.innerHTML);rows.push(snap());await new Promise(r=>requestAnimationFrame(r));rows.push(snap())}return rows}""")
  q.close()
 elif a.carousel:
  p.evaluate(env['MANY']);p.wait_for_timeout(500);p.evaluate(env['CLOSE']);report['settle']=p.evaluate(env['SETTLE']);report['criteria']=p.evaluate(env['CAR']);report['carousel']=p.evaluate(CARDETAIL)
  p.screenshot(path=str(out/'carousel.png'),clip={'x':0,'y':0,'width':a.width,'height':280})
 else:
  report['start']=p.evaluate(env['RECORD'],1500);p.screenshot(path=str(out/'before.png'))
  report['returns']=[]
  for k in ['pressure','temperature','wind_speed','humidity','illuminance']:
   p.evaluate('k=>demoCard._detail(k)',k);p.wait_for_timeout(700)
   p.evaluate("demoCard.shadowRoot.querySelector('[data-back]').click()")
   frames=p.evaluate(FRAME,3000);snap=p.evaluate(SNAP);state=p.evaluate(env['RECORD'],100)
   report['returns'].append({'instrument':k,'frames':frames,'snapshot':snap,'state':state})
  p.screenshot(path=str(out/'after.png'))
 report['trace']=p.evaluate('window.__trace||null')
 if not a.quiet:print(json.dumps(report,ensure_ascii=False,indent=1),flush=True)
 (out/'probe.json').write_text(json.dumps(report,ensure_ascii=False,indent=1),encoding='utf-8');p.close();b.close()
env['srv'].shutdown()
print('SAVED',out/'probe.json',flush=True)
