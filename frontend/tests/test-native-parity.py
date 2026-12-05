"""Focused direct comparisons with existing real-Jinja fixtures; not HA Core."""
import json,sys,types,importlib
from pathlib import Path
from aie_fixture import PackageFixture
ROOT=Path(__file__).resolve().parents[2]
p=types.ModuleType('_wsp_native');p.__path__=[str(ROOT/'custom_components/weather_station_premium')];sys.modules[p.__name__]=p
model=importlib.import_module('_wsp_native.model');Engine=importlib.import_module('_wsp_native.engine').Engine

def compare(name,t=5,rh=96,d=4.4,w=1.8,g=2.5,lux=6500,elev=15,wet=1,increase=0,gap=False,reset=False,missing=False):
    f=PackageFixture();f.seed_real();f.tick();cfg=model.defaults();cfg['sources'].update(f.attr('sensor.wetterstation_konfiguration_quellen','sources'))
    cfg=model.validate(cfg);f.put('sensor.wetterstation_konfiguration','1',{'config':cfg});f.tick()
    for k,value,unit in [('temperatur',t,'°C'),('luftfeuchtigkeit',rh,'%'),('taupunkt',d,'°C'),('geschwindigkeit',w,'km/h'),('geschwindigkeit_2',g,'km/h'),('niederschlagsmenge',42.6,'mm'),('beleuchtungsstarke',lux,'lx'),('druck',1033.1,'hPa'),('uv_index',0,'')]:f.put('sensor.ws90_'+k,value,{'unit_of_measurement':unit},age=700)
    f.put('binary_sensor.ws90_feuchte','on' if wet else 'off',age=700);f.put('sun.sun','above_horizon',{'elevation':elev});f.report()
    if missing:f.put('sensor.ws90_temperatur','unavailable',{'unit_of_measurement':'°C'})
    rows=[]
    for i in range(61):
        if gap and i==56:continue
        counter=42.6+increase*max(0,i-55)/5
        if reset and i>=58:counter=1+(i-58)*.1
        rows.append([f.time-(60-i)*60,t if not missing else None,rh,d,w,g,counter,lux,wet,elev,1033.1,0])
    pressure=[[f.time-(36-i)*300,1030+i/12] for i in range(37)]
    f.put('sensor.wetterstation_aie_kurzfenster',f.time,{'samples':rows});f.put('sensor.wetterstation_aie_druckfenster',f.time,{'samples':pressure});f.tick()
    e=Engine(cfg,{'short':rows,'pressure':pressure,'source_signature':cfg['sources']});out=e.step(f.states,f.time)
    for eid,key in [('sensor.wetterstation_aie_eingangswerte','werte'),('sensor.wetterstation_aie_parameter','werte'),('sensor.wetterstation_aie_merkmale','werte'),('sensor.wetterstation_aie_bewertung','zustaende')]:
        assert out[eid][1][key]==f.attr(eid,key),(name,eid,out[eid][1][key],f.attr(eid,key))
    assert out['sensor.wetterstation_wetterzustand'][0]==f.states('sensor.wetterstation_wetterzustand'),name
    return {'case':name,'passed':True}

cases=[compare('fog-dew-valid'),compare('moderate-rain',t=10,rh=70,d=5,w=12,increase=.8),compare('counter-reset',reset=True),compare('real-window-gap',gap=True,t=7,rh=75,d=4),compare('storm-priority',t=15,rh=50,d=5,w=80,g=100,wet=0),compare('missing-temperature',missing=True)]
# Timing and unchanged-report communication, restart baseline, outage/recovery.
f=PackageFixture();f.seed_real();f.tick();cfg=model.defaults();cfg['sources'].update(f.attr('sensor.wetterstation_konfiguration_quellen','sources'));f.put('sensor.wetterstation_konfiguration','1',{'config':cfg})
e=Engine(cfg)
for seconds,reports in [(0,True),(120,True),(190,False),(400,False),(10,True)]:
    if seconds:f.advance(seconds,reports=reports)
    else:f.tick()
    out=e.step(f.states,f.time)
    assert out['sensor.wetterstation_ws90_kommunikation'][0]==f.states('sensor.wetterstation_ws90_kommunikation')
f.put('sensor.ws90_temperatur',30,{'unit_of_measurement':'°C'});f.report();first=e.step(f.states,f.time);assert 'heat' not in first['sensor.wetterstation_aie_bestaetigung'][1]['zustaende']
e2=Engine(cfg,e.persist());f.time+=180;f.report();assert 'heat' in e2.step(f.states,f.time)['sensor.wetterstation_aie_bestaetigung'][1]['zustaende']
cfg['lightning']['enabled']=True;cfg['sources']['lightning_distance']={'entity':'sensor.synthetic_distance','mode':'entity'};cfg['sources']['lightning_counter']={'entity':'sensor.synthetic_counter','mode':'entity'};e.reconfigure(cfg)
f.put('sensor.synthetic_distance',6,{'unit_of_measurement':'km'});f.put('sensor.synthetic_counter',1);assert not e.step(f.states,f.time)['sensor.wetterstation_blitzaktivitaet'][1]['ereignis']['active']
f.time+=1;f.put('sensor.synthetic_counter',2);f.put('sensor.synthetic_distance',5,{'unit_of_measurement':'km'});assert e.step(f.states,f.time)['sensor.wetterstation_blitzaktivitaet'][1]['ereignis']['active']
saved=e.persist();e3=Engine(cfg,saved);f.time+=1;f.put('sensor.synthetic_counter',3);f.put('sensor.synthetic_distance',4,{'unit_of_measurement':'km'});assert e3.step(f.states,f.time)['sensor.wetterstation_blitzaktivitaet'][1]['ereignis']['last_near_km']==5
# Availability loss clears HA binary delay/hysteresis state; it must not replay
# an old 'on' after reconnect merely because the exit thresholds are satisfied.
f=PackageFixture();f.seed_real();f.tick();cfg=model.defaults();cfg['sources'].update(f.attr('sensor.wetterstation_konfiguration_quellen','sources'));f.put('sensor.wetterstation_konfiguration','1',{'config':cfg})
f.put('sun.sun','below_horizon',{'elevation':-2});f.put('sensor.ws90_beleuchtungsstarke',20,{'unit_of_measurement':'lx'});f.put('binary_sensor.wetterstation_lokale_dunkelheit','on')
e=Engine(cfg,{'dark':{'value':True},'fog':{'value':True}})
assert e.step(f.states,f.time)['binary_sensor.wetterstation_lokale_dunkelheit'][0] is True
f.time+=400;f.tick();assert e.step(f.states,f.time)['binary_sensor.wetterstation_lokale_dunkelheit'][0] is None
f.report();f.tick();out=e.step(f.states,f.time)
assert f.states('binary_sensor.wetterstation_lokale_dunkelheit')=='off' and out['binary_sensor.wetterstation_lokale_dunkelheit'][0] is False
assert e.memory['fog']['value'] is False
bad=model.defaults();bad['schema']=True
try:model.validate(bad)
except ValueError:pass
else:raise AssertionError('Boolean schema accepted at native write boundary')
print(json.dumps({'comparisons':cases,'timing_report_outage_recovery_restart_lightning':'passed','reference':'unmodified PKG 2.4.0 via existing PackageFixture'}))
