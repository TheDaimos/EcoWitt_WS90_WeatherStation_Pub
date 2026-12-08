"""Diagnostics only (diag branch): WebKit carousel overlap at 1920/768 — timeline of button rects, current vs V3.5.6-e37f03a station-controls."""
import sys,json,re
from pathlib import Path
R=Path(__file__).resolve().parents[1]
src=(R/'tools/test-v351-layout.py').read_text()
__file__=str(R/'tools/test-v351-layout.py')
exec(compile(src[:src.find('with sync_playwright()')],__file__,'exec'),globals())
from playwright.sync_api import sync_playwright
CLOSE="()=>{for(const m of demoCard.shadowRoot.querySelectorAll('dialog.menu[open]'))m.querySelector('[data-close-menu]')?.click();}"
MANY=re.search(r'MANY="""(.*?)"""',src,re.S).group(1)
CAR=re.search(r'CAR="""(.*?)"""',src,re.S).group(1)
DUMP="""()=>{const el=demoCard.shadowRoot.querySelector('[data-aie-center]'),vis=[...el.querySelectorAll(':scope>button[data-aie-open]')].filter(b=>b.style.display!=='none'&&b.offsetParent);
 return {cols:getComputedStyle(el).gridTemplateColumns,inline:el.style.gridTemplateColumns,w:el.clientWidth,btn:vis.map(b=>{const r=b.getBoundingClientRect(),cs=getComputedStyle(b);return [b.style.gridColumn,Math.round(r.left*10)/10,Math.round(r.right*10)/10,cs.translate+'|'+cs.transform+'|'+cs.transitionProperty+'|'+cs.transitionDuration+'|'+(b.getAnimations?b.getAnimations().map(a=>(a.transitionProperty||a.animationName||a.id||'waapi')+':'+Math.round(a.currentTime||0)).join(','):''),cs.minWidth,b.scrollWidth,b.style.getPropertyValue('--weight'),b.querySelector('.name')?.textContent]})}}"""
with sync_playwright() as pw:
    b=launch(getattr(pw,a.browser))
    for w in [1920,768,1440]:
        p=page(b,w,900);p.evaluate(MANY)
        prev=0
        for t in [0,100,250,500,1000,2500]:
            if t:p.wait_for_timeout(t-prev)
            prev=t
            if t==500:p.evaluate(CLOSE)
            g=p.evaluate(CAR);print(a.browser,w,t,'overlap',g['overlap'],json.dumps(p.evaluate(DUMP)) if g['overlap'] or t in (0,2500) else '',flush=True)
        p.close()
    b.close()
srv.shutdown()
