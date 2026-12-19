import test from 'node:test';
import assert from 'node:assert/strict';
import {proDiagnosticProbe as probe,proDiagnosticReport as report,stopProDiagnosticProfile as stop,diagnosticProcessView as view} from '../pro-diagnostics.js';
const discovery={schema:'weather_router.consumer.discovery.v1',contract:{supported_versions:[1]},router:{ready:true,enabled:true,integration_version:'1.0.5.5',status:'ready'}};
const rows=[{id:'weather.warning.official',enabled:true,available:true,resource_types:['hazard_feed'],spatial_contexts:['point'],time_modes:['latest']}];
const catalog={schema:'weather_router.consumer.capabilities.v1',contract_version:1,capabilities:rows};
const dwd={schema:'weather_router.dwd_category_health.v1',source:'weather_router',groups:[{products:[{id:'official_warnings',status:'no_active_warning',reason:'no_active_warning',selected:true,supported:true}]}]};
function fixture(intercept){
 const calls=[];const c={frontendVersion:'3.8.28 DEV',_rawHass:{config:{latitude:53,longitude:10},callWS:async q=>{
  calls.push(q);const o=await intercept?.(q);if(o!==undefined)return o;
  if(q.type.endsWith('/discovery'))return discovery;if(q.type.endsWith('/capabilities'))return catalog;
  if(q.type==='weather_router/dwd_category_status')return dwd;
  if(q.type.endsWith('/moon'))return {schema:'weather_router.moon.v1',status:'ready',timestamp_utc:q.timestamp_utc,phase:'new_moon',phase_angle_deg:0,illumination_percent:0};
  return {schema:'weather_router.consumer.resolution.v1',contract_version:1,capability:q.capability,status:'ready',resource:{type:'hazard_feed',payload:{events:[]}}};
 }}};
 return {c,calls};
}
test('real in-flight progress remains zero while awaiting discovery; elapsed time advances independently',async()=>{
 let release;const gate=new Promise(resolve=>release=resolve);
 const {c}=fixture(q=>q.type.endsWith('/discovery')?gate:undefined);const p=probe(c,'discover');
 await Promise.resolve();
 let x=report(c).diagnostic_process;
 assert.equal(x.running,true);assert.equal(x.total,2);assert.equal(x.completed,0);assert.equal(x.current.kind,'discovery');assert.equal(x.current.timeout_ms,15000);
 let v=view(x,Date.parse(x.current.started_at)+7000);
 assert.equal(v.completed,0);assert.match(v.clock,/Abruf 7\/15 s/);assert.match(v.label,/Verbindung/);assert.equal(v.showStop,true);
 release(discovery);assert.equal(await p,true);
 x=report(c).diagnostic_process;assert.equal(x.running,false);assert.equal(x.completed,2);assert.equal(x.outcome,'completed');assert.equal(x.current,null);assert.equal(view(x).showStop,false);
});
test('full profile counts actual skips, requests and follow-up status exactly, no fake percentage',async()=>{
 const {c,calls}=fixture();assert.equal(await probe(c,'profile'),false);const p=report(c).diagnostic_process;
 assert.equal(p.total,29);assert.equal(p.completed,29);assert.equal(p.skipped,24);assert.equal(p.errors,0);assert.equal(p.outcome,'completed_with_notes');assert.equal(calls.length,5);
});
test('stop while discovery waits prevents catalog request and keeps partial progress',async()=>{
 let release;const gate=new Promise(resolve=>release=resolve);
 const {c,calls}=fixture(q=>q.type.endsWith('/discovery')?gate:undefined);
 const p=probe(c,'discover');await Promise.resolve();stop(c);assert.match(view(report(c).diagnostic_process,Date.now(),true).label,/Beenden nach Abruf/);
 release(discovery);assert.equal(await p,false);const x=report(c).diagnostic_process;assert.equal(x.outcome,'cancelled');assert.equal(x.completed,1);assert.equal(x.total,2);assert.equal(calls.length,1);
});
test('status-only is explicitly labelled and is not a full profile',async()=>{
 const {c}=fixture();assert.equal(report(c).diagnostic_process,null);assert.equal(view(null).label,'Noch keine Prüfung gestartet');
 await probe(c,'services');const x=report(c).diagnostic_process;assert.equal(x.label,'Dienststatus lesen');assert.equal(x.completed,1);assert.equal(x.total,1);assert.equal(report(c).weather_router.weather_station_profile,null);
});
test('timeout stops with actual completed count, error and explicit timeout outcome',async()=>{
 const {c,calls}=fixture(q=>{if(q.type.endsWith('/discovery'))throw {code:'timeout'}});
 await probe(c,'profile');const x=report(c).diagnostic_process;
 assert.equal(x.outcome,'timeout');assert.equal(x.completed,1);assert.equal(x.total,29);assert.equal(x.errors,1);assert.equal(calls.length,1);
});
