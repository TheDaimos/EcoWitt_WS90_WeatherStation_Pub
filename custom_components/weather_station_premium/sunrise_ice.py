"""Conservative sunrise ice context, additive to the unchanged V2.4 hazards.
All numerical margins are documented as engineering heuristics, not forecasts.
"""
from datetime import datetime
from .model import SOURCES,converted,numeric

def timestamp(state):
 if state is None:return None
 v=getattr(state,'last_reported',None) or getattr(state,'last_updated',None)
 return v.timestamp() if isinstance(v,datetime) else numeric(v)

def assess(configuration,states,features,now,sunrise,memory,online):
 src=configuration['sources'];missing=[];ages={}
 def read(role):
  spec=src.get(role,{});obj=states.get(spec.get('entity','')) if spec.get('mode') in ['entity','auto'] else None
  at=timestamp(obj);fresh=at is not None and 0<=now-at<=120 and not obj.attributes.get('restored',False)
  ages[role]=round(now-at,1) if at is not None else None
  value=converted(obj,SOURCES[role]) if fresh else None
  if value is None:missing.append(role)
  return value
 t=read('temperature');rh=read('humidity');dew=read('dew_point') if src['dew_point']['mode'] not in ['calculated','auto'] else None
 if src['dew_point']['mode'] in ['calculated','auto']:
  # Existing native dew-point value is usable only with fresh calculating inputs.
  external=read('dew_point') if src['dew_point'].get('entity') else None
  external_obj=states.get(src['dew_point'].get('entity',''))
  calculated=src['dew_point']['mode']=='calculated' or external_obj is None or converted(external_obj,SOURCES['dew_point']) is None
  dew=external if external is not None else features.get('dew_point') if calculated and t is not None and rh is not None else None
  if dew is None:missing.append('dew_point')
 wind=read('wind_speed');wet=read('rain_detected');counter=read('rain');lux=read('illuminance')
 surface=read('surface_temperature') if src.get('surface_temperature',{}).get('mode')=='entity' else None
 moisture=read('surface_moisture') if src.get('surface_moisture',{}).get('mode')=='entity' else None
 trend=features.get('temp60');elevation=features.get('sun_elevation')
 sun_source=src['sun'];sun_obj=states.get('sun.sun' if sun_source['mode']=='calculated' else sun_source.get('entity',''));sun_at=timestamp(sun_obj)
 if sun_at is None or not 0<=now-sun_at<=120 or sun_obj.attributes.get('restored',False):elevation=None;missing.append('sun_elevation')
 raining=(features.get('rain5') or 0)>=.05 or (features.get('rain15') or 0)>=.05
 if counter is not None and raining:memory['last_wet']=now
 rest=0<=now-memory.get('last_wet',-1e20)<=21600
 # Saturation with a nonnegative dew point supports liquid deposition, not hoarfrost alone.
 condensation=t is not None and dew is not None and rh is not None and dew>=0 and 0<=t-dew<=1 and rh>=95
 damp=wet==1 or moisture==1 or rest or condensation
 night=trend is not None and trend<=-.5
 minutes=(now-sunrise)/60 if sunrise is not None else None
 window=minutes is not None and -90<=minutes<=120 and elevation is not None and -6<=elevation<=10
 cold=surface<=0 if surface is not None else t is not None and -3<=t<=3
 cooling=surface is not None and surface<=0 or night
 sheltered=wind is not None and wind<=(15 if surface is not None else 10)
 # Brightness is supporting negative evidence only; never inferred as a surface measurement.
 warming=surface is not None and surface>1 or surface is None and (t is not None and t>4 or lux is not None and lux>20000 and trend is not None and trend>0)
 usable=online and t is not None and window and sheltered
 raw=bool(usable and cold and cooling and damp and not warming)
 return {'raw':raw,'usable':bool(usable),'hard_clear':not usable or warming or not damp,'minutes_from_sunrise':round(minutes,1) if minutes is not None else None,'surface_temperature':surface,'temperature':t,'dew_point':dew,'humidity':rh,'wind':wind,'temp60':trend,'liquid_moisture_evidence':bool(damp),'recent_rain_evidence':rest,'night_cooling_evidence':bool(night),'sensor_ages_seconds':ages,'missing':list(dict.fromkeys(missing)),'classification':'possible risk only; no confirmed road icing','threshold_reference':'docs/V3.0.8-AIE-SUNRISE-ICE.md'}
