"""Open the generated standalone HTML, not a source archive."""
import json
from pathlib import Path
from playwright.sync_api import sync_playwright
R=Path(__file__).resolve().parents[1];f=R/'frontend/demo-standalone.html'
out=R/'deliveries/V3.0.11/qa'
with sync_playwright() as pw:
    b=pw.chromium.launch(args=['--no-sandbox']);p=b.new_page(viewport={'width':1024,'height':768})
    errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
    p.goto(f.as_uri());p.wait_for_function("window.nativeDemo?.status().ready&&demoCard.frontendVersion==='3.0.11 DEV'",timeout=60000)
    assert not errors,errors
    p.locator('weather-station-premium').screenshot(path=str(out/'standalone.png'))
    b.close()
(out/'standalone.json').write_text(json.dumps({'passed':True,'browser':'chromium','bytes':f.stat().st_size},indent=2)+'\n')
