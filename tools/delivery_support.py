"""Canonical source bytes shared by validation and the reproducible ZIP build."""
import hashlib

TEXT={'.js','.mjs','.py','.json','.md','.yaml','.yml','.html','.txt','.css','.jinja'}
def canonical_bytes(path):
    raw=path.read_bytes()
    return raw.decode('utf-8').replace('\r\n','\n').encode('utf-8') if path.suffix.lower() in TEXT else raw

def runtime_hashes(root):
    frontend=root/'frontend'
    paths={p for p in frontend.iterdir() if p.is_file() and (p.suffix in {'.js','.yaml','.json'} or p.name=='demo.html')}
    paths.update(p for p in (frontend/'assets').rglob('*') if p.is_file())
    return {p.relative_to(root).as_posix():hashlib.sha256(canonical_bytes(p)).hexdigest() for p in sorted(paths)}
