"""Existing CI delivery job: preserve local executed browser evidence, test real DRA once."""
import json,subprocess,sys,shutil
from pathlib import Path
R=Path(__file__).resolve().parents[1];Q=R/'deliveries/V3.0.9/qa';Q.mkdir(parents=True,exist_ok=True)
subprocess.run([sys.executable,'tools/check-v309-preservation.py'],cwd=R,check=True)
data=json.loads((R/'docs/V3.0.9-VALIDATION.json').read_text(encoding='utf-8'));assert all(x['passed'] for x in data['tests'])
run=subprocess.run([sys.executable,'tools/test-v309-dra.py'],cwd=R)
data['tests']=[x for x in data['tests'] if x['test']!='dra-consumer']+[{'test':'dra-consumer','passed':run.returncode==0,'execution':'Existing pinned original DRA; isolated V308 -> V309 install/backup/restore'}]
(Q/'results.json').write_text(json.dumps(data,indent=2)+'\n')
shutil.copyfile(R/'docs/V3.0.9-PRESERVATION.json',Q/'preservation.json')
(Q/'chromium').mkdir(exist_ok=True)
for p in (R/'docs/previews/v3_0_9').glob('*.png'):shutil.copyfile(p,Q/'chromium'/p.name)
raise SystemExit(run.returncode)
