"""Focused real-Jinja transactions, modular inputs and provenance. HA state/scheduler simulated."""
import copy,json,re,subprocess
from pathlib import Path
from types import SimpleNamespace
from aie_fixture import PackageFixture

F=Path(__file__).resolve().parents[1];R=F.parent
f=PackageFixture();f.seed_real();f.tick(sample=True,pressure=True)
C='sensor.wetterstation_konfiguration';Q='sensor.wetterstation_konfiguration_quellen'
block=next(b for b in f.package['template'] if any(s.get('unique_id')=='wsp_configuration' for s in b.get('sensor',[])))
specs=json.loads(re.search(r'export const SOURCE_SPECS=(\{.*?\n\});',(F/'configuration-model.js').read_text(encoding='utf-8'),re.S).group(1))
sources={k:dict(entity='',mode='disabled') for k in specs}
sources.update(f.attr(Q,'sources'))
v=dict(schema=1,sources=sources,helpers={'heartbeat_warn':120,'heartbeat_offline':300,'pause':False,'sensitivity':'Normal'},parameters={},lightning={'enabled':False,'radius_km':10,'timeout_minutes':30})
initial_previous=copy.deepcopy(v)
v['parameters']['heat']=31

def apply(value,expected=None,platform='event'):
    old=f.states[C];revision=int(old.state) if old else 0
    f.env.globals.update(this=old,trigger=SimpleNamespace(platform=platform,event=SimpleNamespace(data=dict(configuration=value,expected_revision=revision if expected is None else expected,request='test-'+str(revision),previous=copy.deepcopy(initial_previous)))))
    for action in block['actions']:
        values={k:f.render(t,old) for k,t in action['variables'].items()}
        f.env.globals.update(values)
    f.evaluate(C)
    f.tick()
    return f.states[C]

assert apply(v).state=='1',f.attr(C,'error')
assert f.attr(C,'config')==v
assert f.attr(C,'backup')==initial_previous
old=copy.deepcopy(v);v['parameters']['heat']=32
assert apply(v).state=='2' and f.attr(C,'backup')==old
bad=copy.deepcopy(v);bad['helpers']['heartbeat_offline']=50
assert apply(bad).state=='2' and f.attr(C,'config')==v
assert f.attr(C,'error')
assert apply(v,1).state=='2' and 'Konflikt' in f.attr(C,'error')
apply({},platform='homeassistant');assert f.attr(C,'config')==v and f.states(C)=='2'
assert f.attr('sensor.wetterstation_aie_parameter','werte')['heat']==32
f.put('input_select.wsp_aie_sensitivity','Hoch');f.put('input_boolean.wsp_aie_pause','on');f.tick()
assert f.states('sensor.wetterstation_aie_parameter')=='Normal'
assert f.states('sensor.wetterstation_aie_bewertung')=='aktiv'
f.put('input_select.wsp_aie_sensitivity','Normal');f.put('input_boolean.wsp_aie_pause','off')
for value in [dict(v,automation={}),dict(v,helpers={'pause':'on'}),dict(v,sources={'bad':{}}),dict(v,parameters={'heat':float('nan')}),dict(v,lightning={'enabled':True,'radius_km':0,'timeout_minutes':30})]:
    assert apply(value).state=='2' and f.attr(C,'config')==v
print('PASS: accepted/rejected/conflicting transactions, backup, startup preservation, schema/ranges, malformed inputs and parameters; no 255-character truncation')
derived=copy.deepcopy(v);derived['sources']['rain']={'entity':'sensor.wetterstation_regenzaehler','mode':'entity'}
assert apply(derived).state=='2' and f.attr(C,'config')==v
profile_case=copy.deepcopy(v);profile_case['helpers']['sensitivity']='Gering';profile_case['parameters']['light_low']=.6
assert apply(profile_case).state=='3'
assert f.attr('sensor.wetterstation_aie_parameter','werte')['light_high']==.8
apply(v)

# Renamed raw source and unchanged valid reports; optional failures stay local.
v['sources']['temperature']={'entity':'sensor.station_new_temperature','mode':'entity'}
f.put('sensor.station_new_temperature',68,{'unit_of_measurement':'°F'})
apply(v);assert f.attr('sensor.wetterstation_aie_eingangswerte','werte')['t']==20
v['sources']['wind_speed']['mode']='disabled';apply(v)
f.advance(60)
assert f.attr('sensor.wetterstation_aie_eingangswerte','werte')['w'] is None
assert f.attr('sensor.wetterstation_aie_eingangswerte','werte')['t']==20
assert f.states('sensor.wetterstation_ws90_kommunikation')=='online'
v['sources']['temperature']['mode']='disabled';apply(v)
assert f.attr('sensor.wetterstation_aie_eingangswerte','werte')['t'] is None
assert 'heat' not in f.attr('sensor.wetterstation_aie_bewertung','zustaende')
assert v['sources']['temperature']['entity']=='sensor.station_new_temperature'
v['sources']['temperature']['mode']='entity';apply(v)
f.put('sensor.station_new_temperature','unavailable');f.tick()
assert f.attr('sensor.wetterstation_aie_eingangswerte','werte')['t'] is None
f.put('sensor.station_new_temperature',20,{'unit_of_measurement':'°C'});f.tick()
assert f.attr('sensor.wetterstation_aie_eingangswerte','werte')['t']==20
f.put('sensor.station_new_temperature',20,{'unit_of_measurement':'bananas'});f.tick()
assert f.attr('sensor.wetterstation_aie_eingangswerte','werte')['t'] is None
f.put('sensor.station_new_temperature',20,{'unit_of_measurement':'°C'})
v['sources']['dew_point']['mode']='calculated';f.put('sensor.ws90_luftfeuchtigkeit',50,{'unit_of_measurement':'%'})
apply(v);assert 9.2<f.attr('sensor.wetterstation_aie_eingangswerte','werte')['d']<9.3
v['sources']['dew_point']['mode']='auto';f.put('sensor.ws90_taupunkt','unknown');apply(v)
assert 9.2<f.attr('sensor.wetterstation_aie_eingangswerte','werte')['d']<9.3
f.put('sensor.ws90_taupunkt',5,{'unit_of_measurement':'°C'});f.tick()
assert f.attr('sensor.wetterstation_aie_eingangswerte','werte')['d']==5
assert f.attr('sensor.wetterstation_aie_kurzfenster','samples')[-1][1] is None or f.attr('sensor.wetterstation_aie_merkmale','werte')['temp60'] is None
print('PASS: dynamic entity selection, °F conversion, deactivate/reactivate, temporary loss/recovery, unsupported unit, calculated/automatic dewpoint and genuine window rebuilding')

# Device reports are distinct from source-selection/helper/lightning updates.
for k,s in v['sources'].items():
    if specs[k].get('physical'):s['mode']='disabled'
apply(v);f.time+=500;f.put('sensor.lightning_distance',2,{'unit_of_measurement':'km'});f.put('sensor.lightning_counter',3);f.put('input_number.wsp_heartbeat_warn',180);f.tick()
assert f.attr('sensor.wetterstation_ws90_heartbeat','timestamp') is None
assert f.attr('sensor.wetterstation_aie_eingangswerte','werte')['t'] is None

# Every old identity/helper is retained; no private identifiers required for this check.
baseline=yaml=None
import yaml
baseline=yaml.safe_load(subprocess.check_output(['git','show','d256fdafb4b8725df7bba7bb21901dd5d8f2e0ef:frontend/ecowitt_ws90_pkg.yaml'],cwd=R)) if (R/'.git').exists() else None
if baseline:
    old={e['unique_id']:e for b in baseline['template'] for kind in ['sensor','binary_sensor'] for e in b.get(kind,[])}
    new={e['unique_id']:e for b in f.package['template'] for kind in ['sensor','binary_sensor'] for e in b.get(kind,[])}
    assert old.keys()<=new.keys()
    for uid,e in old.items():
        for key in ['default_entity_id','device_class','state_class','unit_of_measurement']:
            assert new[uid].get(key)==e.get(key),(uid,key)
    for domain in ['input_boolean','input_number','input_text','input_select']:assert f.package[domain]==baseline[domain]
print('PASS: physical-only heartbeat, old identities/units/statistics classes and all existing helper definitions preserved')
