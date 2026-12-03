from pathlib import Path
from playwright.sync_api import sync_playwright
from browser_support import launch, control
p=Path(__file__).resolve().parents[1]
with sync_playwright() as pw:
    browser=launch(pw.chromium);page=browser.new_page(viewport={'width':1366,'height':768});page.set_default_timeout(5000)
    page.evaluate("()=>{const store=new Map();Object.defineProperty(window,'localStorage',{value:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,String(v))},configurable:true});Object.defineProperty(navigator,'clipboard',{value:{writeText:async()=>{throw Error('denied')}},configurable:true});document.execCommand=cmd=>{window.fallbackText=demoCard.shadowRoot.querySelector('textarea').value;return cmd==='copy'}}")
    page.set_content((p/'demo-standalone.html').read_text(encoding='utf-8'));page.wait_for_function('window.demoCard && demoCard.shadowRoot.querySelector("[data-status]").textContent.includes("15/15")');control(page,'[data-status]').click();b=page.locator('[data-diag-copy="sensor.demo_temperature"]');b.click();assert page.evaluate('window.fallbackText')=='sensor.demo_temperature';assert b.get_attribute('data-copy-state')=='ok';print('Mocked clipboard denial, legacy fallback receives exact entity ID: PASS');page.evaluate('document.execCommand=()=>false');b.click();assert b.get_attribute('data-copy-state')=='error';assert b.locator('.diag-copy-feedback').inner_text()=='Kopieren fehlgeschlagen';print('Mocked clipboard denial and failed fallback: PASS');browser.close()
