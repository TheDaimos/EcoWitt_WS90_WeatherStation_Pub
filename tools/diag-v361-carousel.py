"""Diagnostics only (diag branch): WebKit carousel overlap at 768 after the V3.6.1 changes."""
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
SETTLE=re.search(r'SETTLE="""(.*?)"""',src,re.S).group(1)
DUMP="""()=>{const el=demoCard.shadowRoot.querySelector('[data-aie-center]'),vis=[...el.querySelectorAll(':scope>button[data-aie-open]')].filter(b=>b.style.display!=='none'&&b.offsetParent);
 return {cols:getComputedStyle(el).gridTemplateColumns,inline:el.style.gridTemplateColumns,w:el.clientWidth,free:el.dataset.free||'',cap:el._stableCap,capKey:(el._capKey||'').slice(-40),fonts:document.fonts.status,
  btn:vis.map(b=>{const r=b.getBoundingClientRect(),cs=getComputedStyle(b);return [b.style.gridColumn,b.style.getPropertyValue('--slot'),Math.round(r.left*10)/10,Math.round(r.right*10)/10,cs.transform,cs.position,b.style.left,b.getAnimations().length,b.querySelector('.name')?.textContent,b.querySelector('.name')?.scrollWidth,b.querySelector('.name')?.clientWidth]})}}"""
with sync_playwright() as pw:
    b=launch(getattr(pw,a.browser))
    for w in [768,1920]:
        p=page(b,w,900);p.evaluate(MANY);p.wait_for_timeout(500);p.evaluate(CLOSE)
        print(a.browser,w,'settle',p.evaluate(SETTLE),flush=True)
        for t in [0,300,1000,3000]:
            if t:p.wait_for_timeout(t)
            g=p.evaluate(CAR);print(a.browser,w,t,'overlap',g['overlap'],'visible',g['visible'],json.dumps(p.evaluate(DUMP)),flush=True)
        p.close()
    b.close()
srv.shutdown()
