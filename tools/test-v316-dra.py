"""One WSP consumer test using the real, unmodified pinned DRA engine.

Staging/backup/install/restore touch only a temporary synthetic config directory.
Source download is a local byte transport here; real GitHub discovery is checked
separately after publication. No HA connection or restart is performed.
"""
import asyncio,hashlib,importlib,json,sys,tempfile,types,subprocess,io,zipfile
from pathlib import Path
from unittest.mock import patch

ROOT=Path(__file__).resolve().parents[1]
REF=ROOT/'deliveries/V3.0.0/references/dra-v2'
PACKAGE='_wsp_dra_reference'
package=types.ModuleType(PACKAGE);package.__path__=[str(REF)];sys.modules[PACKAGE]=package
def load(name):return importlib.import_module(PACKAGE+'.'+name)
sha=lambda raw:hashlib.sha256(raw).hexdigest()


async def main():
    catalog=load('project_catalog');preflight=load('source_preflight')
    manifest_mod=load('v1_engine.manifest');inventory_mod=load('v1_engine.source_inventory');preview_mod=load('v1_engine.preview');engine=load('v1_engine.deployment');versions=load('v1_engine.version_markers')
    raw=(ROOT/'deploy-relay.json').read_bytes();repo='TheDaimos/EcoWitt_WS90_WeatherStation_Pub'
    proposal=catalog.proposal(repo,'Weather Station Premium',origin='manual')
    manifest=manifest_mod.parse_manifest(raw,expected_repository=repo,expected_project_id=proposal['project_id'])
    light=preflight.parse_manifest(raw,repository=repo)
    prefix='custom_components/weather_station_premium/'
    blobs={p.relative_to(ROOT).as_posix():p.read_bytes() for p in (ROOT/prefix).rglob('*') if p.is_file() and '__pycache__' not in p.parts}
    tree=[{'path':p,'type':'blob','mode':'100644','size':len(b),'sha':preflight.git_blob_sha(b)} for p,b in blobs.items()]
    selected=preflight.inspect_tree(light,tree);assert len(selected)==len(blobs)
    marker=versions.extract_version_markers('integration','build_info.py',blobs[prefix+'build_info.py'])
    assert max(marker,key=lambda m:m.rank).value=='3.0.16'
    # Current product, one temporary unpublished predecessor, no fake release/job.
    out=ROOT/'deliveries/V3.0.16/qa';out.mkdir(parents=True,exist_ok=True)
    # Keep Windows test paths short; production target is Linux /config.
    with tempfile.TemporaryDirectory(prefix='wsp3-') as folder:
        target=Path(folder).resolve();assert target.is_relative_to(Path(tempfile.gettempdir()).resolve())
        component=target/prefix;component.mkdir(parents=True)
        previous_source='a71ec40bfaefe8f525496d2b1ab8942496005f8a'
        old_zip=zipfile.ZipFile(io.BytesIO(subprocess.check_output(['git','archive','--format=zip',previous_source,'custom_components/weather_station_premium'],cwd=ROOT)))
        previous_files={name:old_zip.read(name) for name in old_zip.namelist() if not name.endswith('/')}
        for path,raw in previous_files.items():
            destination=target/path;destination.parent.mkdir(parents=True,exist_ok=True);destination.write_bytes(raw)
        assert json.loads((component/'manifest.json').read_text())['version']=='3.0.15'
        (target/'packages').mkdir();(target/'packages/personal.yaml').write_bytes(b'private fixture untouched')
        other=target/'custom_components/other_product';other.mkdir();(other/'keep.txt').write_bytes(b'other-product')
        files=tuple(inventory_mod.SourceInventoryFile(p.removeprefix(prefix),p,len(b),sha(b)) for p,b in sorted(blobs.items()))
        inventory=inventory_mod.SourceInventory(manifest.project_id,repo,'feature/v1.3-premium-redesign','a'*40,(inventory_mod.SourceGroupInventory('integration',files),),len(files),sum(len(b) for b in blobs.values()))
        preview=preview_mod.build_preview(manifest,inventory,config_root=target)
        # Reuse the production engine with a bounded non-network byte stream.
        async def stream_file(self,repository,path,ref,**kwargs):
            yield blobs[path]
        with patch.object(engine.GitHubClient,'async_iter_file_bytes',stream_file):
            result=await engine.async_execute_deployment(None,manifest,inventory,preview,token=None,config_root=target)
        assert result.state.value=='success',result
        assert result.restart_required
        for path,raw in blobs.items():assert (target/path).read_bytes()==raw
        assert (component/'brand/icon.png').is_file() and (component/'engine.py').is_file()
        restored=engine.restore_project_backup(config_root=target,project_id=manifest.project_id,repository=repo,backup_transaction_id=result.transaction_id)
        assert restored.restart_required
        for path,raw in previous_files.items():assert (target/path).read_bytes()==raw
        assert {p.relative_to(target).as_posix() for p in component.rglob('*') if p.is_file()}==set(previous_files),'restore left extra managed files'
        assert (component/'engine.py').exists()
        assert (component/'brand/icon.png').exists()
        assert (target/'packages/personal.yaml').read_bytes()==b'private fixture untouched'
        assert (other/'keep.txt').read_bytes()==b'other-product'
    report={'dra_commit':'acd3bab4d87411cbdec6f1e76ea4f132ea98465e','project_id':manifest.project_id,'domain':'weather_station_premium','mode':'repository_contents','managed_files':len(blobs),'catalog_proposal':'passed','manifest_and_tree':'passed','version_discovery':'3.0.16','staging_install_backup_restore':'real V3.0.15 payload to V3.0.16 and back; isolated directory with local byte transport','previous_source_commit':'a71ec40bfaefe8f525496d2b1ab8942496005f8a','other_products_and_personal_pkg':'unchanged','real_HA_installation':'not performed'}
    (out/'dra-consumer.json').write_text(json.dumps(report,indent=2)+'\n');print(json.dumps(report,indent=2))

if __name__=='__main__':asyncio.run(main())
