"""Real DRA GitHub discovery and authenticated download, no HA writes."""
import asyncio,hashlib,importlib.util,json,os,subprocess,tempfile
from pathlib import Path
import aiohttp
from delivery_support import canonical_bytes
R=Path(__file__).resolve().parents[1]
spec=importlib.util.spec_from_file_location('consumer',R/'tools/test-v313-dra.py');consumer=importlib.util.module_from_spec(spec);spec.loader.exec_module(consumer)

async def main():
    remote=consumer.load('remote_source');catalog=consumer.load('project_catalog');client_mod=consumer.load('v1_engine.github_client');markers=consumer.load('v1_engine.version_markers')
    repo='TheDaimos/EcoWitt_WS90_WeatherStation_Pub';branch='feature/v1.3-premium-redesign';project=catalog.proposal(repo,'Weather Station Premium',origin='manual')
    token=os.environ.get('GITHUB_TOKEN') or subprocess.check_output(['gh','auth','token'],text=True).strip()
    local=subprocess.check_output(['git','rev-parse','HEAD'],cwd=R,text=True).strip()
    async with aiohttp.ClientSession() as session:
        choices=await remote.inspect_source_choices(session,repo,token=token,expected_project_id=project['project_id'])
        chosen=next(x for x in choices['choices'] if x['kind']=='branch' and x['ref']==branch)
        assert chosen['commit']==local,'DEV changed during publication'
        with tempfile.TemporaryDirectory(prefix='wsp-source-') as folder:
            preview=await remote.inspect_public_repository(session,Path(folder),repo,branch,token=token)
        assert preview['sources_verified'] and preview['source_commit']==local
        client=client_mod.GitHubClient(session,token);verified={}
        # Fetch the complete real managed payload, commit pinned, using DRA's client.
        for path in sorted(preview['add']):
            raw=await client.async_get_file_bytes(repo,path,ref=local,max_bytes=16*1024*1024)
            assert raw==canonical_bytes(R/path),path
            verified[path]={'sha256':hashlib.sha256(raw).hexdigest(),'bytes':len(raw)}
        build=await client.async_get_file_bytes(repo,'custom_components/weather_station_premium/build_info.py',ref=local,max_bytes=4096)
        found=markers.extract_version_markers('integration','build_info.py',build);assert max(found,key=lambda m:m.rank).value=='3.0.13'
    proof={'source_commit':local,'repository':repo,'branch':branch,'project':project,'source_choices':choices,'managed_files_downloaded_and_verified':len(verified),'payload':verified,'version':'3.0.13','preview':preview,'authentication':'GitHub read access; token never exported','live_HA_catalog_registration':'not performed; requires operator approval','live_installation':'not performed'}
    out=R/'deliveries/V3.0.13/qa/dra-remote.json';out.write_text(json.dumps(proof,indent=2)+'\n');print(json.dumps({k:v for k,v in proof.items() if k not in {'payload','preview','source_choices'}},indent=2))

if __name__=='__main__':asyncio.run(main())
