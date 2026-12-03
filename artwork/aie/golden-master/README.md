# AIE Golden Masters

Immutable original artwork, supplied by the owner on 2026-12-03. All 38 original files are now present and SHA-256 verified against the unchanged repository manifest. Seven existing WebP originals were preserved byte-for-byte; the 31 missing PNG originals were imported from `WSP-V2.1.0-Repo-Uebergabe.zip` on 2026-12-03.

Source archive SHA-256: `4e63eef5e5ac5e9adafc2fc744ca719d9f4186193b614ccc6806af4836bf555b`.

Never replace an original with a derivative, resize an original, remove its transparency or delete a master. Store runtime assets separately in frontend/assets/. The original weather-front WebP is 512 x 512 without alpha; preserve it unchanged. The other 37 originals are 2048 x 2048.

Verification: archive CRC, all 38 original SHA-256 hashes, image decoding, dimensions and alpha channels checked before import; all 38 staged Git blobs checked against manifest SHA-256 before commit. No frontend/runtime files were imported.

To verify the inventory again from the repository root:

```console
python -c "import hashlib,json,pathlib; p=pathlib.Path('artwork/aie/golden-master'); m=json.loads((p/'manifest.json').read_text(encoding='utf-8')); assert len(m)==38 and len({x['original'] for x in m})==38; assert all(hashlib.sha256((p/x['original']).read_bytes()).hexdigest()==x['sha256'] for x in m); print('38/38 SHA-256 verified')"
```

This completes the source-artwork archive; it is not an installable card update or a V2.1.0 runtime release.
