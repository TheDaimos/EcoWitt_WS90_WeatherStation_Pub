"""Regression: discovery.inspect() gegen das anonymisierte WS90-Fixture (RT-01).
Nur Dokumentation des Ist-Zustands; kein CI-Test, ändert nichts. Aufruf aus dem Repo-Root:
    python3 docs/sensor-intelligence/tools/baseline_current_discovery.py
"""
import json,sys,types,importlib
from pathlib import Path
from types import SimpleNamespace as S
ROOT=Path(__file__).resolve().parents[1];HERE=ROOT/'docs/sensor-intelligence'
fx=json.loads((HERE/'fixtures/ws90-sbws90cm-bthome.registry.json').read_text(encoding='utf-8'))
cases=json.loads((HERE/'regression-cases.json').read_text(encoding='utf-8'))
# Minimal-Stubs für homeassistant.helpers.*
ha=types.ModuleType('homeassistant');helpers=types.ModuleType('homeassistant.helpers')
sys.modules.update({'homeassistant':ha,'homeassistant.helpers':helpers})
ents={};devs={}
for raw in fx['entities']+fx['other_entities']:
    ents[raw['entity_id']]=S(unique_id=raw['unique_id'],translation_key=raw['translation_key'],entity_id=raw['entity_id'],device_id=raw['device_id'],config_entry_id=raw['config_entry_id'],disabled_by=raw['disabled_by'],name=raw['name'],original_name=raw['original_name'],device_class=raw['device_class'],original_device_class=raw['original_device_class'],unit_of_measurement=(raw['state'] or {}).get('attributes',{}).get('unit_of_measurement'),capabilities=raw['capabilities'],platform=raw['platform'],_state=raw['state'],_uid=raw['unique_id'])
d=fx['device'];devs[d['id']]=S(id=d['id'],name=d['name'],name_by_user=d['name_by_user'],manufacturer=d['manufacturer'],model=d['model'],area_id=None)
for e in ents.values():
    if e.device_id and e.device_id not in devs:devs[e.device_id]=S(id=e.device_id,name=e.device_id[-6:],name_by_user=None,manufacturer=None,model=None,area_id=None)
er=types.ModuleType('er');er.async_get=lambda h:S(entities=S(values=lambda:list(ents.values())),async_get=lambda i:ents.get(i))
dr=types.ModuleType('dr');dr.async_get=lambda h:S(devices=list(devs.values()),async_get=lambda i:devs.get(i))
ar=types.ModuleType('ar');ar.async_get=lambda h:S(async_get_area=lambda i:None)
helpers.entity_registry=er;helpers.device_registry=dr;helpers.area_registry=ar
for n,m in [('entity_registry',er),('device_registry',dr),('area_registry',ar)]:sys.modules['homeassistant.helpers.'+n]=m
pkg=types.ModuleType('wsp');pkg.__path__=[str(ROOT/'custom_components/weather_station_premium')];sys.modules['wsp']=pkg
D=importlib.import_module('wsp.discovery');M=importlib.import_module('wsp.model')
states={i:S(state=e._state['state'],attributes=e._state['attributes']) for i,e in ents.items() if e._state}
hass=S(states=S(get=lambda i:states.get(i)))
entry=S(entry_id='WSP',options={'configuration':{'sources':{}}})
out=D.inspect(hass,entry,d['id'])
alias={e.entity_id:'ws90:'+e._uid.split('-',1)[1] for e in ents.values() if e.device_id==d['id']}
exp=next(c for c in cases['cases'] if c['id']=='RT-01')['expect']['roles']
assert 'solar_radiation' not in M.SOURCES and 'solar_radiation' not in out['suggestions'] and 'solar_radiation' not in out['candidates']
exp={k:v for k,v in exp.items() if k!='solar_radiation'}
ok=0;rows=[]
for role,want in exp.items():
    got=out['suggestions'].get(role,{});src=got.get('source',{});cur=alias.get(src.get('entity'),src.get('entity') or '—')
    w=want.get('source') or ('(intern: '+want['method']+')')
    good=(want.get('source') and cur==want['source']) or (not want.get('source') and cur in ('—',''))
    ok+=bool(good);rows.append(f"| {role} | {w} | {cur} · {got.get('confidence')} | {'✅' if good else '❌'} |")
print('| Rolle | Erwartet (RT-01) | Heute (inspect) | |\n|---|---|---|---|\n'+'\n'.join(rows))
print(f'\nRT-01 Rollen erfüllt: {ok}/{len(exp)}')

assert ok==len(exp), (ok,len(exp))
# Directly verify the four repaired roles and profile safety.
from wsp.device_profiles import identify, profile_score
assert identify(devs[d['id']],list(ents.values())) is not None
for role,suffix in [('wind_speed','speed_1'),('wind_gust','speed_2'),('wind_direction','direction'),('rain','precipitation')]:
    item=next(e for e in ents.values() if alias.get(e.entity_id)=='ws90:'+suffix)
    assert out['suggestions'][role]['source']['entity']==item.entity_id
    assert any(x['id']==item.entity_id for x in out['candidates'][role])
    previous={k:{'entity':'','mode':'disabled','origin':'unassigned'} for k in M.SOURCES}
    entry.options['configuration']['sources']=previous
    candidate={'sources':{**previous,role:{'entity':item.entity_id,'mode':'entity'}}}
    D.validate_assignments(hass,entry,candidate)
old=devs[d['id']].name;devs[d['id']].name='BTHome generic'
assert identify(devs[d['id']],list(ents.values())) is None
out=D.inspect(hass,entry,d['id'])
assert not out['suggestions']['wind_speed']['source']['entity']
assert not out['suggestions']['wind_gust']['source']['entity']
assert not out['suggestions']['rain']['source']['entity']
devs[d['id']].name=old
print('PASS WS90 profile identification, four repaired sources, manual validation and generic fallback')

# Real DEV-style legacy configuration must remain unchanged, with corrections offered.
entry.options['configuration']['sources']={k:{'entity':'','mode':'disabled','origin':'legacy_unknown'} for k in M.SOURCES}
wind=next(e.entity_id for e in ents.values() if alias.get(e.entity_id)=='ws90:speed_1')
entry.options['configuration']['sources']['wind_gust']={'entity':wind,'mode':'entity','origin':'legacy_unknown'}
report=D.inspect(hass,entry,d['id'],replace=True)['suggestions']
assert report['wind_gust']['source']['entity']==wind
assert alias[report['wind_gust']['correction_proposal']['source']['entity']]=='ws90:speed_2'
assert report['rain']['source']['mode']=='disabled' and report['rain']['correction_proposal']['requires_confirmation']
assert M.with_origins(M.defaults())['sources']['rain']['origin']=='legacy_unknown'
print('PASS legacy preservation and explicit correction proposals')

# Verify old generic speed remains a manual-only option, not an automatic guess.
from types import SimpleNamespace as NS
plain_speed=NS(entity_id='sensor.generic_speed',name='Speed F582',original_name=None,device_class=None,original_device_class=None,unit_of_measurement='m/s')
plain_state=NS(state='1',attributes={'unit_of_measurement':'m/s'})
assert D.score('wind_speed',plain_speed,plain_state)[0]==60
assert D.score('wind_gust',plain_speed,plain_state)[0]==60
# Existing storage contract: metadata-only changes never change physical identity.
legacy=M.defaults(); migrated=M.with_origins(legacy)
assert all(M.source_identity(migrated['sources'][k])==v for k,v in legacy['sources'].items())
assert M.validate(migrated)==migrated
print('PASS generic speed compatibility and additive migration')

for mode in ('entity','disabled'):
    old=M.defaults();old['sources']['solar_radiation']={'entity':'sensor.synthetic_irradiance','mode':mode}
    old['sources']['uv_index']={'entity':'sensor.synthetic_uv','mode':'entity'}
    cleaned=M.validate(old)
    assert 'solar_radiation' not in cleaned['sources'] and cleaned['sources']['uv_index']==old['sources']['uv_index']
    assert 'solar_radiation' in old['sources']
print('PASS retired solar radiation migration; UV preserved')
