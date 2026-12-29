#!/usr/bin/env python3
"""Bundle the Lunar Engine Laboratory as one self-contained HTML file (works from file://, offline).

Christian Köhler, ursprünglicher Schöpfer und Projektgründer.

Uses the shipped runtime modules unchanged except for one documented rewrite: master URLs come from an
embedded asset table instead of import.meta.url. The comparison column uses the former V3.9.1 runtime
images of the Normal tier (512 px) to keep the file small; the in-repository lab uses the High tier.
Usage: python3 tools/build-lunar-lab.py [--output deliveries/V3.9.2/Lunar-Engine-Laboratory-V3.9.2.html]
"""
import argparse, base64, json, posixpath, re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
LAB = ROOT / 'docs' / 'WSP-LUNAR-ENGINE-001' / 'lab'
IMPORT = re.compile(r"(?P<before>\b(?:from\s*|import\s*(?:\(\s*)?))(?P<q>['\"])(?P<path>\.{1,2}/[^'\"]+)['\"]")


def data_url(raw, mime='text/javascript'):
    return f'data:{mime};base64,' + base64.b64encode(raw).decode('ascii')


def build(output):
    modules = {}

    def rewrite(source, name):
        def dep(m):
            target = posixpath.normpath(posixpath.join(posixpath.dirname(name), m['path'].split('?')[0]))
            module(target)
            return m['before'] + json.dumps('lab:/' + target)
        return IMPORT.sub(dep, source)

    def module(name):
        if name in modules: return
        modules[name] = None
        src = (ROOT / name).read_text(encoding='utf-8')
        if name.endswith('lunar-engine/lunar-assets.js'):
            before = src
            src = src.replace("const BASE=new URL('../assets/',import.meta.url);", 'const BASE=null;')
            src = src.replace("new URL(LUNAR_MASTERS.tiers[tier][kind].file.replace(/^assets\\//,'')+'?v=3.9.2',BASE).href",
                              "globalThis.wspLabMaster(LUNAR_MASTERS.tiers[tier][kind].file)")
            assert src != before and 'import.meta' not in src, 'lunar-assets.js changed: update the lab bundler'
        modules[name] = data_url(rewrite(src, name).encode())

    entry = 'docs/WSP-LUNAR-ENGINE-001/lab/lab.js'
    module(entry)
    masters = {p.relative_to(ROOT / 'frontend').as_posix(): data_url(p.read_bytes(), 'image/webp') for p in sorted((ROOT / 'frontend/assets/lunar').glob('*.webp'))}
    legacy_root = ROOT / 'artwork/originals/lunar-v3.9.1/legacy-runtime/normal'
    legacy = {p.relative_to(legacy_root).as_posix(): data_url(p.read_bytes(), 'image/webp') for p in sorted(legacy_root.rglob('*.webp'))}
    html = (LAB / 'index.html').read_text(encoding='utf-8')
    html = html.replace('<script type="module" src="./lab.js"></script>', '')
    html = re.sub(r'<a href="\.\./[^"]+">([^<]+)</a>', r'\1', html)
    head = ('<script type="importmap">' + json.dumps({'imports': {'lab:/' + k: v for k, v in modules.items()}}) + '</script>\n<script>\n'
            'const wspLabMasters=' + json.dumps(masters) + ';\nconst wspLabLegacy=' + json.dumps(legacy) + ';\n'
            'globalThis.wspLabMaster=f=>wspLabMasters[f.split("?")[0]];\n'
            'globalThis.wspLabAsset=p=>{const m=p.match(/legacy-runtime\\/[a-z]+\\/(.+)$/);return m?wspLabLegacy[m[1]]:undefined;};\n'
            '</script>\n')
    html = html.replace('</head>', head + '</head>')
    html = html.replace('</body>', f'<script type="module">import {json.dumps("lab:/" + entry)};</script>\n</body>')
    html = html.replace('Bisher</b> · V3.9.1-Einzelbild', 'Bisher</b> · V3.9.1-Einzelbild (Stufe Normal)')
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(html, encoding='utf-8')
    print(output, output.stat().st_size)


if __name__ == '__main__':
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--output', type=Path, default=ROOT / 'deliveries' / 'V3.9.2' / 'Lunar-Engine-Laboratory-V3.9.2.html')
    build(ap.parse_args().output)
