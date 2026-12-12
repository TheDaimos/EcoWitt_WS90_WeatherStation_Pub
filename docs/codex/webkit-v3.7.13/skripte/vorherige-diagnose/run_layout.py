"""External diagnostic launcher. Does not edit the repository's tests or assertions."""
import argparse, datetime, hashlib, json, os, runpy, sys, shutil, traceback
from pathlib import Path

ap = argparse.ArgumentParser()
ap.add_argument('repo', type=Path)
ap.add_argument('--browser', default='webkit')
ap.add_argument('--at', default='2026-12-12T12:00:00+00:00')
ap.add_argument('--label', required=True)
ap.add_argument('--css', type=Path)
ap.add_argument('--trace-carousel', action='store_true')
a = ap.parse_args()
base = Path(__file__).resolve().parent
logs = base / 'evidence' / a.label
logs.mkdir(parents=True, exist_ok=True)
fixed = datetime.datetime.fromisoformat(a.at)
original_datetime = datetime.datetime
class FixedDatetime(original_datetime):
    @classmethod
    def now(cls, tz=None):
        value = original_datetime.fromtimestamp(fixed.timestamp(), datetime.timezone.utc)
        return value.astimezone(tz) if tz else value.astimezone().replace(tzinfo=None)
datetime.datetime = FixedDatetime
from playwright.sync_api import Browser
from playwright.sync_api import Page
if a.trace_carousel:
    original_evaluate = Page.evaluate
    def trace_evaluate(self, expression, arg=None):
        if isinstance(expression,str) and 'overlap:vis.some' in expression and 'navInCard:' in expression:
            detail="""()=>{const el=demoCard.shadowRoot.querySelector('[data-aie-center]'),R=e=>{const x=e.getBoundingClientRect();return {x:x.x,y:x.y,w:x.width,h:x.height,right:x.right}},cs=getComputedStyle(el);return {center:R(el),columns:cs.gridTemplateColumns,gap:cs.columnGap,data:{...el.dataset},buttons:[...el.querySelectorAll(':scope>button[data-aie-open]')].map(b=>{const n=b.querySelector('.name'),s=getComputedStyle(b);return {key:b.dataset.aieOpen,style:b.style.cssText,className:b.className,rect:R(b),name:n.textContent,nameRect:R(n),nameStyle:n.style.cssText,fit:n.dataset.wspFit,computed:{display:s.display,width:s.width,maxWidth:s.maxWidth,gridColumn:s.gridColumn,transform:s.transform,position:s.position},animations:b.getAnimations().map(a=>({state:a.playState,currentTime:a.currentTime,timing:a.effect.getComputedTiming(),frames:a.effect.getKeyframes()}))}})}}"""
            captured=original_evaluate(self,'()=>({original:('+expression+')(),detail:('+detail+')()})',arg)
            count=len(list(logs.glob('carousel-eval-*.json')))
            width=(self.viewport_size or {}).get('width','unknown')
            (logs/f'carousel-eval-{count:02d}-{width}.json').write_text(json.dumps(captured,ensure_ascii=False,indent=2),encoding='utf-8')
            return captured['original']
        return original_evaluate(self,expression,arg)
    Page.evaluate=trace_evaluate
original_new_page = Browser.new_page
def fixed_page(self, *args, **kwargs):
    p = original_new_page(self, *args, **kwargs)
    p.clock.set_fixed_time(fixed)
    if a.css:
        original_goto = p.goto
        def inject_goto(*args, **kwargs):
            result = original_goto(*args, **kwargs)
            p.wait_for_function('window.demoCard&&demoCard.shadowRoot.querySelector(".overview")',timeout=60000)
            p.evaluate("css=>{const s=document.createElement('style');s.textContent=css;demoCard.shadowRoot.appendChild(s)}", a.css.read_text())
            return result
        p.goto = inject_goto
    return p
Browser.new_page = fixed_page
test = a.repo.resolve() / 'tools/test-v351-layout.py'
(logs / 'invocation.json').write_text(json.dumps({
    'test':str(test), 'test_sha256':hashlib.sha256(test.read_bytes()).hexdigest(),
    'clock':a.at, 'browser':a.browser, 'platform':sys.platform, 'css':str(a.css) if a.css else None,
    'note':'Unmodified test, external fixed clock for ALL pages; timers continue running.'
}, indent=2))
class Tee:
    def __init__(self, stream, file): self.stream, self.file = stream, file
    def write(self, s): self.stream.write(s); self.file.write(s); self.file.flush()
    def flush(self): self.stream.flush(); self.file.flush()
os.chdir(a.repo)
sys.argv = [str(test), '--browser', a.browser]
with (logs / 'console.log').open('w', encoding='utf-8') as log:
    original_stdout, original_stderr = sys.stdout, sys.stderr
    sys.stdout = Tee(sys.stdout, log)
    sys.stderr = Tee(sys.stderr, log)
    print('DIAGNOSTIC CLOCK', a.at, 'TEST SHA256', hashlib.sha256(test.read_bytes()).hexdigest(), flush=True)
    try:
        runpy.run_path(str(test), run_name='__main__')
    except BaseException as exc:
        if not isinstance(exc,SystemExit) or exc.code:
            (logs/'termination.txt').write_text(traceback.format_exc(),encoding='utf-8')
            tb=exc.__traceback__
            while tb:
                g=tb.tb_frame.f_globals
                if tb.tb_frame.f_code.co_filename==str(test) and 'results' in g:
                    (logs/'partial-results.json').write_text(json.dumps({'complete':False,'results':g['results'],'errors':g.get('errors',[])},indent=2))
                    break
                tb=tb.tb_next
        raise
    finally:
        version=(a.repo/'VERSION').read_text().strip().split()[0]
        source=a.repo/'deliveries'/('V'+version)/'qa'/a.browser
        if source.exists():shutil.copytree(source,logs/'suite-artifacts',dirs_exist_ok=True)
        sys.stdout, sys.stderr = original_stdout, original_stderr
