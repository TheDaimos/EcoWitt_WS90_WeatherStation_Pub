"""Transport exact changed files into the existing detached Linux QA tree."""
import json,subprocess,tarfile
from pathlib import Path
base=Path(__file__).resolve().parent;repo=base/'repo'
paths=subprocess.check_output(['git','-c','core.autocrlf=false','diff','--name-only','-z'],cwd=repo).decode().split('\0')
paths=[p for p in paths if p]+['docs/V3.7.13-WEBKIT-TESTREPORT.md','frontend/demo-standalone.html']
with tarfile.open(base/'candidate-B-input.tar','w') as archive:
    for relative in dict.fromkeys(paths):
        path=repo/relative;assert path.resolve().is_relative_to(repo.resolve());archive.add(path,arcname=relative,recursive=False)
print('Prepared',len(set(paths)),'exact files; no Git metadata')
