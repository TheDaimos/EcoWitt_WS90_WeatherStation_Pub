#!/usr/bin/env python3
"""Build and verify the Weather Station Premium integration packages (DEV, never published from here).

Christian Köhler, ursprünglicher Schöpfer und Projektgründer.

1. weather_station_premium.zip – Marketplace/HACS format (hacs.json zip_release): the integration
   directory custom_components/weather_station_premium/ at the ZIP root, exactly as the 3.8.66/3.8.67
   FINAL correction requires. Gate: compressed ZIP AND expanded content strictly below 99,000,000 bytes.
2. Weather-Station-Premium-V<version>-DEV-Installation.zip – manual/DRA installation:
   custom_components/weather_station_premium/ + commented beispiel.yaml + CHANGELOG + install notes.

Deterministic: sorted entries, fixed timestamp (1980-01-01), fixed permissions, no __pycache__/.pyc.
Because DEFLATE output can differ between zlib builds, the reproducibility anchor is content_sha256
(SHA-256 over the sorted list of "path sha256 size" lines); the ZIP SHA-256 identifies this exact file.
Usage: python3 tools/build-marketplace-zip.py [--out DIR]   (default deliveries/V<version>, not tracked)
"""
import argparse, hashlib, json, re, subprocess, sys, zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
INTEGRATION = ROOT / 'custom_components' / 'weather_station_premium'
LIMIT = 99_000_000
EXCLUDE = re.compile(r'(^|/)(__pycache__|\.DS_Store|Thumbs\.db)(/|$)|\.py[co]$')
DATE = (1980, 1, 1, 0, 0, 0)


def sha(b): return hashlib.sha256(b).hexdigest()


def files(base, prefix=''):
    out = {}
    for p in sorted(base.rglob('*')):
        rel = p.relative_to(base).as_posix()
        if p.is_file() and not EXCLUDE.search(rel): out[prefix + rel] = p.read_bytes()
    return out


def write_zip(path, entries):
    with zipfile.ZipFile(path, 'w', zipfile.ZIP_DEFLATED, compresslevel=9) as z:
        for name in sorted(entries):
            info = zipfile.ZipInfo(name, DATE); info.compress_type = zipfile.ZIP_DEFLATED; info.external_attr = 0o644 << 16; info.create_system = 3
            z.writestr(info, entries[name], compresslevel=9)


def verify(path, entries):
    with zipfile.ZipFile(path) as z:
        assert z.testzip() is None, 'CRC error'
        names = z.namelist(); assert names == sorted(entries), 'entry list differs'
        assert len(names) == len(set(names)), 'duplicate entries'
        assert not any(n.startswith('/') or '..' in n.split('/') for n in names), 'unsafe path'
        expanded = sum(i.file_size for i in z.infolist())
        for n in names: assert sha(z.read(n)) == sha(entries[n]), n
    return expanded


def content_hash(entries):
    return sha('\n'.join(f'{n} {sha(b)} {len(b)}' for n, b in sorted(entries.items())).encode())


def main():
    ap = argparse.ArgumentParser(description=__doc__); ap.add_argument('--out', type=Path, default=ROOT / 'deliveries' / ('V' + (ROOT / 'VERSION').read_text(encoding='utf-8').split()[0])); a = ap.parse_args()
    out = a.out.resolve(); out.mkdir(parents=True, exist_ok=True)
    version = (ROOT / 'VERSION').read_text(encoding='utf-8').split()[0]
    manifest = json.loads((INTEGRATION / 'manifest.json').read_text(encoding='utf-8'))
    assert manifest['version'].startswith(version), (manifest['version'], version)
    commit = subprocess.run(['git', '-C', str(ROOT), 'rev-parse', 'HEAD'], capture_output=True, text=True).stdout.strip()
    # the integration's own source commit (last commit touching custom_components/) – stable across later doc-only commits
    integration_commit = subprocess.run(['git', '-C', str(ROOT), 'log', '-1', '--format=%H', '--', 'custom_components'], capture_output=True, text=True).stdout.strip()
    dirty = bool(subprocess.run(['git', '-C', str(ROOT), 'status', '--porcelain', '--', 'custom_components'], capture_output=True, text=True).stdout.strip())
    # runtime manifest must describe exactly the shipped runtime
    rm = json.loads((INTEGRATION / 'www' / 'runtime-manifest.json').read_text(encoding='utf-8'))
    rt = INTEGRATION / 'www' / 'runtime'
    shipped = {p.relative_to(rt).as_posix() for p in rt.rglob('*') if p.is_file()}
    assert shipped == set(rm['files']), ('runtime manifest mismatch', sorted(shipped ^ set(rm['files']))[:10])
    for n, rec in rm['files'].items():
        h = rec['sha256'] if isinstance(rec, dict) else rec
        assert sha((rt / n).read_bytes()) == h, ('runtime hash', n)
    market = files(INTEGRATION)
    install = files(INTEGRATION, 'custom_components/weather_station_premium/')
    install['beispiel.yaml'] = (ROOT / 'frontend' / 'beispiel.yaml').read_bytes()
    install['CHANGELOG.md'] = (ROOT / 'CHANGELOG.md').read_bytes()
    for legal in ('LICENSE', 'LICENSE.md', 'THIRD_PARTY_NOTICES.md', 'AUTHORS.md'):
        if (ROOT / legal).exists(): install[legal] = (ROOT / legal).read_bytes()
    install['INSTALLATION.md'] = (
        f'# Weather Station Premium {version} DEV – Installation\n\nChristian Köhler, ursprünglicher Schöpfer und Projektgründer.\n\n'
        '1. Home Assistant sichern.\n2. Ordner `custom_components/weather_station_premium/` in das HA-Konfigurationsverzeichnis kopieren '
        '(vorhandenen Ordner ersetzen) oder per Deploy Relay Agent den Zweig `WSP-3.9.xx` installieren.\n3. Home Assistant neu starten, '
        'Browser-Cache leeren (Version im Info-Dialog prüfen).\n\nDEV-Stand, keine FINAL-Freigabe. Rückweg: 3.9.1 DEV (Commit 3a45e60).\n'
        f'\nQuellstand der Integration: {integration_commit}\n').encode()
    result = {'product': 'Weather Station Premium', 'author': 'Christian Köhler', 'version': version + ' DEV', 'source_commit': commit, 'integration_commit': integration_commit,
              'integration_tree_dirty': dirty, 'limit_bytes': LIMIT, 'packages': {}}
    for name, entries in (('weather_station_premium.zip', market), (f'Weather-Station-Premium-V{version}-DEV-Installation.zip', install)):
        path = out / name; write_zip(path, entries); expanded = verify(path, entries); size = path.stat().st_size
        rec = {'file': name, 'bytes': size, 'expanded_bytes': expanded, 'entries': len(entries), 'sha256': sha(path.read_bytes()),
               'content_sha256': content_hash(entries), 'below_limit_compressed': size < LIMIT, 'below_limit_expanded': expanded < LIMIT,
               'headroom_compressed_bytes': LIMIT - size, 'headroom_expanded_bytes': LIMIT - expanded}
        if name == 'weather_station_premium.zip':
            rec['root_layout'] = 'integration root (manifest.json at ZIP root)'
            assert 'manifest.json' in entries and '__init__.py' in entries, 'integration root layout'
        result['packages'][name] = rec
        assert rec['below_limit_compressed'] and rec['below_limit_expanded'], (name, size, expanded)
        (out / (name + '.sha256')).write_text(f'{rec["sha256"]}  {name}\n')
    (out / 'packages.json').write_text(json.dumps(result, indent=1, ensure_ascii=False))
    print(json.dumps(result, indent=1, ensure_ascii=False))


if __name__ == '__main__':
    main()
