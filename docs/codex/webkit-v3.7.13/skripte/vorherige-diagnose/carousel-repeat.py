"""Repeated state transitions; original CAR/SETTLE criteria plus atomic geometry capture."""
import ast,json,sys
from pathlib import Path
probe=Path(__file__).with_name('probe.py');tree=ast.parse(probe.read_text(encoding='utf-8'));prefix=[]
for n in tree.body:
 if isinstance(n,ast.With):break
 prefix.append(n)
scope={'__file__':str(probe)}
exec(compile(ast.Module(body=prefix,type_ignores=[]),str(probe),'exec'),scope)
a=scope['a'];env=scope['env'];out=scope['out'];rows=[]
atomic='()=>({criteria:('+env['CAR']+')(),geometry:('+scope['CARDETAIL']+')(),animations:[...demoCard.shadowRoot.querySelectorAll("[data-aie-center]>button[data-aie-open]")].flatMap(b=>b.getAnimations().map(a=>({key:b.dataset.aieOpen,state:a.playState,currentTime:a.currentTime,timing:a.effect.getComputedTiming(),frames:a.effect.getKeyframes()})))})'
with scope['sync_playwright']() as pw:
 b=env['launch'](getattr(pw,a.browser));p=env['page'](b,a.width,a.height,None,True)
 for i in range(20):
  p.evaluate("()=>{const h=demoCard._rawHass,st=h.states['sensor.wetterstation_wetterzustand'];st.state='fog_possible';st.attributes.nebenzustaende=['dew_possible','cold'];demoCard.hass={...h,states:{...h.states}}}")
  p.wait_for_timeout(500);p.evaluate(env['SETTLE'])
  p.evaluate(env['MANY']);p.wait_for_timeout(500);p.evaluate(env['CLOSE']);settle=p.evaluate(env['SETTLE']);g=p.evaluate(atomic)
  rows.append({'trial':i,'settle':settle,**g});print('TRIAL',i,'overlap',g['criteria']['overlap'],'settle',settle['ms'],settle['left'],flush=True)
  if g['criteria']['overlap']:
   p.screenshot(path=str(out/f'overlap-{i}.png'),clip={'x':0,'y':0,'width':a.width,'height':280})
   p.wait_for_timeout(100);rows[-1]['after100']=p.evaluate(atomic)
  (out/'repeat.json').write_text(json.dumps(rows,ensure_ascii=False,indent=1),encoding='utf-8')
 p.close();b.close()
env['srv'].shutdown()
