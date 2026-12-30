"""DWD-003 R4 · Python-Glättebewertung und Sensorwerte (gleiche Fälle wie das Frontend)."""
import asyncio,importlib.util,json,pathlib,sys,types
from datetime import datetime,timedelta,timezone
import pytest
ROOT=pathlib.Path(__file__).resolve().parents[2]
PKG=ROOT/'custom_components/weather_station_premium'
pkg=types.ModuleType('wsp_road_pkg');pkg.__path__=[str(PKG)];sys.modules['wsp_road_pkg']=pkg
def load(name):
    spec=importlib.util.spec_from_file_location('wsp_road_pkg.'+name,PKG/(name+'.py'));m=importlib.util.module_from_spec(spec);sys.modules[spec.name]=m;spec.loader.exec_module(m);return m
load('model');road=load('road')
CASES=json.loads((ROOT/'tests/fixtures/dwd-road-cases.json').read_text())

@pytest.mark.parametrize('case',CASES,ids=[c['name'] for c in CASES])
def test_same_cases_as_frontend(case):
    r=road.assess_road(**case['in'])
    assert r['level']==case['level'] and r['kind']==case['kind']
    if case.get('road_condition'):assert r['road_condition']==case['road_condition']
    if case.get('road_condition_source'):assert r['road_condition_source']==case['road_condition_source']
    assert r['slippery_possible']==(case['level']!='none') and r['label']

NOW=datetime.now(timezone.utc)
def res(cap,cls,value,unit,**extra):
    v={'value':value,'unit':unit,'data_time':(NOW-timedelta(minutes=10)).isoformat(),'station':{'station_id':'10147','distance_km':7.6},**extra}
    return {'schema':'weather_router.consumer.resolution.v1','contract_version':1,'status':'ready','capability':cap,'provenance':{'provider_id':'dwd','source_class':cls},'resource':{'type':'value','payload':{'values':{cap:v}}}}

def test_parse_only_confirmed_dwd_values():
    cap='weather.observation.road_surface_condition'
    p=road.parse_resolution(res(cap,'station',5,'dwd_020241'),cap,'station','condition')
    assert p['value']==5 and p['station']=='10147' and p['distance_km']==7.6
    assert road.parse_resolution(res(cap,'model',5,'dwd_020241'),cap,'station','condition') is None
    assert road.parse_resolution(res(cap,'station',9,'xx'),cap,'station','condition') is None
    bad=res(cap,'station',5,'dwd_020241');bad['freshness']={'stale':True}
    assert road.parse_resolution(bad,cap,'station','condition') is None
    fc='weather.point.road_surface_condition'
    assert road.parse_resolution(res(fc,'model',6,'dwd_swsmos_RC'),fc,'model','condition') is None  # valid_at fehlt
    assert road.parse_resolution(res(fc,'model',6,'dwd_swsmos_RC',valid_at=(NOW+timedelta(hours=2)).isoformat()),fc,'model','condition')['value']==6

def test_entity_states_unavailable_without_router_and_with_data():
    s=road.entity_states(None,None,None,{'grund':'weatherrouter_nicht_installiert'})
    assert all(v[0] is None for v in s.values())
    obs={'condition':2,'temperature':0.2,'age_min':10,'station':'10147','distance_km':7.6}
    fc={'condition':5,'temperature':-0.4,'hours_ahead':3}
    r=road.assess_road(obs,fc,{})
    s=road.entity_states(r,obs,fc,{})
    assert s[road.ENTITY_POSSIBLE][0] is True and s[road.ENTITY_CONDITION][0]=='Nass' and s[road.ENTITY_TEMPERATURE][0]==0.2
    assert s[road.ENTITY_FORECAST][0] in ('Überfrierende Nässe vorhergesagt','Keine Glätte vorhergesagt')
    assert s[road.ENTITY_POSSIBLE][1]['messstelle']=='10147'
    r2=road.assess_road(None,None,{'temperature':5})
    assert road.entity_states(r2,None,None,{})[road.ENTITY_POSSIBLE][0] is None   # ohne Straßendaten keine Aussage

class FakeStates(dict):
    def get(self,k):return dict.get(self,k)
class St:
    def __init__(self,state,unit=None):self.state=state;self.attributes={'unit_of_measurement':unit} if unit else {}

def test_monitor_collect_via_bridge(monkeypatch):
    calls=[]
    async def resolve(hass,req):
        calls.append(req['capability'])
        cap=req['capability']
        if cap.endswith('observation.road_surface_condition'):return res(cap,'station',5,'dwd_020241')
        if cap.endswith('observation.road_surface_temperature'):return res(cap,'station',-1.5,'°C')
        raise RuntimeError('no forecast')
    monkeypatch.setattr(road,'bridge',lambda:types.SimpleNamespace(async_consumer_resolve=resolve))
    hass=types.SimpleNamespace(config=types.SimpleNamespace(components={'weather_router'},latitude=50.1,longitude=8.75),states=FakeStates())
    cfg={'sources':{'temperature':{'entity':'sensor.t','mode':'entity'}}};hass.states['sensor.t']=St('-0.5','°C')
    updates=[];m=road.RoadMonitor(hass,lambda:cfg,lambda:updates.append(1))
    asyncio.run(m.async_update())
    assert len(calls)==4 and updates==[1]
    v,a=m.state(road.ENTITY_POSSIBLE);assert v is True and a['stufe']=='measured' and a['art']=='ice'
    assert m.state(road.ENTITY_CONDITION)[0]=='Eis' and m.state(road.ENTITY_TEMPERATURE)[0]==-1.5 and m.state(road.ENTITY_FORECAST)[0] is None
    hass.config.components=set();asyncio.run(m.async_update())
    assert m.state(road.ENTITY_POSSIBLE)[0] is None and m.state(road.ENTITY_POSSIBLE)[1]['grund']=='weatherrouter_nicht_installiert'


EV_CASES=json.loads((ROOT/'tests/fixtures/local-evidence-cases.json').read_text())

@pytest.mark.parametrize('case',EV_CASES,ids=[c['name'] for c in EV_CASES])
def test_local_evidence_same_as_frontend(case):
    i=case['in'];r=road.local_evidence(i.get('flags'),i.get('messwerte'),i.get('sensor_wet',False),i.get('rain_rate'))
    for k in ('wet','rain','drizzle','saturated','note'):assert r[k]==case[k],k

@pytest.mark.parametrize('case',[c for c in CASES if c.get('label')],ids=[c['name'] for c in CASES if c.get('label')])
def test_labels_same_as_frontend(case):
    assert road.assess_road(**case['in'])['label']==case['label']


def test_monitor_collects_mosmix_hazards_for_sensor():
    load('hazards')
    now = datetime.now(timezone.utc).replace(minute=0, second=0, microsecond=0)
    iso = lambda h: (now + timedelta(hours=h)).isoformat().replace('+00:00', 'Z')
    data = {'weather.point.wind_gusts': [10, 21, 14], 'weather.point.weather_code': [2, 71, 71], 'weather.point.temperature': [1, -0.5, -1], 'weather.point.precipitation_1h': [0, 0.3, 0.2]}
    class Bridge:
        async def async_consumer_station_series(self, hass, req):
            return {'records': [{'valid_at': iso(i), 'value': v} for i, v in enumerate(data[req['capability']])]}
    mon = road.RoadMonitor(types.SimpleNamespace(), lambda: {}, lambda: None)
    asyncio.run(mon._collect_forecast(Bridge(), 53.8, 9.9, now))
    assert [h['id'] for h in mon.forecast_hazards] == ['sturmboeen', 'snow', 'frost']
    class Old: pass
    asyncio.run(mon._collect_forecast(Old(), 53.8, 9.9, now)); assert mon.forecast_hazards == []


# 3.9.8 · mehrere Straßenmessstellen (gleiche Fälle wie das Frontend)
RING = json.loads((ROOT/'tests/fixtures/dwd-road-ring-cases.json').read_text())

@pytest.mark.parametrize('case', RING['cases'], ids=[c['name'] for c in RING['cases']])
def test_ring_same_cases_as_frontend(case):
    now = datetime.fromisoformat(RING['now'].replace('Z', '+00:00'))
    r = road.combine_road_stations(case['stations'], case['max_km'], now)
    if case['condition'] is None:
        assert r is None; return
    assert r['condition'] == case['condition'] and len(r['stations']) == case['count'] and r['station'] == case['station']
    if 'score' in case: assert r['score'] == case['score']
    if 'temperature' in case: assert r['temperature'] == case['temperature']

def test_ring_inputs_and_confirmed_rain_only():
    now = datetime.fromisoformat(RING['now'].replace('Z', '+00:00'))
    ring = RING['cases'][0]['stations']
    obs, fc, local = road.build_inputs({}, {'rain': True, 'wet': True, 'note': 'am Standort Niederschlag'}, now, ring, 30)
    assert obs['station'] == '3 Messstellen' and obs['condition'] == 0
    r = road.assess_road(obs, fc, local, 30)
    assert r['road_condition'] == 'Nass' and r['road_condition_source'] == 'local' and len(r['stations']) == 3
    s = road.entity_states(r, obs, fc, {})
    assert s[road.ENTITY_CONDITION][0] == 'Nass' and s[road.ENTITY_CONDITION][1]['zustand_quelle'] == 'eigene Station'
    assert len(s[road.ENTITY_CONDITION][1]['messstellen']) == 3
    m = s[road.ENTITY_CONDITION][1]['messstellen'][2]   # 3.9.9: Werte je Messstelle für die antippbare Karte
    assert m['id'] == 'A3' and m['zustand_code'] == 2 and m['fahrbahntemperatur'] == 7.11 and m['gemessen'] == '2026-12-30T13:00:00Z'
    assert road.local_evidence(['drizzle_possible'])['rain_confirmed'] is False
    assert road.local_evidence(['light_rain'])['rain_confirmed'] is True
