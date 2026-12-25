// DWD-004 · focused tests: WeatherRouter 1.0.5.7 source-local DWD warning status.
// Fixture shape follows test-v3813-dwd-warnings.mjs and the real WR deploy/dev 1.0.5.7
// aggregate (payload.source_diagnostics[].spatial_filter.official_warning_status).
import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeDwdWarnings as normalize,updateOptionalRouter as discover,updateDwdWarnings as update,dwdWarningSnapshot as snap,dwdWarningLabel as label,proDiagnosticReport as report} from '../pro-diagnostics.js';

const at=Date.now(),iso=n=>new Date(at+n).toISOString(),source={provider_id:'dwd',source_class:'warning'};
const event=(over={})=>({id:'dwd:one',hazard_type:'snow_ice',headline:'Amtliche WARNUNG vor GLÄTTE',source_semantics:'warning_authority',severity:'minor',status:'actual',message_type:'alert',onset:iso(-60000),expires:iso(3600000),sent:iso(-120000),provenance:source,...over});
// WR 1.0.5.7 point answer, aggregated with a second (non-DWD) warning provider.
function wr1057(events=[],spatial={},over={}){
 const n=events.length;
 return {schema:'weather_router.consumer.resolution.v1',contract_version:1,capability:'weather.warning.official',status:'ready',
  provenance:{mode:'aggregate',sources:[source]},
  resource:{type:'hazard_feed',payload:{events,event_count:n,source_count:1,matched_source_count:n?1:0,source_diagnostics:[{provider_id:'dwd',capability_id:'official_weather_warnings',coverage_status:'context_match',
   spatial_filter:{mode:'point',event_relevance_evidence:'runtime_event_geometry',matched_event_count:n,excluded_missing_geometry:0,
    authority_coverage_status:n?'event_match_proven':'municipality_coverage_proven',zero_matches_mean:n?null:'no_active_matching_warning_not_outside_coverage',
    official_warning_status:n?'active_warnings':'no_active_warnings',source_status:'ready',source_reason:'ok',...spatial}}]}},
  freshness:{stale:false},routing:{degraded:true,candidate_count:2},...over};
}

test('DWD-specific confirmed all-clear survives an unrelated aggregate failure',()=>{
 const r=normalize(wr1057());
 assert.equal(r.incomplete,false);assert.equal(r.no_matches,true);
 assert.equal(r.evidence.dwd_specific_complete,true);assert.equal(r.evidence.aggregate_degraded,true);
 assert.equal(r.evidence.official_warning_status,'no_active_warnings');assert.equal(r.evidence.authority_coverage_status,'municipality_coverage_proven');
 assert.deepEqual(r.evidence.reasons,[]);
});

test('confirmed active warning stays visible with a partial status and names the limitation',async()=>{
 const res=wr1057([event()],{excluded_missing_geometry:2,official_warning_status:'active_warnings'});
 const r=normalize(res);assert.equal(r.items.length,1);assert.equal(r.incomplete,true);assert.ok(r.evidence.reasons.includes('missing_geometry'));
 const c={_dwdView:true,_config:{entities:{}},isConnected:true,_rawHass:{config:{latitude:53,longitude:10,components:['weather_router']},connection:{connected:true},callWS:async q=>q.type.endsWith('/discovery')?{schema:'weather_router.consumer.discovery.v1',contract:{supported_versions:[1]},router:{ready:true,enabled:true}}:q.type.endsWith('/capabilities')?{schema:'weather_router.consumer.capabilities.v1',contract_version:1,capabilities:[{id:'weather.warning.official',enabled:true,available:true,resource_types:['hazard_feed'],spatial_contexts:['point'],time_modes:['latest']}]}:res}};
 await discover(c);await update(c);const w=snap(c);
 assert.equal(w.status,'partial');assert.equal(w.count,1);assert.equal(label(w),'1 Warnmeldung · Warnstufe offen · Gebiet nicht vollständig zuordenbar');
});

test('unknown coverage, source error and contradictions never become an all-clear',()=>{
 const unknown=normalize(wr1057([],{authority_coverage_status:'unknown',official_warning_status:'coverage_unconfirmed'}));
 assert.equal(unknown.no_matches,false);assert.equal(unknown.incomplete,true);assert.equal(unknown.evidence.reasons[0],'coverage_unconfirmed');
 assert.equal(label({status:'partial',reason:'coverage_unconfirmed',count:0}),'Gebietsabdeckung nicht bestätigt');
 const broken=normalize(wr1057([],{source_status:'source_error',source_reason:'integrity_error'}));
 assert.equal(broken.no_matches,false);assert.equal(broken.incomplete,true);assert.ok(broken.evidence.reasons.includes('source_error'));assert.ok(broken.evidence.reasons.includes('aggregate_degraded'));
 const contradiction=normalize(wr1057([],{official_warning_status:'active_warnings'}));
 assert.equal(contradiction.no_matches,false);assert.ok(contradiction.evidence.reasons.includes('status_contradiction'));
});

test('older router without new evidence keeps the conservative behaviour; stale data no all-clear',()=>{
 const old=wr1057([],{official_warning_status:undefined,source_status:undefined,source_reason:undefined,authority_coverage_status:'unknown'});
 const r=normalize(old);assert.equal(r.incomplete,true);assert.deepEqual(r.evidence.reasons,['aggregate_degraded','zero_matches_not_confirmed']);assert.equal(r.evidence.official_warning_status,null);
 const stale=normalize(wr1057([],{},{freshness:{stale:true}}));assert.equal(stale.source_stale,true);
});

test('full check evaluates the existing warning answer: transport and warning status separate, dialog not claimed, no payload text',async()=>{
 const {assessWarningResponse:assess}=await import('../pro-diagnostics.js');
 const ok=assess(wr1057());assert.equal(ok.status,'no_matching_warnings');assert.equal(ok.evidence.dwd_specific_complete,true);
 const active=assess(wr1057([event()]));assert.equal(active.status,'warnings');assert.equal(active.count,1);assert.ok(!JSON.stringify(active).includes('GLÄTTE'));
 const announced=assess(wr1057([event({onset:iso(60000)})]));assert.equal(announced.status,'announced');assert.equal(announced.count,0);assert.equal(announced.announced_count,1);
 assert.equal(assess({schema:'x'}).status,'not_assessable');
 const c={_dwdView:false,_config:{entities:{}},isConnected:true,_rawHass:{config:{latitude:53,longitude:10,components:['weather_router']},connection:{connected:true},callWS:async q=>q.type.endsWith('/discovery')?{schema:'weather_router.consumer.discovery.v1',contract:{supported_versions:[1]},router:{ready:true,enabled:true}}:{schema:'weather_router.consumer.capabilities.v1',contract_version:1,capabilities:[]}}};
 await discover(c);const w=report(c).weather_router.official_warnings;
 assert.equal(w.dialog_checked,false);assert.equal(w.full_check,null);
 const json=JSON.stringify(report(c));for(const x of ['latitude','longitude'])assert.ok(!json.includes(x));
});
