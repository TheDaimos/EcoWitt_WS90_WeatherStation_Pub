"""Migrate an existing WSP package locally, preserving identities and helper definitions.

No uploads, no registry operations, no execution of imported YAML templates.
The optional --card supplies additional existing display-source mappings.
"""
import argparse,ast,hashlib,json,re
from pathlib import Path
import yaml

ROOT=Path(__file__).resolve().parents[1]
FRONTEND=ROOT/'frontend' if (ROOT/'frontend').exists() else ROOT
DEFAULT_TEMPLATE=FRONTEND/'ecowitt_ws90_pkg.yaml'
if not DEFAULT_TEMPLATE.exists():DEFAULT_TEMPLATE=FRONTEND/'ecowitt_ws90_pkg_v2_4_0.yaml'
class Dumper(yaml.SafeDumper):pass
Dumper.add_representer(str,lambda d,s:d.represent_scalar('tag:yaml.org,2002:str',s,style='|' if '\n' in s else None))
def entities(package):return {e['name']:e for b in package.get('template',[]) for kind in ['sensor','binary_sensor'] for e in b.get(kind,[]) if 'name' in e}
def migrate(source,template,card=None):
    old=yaml.safe_load(source);new=yaml.safe_load(template)
    if not isinstance(old,dict) or 'template' not in old:raise ValueError('Keine bestehende WSP-PKG erkannt.')
    before=entities(old);after=entities(new)
    if any(e.get('unique_id')=='wsp_configuration' for e in before.values()) and any(e.get('attributes',{}).get('version')=='2.4.0' for e in before.values()):
        return source,{'already_v240':True,'preserved_template_identities':len(before),'result_sha256':hashlib.sha256(source.encode()).hexdigest(),'personal_data_uploaded':False}
    missing=set(before)-set(after)
    if missing:raise ValueError('Unbekannte zusätzliche Template-Entitäten; vor Migration prüfen: '+', '.join(sorted(missing)))
    inp=next((e for e in before.values() if e.get('default_entity_id')=='sensor.wetterstation_aie_eingangswerte'),None)
    if not inp:raise ValueError('Bestehende AIE-Eingangswerte fehlen; keine automatische Migration.')
    match=re.search(r"set specs\s*=\s*(\{.*?\})\s*%",inp.get('attributes',{}).get('werte',''),re.S)
    if not match:raise ValueError('Quellenformat nicht erkannt; bestehende PKG bleibt unverändert.')
    specs=ast.literal_eval(match.group(1));mapping={'t':'temperature','rh':'humidity','d':'dew_point','w':'wind_speed','g':'wind_gust','r':'rain','lx':'illuminance','p':'pressure','uv':'uv_index','wet':'rain_detected'}
    source_ids={mapping[k]:row[0] for k,row in specs.items() if k in mapping}
    defaults=re.search(r"set defaults=(\{.*?\}) %",template).group(1)
    generic=json.loads(defaults)
    if card:
        cfg=yaml.safe_load(card)
        if not isinstance(cfg,dict) or not isinstance(cfg.get('entities'),dict):raise ValueError('Karten-YAML benötigt entities.')
        # Meteorological package sources are authoritative when old card and package differ.
        source_ids={**cfg['entities'],**source_ids}
    heartbeat=next((e for e in before.values() if e.get('default_entity_id')=='sensor.wetterstation_ws90_heartbeat'),{})
    raw_ids=re.findall(r"(?:sensor|binary_sensor)\.[a-z0-9_]+",json.dumps(heartbeat))
    signal=next((x for x in raw_ids if any(k in x for k in ['signalstarke','signal_strength','rssi'])),None)
    source_ids.setdefault('signal_strength',signal or '')
    lightning=next((e for e in before.values() if e.get('unique_id')=='wsp_lightning_config'),{})
    la=lightning.get('attributes',{})
    for k in ['distance','counter','azimuth']:
        value=la.get(k+'_entity')
        if isinstance(value,str) and re.fullmatch(r'\w+\.\w+',value):source_ids['lightning_'+k]=value
    result=template
    for key,source_id in source_ids.items():
        if key in generic and isinstance(source_id,str):result=result.replace(generic[key],source_id)
    migrated=yaml.safe_load(result);current=entities(migrated)
    for name,e in before.items():
        for key in ['unique_id','default_entity_id','device_class','state_class','unit_of_measurement']:
            if key in e:current[name][key]=e[key]
            else:current[name].pop(key,None)
    # Preserve all original helpers, including already configured initialization policy.
    for domain in ['input_boolean','input_number','input_text','input_select']:
        if domain in old:migrated[domain]={**migrated.get(domain,{}),**old[domain]}
    # Preserve original one-time setup automation when present; never reinitialize existing user values.
    original_init=next((a for a in old.get('automation',[]) if a.get('id')=='wsp_initialize_heartbeat_once'),None)
    if original_init:
        migrated['automation']=[original_init if a.get('id')=='wsp_initialize_heartbeat_once' else a for a in migrated.get('automation',[])]
    if isinstance(la.get('radius_km'),(int,float)) and isinstance(la.get('timeout_minutes'),(int,float)):
        enabled='true' in str(lightning.get('state','')).lower() or lightning.get('state') is True
        for b in migrated['template']:
            for e in b.get('sensor',[]):
                if e.get('unique_id')=='wsp_configuration':e['attributes']['legacy']['lightning']={'enabled':enabled,'radius_km':la['radius_km'],'timeout_minutes':la['timeout_minutes']}
                if e.get('unique_id')=='wsp_lightning_config':
                    e['state']=e['state'].replace("get('enabled',false)","get('enabled',"+('true' if enabled else 'false')+")")
                    for key in ['radius_km','timeout_minutes']:e['attributes'][key]=e['attributes'][key].replace("get('"+key+"',"+str(10 if key=='radius_km' else 30)+")","get('"+key+"',"+str(la[key])+")")
    output='# Weather Station Premium V2.4.0 DEV · lokal migrierte PKG\n# Nur diese Version laden; Entitätsregister und gespeicherte Helferwerte erhalten.\n'+yaml.dump(migrated,Dumper=Dumper,sort_keys=False,allow_unicode=True,width=120)
    check=entities(yaml.safe_load(output))
    assert all(check[name]['unique_id']==e['unique_id'] for name,e in before.items())
    return output,{'preserved_template_identities':len(before),'preserved_helpers':sum(len(old.get(k,{})) for k in ['input_boolean','input_number','input_text','input_select']),'mapped_meteorological_sources':len(specs),'source_sha256':hashlib.sha256(source.encode()).hexdigest(),'result_sha256':hashlib.sha256(output.encode()).hexdigest(),'personal_data_uploaded':False}

def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--input',required=True,type=Path);p.add_argument('--output',required=True,type=Path);p.add_argument('--card',type=Path);p.add_argument('--template',type=Path,default=DEFAULT_TEMPLATE);a=p.parse_args()
    if a.input.resolve()==a.output.resolve():raise SystemExit('Separate Ausgabedatei verwenden; Original bleibt Rückfall.')
    if a.output.exists():raise SystemExit('Ausgabedatei existiert bereits; nichts überschrieben.')
    output,report=migrate(a.input.read_text(encoding='utf-8'),a.template.read_text(encoding='utf-8'),a.card.read_text(encoding='utf-8') if a.card else None)
    a.output.parent.mkdir(parents=True,exist_ok=True);a.output.write_text(output,encoding='utf-8');a.output.with_suffix('.migration.json').write_text(json.dumps(report,indent=2)+'\n',encoding='utf-8');print(json.dumps(report,indent=2))
if __name__=='__main__':main()
