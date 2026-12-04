"""Exercise the real trigger-template snapshot with simulated HA sensor reports.
This does not simulate HA's event scheduler or guarantee per-strike delivery."""
from types import SimpleNamespace
from aie_fixture import PackageFixture

f=PackageFixture();f.seed_real();f.report();f.tick()
C='sensor.wetterstation_blitzkonfiguration';A='sensor.wetterstation_blitzaktivitaet'
D='sensor.lightning_distance';N='sensor.lightning_counter';Z='sensor.lightning_azimuth'
block=next(b for b in f.package['template'] if any(s.get('unique_id')=='wsp_lightning_activity' for s in b.get('sensor',[])))
snapshot=block['actions'][0]['variables']['lightning_snapshot']
assert block['triggers'][1]=={'trigger':'event','event_type':'state_changed'}
assert 'distance_entity' in block['conditions'][0]['value_template'] and 'counter_entity' in block['conditions'][0]['value_template']
def config(on=True,radius=10,timeout=30):
    f.put(C,'True' if on else 'False',dict(distance_entity=D,counter_entity=N,azimuth_entity=Z,radius_km=radius,timeout_minutes=timeout))
def run(platform='state'):
    f.env.globals['trigger']=SimpleNamespace(platform=platform)
    v=f.render(snapshot)
    assert isinstance(v,dict),v
    f.env.globals['lightning_snapshot']=v
    f.evaluate(A)
    return v
def strike(count,d,unit='km',age=0,reverse=False):
    f.time+=1
    if reverse:
        f.put(D,d,{'unit_of_measurement':unit},age=age);run();f.put(N,count)
    else:
        f.put(N,count);run();f.put(D,d,{'unit_of_measurement':unit},age=age)
    f.put(Z,135);return run()
def has(v):return v['active'] and f.states(A)=='active'
config();f.put(N,20);f.put(D,2,{'unit_of_measurement':'km'},age=5)
assert not has(run('homeassistant')),'old data at startup'
assert not has(run()),'no new count'
v=strike(21,10);assert has(v) and v['last_near_km']==10
first=v['last_near']
f.report();f.tick();assert f.attr('sensor.wetterstation_aie_bewertung','zustaende')[0]=='thunderstorm'
assert f.states('sensor.wetterstation_wetterzustand')=='thunderstorm'
assert f.attr('sensor.wetterstation_wetterzustand','blitzaktivitaet')['last_near']==first
v=strike(22,25);assert has(v) and v['last_near']==first,'far must not extend or clear'
v=strike(23,8,reverse=True);assert has(v) and v['last_near']>first
last=v['last_near'];f.time+=1700;assert has(run())
f.put(N,0);assert run()['last_near']==last,'reset does not extend'
f.time+=100;assert not has(run()),'timeout at 30 min'
v=strike(1,'unknown');assert not has(v)
v=strike(2,'unavailable');assert not has(v)
v=strike(3,3,'bananas');assert not has(v)
v=strike(4,-1);assert not has(v)
v=strike(5,1,age=20);assert not has(v)
v=strike(6,7,'mi');assert not has(v)
v=strike(7,6,'mi');assert has(v) and 9.6<v['last_near_km']<9.7
v=strike(8,0);assert has(v) and v['last_near_km']==0,'real zero allowed with confirmed counter'
last=v['last_near'];f.put(N,'unavailable');assert run()['last_near']==last
f.put(N,100);assert run()['last_near']==last,'restore only establishes baseline'
f.time+=20;assert run('homeassistant')['last_near']==last,'restart preserves only known accepted event'
config(False);assert not has(run())
f.report();f.tick();assert 'thunderstorm' not in f.attr('sensor.wetterstation_aie_bewertung','zustaende')
config();assert not has(run()),'enable does not replay'
v=strike(101,4);assert has(v)
f.put('input_boolean.wsp_aie_hide_thunderstorm','on');f.report();f.tick()
assert 'thunderstorm' not in f.attr('sensor.wetterstation_aie_bewertung','zustaende')
f.put('input_boolean.wsp_aie_hide_thunderstorm','off');f.put('input_boolean.wsp_aie_pause','on');f.report();f.tick()
assert f.states('sensor.wetterstation_wetterzustand')=='disabled'
config(True,0);assert not has(run()) and run()['source_status']=='invalid_config'
print('PASS: actual Jinja snapshot, startup baseline, boundary, both report orders, far, timeout, reset, units, invalid/stale, real zero, reconnect, disable, hide, pause.')
