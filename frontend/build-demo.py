"""Package the real frontend, lazy modules and artwork as one interactive demo."""

import argparse
import base64
import json
import posixpath
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent
IMPORT = re.compile(r"(?P<before>\b(?:from\s*|import\s*(?:\(\s*)?))(?P<q>['\"])(?P<path>\.{1,2}/[^'\"]+)['\"]")
MIME = {'.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml'}


def data_url(raw, mime='text/javascript'):
    return f'data:{mime};base64,' + base64.b64encode(raw).decode('ascii')


def demo_assets():
    asset_root = ROOT / 'assets'
    return {path.relative_to(asset_root).as_posix(): data_url(path.read_bytes(), MIME[path.suffix])
            for path in sorted(asset_root.rglob('*')) if path.suffix in MIME}


def build(template, output):
    version = (ROOT.parent / 'VERSION').read_text(encoding='utf-8').split()[0]
    modules = {}

    def rewrite(source, name):
        def dependency(match):
            target = posixpath.normpath(posixpath.join(posixpath.dirname(name), match['path'].split('?')[0]))
            module(target)
            return match['before'] + json.dumps('wsp/' + target)
        return IMPORT.sub(dependency, source)

    def module(name):
        if name in modules:
            return
        modules[name] = None
        source = (ROOT / name).read_text(encoding='utf-8')
        if name == 'graphic-quality.js':
            source = source.replace("new URL('./assets/'+path,import.meta.url).href", 'globalThis.wspDemoAsset(path)')
            source = source.replace("graphicPath(img.getAttribute('src'),q)", "graphicPath(globalThis.wspDemoAssetName(img.getAttribute('src')),q)")
        if name == 'weather-astro.js':
            source = source.replace("n=>new URL('./assets/'+n,import.meta.url).href", 'globalThis.wspDemoAsset')
        if name == 'weather-effects.js':
            source = re.sub(r"new URL\('\./assets/([^']+)',import.meta.url\)\.href", r'globalThis.wspDemoAsset("\1")', source)
        if name == 'configuration-center.js':
            source = source.replace("new URL(import.meta.url).searchParams.get('v')||''", json.dumps(version))
        if name == 'dwd-map.js':
            module('vendor/maplibre/maplibre-gl.mjs')
            source = re.sub(r"import\(new URL\('\./vendor/maplibre/maplibre-gl\.mjs[^']*',import.meta.url\)\.href\)",
                            'import("wsp/vendor/maplibre/maplibre-gl.mjs").then(m=>{m.default.setWorkerUrl(globalThis.wspDemoMapWorker);return m;})', source)
            source = re.sub(r"new URL\('\./vendor/maplibre/maplibre-gl\.css[^']*',import.meta.url\)\.href", 'globalThis.wspDemoMapCSS', source)
        modules[name] = data_url(rewrite(source, name).encode())

    html = (ROOT / template).read_text(encoding='utf-8')
    start = html.index('<script type="module">')
    body = start + len('<script type="module">')
    end = html.index('</script>', body)
    script = rewrite(html[body:end], template)
    vendor = ROOT / 'vendor' / 'maplibre'
    worker = (vendor / 'maplibre-gl-worker.mjs').read_text(encoding='utf-8').replace('./maplibre-gl-shared.mjs', modules['vendor/maplibre/maplibre-gl-shared.mjs'])
    import_map = json.dumps({'imports': {'wsp/' + k: v for k, v in modules.items()}})
    with output.open('w', encoding='utf-8', newline='\n') as file:
        file.write(html[:start])
        file.write(f'<script type="importmap">{import_map}</script>\n<script>\n')
        file.write('const wspDemoImages=')
        json.dump(demo_assets(), file)
        file.write(';\nglobalThis.wspDemoAsset=n=>wspDemoImages[n.split("?")[0]];\n')
        file.write('globalThis.wspDemoAssetName=v=>Object.keys(wspDemoImages).find(k=>wspDemoImages[k]===v)||v;\n')
        file.write('globalThis.wspDemoMapCSS='+json.dumps(data_url((vendor / 'maplibre-gl.css').read_bytes(), 'text/css'))+';\n')
        file.write('globalThis.wspDemoMapWorker=URL.createObjectURL(new Blob(['+json.dumps(worker)+'],{type:"text/javascript"}));\n')
        file.write('</script>\n<script type="module">'+script+html[end:])
    print(output)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output', type=Path, default=ROOT / 'demo-standalone.html')
    parser.add_argument('--warnings', action='store_true')
    parser.add_argument('--fachkarten', action='store_true', help='Use simulated WeatherRouter and Fachkarten fixture')
    args = parser.parse_args()
    build('preview-warnings.html' if args.warnings else 'preview-fachkarten.html' if args.fachkarten else 'demo.html', args.output)
