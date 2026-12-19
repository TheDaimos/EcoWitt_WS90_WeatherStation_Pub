import test from 'node:test';
import assert from 'node:assert/strict';
import {proDiagnosticProbe as probe,proDiagnosticReport as report,stopProDiagnosticProfile as stop,diagnosticCockpitView as cockpit} from '../pro-diagnostics.js';
const ids=['weather.warning.official','weather.observation.temperature','weather.observation.relative_humidity','weather.observation.dew_point','weather.observation.station_pressure','weather.observation.wind_speed','weather.observation.wind_direction','weather.observation.wind_gusts','weather.observation.precipitation_10min','weather.observation.sunshine_10min','weather.point.temperature','weather.point.relative_humidity','weather.point.air_pressure','weather.point.wind_speed','weather.point.wind_gusts','weather.point.precipitation_probability','weather.point.weather_code','weather.point.cloud_cover','weather.point.uv_index','weather.nowcast.precipitation_rate','weather.lightning.observed.nearest_distance','weather.lightning.observed.nearest_azimuth','weather.observation.road_surface_condition','weather.observation.road_surface_temperature','weather.road_observation.temperature'];
const categories=['official_warnings','road_condition_forecast','road_temperature_forecast','station_observations','point_forecast','road_surface_observation'];
function fixture({intercept,history,connected=true}={}){
 let active=0,peak=0;const calls=[],api=[];
 const c={frontendVersion:'3.8.26 DEV',_weatherEngine:'living',_autoReport:{fps:30,target:30,cost:4},_config:{entities:{temperature:'sensor.private_temp',humidity:'sensor.private_rh'},aie:{entity:'sensor.private_aie'}},
 _rawHass:{connection:{connected},config:{latitude:53.123456,longitude:10.123456,time_zone:'Europe/Berlin',version:'2026.12.2'},states:{'sensor.private_temp':{state:'3'},'sensor.private_rh':{state:'unavailable'},'sensor.private_aie':{state:'calm',attributes:{kommunikation:'online',kommunikationsalter:5,messwerte:{input_valid:5,input_expected:5}}}},
 callWS:async q=>{calls.push(q);active++;peak=Math.max(active,peak);try{
 const override=await intercept?.(q);if(override!==undefined)return override;
 if(q.type.endsWith('/discovery'))return {schema:'weather_router.consumer.discovery.v1',contract:{supported_versions:[1]},router:{ready:true,enabled:true,integration_version:'1.0.5.5',status:'ready'}};
 if(q.type.endsWith('/capabilities'))return {schema:'weather_router.consumer.capabilities.v1',contract_version:1,capabilities:ids.map(id=>({id,enabled:true,available:true,resource_types:['value'],spatial_contexts:['point'],time_modes:['latest']}))};
 if(q.type.endsWith('/moon'))return {schema:'weather_router.moon.v1',status:'ready',timestamp_utc:q.timestamp_utc,phase:'waning_crescent',phase_angle_deg:313,illumination_percent:15.7};
 if(q.type==='weather_router/dwd_category_status')return {schema:'weather_router.dwd_category_health.v1',source:'weather_router',groups:[{products:categories.map(id=>({id,status:id==='official_warnings'?'no_active_warning':'ready',reason:'none',selected:true,supported:true}))}]};
 return {schema:'weather_router.consumer.resolution.v1',contract_version:1,capability:q.capability,status:'ready',provenance:{provider_id:'dwd'},freshness:{stale:false},resource:{type:'value',payload:{private:'RAW_SECRET'}}};
 }finally{active--;}},
 callApi:async (method,path)=>{api.push([method,path]);if(history)return history(method,path);return [[{state:'RAW_SECRET'}],[{state:'RAW_SECRET'}]];}}};
 return {c,calls,api,peak:()=>peak};
}
test('overall quick: one entry point checks current HA, sensors, AIE, six representative capabilities and status, bounded history, no secrets',async()=>{
 const {c,calls,api,peak}=fixture();assert.equal(report(c).overall_diagnosis,null);assert.equal(calls.length,0);
 await probe(c,'overall');const progress=report(c).diagnostic_process;assert.equal(progress.total,14);assert.equal(progress.completed,14);const o=report(c).overall_diagnosis,find=id=>o.steps.find(x=>x.id===id);
 assert.equal(o.mode,'quick');assert.equal(o.running,false);assert.equal(o.steps.length,9);assert.equal(o.scope,'current_ha_card');assert.equal(calls.length,9);assert.equal(calls.filter(q=>q.type.endsWith('/resolve')).length,5);assert.equal(calls.filter(q=>q.type.endsWith('/moon')).length,1);assert.equal(peak(),1);
 assert.equal(find('sensors').status,'partial');assert.equal(find('sensors').details.unavailable,1);assert.equal(find('aie').status,'ready');assert.equal(find('connection').status,'ready');assert.equal(find('profile').details.planned,5);assert.equal(find('dwd').details.ready,6);assert.equal(find('moon').status,'ready');assert.equal(find('performance').status,'observed');assert.equal(api.length,1);assert.equal(api[0][0],'GET');assert.ok(api[0][1].includes('minimal_response'));assert.equal(find('history').details.window_minutes,15);assert.equal(find('history').details.observations,2);
 for(const secret of ['sensor.private_','RAW_SECRET','53.123456','10.123456','Europe/Berlin'])assert.ok(!JSON.stringify(report(c)).includes(secret));
});
test('explicit full run keeps all 26 checks while quick only uses six',async()=>{
 const {c,calls}=fixture();await probe(c,'overall:full');
 const r=report(c);assert.equal(r.overall_diagnosis.mode,'full');assert.equal(r.diagnostic_process.total,34);assert.equal(r.diagnostic_process.completed,34);assert.equal(r.weather_router.weather_station_profile.checks.length,26);assert.equal(calls.filter(q=>q.type.endsWith('/resolve')).length,25);assert.equal(calls.length,29);
});
test('cockpit tracks live and finished counters for both plans without counting skipped interfaces',async()=>{
 for(const [action,interfaces,total] of [['overall',6,14],['overall:full',26,34]]){
  const {c}=fixture();
  const updates=[];
  await probe(c,action,{onUpdate:()=>{
   const r=report(c);
   if(r.overall_diagnosis?.running)updates.push(cockpit(r.overall_diagnosis,r.diagnostic_process));
  }});
  const r=report(c),v=cockpit(r.overall_diagnosis,r.diagnostic_process);
  assert.ok(updates.some(x=>x.checked>0&&x.checked<interfaces&&x.steps<total));
  assert.deepEqual([v.checked,v.interfaceTotal,v.steps,v.stepTotal,v.completed,v.total,v.percent],[interfaces,interfaces,total,total,9,9,100]);
  const skipped=structuredClone(r.overall_diagnosis);skipped.profile_checks[0].status='skipped';
  assert.equal(cockpit(skipped,r.diagnostic_process).checked,interfaces-1);
 }
});
test('overall warning status follows the verified DWD assessment while export preserves aggregation',async()=>{
 for(const [sourceStatus,expected] of [['ready','ready'],['source_error','partial']]){
  const {c}=fixture({intercept:q=>{
   if(q.capability!=='weather.warning.official')return;
   const spatial_filter={mode:'point',event_relevance_evidence:'runtime_event_geometry',matched_event_count:0,
    excluded_missing_geometry:0,authority_coverage_status:'municipality_coverage_proven',
    official_warning_status:'no_active_warnings',source_status:sourceStatus};
   return {schema:'weather_router.consumer.resolution.v1',contract_version:1,capability:q.capability,status:'ready',
    provenance:{sources:[{provider_id:'dwd',source_class:'warning'}]},freshness:{stale:false},routing:{degraded:true},
    resource:{type:'hazard_feed',payload:{events:[],source_diagnostics:[{provider_id:'dwd',capability_id:'official_weather_warnings',spatial_filter}]}}};
  }});
  await probe(c,'overall');
  const r=report(c);
  assert.equal(r.overall_diagnosis.steps.find(x=>x.id==='profile').status,expected);
  assert.equal(r.weather_router.official_warnings.full_check.evidence.aggregate_degraded,true);
  assert.equal(r.weather_router.official_warnings.full_check.evidence.source_status,sourceStatus);
 }
});
test('overall cancellation stops after current request; no additional DWD/recorder requests',async()=>{
 let c;const f=fixture({intercept:q=>{if(q.type.endsWith('/resolve'))stop(c);}});c=f.c;
 await probe(c,'overall');const o=report(c).overall_diagnosis;assert.equal(o.stop_reason,'cancelled');assert.equal(f.calls.length,3);assert.equal(f.api.length,0);assert.equal(o.steps.find(x=>x.id==='history').status,'not_run');
});
test('HA connection explicitly disconnected means no WS or REST calls; local data is not transport confirmation',async()=>{
 const {c,calls,api}=fixture({connected:false});await probe(c,'overall');const o=report(c).overall_diagnosis;assert.equal(o.steps.find(x=>x.id==='system').status,'unavailable');assert.equal(calls.length,0);assert.equal(api.length,0);
});
test('history empty or unavailable differs from transport failure; no raw result persisted',async()=>{
 const {c}=fixture({history:()=>[]});await probe(c,'overall');assert.equal(report(c).overall_diagnosis.steps.find(x=>x.id==='history').status,'unavailable');
 const f=fixture({history:()=>{throw {code:'not_found',message:'PRIVATE'};}});await probe(f.c,'overall');const e=report(f.c).overall_diagnosis.steps.find(x=>x.id==='history');assert.equal(e.status,'error');assert.equal(e.details.reason,'not_found');assert.ok(!JSON.stringify(e).includes('PRIVATE'));
});
