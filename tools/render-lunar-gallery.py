#!/usr/bin/env python3
"""Render the WSP-LUNAR-ENGINE-001 comparison gallery and films with the shipped engine.

Christian Köhler, ursprünglicher Schöpfer und Projektgründer.

Requires: a static server on the repository root (python3 -m http.server 8765),
Playwright with Chromium, Pillow, ffmpeg (for films). Usage:
    python3 tools/render-lunar-gallery.py [--films] [--base http://localhost:8765]
Output: docs/WSP-LUNAR-ENGINE-001/galerie/ (JPEG 4:4:4 stills, MP4 films, index.html, galerie.json)
"""
import argparse, base64, hashlib, io, json, math, os, shutil, subprocess, sys, tempfile
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'docs' / 'WSP-LUNAR-ENGINE-001' / 'galerie'
D = math.pi / 180
PHASE_NAMES = ['Neumond', 'Zunehmende Sichel', 'Erstes Viertel', 'Zunehmender Mond', 'Vollmond', 'Abnehmender Mond', 'Letztes Viertel', 'Abnehmende Sichel']
OLD_PHASE = ['moon-%d' % i for i in range(8)]
BLOOD = ['blood-moon-01-partial-half', 'blood-moon-02-partial-crescent', 'blood-moon-03-total-early', 'blood-moon-04-total-bright',
         'blood-moon-05-total-deep', 'blood-moon-06-total-late', 'blood-moon-07-egress-crescent', 'blood-moon-08-egress-half']


def git(*args):
    return subprocess.run(['git', '-C', str(ROOT), *args], capture_output=True, text=True).stdout.strip()


def scenarios():
    s = []
    add = lambda group, key, **kw: s.append({'group': group, 'key': key, **kw})
    for i in range(8):
        add('phasen', f'phase-{i}', title=PHASE_NAMES[i], sub='kanonische Phase, Nordhalbkugel, Nord oben', js=f'canonicalPhase({i},"n")')
    for k in range(24):  # 16+ intermediate states over the synodic month (every 15°)
        syn = (k + .5) / 24
        add('zwischenphasen', f'syn-{k:02d}', title=f'Synodisch {syn:.3f}', sub=f'Zwischenstufe {k + 1}/24 (alle 15°)', js=f'{{synodic:{syn}}}')
    for ang in (165, 150, 135):
        for es, lab in ((None, 'mit Erdschein'), (0, 'ohne Erdschein')):
            look = '' if es is None else ',look:{earthshine:0,night:0}'
            add('sicheln', f'crescent-{ang}-{"es" if es is None else "noes"}', title=f'Sichel i={ang}° {lab}', sub='zunehmend, Nord oben',
                js=f'{{phaseAngle:{ang * D},waxing:true}}', extra=look)
    for chi, rot, lab in ((235, 0, 'Hellrand-PA 235°'), (300, 0, 'Hellrand-PA 300°'), (270, -40 * D, 'Parallaktisch −40°'), (270, 55 * D, 'Parallaktisch +55°'), (90, math.pi, 'Südhalbkugel (180°)')):
        add('geneigt', f'tilt-{chi}-{round(rot / D)}', title=f'Geneigte Sichel · {lab}', sub='i = 140°',
            js=f'{{phaseAngle:{140 * D},brightLimbPA:{chi * D},rotation:{rot}}}')
    for typ, steps in (('total', [0.02, .12, .2, .3, .38, .46, .5, .62, .72, .8, .9, .98]), ('partial', [.2, .35, .5, .65, .8]), ('penumbral', [.3, .5, .7])):
        for p in steps:
            add('finsternis', f'ecl-{typ}-{int(p * 100):03d}', title=f'{ {"total": "Totale Finsternis", "partial": "Partielle Finsternis", "penumbral": "Halbschattenfinsternis"}[typ]} · {int(p * 100)} %',
                sub='synthetisches Szenario', js='{phaseAngle:0}', extra=f',eclipse:eclipseAt("{typ}",{p})', synthetic=True)
    # old vs new pairs
    for i in range(8):
        add('alt-neu', f'old-phase-{i}', title=f'Bisher: {OLD_PHASE[i]}', sub='V3.9.1-Einzelbild', old=OLD_PHASE[i])
        add('alt-neu', f'new-phase-{i}', title=f'Neu: {PHASE_NAMES[i]}', sub='Dynamic Lunar Engine', js=f'canonicalPhase({i},"n")')
    for k in (1, 3, 4, 5):
        add('alt-neu', f'old-blood-{k}', title=f'Bisher: {BLOOD[k - 1][11:]}', sub='V3.9.1-Schlüsselbild', old='blood-moon/' + BLOOD[k - 1], oldDisc=.92)
    for p in (.17, .33, .42, .5):
        add('alt-neu', f'new-ecl-{int(p * 100)}', title=f'Neu: Totale Finsternis {int(p * 100)} %', sub='synthetisches Szenario', js='{phaseAngle:0}', extra=f',eclipse:eclipseAt("total",{p})', synthetic=True)
    for q in ('normal', 'high', 'extra'):
        add('stufen', f'tier-{q}', title=f'Qualitätsstufe {q}', sub='i = 60°, 2× DPR', js=f'{{phaseAngle:{60 * D},waxing:false}}', extra=f',quality:"{q}",dpr:2')
        add('stufen', f'tier-{q}-crop', title=f'Ausschnitt 4× · {q}', sub='Terminator-Bereich, Anzeige vergrößert (Prüfansicht)', js=f'{{phaseAngle:{60 * D},waxing:false}}',
            extra=f',quality:"{q}",dpr:2,crop:{{zoom:4,x:-.25,y:-.35}}')
    add('stufen', 'crop-eclipse-edge', title='Ausschnitt 3× · Kernschattenrand', sub='partiell, Simulation, Anzeige vergrößert', js='{phaseAngle:0}',
        extra=',eclipse:eclipseAt("partial",.5),quality:"extra",crop:{zoom:3,x:.1,y:-.1}', synthetic=True)
    for d, lab in ((356500, 'Supermond (356 500 km)'), (384400, 'Mittlerer Abstand'), (406700, 'Mikromond (406 700 km)')):
        add('abstand', f'dist-{d}', title=lab, sub='scheinbare Größe ∝ 1/Abstand', js='{phaseAngle:0}', extra=f',scale:{384400 / d * .87}')
    return s


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--base', default='http://localhost:8765')
    ap.add_argument('--films', action='store_true')
    args = ap.parse_args()
    OUT.mkdir(parents=True, exist_ok=True)
    head = git('rev-parse', 'HEAD')
    dirty = bool(git('status', '--porcelain', '--', 'frontend/lunar-engine', 'frontend/assets/lunar'))
    engine_hash = hashlib.sha256(b''.join((ROOT / 'frontend/lunar-engine' / n).read_bytes() for n in sorted(os.listdir(ROOT / 'frontend/lunar-engine')))).hexdigest()
    items = []
    with sync_playwright() as pw:
        b = pw.chromium.launch(executable_path=shutil.which('chromium') or None)
        pg = b.new_page(viewport={'width': 700, 'height': 700})
        errors = []
        pg.on('pageerror', lambda e: errors.append(str(e)))
        pg.goto(args.base + '/docs/WSP-LUNAR-ENGINE-001/lab/gallery-render.html')
        pg.wait_for_function('window.galleryReady')
        for sc in scenarios():
            if 'old' in sc:
                spec = f'{{old:"{sc["old"]}",oldDisc:{sc.get("oldDisc", .803)},title:{json.dumps(sc["title"])},sub:{json.dumps(sc["sub"])}}}'
            else:
                spec = f'{{state:({sc["js"]}){sc.get("extra", "")},title:{json.dumps(sc["title"])},sub:{json.dumps(sc["sub"])},synthetic:{str(bool(sc.get("synthetic"))).lower()}}}'
            url = pg.evaluate(f'async()=>{{const {{canonicalPhase,eclipseAt}}=await import("../../../frontend/lunar-engine/lunar-engine.js?v=3.9.2");return galleryFrame({spec})}}')
            im = Image.open(io.BytesIO(base64.b64decode(url.split(',', 1)[1])))
            name = f'{sc["group"]}/{sc["key"]}.jpg'
            (OUT / sc['group']).mkdir(exist_ok=True)
            # JPEG 4:4:4: lossy WebP (always 4:2:0) shows chroma blocks in the dark copper umbra
            im.convert('RGB').save(OUT / name, 'JPEG', quality=93, subsampling=0, optimize=True)
            items.append({'file': name, 'group': sc['group'], 'title': sc['title'], 'sub': sc['sub'], 'synthetic': bool(sc.get('synthetic')),
                          'source': 'V3.9.1-Original' if 'old' in sc else 'Dynamic Lunar Engine'})
        films = []
        if args.films:
            films = render_films(pg)
        b.close()
    meta = {'project': 'Weather Station Premium', 'author': 'Christian Köhler', 'version': '3.9.2 DEV', 'engine': '1.0.0',
            'source_commit': head, 'engine_tree_dirty_at_render': dirty, 'engine_sources_sha256': engine_hash,
            'items': items, 'films': films, 'browser_errors': errors,
            'note': 'Finsternisbilder sind synthetische Szenarien (keine realen Kontaktzeiten). Alt-Bilder: V3.9.1 legacy-runtime/high.'}
    (OUT / 'galerie.json').write_text(json.dumps(meta, ensure_ascii=False, indent=1), encoding='utf-8')
    write_index(meta)
    print(len(items), 'stills', len(films), 'films', 'errors', errors)


FILM_SPECS = [
    ('film-01-mondzyklus', 'Synodischer Monat (Nord oben)', 'p=>({state:{synodic:p},title:"Synodischer Monat",sub:"Phase "+(p*100).toFixed(0)+" %"})'),
    ('film-02-totale-finsternis', 'Totale Mondfinsternis (Simulation)', 'p=>({state:{phaseAngle:0},eclipse:eclipseAt("total",p),synthetic:true,title:"Totale Mondfinsternis",sub:eclipseAt("total",p).stage.label})'),
    ('film-03-nacht-parallaktisch', 'Eine Nacht am Beispielort 50° N 10° O (Drehung durch parallaktischen Winkel)',
     'p=>{const t=Date.UTC(2026,2,26,16)+p*11*3600e3,g=lunarGeometry(t,50,10);return {state:{...g,rotation:g.parallactic},title:"Zenit oben · 50° N 10° O",sub:new Date(t).toISOString().slice(0,16)+" UTC · Höhe "+g.altitude.toFixed(0)+"° · q "+(g.parallactic*180/Math.PI).toFixed(0)+"°"}}'),
]


def render_films(pg, frames=210, fps=30):
    ff = shutil.which('ffmpeg') or '/usr/local/bin/ffmpeg'
    out = []
    for key, title, fn in FILM_SPECS:
        tmp = Path(tempfile.mkdtemp())
        for k in range(frames):
            p = k / (frames - 1)
            url = pg.evaluate(f'async(p)=>{{const {{eclipseAt,lunarGeometry}}=await import("../../../frontend/lunar-engine/lunar-engine.js?v=3.9.2");const s=({fn})(p);return galleryFrame({{W:480,...s}})}}', p)
            (tmp / f'{k:04d}.png').write_bytes(base64.b64decode(url.split(',', 1)[1]))
        dst = OUT / f'{key}.mp4'
        subprocess.run([ff, '-y', '-loglevel', 'error', '-framerate', str(fps), '-i', str(tmp / '%04d.png'), '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18',
                        '-pix_fmt', 'yuv420p', '-movflags', '+faststart', str(dst)], check=True)
        shutil.copy(tmp / f'{frames // 2:04d}.png', OUT / f'{key}-poster.png')
        Image.open(OUT / f'{key}-poster.png').convert('RGB').save(OUT / f'{key}-poster.jpg', 'JPEG', quality=92, subsampling=0); (OUT / f'{key}-poster.png').unlink()
        shutil.rmtree(tmp)
        out.append({'file': dst.name, 'poster': f'{key}-poster.jpg', 'title': title, 'frames': frames, 'fps': fps, 'bytes': dst.stat().st_size})
    return out


def write_index(meta):
    groups = {}
    for it in meta['items']:
        groups.setdefault(it['group'], []).append(it)
    names = {'phasen': '8 Hauptphasen', 'zwischenphasen': '24 Zwischenstufen', 'sicheln': 'Sicheln mit / ohne Erdschein', 'geneigt': 'Geneigte Sicheln',
             'finsternis': 'Finsternis-Stufen (Simulation)', 'alt-neu': 'Alt gegen Neu', 'stufen': 'Qualitätsstufen und Ausschnitte', 'abstand': 'Super- und Mikromond',
             'responsiv': 'Responsive Kartenansichten'}
    h = ['<!doctype html><html lang="de"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Weather Station Premium · Lunar Engine · Galerie</title>',
         '<style>body{background:#070b16;color:#e4eaf7;font:14px system-ui;margin:20px}h1{font-size:20px}h2{color:#d9b46a;font-size:15px;margin-top:28px}.g{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:10px}img,video{width:100%;border-radius:8px;border:1px solid #25304a}figure{margin:0}figcaption{font-size:12px;color:#93a1c0}</style>',
         f'<h1>Weather Station Premium · Dynamic Lunar Engine · Vergleichsgalerie</h1><p>Christian Köhler, ursprünglicher Schöpfer und Projektgründer. Version {meta["version"]}, Engine {meta["engine"]}, Quellstand <code>{meta["source_commit"][:12]}</code>. Finsternisse sind synthetische Szenarien.</p>']
    if meta['films']:
        h.append('<h2>Filme</h2><div class="g">' + ''.join(f'<figure><video src="{f["file"]}" poster="{f["poster"]}" controls muted playsinline preload="none"></video><figcaption>{f["title"]}</figcaption></figure>' for f in meta['films']) + '</div>')
    resp = sorted([*(OUT / 'responsiv').glob('*.png'), *(OUT / 'responsiv').glob('*.jpg')]) if (OUT / 'responsiv').exists() else []
    for g, its in groups.items():
        h.append(f'<h2>{names.get(g, g)}</h2><div class="g">' + ''.join(f'<figure><img loading="lazy" src="{i["file"]}" alt="{i["title"]}"><figcaption>{i["title"]}</figcaption></figure>' for i in its) + '</div>')
    if resp:
        h.append(f'<h2>{names["responsiv"]}</h2><div class="g">' + ''.join(f'<figure><img loading="lazy" src="responsiv/{p.name}"><figcaption>{p.stem} · simulierte HA-Daten (test-v392-lunar.py)</figcaption></figure>' for p in resp) + '</div>')
    (OUT / 'index.html').write_text('\n'.join(h) + '\n', encoding='utf-8')


if __name__ == '__main__':
    main()
