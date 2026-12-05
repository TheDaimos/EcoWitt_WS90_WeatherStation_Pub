"""Only changed lightning explanation and optional-source isolation, using existing fixture."""
import copy,importlib,json,subprocess,sys,types
from pathlib import Path
from aie_fixture import PackageFixture
R=Path(__file__).resolve().parents[2]
p=types.ModuleType('_wsp303');p.__path__=[str(R/'custom_components/weather_station_premium')];sys.modules[p.__name__]=p
model=importlib.import_module('_wsp303.model');Engine=importlib.import_module('_wsp303.engine').Engine
old=types.ModuleType('_wsp303.baseline');old.__package__='_wsp303';exec(subprocess.check_output(['git','show','157bdf9d6c288c6df310b884acc2ccd46cbaba80:custom_components/weather_station_premium/engine.py'],cwd=R,text=True),old.__dict__)

def scenario(light,humidity=60,missing=False):
 f=PackageFixture();f.seed_real();f.tick();cfg=model.defaults();cfg['sources'].update(f.attr('sensor.wetterstation_konfiguration_quellen','sources'))
 cfg['lightning']['enabled']=True;cfg['sources']['lightning_distance']={'entity':'sensor.synthetic_distance','mode':'entity'};cfg['sources']['lightning_counter']={'entity':'sensor.synthetic_counter','mode':'entity'}
 f.put('sensor.synthetic_distance',6,{'unit_of_measurement':'km'});f.put('sensor.synthetic_counter',0)
 f.put('sun.sun','above_horizon',{'elevation':30});f.report()
 rows=[[f.time-(60-i)*60,20,humidity,10,2,3,42.6,light,0,30,1013,1] for i in range(61)]
 saved={'short':rows,'pressure':[],'source_signature':copy.deepcopy(cfg['sources'])}
 e=Engine(cfg,saved);baseline=old.Engine(cfg,saved)
 e.step(f.states,f.time);baseline.step(f.states,f.time)
 f.time+=1;f.put('sensor.synthetic_counter',1);f.put('sensor.synthetic_distance',5,{'unit_of_measurement':'km'});f.report()
 if missing:
  e.memory['short']=[];baseline.memory['short']=[]
  for role in ['temperature','humidity','dew_point']:f.put(cfg['sources'][role]['entity'],'unknown',{'unit_of_measurement':'%' if role=='humidity' else '°C'})
 out=e.step(f.states,f.time);before=baseline.step(f.states,f.time)
 assert out['sensor.wetterstation_wetterzustand'][0]==before['sensor.wetterstation_wetterzustand'][0]=='thunderstorm'
 assert out['sensor.wetterstation_aie_merkmale'][1]['werte']==before['sensor.wetterstation_aie_merkmale'][1]['werte']
 event=out['sensor.wetterstation_blitzaktivitaet'][1]['ereignis'];assert event['active']
 expected='undetermined' if missing else 'contradictory' if light>=39000 else 'supporting'
 assert event['context']['status']==expected,event
 # Old/stale/replayed distance, reset, outside radius and startup remain baseline behavior.
 for count,distance,seconds in [(2,5,20),(0,5,1),(1,20,1),(2,5,1900)]:
  f.time+=seconds;f.put('sensor.synthetic_counter',count);f.put('sensor.synthetic_distance',distance,{'unit_of_measurement':'km'});f.report()
  a=e.step(f.states,f.time);b=baseline.step(f.states,f.time)
  for field in ['active','last_near','last_near_km','used_distance']:assert a['sensor.wetterstation_blitzaktivitaet'][1]['ereignis'][field]==b['sensor.wetterstation_blitzaktivitaet'][1]['ereignis'][field]
 restart=Engine(cfg,e.persist());ref=old.Engine(cfg,baseline.persist());assert restart.step(f.states,f.time)['sensor.wetterstation_wetterzustand'][0]==ref.step(f.states,f.time)['sensor.wetterstation_wetterzustand'][0]
 # Configured indoor/air inputs never reset existing meteorological windows.
 original=copy.deepcopy(e.memory.get('short'));new=copy.deepcopy(cfg);new['sources']['co2']={'entity':'sensor.indoor_co2','mode':'entity'};e.reconfigure(new);assert e.memory.get('short')==original
 f.put('sensor.indoor_co2',900,{'unit_of_measurement':'ppm'});a=e.step(f.states,f.time)
 assert a['sensor.wetterstation_ws90_heartbeat'][0]==b['sensor.wetterstation_ws90_heartbeat'][0]
 assert a['sensor.wetterstation_aie_merkmale'][1]['werte']['input_expected']==b['sensor.wetterstation_aie_merkmale'][1]['werte']['input_expected']
 f.time+=400;f.put('sensor.indoor_co2',950,{'unit_of_measurement':'ppm'})
 assert e.step(f.states,f.time)['sensor.wetterstation_wetterzustand'][0]=='unavailable'
 f.report();new['helpers']['pause']=True;e.reconfigure(new)
 assert e.step(f.states,f.time)['sensor.wetterstation_wetterzustand'][0]=='disabled'
 return expected

cases=[scenario(6000),scenario(60000),scenario(6000,missing=True)]
# Neutral event status differs from transport failure; zero is a valid count.
f=PackageFixture();f.seed_real();f.tick();cfg=model.defaults();cfg['lightning']['enabled']=True
for k,eid in [('lightning_distance','sensor.synthetic_distance'),('lightning_counter','sensor.synthetic_counter')]:cfg['sources'][k]={'entity':eid,'mode':'entity'}
e=Engine(cfg);f.put('sensor.synthetic_distance','unknown',{'unit_of_measurement':'km'});f.put('sensor.synthetic_counter',0)
assert e.lightning(f.states,f.time)['source_status']=='no_event'
f.put('sensor.synthetic_distance','unavailable',{'unit_of_measurement':'km'});assert e.lightning(f.states,f.time)['source_status']=='unavailable'
f.put('sensor.synthetic_distance','invalid',{'unit_of_measurement':'km'});assert e.lightning(f.states,f.time)['source_status']=='invalid_distance'
print(json.dumps({'passed':True,'cases':cases+['stale/reset/radius/timeout/startup baseline parity','optional inputs preserve window/heartbeat/quota','no-event vs unavailable/invalid; count zero valid'],'reference_commit':'157bdf9d6c288c6df310b884acc2ccd46cbaba80'}))
