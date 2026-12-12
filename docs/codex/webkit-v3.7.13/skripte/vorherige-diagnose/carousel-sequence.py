"""Original carousel viewport/order sequence with atomic failure geometry; no repository edits."""
import ast,json
from pathlib import Path
probe=Path(__file__).with_name('probe.py');tree=ast.parse(probe.read_text(encoding='utf-8'));prefix=[]
for n in tree.body:
 if isinstance(n,ast.With):break
 prefix.append(n)
s={'__file__':str(probe)};exec(compile(ast.Module(body=prefix,type_ignores=[]),str(probe),'exec'),s)
a=s['a'];env=s['env'];out=s['out'];rows=[]
atomic='()=>({criteria:('+env['CAR']+')(),geometry:('+s['CARDETAIL']+')(),animations:[...demoCard.shadowRoot.querySelectorAll("[data-aie-center]>button[data-aie-open]")].flatMap(b=>b.getAnimations().map(a=>({key:b.dataset.aieOpen,state:a.playState,currentTime:a.currentTime,timing:a.effect.getComputedTiming(),frames:a.effect.getKeyframes()})))})'
with s['sync_playwright']() as pw:
 b=env['launch'](getattr(pw,a.browser))
 # Same header pages that precede the carousel in the original suite (warm browser/font caches).
 for w,h in [(1440,900),(1024,768),(834,1112),(768,1024),(600,900),(480,900),(390,844),(360,800)]:
  p=env['page'](b,w,h);p.close();print('WARM',w,flush=True)
 for w in [1920,1440,1194,1024,834,768,600,390,360]:
  p=env['page'](b,w,900);p.evaluate(env['MANY']);p.wait_for_timeout(500);p.evaluate(env['CLOSE']);settle=p.evaluate(env['SETTLE']);g=p.evaluate(atomic)
  row={'width':w,'settle':settle,**g};rows.append(row);print('INITIAL',w,'overlap',g['criteria']['overlap'],'settle',settle['ms'],settle['left'],flush=True)
  if g['criteria']['overlap']:
   p.screenshot(path=str(out/f'overlap-{w}.png'),clip={'x':0,'y':0,'width':w,'height':280});row['afterScreenshot']=p.evaluate(atomic)
  p.evaluate(env['CLOSE']);p.locator('weather-station-premium .aie-next').click(timeout=8000);p.wait_for_timeout(250);row['rotationSettle']=p.evaluate(env['SETTLE']);row['rotation']=p.evaluate(atomic)
  (out/'sequence.json').write_text(json.dumps(rows,ensure_ascii=False,indent=1),encoding='utf-8');p.close()
 b.close()
env['srv'].shutdown()
