"""Claude V3.5.6 diagnostics (diag branch only): runs the ORIGINAL tools/test-v351-layout.py unchanged in order and
timing, with passive instrumentation injected into every page. No product code is modified. Outputs JSON to
deliveries/diag/<browser>/diag.json and prints failing evidence."""
import json,re,sys,os
from pathlib import Path
R=Path(__file__).resolve().parents[1]
browser=sys.argv[1] if len(sys.argv)>1 else 'chromium'
src=(R/'tools/test-v351-layout.py').read_text(encoding='utf-8')
out=R/'deliveries/diag'/browser;out.mkdir(parents=True,exist_ok=True)
INSTR=r'''()=>{if(window.__diag)return;const d=window.__diag={log:[],frames:[],t0:performance.now()};const r=demoCard.shadowRoot;const T=()=>Math.round(performance.now()-d.t0);
 const mask=()=>{const cv=r.querySelector('canvas.weather-glass');if(!cv)return null;const s=(cv.style.maskImage||'')+(cv.style.webkitMaskImage||'');return {black:s.includes('fill%3D%22black%22'),len:s.length,computed:(getComputedStyle(cv).maskImage||getComputedStyle(cv).webkitMaskImage||'').slice(0,20),n:r.querySelectorAll('canvas.weather-glass').length}};
 d.mask=mask;let last=performance.now();(function f(){const n=performance.now();d.frames.push(Math.round(n-last));if(d.frames.length>4000)d.frames.shift();last=n;requestAnimationFrame(f)})();
 const wrap=()=>{const cov=demoCard._coverageMask;if(!cov||cov.__w)return;cov.__w=1;cov.__id=(window.__covn=(window.__covn||0)+1);const or=cov.refresh.bind(cov),os=cov.schedule.bind(cov);
  cov.refresh=function(){const b=mask();or();const a=mask();const dock=r.querySelector('[data-lunar-dock]');d.log.push([T(),'refresh',cov.__id,{open:dock?.dataset.open,mode:cov.mode,extent:cov.extent,engine:demoCard._weatherEngine,before:b?.black,after:a?.black,dead:cov.dead}])};
  cov.schedule=function(){d.log.push([T(),'schedule',cov.__id,{pending:this.timer!==null,dead:this.dead}]);os()};};
 wrap();setInterval(wrap,50);
 const dock=r.querySelector('[data-lunar-dock]');if(dock)new MutationObserver(m=>d.log.push([T(),'mut',m.map(x=>x.attributeName+'='+x.target.getAttribute(x.attributeName)).join(',')])).observe(dock,{attributes:true,attributeFilter:['data-open']});
 const cyc=r.querySelector('.moon-cycle');if(cyc){for(const ev of ['transitionend','transitionrun','transitioncancel'])cyc.addEventListener(ev,e=>d.log.push([T(),ev,e.propertyName]));}
 const sl=demoCard._syncLunar?.bind(demoCard);if(sl&&!demoCard.__sl){demoCard.__sl=1;demoCard._syncLunar=function(...a){const t=performance.now();const x=sl(...a);d.log.push([T(),'syncLunar',{dur:Math.round(performance.now()-t),open:r.querySelector('[data-lunar-dock]')?.dataset.open}]);return x}}
 const ck=demoCard._click?.bind(demoCard);if(ck&&!demoCard.__ck){demoCard.__ck=1;}
 r.addEventListener('pointerdown',e=>{if(e.target.closest?.('[data-lunar-toggle]'))d.log.push([T(),'pointerdown'])},true);r.addEventListener('click',e=>{if(e.target.closest?.('[data-lunar-toggle]'))d.log.push([T(),'click-capture'])},true);
 const ge=demoCard._replaceGlass?.bind(demoCard);if(ge&&!demoCard.__rg){demoCard.__rg=1;demoCard._replaceGlass=function(e){d.log.push([T(),'replaceGlass',e]);return ge(e)}}
}'''
RAW=r'''()=>{const r=demoCard.shadowRoot,sky=r.querySelector('.sky-panel'),ov=r.querySelector('.overview');if(!sky)return null;const H=e=>e?+e.getBoundingClientRect().height.toFixed(3):null;
 return {sky:+sky.getBoundingClientRect().height.toFixed(3),top:+sky.getBoundingClientRect().top.toFixed(3),kids:[...sky.children].map(e=>String(e.className).slice(0,20)+':'+H(e)),
  deep:['[data-sky]','.sky-bottom','.solar-events','.lunar-dock','.lunar-events','.moon-cycle','.skytitle','.skybody'].map(s=>s+':'+H(sky.querySelector(s))),
  vars:[ov.style.getPropertyValue('--one-top'),ov.dataset.oneFit,ov.dataset.oneUltra,ov.dataset.oneTight,ov.dataset.oneDense,ov._layoutHeight,ov._fitMeasurement&&JSON.stringify(ov._fitMeasurement)],
  labels:[...sky.querySelectorAll('.solar-events .event-item>span')].map(s=>s.textContent).join('/'),cw:document.documentElement.clientWidth,iw:innerWidth,sh:document.documentElement.scrollHeight,dpr:devicePixelRatio,
  fonts:document.fonts?.status,imgs:[...r.querySelectorAll('.sky-panel img')].filter(i=>!i.complete).length,gridRows:getComputedStyle(sky).gridTemplateRows,skybody:sky.querySelector('.skybody')&&getComputedStyle(sky.querySelector('.skybody')).gridTemplateRows}}'''
# 1) instrumentation into page(): after the page is ready
src=src.replace("    p.evaluate(\"window.__upd=setInterval(()=>demoCard._update&&demoCard._update(),400)\");p.wait_for_timeout(1200);return p",
 "    p.evaluate(\"window.__upd=setInterval(()=>demoCard._update&&demoCard._update(),400)\");p.evaluate(INSTR);p.wait_for_timeout(1200);return p",1)
assert 'p.evaluate(INSTR)' in src
# 2) raw geometry before/after each return
src=src.replace("            start=p.evaluate(RECORD,1500)\n","            start=p.evaluate(RECORD,1500);raw0=p.evaluate(RAW)\n",1)
src=src.replace("                check(f'return-same-layout-{tag}-{k}',rec['state']==start['state'],{'start':start['state'],'after':rec['state']})",
 "                raw1=p.evaluate(RAW);DIAG.setdefault('returns',[]).append({'tag':tag,'k':k,'same':rec['state']==start['state'],'start':start['state'],'after':rec['state'],'raw0':raw0,'raw1':raw1})\n                check(f'return-same-layout-{tag}-{k}',rec['state']==start['state'],{'start':start['state'],'after':rec['state']})",1)
# 3) mask timeline around the close click (sampled, no extra refresh triggers)
old="    p.locator('weather-station-premium .sky-panel [data-lunar-toggle]').click(timeout=8000);p.wait_for_timeout(250)\n    g2="
assert src.count(old)==1
src=src.replace(old,"    p.evaluate(\"window.__diag.mark=performance.now()-window.__diag.t0\");p.locator('weather-station-premium .sky-panel [data-lunar-toggle]').click(timeout=8000);p.evaluate(\"window.__diag.clicked=performance.now()-window.__diag.t0\");p.wait_for_timeout(250)\n    g2=")
src=src.replace("    check('lunar-glass-zone-gone-when-closed',not g2['zone'] and g2['open']=='false',g2)",
 "    samples=[];import time as _t\n    for _ in range(20):samples.append(p.evaluate(\"()=>[Math.round(performance.now()-__diag.t0),__diag.mask(),demoCard.shadowRoot.querySelector('[data-lunar-dock]').dataset.open]\"));p.wait_for_timeout(100)\n    DIAG['mask']={'g2':g2,'mark':p.evaluate('__diag.mark'),'clicked':p.evaluate('__diag.clicked'),'samples':samples,'log':p.evaluate('__diag.log.slice(-160)'),'frames':p.evaluate('__diag.frames.slice(-200)')}\n    check('lunar-glass-zone-gone-when-closed',not g2['zone'] and g2['open']=='false',g2)",1)
src=src.replace("results={};errors=[]","results={};errors=[];DIAG={}\nINSTR="+repr(INSTR)+"\nRAW="+repr(RAW),1)
src=src.replace("out=R/'deliveries/","out=R/'deliveries/diag-orig/",1)
# write diag json at the end
tail="\n(R/'deliveries/diag'/a.browser).mkdir(parents=True,exist_ok=True);(R/'deliveries/diag'/a.browser/'diag.json').write_text(json.dumps({'results':results,'diag':DIAG,'errors':errors},ensure_ascii=False,indent=1))\nM=DIAG.get('mask',{})\nprint('DIAG-G2',M.get('g2'),'mark',M.get('mark'),'clicked',M.get('clicked'))\nprint('DIAG-SAMPLES',json.dumps([(x[0],x[1] and x[1]['black'],x[2]) for x in M.get('samples',[])]))\nfor e in M.get('log',[]):\n    if e[0]>=(M.get('mark') or 0)-150:print('DIAG-LOG',json.dumps(e,ensure_ascii=False))\nfr=M.get('frames',[]);print('DIAG-FRAMES',len(fr),'mean',round(sum(fr)/max(1,len(fr)),1),'max',max(fr or [0]),'over100',sum(1 for x in fr if x>100),'last40',fr[-40:])\nfor x in DIAG.get('returns',[]):\n    if not x['same']:print('DIAG-RETURN',json.dumps(x,ensure_ascii=False)[:3000])\n"
k=src.index("bad=[k for k,v in results.items() if not v]");src=src[:k]+tail.lstrip('\n')+src[k:]
p=R/'tools/diag-v356-layout.py';p.write_text(src,encoding='utf-8');print('written',p)
