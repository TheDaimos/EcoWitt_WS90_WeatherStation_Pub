"""Capture child processes and propagate their real exit status."""
import argparse,json,os,subprocess,sys,time
from pathlib import Path
ap=argparse.ArgumentParser();ap.add_argument('--label',required=True);ap.add_argument('--short-temp',action='store_true');ap.add_argument('--long-temp',action='store_true');ap.add_argument('command',nargs=argparse.REMAINDER);a=ap.parse_args()
command=a.command[1:] if a.command[:1]==['--'] else a.command;assert command
base=Path(__file__).resolve().parent;out=base/'evidence'/a.label;out.mkdir(exist_ok=True)
env={**os.environ,'PYTHONUTF8':'1','PYTHONIOENCODING':'utf-8','PYTHONDONTWRITEBYTECODE':'1'}
if a.short_temp or a.long_temp:
    root=Path('C:/Git/q');root.mkdir(exist_ok=True);assert root.resolve()==root
    temp=(chr(92)*2+'?'+chr(92)+str(root.resolve())) if a.long_temp else str(root)
    env.update({'TMPDIR':temp,'TEMP':temp,'TMP':temp})
sys.stdout.reconfigure(encoding='utf-8');start=time.time()
with (out/'outer-console.log').open('w',encoding='utf-8') as log:
    process=subprocess.Popen(command,cwd=base/'repo',env=env,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True,encoding='utf-8')
    for line in process.stdout:log.write(line);log.flush();print(line.rstrip(),flush=True)
    code=process.wait()
(out/'logged-run.json').write_bytes((json.dumps({'command':command,'exit_code':code,'seconds':round(time.time()-start,2),'temp_root':env.get('TMP') if a.short_temp or a.long_temp else None,'extended_length_paths':a.long_temp},indent=2)+'\n').encode())
raise SystemExit(code)
