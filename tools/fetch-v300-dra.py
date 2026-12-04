"""Read only the pinned DRA V2 contract needed by WSP's consumer tests."""
import argparse,io,json,subprocess,zipfile
from pathlib import Path

ROOT=Path(__file__).resolve().parents[1]
COMMIT='acd3bab4d87411cbdec6f1e76ea4f132ea98465e'
REPOSITORY='TheDaimos/deploy-relay-agent-v2-dev'
COMPONENT='custom_components/deploy_relay_v2_dev/'
PATHS=[COMPONENT+'v1_engine',COMPONENT+'project_catalog.py',COMPONENT+'source_preflight.py',COMPONENT+'remote_source.py']


def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--local-repository',type=Path);a=p.parse_args()
    out=ROOT/'deliveries/V3.0.0/references';out.mkdir(parents=True,exist_ok=True)
    repo=a.local_repository
    if repo is None:
        repo=out/'source';repo.mkdir(exist_ok=True)
        if not (repo/'.git').exists():subprocess.run(['git','init','--quiet',str(repo)],check=True)
        if subprocess.run(['git','cat-file','-e',COMMIT],cwd=repo,capture_output=True).returncode:
            subprocess.run(['git','fetch','--quiet','--depth=1','https://github.com/'+REPOSITORY+'.git',COMMIT],cwd=repo,check=True)
    raw=subprocess.check_output(['git','archive','--format=zip',COMMIT,*PATHS],cwd=repo)
    target=(out/'dra-v2').resolve();target.mkdir(exist_ok=True)
    with zipfile.ZipFile(io.BytesIO(raw)) as z:
        for name in z.namelist():
            if not name.endswith('.py'):continue
            destination=(target/name.removeprefix(COMPONENT)).resolve();assert destination.is_relative_to(target)
            destination.parent.mkdir(parents=True,exist_ok=True);destination.write_bytes(z.read(name))
    (out/'PROVENANCE.json').write_text(json.dumps({'repository':REPOSITORY,'commit':COMMIT,'component':COMPONENT,'paths':PATHS},indent=2)+'\n')
    print('Prepared pinned DRA V2 consumer contract',COMMIT)

if __name__=='__main__':main()
