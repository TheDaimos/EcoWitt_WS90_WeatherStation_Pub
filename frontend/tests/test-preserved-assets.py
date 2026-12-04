"""Verify binary originals/runtime assets and unchanged original engine sources."""
import hashlib
import json
from pathlib import Path
from PIL import Image

F=Path(__file__).resolve().parents[1]
R=F.parent
sha=lambda raw:hashlib.sha256(raw).hexdigest()
inventory=json.loads((F/'AIE-assets.json').read_text(encoding='utf-8'))
assert len(inventory)==38 and len({m['original'] for m in inventory})==38
masters_checked=0
for item in inventory:
    runtime=F/'assets'/(item['asset']+'.webp')
    assert sha(runtime.read_bytes())==item['runtime_sha256'],runtime.name
    with Image.open(runtime) as im:
        assert im.size==tuple(item['runtime_size'])==(512,512),runtime.name
        im.verify()
    original=R/'artwork/aie/golden-master'/item['original']
    if original.exists():
        masters_checked+=1
        assert sha(original.read_bytes())==item['sha256'],original.name
        with Image.open(original) as im:
            assert im.size==(item['width'],item['height'])
            assert ('A' in im.getbands() or 'transparency' in im.info)==item['alpha']
            im.verify()
baseline=json.loads((F/'tests/preserved-assets-v221.json').read_text(encoding='utf-8'))
for path,digest in baseline.items():
    current=F/Path(path).relative_to('frontend')
    assert sha(current.read_bytes())==digest,path
# V2.3.0: Living core intentionally updated (ice memory, gradual retirement, preview tiers); Classic unchanged.
engines={'weather-effects.js':'7d13c223f987c95b2e25bf1007833e7e4ff5b38704ec991567432c5ed7f0681f',
         'weather-effects-classic.js':'18aa0086a06bea39ab32cfdf5aabd56013c5b6bdd6964505abbddfb8e509ddef'}
for name,digest in engines.items():
    # Git's text checkout can use CRLF on Windows; compare the exact Git/LF source.
    source=(F/name).read_text(encoding='utf-8')
    # Only the approved wipe eligibility and classic freeze-drift argument
    # may differ from the original engine. Reverse those exact edits.
    source=source.replace("const WIPE_MODES=['rain','dew','frost','fog','snow'];","const WIPE_MODES=['rain','dew','frost'];").replace("['rain','dew','frost','fog','snow'].includes(this.mode)","['rain','dew','frost'].includes(this.mode)").replace("tick(freezeDrift=false){if(!freezeDrift&&","tick(){if(")
    assert sha(source.encode('utf-8'))==digest,name
for direction,blob in [('left','fce7231f597e8644e049d7aaf62f096c7aa81499'),('right','6b192ea51fb19948b3396a2a3cb9211b46d9b464')]:
    name=f'gewitterradar-chevron-{direction}-silver-hires.svg'
    raw=(F/'assets'/name).read_bytes()
    assert hashlib.sha1(b'blob '+str(len(raw)).encode()+b'\0'+raw).hexdigest()==blob,name
    master=R/'artwork/compass-chevron/hires'/name
    if master.exists():assert master.read_bytes()==raw
print(f'PASS: 38 Retina runtime images, {masters_checked} available Golden Masters, all 61 baseline premium/runtime assets, original engine rendering (except approved wipe gates), and exact upstream silver SVGs')
