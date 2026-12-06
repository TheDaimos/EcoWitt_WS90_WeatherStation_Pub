"""One source tree; copy only application modules/assets into DRA's managed payload."""
import hashlib,json,re
from pathlib import Path
from delivery_support import canonical_bytes
R=Path(__file__).resolve().parents[1]

def build():
    source=R/'frontend';target=R/'custom_components/weather_station_premium/www/runtime'
    specs=json.loads((R/'custom_components/weather_station_premium/catalog.json').read_text(encoding='utf-8'))['source_specs']
    model=source/'configuration-model.js';raw=model.read_text(encoding='utf-8');start=raw.index('export const SOURCE_SPECS=');end=raw.index('export const PARAMETER_SPECS=',start)
    generated=raw[:start]+'export const SOURCE_SPECS='+json.dumps(specs,ensure_ascii=False,indent=2)+';\n'+raw[end:]
    if generated!=raw:model.write_text(generated,encoding='utf-8')
    files=[p for p in source.iterdir() if p.suffix in {'.js','.json'}]
    files += [p for p in (source/'assets').rglob('*') if p.is_file()]
    records={}
    for p in sorted(files):
        relative=p.relative_to(source).as_posix();raw=canonical_bytes(p);out=target/relative;out.parent.mkdir(parents=True,exist_ok=True);out.write_bytes(raw)
        records[relative]={'sha256':hashlib.sha256(raw).hexdigest(),'bytes':len(raw)}
    assert {p.relative_to(target).as_posix() for p in target.rglob('*') if p.is_file()}==set(records),'Unexpected generated file; inspect rather than delete'
    (target.parent/'runtime-manifest.json').write_text(json.dumps({'frontend_version':'3.0.12','meteorological_reference_version':'2.4.0','sunrise_context_version':'3.0.8','source_of_truth':'frontend/','golden_master_commit':'ba51dd16065685624babee04e18d0af2969af9d5','files':records},indent=2)+'\n')
    print('Prepared',len(records),'runtime files; simulation/legacy YAML excluded')

if __name__=='__main__':build()
