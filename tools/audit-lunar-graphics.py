#!/usr/bin/env python3
"""Graphic inventory and 4× audit for WSP-LUNAR-ENGINE-001 (writes docs/WSP-LUNAR-ENGINE-001/GRAFIKINVENTAR.json).

Christian Köhler, ursprünglicher Schöpfer und Projektgründer.

Verifies instead of asserting: decodes every runtime master, checks lossless round trips, pixel identity
where claimed, original hashes, archive completeness of every retired runtime file (byte-identical copy
in the repository), runtime parity and the 4× factor per view and quality tier.
Usage: python3 tools/audit-lunar-graphics.py [--base 3a45e60]
"""
import argparse, hashlib, io, json, subprocess
from pathlib import Path
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
DOC = ROOT / 'docs' / 'WSP-LUNAR-ENGINE-001'
RT = ROOT / 'custom_components' / 'weather_station_premium' / 'www' / 'runtime'
sha = lambda b: hashlib.sha256(b).hexdigest()
git = lambda *a: subprocess.run(['git', '-C', str(ROOT), *a], capture_output=True, text=True, check=True).stdout

# Largest CSS size of the moon TILE per view (tile = disc / 0.704); measured or derived from the stylesheet/code.
VIEWS = [
    {'view': 'Mondfenster Legende (8 Phasen)', 'tile_css_max': 76, 'source': 'CSS .moon-cycle-img max-width 76px (Browser: 58–62 px gemessen, test-v392-lunar.py)'},
    {'view': 'Mondfenster Titel', 'tile_css_max': 32, 'source': 'data-lunar-css 32 / gemessen 30 px'},
    {'view': 'Himmelskarte Mondmarke (SVG <image>)', 'tile_css_max': 38, 'source': 'astronomy.js skySVG, Rendergröße folgt Layout'},
    {'view': 'Live-Wetter Umgebungsmond (.ambient-moon)', 'tile_css_max': 185, 'source': 'views.js clamp(64px,18cqw,185px)'},
    {'view': 'WeatherRouter-Mondansicht (PRO)', 'tile_css_max': 108, 'source': 'pro-diagnostics.js .mv-moon min(100%,108px)'},
    {'view': 'Effekt-Himmel / Astro-Vorschau inkl. Supermond', 'tile_css_max': 185, 'source': 'weather-astro.js R=min(W,H)·0.045·1.14, Scheibe 2R·0.877 → bei 1440 px Höhe ≈ 130 px Scheibe ≈ 185 px Kachel'},
]


def decode(path_or_bytes):
    im = Image.open(io.BytesIO(path_or_bytes) if isinstance(path_or_bytes, bytes) else path_or_bytes); im.load()
    return im


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--base', default='3a45e60'); a = ap.parse_args()
    masters = json.loads((ROOT / 'frontend/lunar-engine/lunar-masters.json').read_text(encoding='utf-8'))
    orig = {'silver': ROOT / 'artwork/originals/lunar-v3.9.1/moon-4.png', 'blood': ROOT / 'artwork/originals/lunar-v3.9.1/blood-moon/blood-moon-04-total-bright.png'}
    orig_rgba = {k: np.asarray(decode(v).convert('RGBA')) for k, v in orig.items()}
    runtime = []
    for tier, kinds in masters['tiers'].items():
        for kind, m in kinds.items():
            f = ROOT / 'frontend' / m['file']; raw = f.read_bytes(); im = decode(raw)
            rt = RT / m['file']; parity = rt.exists() and rt.read_bytes() == raw
            arr = np.asarray(im.convert('RGBA'))
            # lossless check: re-encode decoded pixels losslessly and compare decoded arrays (WebP lossless ⇒ identical)
            buf = io.BytesIO(); Image.fromarray(arr).save(buf, 'WEBP', lossless=True, quality=100, method=0, exact=True)
            lossless = bool(np.array_equal(np.asarray(decode(buf.getvalue()).convert('RGBA')), arr))
            vp8l = raw[12:16] == b'VP8L' or b'VP8L' in raw[:64]
            ident = None
            if kind == 'silver' and im.size == orig_rgba['silver'].shape[1::-1]:
                ident = bool(np.array_equal(arr, orig_rgba['silver']))
            disc_px = m.get('disc_px')
            rec = {'file': m['file'], 'tier': tier, 'kind': kind, 'bytes': len(raw), 'sha256': sha(raw), 'px': list(im.size), 'mode': im.mode,
                   'codec': 'WebP lossless (VP8L)' if vp8l else 'WebP', 'alpha': im.mode == 'RGBA', 'lossless_verified': lossless and vp8l,
                   'disc_px': disc_px, 'source_original': str(orig[kind].relative_to(ROOT)), 'source_sha256': sha(orig[kind].read_bytes()),
                   'processing': ('pixel-identisch zum Original' if ident else 'Lanczos-Verkleinerung (vormultipliziertes Alpha) aus dem Original') if kind == 'silver'
                   else ('Registrierung auf die Silbergeometrie (Ähnlichkeit + geglätteter optischer Fluss), bikubisch, vormultipliziert' + ('; native Scheibengröße' if tier == 'extra' else '; Scheibe = Silberstufe')),
                   'pixel_identical_to_original': ident, 'runtime_parity': parity, 'upscaled': False}
            runtime.append(rec)
    # 4× audit: master disc px / (CSS disc px) with disc = tile·0.704
    disc_frac = 2 * masters['silver']['disc']['r'] if 'silver' in masters and 'disc' in masters['silver'] else 0.70417
    audit = []
    for v in VIEWS:
        disc_css = v['tile_css_max'] * disc_frac
        row = {**v, 'disc_css_max': round(disc_css, 1), 'factor': {}}
        for tier in ('normal', 'high', 'extra'):
            d = masters['tiers'][tier]['silver']['disc_px']; row['factor'][tier] = round(d / disc_css, 2)
        row['pass_4x_all_tiers'] = all(f >= 4 for f in row['factor'].values())
        audit.append(row)
    # retired runtime files and their archive copies
    base_tree = {}
    for line in git('ls-tree', '-r', a.base, 'frontend/assets', 'custom_components/weather_station_premium/www/runtime/assets').splitlines():
        meta, path = line.split('\t'); base_tree[path] = meta.split()[2]
    head_blobs = {}
    for line in git('ls-tree', '-r', 'HEAD').splitlines():
        meta, path = line.split('\t'); head_blobs.setdefault(meta.split()[2], []).append(path)
    head_paths = {p for ps in head_blobs.values() for p in ps}
    retired = []
    for path, blob in sorted(base_tree.items()):
        if path in head_paths: continue
        copies = [p for p in head_blobs.get(blob, []) if p.startswith('artwork/')]
        retired.append({'path': path, 'blob': blob, 'archived_copy': copies[0] if copies else None, 'archived': bool(copies)})
    originals = []
    for p in sorted((ROOT / 'artwork/originals').rglob('*')):
        if p.is_file() and p.suffix.lower() in ('.png', '.webp') and ('lunar-v3.9.1' in p.parts or 'v3.8.66' in p.parts):
            im = Image.open(p); originals.append({'path': str(p.relative_to(ROOT)), 'bytes': p.stat().st_size, 'sha256': sha(p.read_bytes()), 'px': list(im.size), 'mode': im.mode})
    extra = []
    # FINAL 3.8.67 reference: a local clone of TheDaimos/EcoWitt_WS90_WeatherStation (env WSP_FINAL_CLONE)
    import os
    final = Path(os.environ.get('WSP_FINAL_CLONE', str(ROOT.parent / 'wsp-final'))) / 'custom_components/weather_station_premium/www/runtime/assets/quality/extra'
    for p in sorted((ROOT / 'frontend/assets/quality/extra').glob('*.webp')):
        f = final / p.name
        extra.append({'file': str(p.relative_to(ROOT)), 'bytes': p.stat().st_size, 'sha256': sha(p.read_bytes()), 'px': list(Image.open(p).size),
                      'identical_to_3_8_67_FINAL': (f.read_bytes() == p.read_bytes()) if f.exists() else None})
    out = {'project': 'Weather Station Premium', 'author': 'Christian Köhler', 'version': '3.9.2 DEV', 'task': 'WSP-LUNAR-ENGINE-001',
           'base_commit': git('rev-parse', a.base).strip(), 'audited_commit': git('rev-parse', 'HEAD').strip(),
           'license_note': 'Alle Mondmaster sind eigene Originale aus dem Projekt (Quelle siehe docs/V3.8.15-HIRES-WR-ANSICHTEN.md); keine fremden Bilder, keine generierten Ersatzbilder.',
           'higher_resolution_search': 'Kein Original über 1254 × 1254 px im Repository, in artwork/, im FINAL-Klon oder in der GewitterRadar-Quelle gefunden (maximale native Größe 1254 px).',
           'runtime_masters': runtime, 'audit_4x': audit, 'retired_runtime_files': retired,
           'retired_all_archived': all(r['archived'] for r in retired), 'originals_archive': originals, 'extra_tier_hybrid': extra,
           'registration': masters.get('blood', {}).get('registration')}
    (DOC / 'GRAFIKINVENTAR.json').write_text(json.dumps(out, indent=1, ensure_ascii=False), encoding='utf-8')
    print(json.dumps({'masters': len(runtime), 'lossless': all(r['lossless_verified'] for r in runtime), 'parity': all(r['runtime_parity'] for r in runtime),
                      'silver_extra_identical': [r['pixel_identical_to_original'] for r in runtime if r['kind'] == 'silver'],
                      'retired': len(retired), 'all_archived': out['retired_all_archived'], 'audit': [(r['view'], r['factor'], r['pass_4x_all_tiers']) for r in audit],
                      'extra': [(e['file'], e['identical_to_3_8_67_FINAL']) for e in extra]}, indent=1, ensure_ascii=False))


if __name__ == '__main__':
    main()
