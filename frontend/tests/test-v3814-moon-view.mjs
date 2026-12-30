import test from 'node:test';
import assert from 'node:assert/strict';
import {refreshMoonView as refresh,moonViewSnapshot as snap,moonViewMarkup as markup,updateOptionalRouter as discover,proDiagnosticReport as report,moonRouterEnabled as enabled,setMoonRouterPreference as preference,moonRouterData as active,moonDisplaySelection as select,updateOperationalMoon as operational,routerSensorPreferenceMarkup as sensorMarkup} from '../pro-diagnostics.js';
const fixture=(installed=true)=>{
 const calls=[],state={bad:false};
 const c={_config:{entities:{}},isConnected:true,_rawHass:{config:{latitude:53.123456,longitude:10.123456,time_zone:'Europe/Berlin',components:installed?['weather_router']:[]},connection:{connected:true},callWS:async q=>{
  calls.push(q);
  if(q.type.endsWith('/discovery'))return {schema:'weather_router.consumer.discovery.v1',contract:{supported_versions:[1]},router:{ready:true,enabled:true}};
  if(q.type.endsWith('/capabilities'))return {schema:'weather_router.consumer.capabilities.v1',contract_version:1,capabilities:[]};
  return {schema:'weather_router.moon.v1',status:'ready',timestamp_utc:state.bad?'2000-01-01T00:00:00Z':q.timestamp_utc,phase:'new_moon',phase_angle_deg:0,illumination_percent:0,moon_age_days:0,distance_km:390000,moonrise:null,moonset:{utc:'2026-12-16T15:00:00Z'},next_major_phase:{phase:'first_quarter',utc:'2026-12-23T00:00:00Z'},model:'astronomy-engine/2.1.19'};
 }}};
 return {c,calls,state};
};
test('standalone local astronomy without WR; no websocket requests',async()=>{const {c,calls}=fixture(false);assert.equal(await refresh(c),false);const x=snap(c);assert.equal(x.status,'optional');assert.ok(Number.isFinite(x.local.illumination_percent));assert.equal(x.remote,null);assert.equal(calls.length,0);assert.match(markup(x,x=>x),/Lokale Berechnung/);});
test('deduplicated view request, same HA reference and UTC, real zero values, null events',async()=>{const {c,calls}=fixture();await Promise.all([refresh(c),refresh(c)]);assert.equal(calls.length,3);const q=calls[2],x=snap(c);assert.equal(q.type,'weather_router/consumer/moon');assert.equal(q.timezone,'Europe/Berlin');assert.equal(q.latitude,53.123456);assert.equal(x.compared_at,q.timestamp_utc);assert.equal(x.remote.illumination_percent,0);assert.equal(x.remote.moonrise_utc,null);assert.equal(x.status,'ready');assert.ok(Math.abs(x.remote.phase_difference_deg)<=180);assert.match(markup(x,x=>x),/0 %/);assert.match(markup(x,x=>x),/390.000 km/);assert.match(markup(x,x=>x),/data-lunar="sky:0:n"/);/* V3.9.2: WR new moon (0 % illumination) rendered by the lunar engine in the actual sky orientation (owner decision 29.12.2026; before: phase:180:n legend orientation) (0 % → phase angle 180°) */assert.equal(snap(c,Date.now()+901000).status,'stale');assert.equal(calls.length,3);});
test('bad timestamps, changed reference and transport loss never show current remote data',async()=>{const {c,state}=fixture();await refresh(c);c._rawHass.config.latitude=54;assert.equal(snap(c).remote,null);await refresh(c);state.bad=true;assert.equal(await refresh(c),false);assert.equal(snap(c).status,'error');assert.equal(snap(c).error,'contract_mismatch');assert.ok(snap(c).local);state.bad=false;await refresh(c);c._rawHass.connection.connected=false;await discover(c);assert.equal(snap(c).remote,null);assert.ok(snap(c).local);});
test('diagnostic report contains comparison without coordinates or raw data',async()=>{const {c}=fixture();await refresh(c);const x=report(c).weather_router.moon_engine;assert.equal(x.status,'ready');const json=JSON.stringify(x);for(const field of ['53.123456','10.123456','Europe/Berlin','latitude','longitude'])assert.ok(!json.includes(field));});

test('explicit WR preference persists and falls back to local immediately on disconnect, location or stale sample',async()=>{
 const {c,calls,state}=fixture();const local={phase:.5,fraction:1},original={index:5,fraction:.9,source:'integration'};
 assert.equal(enabled(c),true);assert.equal(preference(c,true),false);assert.equal(select(c,local,original),original); // 3.9.8: Standard an (vorher false), ohne Router-Antwort unverändert
 await discover(c);assert.match(sensorMarkup(c,x=>x),/WeatherRouter/);assert.equal(preference(c,true),true);
 await new Promise(resolve=>setTimeout(resolve,0));assert.equal(active(c)?.phase,'new_moon');assert.equal(select(c,local,original).source,'weather_router');
 assert.equal(select(c,local,original,Date.now()+901000).source,'router_fallback');
 const before=calls.length;await operational(c);assert.equal(calls.length,before);
 c._rawHass.connection.connected=false;assert.equal(select(c,local,original).source,'router_fallback');assert.equal(select(c,local,original).index,4);
 await discover(c);c._rawHass.connection.connected=true;await discover(c);await operational(c);assert.equal(active(c)?.phase,'new_moon');
 c._rawHass.config.latitude=54;assert.equal(active(c),null);assert.equal(select(c,local,original).source,'router_fallback');
 preference(c,false);assert.equal(select(c,local,original),original);
});
test('disabled astronomy cannot be overridden by WR',async()=>{const {c}=fixture();await discover(c);preference(c,true);await new Promise(resolve=>setTimeout(resolve,0));c._config.astronomy=false;assert.equal(active(c),null);assert.equal(select(c,null,{index:-1,source:'disabled'}).source,'disabled');});

test('3.9.8: WR is the default moon source, an explicit off is kept, no router keeps the integration value',async()=>{
 const store=new Map();globalThis.localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)};
 try{
  const a=fixture();assert.equal(enabled(a.c),true);const original={index:5,fraction:.9,source:'integration'};
  assert.equal(select(a.c,{phase:.5,fraction:1},original),original);
  await discover(a.c);await operational(a.c);await new Promise(r=>setTimeout(r,0));assert.equal(select(a.c,{phase:.5,fraction:1},original).source,'weather_router');
  preference(a.c,false);const b=fixture();assert.equal(enabled(b.c),false);
  const n=fixture(false);store.clear();await discover(n.c);assert.equal(select(n.c,{phase:.5,fraction:1},original),original);assert.equal(n.calls.length,0);
 }finally{delete globalThis.localStorage;}
});
