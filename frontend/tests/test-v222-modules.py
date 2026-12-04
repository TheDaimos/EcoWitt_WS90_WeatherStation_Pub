"""Serve actual ES modules/assets over HTTP; no generated-bundle substitution."""
import functools
import http.server
import re
import sys
import threading
from pathlib import Path
from playwright.sync_api import sync_playwright
from browser_support import launch

F=Path(sys.argv[1]).resolve() if len(sys.argv)>1 else Path(__file__).resolve().parents[1]
VERSION=re.search(r"VERSION='([^']+)'",(F/'weather-station-premium.js').read_text(encoding='utf-8')).group(1)
class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*args):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Handler,directory=str(F)))
thread=threading.Thread(target=server.serve_forever,daemon=True);thread.start()
try:
    with sync_playwright() as pw:
        browser=launch(pw.chromium)
        page=browser.new_page(viewport={'width':1180,'height':820},reduced_motion='reduce')
        errors=[];failures=[];loaded=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.on('response',lambda r:failures.append((r.status,r.url)) if r.status>=400 and not r.url.endswith('favicon.ico') else loaded.append(r.url))
        page.goto(f'http://127.0.0.1:{server.server_port}/demo.html')
        page.wait_for_function('window.demoCard && demoCard._glass')
        page.evaluate('window.glassBefore=demoCard._glass;window.compassBefore=demoCard._spring;demoCard.setConfig(demoCard._config)')
        assert page.evaluate('demoCard._glass===glassBefore && demoCard._spring===compassBefore'),'Identical HA configuration rebuilt live resources'
        page.locator('[data-system-toggle]').click()
        assert page.locator('[data-system-toggle]').get_attribute('aria-expanded')=='true'
        page.locator('[data-diag-gear]').click()
        page.locator('[data-aie-tab=icons]').click()
        assert page.locator('[data-aie-icon]').count()==38
        page.wait_for_timeout(200)
        assert not errors,errors
        assert not failures,failures
        for module in ['configuration-model.js','configuration-center.js','station-controls.js','moon-material.js','premium-buttons.js','sky-evidence.js','weather-effects.js','weather-effects-classic.js','weather-effects-plus.js','aie.js']:
            assert any(module+'?v='+VERSION in url for url in loaded),module
        assert any('system-chevron-silver.webp' in url for url in loaded)
        # A fixed 200ms delay is not sufficient on a cold remote runner. Keep the
        # exact image count and native dimension assertion, but wait for decoding.
        images=page.locator('[data-aie-icon] img')
        assert images.count()==38
        page.wait_for_function("""()=>{const imgs=[...demoCard.shadowRoot.querySelectorAll('[data-aie-icon] img')];return imgs.length===38&&imgs.every(im=>im.complete)}""",timeout=30000)
        results=images.evaluate_all('(images)=>images.map(im=>({src:im.getAttribute("src"),width:im.naturalWidth,complete:im.complete}))')
        assert all(im['complete'] and im['width']==512 for im in results),results
        page.locator('[data-aie-tab=sources]').click()
        assert page.locator('[data-aie-copy]').first.evaluate("el=>getComputedStyle(el).textTransform")=='none','Technical identifiers must retain literal case'
        browser.close()
finally:
    server.shutdown();server.server_close();thread.join(timeout=3)
print('PASS: actual HTTP ES modules, consistent current version imports, original raster chevron, 38 decoded icons, no failed requests/JS errors and no rebuild for identical configuration')
