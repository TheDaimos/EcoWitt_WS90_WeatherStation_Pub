import test from 'node:test';
import assert from 'node:assert/strict';
import {proDiagnosticProbe as probe,proDiagnosticReport as report,proDiagnosticSelect as select} from '../pro-diagnostics.js';
const sourceStatus={schema:'weather_router.dwd_category_health.v1',source:'weather_router',groups:[
 {id:'warnings',products:[{id:'official_warnings',status:'no_active_warning',reason:'no_active_warning',supported:true,selected:true,observed_at:'2026-12-16T14:00:00Z',age_seconds:40,cache_state:'fresh',cached_age_seconds:42,raw:'PRIVATE_PAYLOAD',latitude:51.234567}]},
 {id:'traffic',products:[{id:'road_condition_forecast',status:'ready',reason:'none',supported:true,selected:true},{id:'road_temperature_forecast',status:'disabled',reason:'product_disabled',supported:true,selected:false},{id:'road_surface_observation',status:'source_error',reason:'parse_error',supported:true,selected:true,cache_state:'fresh'}]},
 {id:'observations',products:[{id:'station_observations',status:'stale',reason:'data_outdated',supported:true,selected:true,age_seconds:90000,cache_state:'expired'}]},
 {id:'forecasts',products:[{id:'point_forecast',status:'not_checked',reason:'never_checked',supported:true,selected:true}]}
]};
const cap={id:'weather.point.temperature',enabled:true,available:true,resource_types:['value'],spatial_contexts:['point'],time_modes:['latest']};
function card(handler){
 const calls=[];return {frontendVersion:'3.8.5 DEV',_rawHass:{config:{latitude:51.234567,longitude:10.123456},callWS:async q=>{calls.push(q);return handler(q)}},calls};
}
test('read-only DWD status requires one request; preserves distinct source and cache states, no raw payload',async()=>{
 const c=card(()=>sourceStatus);assert.equal(report(c).weather_router.service_overview.dwd,null);assert.equal(c.calls.length,0);
 assert.equal(await probe(c,'services'),true);assert.deepEqual(c.calls,[{type:'weather_router/dwd_category_status'}]);
 const r=report(c).weather_router.service_overview,p=r.dwd.products;
 assert.equal(p.length,6);assert.equal(p.find(x=>x.id==='official_warnings').status,'no_active_warning');
 assert.equal(p.find(x=>x.id==='road_surface_observation').status,'source_error');assert.equal(p.find(x=>x.id==='road_surface_observation').cache_state,'fresh');
 assert.equal(p.find(x=>x.id==='road_temperature_forecast').status,'disabled');assert.equal(p.find(x=>x.id==='station_observations').status,'stale');assert.equal(p.find(x=>x.id==='point_forecast').status,'not_checked');
 assert.ok(!JSON.stringify(r).includes('51.234567'));assert.ok(!JSON.stringify(r).includes('PRIVATE_PAYLOAD'));assert.equal(r.dwd_status_request.status,'ok');assert.equal(r.dwd.schema,sourceStatus.schema);
});
test('failed or unsupported status endpoint is an unsuccessful query, not fabricated provider failure; no stale success snapshot',async()=>{
 let good=true;const c=card(()=>{if(good)return sourceStatus;throw {code:'unknown_command'};});await probe(c,'services');good=false;assert.equal(await probe(c,'services'),false);
 const o=report(c).weather_router.service_overview;assert.equal(o.dwd,null);assert.equal(o.dwd_status_request.error_code,'unknown_command');
});
test('missing categories are not reported, invalid rows fail rather than advertise guessed readiness',async()=>{
 const c=card(()=>({...sourceStatus,groups:[sourceStatus.groups[0]]}));await probe(c,'services');assert.equal(report(c).weather_router.service_overview.dwd.products.find(x=>x.id==='point_forecast').status,'not_reported');
 const x=card(()=>({...sourceStatus,groups:[{products:[{id:'point_forecast',status:'imaginary_success'}]}]}));assert.equal(await probe(x,'services'),false);assert.equal(report(x).weather_router.service_overview.dwd_status_request.error_code,'contract_mismatch');
});
test('only observed provider is listed; fallback never certifies DWD or a nonselected source',async()=>{
 let ready=true;const c=card(q=>{
  if(q.type.endsWith('/discovery'))return {schema:'weather_router.consumer.discovery.v1',contract:{supported_versions:[1]},router:{ready:true,enabled:true,integration_version:'1.0.5.5',status:'ready'}};
  if(q.type.endsWith('/capabilities'))return {schema:'weather_router.consumer.capabilities.v1',contract_version:1,capabilities:[cap]};
  if(q.type.endsWith('/resolve'))return ready?{schema:'weather_router.consumer.resolution.v1',contract_version:1,status:'ready',capability:cap.id,provenance:{provider_id:'open_meteo'},freshness:{stale:false,age_seconds:20},routing:{reason_code:'fallback_after_failure',degraded:true}}:{schema:'weather_router.consumer.resolution.v1',contract_version:1,status:'unavailable',capability:cap.id,unavailable:{code:'temporarily_unavailable'}};
 });
 await probe(c,'discover');select(c,cap.id);await probe(c,'resolve');
 let o=report(c).weather_router.service_overview;assert.equal(o.dwd,null);assert.equal(o.observed_providers.length,1);assert.equal(o.observed_providers[0].id,'open_meteo');assert.equal(o.observed_providers[0].evidence[0].degraded,true);
 ready=false;await probe(c,'resolve');o=report(c).weather_router.service_overview;assert.equal(o.observed_providers.length,0);
});
