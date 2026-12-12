"""Run the original lunar/eye checks with external counters; repository tests stay unchanged."""
import argparse,ast,datetime,faulthandler,json,sys,time,traceback
from pathlib import Path
from playwright.sync_api import Browser,Page,Locator,sync_playwright
ap=argparse.ArgumentParser();ap.add_argument('repo',type=Path);ap.add_argument('--label',required=True);ap.add_argument('--css',type=Path);ap.add_argument('--repeat',type=int,default=1);ap.add_argument('--at',default='2026-12-12T12:00:00+00:00');a=ap.parse_args()
out=Path(__file__).parent/'evidence'/a.label;out.mkdir(parents=True,exist_ok=True)
fixed=datetime.datetime.fromisoformat(a.at)
test=a.repo/'tools/test-v351-layout.py';source=test.read_text();tree=ast.parse(source);prefix=[]
for n in tree.body:
 if isinstance(n,ast.With):suite=n;break
 prefix.append(n)
sys.argv=[str(test),'--browser','webkit'];env={'__file__':str(test)}
exec(compile(ast.Module(body=prefix,type_ignores=[]),str(test),'exec'),env)
for n in suite.body:
 if isinstance(n,ast.Assign) and any(isinstance(t,ast.Name) and t.id in ['CLOSE','ZONEJS','ZONE','AFTER_CLICK'] for t in n.targets):exec(compile(ast.Module(body=[n],type_ignores=[]),str(test),'exec'),env)
start=next(i for i,l in enumerate(source.splitlines(),1) if '# V3.5.4: automatic renderer' in l)
end=next(i for i,l in enumerate(source.splitlines(),1) if '# V3.5.3: menu buttons' in l)
nodes=[n for n in suite.body if start<n.lineno<end]
report={'source':str(a.repo),'clock':a.at,'css':str(a.css) if a.css else None,'steps':[],'clicks':[],'closedPages':[]}
def save(): (out/'moon.json').write_text(json.dumps(report,ensure_ascii=False,indent=2))
INIT=r"""(()=>{const d=window.__moon={phaseCallbacks:0,phaseRecords:0,updates:0,skyUpdates:0,cardWrites:0,heartbeats:0,last:[]};setInterval(()=>d.heartbeats++,100);
const Native=MutationObserver;globalThis.MutationObserver=class extends Native{constructor(fn){super((rs,obs)=>{if(this._solar){d.phaseCallbacks++;d.phaseRecords+=rs.length;d.last.push({t:performance.now(),html:this._solar.innerHTML});if(d.last.length>20)d.last.shift();if(d.phaseCallbacks%1000===0)console.debug('MOON_PHASE_CALLBACKS',d.phaseCallbacks)}Reflect.apply(fn,obs,[rs,obs])})}observe(target,options){if(target.matches?.('[data-solar-phase]'))this._solar=target;return super.observe(target,options)}}})();"""
SNAP=r"""()=>{const r=demoCard.shadowRoot,rect=e=>e?e.getBoundingClientRect().toJSON():null,e=r.querySelector('.wsp-glass-toggle'),m=r.querySelector('.moon-cycle');return {diag:window.__moon,solar:r.querySelector('[data-solar-phase]')?.innerHTML,scroll:[scrollX,scrollY],viewport:[innerWidth,innerHeight],eye:rect(e),moon:rect(m),sky:rect(r.querySelector('.sky-panel')),open:r.querySelector('[data-lunar-dock]')?.dataset.open,clear:m?.hasAttribute('data-glass-clear'),transform:m&&getComputedStyle(m).transform,eyeHit:e&&r.elementFromPoint(e.getBoundingClientRect().x+e.clientWidth/2,e.getBoundingClientRect().y+e.clientHeight/2)?.outerHTML?.slice(0,200)}}"""
new_page=Browser.new_page
def instrumented_page(self,*args,**kwargs):
 p=new_page(self,*args,**kwargs);p.clock.set_fixed_time(fixed);p.add_init_script(INIT);p.on('console',lambda msg:print(msg.text,flush=True) if msg.text.startswith('MOON_') else None)
 if a.css:
  goto=p.goto
  def wrapped_goto(*args,**kwargs):
   v=goto(*args,**kwargs);p.wait_for_function('window.demoCard&&demoCard.shadowRoot.querySelector(".overview")',timeout=60000);p.evaluate("css=>{const s=document.createElement('style');s.textContent=css;demoCard.shadowRoot.appendChild(s)}",a.css.read_text());return v
  p.goto=wrapped_goto
 return p
Browser.new_page=instrumented_page
page=env['page']
def observed_page(*args,**kwargs):
 p=page(*args,**kwargs);p.evaluate("()=>{for(const [name,key] of [['_update','updates'],['_updateSky','skyUpdates']]){const f=demoCard[name];demoCard[name]=function(...args){__moon[key]++;return f.apply(this,args)}}const set=demoCard._set;demoCard._set=function(sel,html){if(sel==='[data-solar-phase]'){__moon.cardWrites++;__moon.lastCard=html}return set.call(this,sel,html)}}");return p
env['page']=observed_page
click=Locator.click
def observed_click(self,*args,**kwargs):
 if 'wsp-glass-toggle' not in self._impl_obj._selector:return click(self,*args,**kwargs)
 row={'before':self.page.evaluate(SNAP)};report['clicks'].append(row);save();t=time.perf_counter();faulthandler.dump_traceback_later(35,exit=True)
 try:
  v=click(self,*args,**kwargs);row['seconds']=time.perf_counter()-t;row['after']=self.page.evaluate(SNAP);print('EYE',round(row['seconds'],3),'phase callbacks',row['after']['diag']['phaseCallbacks'],flush=True);return v
 except BaseException as ex:
  row['error']=str(ex);row['seconds']=time.perf_counter()-t;row['afterError']=self.page.evaluate(SNAP);self.page.screenshot(path=str(out/'failure.png'),timeout=5000);raise
 finally:faulthandler.cancel_dump_traceback_later();save()
Locator.click=observed_click
close=Page.close
def observed_close(self,*args,**kwargs):
 if not self.is_closed():report['closedPages'].append(self.evaluate(SNAP));save()
 return close(self,*args,**kwargs)
Page.close=observed_close
faulthandler.dump_traceback_later(300,exit=True)
try:
 with sync_playwright() as pw:
  b=env['launch'](pw.webkit);env['b']=b
  for repeat in range(a.repeat):
   for n in nodes:
    print('STEP',repeat,n.lineno,ast.unparse(n)[:90],flush=True);report['steps'].append({'repeat':repeat,'line':n.lineno});save();exec(compile(ast.Module(body=[n],type_ignores=[]),str(test),'exec'),env)
  b.close()
 report['results']=env['results'];report['pageErrors']=env['errors'];report['complete']=True
except BaseException:
 report['exception']=traceback.format_exc();report['complete']=False;raise
finally:
 save();env['srv'].shutdown();faulthandler.cancel_dump_traceback_later()
print('MOON CHECKS',len(env['results']),sum(env['results'].values()),'errors',env['errors'],flush=True)
