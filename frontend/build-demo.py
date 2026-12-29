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


def portable_map_worker(vendor):
    """Closed two-module vendor bundle; no relative/data imports in file:// worker."""
    shared=(vendor/'maplibre-gl-shared.mjs').read_text(encoding='utf-8')
    worker=(vendor/'maplibre-gl-worker.mjs').read_text(encoding='utf-8')
    exports=list(re.finditer(r'export\{([^}]+)\};',shared))
    imports=list(re.finditer(r'import\{([^}]+)\}from[\"\']\./maplibre-gl-shared\.mjs[\"\'];',worker))
    assert len(exports)==len(imports)==1,'Vendor graph changed: inspect before bundling'
    def pairs(text):
        return [re.split(r'\s+as\s+',part.strip()) for part in text.split(',')]
    exported=','.join(json.dumps(parts[-1])+':'+parts[0] for parts in pairs(exports[0][1]))
    imported=','.join(json.dumps(parts[0])+':'+parts[-1] for parts in pairs(imports[0][1]))
    shared=shared[:exports[0].start()]+shared[exports[0].end():]
    worker=worker[:imports[0].start()]+worker[imports[0].end():]
    worker,count=re.subn(r'export\{\$ as default\};','',worker)
    assert count==1 and not re.search(r'\bimport\{',worker)
    assert 'import.meta' not in shared+worker,'Classic portable worker needs a closed graph'
    return 'const wspShared=(()=>{'+shared+'\nreturn {'+exported+'};})();\n(()=>{const {'+imported+'}=wspShared;\n'+worker+'\n})();'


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
        if name == 'lunar-engine/lunar-assets.js':
            # V3.9.2: the two lunar masters come from the embedded asset table (data URLs) in the portable demo.
            before = source
            source = source.replace("const BASE=new URL('../assets/',import.meta.url);", 'const BASE=null;')
            source = source.replace("new URL(LUNAR_MASTERS.tiers[tier][kind].file.replace(/^assets\\//,'')+'?v=3.9.2',BASE).href",
                                    "globalThis.wspDemoAsset(LUNAR_MASTERS.tiers[tier][kind].file.replace(/^assets\\//,''))")
            assert source != before and 'import.meta' not in source, 'lunar-assets.js changed: update the demo rewrite'
        if name == 'configuration-center.js':
            source = source.replace("new URL(import.meta.url).searchParams.get('v')||''", json.dumps(version))
        if name == 'dwd-map.js':
            module('vendor/maplibre/maplibre-gl.mjs')
            source = re.sub(r"import\(new URL\('\./vendor/maplibre/maplibre-gl\.mjs[^']*',import.meta.url\)\.href\)",
                            'import("wsp/vendor/maplibre/maplibre-gl.mjs").then(m=>{(m.default&&m.default.Map?m.default:m).setWorkerUrl(globalThis.wspDemoMapWorker);return m;})', source)
            source = re.sub(r"new URL\('\./vendor/maplibre/maplibre-gl\.css[^']*',import.meta.url\)\.href", 'globalThis.wspDemoMapCSS', source)
        modules[name] = data_url(rewrite(source, name).encode())

    html = (ROOT / template).read_text(encoding='utf-8')
    start = html.index('<script type="module">')
    body = start + len('<script type="module">')
    end = html.index('</script>', body)
    script = rewrite(html[body:end], template)
    vendor = ROOT / 'vendor' / 'maplibre'
    worker = portable_map_worker(vendor)
    import_map = json.dumps({'imports': {'wsp/' + k: v for k, v in modules.items()}})
    with output.open('w', encoding='utf-8', newline='\n') as file:
        file.write(html[:start])
        notices={'MapLibre GL JS':(vendor/'LICENSE.txt').read_text(encoding='utf-8'),
                 'Project third-party notices':(ROOT.parent/'THIRD_PARTY_NOTICES.md').read_text(encoding='utf-8')}
        file.write('<script type="application/json" id="wsp-embedded-third-party-notices">'+json.dumps(notices).replace('<','\\u003c')+'</script>\n')
        file.write(f'<script type="importmap">{import_map}</script>\n<script>\n')
        file.write('const wspDemoImages=')
        json.dump(demo_assets(), file)
        file.write(';\nglobalThis.wspDemoAsset=n=>wspDemoImages[n.split("?")[0]];\n')
        file.write('globalThis.wspDemoAssetName=v=>Object.keys(wspDemoImages).find(k=>wspDemoImages[k]===v)||v;\n')
        file.write('globalThis.wspDemoMapCSS='+json.dumps(data_url((vendor / 'maplibre-gl.css').read_bytes(), 'text/css'))+';\n')
        # MapLibre 6 selects classic worker mode for .cjs URLs. A fragment keeps
        # the blob bytes unchanged; classic blobs also work from file:// in Edge.
        file.write('globalThis.wspDemoMapWorker=URL.createObjectURL(new Blob(['+json.dumps(worker).replace('</','<\\/')+'],{type:"text/javascript"}))+"#portable.cjs";\n')
        file.write('</script>\n<script type="module">'+script+html[end:])
    print(output)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output', type=Path, default=ROOT / 'demo-standalone.html')
    parser.add_argument('--warnings', action='store_true')
    parser.add_argument('--welcome', action='store_true')
    parser.add_argument('--fachkarten', action='store_true', help='Use simulated WeatherRouter and Fachkarten fixture')
    args = parser.parse_args()
    build('preview-welcome.html' if args.welcome else 'preview-warnings.html' if args.warnings else 'preview-fachkarten.html' if args.fachkarten else 'demo.html', args.output)
