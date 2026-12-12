"""Execute original suites; optional external fixed Date for reproducible layout fixtures."""
import argparse,datetime,hashlib,importlib.metadata,json,os,runpy,shutil,subprocess,sys,tempfile,time,traceback
from pathlib import Path
if os.name=='nt' and not sys.flags.utf8_mode:
 # Match the repository's UTF-8 text files and the Linux QA locale.
 os.environ['PYTHONUTF8']='1';raise SystemExit(subprocess.run([sys.executable,'-u','-B','-X','utf8',*sys.argv]).returncode)
ap=argparse.ArgumentParser();ap.add_argument('repo',type=Path);ap.add_argument('--script',required=True);ap.add_argument('--browser');ap.add_argument('--label',required=True);ap.add_argument('--fixed-clock',action='store_true');ap.add_argument('--gate',action='store_true');ap.add_argument('--network-diagnostics',action='store_true');a=ap.parse_args()
base=Path(__file__).parent;out=base/'evidence'/a.label;out.mkdir(parents=True,exist_ok=True);repo=a.repo.resolve()
if os.name=='nt':
 sdk=importlib.metadata.version('playwright');cache=Path('C:/Git/Work/Temp/wsp-webkit-3712')/('browsers165' if sdk=='1.65.3' else 'browsers')
 os.environ['PLAYWRIGHT_BROWSERS_PATH']=str(cache)
 import playwright
 config=json.loads((Path(playwright.__file__).parent/'driver/package/browsers.json').read_bytes())
 revision=next(b['revision'] for b in config['browsers'] if b['name']=='chromium')
 chromium=cache/('chromium-'+revision)/'chrome-win64/chrome.exe'
 if chromium.exists():os.environ['WSP_BROWSER_PATH']=str(chromium)
else:
 node=next(Path('/var/tmp/wsp-webkit-3713/toolchain').glob('node-v24.*-linux-x64/bin'))
 os.environ['PATH']=str(node)+os.pathsep+os.environ['PATH'];os.environ['PLAYWRIGHT_BROWSERS_PATH']='/var/tmp/wsp-webkit-3712/browsers'
os.environ['PYTHONIOENCODING']='utf-8'
if a.gate:
 import subprocess
 os.environ['WSP_QA']='quick';os.environ['WSP_BEFORE']='de327b0'
 gh=(shutil.which('gh') or 'C:/Program Files/GitHub CLI/gh.exe') if os.name=='nt' else '/mnt/c/Program Files/GitHub CLI/gh.exe'
 os.environ['GITHUB_TOKEN']=subprocess.check_output([gh,'auth','token'],text=True,stderr=subprocess.PIPE).strip()
network=[];failure_snapshots=0
def failure_snapshot(page,method,target=''):
 global failure_snapshots
 failure_snapshots+=1;record={'method':method,'target':target,'url':page.url,'original_failure_kept':True}
 expression="""()=>{const c=window.demoCard,r=c?.shadowRoot,m=r?.querySelector('dialog.menu'),brief=u=>u.startsWith('data:')?u.slice(0,40)+'…':u;return {ready:document.readyState,visibility:document.visibilityState,focus:document.hasFocus(),card:!!c,connected:c?.isConnected,overview:!!r?.querySelector('.overview'),version:c?.frontendVersion,syncError:c?._wspSyncError,menu:m&&{open:m.open,hidden:m.hidden,type:m.dataset.aieDialog},solar:r?.querySelector('[data-solar-phase]')?.innerHTML,scripts:[...document.scripts].map(x=>({src:brief(x.src),type:x.type})),incompleteImages:[...document.images].filter(x=>!x.complete).map(x=>brief(x.src)).slice(0,20),resources:performance.getEntriesByType('resource').slice(-20).map(x=>({name:brief(x.name),duration:x.duration,type:x.initiatorType}))}}"""
 try:record['state']=page.locator('html').evaluate('(el,source)=>(0,eval)(source)()',expression,timeout=2000)
 except Exception as error:record['snapshot_error']=str(error)
 try:(out/('failure-snapshot-'+str(failure_snapshots)+'.json')).write_text(json.dumps(record,indent=2))
 except OSError:pass
if a.browser:
 from playwright.sync_api import Browser,Locator
 native_click=Locator.click
 def observed_click(self,*args,**kwargs):
  try:return native_click(self,*args,**kwargs)
  except Exception:
   failure_snapshot(self.page,'click',self._impl_obj._selector);raise
 Locator.click=observed_click
 new=Browser.new_page;page_count=0
 if a.fixed_clock:
  fixed=datetime.datetime(2026,12,12,12,tzinfo=datetime.timezone.utc);real=datetime.datetime
  class Fixed(real):
   @classmethod
   def now(cls,tz=None):return real.fromtimestamp(fixed.timestamp(),tz or datetime.timezone.utc)
  datetime.datetime=Fixed
 def page(self,*args,**kwargs):
  global page_count
  page_count+=1;print('PAGE',page_count,kwargs.get('viewport','default'),flush=True);metadata['browser_executable']=self.browser_type.executable_path;p=new(self,*args,**kwargs)
  for method in ['goto','wait_for_function']:
   original=getattr(p,method)
   def observed(*args,_original=original,_method=method,**kwargs):
    try:return _original(*args,**kwargs)
    except Exception:
     failure_snapshot(p,_method);raise
   setattr(p,method,observed)
  if a.network_diagnostics:
   row={'page':page_count,'viewport':kwargs.get('viewport'),'requests':[],'events':[]};network.append(row);requests={}
   def begin(request):
    if not request.url.startswith(('http://127.0.0.1:','http://localhost:')):return
    entry={'url':request.url,'type':request.resource_type,'started':time.monotonic()};requests[id(request)]=entry;row['requests'].append(entry)
   def end(request,failed=False):
    entry=requests.get(id(request))
    if entry:entry.update({'seconds':round(time.monotonic()-entry['started'],3),'failed':request.failure if failed else None})
   p.on('request',begin);p.on('requestfinished',end);p.on('requestfailed',lambda request:end(request,True))
   p.on('domcontentloaded',lambda:row['events'].append({'event':'domcontentloaded','at':time.monotonic()}));p.on('load',lambda:row['events'].append({'event':'load','at':time.monotonic()}))
  if a.fixed_clock:p.clock.set_fixed_time(fixed)
  return p
 Browser.new_page=page
test=repo/a.script
snapshot=json.loads((base/'evidence/source-snapshot.json').read_bytes())
for path,entry in snapshot['files'].items():
 data=(repo/path).read_bytes();assert len(data)==entry['bytes'] and hashlib.sha256(data).hexdigest()==entry['sha256'],'source freeze mismatch: '+path
metadata={'script':a.script,'script_sha256':hashlib.sha256(test.read_bytes()).hexdigest(),'browser':a.browser,'python':sys.version,'platform':sys.platform,'utf8_mode':sys.flags.utf8_mode,'temp_dir':tempfile.gettempdir(),'playwright':importlib.metadata.version('playwright'),'started_epoch':time.time(),'fixed_clock':'2026-12-12T12:00:00Z' if a.fixed_clock else None,'source_base':'66fd1b5','source_dirty':True,'tests_modified':'version/cache markers only','gate':a.gate,'network_diagnostics':a.network_diagnostics}
metadata.update({'payload_tree_sha256':snapshot['managed_tree_sha256'],'runtime_aie_sha256':hashlib.sha256((repo/'custom_components/weather_station_premium/www/runtime/aie.js').read_bytes()).hexdigest()})
(out/'invocation.json').write_text(json.dumps(metadata,indent=2))
os.chdir(repo);sys.argv=[str(test)]+(['--browser',a.browser] if a.browser else [])
class Tee:
 def __init__(self,original,log):self.original,self.log=original,log
 def write(self,s):self.original.write(s);self.log.write(s);self.log.flush()
 def flush(self):self.original.flush();self.log.flush()
original_out,original_err=sys.stdout,sys.stderr
with (out/'console.log').open('w',encoding='utf-8') as log:
 sys.stdout,sys.stderr=Tee(original_out,log),Tee(original_err,log)
 try:
  print('RUN',a.label,'TEST SHA256',metadata['script_sha256'],flush=True)
  runpy.run_path(str(test),run_name='__main__');metadata['exit_code']=0
 except BaseException as ex:
  metadata['exit_code']=ex.code if isinstance(ex,SystemExit) and isinstance(ex.code,int) else 1
  if metadata['exit_code']:
   (out/'termination.txt').write_text(traceback.format_exc())
   tb=ex.__traceback__
   while tb:
    g=tb.tb_frame.f_globals
    if tb.tb_frame.f_code.co_filename==str(test):
     for key in ['results','cases','errors']:
      if key in g:
       try:(out/(key+'-captured.json')).write_text(json.dumps(g[key],indent=2))
       except TypeError:pass
     break
    tb=tb.tb_next
  raise
 finally:
  version=(repo/'VERSION').read_text().split()[0];q=repo/'deliveries'/('V'+version)/'qa'
  src=q/a.browser if a.browser else q
  if src.exists():shutil.copytree(src,out/'suite-artifacts',dirs_exist_ok=True)
  metadata['output_present']=[p.name for p in (out/'suite-artifacts').glob('*.json')] if (out/'suite-artifacts').exists() else []
  metadata['fresh_json_outputs']=[p.name for p in src.glob('*.json') if p.stat().st_mtime>=metadata['started_epoch']] if src.exists() else []
  metadata['seconds']=round(time.time()-metadata['started_epoch'],2)
  if a.network_diagnostics:(out/'network-diagnostics.json').write_text(json.dumps(network,indent=2))
  (out/'invocation.json').write_text(json.dumps(metadata,indent=2));sys.stdout,sys.stderr=original_out,original_err
