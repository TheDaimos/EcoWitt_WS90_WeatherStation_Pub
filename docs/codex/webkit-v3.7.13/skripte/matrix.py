import json,os,subprocess,sys,time
from pathlib import Path
base=Path('/mnt/c/Git/Work/Temp/wsp-webkit-3713');e=base/'evidence';repo='/var/tmp/wsp-webkit-3713/repo';run=str(base/'run_suite.py')
cases=[]
for engine,python,browser in [('webkit2405','/var/tmp/wsp-webkit-3712/venv/bin/python','webkit'),('chromium1259','/var/tmp/wsp-webkit-3712/venv/bin/python','chromium'),('webkit2388','/var/tmp/wsp-webkit-3713/venv165/bin/python','webkit')]:
 for script,kind in [('tools/test-v351-layout.py','layout'),('tools/test-v350-browser.py','browser')]:cases.append((engine,python,browser,script,kind))
rows=[]
for engine,python,browser,script,kind in cases:
 label=engine+'-'+kind;args=[python,'-u','-B',run,repo,'--script',script,'--browser',browser,'--label',label]+(['--fixed-clock'] if kind=='layout' else [])
 current={'engine':engine,'suite':script,'label':label,'status':'running'}
 (e/'matrix.json').write_text(json.dumps({'completed':rows,'current':current},indent=2));print('START',label,flush=True);start=time.monotonic()
 (e/label).mkdir(exist_ok=True)
 with (e/label/'outer-console.log').open('w',encoding='utf-8') as log:
  p=subprocess.Popen(args,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True,encoding='utf-8',env={**os.environ,'PYTHONIOENCODING':'utf-8'})
  for line in p.stdout:log.write(line);log.flush();print(label,line.rstrip(),flush=True)
  code=p.wait()
 rows.append({**current,'status':'passed' if code==0 else 'failed','exit_code':code,'seconds':round(time.monotonic()-start,2)});print('END',label,code,flush=True)
 (e/'matrix.json').write_text(json.dumps({'completed':rows,'current':None},indent=2))
sys.exit(1 if any(x['exit_code'] for x in rows) else 0)
