"""Sequential native Windows QA; store every completed suite before proceeding."""
import json,os,subprocess,sys,time
from pathlib import Path
base=Path(__file__).resolve().parent;e=base/'evidence';repo=base/'repo';runner=base/'run_suite.py'
old=base.parent/'wsp-webkit-3712/venv165/Scripts/python.exe';new=base.parent/'wsp-webkit-3712/venv/Scripts/python.exe'
state=e/'native-matrix.json'
cases=[]
for engine,python,browser in [('webkit2388',old,'webkit'),('webkit2405',new,'webkit'),('chromium1259',new,'chromium')]:
 cases.append({'engine':engine,'kind':'layout','python':str(python),'browser':browser,'script':'tools/test-v351-layout.py','label':engine+'-layout-windows-r2' if engine=='webkit2388' else engine+'-layout-windows'})
for engine,python,browser in [('webkit2405',new,'webkit'),('webkit2388',old,'webkit'),('chromium1259',new,'chromium')]:
 cases.append({'engine':engine,'kind':'browser','python':str(python),'browser':browser,'script':'tools/test-v350-browser.py','label':engine+'-browser-windows'})
cases.extend([{'engine':'node24','kind':'words','script':'tools/test-v372-words.mjs','label':'native-words'}, {'engine':'python312-node24','kind':'gate','python':str(new),'script':'tools/test-v350.py','label':'native-quick-gate'}])
completed=json.loads(state.read_bytes())['completed'] if state.exists() else []
env={**os.environ,'PYTHONIOENCODING':'utf-8'}
sys.stdout.reconfigure(encoding='utf-8')
for case in cases:
 if any(r['label']==case['label'] for r in completed):continue
 folder=e/case['label'];folder.mkdir(exist_ok=True)
 # Preserve an interrupted invocation, if resuming this matrix later.
 if (folder/'console.log').exists():
  saved=folder/('interrupted-'+str(int(time.time())));saved.mkdir()
  for name in ['console.log','outer-console.log','invocation.json']:
   if (folder/name).exists():(folder/name).rename(saved/name)
 state.write_text(json.dumps({'platform':'win32','completed':completed,'current':case},indent=2))
 if case['kind']=='words':args=['node',case['script']]
 else:
  args=[case['python'],'-u','-B',str(runner),str(repo),'--script',case['script'],'--label',case['label']]
  if case.get('browser'):args+=['--browser',case['browser']]
  if case['kind']=='gate':args+=['--gate']
 print('START',case['label'],flush=True);start=time.monotonic()
 with (folder/'outer-console.log').open('w',encoding='utf-8') as log:
  p=subprocess.Popen(args,cwd=repo,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True,encoding='utf-8',env=env)
  for line in p.stdout:log.write(line);log.flush();print(case['label'],line.rstrip(),flush=True)
  code=p.wait()
 completed.append({**case,'status':'passed' if code==0 else 'failed','exit_code':code,'seconds':round(time.monotonic()-start,2)})
 state.write_text(json.dumps({'platform':'win32','completed':completed,'current':None},indent=2));print('END',case['label'],code,flush=True)
print('COMPLETE native matrix',flush=True)
