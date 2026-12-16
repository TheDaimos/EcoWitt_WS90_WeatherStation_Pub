import test from 'node:test';
import assert from 'node:assert/strict';
import {dwdReferenceFields as fields,normalizeDwdReference as normalize,refreshDwdReference as refresh,dwdReferenceSnapshot as snapshot,openDwdReference} from '../pro-diagnostics.js';
const at='2026-12-16T18:00:00Z';
const answer=(field)=>({schema:'weather_router.consumer.resolution.v1',contract_version:1,capability:field.id,status:'ready',provenance:{provider_id:'dwd',source_class:'station'},resource:{type:'value',payload:{values:{[field.id]:{value:0,unit:field.units[0],data_time:at,station:{station_id:'01048',distance_km:12.3},quality:'preliminary'}}}},freshness:{data_time:at,stale:null},routing:{degraded:false}});
const fixture=()=>{const calls=[];let active=0,peak=0;const c={_config:{entities:{temperature:'sensor.local'}},_rawHass:{config:{latitude:53,longitude:10},callWS:async q=>{calls.push(q);active++;peak=Math.max(active,peak);try{if(q.type.endsWith('/discovery'))return {schema:'weather_router.consumer.discovery.v1',contract:{supported_versions:[1]},router:{ready:true,enabled:true}};if(q.type.endsWith('/capabilities'))return {schema:'weather_router.consumer.capabilities.v1',contract_version:1,capabilities:fields.map(f=>({id:f.id,enabled:true,available:true,resource_types:['value'],spatial_contexts:['point'],time_modes:['latest']}))};return answer(fields.find(f=>f.id===q.capability))}finally{active--}}}};return {c,calls,peak:()=>peak}};
test('actual nine public capability IDs, zero value accepted, no invented freshness or station metadata',()=>{
 assert.equal(fields.length,9);assert.equal(new Set(fields.map(f=>f.id)).size,9);
 for(const field of fields){const r=normalize(answer(field),field);assert.equal(r.value,0);assert.equal(r.data_time,at);assert.equal(r.station,'01048');assert.equal(r.distance_km,12.3);assert.equal(r.freshness,null);}
 const f=fields[0],r=answer(f);delete r.resource.payload.values[f.id].station;assert.equal(normalize(r,f).station,null);
});
test('reject other provider and model, wrong unit, missing timestamp and null; stale is not ready',()=>{
 const f=fields[0];
 for(const edit of [r=>r.provenance.provider_id='open_meteo',r=>r.provenance.source_class='model',r=>r.resource.payload.values[f.id].unit='mm',r=>{delete r.resource.payload.values[f.id].data_time;delete r.freshness.data_time},r=>r.resource.payload.values[f.id].value=null]){const r=answer(f);edit(r);assert.throws(()=>normalize(r,f));}
 const r=answer(f);r.freshness.stale=true;assert.equal(normalize(r,f).status,'stale');r.freshness.stale=false;r.routing.degraded=true;assert.equal(normalize(r,f).status,'partial');
});
test('manual, sequential requests only; no local configuration mutation or coordinates in public snapshot',async()=>{
 const {c,calls,peak}=fixture(),before=JSON.stringify(c._config);assert.equal(calls.length,0);assert.equal(await refresh(c),true);assert.equal(calls.length,11);assert.equal(peak(),1);assert.equal(JSON.stringify(c._config),before);
 assert.equal(snapshot(c).rows.filter(r=>r.status==='ready').length,9);assert.ok(!JSON.stringify(snapshot(c)).includes('latitude'));
 c._rawHass.config.latitude=54;assert.equal(snapshot(c).rows.length,0);
});
test('closing or transport failure leaves remaining checks untouched; no retry cascade',async()=>{
 const a=fixture();await refresh(a.c,{shouldContinue:()=>a.calls.length<3});assert.equal(a.calls.length,3);assert.equal(snapshot(a.c).rows.filter(r=>r.status==='not_run').length,8);
 const b=fixture();let sent=0;b.c._rawHass.callWS=async()=>{sent++;throw {code:'timeout'}};assert.equal(await refresh(b.c),false);assert.equal(sent,1);assert.equal(snapshot(b.c).stop,'unavailable');
});
