import test from 'node:test';
import assert from 'node:assert/strict';
import {updateOptionalRouter as update,stopOptionalRouter as detach,proDiagnosticReport as report,proDiagnosticProbe as probe,refreshDwdReference as reference,dwdReferenceFields as fields,dwdReferenceSnapshot as snapshot} from '../pro-diagnostics.js';
const discovery=(enabled=true)=>({schema:'weather_router.consumer.discovery.v1',contract:{supported_versions:[1]},router:{ready:true,enabled,integration_version:'1.0.5.6',status:'ready'}});
const catalog=(ids=fields.map(f=>f.id))=>({schema:'weather_router.consumer.capabilities.v1',contract_version:1,capabilities:ids.map(id=>({id,enabled:true,available:true,resource_types:['value'],spatial_contexts:['point'],time_modes:['latest']}))});
function fixture(components=[]){
 const calls=[],api=[],state={components,fail:null,ids:[fields[0].id],enabled:true};
 const c={frontendVersion:'3.8.15 DEV',_weatherEngine:'classic',_config:{entities:{temperature:'sensor.local'},aie:{entity:'sensor.local_aie'}},
 _rawHass:{connection:{connected:true},config:{components,latitude:53,longitude:10,version:'2026.12.2'},states:{'sensor.local':{state:'4'},'sensor.local_aie':{state:'calm',attributes:{kommunikation:'online',kommunikationsalter:0,messwerte:{input_valid:1,input_expected:1}}}},callWS:async q=>{
  calls.push(q);if(state.fail)throw {code:state.fail};
  if(q.type.endsWith('/discovery'))return discovery(state.enabled);
  if(q.type.endsWith('/capabilities'))return catalog(state.ids);
  const field=fields.find(f=>f.id===q.capability);
  return {schema:'weather_router.consumer.resolution.v1',contract_version:1,capability:q.capability,status:'ready',provenance:{provider_id:'dwd',source_class:'station'},resource:{type:'value',payload:{values:{[q.capability]:{value:3,unit:field.units[0],data_time:'2026-12-16T18:00:00Z'}}}},freshness:{stale:false}};
 },callApi:async (...q)=>{api.push(q);return [[{state:'4'}],[{state:'calm'}]];}}};
 return {c,calls,api,state};
}
const status=c=>report(c).weather_router.availability.status;
test('known absence: zero WR requests, neutral full diagnosis, local history and sensors continue',async()=>{
 const {c,calls,api}=fixture();const cfg=JSON.stringify(c._config);
 await update(c,{now:1});await update(c,{now:500000});assert.equal(status(c),'not_installed');assert.equal(calls.length,0);
 await probe(c,'overall:full');const r=report(c);assert.equal(r.diagnostic_process.completed,34);assert.equal(r.diagnostic_process.total,34);assert.equal(r.diagnostic_process.errors,0);assert.equal(r.diagnostic_process.notes,0);assert.equal(r.diagnostic_process.outcome,'completed');assert.equal(r.overall_diagnosis.steps.find(x=>x.id==='sensors').status,'ready');
 for(const id of ['connection','profile','moon','dwd'])assert.equal(r.overall_diagnosis.steps.find(x=>x.id===id).status,'not_applicable');
 assert.equal(api.length,1);assert.equal(calls.length,0);assert.equal(await reference(c),false);assert.equal(calls.length,0);assert.equal(JSON.stringify(c._config),cfg);
});
test('late installation automatically detects exact capabilities; repeated HA updates deduplicate; only catalog-supported DWD measure requested',async()=>{
 const {c,calls}=fixture();await update(c,{now:1});c._rawHass.config.components=['weather_router'];
 await Promise.all([update(c,{now:2}),update(c,{now:3}),update(c,{now:4})]);assert.equal(status(c),'ready');assert.equal(calls.length,2);
 await update(c,{now:1000});assert.equal(calls.length,2);
 await reference(c);assert.equal(calls.length,3);assert.equal(calls[2].capability,fields[0].id);assert.equal(snapshot(c).rows.filter(r=>r.status==='ready').length,1);assert.equal(snapshot(c).rows.filter(r=>r.status==='not_applicable').length,8);
});
test('transport loss invalidates ready catalog and old measurements, then reconnect re-discovers',async()=>{
 const {c,calls}=fixture(['weather_router']);await update(c,{now:1});await reference(c);
 c._rawHass.connection.connected=false;await update(c,{now:2});assert.equal(status(c),'ha_disconnected');assert.equal(report(c).weather_router.capabilities.length,0);assert.equal(snapshot(c).rows[0].status,'stale');assert.equal(calls.length,3);
 c._rawHass.connection.connected=true;await update(c,{now:3});assert.equal(status(c),'ready');assert.equal(calls.length,5);assert.equal(snapshot(c).rows[0].status,'stale');
});
test('unknown component list: missing endpoint neutral, known installed timeout is unavailable, no request cascade',async()=>{
 const {c,calls,state}=fixture(undefined);delete c._rawHass.config.components;state.fail='unknown_command';await update(c,{now:1});assert.equal(status(c),'not_detected');assert.equal(calls.length,1);
 await update(c,{now:100});assert.equal(calls.length,1);
 c._rawHass.config.components=['weather_router'];state.fail='timeout';await update(c,{now:2});assert.equal(status(c),'unavailable');assert.equal(calls.length,2);
 state.fail=null;await update(c,{now:120003});assert.equal(status(c),'ready');assert.equal(calls.length,4);
});
test('disabled router is neutral; re-enable at next throttled discovery; detach discards late results',async()=>{
 const {c,state,calls}=fixture(['weather_router']);state.enabled=false;await update(c,{now:1});assert.equal(status(c),'disabled');assert.equal(calls.length,1);
 state.enabled=true;await update(c,{now:300002});assert.equal(status(c),'ready');
 const x=fixture(['weather_router']);let release; x.c._rawHass.callWS=()=>new Promise(r=>release=r);const p=update(x.c,{now:1});await Promise.resolve();await Promise.resolve();detach(x.c);release(discovery());await p;assert.notEqual(status(x.c),'ready');
});
