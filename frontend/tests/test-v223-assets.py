"""Pin original V2.2.1 button paint and exact upstream transparent chevron."""
import hashlib,re
from pathlib import Path
from PIL import Image

F=Path(__file__).resolve().parents[1];R=F.parent
old=(F/'tests/fixtures/premium-buttons-v221.css').read_text(encoding='utf-8')
assert hashlib.sha256(old.encode()).hexdigest()=='a6b3d9f5ab8f8d301dc9f9681baa1b297ce41c4b581f043cc90071755c4a3e72'
new=(F/'premium-buttons.js').read_text(encoding='utf-8')
old_bodies=re.findall(r'\{([^{}]*)\}',old)[:4]
new_bodies=re.findall(r'\{([^{}]*)\}',new)[:4]
assert len(old_bodies)==len(new_bodies)==4
for previous,current in zip(old_bodies,new_bodies):
    assert previous==current.replace('!important',''),'Original button face/frame/glints/active paint changed'
for side,digest in [('left','5d33f353ac0c3310d50e4b137a0e0eab297d765350522e5fdd93989feb0c9623'),('right','af2b2e392721eb5bcc7af92ef4749cb0d5a291434e3295006cfcc8dff79f2822')]:
    master=R/f'artwork/compass-chevron/runtime-original/gewitterradar-chevron-{side}-silver.webp'
    # Runtime install ZIP intentionally does not duplicate original artwork.
    current=master if master.exists() else F/'assets/system-chevron-silver.webp' if side=='left' else None
    if current is None:continue
    assert hashlib.sha256(current.read_bytes()).hexdigest()==digest
    with Image.open(current) as image:
        assert image.size==(104,104) and image.mode=='RGBA'
        alpha=image.getchannel('A')
        assert alpha.getextrema()==(0,255)
        assert all(alpha.getpixel(point)==0 for point in [(0,0),(103,0),(0,103),(103,103)])
        x0,y0,x1,y1=alpha.getbbox();assert x0>=4 and y0>=4 and x1<=100 and y1<=100
left=F/'assets/system-chevron-silver.webp'
assert hashlib.sha256(left.read_bytes()).hexdigest()=='5d33f353ac0c3310d50e4b137a0e0eab297d765350522e5fdd93989feb0c9623'
print('PASS: V2.2.1 source-exact face/frame/glints/blue active paint; original 104px RGBA chevrons, transparent outside/corners, identical live runtime bytes')
