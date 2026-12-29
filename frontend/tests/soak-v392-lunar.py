"""V3.9.2 WSP-LUNAR-ENGINE-001 soak run (simulated HA, real installed ESM card).

Christian Köhler, ursprünglicher Schöpfer und Projektgründer.

Runs the demo card for --minutes with an accelerated clock (x60: one real second = one simulated minute, so
2 h ≈ 5 simulated days with every phase/orientation change), toggles the moon window, switches quality,
forces sky/atmosphere rebinds, and samples JS heap, DOM nodes, engine caches and object URLs once a minute.
Pass criteria: no page error, bounded caches, no monotonic heap/URL/DOM growth (last-quarter median vs
second-quarter median within the stated tolerance), render p90 below budget.
Usage: python3 soak-v392-lunar.py --minutes 125 --out <dir>
"""
import argparse, functools, http.server, json, statistics, threading, time
from pathlib import Path
from playwright.sync_api import sync_playwright
from browser_support import launch

ap = argparse.ArgumentParser(); ap.add_argument('--minutes', type=float, default=125); ap.add_argument('--out', type=Path, required=True)
args = ap.parse_args(); F = Path(__file__).resolve().parents[1]; OUT = args.out.resolve(); OUT.mkdir(parents=True, exist_ok=True)


class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass


srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Handler, directory=str(F)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
CLOCK = "(()=>{const t0=Date.now(),p0=performance.now(),N=Date.now;Date.now=()=>t0+(performance.now()-p0)*60;})()"
samples, errors = [], []
with sync_playwright() as pw:
    b = launch(pw.chromium)
    pg = b.new_page(viewport={'width': 1024, 'height': 900}, device_scale_factor=2)
    pg.add_init_script(CLOCK)
    pg.on('pageerror', lambda e: errors.append(str(e)))
    cdp = pg.context.new_cdp_session(pg); cdp.send('Performance.enable')
    pg.goto(f'http://127.0.0.1:{srv.server_port}/demo.html'); pg.wait_for_function("window.demoCard && demoCard.shadowRoot.querySelector('[data-lunar-toggle]')", timeout=60000)
    pg.wait_for_timeout(1000)
    for _ in range(3):
        if pg.locator('dialog.menu[open] [data-close-menu]').count(): pg.locator('dialog.menu[open] [data-close-menu]').first.click(); pg.wait_for_timeout(250)
    pg.evaluate("demoCard._setPreset('one_pager')")
    start = time.time(); end = start + args.minutes * 60; k = 0; next_sample = start
    qualities = ['high', 'normal', 'extra', 'high']
    while time.time() < end:
        k += 1
        pg.locator('[data-lunar-toggle]').first.click(); pg.wait_for_timeout(700)
        pg.evaluate("demoCard._skyMinute=null;demoCard._atmoKey=null;demoCard._updateSky();demoCard._updateAtmosphere()")
        pg.locator('[data-lunar-toggle]').first.click(); pg.wait_for_timeout(1300)
        if k % 30 == 0: pg.evaluate(f"demoCard._setGraphicQuality('{qualities[(k // 30) % 4]}')")
        if time.time() >= next_sample:
            next_sample += 60
            pg.evaluate("window.gc&&gc()")
            m = {x['name']: x['value'] for x in cdp.send('Performance.getMetrics')['metrics']}
            st = pg.evaluate("import('./lunar-engine/lunar-engine.js?v=3.9.2').then(m=>{const e=m.sharedLunarEngine(),s=e.stats();let refs=0,held=0;for(const v of e.urls.map.values()){refs+=v.value.refs;if(v.value.refs>0)held++;}s.refs=refs;s.held=held;s.shown=demoCard.shadowRoot.querySelectorAll('[data-lunar-url]').length;return s})")
            samples.append({'t_min': round((time.time() - start) / 60, 2), 'sim_time': pg.evaluate('new Date(Date.now()).toISOString()'),
                            'heap_mb': round(m.get('JSHeapUsedSize', 0) / 1048576, 2), 'dom_nodes': int(m.get('Nodes', 0)), 'listeners': int(m.get('JSEventListeners', 0)),
                            'renders': st['renders'], 'render_p90_ms': st['render_ms']['p90'], 'render_median_ms': st['render_ms']['median'],
                            'tiles': st['tiles']['entries'], 'tile_mb': round(st['tiles']['bytes'] / 1048576, 2), 'urls': st['urls']['entries'],
                            'masters': st['assets']['masters']['entries'], 'url_refs': st['refs'], 'urls_held': st['held'], 'elements_shown': st['shown'], 'textures': st['assets']['textures']['entries'], 'cycles': k})
            (OUT / 'soak-v392-lunar.json').write_text(json.dumps({'running': True, 'samples': samples, 'errors': errors}, indent=1))
    b.close()


def q(field, part):
    vals = [s[field] for s in samples]; n = len(vals)
    if n < 8: return None
    a, b2 = (n // 4, n // 2) if part == 2 else (3 * n // 4, n)
    return statistics.median(vals[a:b2])


verdict = {
    'minutes': args.minutes, 'samples': len(samples), 'cycles': samples[-1]['cycles'] if samples else 0, 'page_errors': errors,
    'heap_q2_mb': q('heap_mb', 2), 'heap_q4_mb': q('heap_mb', 4), 'dom_q2': q('dom_nodes', 2), 'dom_q4': q('dom_nodes', 4),
    'max_urls': max(s['urls'] for s in samples), 'max_tiles': max(s['tiles'] for s in samples), 'max_tile_mb': max(s['tile_mb'] for s in samples),
    'max_url_refs': max(s['url_refs'] for s in samples), 'max_urls_held_minus_shown': max(s['urls_held'] - s['elements_shown'] for s in samples),
    'max_render_p90_ms': max(s['render_p90_ms'] or 0 for s in samples), 'renders_total': samples[-1]['renders'],
}
ok = (not errors and verdict['max_urls'] <= 40 and verdict['max_tiles'] <= 64 and verdict['max_tile_mb'] <= 24
      and verdict['heap_q4_mb'] <= verdict['heap_q2_mb'] * 1.25 + 4 and verdict['dom_q4'] <= verdict['dom_q2'] * 1.1 + 50
      and verdict['max_render_p90_ms'] < 60 and verdict['max_urls_held_minus_shown'] <= 4)
verdict['pass'] = bool(ok)
(OUT / 'soak-v392-lunar.json').write_text(json.dumps({'running': False, 'verdict': verdict, 'samples': samples, 'errors': errors}, indent=1))
print(('PASS' if ok else 'FAIL'), json.dumps(verdict))
