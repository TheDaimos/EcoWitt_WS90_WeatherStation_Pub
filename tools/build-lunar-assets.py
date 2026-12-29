"""WSP-LUNAR-ENGINE-001 · Build the two runtime lunar masters from the preserved originals.

Christian Köhler, ursprünglicher Schöpfer und Projektgründer · Weather Station Premium.

Inputs (never modified):
  artwork/originals/lunar-v3.9.1/moon-4.png                       silver full moon (1254 px)
  artwork/originals/lunar-v3.9.1/blood-moon/blood-moon-04-total-bright.png   blood moon (1254 px)

Outputs (runtime, lossless WebP incl. alpha):
  frontend/assets/lunar/silver-{normal,high,extra}.webp
  frontend/assets/lunar/blood-{normal,high,extra}.webp
  frontend/lunar-engine/lunar-masters.json   geometry, hashes, registration record

Silver: Extra is the original, pixel-identical (lossless WebP). Normal/High are Lanczos
reductions of the original (deliberate resampling, documented).

Blood: the blood-moon artwork is a separately drawn surface. Its features are offset from the
silver master (rotation ≈ 6.7°, offset ≈ 4 % of the radius, local deviations ≈ 1 %).
To avoid double craters the blood master is *geometrically registered* onto the silver
geometry: similarity transform found by maximising band-pass correlation, refined by a
smooth dense optical flow (σ = 16 px at 512), faded to a limb-to-limb mapping at the edge so
the disc outline stays circular and complete. Colour and pixel detail are only resampled
(bicubic), never retouched. The registered extra tier keeps the native blood disc diameter.
"""
from __future__ import annotations
import hashlib, json, sys
from pathlib import Path
import numpy as np
import cv2
from PIL import Image
from scipy import ndimage as nd, optimize

ROOT = Path(__file__).resolve().parents[1]
ORIG = ROOT / 'artwork/originals/lunar-v3.9.1'
OUT = ROOT / 'frontend/assets/lunar'
META = ROOT / 'frontend/lunar-engine/lunar-masters.json'
SILVER = ORIG / 'moon-4.png'
SILVER_DISC_REF = ORIG / 'moon-2.png'          # same texture, crisp limb: disc geometry
BLOOD = ORIG / 'blood-moon/blood-moon-04-total-bright.png'
S = 512                                          # analysis frame


def sha(p): return hashlib.sha256(Path(p).read_bytes()).hexdigest()


def circle_fit(alpha, th=.5):
    m = alpha > th
    e = m ^ nd.binary_erosion(m)
    ys, xs = np.nonzero(e)
    A = np.c_[2 * xs, 2 * ys, np.ones(len(xs))]
    cx, cy, c = np.linalg.lstsq(A, xs ** 2 + ys ** 2, rcond=None)[0]
    return float(cx), float(cy), float(np.sqrt(c + cx ** 2 + cy ** 2))


def rgba(p): return cv2.cvtColor(cv2.imread(str(p), cv2.IMREAD_UNCHANGED), cv2.COLOR_BGRA2RGBA).astype(np.float32) / 255


def norm_disc(a, cx, cy, r, size=S):
    M = np.float32([[size / (2 * r), 0, size / 2 - cx * size / (2 * r)], [0, size / (2 * r), size / 2 - cy * size / (2 * r)]])
    w = cv2.warpAffine(a, M, (size, size), flags=cv2.INTER_AREA)
    return w[..., 0] * .299 + w[..., 1] * .587 + w[..., 2] * .114


def band(g, sig): return nd.gaussian_filter(g, sig) - nd.gaussian_filter(g, sig * 6)


def register(silver, blood, gs_geo, gb_geo):
    gs = norm_disc(silver, *gs_geo); gb = norm_disc(blood, *gb_geo)
    yy, xx = np.mgrid[:S, :S]; mask = np.hypot(xx - S / 2, yy - S / 2) / (S / 2) < .85

    def sim_matrix(p):
        s, th, dx, dy = p; c, si = np.cos(th), np.sin(th)
        M = np.float32([[s * c, -s * si, 0], [s * si, s * c, 0]])
        M[:, 2] = np.array([S / 2, S / 2]) - M[:, :2] @ np.array([S / 2, S / 2]) + [dx, dy]
        return M

    def ncc_of(a, b):
        a = a[mask] - a[mask].mean(); b = b[mask] - b[mask].mean()
        return float((a * b).sum() / np.sqrt((a * a).sum() * (b * b).sum()))

    def cost(p, A, B):
        w = cv2.warpAffine(B, sim_matrix(p), (S, S), flags=cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP)
        return -ncc_of(A, w)

    A6, B6 = band(gs, 6), band(gb, 6)
    grid = min(((cost((s, np.radians(t), dx, dy), A6, B6), (s, np.radians(t), dx, dy))
                for s in np.linspace(.85, 1.15, 7) for t in range(-12, 13, 3)
                for dx in range(-24, 25, 8) for dy in range(-24, 25, 8)), key=lambda x: x[0])
    p = np.array(grid[1], float); trail = []
    for sig in (6, 3, 1.5):
        r = optimize.minimize(cost, p, args=(band(gs, sig), band(gb, sig)), method='Powell', options=dict(xtol=1e-4, ftol=1e-6))
        p = r.x; trail.append({'band_sigma_px512': sig, 'ncc': round(-float(r.fun), 4)})
    M = sim_matrix(p)
    gbw = cv2.warpAffine(gb, M, (S, S), flags=cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP)

    def u8(x):
        x = band(x, 1.5); x = (x - x[mask].mean()) / x[mask].std(); return np.clip(128 + 40 * x, 0, 255).astype(np.uint8)
    flow = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM).calc(u8(gs), u8(gbw), None)
    rr = np.hypot(xx - S / 2, yy - S / 2) / (S / 2)
    flow *= (rr < .9)[..., None]
    flow = np.dstack([nd.gaussian_filter(flow[..., k], 16) for k in range(2)])
    # quality record: correlation before/after the smooth refinement
    X = (xx + flow[..., 0]).astype(np.float32); Y = (yy + flow[..., 1]).astype(np.float32)
    after = cv2.remap(gbw, X, Y, cv2.INTER_LINEAR)
    q = {f'sigma_{s}': {'similarity': round(ncc_of(band(gs, s), band(gbw, s)), 4), 'registered': round(ncc_of(band(gs, s), band(after, s)), 4)} for s in (3, 1.5)}
    return p, M, flow, trail, q


def warp_blood(blood, gb_geo, p, M, flow, out_px, out_r):
    """Sample the blood original into normalised silver-disc geometry (radius out_r px)."""
    cxb, cyb, rb = gb_geo
    n = out_px; c0 = n / 2
    yy, xx = np.mgrid[:n, :n].astype(np.float32)
    u = (xx + .5 - c0) / out_r; v = (yy + .5 - c0) / out_r               # silver-normalised coords
    r = np.hypot(u, v)
    # feature mapping (analysis frame, 512 px, radius 256)
    xs = S / 2 + u * S / 2; ys = S / 2 + v * S / 2
    fx = cv2.remap(flow[..., 0], xs, ys, cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT)
    fy = cv2.remap(flow[..., 1], xs, ys, cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT)
    xb = M[0, 0] * (xs + fx) + M[0, 1] * (ys + fy) + M[0, 2]
    yb = M[1, 0] * (xs + fx) + M[1, 1] * (ys + fy) + M[1, 2]
    fu = (xb - S / 2) / (S / 2); fv = (yb - S / 2) / (S / 2)          # blood-normalised (feature)
    th = p[1]; c, si = np.cos(th), np.sin(th)
    lu = c * u - si * v; lv = si * u + c * v                          # limb-to-limb mapping
    w = np.clip((1 - r) / .3, 0, 1); w = w * w * (3 - 2 * w)          # 1 inside r<.7, 0 at the limb
    bu = w * fu + (1 - w) * lu; bv = w * fv + (1 - w) * lv
    X = (cxb + bu * rb).astype(np.float32); Y = (cyb + bv * rb).astype(np.float32)
    # premultiplied sampling avoids bright fringes at the alpha edge
    pm = blood.copy(); pm[..., :3] *= pm[..., 3:4]
    out = cv2.remap(pm, X, Y, cv2.INTER_CUBIC, borderMode=cv2.BORDER_CONSTANT)
    out = np.clip(out, 0, 1)
    # exact circular silhouette at the registered geometry (anti-aliased, 1 px)
    edge = np.clip((1 - r) * out_r + .5, 0, 1)
    out[..., 3] = np.minimum(out[..., 3], edge)
    a = out[..., 3:4]; out[..., :3] = np.where(a > 1e-4, out[..., :3] / np.maximum(a, 1e-4), 0)
    return out


def save_lossless(arr_or_img, path):
    im = arr_or_img if isinstance(arr_or_img, Image.Image) else Image.fromarray(np.clip(np.round(arr_or_img * 255), 0, 255).astype(np.uint8), 'RGBA')
    path.parent.mkdir(parents=True, exist_ok=True)
    im.save(path, 'WEBP', lossless=True, quality=100, method=6, exact=True)
    back = np.array(Image.open(path).convert('RGBA'))
    assert np.array_equal(back, np.array(im.convert('RGBA'))), f'lossless check failed: {path}'
    return im.size


def resample_premult(im: Image.Image, size):
    a = np.array(im.convert('RGBA')).astype(np.float32) / 255
    pm = a.copy(); pm[..., :3] *= pm[..., 3:4]
    r = np.dstack([np.array(Image.fromarray(pm[..., k]).resize((size, size), Image.LANCZOS)) for k in range(4)])
    r = np.clip(r, 0, 1); al = r[..., 3:4]
    r[..., :3] = np.where(al > 1e-4, r[..., :3] / np.maximum(al, 1e-4), 0)
    return Image.fromarray(np.clip(np.round(r * 255), 0, 255).astype(np.uint8), 'RGBA')


def main():
    silver = rgba(SILVER); blood = rgba(BLOOD)
    sgeo = circle_fit(rgba(SILVER_DISC_REF)[..., 3]); bgeo = circle_fit(blood[..., 3])
    p, M, flow, trail, q = register(silver, blood, sgeo, bgeo)
    N = silver.shape[0]
    meta = {
        'schema': 'wsp-lunar-masters.v1',
        'author': 'Christian Köhler, ursprünglicher Schöpfer und Projektgründer',
        'silver': {'original': str(SILVER.relative_to(ROOT)), 'original_sha256': sha(SILVER), 'original_px': N,
                   'disc': {'cx': sgeo[0] / N, 'cy': sgeo[1] / N, 'r': sgeo[2] / N},
                   'disc_reference': str(SILVER_DISC_REF.relative_to(ROOT)),
                   'note': 'Full moon with original glow and sparkle. Extra tier is pixel-identical to the original.'},
        'blood': {'original': str(BLOOD.relative_to(ROOT)), 'original_sha256': sha(BLOOD), 'original_px': blood.shape[0],
                  'original_disc_px': {'cx': bgeo[0], 'cy': bgeo[1], 'r': bgeo[2]},
                  'registration': {'similarity': {'scale': round(float(p[0]), 5), 'rotation_deg': round(float(np.degrees(p[1])), 4),
                                                  'offset_px512': [round(float(p[2]), 3), round(float(p[3]), 3)]},
                                   'refinement': 'DIS optical flow on band-pass luminance, Gaussian σ=16 px at 512, faded to a limb-to-limb mapping over the outer 30 % of the radius',
                                   'flow_rms_px512': round(float(np.sqrt((flow ** 2).sum(-1).mean())), 3),
                                   'optimisation': trail, 'correlation': q},
                  'note': 'Separately drawn surface; geometrically registered onto the silver geometry. Pixels resampled (bicubic), not retouched.'},
        'tiers': {}
    }
    OUT.mkdir(parents=True, exist_ok=True)
    src = Image.open(SILVER).convert('RGBA')
    # silver tiers
    tiers = {'normal': 768, 'high': 1024, 'extra': N}   # normal 768: 4× headroom for the largest Normal view (ambient moon ≤ 185 CSS px)
    for t, px in tiers.items():
        im = src if px == N else resample_premult(src, px)
        path = OUT / f'silver-{t}.webp'; size = save_lossless(im, path)
        if px == N: assert np.array_equal(np.array(Image.open(path).convert('RGBA')), np.array(src)), 'extra silver must be pixel-identical'
        meta['tiers'].setdefault(t, {})['silver'] = {'file': f'assets/lunar/silver-{t}.webp', 'px': size[0], 'disc_px': round(2 * sgeo[2] / N * size[0], 1),
                                                     'sha256': sha(path), 'bytes': path.stat().st_size,
                                                     'derivation': 'original, pixel-identical' if px == N else f'Lanczos {N}→{px} (premultiplied alpha)'}
    # blood tiers: disc diameter matches the silver tier disc (normal/high); extra keeps native diameter
    native_r = bgeo[2]
    for t in ('normal', 'high', 'extra'):
        disc_d = 2 * native_r if t == 'extra' else 2 * sgeo[2] / N * tiers[t]
        r_out = disc_d / 2; px = int(np.ceil(disc_d + 8)); px += px % 2
        arr = warp_blood(blood, bgeo, p, M, flow, px, r_out)
        path = OUT / f'blood-{t}.webp'; save_lossless(arr, path)
        meta['tiers'][t]['blood'] = {'file': f'assets/lunar/blood-{t}.webp', 'px': px, 'disc_px': round(disc_d, 1),
                                     'disc': {'cx': .5, 'cy': .5, 'r': r_out / px}, 'sha256': sha(path), 'bytes': path.stat().st_size,
                                     'derivation': 'registered warp of the original (bicubic, premultiplied alpha), ' + ('native disc diameter' if t == 'extra' else 'disc diameter = silver tier disc')}
    META.parent.mkdir(parents=True, exist_ok=True)
    META.write_text(json.dumps(meta, indent=1, ensure_ascii=False) + '\n', encoding='utf-8', newline='\n')
    # runtime module: geometry and file names only (no paths outside the runtime)
    rt = {'silverDisc': meta['silver']['disc'], 'tiers': {t: {k: {'file': v['file'], 'px': v['px'], 'disc': v.get('disc', meta['silver']['disc'])} for k, v in d.items()} for t, d in meta['tiers'].items()}}
    (META.parent / 'lunar-masters.js').write_text('/* Generated by tools/build-lunar-assets.py – do not edit. Weather Station Premium · Christian Köhler. */\nexport const LUNAR_MASTERS=' + json.dumps(rt, separators=(',', ':')) + ';\n', encoding='utf-8', newline='\n')
    print(json.dumps({'registration': meta['blood']['registration'], 'tiers': {k: {kk: (vv['px'], vv['bytes']) for kk, vv in v.items()} for k, v in meta['tiers'].items()}}, indent=1))


if __name__ == '__main__':
    sys.exit(main())
