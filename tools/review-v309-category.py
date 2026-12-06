"""Record an explicitly completed visual review before the per-category git checkpoint."""
import json,sys,subprocess
from pathlib import Path
r=Path(__file__).resolve().parents[1];p=r/'docs/V3.0.9-WORK-STATUS.json';s=json.loads(p.read_text(encoding='utf-8'));cat=sys.argv[1]
assert s['categories'][cat]['complete']
s['categories'][cat]['visual_review']='Passed: light, dark and neutral contacts inspected; metallic contours/motifs retained'
s['processed_graphics']=[x['manifest_id'] for x in s['inputs'] if x.get('status') in ['new-active','already-existing','archived-conflict-awaiting-owner']]
s['active_new_asset_ids']=[x['asset_id'] for x in s['inputs'] if x.get('status')=='new-active']
s['last_verified_commit_before_checkpoint']=subprocess.check_output(['git','rev-parse','HEAD'],cwd=r,text=True).strip()
p.write_text(json.dumps(s,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
with (r/'docs/V3.0.9-CHECKPOINT.md').open('a',encoding='utf-8') as f:f.write(f'\nNachher-Sichtprüfung `{cat}`: hell/dunkel/neutral bestanden; Rubrik zum Commit/Push freigegeben. Vorheriger HEAD {s["last_verified_commit_before_checkpoint"]}. Weiter mit nächster noch nicht bearbeiteter Rubrik.\n')
