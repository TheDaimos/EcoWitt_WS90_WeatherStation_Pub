/* DEMO ONLY: synthetic provider responses, no DWD request or availability claim. */
import {updateOptionalRouter,updateDwdWarnings,openDwdWarnings,paintDwdWarnings} from '../pro-diagnostics.js?v=3.8.62';
export const WARNING_SCENARIOS=['none','local','multiple','regional','upcoming','limited','history'];
export function syntheticWarnings(mode,now=Date.now()){
 const at=n=>new Date(now+n).toISOString(),ring=[[8.7,50.05],[8.8,50.05],[8.8,50.15],[8.7,50.15],[8.7,50.05]],other=ring.map(([x,y])=>[x+0.12,y]);
 const ev=(id,event,relevance='local',level=1,over={})=>({id:'dwd:simulated-'+id,hazard_type:'snow_ice',event,headline:'SIMULIERT · Amtliche Warnung vor '+event,description:'SIMULIERTER WARNUNGSTEXT — kein aktueller DWD-Warntext.\n'+('Dieser lange Beispieltext prüft Umbruch und Scrollen im Einzelwarnungsbereich. '.repeat(22)),instruction:'SIMULIERT: Beispielhinweise für die Bedienprüfung.',source_semantics:'warning_authority',status:'actual',message_type:'alert',severity:'moderate',onset:at(-3600000),effective:at(-3600000),sent:at(-3700000),expires:at(7200000),relevance,period:'active',official_warning_level:level,official_level_basis:'CAP-DWD-2.1.14/AREA_COLOR',sender_name:'Deutscher Wetterdienst · DEMO-Simulation',area_desc:'Simuliertes Testgebiet',geometry:{type:'Polygon',coordinates:[relevance==='local'?ring:other]},distance_km:relevance==='local'?0:5,...over});
 const events=mode==='local'?[ev('ice','GLÄTTE')]:mode==='multiple'?[ev('ice','GLÄTTE'),ev('storm','STURMBÖEN','local',2),ev('regional','DAUERREGEN','regional',2)]:mode==='regional'?[ev('regional','DAUERREGEN','regional',2)]:mode==='upcoming'?[ev('future','FROST','local',1,{onset:at(3600000),period:'upcoming'})]:[];
 const local=events.filter(x=>x.relevance==='local'),limited=mode==='limited';
 const sf={assessment_version:2,mode:'point',event_relevance_evidence:'runtime_event_geometry',matched_event_count:local.length,active_event_count:local.filter(x=>x.period==='active').length,announced_event_count:local.filter(x=>x.period==='upcoming').length,excluded_missing_geometry:limited?1:0,unresolved_potentially_relevant_count:limited?1:0,proven_outside_count:5,official_id_resolved_count:5,input_event_count:events.length+5,evaluation_complete:!limited,local_evaluation_complete:!limited,output_truncated:false,authority_coverage_status:local.length?'event_match_proven':'municipality_coverage_proven',official_warning_status:local.length?'active_warnings':limited?'partial_geography':'no_active_warnings',source_status:'ready',source_fresh:true};
 return {schema:'weather_router.consumer.warning_center.v1',contract_version:1,status:'available',provider_id:'dwd',source_kind:'official_warning',events,history:mode==='history'?[ev('old','GLÄTTE','local',1,{period:'cancelled',onset:at(-7200000),expires:at(-3600000),cancelled_at:at(-3700000)})]:[],spatial_filter:sf,source_status:'ready',source_stale:false,last_success_at:at(0),history_complete:false,history_from:at(-43200000),map_complete:true};
}
export async function installWarningDemo(card,hass){
 document.body.style.display='block';const shellStyle=document.createElement('style');shellStyle.textContent='body>main{margin-inline:auto}.note{flex-wrap:wrap}#warning-demo-controls{box-sizing:border-box;width:calc(100% - 24px)}#warning-demo-controls select{max-width:100%;min-height:44px}#warning-demo-controls button{min-height:44px}';document.head.append(shellStyle);
 let mode='none',seq=0;const original=hass.callWS.bind(hass);
 const data=()=>syntheticWarnings(mode);
 hass.config={...hass.config,latitude:50.1,longitude:8.75,components:[...(hass.config.components||[]),'weather_router']};
 hass.callWS=async q=>{
  if(q.type==='weather_router/consumer/discovery')return {schema:'weather_router.consumer.discovery.v1',extensions:{warning_center:true},contract:{supported_versions:[1]},router:{ready:true,enabled:true,integration_version:'SIMULIERT'}};
  if(q.type==='weather_router/consumer/capabilities')return {schema:'weather_router.consumer.capabilities.v1',contract_version:1,capabilities:[{id:'weather.warning.official',enabled:true,available:true,resource_types:['hazard_feed'],spatial_contexts:['point'],time_modes:['latest']}]};
  if(q.type==='weather_router/consumer/warning_center'){const r=data();if(q.include_history===false)r.history=[];return r;}
  if(q.type==='weather_router/consumer/resolve'){
   const r=data();return {schema:'weather_router.consumer.resolution.v1',contract_version:1,capability:'weather.warning.official',status:'ready',provenance:{provider_id:'dwd',source_class:'warning'},resource:{type:'hazard_feed',payload:{events:r.events.filter(x=>x.relevance==='local'),spatial_filter:r.spatial_filter}},freshness:{stale:false,fetched_at:r.last_success_at}};
  }
  return original(q);
 };
 const labels={none:'Vollständig geprüft · keine Warnung',local:'Eine örtliche Warnung',multiple:'Mehrere Warnungen',regional:'Nur Umgebung',upcoming:'Angekündigt',limited:'Prüfung eingeschränkt',history:'Historische Warnung'};
 const bar=document.createElement('section');bar.id='warning-demo-controls';bar.style.cssText='max-width:1120px;margin:12px auto;padding:12px;background:#172b3b;color:#edce8f;border:1px solid #bca16c;border-radius:10px;font:14px system-ui';
 bar.innerHTML='<strong>SIMULATION · Warnungscenter · keine Live-DWD-Verfügbarkeit</strong><p>Die tatsächlichen Produktmodule laufen mit synthetischen Warnmeldungen. Die Kartenbasis benötigt Internet.</p><select aria-label="Warnungsszenario">'+WARNING_SCENARIOS.map(x=>'<option value="'+x+'">'+labels[x]+'</option>').join('')+'</select> <button data-demo-warning-open>Warnungscenter öffnen</button> <button data-demo-normal>Wetteransicht</button>';
 document.body.style.display='block';const layout=document.createElement('style');layout.textContent='body>main{margin-inline:auto}.note{flex-wrap:wrap}#warning-demo-controls{box-sizing:border-box;width:calc(100% - 24px)}#warning-demo-controls select,#warning-demo-controls button{max-width:100%;min-height:44px}';document.head.append(layout); document.body.prepend(bar);
 const select=async next=>{mode=WARNING_SCENARIOS.includes(next)?next:'none';bar.querySelector('select').value=mode;hass.config={...hass.config,latitude:50.1+(++seq)*0.000001};card._warningCenter?.destroy?.();card._closeMenu();card.hass={...hass};await updateOptionalRouter(card);await updateDwdWarnings(card,{force:true});paintDwdWarnings(card);return mode;};
 bar.querySelector('select').onchange=e=>void select(e.target.value);
 bar.querySelector('[data-demo-warning-open]').onclick=()=>openDwdWarnings(card,card._asset);
 bar.querySelector('[data-demo-normal]').onclick=()=>card._closeMenu();
 window.warningDemo={select,open:()=>openDwdWarnings(card,card._asset),card};
 await select('none');
}
