"""Summarize original results without treating partial or stale output as a pass."""
import json,sys
from pathlib import Path
if hasattr(sys.stdout,'reconfigure'):sys.stdout.reconfigure(encoding='utf-8')
base=Path(__file__).resolve().parent;e=base/'evidence';rows=[]
native=json.loads((e/'native-matrix.json').read_bytes()) if (e/'native-matrix.json').exists() else None
verification=json.loads((e/'verification-matrix-B.json').read_bytes()) if (e/'verification-matrix-B.json').exists() else None
running={(native.get('current') or {}).get('label')} if native else set()
if verification:running.add((verification.get('current') or {}).get('label'))
if (e/'run-control.json').exists():running.update(json.loads((e/'run-control.json').read_bytes())['active_labels'])
for folder in sorted(e.iterdir()):
    invocation=folder/'invocation.json'
    if not invocation.exists():continue
    meta=json.loads(invocation.read_bytes());script=meta.get('script')
    if script not in ['tools/test-v351-layout.py','tools/test-v350-browser.py']:continue
    kind='layout' if script.endswith('layout.py') else 'browser';expected=271 if kind=='layout' else 184
    filename='layout-v351.json' if kind=='layout' else 'terminology.json';result=folder/'suite-artifacts'/filename
    complete='exit_code' in meta
    fresh=filename in meta.get('fresh_json_outputs',[filename])
    status=('running' if folder.name in running else 'interrupted') if not complete else 'passed' if meta['exit_code']==0 else 'failed'
    passed=total=None;failed=[]
    if complete and fresh and result.exists():
        data=json.loads(result.read_bytes())
        if kind=='layout':
            total=len(data['results']);passed=sum(data['results'].values());failed=[k for k,v in data['results'].items() if not v]
        else:total=len(data['checks']);passed=total if data['passed'] else 0
        if total!=expected:status='incomplete'
    elif complete:
        capture=folder/('results-captured.json' if kind=='layout' else 'cases-captured.json')
        if capture.exists():
            captured=json.loads(capture.read_bytes());total=len(captured)
            passed=sum(captured.values()) if isinstance(captured,dict) else total
        status='aborted'
    if status=='passed':assert passed==total==expected,(folder.name,passed,total)
    platform=meta.get('platform','win32' if '-windows' in folder.name else 'linux')
    engine=('Chromium 1259' if meta['browser']=='chromium' else 'WebKit 2388' if meta.get('playwright')=='1.65.3' or '2388' in folder.name else 'WebKit 2405')
    payload=meta.get('payload_tree_sha256','78fe162e81b17d01fe949380888663dc769c1da34bb3bd4c17f76d4d03616602')
    rows.append({'label':folder.name,'candidate':'A' if payload.startswith('78fe162e') else 'B','payload_tree_sha256':payload,'platform':'Windows nativ' if platform=='win32' else 'WSL Ubuntu 24.04','engine':engine,'playwright':meta.get('playwright','1.65.3' if '2388' in folder.name else '1.66.0'),'suite':kind,'status':status,'passed':passed,'recorded_checks':total,'expected_checks':expected,'exit_code':meta.get('exit_code'),'extra_fixed_date':meta.get('fixed_clock'),'failed':failed,'script_sha256':meta['script_sha256']})
gates=[]
gate_labels=[('quick-gate','WSL Ubuntu 24.04')]+[(p.name,'Windows nativ') for p in sorted(e.glob('native-quick-gate*')) if p.is_dir()]+[(p.name,'Windows nativ' if 'windows' in p.name else 'WSL Ubuntu 24.04') for p in sorted(e.glob('b-*-quick-gate')) if p.is_dir()]
for label,platform in gate_labels:
    file=e/label/'suite-artifacts/results.json'
    if file.exists():
        results=json.loads(file.read_bytes())['tests'];gates.append({'label':label,'platform':platform,'passed':sum(x['passed'] for x in results),'groups':len(results),'failed':[x['test'] for x in results if not x['passed']]})
    elif (e/label/'outer-console.log').exists():gates.append({'label':label,'platform':platform,'status':'initialization_aborted','passed':None,'groups':None})
reconciled=[]
for case in native['completed'] if native else []:
    invocation=e/case['label']/'invocation.json'
    meta=json.loads(invocation.read_bytes()) if invocation.exists() else {}
    actual=meta.get('exit_code')
    if actual is None and case['kind']=='words':actual=case['exit_code']
    if actual is None:status='initialization_aborted'
    else:status='passed' if actual==0 else 'failed'
    reconciled.append({'label':case['label'],'recorded_launcher_exit_code':case['exit_code'],'actual_test_exit_code':actual,'status':status})
summary={'source_base':'66fd1b504633722d59afeba54b5a7fb0aec4b1b7','source_dirty':True,'browser_runs':rows,'gates':gates,'native_matrix':native,'native_matrix_reconciled':reconciled,'verification_matrix_B':verification}
(e/'native-matrix-reconciled.json').write_bytes((json.dumps(reconciled,indent=2)+'\n').encode())
(e/'qa-summary.json').write_bytes((json.dumps(summary,indent=2,ensure_ascii=False)+'\n').encode())
lines=['| Kandidat | Plattform | Engine | Suite | Ergebnis | Zusatz-Uhr | Lauf |','|---|---|---|---|---|---|---|']
for r in rows:
    score=('läuft' if r['status']=='running' else 'unterbrochen, kein Endergebnis') if r['passed'] is None else ('Abbruch, '+str(r['recorded_checks'])+' Prüfungen erfasst' if r['status']=='aborted' else str(r['passed'])+'/'+str(r['expected_checks'])+' ('+r['status']+')')
    lines.append('| '+' | '.join([r['candidate'],r['platform'],r['engine'],r['suite'],score,'12:00 UTC' if r['extra_fixed_date'] else 'original',r['label']])+' |')
(e/'qa-table.md').write_bytes(('\n'.join(lines)+'\n').encode())
print('\n'.join(lines))
