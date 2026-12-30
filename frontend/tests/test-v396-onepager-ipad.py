"""V3.9.6 · One-Pager auf iPads ohne Scrollen (Demo mit simulierten Werten, HA-Kopfzeile 56 px abgezogen).

Christian Köhler, ursprünglicher Schöpfer und Projektgründer.

Aufruf: python3 frontend/tests/test-v395-onepager-ipad.py [Bildordner]   (vorher: python3 tools/build-demo.py)
Simuliert: Werte und Browser (Chromium). Safari/WebKit auf echten iPads und die Companion-App prüft Christian.
"""
from pathlib import Path
import sys
from playwright.sync_api import sync_playwright
from browser_support import launch

ROOT = Path(__file__).resolve().parents[1]
out = Path(sys.argv[1]) if len(sys.argv) > 1 else None
HEADER = 56
IPADS = [('ipad-mini', 744, 1133), ('ipad-11', 820, 1180), ('ipad-pro-11', 834, 1194), ('ipad-pro-13', 1032, 1376)]
STATE = """()=>{const r=demoCard.shadowRoot,ov=r.querySelector('.overview'),c=r.querySelector('ha-card'),sh=r.querySelector('.shell'),h=sh.querySelector(':scope>header');
 return {card:c.getBoundingClientRect().height,vh:innerHeight,doc:document.documentElement.scrollHeight,zoom:+(ov.dataset.oneZoom||1),fit:ov.dataset.oneFit,
  headerZoom:getComputedStyle(h).zoom,ovZoom:getComputedStyle(ov).zoom,overflowX:document.documentElement.scrollWidth>innerWidth+1,hidden:ov.hidden}}"""
fails = []
def check(ok, text):
    print(('OK   ' if ok else 'FAIL ') + text, flush=True)
    if not ok: fails.append(text)

with sync_playwright() as pw:
    b = launch(pw.chromium); page = b.new_page(viewport={'width': 1180, 'height': 764}, reduced_motion='reduce'); page.set_default_timeout(60000)
    errors = []; page.on('pageerror', lambda e: errors.append(str(e)))
    page.set_content((ROOT / 'demo-standalone.html').read_text(encoding='utf-8')); page.wait_for_function("window.demoCard && demoCard.shadowRoot.querySelector('.overview')")
    page.evaluate("""document.querySelector('.note').style.display='none';const m=document.querySelector('main');Object.assign(m.style,{padding:'0',margin:'0',width:'100%',maxWidth:'none'});document.body.style.margin='0';
     const mm=demoCard.shadowRoot.querySelector('.menu');if(mm&&!mm.hidden){mm.querySelector('[data-close-menu]')?.click();mm.hidden=true;mm.open&&mm.close?.();}""")
    for name, w, h in IPADS:
        for orient, (vw, vh) in (('hoch', (w, h)), ('quer', (h, w))):
            page.set_viewport_size({'width': vw, 'height': vh - HEADER}); page.evaluate("demoCard._setPreset('one_pager');window.scrollTo(0,0)"); page.wait_for_timeout(1300)
            s = page.evaluate(STATE)
            check(s['card'] <= s['vh'] + 1 and s['doc'] <= s['vh'] + 1 and not s['overflowX'] and s['zoom'] >= .78,
                  f"{name} {orient} {vw}×{vh - HEADER}: Karte {s['card']:.0f} px ≤ {s['vh']} px ohne Scrollen (zoom {s['zoom']}, eingepasst {s['fit']})")
            if out: out.mkdir(parents=True, exist_ok=True); page.screenshot(path=str(out / f'v396-{name}-{orient}.png'))
    # Stabil: keine weitere Änderung ohne Größenänderung (iPad 11 quer, verkleinert)
    page.set_viewport_size({'width': 1180, 'height': 764}); page.wait_for_timeout(1300); before = page.evaluate(STATE)
    page.wait_for_timeout(2500); z1 = page.evaluate(STATE)['zoom']
    check(before['zoom'] < 1 and before['zoom'] == z1, f"ruhig ohne Größenänderung ({before['zoom']} → {z1})")
    # Detailansicht: Kopf nicht verkleinert; zurück: wieder eingepasst
    page.evaluate("demoCard._detail('temperature')"); page.wait_for_timeout(900); d = page.evaluate(STATE)
    check(d['hidden'] and d['headerZoom'] in ('1', 'normal'), f"Detailansicht: Kopf in voller Größe (zoom {d['headerZoom']})")
    page.evaluate("demoCard.shadowRoot.querySelector('[data-back]').click()"); page.wait_for_timeout(1500); a = page.evaluate(STATE)
    check(not a['hidden'] and a['card'] <= a['vh'] + 1 and abs(a['zoom'] - before['zoom']) < .02, f"zurück zum One-Pager: wieder ohne Scrollen (zoom {a['zoom']})")
    # Telefone unverändert; fit_screen: false schaltet ab
    page.set_viewport_size({'width': 390, 'height': 788}); page.wait_for_timeout(1300); p = page.evaluate(STATE)
    check(p['zoom'] == 1 and p['ovZoom'] in ('1', 'normal'), f"Telefon 390 px: kein Verkleinern (zoom {p['zoom']})")
    page.evaluate("demoCard._config={...demoCard._config,one_pager:{...(demoCard._config.one_pager||{}),fit_screen:false}}"); page.set_viewport_size({'width': 1180, 'height': 764}); page.wait_for_timeout(1500); o = page.evaluate(STATE)
    check(before['zoom'] < 1 and o['zoom'] == 1, f"one_pager.fit_screen: false – kein Verkleinern (zoom {o['zoom']})")
    check(not errors, f"keine Seitenfehler {errors[:2]}")
    b.close()
print(f"\n{len(fails)} Fehler"); sys.exit(1 if fails else 0)
