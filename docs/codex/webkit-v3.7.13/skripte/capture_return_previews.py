"""Capture real browser return states using the original fixture and geometry recorder."""
import ast,datetime,json,os,sys
from pathlib import Path
from playwright.sync_api import Browser,sync_playwright
base=Path(__file__).resolve().parent;repo=Path('/var/tmp/wsp-webkit-3713/repo')
os.environ['PLAYWRIGHT_BROWSERS_PATH']='/var/tmp/wsp-webkit-3712/browsers'
test=repo/'tools/test-v351-layout.py';tree=ast.parse(test.read_text());prefix=[]
for n in tree.body:
    if isinstance(n,ast.With):break
    prefix.append(n)
sys.argv=[str(test)];env={'__file__':str(test)}
exec(compile(ast.Module(body=prefix,type_ignores=[]),str(test),'exec'),env)
original=Browser.new_page
def fixed_page(self,*args,**kwargs):
    p=original(self,*args,**kwargs)
    p.clock.set_fixed_time(datetime.datetime(2026,12,12,12,tzinfo=datetime.timezone.utc))
    return p
Browser.new_page=fixed_page
out=base/'evidence/return-previews';out.mkdir(exist_ok=True);rows=[]
try:
    with sync_playwright() as pw:
        for name in ['webkit','chromium']:
            b=env['launch'](getattr(pw,name))
            for w,h in [(1920,1080),(1366,900)]:
                p=env['page'](b,w,h);c=p.locator('weather-station-premium')
                before=p.evaluate(env['RECORD'],1500)
                c.screenshot(path=str(out/f'{name}-{w}-before.png'))
                p.evaluate("demoCard._detail('pressure')");p.wait_for_timeout(700)
                p.evaluate("demoCard.shadowRoot.querySelector('[data-back]').click()")
                after=p.evaluate(env['RECORD'],3000)
                c.screenshot(path=str(out/f'{name}-{w}-returned.png'))
                rows.append({'browser':name,'viewport':[w,h],'before':before,'after':after,
                             'same':before['state']==after['state'],'simulated_ha':True})
                p.close()
            b.close()
finally:env['srv'].shutdown()
(out/'geometry.json').write_text(json.dumps({'rows':rows,'page_errors':env['errors']},indent=2))
assert len(rows)==4 and all(r['same'] for r in rows) and not env['errors']
print('PASS four returned-state previews, simulated HA, fixed Date 2026-12-12T12:00Z')
