"""Actual native Engine and new risk assessor, synthetic timestamped HA states."""
import importlib,json,sys,types
from pathlib import Path
from datetime import datetime,timezone
R=Path(__file__).resolve().parents[1];package=types.ModuleType('_wsp308');package.__path__=[str(R/'custom_components/weather_station_premium')];sys.modules[package.__name__]=package
model=importlib.import_module('_wsp308.model');Engine=importlib.import_module('_wsp308.engine').Engine;assess=importlib.import_module('_wsp308.sunrise_ice').assess
NOW=1796457600
from types import SimpleNamespace as S
c=model.defaults();states={}
values={'temperature':(2.5,'°C'),'humidity':(98,'%'),'dew_point':(2.2,'°C'),'wind_speed':(3,'km/h'),'wind_gust':(4,'km/h'),'rain':(0,'mm'),'rain_detected':('on',None),'illuminance':(200,'lx'),'pressure':(1000,'hPa'),'uv_index':(0,'UVI')}
for role,(v,u) in values.items():
 c['sources'][role]={'mode':'entity','entity':'sensor.synthetic_'+role};states['sensor.synthetic_'+role]=S(state=str(v),attributes={'unit_of_measurement':u},last_reported=datetime.fromtimestamp(NOW,timezone.utc))
states['sun.sun']=S(state='above_horizon',attributes={'elevation':0},last_reported=datetime.fromtimestamp(NOW,timezone.utc))
f={'dew_point':2.2,'temp60':-.8,'sun_elevation':0,'rain5':0,'rain15':0}
results=[]
def check(case,condition):assert condition,case;results.append({'case':case,'passed':True})
def risk(**kw):
 cfg=model.defaults();cfg['sources'].update(c['sources']);ss={k:S(state=v.state,attributes=dict(v.attributes),last_reported=v.last_reported) for k,v in states.items()};ff=dict(f);memory=kw.pop('memory',{})
 for key,value in kw.pop('values',{}).items():ss[cfg['sources'][key]['entity']].state=str(value)
 for key,value in kw.pop('features',{}).items():ff[key]=value
 for key in kw.pop('stale',[]):ss[cfg['sources'][key]['entity']].last_reported=datetime.fromtimestamp(NOW-121,timezone.utc)
 for key,value in kw.pop('surface',{}).items():cfg['sources'][key]={'entity':'sensor.'+key,'mode':'entity'};ss['sensor.'+key]=S(state=str(value),attributes={'unit_of_measurement':'°C' if key=='surface_temperature' else None},last_reported=datetime.fromtimestamp(NOW,timezone.utc))
 return assess(cfg,ss,ff,NOW,kw.pop('sunrise',NOW),memory,kw.pop('online',True))
check('A01',risk()['raw']);check('A02',not risk(values={'temperature':12})['raw']);check('A03',not risk(values={'humidity':50,'rain_detected':'off','dew_point':-3})['raw']);check('A04',risk(values={'humidity':70,'rain_detected':'off','dew_point':-3},memory={'last_wet':NOW-3600})['raw']);check('A05',risk(values={'temperature':3.5},features={'temp60':None},surface={'surface_temperature':-.5,'surface_moisture':'on'})['raw']);check('A05-warm-air-measured-cold-road',risk(values={'temperature':6},features={'temp60':None},surface={'surface_temperature':-.5,'surface_moisture':'on'})['raw']);check('A06',risk()['surface_temperature'] is None and risk()['raw']);check('A07',risk(values={'dew_point':'unknown'})['raw'] and not risk(values={'dew_point':'unknown','rain_detected':'off'})['raw']);check('A08',not risk(stale=['temperature'])['raw'] and not risk(stale=['rain_detected','humidity','dew_point'])['raw']);check('A09',not risk(values={'temperature':1,'dew_point':-1,'humidity':90,'rain_detected':'off'})['raw']);check('A10',not risk(values={'temperature':-1,'dew_point':-2,'humidity':80,'rain_detected':'off'})['raw'])
# Full engine candidate priority, existing sampling and hold implementation.
def engine_case(t=2.5,rain=False):
 cfg=model.defaults();cfg['sources'].update(c['sources']);engine=Engine(cfg)
 rows=[[NOW-3660+i*60,3.5-i/60,98,2.2,3,4,(i*.1 if rain else 0),200,1,0,1000,0] for i in range(61)];engine.memory['short']=rows
 for elapsed in [0,60,120,180]:
  for obj in states.values():obj.last_reported=datetime.fromtimestamp(NOW+elapsed,timezone.utc)
  states[cfg['sources']['temperature']['entity']].state=str(t);states[cfg['sources']['rain']['entity']].state=str(6+elapsed/600 if rain else 0)
  engine.step(states,NOW+elapsed,sample=True,sunrise=NOW)
 return engine
engine=engine_case();candidate=engine.memory['candidates'];check('A13',engine.memory['sunrise_hold']['value'] and 'sunrise_ice_possible' in candidate)
for role,v in [('temperature','8'),('rain_detected','off')]:states[c['sources'][role]['entity']].state=v
engine.step(states,NOW+181,sunrise=NOW);check('A14','sunrise_ice_possible' not in engine.memory['candidates'])
# Restore synthetic baseline before priority scenarios.
for role,(v,u) in values.items():states[c['sources'][role]['entity']].state=str(v)
engine=engine_case(1);cs=engine.memory['candidates'];check('A11',cs.index('ice')<cs.index('sunrise_ice_possible'))
engine=engine_case(1,True);cs=engine.memory['candidates'];check('A12',cs[0]=='freezing_rain_possible');check('A16',cs.index('ice')<cs.index('sunrise_ice_possible'))
check('A17',risk()['classification']=='possible risk only; no confirmed road icing')
check('fresh-sunrise-required',not risk(sunrise=None)['raw']);check('outside-window',not risk(sunrise=NOW-8000)['raw']);check('cold-surface-negative-evidence',not risk(surface={'surface_temperature':2})['raw']);check('offline',not risk(online=False)['raw'])
old=model.defaults();old['sources'].pop('surface_temperature');old['sources'].pop('surface_moisture');old['helpers'].pop('hide_sunrise_ice_possible');restored=model.validate(old);check('migration-and-backup',restored['sources']['surface_temperature']['mode']=='disabled' and len(model.ENTITIES)==32)
O=R/'deliveries/V3.0.8/qa';O.mkdir(parents=True,exist_ok=True);(O/'aie.json').write_text(json.dumps({'passed':True,'real_HA':False,'results':results},indent=2)+'\n');print('PASS native',len(results),'cases; A15 is browser/icon selection evidence')
