"""Run each original suite sequentially on frozen candidate B; resume completed cases."""
import json,os,subprocess,sys,time
from pathlib import Path
base=Path(__file__).resolve().parent;e=base/'evidence';repo=base/'repo';state=e/'verification-matrix-B.json'
stop=e/'stop-after-current.json'
if stop.exists() and not json.loads(stop.read_bytes()).get('remaining_matrix_cases_authorized',False):
    raise SystemExit('Owner requested stop; do not resume the matrix without a new instruction.')
linux='/var/tmp/wsp-webkit-3713/repo';shared='/mnt/c/Git/Work/Temp/wsp-webkit-3713'
native_new=str(base.parent/'wsp-webkit-3712/venv/Scripts/python.exe');native_old=str(base.parent/'wsp-webkit-3712/venv165/Scripts/python.exe')
linux_new='/var/tmp/wsp-webkit-3712/venv/bin/python';linux_old='/var/tmp/wsp-webkit-3713/venv165/bin/python'
cases=[]
for platform in ['windows','wsl']:
    for kind,script in [('layout','tools/test-v351-layout.py'),('browser','tools/test-v350-browser.py')]:
        engines=[('webkit2388','webkit'),('webkit2405','webkit'),('chromium1259','chromium')] if kind=='layout' else [('webkit2405','webkit'),('webkit2388','webkit'),('chromium1259','chromium')]
        for engine,browser in engines:
            cases.append({'platform':platform,'engine':engine,'kind':kind,'script':script,'browser':browser,'label':'b-'+platform+'-'+engine+'-'+kind})
    cases.append({'platform':platform,'engine':'node24','kind':'words','script':'tools/test-v372-words.mjs','label':'b-'+platform+'-words'})
    cases.append({'platform':platform,'engine':'python312-node24','kind':'gate','script':'tools/test-v350.py','label':'b-'+platform+'-quick-gate'})
cases.append({'platform':'windows','engine':'chromium1259-webkit2405','kind':'demo','script':'tools/test-v350-demo.py','label':'portable-demo'})
cases.append({'platform':'wsl','engine':'chromium1259-webkit2405','kind':'previews','label':'return-previews'})
completed=json.loads(state.read_bytes())['completed'] if state.exists() else []
expected=json.loads((e/'source-snapshot.json').read_bytes())['managed_tree_sha256']
sys.stdout.reconfigure(encoding='utf-8')
for case in cases:
    if any(x['label']==case['label'] for x in completed):continue
    assert json.loads((e/'source-snapshot.json').read_bytes())['managed_tree_sha256']==expected,'source freeze changed'
    folder=e/case['label'];folder.mkdir(exist_ok=True)
    old_meta=folder/'invocation.json'
    if old_meta.exists():
        meta=json.loads(old_meta.read_bytes())
        if 'exit_code' in meta and meta.get('payload_tree_sha256')==expected:
            completed.append({**case,'status':'passed' if meta['exit_code']==0 else 'failed','exit_code':meta['exit_code'],'seconds':meta.get('seconds'),'recovered_completed_invocation':True})
            state.write_text(json.dumps({'source_tree_sha256':expected,'completed':completed,'current':None},indent=2));continue
    for name in ['outer-console.log','console.log','invocation.json']:
        if (folder/name).exists():
            saved=folder/('interrupted-'+str(int(time.time())));saved.mkdir(exist_ok=True);(folder/name).rename(saved/name)
    env={**os.environ,'PYTHONUTF8':'1','PYTHONIOENCODING':'utf-8','PYTHONDONTWRITEBYTECODE':'1'}
    platform=case['platform'];engine=case['engine']
    python=(native_old if engine=='webkit2388' else native_new) if platform=='windows' else (linux_old if engine=='webkit2388' else linux_new)
    prefix=[] if platform=='windows' else ['wsl','-d','Ubuntu-24.04','--user','root','--cd',linux,'--']
    if case['kind']=='words':
        node='node' if platform=='windows' else '/var/tmp/wsp-webkit-3713/toolchain/node-v24.24.0-linux-x64/bin/node'
        args=prefix+[node,case['script']]
    elif case['kind']=='previews':args=prefix+[python,'-u','-B',shared+'/capture_return_previews.py']
    else:
        args=prefix+[python,'-u','-B']+(['-X','utf8'] if platform=='windows' else [])+[str(base/'run_suite.py') if platform=='windows' else shared+'/run_suite.py',str(repo) if platform=='windows' else linux,'--script',case['script'],'--label',case['label']]
        if case.get('browser'):args+=['--browser',case['browser']]
        if case['kind']=='gate':
            args+=['--gate']
            if platform=='windows':
                root=Path('C:/Git/q');root.mkdir(exist_ok=True);assert root.resolve()==root
                temp=chr(92)*2+'?'+chr(92)+str(root.resolve());env.update({'TMPDIR':temp,'TEMP':temp,'TMP':temp})
    state.write_text(json.dumps({'source_tree_sha256':expected,'completed':completed,'current':case},indent=2));print('START',case['label'],flush=True)
    start=time.monotonic();tail=[]
    with (folder/'outer-console.log').open('w',encoding='utf-8') as log:
        process=subprocess.Popen(args,cwd=repo,env=env,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True,encoding='utf-8')
        for line in process.stdout:
            log.write(line);log.flush();print(case['label'],line.rstrip(),flush=True);tail.append(line);tail=tail[-20:]
        code=process.wait()
    completed.append({**case,'status':'passed' if code==0 else 'failed','exit_code':code,'seconds':round(time.monotonic()-start,2)})
    state.write_text(json.dumps({'source_tree_sha256':expected,'completed':completed,'current':None},indent=2));print('END',case['label'],code,flush=True)
    if 'source freeze mismatch' in ''.join(tail):raise SystemExit('Source changed; remaining QA stopped')
print('COMPLETE candidate B matrix',flush=True)
raise SystemExit(1 if any(x['exit_code'] for x in completed) else 0)
