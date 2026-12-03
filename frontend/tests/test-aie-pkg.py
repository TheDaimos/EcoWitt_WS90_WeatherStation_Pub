"""Render exact PKG Jinja with a minimal HA-compatible state facade.
This is not a Home Assistant Core integration/configuration check.
"""
from pathlib import Path
from datetime import datetime,timezone
from types import SimpleNamespace
import math,json,yaml,jinja2,ast,copy
P=Path(__file__).resolve().parents[1]
D=yaml.safe_load((P/'ecowitt_ws90_pkg.yaml').read_text()); prior=yaml.safe_load((P.parent/'weather-station-premium-v2.0.8/ecowitt_ws90_pkg.yaml').read_text()) if (P.parent/'weather-station-premium-v2.0.8/ecowitt_ws90_pkg.yaml').exists() else None
if prior:assert D['template'][0]==prior['template'][0], 'Original counter modified'
ents={}
for block in D['template']:
 for typ in ['sensor','binary_sensor']:
  for x in block.get(typ,[]):
   if 'default_entity_id' in x:ents[x['default_entity_id']]=x
class States(dict):
 def __call__(self,k):return self.get(k,SimpleNamespace(state='unknown')).state
 def __getitem__(self,k):return self.get(k)
S=States(); now_s=1800000000

def put(id,v,attrs=None,age=0):S[id]=SimpleNamespace(state=str(v),attributes=attrs or {},last_reported=datetime.fromtimestamp(now_s-age,timezone.utc),last_updated=datetime.fromtimestamp(now_s-age,timezone.utc))
def state_attr(id,key):return S[id].attributes.get(key) if S[id] else None
def is_number(v):
 try:return math.isfinite(float(v)) and not isinstance(v,bool)
 except (ValueError,TypeError):return False
def from_json(v,default=None):
 try:return json.loads(v)
 except:return default
def tofloat(v,default=0):
 try:return float(v)
 except:return default
def as_timestamp(v,default=0):
 try:return v.timestamp() if isinstance(v,datetime) else float(v)
 except:return default
E=jinja2.Environment(undefined=jinja2.StrictUndefined,trim_blocks=True,lstrip_blocks=True)
E.filters.update(from_json=from_json,float=tofloat);E.globals.update(states=S,state_attr=state_attr,is_number=is_number,is_state=lambda id,v:S(id)==v,now=lambda:datetime.fromtimestamp(now_s,timezone.utc),as_timestamp=as_timestamp,atan=math.atan,sin=math.sin,sqrt=math.sqrt,pi=math.pi)
# HA parses template output to native values, mimic that behavior.
def render(s,this=None):
 value=E.from_string(s).render(this=this).strip()
 try:return ast.literal_eval(value)
 except:return value

def eval_ent(id,prev=None):
 d=ents[id];this=prev if prev is not None else S[id];av=render(d['availability'],this) if 'availability' in d else True
 if not av:put(id,'unavailable');return
 value=render(d['state'],this);attrs={k:render(v,this) if isinstance(v,str) and ('{{' in v or '{%' in v) else v for k,v in d.get('attributes',{}).items()};put(id,('on' if value else 'off') if id.startswith('binary_sensor.') else value,attrs)
for block in D['template']:
 for typ in ['sensor','binary_sensor']:
  for e in block.get(typ,[]):
   for s in [e.get('state'),e.get('availability'),*e.get('attributes',{}).values()]:
    if isinstance(s,str) and ('{{' in s or '{%' in s):E.parse(s)
put('input_select.wsp_aie_sensitivity','Normal');put('input_text.wsp_aie_parameters','{}')
for id in D['input_boolean']:put('input_boolean.'+id,'off')
eval_ent('sensor.wetterstation_aie_parameter');params=state_attr('sensor.wetterstation_aie_parameter','werte');assert params['rh']==95 and params['td']==1 and params['hold']==10
put('input_select.wsp_aie_sensitivity','Hoch');eval_ent('sensor.wetterstation_aie_parameter');assert state_attr('sensor.wetterstation_aie_parameter','werte')['rh']==93
put('input_text.wsp_aie_parameters','{"rh":101,"wind":-1,"rain_mod":8,"rain_high":3}');eval_ent('sensor.wetterstation_aie_parameter');p=state_attr('sensor.wetterstation_aie_parameter','werte');assert p['rh']==100 and p['wind']==1 and p['rain_high']>p['rain_mod']
put('input_select.wsp_aie_sensitivity','Normal');put('input_text.wsp_aie_parameters','{}');eval_ent('sensor.wetterstation_aie_parameter')
# Actual raw source sampling: proper conversion, stable timestamp, missing/stale/invalid values.
prefix='sensor.ws90_'
for k,v,u in [('temperatur',5,'°C'),('luftfeuchtigkeit',96,'%'),('taupunkt',4.4,'°C'),('geschwindigkeit',.5,'m/s'),('geschwindigkeit_2',.7,'m/s'),('niederschlagsmenge',42.6,'mm'),('beleuchtungsstarke',6500,'lx'),('druck',1033,'hPa'),('uv_index',0,'')]:put(prefix+k,v,{'unit_of_measurement':u})
put('binary_sensor.ws90_feuchte','on');put('sun.sun','above_horizon',{'elevation':11})
eval_ent('sensor.wetterstation_aie_kurzfenster');a=state_attr('sensor.wetterstation_aie_kurzfenster','samples');assert len(a)==1 and a[0][4]==1.8 and a[0][8]==1 and a[0][6]==42.6,a
put(prefix+'temperatur',5,{'unit_of_measurement':'°C'},age=700);eval_ent('sensor.wetterstation_aie_kurzfenster');assert state_attr('sensor.wetterstation_aie_kurzfenster','samples')[-1][1] is None
# End-to-end template scenario generator, 61 1-min samples and 37 5-min pressure points.
def run(t=5,rh=96,d=4.4,w=1.8,g=2.5,lux=6500,elev=15,wet=1,rain_change=0,rain_reset=False,gap=False,stale=False):
 rows=[]
 for i in range(61):
  if gap and i==56:continue
  ts=now_s-(60-i)*60-(300 if stale else 0)
  r=42.6+(rain_change*max(0,i-55)/5)
  if rain_reset and i>=58:r=1+(i-58)*.1
  rows.append([ts,t,rh,d,w,g,r,lux,wet,elev,1033.1,0])
 put('sensor.wetterstation_aie_kurzfenster',rows[-1][0],{'samples':rows})
 put('sensor.wetterstation_aie_druckfenster',now_s,{'samples':[[now_s-(36-i)*300,1030+i/12] for i in range(37)]})
 eval_ent('sensor.wetterstation_aie_merkmale');f=state_attr('sensor.wetterstation_aie_merkmale','werte');assert isinstance(f,dict),f
 for id in ['sensor.wetterstation_nebelpotenzial','sensor.wetterstation_kondensationspotenzial','sensor.wetterstation_datenqualitaet','binary_sensor.wetterstation_nebelverdacht','binary_sensor.wetterstation_niederschlag_aktiv','binary_sensor.wetterstation_frostpotenzial','binary_sensor.wetterstation_glatteispotenzial']:
  # Binary templates' delayed off is tested only as logic, not the HA scheduler.
  eval_ent(id)
 eval_ent('sensor.wetterstation_aie_bewertung');eval_ent('sensor.wetterstation_wetterzustand')
 return S('sensor.wetterstation_wetterzustand'),state_attr('sensor.wetterstation_wetterzustand','nebenzustaende'),f
k,side,f=run();assert k=='fog_possible' and 'dew_possible' in side,(k,side,f);assert f['rain5']==0 and f['rain_rate']==0 and abs(f['dew_delta']-.6)<1e-5 and abs(f['pressure180']-3)<1e-5
k,side,f=run(t=10,rh=70,d=5,w=12,rain_change=.8);assert k=='moderate_rain' and f['rain_rate']==3.2,(k,f)
k,side,f=run(t=8,rh=75,d=4,w=8,rain_change=4);assert k=='heavy_rain',(k,f)
k,side,f=run(t=5,rh=96,d=4.4,rain_reset=True);assert f['rain_rate'] is None and f['rain5'] is None and k not in ['light_rain','moderate_rain','heavy_rain'],(k,f)
k,side,f=run(t=7,rh=75,d=4,wet=1,gap=True);assert f['rain5'] is None and f['rain_rate'] is None and k=='wet_unknown',(k,f)
k,side,f=run(t=5,rh=96,d=4.4,stale=True);assert f['temperature'] is None and k=='unknown',(k,f)
k,side,f=run(t=-5,rh=95,d=-5.5,w=3,wet=1,rain_change=.5);assert 'snow_possible' in [k]+side and 'frost' in [k]+side,(k,side,f)
k,side,f=run(t=15,rh=50,d=5,w=1,g=2,lux=90000,elev=60,wet=0);assert k=='sunny_possible',(k,f)
k,side,f=run(t=15,rh=50,d=5,w=1,g=2,lux=10000,elev=45,wet=0);assert k=='overcast_possible',(k,f)
k,side,f=run(t=15,rh=50,d=5,w=1,g=2,lux=0,elev=-20,wet=0);assert k=='night',(k,f)
k,side,f=run(t=15,rh=50,d=5,w=80,g=100,lux=10000,elev=45,wet=0);assert k=='storm' and 'storm_gust' in side,(k,side)
put('input_boolean.wsp_aie_hide_storm','on');k,side,f=run(t=15,rh=50,d=5,w=80,g=100,wet=0);assert k=='storm_gust' and 'storm' not in side
put('input_boolean.wsp_aie_pause','on');k,side,f=run();assert k=='disabled' and not side
print('AIE PKG: exact Jinja syntax + parameters, sampling, freshness, resets/gaps, fog/dew, rain intensity, snowfall possibility, daylight, night, storm, suppression and pause assertions passed.')
