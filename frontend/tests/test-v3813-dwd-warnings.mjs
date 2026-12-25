import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeDwdWarnings as normalize,updateOptionalRouter as discover,updateDwdWarnings as update,dwdWarningSnapshot as snap,warningCards,dwdWarningBanner,proDiagnosticReport as report} from '../pro-diagnostics.js';
const at=Date.now(),iso=n=>new Date(at+n).toISOString();
const source={provider_id:'dwd',source_class:'warning'};
const event=(over={})=>({id:'dwd:one',hazard_type:'windstorm',headline:'Amtliche Warnung vor Sturmböen',source_semantics:'warning_authority',severity:'moderate',status:'actual',message_type:'alert',onset:iso(-60000),expires:iso(3600000),sent:iso(-120000),area_desc:'Beispielregion',description:'Originalbeschreibung <img onerror=alert(1)>',instruction:'Originalhinweis',provenance:source,...over});
const response=(events=[],over={})=>({schema:'weather_router.consumer.resolution.v1',contract_version:1,capability:'weather.warning.official',status:'ready',provenance:{mode:'aggregate',sources:[source]},resource:{type:'hazard_feed',payload:{events,source_diagnostics:[{provider_id:'dwd',capability_id:'official_weather_warnings',spatial_filter:{mode:'point',event_relevance_evidence:'runtime_event_geometry',matched_event_count:events.filter(e=>e.provenance.provider_id==='dwd').length,excluded_missing_geometry:0,authority_coverage_status:'municipality_coverage_proven',zero_matches_mean:'no_active_matching_warning_not_outside_coverage'}}]}},freshness:{stale:null},routing:{degraded:false},...over});
const fixture=(res=response(),installed=true)=>{let calls=[];const state={res};const c={_dwdView:true,_config:{entities:{}},isConnected:true,_rawHass:{config:{latitude:53,longitude:10,components:installed?['weather_router']:[]},connection:{connected:true},callWS:async q=>{calls.push(q);if(q.type.endsWith('/discovery'))return {schema:'weather_router.consumer.discovery.v1',contract:{supported_versions:[1]},router:{ready:true,enabled:true}};if(q.type.endsWith('/capabilities'))return {schema:'weather_router.consumer.capabilities.v1',contract_version:1,capabilities:[{id:'weather.warning.official',enabled:true,available:true,resource_types:['hazard_feed'],spatial_contexts:['point'],time_modes:['latest']}]};if(state.res instanceof Error)throw state.res;return state.res;}}};return {c,calls,state};};
test('real aggregate DWD point evidence retained; other providers not DWD; HTML escaped',()=>{
 const r=normalize(response([event(),event({id:'nws:x',provenance:{provider_id:'nws',source_class:'warning'}})]));assert.equal(r.items.length,1);assert.equal(r.incomplete,false);assert.equal(r.items[0].severity,'moderate');
 const html=warningCards({items:r.items.map(x=>({...x,period:'active'}))});assert.match(html,/&lt;img onerror=alert\(1\)&gt;/);assert.doesNotMatch(html,/<img onerror/);assert.match(html,/Originalhinweis/);assert.match(html,/Deutscher Wetterdienst/);assert.match(dwdWarningBanner(),/hidden/);
});
test('zero matches only with exact source and point evidence; degraded, missing geometry and malformed events never all-clear',()=>{
 const x=response();assert.equal(normalize(x).no_matches,true);assert.equal(normalize(x).incomplete,false);
 x.resource.payload.source_diagnostics[0].spatial_filter.excluded_missing_geometry=1;assert.equal(normalize(x).incomplete,true);
 const noSource=response();noSource.provenance={mode:'aggregate',sources:[{provider_id:'nws',source_class:'warning'}]};assert.throws(()=>normalize(noSource),e=>e.code==='dwd_source_not_confirmed');
 const global=response();global.resource.payload.source_diagnostics[0].spatial_filter.mode='global';assert.throws(()=>normalize(global),e=>e.code==='point_evidence_missing');
 const bad=response([event({status:'test'}),event({id:'cancel',message_type:'cancel'})]);assert.equal(normalize(bad).items.length,0);assert.equal(normalize(bad).incomplete,true);
 const degraded=response();degraded.routing.degraded=true;assert.equal(normalize(degraded).incomplete,true);
});
test('automatic ready catalog only; absent router zero requests; bounded refresh and location change',async()=>{
 const a=fixture(response(),false);await discover(a.c);await update(a.c);assert.equal(a.calls.length,0);assert.equal(snap(a.c).status,'optional');
 const b=fixture();await discover(b.c);await Promise.all([update(b.c),update(b.c),update(b.c)]);assert.equal(b.calls.length,3);assert.equal(snap(b.c).status,'no_matching_warnings');assert.equal(b.calls[2].context.type,'point');assert.deepEqual(b.calls[2].requirements,{resource_types:['hazard_feed'],source_classes:['warning']});
 await update(b.c);assert.equal(b.calls.length,3);b.c._rawHass.config.latitude=54;assert.equal(snap(b.c).items.length,0);assert.equal(snap(b.c).status,'not_checked');await update(b.c);assert.equal(b.calls.length,4);
});
test('upcoming / active / expired / unspecified periods, no false active count; after stale time or transport loss retained data explicitly stale',async()=>{
 const {c}=fixture(response([event(),event({id:'future',onset:iso(60000)}),event({id:'expired',expires:iso(-1000)}),event({id:'unknown',onset:null,expires:null})]));await discover(c);await update(c);const w=snap(c,at);assert.equal(w.count,1);assert.deepEqual(new Set(w.items.map(x=>x.period)),new Set(['active','upcoming','expired','unknown']));assert.equal(snap(c,Date.now()+301000).status,'stale');c._rawHass.connection.connected=false;await discover(c);assert.equal(snap(c).status,'stale');assert.equal(snap(c).items.length,4);
 const j=JSON.stringify(report(c));for(const privateField of ['Beispielregion','Originalbeschreibung','Originalhinweis','dwd:one','latitude'])assert.ok(!j.includes(privateField));assert.equal(report(c).weather_router.official_warnings.count,1);
});
test('after previously empty response a failed refresh cannot remain zero-warning success',async()=>{
 const f=fixture();await discover(f.c);await update(f.c);assert.equal(snap(f.c).status,'no_matching_warnings');f.state.res=Object.assign(new Error('secret'),{code:'timeout'});await update(f.c,{now:Date.now()+301000});assert.equal(snap(f.c).status,'stale');assert.equal(snap(f.c).error,'timeout');
});

test('degraded aggregate retains verified point and DWD evidence without implying missing location',()=>{
 const x=response();x.routing.degraded=true;x.resource.payload.source_count=1;x.routing.candidate_count=2;x.resource.payload.source_diagnostics[0].spatial_filter.authority_coverage_status='unknown';
 const r=normalize(x);assert.equal(r.incomplete,true);assert.equal(r.evidence.location_valid,true);assert.equal(r.evidence.point_match,true);assert.equal(r.evidence.authority_coverage_status,'unknown');assert.deepEqual(r.evidence.reasons,['aggregate_degraded','zero_matches_not_confirmed']);
});
