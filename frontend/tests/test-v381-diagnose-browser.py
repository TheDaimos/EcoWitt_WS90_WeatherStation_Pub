"""Optional real-card layout gate. Requires Playwright browsers and full checkout.

Run from repository root:
  python frontend/tests/test-v381-diagnose-browser.py --browser chromium
  python frontend/tests/test-v381-diagnose-browser.py --browser webkit
Uses only the existing demo's simulated HA data, no actual WR requests.
"""
import argparse
import functools
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument("--browser", choices=("chromium", "webkit"), default="chromium")
args = parser.parse_args()
root = Path(__file__).resolve().parents[2]
server = ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(SimpleHTTPRequestHandler, directory=str(root)))
Thread(target=server.serve_forever, daemon=True).start()
try:
    with sync_playwright() as p:
        browser = getattr(p, args.browser).launch()
        for width, height in ((320, 740), (360, 800), (390, 844), (768, 1024), (1440, 900), (844, 390)):
            page = browser.new_page(viewport={"width": width, "height": height})
            page.goto(f"http://127.0.0.1:{server.server_port}/frontend/demo.html")
            page.wait_for_function("document.querySelector('weather-station-premium')?.shadowRoot?.querySelector('.menu')")
            page.evaluate("""async () => {
                const {openProDiagnostics} = await import('/frontend/pro-diagnostics.js?v=3.8.24');
                openProDiagnostics(document.querySelector('weather-station-premium'),
                    n => '/frontend/assets/' + n + '.webp');
            }""")
            dialog = page.locator('.menu[data-aie-dialog="pro-diagnostics"]')
            headers = dialog.locator(".wspdiag-head")
            assert headers.count() == 8
            assert dialog.locator('[data-wspdiag-body]:not([hidden])').count() == 0
            assert dialog.locator('[data-wspdiag-note]:not([hidden])').count() == 0
            for header in headers.all():
                assert header.evaluate("""h => {
                    const a = h.querySelector('.wspdiag-toggle'), b = h.querySelector('.wspdiag-info');
                    const ar = a.getBoundingClientRect(), br = b.getBoundingClientRect();
                    const text = a.querySelector('span'), chevron = a.querySelector('img');
                    const tr = text.getBoundingClientRect(), cr = chevron.getBoundingClientRect();
                    const cs = getComputedStyle(b);
                    return ar.width > 0 && ar.right <= br.left + 1 &&
                           br.width >= 43.5 && br.height >= 43.5 && tr.right <= cr.left + 1 &&
                           text.scrollWidth <= text.clientWidth + 1 &&
                           cs.position !== 'absolute' &&
                           getComputedStyle(b, '::before').display === 'none' &&
                           getComputedStyle(b, '::after').display === 'none';
                }"""), (width, header.inner_text())
            assert dialog.locator(".menubox").evaluate("e => e.scrollWidth <= e.clientWidth + 1"), width
            router = dialog.locator(".wspdiag-group").nth(1)
            router.locator(".wspdiag-info").click()
            assert router.locator("[data-wspdiag-note]").is_visible()
            assert not router.locator("[data-wspdiag-body]").is_visible()
            router.locator(".wspdiag-toggle").click()
            assert router.locator("[data-wspdiag-body]").is_visible()
            assert router.locator("[data-wspdiag-note]").is_visible()
            assert not router.locator(".wspdiag-test").evaluate("e => e.open")
            router.locator(".wspdiag-test summary").click()
            assert router.locator(".wspdiag-test").evaluate("e => e.open")
            dialog.locator(".wspdiag-group").last.locator(".wspdiag-info").click()
            assert not router.locator("[data-wspdiag-note]").is_visible()
            assert router.locator("[data-wspdiag-body]").is_visible()
            assert dialog.locator(".wspdiag-group").last.locator("[data-wspdiag-note]").is_visible()
            assert dialog.locator(".menubox").evaluate("e => e.scrollWidth <= e.clientWidth + 1"), (width, "open sections")
            dialog.locator("[data-close-menu]").click()
            assert not dialog.is_visible()
            print(f"{args.browser}: {width}x{height} PASS")
            page.close()
        browser.close()
finally:
    server.shutdown()
