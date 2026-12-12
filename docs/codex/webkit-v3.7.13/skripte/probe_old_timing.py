"""Original 600px carousel steps, with external timer/update-duration counters."""
import argparse,ast,datetime,importlib.metadata,json,os,re,sys
from pathlib import Path
from playwright.sync_api import Browser,Page,sync_playwright
ap=argparse.ArgumentParser();ap.add_argument('--label',required=True);ap.add_argument('--baseline',action='store_true');ap.add_argument('--repeat',type=int,default=3);ap.add_argument('--native-date',action='store_true');ap.add_argument('--original-clock',action='store_true');ap.add_argument('--width',type=int,default=600);ap.add_argument('--raf-trace',action='store_true');ap.add_argument('--spring-cap',type=float,choices=[.25,1]);ap.add_argument('--repo',type=Path,default=Path('/var/tmp/wsp-webkit-3713/repo'));a=ap.parse_args()
base=Path(__file__).resolve().parent;repo=a.repo;out=base/'evidence'/a.label;out.mkdir(exist_ok=True)
sdk=importlib.metadata.version('playwright')
os.environ['PLAYWRIGHT_BROWSERS_PATH']=('C:/Git/Work/Temp/wsp-webkit-3712/'+('browsers165' if sdk=='1.65.3' else 'browsers')) if os.name=='nt' else '/var/tmp/wsp-webkit-3712/browsers'
test=repo/'tools/test-v351-layout.py';tree=ast.parse(test.read_text(encoding='utf-8'));prefix=[]
for n in tree.body:
    if isinstance(n,ast.With):suite=n;break
    prefix.append(n)
sys.argv=[str(test),'--browser','webkit'];env={'__file__':str(test)}
exec(compile(ast.Module(body=prefix,type_ignores=[]),str(test),'exec'),env)
for n in suite.body:
    if isinstance(n,ast.Assign) and any(isinstance(t,ast.Name) and t.id in ['CLOSE','MANY','CAR','SETTLE'] for t in n.targets):
        exec(compile(ast.Module(body=[n],type_ignores=[]),str(test),'exec'),env)
loop=next(n for n in suite.body if isinstance(n,ast.For) and isinstance(n.target,ast.Name) and n.target.id=='w' and ast.literal_eval(n.iter)==[1920,1440,1194,1024,834,768,600,390,360])
pair=next(p for p in json.loads((repo/'tools/v351-exact-pairs.json').read_bytes())['frontend/aie.js'] if 'animation?.finished.then' in p[1] and 'b.animate?.' in p[0])
current=(repo/'frontend/aie.js').read_text(encoding='utf-8');assert current.count(pair[1])==1
baseline=current.replace(pair[1],pair[0])
body=baseline if a.baseline else current
if a.spring_cap is not None:
    pattern=r'Math\.min\((?:\.25|1),Math\.max\(\.001,\(ts-last\)/1000\)\)';assert len(re.findall(pattern,body))==1
    body=re.sub(pattern,'Math.min('+format(a.spring_cap,'g')+',Math.max(.001,(ts-last)/1000))',body)
new=Browser.new_page
def fixed_page(self,*args,**kwargs):
    p=new(self,*args,**kwargs)
    if a.native_date:
        p.add_init_script("""(()=>{const D=Date,t=Date.UTC(2026,11,12,12);function F(...args){if(new.target)return Reflect.construct(D,args.length?args:[t],new.target);return new D(t).toString()}Object.setPrototypeOf(F,D);F.prototype=D.prototype;F.now=()=>t;globalThis.Date=F})();""")
    elif not a.original_clock:p.clock.set_fixed_time(datetime.datetime(2026,12,12,12,tzinfo=datetime.timezone.utc))
    if a.baseline or a.spring_cap is not None:p.route('**/aie.js*',lambda route:route.fulfill(status=200,content_type='text/javascript',body=body))
    return p
Browser.new_page=fixed_page
instrument=r'''()=>{const d=window.__timing={timers:[],updates:{},date:new Date().toISOString(),phase:demoCard.shadowRoot.querySelector('[data-solar-phase]')?.textContent};const st=window.setTimeout;
window.setTimeout=function(fn,delay,...args){if(typeof fn!=='function'||![50,200].includes(delay))return st.call(this,fn,delay,...args);const t=performance.now();return st.call(this,function(...xs){const late=performance.now()-t-delay;if(d.timers.length<500)d.timers.push({delay,late});return Reflect.apply(fn,this,xs)},delay,...args)};
for(const name of ['_update','_updateSky','_syncAdaptive']){const f=demoCard[name];if(!f)continue;const s=d.updates[name]={calls:0,max:0,total:0};demoCard[name]=function(...args){const t=performance.now();try{return f.apply(this,args)}finally{const ms=performance.now()-t;s.calls++;s.max=Math.max(s.max,ms);s.total+=ms}}}}'''
raf_instrument=r'''()=>{const d=window.__timing,raf=window.requestAnimationFrame,known=new WeakMap(),el=demoCard.shadowRoot.querySelector('[data-aie-center]');d.springFrames=[];
window.requestAnimationFrame=function(fn){let spring=known.get(fn);if(spring===undefined){spring=String(fn).includes('carouselPaint')&&String(fn).includes('_dragging');known.set(fn,spring)}if(!spring)return raf.call(this,fn);return raf.call(this,function(ts){const t=performance.now(),row={ts,at:t,phi:el._phi,vel:el._vel,target:el._target};try{return fn.call(this,ts)}finally{row.duration=performance.now()-t;row.afterPhi=el._phi;row.afterVel=el._vel;row.free=el._free;d.springFrames.push(row)}})}}'''
page=env['page']
def observed_page(*args,**kwargs):
    p=page(*args,**kwargs);p.evaluate(instrument)
    if a.raf_trace:p.evaluate(raf_instrument)
    return p
env['page']=observed_page
evaluate=Page.evaluate;rows=[];active=None
def observed_evaluate(self,expression,*args,**kwargs):
    value=evaluate(self,expression,*args,**kwargs)
    if expression==env['SETTLE']:
        active['settles'].append({'value':value,'timing':evaluate(self,'()=>window.__timing')});print('SETTLE',value,flush=True)
    return value
Page.evaluate=observed_evaluate
try:
    with sync_playwright() as pw:
        b=env['launch'](pw.webkit);env['b']=b;env['w']=a.width
        for i in range(a.repeat):
            active={'repeat':i,'settles':[]};rows.append(active);env['results'].clear()
            exec(compile(ast.Module(body=loop.body,type_ignores=[]),str(test),'exec'),env)
            active['results']=dict(env['results']);(out/'timing.json').write_text(json.dumps({'baseline_flip':a.baseline,'spring_cap_override':a.spring_cap,'native_date_only':a.native_date,'original_clock':a.original_clock,'platform':sys.platform,'playwright':sdk,'width':a.width,'raf_trace':a.raf_trace,'rows':rows,'page_errors':env['errors']},indent=2))
        b.close()
finally:env['srv'].shutdown()
print('TIMING RESULTS',json.dumps([r['results'] for r in rows]),flush=True)
