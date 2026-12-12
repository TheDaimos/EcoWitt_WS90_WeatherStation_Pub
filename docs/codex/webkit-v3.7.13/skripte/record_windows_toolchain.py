"""Record only the QA tool versions and browser paths."""
import importlib.metadata,json,subprocess,sys
from pathlib import Path
base=Path(__file__).resolve().parent;prior=base.parent/'wsp-webkit-3712'
info={'platform':sys.platform,'python':sys.version,'node':subprocess.check_output(['node','--version'],text=True).strip(),'playwright':{}}
for name,cache in [('venv165','browsers165'),('venv','browsers')]:
    lib=prior/name/'Lib/site-packages'
    pw=next(d for d in importlib.metadata.distributions(path=[str(lib)]) if d.metadata['Name']=='playwright')
    config=json.loads((lib/'playwright/driver/package/browsers.json').read_bytes())
    info['playwright'][name]={'version':pw.version,'cache':str(prior/cache),'browsers':[{'name':b['name'],'revision':b['revision'],'browser_version':b.get('browserVersion')} for b in config['browsers'] if b['name'] in ['chromium','webkit']]}
info['python_dependencies']={n:importlib.metadata.version(n) for n in ['PyYAML','Jinja2','aiohttp','Pillow']}
(base/'evidence/windows-toolchain.json').write_bytes((json.dumps(info,indent=2)+'\n').encode())
print(json.dumps(info,indent=2))
