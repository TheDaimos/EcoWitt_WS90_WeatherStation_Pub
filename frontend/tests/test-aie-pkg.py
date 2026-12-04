"""Execute real package templates: meteorological regressions, simulated HA only."""
from aie_fixture import PackageFixture

f=PackageFixture();f.seed_real();f.tick(sample=True,pressure=True)
D=f.package
assert any(s.get('unique_id')=='weather_station_premium_rain_total' for b in D['template'] for s in b.get('sensor',[]))
assert next(s for b in D['template'] for s in b.get('sensor',[]) if s.get('unique_id')=='weather_station_premium_rain_total')['state_class']=='total_increasing'
f.put('input_select.wsp_aie_sensitivity','Normal');f.evaluate('sensor.wetterstation_aie_parameter')
p=f.attr('sensor.wetterstation_aie_parameter','werte');assert p['rh']==95 and p['hold']==10
f.put('input_select.wsp_aie_sensitivity','Hoch');f.evaluate('sensor.wetterstation_aie_parameter');assert f.attr('sensor.wetterstation_aie_parameter','werte')['rh']==93
f.put('input_text.wsp_aie_parameters','{"rh":101,"wind":-1,"rain_mod":8,"rain_high":3,"dark_enter":90,"dark_exit":10}')
f.evaluate('sensor.wetterstation_aie_parameter');p=f.attr('sensor.wetterstation_aie_parameter','werte')
assert p['rh']==100 and p['wind']==1 and p['rain_high']>p['rain_mod'] and p['dark_exit']>p['dark_enter']
f.put('input_select.wsp_aie_sensitivity','Normal');f.put('input_text.wsp_aie_parameters','{}');f.evaluate('sensor.wetterstation_aie_parameter')
# Central heartbeat validates continued communication, not every unchanged value's age.
f.put('sensor.ws90_geschwindigkeit',.5,{'unit_of_measurement':'m/s'},age=700)
f.advance(60)
assert f.attr('sensor.wetterstation_aie_kurzfenster','samples')[-1][4]==1.8
f.put('sensor.ws90_temperatur',5,{'unit_of_measurement':'bananas'})
f.evaluate('sensor.wetterstation_aie_eingangswerte');assert f.attr('sensor.wetterstation_aie_eingangswerte','werte')['t'] is None

def run(t=5,rh=96,d=4.4,w=1.8,g=2.5,lux=6500,elev=15,wet=1,rain_change=0,rain_reset=False,gap=False,stale=False):
    now=f.time
    for key,value,unit in [('temperatur',t,'°C'),('luftfeuchtigkeit',rh,'%'),('taupunkt',d,'°C'),('geschwindigkeit',w,'km/h'),('geschwindigkeit_2',g,'km/h'),('niederschlagsmenge',42.6,'mm'),('beleuchtungsstarke',lux,'lx'),('druck',1033.1,'hPa'),('uv_index',0,'')]:
        f.put('sensor.ws90_'+key,value,{'unit_of_measurement':unit},age=700)
    f.put('binary_sensor.ws90_feuchte','on' if wet else 'off',age=700)
    f.put('sun.sun','above_horizon',{'elevation':elev});f.report()
    for eid in ['sensor.wetterstation_ws90_heartbeat','sensor.wetterstation_aie_datenalter','sensor.wetterstation_ws90_kommunikation','binary_sensor.wetterstation_ws90_online','sensor.wetterstation_aie_eingangswerte']:
        f.evaluate(eid)
    rows=[]
    for i in range(61):
        if gap and i==56:continue
        ts=now-(60-i)*60-(300 if stale else 0)
        counter=42.6+rain_change*max(0,i-55)/5
        if rain_reset and i>=58:counter=1+(i-58)*.1
        rows.append([ts,t,rh,d,w,g,counter,lux,wet,elev,1033.1,0])
    f.put('sensor.wetterstation_aie_kurzfenster',rows[-1][0],{'samples':rows})
    f.put('sensor.wetterstation_aie_druckfenster',now,{'samples':[[now-(36-i)*300,1030+i/12] for i in range(37)]})
    f.evaluate('sensor.wetterstation_aie_merkmale')
    f.put('binary_sensor.wetterstation_nebelverdacht','off');f.put('binary_sensor.wetterstation_lokale_dunkelheit','off')
    for eid in ['sensor.wetterstation_nebelpotenzial','sensor.wetterstation_kondensationspotenzial','sensor.wetterstation_datenqualitaet','binary_sensor.wetterstation_nebelverdacht','binary_sensor.wetterstation_niederschlag_aktiv','binary_sensor.wetterstation_frostpotenzial','binary_sensor.wetterstation_glatteispotenzial']:
        f.evaluate(eid)
    f.evaluate('sensor.wetterstation_aie_bewertung')
    candidates=f.attr('sensor.wetterstation_aie_bewertung','zustaende')
    return candidates[0],candidates[1:],f.attr('sensor.wetterstation_aie_merkmale','werte')

k,side,m=run();assert k=='fog_possible' and 'dew_possible' in side,(k,side,m)
assert m['rain5']==0 and m['rain_rate']==0 and abs(m['dew_delta']-.6)<1e-5 and abs(m['pressure180']-3)<1e-5
k,side,m=run(t=10,rh=70,d=5,w=12,rain_change=.8);assert k=='moderate_rain' and m['rain_rate']==3.2,(k,m)
k,side,m=run(t=8,rh=75,d=4,w=8,rain_change=4);assert k=='heavy_rain',(k,m)
k,side,m=run(rain_reset=True);assert m['rain_rate'] is None and m['rain5'] is None and k not in ['light_rain','moderate_rain','heavy_rain'],(k,m)
k,side,m=run(t=7,rh=75,d=4,wet=1,gap=True);assert m['rain5'] is None and m['rain_rate'] is None and k=='wet_unknown',(k,m)
k,side,m=run(stale=True);assert m['temperature']==5 and m['rain5'] is None and not m['fog_persistent'],(k,m)
k,side,m=run(t=-5,rh=95,d=-5.5,w=3,wet=1,rain_change=.5);assert 'snow_possible' in [k]+side and 'frost' in [k]+side,(k,side,m)
k,side,m=run(t=15,rh=50,d=5,w=1,g=2,lux=90000,elev=60,wet=0);assert k=='sunny_possible',(k,m)
k,side,m=run(t=15,rh=50,d=5,w=1,g=2,lux=10000,elev=45,wet=0);assert k=='overcast_possible',(k,m)
k,side,m=run(t=15,rh=50,d=5,w=1,g=2,lux=0,elev=-20,wet=0);assert k=='night',(k,m)
k,side,m=run(t=15,rh=50,d=5,w=1,g=2,lux=100,elev=5,wet=0);assert k=='low_sun',(k,m)
k,side,m=run(t=15,rh=50,d=5,w=1,g=2,lux=10,elev=-1,wet=0);assert k=='twilight',(k,m)
k,side,m=run(t=15,rh=50,d=5,w=80,g=100,lux=10000,elev=45,wet=0);assert k=='storm' and 'storm_gust' in side,(k,side)
f.put('input_boolean.wsp_aie_hide_storm','on');k,side,m=run(t=15,rh=50,d=5,w=80,g=100,wet=0);assert k=='storm_gust' and 'storm' not in side
f.put('input_boolean.wsp_aie_pause','on');k,side,m=run();assert k=='disabled' and not side
print('PASS: actual Jinja, profiles/ranges, live unchanged samples, units, counter resets/gaps, fog/dew, rain intensity, possible snow, light, hazards, filters and pause. Confirmation timing is tested independently in test-aie-heartbeat.py.')
