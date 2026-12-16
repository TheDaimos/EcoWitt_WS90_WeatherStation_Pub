import test from 'node:test';
import assert from 'node:assert/strict';
import {updateOptionalRouter as discover,updateDwdInstrumentReferences as update,dwdInstrumentRows as rows,dwdInstrumentSlot as slot,refreshDwdReference as manual,dwdReferenceFields as fields,proDiagnosticReport as report,toggleDwdInstruments as toggle,paintDwdInstruments as paint} from '../pro-diagnostics.js';
const at=Date.now()-50*60000,stamp=new Date(at).toISOString();
function fixture({installed=true,roles={temperature:'sensor.temp',wind_speed:'sensor.wind',humidity:'sensor.rh',pressure:'sensor.pressure',rain:'sensor.rain',illuminance:'sensor.lux'},advertised=fields.map(x=>x.id),provider='dwd',stale=false}={}){
 const calls=[],state={provider,stale};
 const c={_dwdView:true,isConnected:true,frontendVersion:'3.8.16 DEV',_config:{entities:roles,wind_unit:'km/h'},_rawHass:{connection:{connected:true},config:{components:installed?['weather_router']:[],latitude:53,longitude:10},callWS:async q=>{
  calls.push(q);
  if(q.type.endsWith('/discovery'))return {schema:'weather_router.consumer.discovery.v1',contract:{supported_versions:[1]},router:{ready:true,enabled:true}};
  if(q.type.endsWith('/capabilities'))return {schema:'weather_router.consumer.capabilities.v1',contract_version:1,capabilities:advertised.map(id=>({id,enabled:true,available:true,resource_types:['value'],spatial_contexts:['point'],time_modes:['latest']}))};
  const f=fields.find(x=>x.id===q.capability);
  return {schema:'weather_router.consumer.resolution.v1',contract_version:1,capability:f.id,status:'ready',provenance:{provider_id:state.provider,source_class:'station'},resource:{type:'value',payload:{values:{[f.id]:{value:2,unit:f.units[0],data_time:stamp,station:{station_id:'01234',distance_km:12.3}}}}},freshness:{stale:state.stale}};
 }}};
 return {c,calls,state};
}
test('without WR, no extra requests or rows; with WR only configured and advertised capabilities, local roles untouched',async()=>{
 const absent=fixture({installed:false});await discover(absent.c);await update(absent.c);assert.equal(absent.calls.length,0);assert.deepEqual(rows(absent.c,'temperature'),[]);
 const active=fixture({roles:{temperature:'sensor.temp',wind_speed:'sensor.wind'},advertised:[fields[0].id,fields[4].id]});const before=JSON.stringify(active.c._config);await discover(active.c);await update(active.c);
 assert.deepEqual(active.calls.slice(2).map(q=>q.capability),[fields[0].id,fields[4].id]);assert.equal(rows(active.c,'temperature')[0].value,2);assert.equal(rows(active.c,'wind_speed')[0].value,7.2);assert.equal(rows(active.c,'wind_speed')[0].unit,'km/h');assert.equal(JSON.stringify(active.c._config),before);
 assert.equal(rows(active.c,'wind_speed')[0].distance_km,12.3);assert.equal(rows(active.c,'wind_speed')[0].age_minutes,50);assert.equal(rows(active.c,'rain').length,0);
});
test('deduplicate background and manual refresh; one round in fifteen minutes; toggle disables display and requests',async()=>{
 const {c,calls}=fixture({roles:{temperature:'sensor.temp'}});await discover(c);await Promise.all([update(c),update(c),update(c)]);assert.equal(calls.length,3);await update(c);assert.equal(calls.length,3);
 await manual(c);assert.equal(calls.length,12);await update(c);assert.equal(calls.length,12);
 assert.equal(toggle(c),false);assert.equal(rows(c,'temperature').length,0);await update(c,{now:Date.now()+1000000});assert.equal(calls.length,12);
});
test('source mismatch rejected; loss, old timestamp and missing freshness never appear as fresh',async()=>{
 const x=fixture({provider:'open_meteo',roles:{temperature:'sensor.temp'}});await discover(x.c);await update(x.c);assert.equal(rows(x.c,'temperature').length,0);
 const y=fixture({roles:{temperature:'sensor.temp'},stale:null});await discover(y.c);await update(y.c);assert.equal(rows(y.c,'temperature')[0].status,'unconfirmed');assert.equal(rows(y.c,'temperature',at+121*60000)[0].status,'stale');
 y.c._rawHass.connection.connected=false;await discover(y.c);assert.equal(rows(y.c,'temperature')[0].status,'stale');y.c._rawHass.config.latitude=54;assert.equal(rows(y.c,'temperature').length,0);
});
test('instrument strips are distinct and hidden until data; pressure/rain/sunshine labels retain scientific semantics, JSON omits station and payload',async()=>{
 const {c}=fixture();const node={dataset:{dwdInstrument:'pressure'},innerHTML:'',hidden:true};c.shadowRoot={querySelectorAll:()=>[node],querySelector:()=>null};paint(c);assert.equal(node.hidden,true);assert.match(slot('pressure'),/hidden/);assert.equal(slot('uv_index'),'');
 await discover(c);await update(c);paint(c);assert.equal(node.hidden,false);assert.match(node.innerHTML,/DWD · Referenzmessungen/);assert.match(node.innerHTML,/Stationsdruck/);assert.match(node.innerHTML,/hPa/);assert.equal(rows(c,'rain')[0].label,'Niederschlag · 10 min');assert.equal(rows(c,'illuminance')[0].label,'Sonnenschein · 10 min');
 const json=JSON.stringify(report(c));assert.ok(!json.includes('01234'));assert.ok(!json.includes('sensor.temp'));assert.ok(!json.includes('"latitude"'));assert.equal(report(c).weather_router.instrument_references.measurements.length,9);
});

test('original WSP views do not request or show DWD; switching clone restores optional references',async()=>{
 const {c,calls}=fixture({roles:{temperature:'sensor.temp'}});c._dwdView=false;await discover(c);await update(c);assert.equal(calls.length,2);assert.deepEqual(rows(c,'temperature'),[]);
 c._dwdView=true;await update(c);assert.equal(calls.length,3);assert.equal(rows(c,'temperature')[0].value,2);
 c._dwdView=false;assert.deepEqual(rows(c,'temperature'),[]);assert.equal(report(c).weather_router.instrument_references.view_active,false);
});
