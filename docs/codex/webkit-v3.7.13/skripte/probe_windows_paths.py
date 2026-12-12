"""Verify long-path support only inside an owned temporary workspace directory."""
import json,tempfile
from pathlib import Path
root=Path('C:/Git/q').resolve();assert root==Path('C:/Git/q')
prefix=chr(92)*2+'?'+chr(92);extended=Path(prefix+str(root))
assert extended.is_dir()
with tempfile.TemporaryDirectory(prefix='wsp-path-',dir=extended) as directory:
    target=Path(directory);physical=Path(str(target).removeprefix(prefix)).resolve()
    assert physical.is_relative_to(root) and physical!=root
    assert target.resolve().is_relative_to(extended.resolve())
    file=target/('a'*60)/('b'*60)/('c'*60)/('d'*60)/'ok.bin'
    assert Path(str(file).removeprefix(prefix)).resolve().is_relative_to(physical)
    file.parent.mkdir(parents=True);file.write_bytes(b'ok');assert file.read_bytes()==b'ok'
    result={'root':str(root),'extended_root':str(extended),'resolved_extended_root':str(extended.resolve()),'file_path_characters':len(str(file)),'write_and_read':True,'physical_path_within_owned_temp':True}
(Path(__file__).parent/'evidence/windows-long-path-probe.json').write_bytes((json.dumps(result,indent=2)+'\n').encode())
print(json.dumps(result,indent=2))
