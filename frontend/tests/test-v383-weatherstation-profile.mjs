import test from 'node:test';
import assert from 'node:assert/strict';
import {proDiagnosticProbe as probe,proDiagnosticReport as report,proDiagnosticSelect as select,stopProDiagnosticProfile as stop} from '../pro-diagnostics.js';
const discovery={schema:'weather_router.consumer.discovery.v1',router:{ready:true,enabled:true,integration_version:'1.0.5.5',status:'ready'},contract:{supported_versions:[1]}};
const capability=(id,extra={})=>({id,enabled:true,available:true,resource_types:['value'],spatial_contexts:['point'],time_modes:['latest'],...extra});
const rows=[capability('weather.warning.official',{resource_types:['hazard_feed']}),capability('weather.observation.temperature'),capability('weather.observation.relative_humidity',{enabled:false}),capability('weather.point.wind_speed'),capability('weather.point.cloud_cover',{available:false}),capability('weather.lightning.observed.nearest_azimuth',{resource_types:['raster_tile']}),capability('weather.road_observation.temperature'),capability('natural_hazards.volcano.warnings')];
function fixture({handle,connected=true}={}){
 const calls=[];let active=0,peak=0;
 const c={_config:{entities:{}},_rawHass:{connected,config:{latitude:53.123456,longitude:10.123456,time_zone:'Europe/Berlin'},callWS:async q=>{
  calls.push(q);active++;peak=Math.max(peak,active);
  try{
   await Promise.resolve();
   const override=await handle?.(q);if(override!==undefined)return override;
   if(q.type.endsWith('/discovery'))return discovery;
   if(q.type==='weather_router/dwd_category_status')return {schema:'weather_router.dwd_category_health.v1',source:'weather_router',groups:[{products:[{id:'official_warnings',status:'no_active_warning',reason:'no_active_warning',selected:true,supported:true}]}]};
   if(q.type.endsWith('/capabilities'))return {schema:'weather_router.consumer.capabilities.v1',contract_version:1,capabilities:rows};
   if(q.type.endsWith('/moon'))return {schema:'weather_router.moon.v1',status:'ready',timestamp_utc:q.timestamp_utc,latitude:q.latitude,longitude:q.longitude,phase:'waning_crescent',phase_angle_deg:313,illumination_percent:15.7,moon_age_days:26,moonrise:null,moonset:{utc:'2026-12-16T15:00:00Z'},next_major_phase:{phase:'new_moon',utc:'2026-12-20T15:00:00Z'},distance_km:390000,model:'astronomy-engine/2.1.19'};
   if(q.capability==='weather.road_observation.temperature')return {schema:'weather_router.consumer.resolution.v1',contract_version:1,status:'unavailable',capability:q.capability,unavailable:{code:'temporarily_unavailable'}};
   return {schema:'weather_router.consumer.resolution.v1',contract_version:1,status:'ready',capability:q.capability,resource:{type:q.capability==='weather.warning.official'?'hazard_feed':'value',payload:{events:[],event_count:0,PRIVATE:'PRIVATE_PAYLOAD'}},provenance:{provider_id:'dwd'},freshness:{stale:q.capability==='weather.point.wind_speed',age_seconds:123}};
  }finally{active--;}
 }}};
 return {c,calls,peak:()=>peak};
}
test('only curated capabilities in profile; no auto calls, disabled/unadvertised skipped, empty warning feed successful, stale distinct',async()=>{
 const {c,calls,peak}=fixture();assert.equal(calls.length,0);await probe(c,'discover');select(c,'natural_hazards.volcano.warnings');
 await probe(c,'profile');const r=report(c).weather_router,p=r.weather_station_profile;
 assert.equal(r.selected_capability,'natural_hazards.volcano.warnings');
 assert.equal(p.checks.length,26);assert.equal(p.running,false);assert.equal(peak(),1);assert.equal(calls.at(-1).type,'weather_router/dwd_category_status');assert.equal(r.service_overview.dwd.products[0].status,'no_active_warning');
 assert.ok(!calls.some(x=>x.capability==='natural_hazards.volcano.warnings'));
 const find=k=>p.checks.find(x=>x.capability===k);
 assert.equal(find('weather.warning.official').status,'ready');assert.equal(find('weather.warning.official').event.event_count,0);
 assert.equal(find('weather.point.wind_speed').event.stale,true);
 assert.equal(find('weather.observation.relative_humidity').error_code,'disabled');
 assert.equal(find('weather.point.cloud_cover').error_code,'not_available_in_catalog');
 assert.equal(find('weather.lightning.observed.nearest_azimuth').error_code,'unsupported_context_or_resource');
 assert.equal(find('weather.observation.dew_point').error_code,'not_advertised');
 assert.equal(find('weather.road_observation.temperature').error_code,'temporarily_unavailable');
 assert.equal(find('moon').event.moon.distance_km,390000);
 const json=JSON.stringify(report(c));for(const secret of ['53.123456','10.123456','Europe/Berlin','PRIVATE_PAYLOAD'])assert.ok(!json.includes(secret));
});
test('moon group makes exactly one moon request with same UTC instant, HA location and timezone; compares local phase',async()=>{
 const {c,calls}=fixture();assert.equal(await probe(c,'profile:moon'),true);
 assert.equal(calls.length,3);const q=calls[2];assert.equal(q.type,'weather_router/consumer/moon');assert.equal(q.contract_version,1);assert.equal(q.latitude,53.123456);assert.equal(q.timezone,'Europe/Berlin');assert.ok(q.timestamp_utc.endsWith('Z'));
 const e=report(c).weather_router.weather_station_profile.checks[0].event;assert.ok(Number.isFinite(e.moon.local_illumination_percent));assert.ok(Math.abs(e.moon.phase_difference_deg)<=180);assert.equal(e.moon.moonrise_utc,null);assert.equal(e.data_time,q.timestamp_utc);
});
test('bad Moon response rejected, no synthetic success or local fallback disguised as WR',async()=>{
 const {c}=fixture({handle:q=>q.type.endsWith('/moon')?{schema:'wrong'}:undefined});assert.equal(await probe(c,'profile:moon'),false);
 const e=report(c).weather_router.weather_station_profile.checks[0].event;assert.equal(e.error_code,'contract_mismatch');assert.equal(e.moon,undefined);
});
test('stop after current request and do not send following request',async()=>{
 let c;const f=fixture({handle:q=>{if(q.capability==='weather.warning.official')stop(c);}});c=f.c;
 await probe(c,'profile');const p=report(c).weather_router.weather_station_profile;
 assert.equal(p.stop_reason,'cancelled');assert.equal(f.calls.length,3);assert.equal(p.checks[0].status,'ready');assert.equal(p.checks[1].status,'not_run');
});
test('leaving diagnosis before requests stops run; no invalid coordinates sent',async()=>{
 let f=fixture();await probe(f.c,'profile',{shouldContinue:()=>false});assert.equal(f.calls.length,2);assert.equal(report(f.c).weather_router.weather_station_profile.stop_reason,'view_closed');
 f=fixture();f.c._rawHass.config.latitude=null;await probe(f.c,'profile:moon');assert.equal(f.calls.length,2);assert.equal(report(f.c).weather_router.weather_station_profile.checks[0].error_code,'location_missing');
});
test('transport timeout stops rather than queues requests, remaining checks not started',async()=>{
 const {c,calls}=fixture({handle:q=>{if(q.capability==='weather.warning.official')throw {code:'timeout'};}});await probe(c,'profile');
 assert.equal(calls.length,3);const p=report(c).weather_router.weather_station_profile;assert.equal(p.stop_reason,'timeout');assert.equal(p.checks[0].status,'error');assert.equal(p.checks[1].status,'not_run');
});
