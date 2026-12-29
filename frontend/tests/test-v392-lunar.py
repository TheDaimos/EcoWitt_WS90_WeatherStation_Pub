"""V3.9.2 WSP-LUNAR-ENGINE-001: Dynamic Lunar Engine in the real installed ESM card (simulated HA only).

Christian Köhler, ursprünglicher Schöpfer und Projektgründer.

Checks, per responsive profile (320 … 1440, portrait and landscape):
  - moon window (lunar overlay) opens without changing card or page height, 8 legend items + title rendered by the engine
  - every legend image is an engine object URL rendered at device resolution (no upscaling of the tile)
  - current phase item carries data-lunar="now"; eye icon / chevron artwork untouched (graphic-quality hybrid)
  - live sky marker (<image>) is rendered by the engine
  - no request for retired assets (moon-0..7, blood-moon key frames, old extra PNGs), no 404, no page error
  - quality switch normal/high/extra changes the engine tier, cache stays bounded
  - closing the overlay releases nothing still shown; repeated open/close does not grow object URLs
Usage: python3 test-v392-lunar.py --out <dir> [--gallery <dir>]
"""
import argparse, functools, http.server, json, re, threading
from pathlib import Path
from playwright.sync_api import sync_playwright
from browser_support import launch

ap = argparse.ArgumentParser(); ap.add_argument('--browser', default='chromium'); ap.add_argument('--out', type=Path, required=True); ap.add_argument('--gallery', type=Path)
args = ap.parse_args()
F = Path(__file__).resolve().parents[1]; OUT = args.out.resolve(); OUT.mkdir(parents=True, exist_ok=True)
GAL = args.gallery.resolve() if args.gallery else None
if GAL: GAL.mkdir(parents=True, exist_ok=True)


class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass


server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Handler, directory=str(F)))
threading.Thread(target=server.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{server.server_port}/demo.html'
results = {}
H_JS = "({card:demoCard.shadowRoot.querySelector('ha-card').getBoundingClientRect().height,page:document.documentElement.scrollHeight})"


def settled(page):
    """Layout height after asynchronous sky/glass updates have settled (unchanged over 3 × 150 ms)."""
    last, same = None, 0
    for _ in range(40):
        cur = page.evaluate(H_JS)
        same = same + 1 if cur == last else 0
        if same >= 3: return cur
        last = cur; page.wait_for_timeout(150)
    return last


def check(name, cond, detail=None):
    results[name] = results.get(name, True) and bool(cond)
    if not cond: print('DETAIL', name, json.dumps(detail, default=str)[:900])
    assert cond, (name, detail)


RETIRED = re.compile(r'/(moon-[0-7]\.(png|webp)|astronomy/blood-moon/|blood-moon/blood-moon-0\d|assets/quality/extra/moon-)')
PROFILES = [('320p', 320, 640), ('360p', 360, 800), ('390p', 390, 844), ('480p', 480, 900), ('768p', 768, 1024), ('900l', 900, 700),
            ('1024l', 1024, 768), ('1440l', 1440, 900), ('844l', 844, 390), ('1024p', 1024, 1366)]
LEGEND_JS = """()=>{const r=demoCard.shadowRoot,dpr=devicePixelRatio;return [...r.querySelectorAll('.moon-cycle [data-lunar]')].map(e=>{const b=e.getBoundingClientRect();
 return {spec:e.getAttribute('data-lunar'),src:(e.currentSrc||e.src||'').slice(0,5),url:e.dataset.lunarUrl||'',nw:e.naturalWidth,css:b.width,dpr,current:!!e.closest('.is-current')}})}"""
with sync_playwright() as pw:
    browser = launch(getattr(pw, args.browser))
    for dpr in (1, 2):
        # DPR 2 also runs with prefers-reduced-motion: reduce (touch device profile)
        page = browser.new_page(viewport={'width': 1180, 'height': 820}, device_scale_factor=dpr, has_touch=True, reduced_motion='reduce' if dpr == 2 else 'no-preference')
        page.set_default_timeout(15000)
        errors, requests, bad = [], [], []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('console', lambda m: errors.append('console: ' + m.text) if m.type == 'error' and 'openfreemap' not in m.text and 'ERR_' not in m.text and 'Failed to load resource' not in m.text else None)  # HTTP failures are checked via responses (favicon is not reported there)
        page.on('request', lambda r: requests.append(r.url))
        page.on('response', lambda r: bad.append((r.status, r.url)) if r.status >= 400 and r.url.startswith('http://127.0.0.1') else None)
        page.goto(URL); page.wait_for_function("window.demoCard && demoCard.shadowRoot && demoCard.shadowRoot.querySelector('[data-lunar-toggle]')", timeout=60000)
        page.wait_for_timeout(800)
        for _ in range(3):
            if page.locator('dialog.menu[open] [data-close-menu]').count(): page.locator('dialog.menu[open] [data-close-menu]').first.click(); page.wait_for_timeout(250)
        for name, w, h in PROFILES:
            page.set_viewport_size({'width': w, 'height': h}); page.evaluate("demoCard._setPreset('one_pager')"); page.wait_for_timeout(350)
            before = settled(page)
            page.locator('[data-lunar-toggle]').first.click(); page.locator('.moon-cycle').first.wait_for()
            page.wait_for_function("[...demoCard.shadowRoot.querySelectorAll('.moon-cycle [data-lunar]')].every(e=>e.dataset.lunarUrl&&e.complete&&e.naturalWidth>1)", timeout=20000)
            after = settled(page)
            check('overlay_keeps_card_height', abs(after['card'] - before['card']) <= 1 and abs(after['page'] - before['page']) <= 1, (name, dpr, before, after))
            legend = page.evaluate(LEGEND_JS)
            check('legend_items', len(legend) == 9 and sum(1 for l in legend if l['spec'] == 'now') == 1, (name, legend))
            check('legend_engine_urls', all(l['src'] == 'blob:' and l['url'].startswith('blob:') for l in legend), (name, legend))
            # device-exact tiles: never fewer tile pixels than device pixels (tile ≥ css×dpr, capped by the master)
            lowres=[l for l in legend if l['css']>0 and l['nw'] < min(round(l['css'] * l['dpr']) - 1, 768)]
            check('legend_device_resolution', not lowres and all(l['nw'] >= min(round(l['css'] * l['dpr']) - 1, 768) for l in legend if l['css'] > 0), (name, lowres))
            check('current_is_now', all(l['spec'] == 'now' for l in legend if l['current']) and any(l['current'] for l in legend), (name, legend))
            check('no_page_overflow', page.evaluate('document.documentElement.scrollWidth<=innerWidth+1'), name)
            page.locator('ha-card').screenshot(path=str(OUT / f'lunar-{name}-dpr{dpr}.png'))
            if GAL and dpr == 2: page.locator('ha-card').screenshot(path=str(GAL / f'karte-{name}-mondfenster.png'), scale='css')
            icons = page.evaluate("[...demoCard.shadowRoot.querySelectorAll('.lunar-toggle img, .moon-cycle img:not([data-lunar])')].map(i=>i.getAttribute('src').split('/').pop().split('?')[0])")
            check('original_eye_and_chevron_artwork', 'lunar-chevron.webp' in icons and 'sensor-eye-open.png' in icons, (name, icons))
            page.locator('[data-lunar-toggle]').first.click()
            # the closing transition takes ~0.4–0.8 s in 3.9.1 and 3.9.2 alike; it must end, leaving nothing visible
            try: page.wait_for_function("(()=>{const m=demoCard.shadowRoot.querySelector('.moon-cycle');const s=m&&getComputedStyle(m);return !m||s.visibility==='hidden'||s.opacity==='0'||s.display==='none'})()", timeout=2500)
            except Exception: pass
            closed = page.evaluate("(()=>{const r=demoCard.shadowRoot,d=r.querySelector('[data-lunar-dock]'),m=r.querySelector('.moon-cycle');const s=m&&getComputedStyle(m),vis=m&&m.getClientRects().length&&s.visibility!=='hidden'&&s.opacity!=='0'&&m.getBoundingClientRect().height>2;return {open:d?.dataset.open,visible:!!vis,aria:m?.getAttribute('aria-hidden')}})()")
            check('closed_leaves_no_moon_window', closed['open'] != 'true' and not closed['visible'], (name, closed))
        # live sky marker
        page.set_viewport_size({'width': 1280, 'height': 900}); page.wait_for_timeout(300)
        page.evaluate("demoCard._skyMinute=null;demoCard._updateSky()")
        page.wait_for_function("(()=>{const i=demoCard.shadowRoot.querySelector('[data-sky] image[data-lunar]');return !i||(i.getAttribute('href')||'').startsWith('blob:')})()", timeout=20000)
        sky = page.evaluate("(()=>{const i=demoCard.shadowRoot.querySelector('[data-sky] image[data-lunar]');return i?{href:i.getAttribute('href').slice(0,5),src:i.dataset.lunarSource}:null})()")
        check('sky_marker_engine', sky is None or sky['href'] == 'blob:', sky)
        # quality switch and bounded caches; repeated open/close does not grow URLs without bound
        tiers = {}
        for q in ('normal', 'extra', 'high'):
            page.evaluate(f"demoCard._setGraphicQuality('{q}')"); page.locator('[data-lunar-toggle]').first.click(); page.locator('.moon-cycle').first.wait_for()
            page.wait_for_function("[...demoCard.shadowRoot.querySelectorAll('.moon-cycle [data-lunar]')].every(e=>e.dataset.lunarUrl&&e.complete)", timeout=20000)
            st = page.evaluate("import('./lunar-engine/lunar-engine.js?v=3.9.2').then(m=>m.sharedLunarEngine().stats())")
            big = page.evaluate("import('./lunar-engine/lunar-engine.js?v=3.9.2').then(m=>m.sharedLunarEngine().tileSize(440,{dpr:3,quality:demoCard._graphicQuality}))")
            tiers[q] = {'card_quality': page.evaluate('demoCard._graphicQuality'), 'tier_for_440css_dpr3': big['tier'], 'tile_px': big['N'], 'masters': st['assets']['masters']['entries'], 'urls': st['urls']['entries'], 'tiles': st['tiles']['entries'], 'bytes': st['tiles']['bytes']}
            page.locator('[data-lunar-toggle]').first.click(); page.wait_for_timeout(120)
        for k in range(12):
            page.locator('[data-lunar-toggle]').first.click(); page.wait_for_timeout(60); page.locator('[data-lunar-toggle]').first.click(); page.wait_for_timeout(40)
        st = page.evaluate("import('./lunar-engine/lunar-engine.js?v=3.9.2').then(m=>m.sharedLunarEngine().stats())")
        # small legend tiles always use the smallest sufficient master; the selected quality caps large tiles
        check('quality_switch_tiers', all(tiers[q]['card_quality'] == q and tiers[q]['tier_for_440css_dpr3'] == q for q in tiers), tiers)
        check('caches_bounded', st['urls']['entries'] <= 40 and st['tiles']['entries'] <= 64 and st['tiles']['bytes'] <= 24 * 1024 * 1024 and st['assets']['masters']['entries'] <= 6, st)
        # 30 minute-rebuilds of the sky markup: references = one per element showing a URL + one 'last' per spec (≤ 10 specs);
        # URLs still referenced must be exactly those on screen (+4 for renders in flight)
        for _ in range(30): page.evaluate("demoCard._skyMinute=null;demoCard._atmoKey=null;demoCard._updateSky();demoCard._updateAtmosphere()"); page.wait_for_timeout(30)
        page.wait_for_timeout(300); page.evaluate("demoCard._skyMinute=null;demoCard._updateSky()"); page.wait_for_timeout(300)
        refs = page.evaluate("""import('./lunar-engine/lunar-engine.js?v=3.9.2').then(m=>{const e=m.sharedLunarEngine();let refs=0,held=0;for(const v of e.urls.map.values()){refs+=v.value.refs;if(v.value.refs>0)held++;}
          const shown=new Set([...demoCard.shadowRoot.querySelectorAll('[data-lunar-url]')].map(x=>x.dataset.lunarUrl));return {refs,held,shown:shown.size,elements:demoCard.shadowRoot.querySelectorAll('[data-lunar-url]').length}})""")
        check('object_url_refs_bounded', refs['refs'] <= refs['elements'] + 10 and refs['held'] <= refs['shown'] + 4, refs)
        retired = [u for u in requests if RETIRED.search(u)]
        check('no_retired_asset_requests', not retired, retired[:5])
        check('no_http_errors', not bad, bad[:5])
        check('no_page_errors', not errors, errors[:5])
        (OUT / f'lunar-engine-stats-dpr{dpr}.json').write_text(json.dumps({'stats': st, 'tiers': tiers, 'lunar_requests': sorted({u.split('?')[0].split('/frontend/')[-1].split(f':{server.server_port}/')[-1] for u in requests if 'lunar' in u})}, indent=1))
        page.close()
    browser.close()
(OUT / 'results-v392-lunar.json').write_text(json.dumps(results, indent=1))
print(f'PASS V3.9.2 Dynamic Lunar Engine: {len(results)} checks, {len(PROFILES)} profiles × DPR 1/2')
