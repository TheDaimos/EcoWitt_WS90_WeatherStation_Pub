"""Real-card navigation gate using the simulated HA demo, not live providers.
Run: python frontend/tests/test-v382-diagnose-navigation-browser.py --browser chromium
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
        for width, height in ((390, 844), (768, 1024), (1440, 900)):
            page = browser.new_page(viewport={"width": width, "height": height})
            page.goto(f"http://127.0.0.1:{server.server_port}/frontend/demo.html")
            page.wait_for_function("document.querySelector('weather-station-premium')?.shadowRoot?.querySelector('.menu')")
            page.evaluate("""async () => {
                const {openProDiagnostics} = await import('/frontend/pro-diagnostics.js?v=3.8.29');
                openProDiagnostics(document.querySelector('weather-station-premium'),n=>'/frontend/assets/'+n+'.webp');
            }""")
            # Shadow-piercing selector via Playwright. Select only our open dialog.
            menu = page.locator(".menu[open]")
            assert menu.get_attribute("data-aie-dialog") == "pro-diagnostics"
            groups = menu.locator(".wspdiag-group")
            groups.nth(1).locator(".wspdiag-toggle").click()
            groups.nth(1).locator(".wspdiag-test summary").click()
            groups.nth(2).locator(".wspdiag-info").click()
            groups.nth(3).locator(".wspdiag-toggle").click()
            # AIE analysis via real card button dispatcher.
            menu.get_by_role("button", name="AIE-Analyse öffnen").click()
            assert menu.get_attribute("data-aie-dialog") == "analysis"
            assert menu.get_attribute("data-pro-diagnostic-parent") == "true"
            assert menu.get_by_role("button", name="Zurück zur Diagnose", exact=True).count() >= 1
            menu.locator("[data-close-menu]").click()
            assert menu.get_attribute("data-aie-dialog") == "pro-diagnostics"
            assert groups.nth(1).locator(".wspdiag-test").evaluate("e => e.open")
            assert groups.nth(2).locator("[data-wspdiag-note]").is_visible()
            assert groups.nth(3).locator("[data-wspdiag-body]").is_visible()
            assert menu.get_attribute("data-pro-diagnostic-parent") is None
            # Explicit return, not just X.
            menu.get_by_role("button", name="Erkennungsparameter öffnen").click()
            assert menu.get_attribute("data-aie-dialog") == "parameters"
            menu.locator(".me-back[data-aie-tab='pro-diagnostics']").click()
            assert menu.get_attribute("data-aie-dialog") == "pro-diagnostics"
            # Escape must pop only once, not trigger native cancel as well.
            menu.get_by_role("button", name="AIE-Analyse öffnen").click()
            page.keyboard.press("Escape")
            assert menu.get_attribute("data-aie-dialog") == "pro-diagnostics"
            menu.locator("[data-close-menu]").click()
            assert page.locator(".menu[open]").count()==0
            print(f"{args.browser}: diagnosis parent navigation {width}x{height} PASS")
            page.close()
        browser.close()
finally:
    server.shutdown()
