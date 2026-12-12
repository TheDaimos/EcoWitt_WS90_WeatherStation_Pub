import hashlib,json,os,re,subprocess,tarfile,urllib.request
from pathlib import Path
task=Path('/var/tmp/wsp-webkit-3713');root=Path('/mnt/c/Git/Work/Temp/wsp-webkit-3713');e=root/'evidence';e.mkdir(exist_ok=True)
with tarfile.open(root/'worktree-input.tar') as t:t.extractall(task/'repo',filter='data')
toolchain=task/'toolchain';toolchain.mkdir(exist_ok=True)
listing=urllib.request.urlopen('https://nodejs.org/dist/latest-v24.x/SHASUMS256.txt',timeout=30).read().decode()
line=next(l for l in listing.splitlines() if l.endswith('-linux-x64.tar.xz'));expected,name=line.split();assert re.fullmatch(r'node-v24[.][0-9]+[.][0-9]+-linux-x64.tar.xz',name)
raw=urllib.request.urlopen('https://nodejs.org/dist/latest-v24.x/'+name,timeout=60).read();assert hashlib.sha256(raw).hexdigest()==expected
archive=toolchain/name;archive.write_bytes(raw)
with tarfile.open(archive) as t:t.extractall(toolchain,filter='data')
node=toolchain/name.removesuffix('.tar.xz')/'bin/node'
info={'node':subprocess.check_output([node,'--version'],text=True).strip(),'archive':name,'sha256':expected,'source':'https://nodejs.org/dist/latest-v24.x/SHASUMS256.txt'}
(e/'toolchain.json').write_text(json.dumps(info,indent=2));print(info,flush=True)
with (e/'chromium-deps.log').open('w') as log:
 subprocess.run(['/var/tmp/wsp-webkit-3712/venv/bin/python','-m','playwright','install-deps','chromium'],stdout=log,stderr=subprocess.STDOUT,check=True,env={**os.environ,'DEBIAN_FRONTEND':'noninteractive'})
print('QA source synchronized; native Node 24 and Chromium dependencies ready.',flush=True)
