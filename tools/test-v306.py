import json,subprocess,sys
from pathlib import Path
R=Path(__file__).resolve().parents[1];Q=R/'deliveries/V3.0.6/qa';Q.mkdir(parents=True,exist_ok=True)
subprocess.run([sys.executable,'tools/check-v306-preservation.py'],cwd=R,check=True)
subprocess.run([sys.executable,'tools/test-v306-writer.py'],cwd=R,check=True)
data=json.loads((R/'docs/V3.0.6-VALIDATION.json').read_text());run=subprocess.run([sys.executable,'tools/test-v306-dra.py'],cwd=R)
for row in data['tests']:
 if row['test']=='dra-consumer':row.update(passed=run.returncode==0,execution='GitHub Actions / existing real DRA consumer')
(Q/'results.json').write_text(json.dumps(data,indent=2)+'\n')
import shutil
shutil.copyfile(R/'docs/V3.0.6-PRESERVATION.json',Q/'preservation.json')
(Q/'chromium').mkdir(exist_ok=True)
for p in (R/'docs/previews/v3_0_6').glob('*.png'):shutil.copyfile(p,Q/'chromium'/p.name)
raise SystemExit(run.returncode)
