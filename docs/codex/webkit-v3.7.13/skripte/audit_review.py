"""Read-only source freeze verification and complete unstaged review diff."""
import difflib,hashlib,json,subprocess
from pathlib import Path
base=Path(__file__).resolve().parent
repo=base/'repo';e=base/'evidence'
def sha(b):return hashlib.sha256(b).hexdigest()
def git(*args):return subprocess.check_output(['git','-c','core.autocrlf=false',*args],cwd=repo)
snapshot=json.loads((e/'source-snapshot.json').read_bytes())
changed=[]
for path,meta in snapshot['files'].items():
    raw=(repo/path).read_bytes()
    if len(raw)!=meta['bytes'] or sha(raw)!=meta['sha256']:changed.append(path)
assert not changed,changed
manifest=json.loads((repo/'custom_components/weather_station_premium/www/runtime-manifest.json').read_bytes())
for path,meta in manifest['files'].items():
    raw=(repo/'frontend'/path).read_bytes()
    assert raw==(repo/'custom_components/weather_station_premium/www/runtime'/path).read_bytes(),path
    assert meta=={'sha256':sha(raw),'bytes':len(raw)},path
source_audit=json.loads((e/'source-audit.json').read_bytes())
for path in source_audit['test_changes_only_version_markers']:
    assert git('show','HEAD:'+path).replace(b'3.7.12',b'3.7.13')==(repo/path).read_bytes(),path
assert git('show','HEAD:frontend/weather-words.js')==(repo/'frontend/weather-words.js').read_bytes()
assert not git('diff','--cached','--name-only').strip(),'Unexpected staged files'
patch=git('diff','--binary','--no-ext-diff')
newfiles=git('ls-files','--others','--exclude-standard').decode().splitlines()
assert newfiles==['docs/V3.7.13-WEBKIT-TESTREPORT.md'],newfiles
for path in newfiles:
    text=(repo/path).read_bytes().decode('utf-8')
    delta=''.join(difflib.unified_diff([],text.splitlines(keepends=True),fromfile='/dev/null',tofile='b/'+path))
    patch+=('diff --git a/'+path+' b/'+path+'\nnew file mode 100644\n'+delta).encode('utf-8')
target=base/'WSP-V3.7.13-DEV-REVIEW.patch';target.write_bytes(patch)
subprocess.run(['git','-c','core.autocrlf=false','apply','--reverse','--check',str(target)],cwd=repo,check=True)
result={'base_commit':git('rev-parse','HEAD').decode().strip(),'working_tree_dirty':True,
        'managed_files_unchanged_during_qa':len(snapshot['files']),
        'managed_tree_sha256':snapshot['managed_tree_sha256'],
        'runtime_manifest_entries_verified':len(manifest['files']),
        'test_edits_version_only':True,'weather_words_unchanged':True,
        'patch':target.name,'patch_sha256':sha(patch),'patch_bytes':len(patch),
        'reverse_apply_check':True,'staged_files':0}
(e/'final-source-audit.json').write_bytes((json.dumps(result,indent=2)+'\n').encode())
print(json.dumps(result,indent=2))
