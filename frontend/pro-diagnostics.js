/* WeatherStation Pro · Diagnose — read-only Consumer V1, session-local. */
import {celestial} from './astronomy.js?v=3.9.2';
import {bindLunarImages,LUNAR_PLACEHOLDER} from './lunar-view.js?v=3.9.2';
import {assessSpatial,warningPeriod,officialLevel} from './warning-assessment.js?v=3.8.62';
import {hazardArtwork} from './warning-artwork.js?v=3.8.62';
import {warningHazard} from './hazards.js?v=3.8.62';
/* Curated diagnostic scope, not an assertion that the operational card already
   consumes these values. Point readings and forecasts intentionally separate. */
const profileGroups=[
 ['warnings','Amtliche Wetterwarnungen',[['weather.warning.official','Wetterwarnungen']]],
 ['observations','Messstationen · Beobachtungen',[
  ['weather.observation.temperature','Temperatur'],['weather.observation.relative_humidity','Luftfeuchte'],['weather.observation.dew_point','Taupunkt'],['weather.observation.station_pressure','Stationsdruck'],['weather.observation.wind_speed','Windgeschwindigkeit'],['weather.observation.wind_direction','Windrichtung'],['weather.observation.wind_gusts','Windböen'],['weather.observation.precipitation_10min','Niederschlag (10 min)'],['weather.observation.sunshine_10min','Sonnenscheindauer (10 min)']]],
 ['forecast','Wetter · Punktdaten & Vorhersage',[
  ['weather.point.temperature','Temperatur'],['weather.point.relative_humidity','Luftfeuchte'],['weather.point.air_pressure','Luftdruck'],['weather.point.wind_speed','Windgeschwindigkeit'],['weather.point.wind_gusts','Windböen'],['weather.point.precipitation_probability','Niederschlagswahrscheinlichkeit'],['weather.point.weather_code','Wetterzustand'],['weather.point.cloud_cover','Bewölkung'],['weather.point.uv_index','UV-Index']]],
 ['precipitation','Niederschlag & Gewitter',[
  ['weather.nowcast.precipitation_rate','Niederschlagsrate'],['weather.lightning.observed.nearest_distance','Nächster Blitz · Entfernung'],['weather.lightning.observed.nearest_azimuth','Nächster Blitz · Richtung']]],
 ['road','Straßenwetter · ergänzend',[
  ['weather.observation.road_surface_condition','Fahrbahnzustand'],['weather.observation.road_surface_temperature','Fahrbahntemperatur'],['weather.road_observation.temperature','Straßenmessstelle · Temperatur']]],
 ['moon','Mond · WeatherRouter Moon Engine',[['moon','Mondberechnung & Vergleich']]]
];
const moonPhases=['new_moon','waxing_crescent','first_quarter','waxing_gibbous','full_moon','waning_gibbous','last_quarter','waning_crescent'];
const moonNames=['Neumond','Zunehmende Sichel','Erstes Viertel','Zunehmender Mond','Vollmond','Abnehmender Mond','Letztes Viertel','Abnehmende Sichel'];
const moonName=x=>moonNames[moonPhases.indexOf(x)]||'—';
const profileDefinitions=()=>profileGroups.flatMap(([group,_,checks])=>checks.map(([capability,label])=>({group,capability,label})));
const profileTotal=profileDefinitions().length;
const profileChecks=group=>profileDefinitions().filter(x=>!group||group==='quick'&&quickCapabilities.has(x.capability)||x.group===group);
const includesDwdStatus=group=>!group||group==='quick'||['warnings','observations','forecast','road'].includes(group);
function processPlan(action){
 if(action==='overall'||action==='overall:full')return {label:action==='overall'?'Gesamtdiagnose · Kurzprüfung':'Gesamtdiagnose · Vollprüfung',total:3+2+(action==='overall'?quickCapabilities.size:profileTotal)+1+1+1};
 if(action==='discover')return {label:'Verbindung & Katalog',total:2};
 if(action==='services')return {label:'Dienststatus lesen',total:1};
 if(action==='resolve')return {label:'Einzelabfrage',total:1};
 if(action==='profile'||action.startsWith('profile:')){
  const group=action==='profile'?null:action.slice(8),checks=profileChecks(group);
  return checks.length?{label:group?(profileGroups.find(x=>x[0]===group)?.[1]||'Bereichsprüfung'):'Alle WeatherStation-Schnittstellen',total:2+checks.length+(includesDwdStatus(group)?1:0)}:null;
 }
 return null;
}
function beginProcess(s,action){
 const plan=processPlan(action);if(!plan)return;
 s.cancelProcess=false;s.process={action,label:plan.label,total:plan.total,completed:0,skipped:0,errors:0,notes:0,started_at:new Date().toISOString(),finished_at:null,running:true,outcome:null,stop_reason:null,current:null,last_step:null};
}
function beginProcessStep(s,label,deadline=null,kind=null){
 const p=s.process;if(!p?.running)return;
 p.current={label,kind,started_at:new Date().toISOString(),timeout_ms:deadline};
}
function finishProcessStep(s,status,label=null,count=1){
 const p=s.process;if(!p?.running)return;
 const n=Math.max(0,Math.min(count,p.total-p.completed));
 p.completed+=n;
 if(status==='skipped'||status==='disabled'||status==='paused')p.skipped+=n;
 else if(status==='error')p.errors+=n;
 else if(!['ok','ready','observed'].includes(status))p.notes+=n;
 p.last_step=label||p.current?.label||null;p.current=null;
}
const requestLabel=(s,kind,req)=>{
 if(kind==='discovery')return 'WeatherRouter · Verbindung';
 if(kind==='capabilities')return 'WeatherRouter · Katalog';
 if(kind==='dwd_status')return 'DWD · Dienststatus';
 if(kind==='moon')return 'Moon Engine · Vergleich';
 const d=profileDefinitions().find(x=>x.capability===req.capability);
 return d?profileGroups.find(x=>x[0]===d.group)[1]+' · '+d.label:s.catalog.find(x=>x.id===req.capability)?.name||req.capability||'Datenabruf';
};

const quickCapabilities=new Set(profileGroups.map(([,,checks])=>checks[0][0]));
/* Stable product IDs of WR's authenticated read-only DWD category status,
   not guesses based on provider-neutral capabilities or pool sizes. */
const dwdServices=[
 ['official_warnings','Amtliche DWD-Warnungen','Amtliche CAP-Warnungen. Keine aktive Warnung ist ein gültiger Zustand.'],
 ['road_condition_forecast','SWSMOS · Fahrbahnzustand','Vorhersage des Fahrbahnzustands, keine Straßenmessung.'],
 ['road_temperature_forecast','SWSMOS · Fahrbahntemperatur','Vorhersage der Fahrbahntemperatur, keine Straßenmessung.'],
 ['station_observations','CDC-Messungen','Amtliche DWD-Stationsbeobachtungen, z. B. Temperatur, Feuchte, Niederschlag und Wind.'],
 ['point_forecast','MOSMIX','Stationsbezogene DWD-Wettervorhersagen. Nicht mit dem lokalen Sensor oder einem anderen Modell gleichsetzen.'],
 ['road_surface_observation','Straßenmessstellen · GMA/BUFR','Amtliche gemessene Straßen- und Fahrbahndaten. Von SWSMOS getrennt.']
];
const serviceLabels={ready:'Bereit',no_active_warning:'Keine aktive Warnung',no_data:'Keine Daten',stale:'Veraltet',source_error:'Quellfehler',temporarily_unavailable:'Vorübergehend nicht verfügbar',not_covered:'Keine Abdeckung',disabled:'Deaktiviert',not_supported:'Nicht unterstützt',not_checked:'Noch nicht geprüft',loading:'Wird geladen',not_reported:'Nicht gemeldet',unavailable:'Nicht verfügbar',error:'Abfragefehler'};
const observedStates=new Set(['ready','no_active_warning','no_data','stale','source_error','temporarily_unavailable','not_covered','disabled','not_supported','not_checked','loading']);
const serviceReady=x=>['ready','no_active_warning'].includes(x);
const serviceFault=x=>['source_error','temporarily_unavailable','stale','error'].includes(x);
const dwdSchema='weather_router.dwd_category_health.v1';
const dwdReasons=new Set(['none','no_active_warning','empty_dataset','data_outdated','network_error','timeout','http_error','parse_error','invalid_payload','unavailable','no_coverage','router_disabled','provider_disabled','product_disabled','network_disabled','not_implemented','never_checked','loading']);

const sessions=new WeakMap(), limit=100, timeoutMs=15000;
const safeCode=x=>typeof x==='string'&&/^[a-zA-Z0-9_.:-]{1,120}$/.test(x)?x:null;
const version=x=>typeof x==='string'&&/^\d+\.\d+\.\d+(?:\.\d+)?(?:[- ](?:DEV|FINAL))?$/.test(x)?x:null;
// Own module identity is deliberately separate from the loaded card class.
const diagnosticModuleVersion='3.8.59',diagnosticModuleChannel='DEV';
function diagnosticIdentity(c){
 const actual=version(c?.frontendVersion),parts=actual?.match(/^(\d+\.\d+\.\d+(?:\.\d+)?)(?:[- ](DEV|FINAL))?$/);
 const loadedVersion=parts?.[1]??null,channel=parts?.[2]??null;
 const match=loadedVersion===null?null:loadedVersion!==diagnosticModuleVersion?false:channel===null?null:channel===diagnosticModuleChannel;
 return {version:loadedVersion,channel,frontend_version:actual,diagnostics_module_version:diagnosticModuleVersion,diagnostics_module_channel:diagnosticModuleChannel,version_match:match};
}
function diagnosticVersionLabel(c){
 const i=diagnosticIdentity(c);
 return i.version?'V'+i.version+(i.channel?' · '+i.channel:''):'Frontend-Version unbekannt';
}
function diagnosticVersionMarkup(c){
 const i=diagnosticIdentity(c);
 return '<small class="pd-header-version" data-pd-version-match="'+(i.version_match===null?'unknown':String(i.version_match))+'">'+esc(diagnosticVersionLabel(c))+(i.version_match!==true?' · Diagnose V'+esc(i.diagnostics_module_version)+' '+esc(i.diagnostics_module_channel):'')+'</small>';
}
const num=x=>typeof x==='number'&&Number.isFinite(x)?x:null;
const flag=x=>typeof x==='boolean'?x:null;
const date=x=>typeof x==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|[+-]\d\d:\d\d)$/.test(x)&&Number.isFinite(Date.parse(x))?x:null;
const esc=x=>String(x??'—').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const hass=c=>c._rawHass||c._hass;
const requestType=k=>'weather_router/consumer/'+k;
const schema=k=>k==='dwd_status'?dwdSchema:k==='moon'?'weather_router.moon.v1':'weather_router.consumer.'+(k==='resolve'?'resolution':k)+'.v1';
const statusLabel={ready:'Bereit',partial:'Auffällig',unavailable:'Nicht verfügbar',error:'Fehler',ok:'Erfolgreich',pending:'Läuft',skipped:'Nicht geprüft',not_run:'Nicht gestartet',not_applicable:'Nicht erforderlich · optional',stale:'Veraltet'};
const supported=['value','hazard_feed','event_feed'];
const session=c=>{if(!sessions.has(c))sessions.set(c,{events:[],catalog:[],router:null,availability:{status:'not_checked',reason:null,checked_at:null},autoTask:null,autoAt:0,autoKey:null,autoEpoch:0,seenRouter:false,busy:false,selection:'',preview:[],lastGood:null,lastManual:null,profile:null,dwdStatus:null,dwdAttempt:null,overall:null,process:null,cancelProcess:false,cancelOverall:false,cancelProfile:false,notice:'Noch keine Abfrage. Weather Station arbeitet auch ohne WeatherRouter.'});return sessions.get(c);};
const id=()=>globalThis.crypto?.randomUUID?.()||'wsp-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
const sourceCodes=p=>[...new Set([p?.provider_id,...(Array.isArray(p?.sources)?p.sources.map(x=>x?.provider_id):[])].map(safeCode).filter(Boolean))].slice(0,40);
function catalogRows(data){return (Array.isArray(data?.capabilities)?data.capabilities:[]).slice(0,500).filter(x=>safeCode(x?.id)).map(x=>({id:x.id,name:typeof x.name==='string'?x.name.slice(0,120):x.id,enabled:x.enabled===true,available:x.available===true,types:(Array.isArray(x.resource_types)?x.resource_types:[]).filter(t=>supported.includes(t)),contexts:(Array.isArray(x.spatial_contexts)?x.spatial_contexts:[]).filter(t=>t==='point'||t==='global'),latest:Array.isArray(x.time_modes)&&x.time_modes.includes('latest')}));}
function normalizeDwdStatus(data,at){
 if(data?.schema!==dwdSchema||data.source!=='weather_router'||!Array.isArray(data.groups))throw {code:'contract_mismatch'};
 const records=new Map();
 for(const group of data.groups.slice(0,20)){
  if(!Array.isArray(group?.products))continue;
  for(const raw of group.products.slice(0,30)){
   if(!dwdServices.some(([id])=>id===raw?.id))continue;
   if(records.has(raw.id)||!observedStates.has(raw.status))throw {code:'contract_mismatch'};
   const age=x=>num(x)!==null&&x>=0&&x<=31536000?x:null;
   records.set(raw.id,{id:raw.id,status:raw.status,reason:dwdReasons.has(raw.reason)?raw.reason:null,selected:flag(raw.selected),supported:flag(raw.supported),
    observed_at:date(raw.observed_at),age_seconds:age(raw.age_seconds),cache_state:['fresh','stale','expired','empty'].includes(raw.cache_state)?raw.cache_state:null,
    cached_age_seconds:age(raw.cached_age_seconds),cached_at:date(raw.cached_at)});
  }
 }
 if(!records.size)throw {code:'contract_mismatch'};
 return {schema:dwdSchema,received_at:at,products:dwdServices.map(([id])=>records.get(id)||{id,status:'not_reported'})};
}
function sourceOverview(s){
 // Latest resolve per capability, only actual provider provenance from successful
 // responses. A fallback/aggregate is evidence for its returned source(s) only.
 const latest=new Map();
 for(const e of s.events)if(e.kind==='resolve'&&profileDefinitions().some(x=>x.capability===e.capability))latest.set(e.capability,e);
 const providers=new Map();
 for(const e of latest.values()){
  if(e.status!=='ready')continue;
  for(const id of e.provider_ids){
   if(id==='dwd')continue; // DWD uses authoritative product telemetry below.
   if(!providers.has(id))providers.set(id,[]);
   providers.get(id).push({capability:e.capability,at:e.at,stale:e.stale,rtt_ms:e.rtt_ms,age_seconds:e.age_seconds,data_time:e.data_time,degraded:e.degraded,routing_reason:e.routing_reason});
  }
 }
 const moon=s.events.filter(e=>e.kind==='moon').at(-1)||null;
 return {dwd:s.dwdStatus?JSON.parse(JSON.stringify(s.dwdStatus)):null,dwd_status_request:s.dwdAttempt?{...s.dwdAttempt}:null,
  moon:moon?{status:moon.status,error_code:moon.error_code,at:moon.at,rtt_ms:moon.rtt_ms,data_time:moon.data_time}:null,
  observed_providers:[...providers].sort(([a],[b])=>a.localeCompare(b)).map(([id,evidence])=>({id,evidence}))};
}
const eligible=x=>x.enabled&&x.available&&x.types.length&&x.contexts.length&&x.latest;
/* DWD-006 S5 / ENTSCHEIDUNGEN §6.7: locations are addressed by ID. Today exactly one entry, `home`
   (HA server location). Further kinds (zone, phone, manual) follow later; the WR request shape is unchanged. */
export const HOME_LOCATION='home';
export function locationContext(h,id=HOME_LOCATION){if(id!==HOME_LOCATION)return null;const latitude=num(h?.config?.latitude),longitude=num(h?.config?.longitude);if(latitude===null||longitude===null||Math.abs(latitude)>90||Math.abs(longitude)>180)return null;return {id,kind:'ha_home',origin:'ha_config',latitude,longitude,timezone:typeof h?.config?.time_zone==='string'?h.config.time_zone:null};}
function ctxFor(h,row,locationId=HOME_LOCATION){if(row.contexts.includes('point')){const loc=locationContext(h,locationId);if(!loc)throw {code:'location_missing'};return {type:'point',latitude:loc.latitude,longitude:loc.longitude};}if(row.contexts.includes('global'))return {type:'global'};throw {code:'context_not_supported'};}
function preview(data){let p=data?.resource?.payload, rows=[];if(p?.values&&typeof p.values==='object'){for(let [k,v] of Object.entries(p.values).slice(0,20)){let value=typeof v==='object'&&v!==null?v.value:v;let unit=typeof v?.unit==='string'?v.unit:'';if(typeof value==='number'&&Number.isFinite(value)||typeof value==='boolean'||typeof value==='string')rows.push([k.slice(0,120),String(value).slice(0,160)+(unit?' '+unit.slice(0,30):'')]);}}if(Array.isArray(p?.events)){rows.push(['Ereignisse',String(p.events.length)]);for(let e of p.events.slice(0,10)){rows.push([typeof e?.event==='string'?e.event.slice(0,100):'Warnung',typeof e?.headline==='string'?e.headline.slice(0,220):typeof e?.severity==='string'?e.severity.slice(0,60):'—']);}}return rows;}
const newEvent=(kind,capability,context,correlation)=>({at:new Date().toISOString(),kind,capability:capability||null,context:context||null,correlation_id:correlation||null,status:'error',error_code:null,rtt_ms:null,response_json_bytes:null,provider_ids:[],source_class:null,resource_type:null,data_time:null,fetched_at:null,age_seconds:null,stale:null,event_count:null,routing_reason:null,candidate_count:null,degraded:null,fallback_available:null});
function remember(s,e){if(s.overall?.running)s.overall.wr_events.push({...e});s.events.push(e);if(s.events.length>limit)s.events.shift();if(e.status==='ok'||e.status==='ready')s.lastGood=e.at;}
function statistics(events){const result={count:events.length,successful:events.filter(x=>['ok','ready'].includes(x.status)).length,unavailable:events.filter(x=>x.status==='unavailable').length,errors:events.filter(x=>x.status==='error').length};const ms=events.filter(x=>['ok','ready','unavailable'].includes(x.status)&&Number.isFinite(x.rtt_ms)).map(x=>x.rtt_ms).sort((a,b)=>a-b);for(let [k,p] of [['p50_ms',.5],['p95_ms',.95]])result[k]=ms.length?ms[Math.ceil(ms.length*p)-1]:null;return result;}
async function call(h,req){if(typeof h?.callWS!=='function'||(h.connected===false||h.connection?.connected===false))throw {code:'ha_disconnected'};let t;try{return await Promise.race([Promise.resolve().then(()=>h.callWS(req)),new Promise((_,reject)=>{t=setTimeout(()=>reject({code:'timeout'}),timeoutMs);})]);}finally{clearTimeout(t);}}
async function execute(c,kind,req,updatePreview=true){const s=session(c),e=newEvent(kind,req.capability,req.context?.type,req.correlation_id);const start=performance.now();beginProcessStep(s,requestLabel(s,kind,req),timeoutMs,kind);try{const result=await call(hass(c),req);if(!connected(hass(c)))throw {code:'ha_disconnected'};if(routerComponent(hass(c))===false)throw {code:'unknown_command'};e.rtt_ms=Math.round((performance.now()-start)*10)/10;e.response_json_bytes=new TextEncoder().encode(JSON.stringify(result)).length;if(result?.schema!==schema(kind)||!['discovery','moon','dwd_status'].includes(kind)&&result.contract_version!==1)throw {code:'contract_mismatch'};if(kind==='discovery'){const state=acceptDiscovery(c,result);if(state!=='ready')routerAvailability(c,state,'router_not_ready');e.status='ok';}else if(kind==='capabilities'){acceptCatalog(c,result);routerAvailability(c,'ready');e.status='ok';}else if(kind==='dwd_status'){s.dwdStatus=normalizeDwdStatus(result,e.at);e.status='ok';}else if(kind==='moon'){
 e.moon=normalizeMoonComparison(result,req);e.status='ready';e.source_class='local_ephemeris';e.data_time=date(result.timestamp_utc);
 }else {if(result.capability!==req.capability||!['ready','unavailable'].includes(result.status))throw {code:'contract_mismatch'};e.status=result.status;e.error_code=safeCode(result.unavailable?.code);e.provider_ids=sourceCodes(result.provenance);e.source_class=safeCode(result.provenance?.source_class);e.resource_type=safeCode(result.resource?.type);e.data_time=date(result.freshness?.data_time);e.fetched_at=date(result.freshness?.fetched_at);e.age_seconds=num(result.freshness?.age_seconds);e.stale=flag(result.freshness?.stale);e.event_count=num(result.resource?.payload?.event_count)??(Array.isArray(result.resource?.payload?.events)?result.resource.payload.events.length:null);e.routing_reason=safeCode(result.routing?.reason_code);e.candidate_count=num(result.routing?.candidate_count);e.degraded=flag(result.routing?.degraded);e.fallback_available=flag(result.routing?.fallback_available);if(kind==='resolve'&&req.capability===warningCapability&&e.status==='ready')e.warning_assessment=assessWarningResponse(result);if(updatePreview){s.preview=e.status==='ready'?preview(result):[];s.lastManual=e;}}return e;}catch(err){e.rtt_ms=Math.round((performance.now()-start)*10)/10;e.status='error';e.error_code=safeCode(err?.code)||'websocket_error';if(kind==='discovery'){discoveryFailure(c,e.error_code);if(optionalAbsent(s))e.status='skipped';}else if(kind==='capabilities'||(e.error_code==='ha_disconnected'||kind==='resolve'&&e.error_code==='unknown_command')&&s.seenRouter)discoveryFailure(c,e.error_code);return e;}finally{finishProcessStep(s,e.status==='ready'&&e.stale===true?'stale':e.status);if(kind==='resolve'&&updatePreview)s.lastManual=e;if(kind==='dwd_status'){if(e.status!=='ok')s.dwdStatus=null;s.dwdAttempt={at:e.at,status:e.status,error_code:e.error_code,rtt_ms:e.rtt_ms};}remember(s,e);}}
function normalizeMoonComparison(result,req){
 if(result?.schema!==schema('moon'))throw {code:'contract_mismatch'};
 const phase=result.phase,illumination=num(result.illumination_percent),angle=num(result.phase_angle_deg),stamp=date(result.timestamp_utc);
 if(result.status!=='ready'||!moonPhases.includes(phase)||illumination===null||illumination<0||illumination>100||angle===null||angle<0||angle>=360||!stamp||Math.abs(Date.parse(stamp)-Date.parse(req.timestamp_utc))>1000)throw {code:'contract_mismatch'};
 const local=celestial(Date.parse(req.timestamp_utc),req.latitude,req.longitude);
 const localAngle=local.phase*360,round=x=>Math.round(x*100)/100;
 return {
  phase,illumination_percent:round(illumination),phase_angle_deg:round(angle),moon_age_days:num(result.moon_age_days),distance_km:num(result.distance_km),
  moonrise_utc:date(result.moonrise?.utc),moonset_utc:date(result.moonset?.utc),next_major_phase:moonPhases.includes(result.next_major_phase?.phase)?result.next_major_phase.phase:null,next_major_phase_utc:date(result.next_major_phase?.utc),model:typeof result.model==='string'?safeCode(result.model.replace('/','-')):null,
  local_phase:moonPhases[Math.round(local.phase*8)%8],local_illumination_percent:round(local.fraction*100),local_phase_angle_deg:round(localAngle),
  illumination_difference_pp:round(illumination-local.fraction*100),phase_difference_deg:round(((angle-localAngle+540)%360)-180)
 };
}
// Optional dependency: the existing HA configuration is a hint, not a sensor.
const routerComponent=h=>Array.isArray(h?.config?.components)?h.config.components.includes('weather_router'):null;
const optionalStatusLabels={not_checked:'Noch nicht erkannt',not_installed:'Nicht installiert · optional',not_detected:'Nicht erkannt · optional',ready:'Bereit',disabled:'Deaktiviert · optional',unavailable:'Vorübergehend nicht verfügbar',incompatible:'Consumer-Vertrag nicht kompatibel',ha_disconnected:'HA nicht verbunden'};
function routerAvailability(c,status,reason=null){
 const s=session(c);s.availability={status,reason,checked_at:new Date().toISOString()};
 if(status!=='ready'){s.catalog=[];s.selection='';s.router=status==='disabled'?s.router:null;s.dwdStatus=null;s.dwdAttempt=null;s.preview=[];s.lastManual=null;for(const row of refSession(c).rows)if(row.value!==undefined)row.status='stale';const w=warningSession(c);if(w.result)w.invalidated=true;const m=moonViewSession(c);m.result=null;m.attemptAt=null;m.epoch++;const road=roadSession(c);road.epoch++;road.rows=[];road.attemptAt=null;}
 return s.availability;
}
function discoveryFailure(c,code){
 const s=session(c),hint=routerComponent(hass(c));
 if(hint===false)return routerAvailability(c,'not_installed','component_absent');
 if(code==='unknown_command'&&!s.seenRouter&&hint!==true)return routerAvailability(c,hint===false?'not_installed':'not_detected',code);
 if(['contract_mismatch','contract_v1_unsupported'].includes(code))return routerAvailability(c,'incompatible',code);
 return routerAvailability(c,code==='ha_disconnected'?'ha_disconnected':'unavailable',code);
}
function acceptDiscovery(c,result){
 const s=session(c);if(result?.schema!==schema('discovery'))throw {code:'contract_mismatch'};
 s.seenRouter=true;
 if(!result.contract?.supported_versions?.includes(1))throw {code:'contract_v1_unsupported'};
 if(typeof result.router?.ready!=='boolean'||typeof result.router?.enabled!=='boolean')throw {code:'contract_mismatch'};
 s.router={version:version(result.router.integration_version),ready:result.router.ready,enabled:result.router.enabled,status:safeCode(result.router.status)};
 return !s.router.enabled?'disabled':!s.router.ready?'unavailable':'ready';
}
function acceptCatalog(c,result){
 const s=session(c);
 if(result?.schema!==schema('capabilities')||result.contract_version!==1||!Array.isArray(result.capabilities))throw {code:'contract_mismatch'};
 s.catalog=catalogRows(result);const allowed=s.catalog.filter(eligible);
 if(!allowed.some(x=>x.id===s.selection))s.selection=(allowed.find(x=>x.id==='weather.warning.official')||allowed[0])?.id||'';
 for(const row of refSession(c).rows)if(row.value!==undefined&&!allowed.some(x=>x.id===row.id))row.status='stale';
}
function notifyRouterView(c){
 paintDwdInstruments(c);paintDwdWarnings(c);c._paintDwdOverview?.();c._updateSky?.();c._updateAtmosphere?.();paintRouterSensorPreference(c);
 const m=c.shadowRoot?.querySelector('.menu');if(!m?.open)return;
 if(m.dataset.aieDialog==='pro-diagnostics')dynamic(c,m);else if(m.dataset.aieDialog==='dwd-reference')referenceUpdate(c,m);else if(m.dataset.aieDialog==='dwd-warnings')warningViewUpdate(c,m);else if(m.dataset.aieDialog==='moon-engine')moonViewUpdate(c,m);else if(m.dataset.aieDialog==='road-weather')roadWeatherUpdate(c,m);
}
// No interval, external request or startup await. HA updates drive a throttled
// discovery, and explicit component/connection changes bypass the cooldown.
export function updateOptionalRouter(c,{now=Date.now()}={}){
 const s=session(c),h=hass(c),hint=routerComponent(h),online=connected(h),key=String(online)+':'+String(hint);
 if(s.autoKey!==key){s.autoKey=key;s.autoAt=0;s.autoEpoch++;}
 if(!online||hint===false){
  const wanted=!online?'ha_disconnected':'not_installed';
  if(s.availability.status!==wanted){routerAvailability(c,wanted,!online?'ha_disconnected':'component_absent');notifyRouterView(c);}
  return Promise.resolve(s.availability);
 }
 if(s.autoTask)return s.autoTask;
 if(s.busy||refSession(c).running||warningSession(c).running||moonViewSession(c).running||roadSession(c).running||s.autoAt&&now-s.autoAt<(s.availability.status==='ready'||optionalAbsent(s)?300000:120000))return Promise.resolve(s.availability);
 s.autoAt=now;const epoch=s.autoEpoch;
 const current=()=>epoch===s.autoEpoch&&connected(hass(c))&&routerComponent(hass(c))!==false;
 const task=Promise.resolve().then(async()=>{
  if(!current())return s.availability;
  try{
   const result=await call(h, {type:requestType('discovery')});
   s.warningCenter=result?.extensions?.warning_center===true;
   if(!current())return s.availability;
   const state=acceptDiscovery(c,result);
   if(state!=='ready')return routerAvailability(c,state,'router_not_ready');
   const catalog=await call(h,{type:requestType('capabilities'),contract_version:1});
   if(!current())return s.availability;
   acceptCatalog(c,catalog);return routerAvailability(c,'ready');
  }catch(e){if(current())return discoveryFailure(c,safeCode(e?.code)||'websocket_error');return s.availability;}
 }).finally(()=>{if(s.autoTask===task)s.autoTask=null;notifyRouterView(c);});
 s.autoTask=task;return task;
}
/* DWD-006: read-only view of the existing router state for the PRO mode; no request. */
export function routerCapabilityState(c){const s=session(c);return {status:s.availability.status,ids:s.availability.status==='ready'?s.catalog.filter(eligible).map(x=>x.id):[]};}
// Read-only visibility of the existing single-flight discovery; no request or timer.
export function routerDiscoveryPending(c){return !!session(c).autoTask;}
export function stopOptionalRouter(c){const s=session(c);s.autoEpoch++;s.autoAt=0;s.autoKey=null;const m=moonViewSession(c);m.epoch++;m.result=null;m.attemptAt=null;}
const optionalAbsent=s=>['not_installed','not_detected','disabled'].includes(s.availability.status);
const refreshDwdStatus=c=>execute(c,'dwd_status',{type:'weather_router/dwd_category_status'},false);
async function refreshCatalog(c,reset=false,shouldContinue=()=>true){
 const s=session(c);if(!shouldContinue())return s.cancelProcess||s.cancelOverall||s.cancelProfile?'cancelled':'view_closed';s.router=null;s.catalog=[];if(routerComponent(hass(c))===false){routerAvailability(c,'not_installed','component_absent');finishProcessStep(s,'skipped','WeatherRouter · optional',2);s.notice=optionalStatusLabels[s.availability.status]+'. Lokaler Betrieb.';return 'optional_not_installed';}if(reset){s.selection='';s.preview=[];s.lastManual=null;}
 const a=await execute(c,'discovery',{type:requestType('discovery')});
 if(a.status!=='ok'){if(optionalAbsent(s)){finishProcessStep(s,'skipped','WeatherRouter · Katalog optional');s.notice=optionalStatusLabels[s.availability.status]+'. Lokaler Betrieb.';return 'optional_not_installed';}s.notice='Discovery: '+a.error_code;return a.error_code||'discovery_failed';}
 if(!shouldContinue())return s.cancelProcess||s.cancelOverall||s.cancelProfile?'cancelled':'view_closed';
 if(s.router?.ready!==true||s.router?.enabled!==true){s.notice='WeatherRouter nicht bereit oder deaktiviert.';if(optionalAbsent(s)){finishProcessStep(s,'skipped','WeatherRouter · Katalog optional');return 'optional_disabled';}return 'router_not_ready';}
 const b=await execute(c,'capabilities',{type:requestType('capabilities'),contract_version:1});
 s.notice=b.status==='ok'?'Katalog geladen: '+s.catalog.length+' Fähigkeiten.':'Katalog: '+b.error_code;
 return b.status==='ok'?null:b.error_code||'catalog_failed';
}
/* F1–F5: Prognose-/Messreihe am Standort `home` über weather_router/consumer/station_series (z. B. SWSMOS, MOSMIX). */
export async function stationSeries(c,capability,{hours=12,now=Date.now(),limit=48,locationId=HOME_LOCATION}={}){const s=session(c);if(s.availability.status!=='ready')throw {code:'router_not_ready'};const row=s.catalog.find(x=>x.id===capability);if(!row||!row.enabled||!row.available)throw {code:'not_available_in_catalog'};const loc=locationContext(hass(c),locationId);if(!loc)throw {code:'location_missing'};return call(hass(c),{type:requestType('station_series'),contract_version:1,capability,context:{type:'point',latitude:loc.latitude,longitude:loc.longitude},start:new Date(now-5*60000).toISOString(),end:new Date(now+hours*3600000).toISOString(),limit,consumer_id:'weather_station_premium'});}
/* F5: Radar-Nowcast am Standort (WR ≥ 1.0.6.2, weather_router/consumer/precipitation_nowcast). */
export async function precipitationNowcast(c,{locationId=HOME_LOCATION}={}){const s=session(c);if(s.availability.status!=='ready')throw {code:'router_not_ready'};const loc=locationContext(hass(c),locationId);if(!loc)throw {code:'location_missing'};return call(hass(c),{type:requestType('precipitation_nowcast'),contract_version:1,context:{type:'point',latitude:loc.latitude,longitude:loc.longitude},consumer_id:'weather_station_premium'});}
/* DWD-005: einzelner Abruf einer im Katalog freigegebenen Fähigkeit am Standort `home` (kein eigenes Polling hier). */
/* Zugrichtung + Vorhersage entlang der Zugbahn (WeatherRouter ab 1.0.6.5). */
export async function precipitationMotion(c,{radius=150,locationId=HOME_LOCATION}={}){const s=session(c);if(s.availability.status!=='ready')throw {code:'router_not_ready'};const loc=locationContext(hass(c),locationId);if(!loc)throw {code:'location_missing'};return call(hass(c),{type:requestType('precipitation_motion'),contract_version:1,context:{type:'point',latitude:loc.latitude,longitude:loc.longitude},radius_km:Math.max(20,Math.min(150,Math.round(radius))),consumer_id:'weather_station_premium'});}
/* Pegel (WSV PEGELONLINE über WeatherRouter ab 1.0.7.2) – nur mit Einwilligung (PRO-Option „Pegel einbeziehen“). */
export async function riverGauges(c,{radius=25,consent=false,locationId=HOME_LOCATION}={}){if(consent!==true)throw {code:'consent_required'};const s=session(c);if(s.availability.status!=='ready')throw {code:'router_not_ready'};const loc=locationContext(hass(c),locationId);if(!loc)throw {code:'location_missing'};return call(hass(c),{type:requestType('gauges'),contract_version:1,context:{type:'point',latitude:loc.latitude,longitude:loc.longitude},consent:true,radius_km:Math.max(5,Math.min(50,Math.round(radius))),max_stations:6,consumer_id:'weather_station_premium'});}
/* Stationsring: DWD-10-Minuten-Werte der nächsten Stationen im Beobachtungsraum (WeatherRouter ab 1.0.7.1). */
export async function stationRing(c,{radius=30,maxStations=6,locationId=HOME_LOCATION}={}){const s=session(c);if(s.availability.status!=='ready')throw {code:'router_not_ready'};const loc=locationContext(hass(c),locationId);if(!loc)throw {code:'location_missing'};return call(hass(c),{type:requestType('station_ring'),contract_version:1,context:{type:'point',latitude:loc.latitude,longitude:loc.longitude},radius_km:Math.max(5,Math.min(100,Math.round(radius))),max_stations:maxStations,consumer_id:'weather_station_premium'});}
/* 3.8.59: Radarbild wie GewitterRadar über resolve_mosaic (V2, bbox um den Standort). */
export function radarMosaicRequest(lat,lon,viewport,zoom=null){
 const bbox=viewport||{west:lon-1.5,south:lat-0.9,east:lon+1.5,north:lat+0.9};
 const bounds=Object.fromEntries(['west','south','east','north'].map(key=>[key,+bbox[key].toFixed(4)]));
 return {type:requestType('resolve_mosaic'),contract_version:2,capability:'weather.precipitation.layer',context:{type:'bbox',...bounds,focus:{latitude:lat,longitude:lon},...(Number.isInteger(zoom)&&zoom>=0&&zoom<=18?{tile_zoom:zoom,raster_contract:2}:{})},time:{mode:'latest_coherent',allow_older_satellite_background:false},limits:{max_layers:4,max_tile_requests:Number.isInteger(zoom)?128:48},consumer_id:'weather_station_premium'};
}
export async function resolveRadarMosaic(c,locationId=HOME_LOCATION,viewport,zoom=null){const s=session(c);if(s.availability.status!=='ready')throw {code:'router_not_ready'};const loc=locationContext(hass(c),locationId);if(!loc)throw {code:'location_missing'};return call(hass(c),radarMosaicRequest(loc.latitude,loc.longitude,viewport,zoom));}
/* Hazard-Feed einer freigegebenen Fähigkeit am Standort (z. B. Hochwasser über LHP/NINA). */
export async function resolveHazardFeed(c,capability,locationId=HOME_LOCATION){const s=session(c);if(s.availability.status!=='ready')throw {code:'router_not_ready'};const row=s.catalog.find(x=>x.id===capability);if(!row||!eligible(row)||!row.types?.includes('hazard_feed')||!row.contexts?.includes('point'))throw {code:'not_available_in_catalog'};return call(hass(c),{...resolveRequest(row,ctxFor(hass(c),row,locationId)),requirements:{resource_types:['hazard_feed']}});}
export async function resolveLatest(c,capability,locationId=HOME_LOCATION){const s=session(c);if(s.availability.status!=='ready')throw {code:'router_not_ready'};const row=s.catalog.find(x=>x.id===capability);if(!row||!eligible(row))throw {code:'not_available_in_catalog'};return call(hass(c),resolveRequest(row,ctxFor(hass(c),row,locationId)));}
const resolveRequest=(row,context)=>({type:requestType('resolve'),contract_version:1,capability:row.id,context,time:{mode:'latest'},consumer_id:'weather_station_premium',correlation_id:id()});
function moonRequest(h){
 const {latitude,longitude}=ctxFor(h,{contexts:['point']});
 const timezone=h?.config?.time_zone;
 return {type:requestType('moon'),contract_version:1,latitude,longitude,timestamp_utc:new Date().toISOString(),...(typeof timezone==='string'&&timezone?{timezone}:{})};
}
export function stopProDiagnosticProfile(c){const s=session(c);if(s.busy&&s.profile?.running)s.cancelProfile=true;if(s.overall?.running)s.cancelOverall=true;if(s.process?.running)s.cancelProcess=true;}
async function runProfile(c,group,onUpdate,shouldContinue){
 const s=session(c),checks=profileChecks(group);
 if(!checks.length)return false;
 const profile=s.profile={scope:group||'all',started_at:new Date().toISOString(),finished_at:null,running:true,stop_reason:null,checks:checks.map(x=>({...x,status:'not_run',error_code:null,event:null}))};
 if(s.overall?.running)s.overall.profile_checks=profile.checks;
 s.cancelProfile=false;
 const stopped=()=>s.cancelProcess||s.cancelProfile||s.cancelOverall||!shouldContinue();
 const reason=()=>s.cancelProcess||s.cancelProfile||s.cancelOverall?'cancelled':'view_closed';
 try{
  onUpdate();
  const fail=await refreshCatalog(c,false,()=>!stopped());
  if(fail){if(optionalAbsent(s)){for(const entry of profile.checks){entry.status='not_applicable';entry.error_code=fail;}finishProcessStep(s,'skipped','WeatherRouter · optionale Datenabfragen',checks.length+(includesDwdStatus(group)?1:0));return true;}profile.stop_reason=fail;return false;}
  for(const entry of profile.checks){
   if(stopped()){profile.stop_reason=reason();break;}
   let req,kind='resolve';const row=s.catalog.find(x=>x.id===entry.capability);
   const skip=code=>{entry.status='skipped';entry.error_code=code;finishProcessStep(s,'skipped',entry.label);};
   if(entry.capability==='moon'){
    kind='moon';try{req=moonRequest(hass(c));}catch(e){skip(safeCode(e.code)||'location_missing');}
   }else if(!row)skip('not_advertised');
   else if(!row.enabled)skip('disabled');
   else if(!row.available)skip('not_available_in_catalog');
   else if(!eligible(row))skip('unsupported_context_or_resource');
   else try{req=resolveRequest(row,ctxFor(hass(c),row));}catch(e){skip(safeCode(e.code)||'location_missing');}
   if(req){
    entry.status='pending';onUpdate();
    const e=await execute(c,kind,req,false);
    entry.status=e.status;entry.error_code=e.error_code;entry.event={...e};
    // A client-side timeout does not cancel the underlying HA request.
    // Stop instead of piling further probes onto a potentially busy backend.
    if(['timeout','ha_disconnected','unknown_command'].includes(e.error_code)){profile.stop_reason=e.error_code;break;}
   }
   onUpdate();
  }
  if(!profile.stop_reason&&stopped())profile.stop_reason=reason();
  if(!profile.stop_reason&&includesDwdStatus(group)){
   const status=await refreshDwdStatus(c);if(['timeout','ha_disconnected'].includes(status.error_code))profile.stop_reason=status.error_code;onUpdate();
  }
  return !profile.stop_reason&&profile.checks.every(x=>profileDisplayStatus(x)==='ready');
 }finally{
  profile.running=false;profile.finished_at=new Date().toISOString();s.cancelProfile=false;
  s.notice=profile.stop_reason?'Prüfung beendet: '+profile.stop_reason:'Prüfung abgeschlossen.';
 }
}
const overallStages=[
 ['system','System & Verfügbarkeit'],['sensors','Sensorik'],['aie','AIE · Zustand'],['connection','WeatherRouter · Verbindung & Katalog'],['profile','Relevante Datenabfragen'],['dwd','DWD · Produktstatus'],['moon','Moon Engine · Vergleich'],['history','Datenhistorie · Recorder-Stichprobe'],['performance','Performance & Ereignisse']
];
const overallLabels={not_applicable:'Nicht erforderlich · optional',ready:'Bereit',partial:'Teilweise / auffällig',unavailable:'Nicht verfügbar',error:'Fehler',not_run:'Nicht gestartet',pending:'Läuft',disabled:'Deaktiviert',observed:'Gemessen',skipped:'Nicht geprüft',paused:'Pausiert'};
const roleNames={temperature:'Temperatur',humidity:'Luftfeuchte',dew_point:'Taupunkt',rain:'Niederschlag',rain_rate:'Regenrate',illuminance:'Helligkeit',pressure:'Luftdruck',wind_speed:'Wind',wind_gust:'Windböen',wind_direction:'Windrichtung',uv_index:'UV-Index',voltage:'Kondensator',battery:'Batterie',signal_strength:'Empfang',availability:'Verfügbarkeit',solar_radiation:'Solarstrahlung',solar_charging:'Solarladung',lightning_distance:'Blitzentfernung',lightning_azimuth:'Blitzrichtung',lightning_counter:'Blitzzähler'};
function sensorCheck(c){
 const items=Object.entries(c._config?.entities||{}).filter(([_,id])=>typeof id==='string'&&id.trim()).slice(0,100);
 const states=c._hass?.states||hass(c)?.states||{};
 const roles=items.map(([key,id],i)=>{
  let state;try{state=typeof c._state==='function'?c._state(key):states[id];}catch{}
  const status=!state?'missing':typeof state.state!=='string'||['unknown','unavailable',''].includes(state.state)?'unavailable':'ready';
  return {role:Object.hasOwn(roleNames,key)?key:'other_role_'+(i+1),status};
 });
 return {configured:roles.length,ready:roles.filter(x=>x.status==='ready').length,missing:roles.filter(x=>x.status==='missing').length,unavailable:roles.filter(x=>x.status==='unavailable').length,roles};
}
function aieCheck(c){
 const cfg=c._config?.aie,states=c._hass?.states||hass(c)?.states||{},e=states[cfg?.entity||'sensor.wetterstation_wetterzustand'],a=e?.attributes||{};
 const enabled=cfg?.enabled!==false,paused=states['input_boolean.wsp_aie_pause']?.state==='on';
 const present=!!e,available=present&&typeof e.state==='string'&&!['unknown','unavailable',''].includes(e.state);
 const rawAge=a.kommunikationsalter,age=typeof rawAge==='number'||typeof rawAge==='string'&&rawAge.trim()!==''?Number(rawAge):NaN;
 const communication=['online','ok','delayed','offline','unknown','degraded'].includes(a.kommunikation)?a.kommunikation:null;
 const details={enabled,paused,present,available,communication,heartbeat_age_seconds:Number.isFinite(age)&&age>=0?age:null,
  input_valid:num(a.messwerte?.input_valid),input_expected:num(a.messwerte?.input_expected),backend_version:version(a.backend_version),reference_version:version(a.version)};
 return {status:!enabled?'disabled':paused?'paused':!available?'unavailable':communication==='offline'||communication==='delayed'||communication==='degraded'||details.input_valid!==null&&details.input_expected!==null&&details.input_valid<details.input_expected?'partial':'ready',details};
}
async function historyCheck(c){
 const h=hass(c),states=c._hass?.states||h?.states||{};
 if(!connected(h))return {status:'skipped',details:{reason:'ha_disconnected'}};
 if(typeof h?.callApi!=='function')return {status:'skipped',details:{reason:'history_api_unavailable'}};
 const roles=Object.entries(c._config?.entities||{}),valid=x=>typeof x==='string'&&/^([a-z0-9_]+)\.([a-z0-9_]+)$/.test(x)&&!!states[x];
 const preferred=c._config?.entities?.temperature,other=roles.find(([_,x])=>valid(x))?.[1],aie=c._config?.aie?.enabled===false?null:(c._config?.aie?.entity||'sensor.wetterstation_wetterzustand');
 const ids=[...new Set([valid(preferred)?preferred:other,aie].filter(valid))].slice(0,2);
 if(!ids.length)return {status:'skipped',details:{reason:'no_history_sources'}};
 const end=Date.now(),start=end-15*60000;let timer;const t=performance.now();
 try{
  const path='history/period/'+new Date(start).toISOString()+'?filter_entity_id='+encodeURIComponent(ids.join(','))+'&end_time='+encodeURIComponent(new Date(end).toISOString())+'&minimal_response&no_attributes&significant_changes_only';
  const result=await Promise.race([Promise.resolve().then(()=>h.callApi('GET',path)),new Promise((_,reject)=>{timer=setTimeout(()=>reject({code:'timeout'}),timeoutMs);})]);
  if(!Array.isArray(result)||!result.every(Array.isArray))throw {code:'contract_mismatch'};
  const series=result.filter(x=>x.length>0).length;
  return {status:series===ids.length?'ready':series?'partial':'unavailable',details:{window_minutes:15,requested_series:ids.length,available_series:series,observations:result.reduce((a,x)=>a+x.length,0),rtt_ms:Math.round((performance.now()-t)*10)/10}};
 }catch(e){return {status:'error',details:{reason:safeCode(e?.code)||'history_error',rtt_ms:Math.round((performance.now()-t)*10)/10}};}
 finally{clearTimeout(timer);}
}
async function runOverall(c,mode,onUpdate,shouldContinue){
 const s=session(c),o=s.overall={mode,scope:'current_ha_card',started_at:new Date().toISOString(),finished_at:null,running:true,stop_reason:null,steps:overallStages.map(([id,label])=>({id,label,status:'not_run',details:null})),wr_events:[]};
 s.cancelOverall=false;
 const stopped=()=>s.cancelProcess||s.cancelOverall||!shouldContinue(),reason=()=>s.cancelProcess||s.cancelOverall?'cancelled':'view_closed';
 const step=(id,status,details=null)=>{const entry=o.steps.find(x=>x.id===id);entry.status=status;entry.details=details;if(['system','sensors','aie','history','performance'].includes(id)&&status!=='pending')finishProcessStep(s,status,entry.label);onUpdate();};
 try{
  const sys=localSummary(c),identity=diagnosticIdentity(c);
  step('system',!sys.ha_connected?'unavailable':identity.version_match!==true?'partial':'ready',{...sys,version_match:identity.version_match});
  if(stopped()){o.stop_reason=reason();return false;}
  const sensor=sensorCheck(c);
  step('sensors',!sensor.configured?'skipped':sensor.ready===sensor.configured?'ready':sensor.ready?'partial':'unavailable',sensor);
  const aie=aieCheck(c);step('aie',aie.status,aie.details);
  if(stopped()){o.stop_reason=reason();return false;}
  if(sys.ha_connected){
   step('connection','pending');step('profile','pending');
   await runProfile(c,mode==='quick'?'quick':null,onUpdate,()=>!stopped());
   const p=s.profile,discovery=o.wr_events.find(x=>x.kind==='discovery'),catalog=o.wr_events.find(x=>x.kind==='capabilities');
   if(optionalAbsent(s)){for(const id of ['connection','profile','moon','dwd'])step(id,'not_applicable',{reason:s.availability.status});}
   else {
   step('connection',discovery?.status==='ok'&&catalog?.status==='ok'?'ready':discovery?.status==='error'||catalog?.status==='error'?'error':'unavailable',{router:s.router,capabilities:s.catalog.length,discovery_status:discovery?.status||null,catalog_status:catalog?.status||null});
   const checks=(p?.checks||[]).filter(x=>x.capability!=='moon');
   const count=checks.filter(x=>profileDisplayStatus(x)==='ready').length;
   const complete=checks.filter(x=>!['pending','not_run'].includes(x.status)).length;
   step('profile',count===checks.length&&checks.length?'ready':complete?'partial':'not_run',{planned:checks.length,completed:complete,ready:count,unavailable:checks.filter(x=>x.status==='unavailable'||x.status==='skipped').length,errors:checks.filter(x=>x.status==='error').length,stale:checks.filter(x=>x.event?.stale===true).length});
   const moon=p?.checks.find(x=>x.capability==='moon');
   step('moon',moon?.status==='ready'?'ready':moon?.status==='error'?'error':moon?.status==='unavailable'?'unavailable':moon?.status==='skipped'?'skipped':'not_run',moon?.event?{error_code:moon.event.error_code,rtt_ms:moon.event.rtt_ms,phase_difference_deg:moon.event.moon?.phase_difference_deg??null,illumination_difference_pp:moon.event.moon?.illumination_difference_pp??null}:null);
   const dwd=o.wr_events.find(x=>x.kind==='dwd_status'),products=dwd?.status==='ok'?s.dwdStatus?.products||[]:[];
   const available=products.filter(x=>serviceReady(x.status)).length;
   step('dwd',dwd?.status==='error'?'error':products.length?available===products.length?'ready':'partial':'not_run',{ready:available,total:products.length||dwdServices.length,source_status:products.map(x=>({...x})),error_code:dwd?.error_code||null});
   if(p?.stop_reason&&['timeout','ha_disconnected','cancelled','view_closed'].includes(p.stop_reason))o.stop_reason=p.stop_reason;
   }
  }else{
   for(const id of ['connection','profile','moon','dwd'])step(id,'skipped',{reason:'ha_disconnected'});finishProcessStep(s,'skipped','WeatherRouter · HA nicht verbunden',2+(mode==='quick'?quickCapabilities.size:profileTotal)+1);
  }
  if(stopped())o.stop_reason=reason();
  if(!o.stop_reason){step('history','pending');beginProcessStep(s,'Recorder · Historiestichprobe',timeoutMs,'history');const h=await historyCheck(c);step('history',h.status,h.details);if(stopped())o.stop_reason=reason();}
  const perf=statistics(o.wr_events),engine=['classic','living','livingplus'].includes(c._weatherEngine)?c._weatherEngine:null,report=c._autoReport||{};
  step('performance',perf.count||engine?'observed':'skipped',{...perf,renderer:engine,auto_fps:num(report.fps),auto_target_fps:num(report.target),auto_cost_ms:num(report.cost)});
  return !o.stop_reason&&o.steps.every(x=>['ready','observed','disabled','paused','not_applicable'].includes(x.status));
 }finally{
  o.running=false;o.finished_at=new Date().toISOString();o.process_completed=s.process?.completed??0;s.cancelOverall=false;s.notice=o.stop_reason?'Gesamtdiagnose beendet: '+o.stop_reason:'Gesamtdiagnose abgeschlossen.';
 }
}
export async function proDiagnosticProbe(c,action,{onUpdate=()=>{},shouldContinue=()=>true}={}){
 const s=session(c);if(s.busy||refSession(c).running||warningSession(c).running||moonViewSession(c).running||roadSession(c).running||!processPlan(action))return false;s.busy=true;s.exportJSON=null;s.notice='Abfrage läuft …';beginProcess(s,action);let result=false,reason=null;
 const proceed=()=>!s.cancelProcess&&shouldContinue();
 try{
  onUpdate();
  if(s.autoTask)await s.autoTask;
  if(action==='overall'||action==='overall:full'){result=await runOverall(c,action==='overall'?'quick':'full',onUpdate,proceed);reason=s.overall?.stop_reason;}
  else if(action==='discover'){reason=await refreshCatalog(c,true,proceed);result=!reason||optionalAbsent(s);if(optionalAbsent(s))reason=null;}
  else if(action==='services'&&(optionalAbsent(s)||routerComponent(hass(c))===false)){if(routerComponent(hass(c))===false)routerAvailability(c,'not_installed','component_absent');finishProcessStep(s,'skipped','WeatherRouter · optional');s.notice=optionalStatusLabels[s.availability.status];result=true;}
  else if(action==='services'){const e=await refreshDwdStatus(c);s.notice=e.status==='ok'?'Dienststatus abgerufen.':'Dienststatus nicht abrufbar: '+e.error_code;result=e.status==='ok';reason=e.error_code;}
  else if(action==='profile'||action.startsWith('profile:')){result=await runProfile(c,action==='profile'?null:action.slice(8),onUpdate,proceed);reason=s.profile?.stop_reason;}
  else if(action==='resolve'){
   const row=s.catalog.find(x=>x.id===s.selection&&eligible(x));
   if(!row||s.router?.ready!==true||s.router?.enabled!==true){s.notice='Zuerst einen verfügbaren Dienst auswählen.';reason='no_selection';}
   else{
    let context;try{context=ctxFor(hass(c),row);}catch(e){s.notice='HA-Standort fehlt oder ist ungültig.';reason='location_missing';}
    if(context){s.preview=[];const e=await execute(c,'resolve',resolveRequest(row,context));s.notice=(statusLabel[e.status]||e.status)+(e.error_code?': '+e.error_code:'');result=e.status==='ready';reason=e.error_code;}
   }
  }
  return result;
 }catch(e){reason=safeCode(e?.code)||'diagnostic_error';s.notice='Diagnosefehler: '+reason;return false;}
 finally{
  const p=s.process;
  if(p){
   p.running=false;p.finished_at=new Date().toISOString();p.current=null;
   p.stop_reason=s.cancelProcess?'cancelled':reason||null;
   p.outcome=p.stop_reason==='timeout'?'timeout':p.stop_reason==='cancelled'||p.stop_reason==='view_closed'?'cancelled':result&&p.completed===p.total?'completed':p.completed===p.total?'completed_with_notes':'incomplete';
  }
  s.cancelProcess=false;s.busy=false;onUpdate();
 }
}
export function proDiagnosticSelect(c,value){const s=session(c);if(!s.busy&&s.catalog.some(x=>x.id===value&&eligible(x)))s.selection=value;}
const connected=h=>typeof h?.callWS==='function'&&h.connected!==false&&h.connection?.connected!==false;
function localSummary(c){const h=hass(c),roles=Object.values(c._config?.entities||{}).filter(x=>typeof x==='string'&&x);const found=roles.filter(x=>h?.states?.[x]);return {ha_connected:connected(h),ha_version:version(h?.config?.version),configured_roles:roles.length,present_roles:found.length,unavailable_roles:found.filter(x=>['unknown','unavailable'].includes(h.states[x].state)).length};}
export function proDiagnosticReport(c){const s=session(c);return {schema:'weather_station.pro.diagnostics.v1',generated_at:new Date().toISOString(),weather_station:diagnosticIdentity(c),system:localSummary(c),diagnostic_process:s.process?JSON.parse(JSON.stringify(s.process)):null,overall_diagnosis:s.overall?JSON.parse(JSON.stringify(s.overall)):null,weather_router:{optional:true,availability:{...s.availability},official_warnings:warningDiagnostic(c),road_weather:{...roadWeatherSnapshot(c),rows:roadWeatherSnapshot(c).rows.map(({id,status,data_time,valid_at,error})=>({id,status,data_time,valid_at,error}))},moon_engine:{...moonViewSnapshot(c),preference:moonRouterEnabled(c)?'weather_router':'original',effective_source:moonRouterData(c)?'weather_router':moonRouterEnabled(c)?'local_fallback':'original'},instrument_references:{view_active:c._dwdView===true,enabled:c._dwdView===true&&dwdInstrumentsEnabled(c),measurements:dwdReferenceSnapshot(c).rows.map(r=>({id:r.id,status:r.status,data_time:r.data_time??null,unit:r.unit??null,freshness:r.freshness??null}))},contract_version:1,router:s.router,capabilities:s.catalog.map(({id,enabled,available,types,contexts,latest})=>({id,enabled,available,types,contexts,latest})),selected_capability:s.selection||null,service_overview:sourceOverview(s),weather_station_profile:s.profile?JSON.parse(JSON.stringify(s.profile)):null,last_success_at:s.lastGood,statistics:statistics(s.events),events:s.events.map(x=>({...x}))},privacy:{scope:'session_only',includes_raw_payload:false,includes_coordinates:false}};}
// One presentation-only vocabulary for every diagnostic level.
export function diagnosticStatusTone(status){
 if(['ready','ok','no_active_warning','completed'].includes(status))return 'good';
 if(['error','source_error','timeout'].includes(status))return 'error';
 if(['partial','unavailable','temporarily_unavailable','stale','no_data','not_covered','completed_with_notes','incomplete','cancelled'].includes(status))return 'warning';
 if(['observed','pending','loading','running'].includes(status))return 'info';
 return 'neutral';
}
export const diagnosticStatusColors=Object.freeze({good:'#89DCB0',warning:'#F0C66C',error:'#EF7979',info:'#8ECAF5',neutral:'#A8B7C3'});
const toneAttr=status=>' data-pd-tone="'+diagnosticStatusTone(status)+'"';
function paintStatus(n,status){
 if(!n)return;
 const tone=diagnosticStatusTone(status);
 n.dataset.pdTone=tone;
 // Explicit color wins over inherited mobile/premium menu text styling.
 n.style?.setProperty('color',diagnosticStatusColors[tone],'important');
 n.style?.setProperty('-webkit-text-fill-color',diagnosticStatusColors[tone],'important');
}
const row=(k,v,status)=>'<div class="pd-row"><span>'+esc(k)+'</span><b'+(status?toneAttr(status):'')+'>'+esc(v)+'</b></div>';
/* Two independent, non-overlapping native buttons in a shared premium header.
   The small info panel expands in flow, so it cannot clip at the dialog edges. */
const section=(asset,key,title,desc,body)=>'<section class="wspdiag-group"><div class="wspdiag-head"><button type="button" class="wspdiag-toggle me-edit" data-wspdiag-disclosure="body" aria-expanded="false" aria-controls="wspdiag-'+key+'-body"><span>'+esc(title)+'</span><img class="wspdiag-chevron" src="'+asset('system-chevron-silver')+'" alt=""></button><button type="button" class="wspdiag-info me-art" data-wspdiag-disclosure="note" aria-expanded="false" aria-controls="wspdiag-'+key+'-note" aria-label="Information: '+esc(title)+'"><img src="'+asset('info')+'" alt=""></button></div><div class="wspdiag-note" id="wspdiag-'+key+'-note" data-wspdiag-note hidden role="note">'+esc(desc)+'</div><div class="wspdiag-body" id="wspdiag-'+key+'-body" data-wspdiag-body hidden>'+body+'</div></section>';
export function bindProDiagnosticDisclosures(root){for(const b of root.querySelectorAll('[data-wspdiag-disclosure]'))b.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();const kind=b.dataset.wspdiagDisclosure,group=b.closest('.wspdiag-group');if(!group||!['body','note'].includes(kind))return;const panel=group.querySelector('[data-wspdiag-'+kind+']');if(!panel)return;const open=panel.hidden;if(kind==='note'&&open)for(const other of root.querySelectorAll('[data-wspdiag-disclosure="note"]')){if(other===b)continue;const p=other.closest('.wspdiag-group')?.querySelector('[data-wspdiag-note]');if(p)p.hidden=true;other.setAttribute('aria-expanded','false');}panel.hidden=!open;b.setAttribute('aria-expanded',String(open));});}

const fmt=(n,unit='')=>n===null||n===undefined?'—':String(n)+unit;
const yes=x=>x===true?'Ja':x===false?'Nein':'Unbekannt';
const btn=(a,t)=>'<button type="button" class="wspdiag-action me-edit" data-pro-diag="'+a+'">'+esc(t)+'</button>';
const profileDisplayStatus=e=>{
 if(e?.status!=='ready')return e?.status||'not_run';
 if(e.event?.stale===true)return 'stale';
 if(e.capability!==warningCapability)return 'ready';
 const assessment=e.event?.warning_assessment;
 if(assessment?.status==='stale')return 'stale';
 if(!['warnings','no_matching_warnings'].includes(assessment?.status))return 'partial';
 const evidence=assessment.evidence;
 return e.event?.degraded===true&&!(evidence?.dwd_specific_complete===true&&warningSourceOk.includes(evidence.source_status))?'partial':'ready';
};
const processTimers=new WeakMap();
function processMarkup(){
 return '<span class="pd-process" data-pd-process><span class="pd-process-main"><span data-pd-process-label role="status" aria-live="polite">Noch keine Prüfung gestartet</span><progress data-pd-process-bar value="0" max="1" aria-label="Abgeschlossene Prüfschritte" hidden></progress><small data-pd-process-clock aria-hidden="true"></small></span><button type="button" class="pd-process-stop" data-pro-diag="stop-process" aria-label="Nach aktuellem Prüfschritt beenden" title="Nach aktuellem Prüfschritt beenden" hidden>Stopp</button></span>';
}
export function diagnosticProcessView(p,now=Date.now(),cancelRequested=false){
 if(!p)return {label:'Noch keine Prüfung gestartet',clock:'',completed:0,total:1,showBar:false,showStop:false,status:'not_run'};
 const elapsed=Math.max(0,Math.floor(((p.finished_at?Date.parse(p.finished_at):now)-Date.parse(p.started_at))/1000));
 const time=x=>Math.floor(x/60)+':'+String(x%60).padStart(2,'0');
 const outcome={completed:'Abgeschlossen',completed_with_notes:'Abgeschlossen mit Hinweisen',incomplete:'Unvollständig',cancelled:'Beendet',timeout:'Zeitüberschreitung'}[p.outcome]||'Beendet';
 const label=p.label+' · '+p.completed+'/'+p.total+' '+(p.running?(cancelRequested?'· Beenden nach Abruf':p.current?'· '+p.current.label:'· Auswertung'):'· '+outcome);
 let clock='Laufzeit '+time(elapsed);
 if(p.running&&p.current?.timeout_ms){const waited=Math.max(0,Math.floor((now-Date.parse(p.current.started_at))/1000));clock+=' · Abruf '+waited+'/'+Math.round(p.current.timeout_ms/1000)+' s';}
 if(p.skipped)clock+=' · '+p.skipped+' übersprungen';
 if(p.errors)clock+=' · '+p.errors+' Fehler';
 if(p.notes)clock+=' · '+p.notes+' Hinweise';
 return {label,clock,completed:p.completed,total:p.total,showBar:true,showStop:p.running&&p.total>1,stopDisabled:cancelRequested,status:p.running?'running':p.errors&&p.outcome!=='cancelled'?'error':p.outcome};
}
function processUpdate(c,m){
 if(m.dataset.aieDialog!=='pro-diagnostics')return;
 const s=session(c);
 const label=m.querySelector('[data-pd-process-label]'),clock=m.querySelector('[data-pd-process-clock]'),bar=m.querySelector('[data-pd-process-bar]'),stop=m.querySelector('[data-pro-diag="stop-process"]');
 if(!label||!clock||!bar||!stop)return;
 const paint=()=>{const v=diagnosticProcessView(s.process,Date.now(),s.cancelProcess);
  if(label.textContent!==v.label)label.textContent=v.label;
  if(clock.textContent!==v.clock)clock.textContent=v.clock;
  paintStatus(label,v.status);paintStatus(clock,v.status);bar.dataset.pdTone=diagnosticStatusTone(v.status);
  bar.max=v.total;bar.value=v.completed;bar.hidden=!v.showBar;stop.hidden=!v.showStop;stop.disabled=v.stopDisabled===true;
  const elapsed=m.querySelector('[data-pd-cockpit-time]');
  if(elapsed&&s.overall?.running)elapsed.textContent=diagnosticCockpitView(s.overall,s.process).duration+' s';
 };
 paint();
 const prev=processTimers.get(c);
 if(prev&&(prev.menu!==m||prev.label!==label||!s.process?.running||!m.open)){clearInterval(prev.timer);processTimers.delete(c);}
 if(s.process?.running&&m.open&&!processTimers.has(c)){
  const timer=setInterval(()=>{
   if(!m.open||m.dataset.aieDialog!=='pro-diagnostics'||c.shadowRoot?.querySelector('.menu')!==m||!s.process?.running){clearInterval(timer);processTimers.delete(c);return;}
   paint();
  },500);
  processTimers.set(c,{menu:m,label,timer});
 }
}
const overallDescriptions={
 system:'HA-Verbindung, tatsächlich geladene Versionen und Versionsabgleich.',
 sensors:'Zugeordnete lokale Sensorrollen und ihre Verfügbarkeit in Home Assistant.',
 aie:'Kommunikationszustand und Vollständigkeit der Eingänge der Atmospheric Intelligence Engine.',
 connection:'Lesende Prüfung von WeatherRouter-Verbindung, Consumer-Vertrag und Fähigkeitenkatalog.',
 profile:'Fachliche Live-Abfragen des gewählten Prüfprofils. Eine erfolgreiche Antwort bestätigt die tatsächlich gemeldete Quelle, nicht sämtliche Provider.',
 dwd:'Produktstatus aus WeatherRouter zum Zeitpunkt dieser Gesamtdiagnose; kein zusätzlicher Download.',
 moon:'Vergleich der WeatherRouter-Mondberechnung mit der lokalen WeatherStation-Berechnung.',
 history:'Lesende Recorder-Stichprobe: bis zu zwei Reihen aus den letzten 15 Minuten.',
 performance:'Gemessene WS-Roundtrips und vorhandene Renderer-Telemetrie; keine geschätzte Bandbreite oder CPU-Last.'
};
const overallGroupDescriptions={
 warnings:'Amtliche Wetterwarnungen; eine leere Warnliste kann ein gültiges Ergebnis sein.',
 observations:'Tatsächliche Stationsmessungen, getrennt von Modellvorhersagen.',
 forecast:'Standortbezogene Wetterwerte und Vorhersageprodukte.',
 precipitation:'Niederschlagsrate und Blitzbeobachtungen.',
 road:'Ergänzende Straßenwetterprognosen und Messwerte.'
};
const overallCapabilityKey=(group,i)=>'overall-cap-'+group+'-'+i;
export function overallResultMarkup(asset){
 const profile=profileGroups.filter(([key])=>key!=='moon').map(([key,label,defs])=>
  serviceNode(asset,'overall-group-'+key,label,overallGroupDescriptions[key],
   defs.map(([capability,name],i)=>serviceNode(asset,overallCapabilityKey(key,i),name,'Fachliche Schnittstelle: '+capability+'. Quelle, Fehlercode und gemessene Antwortzeit aus diesem Prüflauf.','<div data-pd-overall-detail="'+overallCapabilityKey(key,i)+'"></div>')).join(''))).join('');
 const dwd=dwdServices.map(([key,label,desc])=>serviceNode(asset,'overall-dwd-'+key,label,desc,'<div data-pd-overall-detail="overall-dwd-'+key+'"></div>')).join('');
 return overallStages.map(([id,label])=>serviceNode(asset,'overall-'+id,label,overallDescriptions[id],
  '<div data-pd-overall-detail="overall-'+id+'"></div>'+(id==='profile'?profile:id==='dwd'?dwd:''))).join('');
}
function overallMarkup(asset){
 return '<div class="wspdiag-body pd-overall">'+
  '<div data-pd-overall-summary></div><div data-pd-overall-alerts></div>'+
  '<details class="pd-profile-group" data-pd-overall-results><summary><span>Prüfergebnisse im Detail</span><img class="wspdiag-chevron" src="'+asset('system-chevron-silver')+'" alt=""></summary><div data-pd-overall-steps>'+overallResultMarkup(asset)+'</div></details>'+
  '<div class="pd-pair">'+cockpitButton('overall','Kurzprüfung','bolt')+cockpitButton('overall:full','Vollprüfung','shield')+'</div>'+
  btn('stop-overall','Gesamtdiagnose beenden')+exportMarkup(true)+'</div>';
}

const cockpitIcons={
 ready:'<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
 observed:'<rect x="4" y="4" width="16" height="16" rx="3"/><path d="m6 15 4-5 4 4 4-5"/>',
 warning:'<path d="m10.5 4-8 14a1 1 0 0 0 1 1.5h17a1 1 0 0 0 1-1.5l-8-14a1.7 1.7 0 0 0-3 0Z"/><path d="M12 9v4m0 3h.01"/>',
 error:'<circle cx="12" cy="12" r="9"/><path d="m9 9 6 6m0-6-6 6"/>',
 clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l-3 2"/>',
 bolt:'<path d="m13 2-8 12h6l-1 8 9-12h-6z"/>',
 shield:'<path d="m12 3 8 3v6c0 4-4 7-8 9-4-2-8-5-8-9V6z"/><path d="m9 12 2 2 4-5"/>',
 download:'<path d="M12 3v12m-4-4 4 4 4-4M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"/>',
 copy:'<rect x="5" y="5" width="14" height="16" rx="2"/><rect x="9" y="3" width="6" height="4" rx="1"/>'
};
const cockpitIcon=name=>'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+cockpitIcons[name]+'</svg>';
const exportButtonStyles={
 download:'background:#244964!important;border-color:#83B5D8!important;color:#ecf6ff!important',
 copy:'background:#504229!important;border-color:#D1B478!important;color:#fff4db!important'
};
const cockpitButton=(action,label,icon)=>'<button type="button" class="pd-cockpit-action" data-pro-diag="'+action+'"'+
 (exportButtonStyles[icon]?' style="'+exportButtonStyles[icon]+'"':'')+'>'+cockpitIcon(icon)+'<span>'+label+'</span></button>';
function exportMarkup(overall){
 const prefix=overall?'overall-':'';
 return '<section class="pd-json" '+(overall?'data-pd-overall-actions hidden':'')+'><span>Diagnosereport · JSON</span><div class="pd-pair">'+
 cockpitButton(prefix+'download','JSON herunterladen','download')+cockpitButton(prefix+'copy','JSON kopieren','copy')+
 '</div><div '+(overall?'data-pd-overall-export':'data-pd-export')+' class="pd-export-feedback" role="status" aria-live="polite"></div></section>';
}
const cockpitStates=[['ready','Bereit','#89DCB0'],['observed','Gemessen','#8ECAF5'],['warning','Auffällig','#F0C66C'],['error','Fehler','#EF7979']];
const problemStates=['partial','unavailable','error'];
const pendingStates=['pending','not_run'];
export function diagnosticCockpitView(overall,process,now=Date.now()){
 const stages=overall?.steps||[];
 const counts={ready:0,observed:0,warning:0,error:0};
 for(const {status} of stages){
  if(status==='error')counts.error++;
  else if(problemStates.includes(status))counts.warning++;
  else if(status==='ready'||status==='observed')counts[status]++;
 }
 const completed=stages.filter(x=>!pendingStates.includes(x.status)).length;
 const total=stages.length||overallStages.length;
 const mode=overall?.mode==='quick'?'Kurzprüfung':overall?'Vollprüfung':'Gesamtdiagnose';
 const status=!overall?'Noch keine Prüfung gestartet':overall.running?'Prüfung läuft':overall.stop_reason==='timeout'?'Zeitüberschreitung':overall.stop_reason?'Prüfung beendet':
  counts.error?'Abgeschlossen mit Fehlern':counts.warning||stages.some(x=>x.status==='skipped')?'Abgeschlossen mit Hinweisen':'Abgeschlossen';
 const checked=(overall?.profile_checks||[]).filter(x=>x.event&&!['skipped','not_applicable',...pendingStates].includes(x.status)).length;
 const current=overall?.running&&process?.action===(overall.mode==='quick'?'overall':'overall:full');
 const plan=overall?processPlan(overall.mode==='quick'?'overall':'overall:full'):null;
 return {mode,status,counts,completed,total,percent:Math.round(100*completed/total),checked,interfaceTotal:overall?(overall.mode==='quick'?quickCapabilities.size:profileTotal):0,
  steps:current?process.completed:overall?.process_completed||0,stepTotal:plan?.total||0,
  duration:overall?Math.max(0,Math.floor(((overall.finished_at?Date.parse(overall.finished_at):now)-Date.parse(overall.started_at))/1000)):null,
  issues:stages.filter(x=>problemStates.includes(x.status))};
}
function cockpitMarkup(overall,process){
 const v=diagnosticCockpitView(overall,process);
 let end=0;
 const stops=cockpitStates.filter(([key])=>v.counts[key]).map(([key,,color])=>{
  const start=end;end+=v.counts[key]/v.total*100;return color+' '+start+'% '+end+'%';
 });
 if(end<99.999||!stops.length)stops.push('#687B89 '+end+'% 100%');
 if(stops.length===1)stops.push(stops[0]);
 const progress=(label,n,total)=>'<div class="pd-metric"><span>'+label+'</span><b>'+n+'/'+total+'</b><progress max="'+(total||1)+'" value="'+n+'" aria-label="'+label+'"></progress></div>';
 return '<div class="pd-hero"><div class="pd-ring" style="--pd-ring:conic-gradient('+stops.join(',')+')" role="img" aria-label="'+v.percent+' Prozent abgeschlossen"><div><strong>'+v.percent+'%</strong><small>Abgeschlossen</small></div></div>'+
  '<div class="pd-hero-meta"><small>'+v.mode+'</small><strong data-pd-tone="'+(v.counts.error?'error':v.counts.warning?'warning':overall?.running?'info':overall?.stop_reason?'warning':overall?'good':'neutral')+'" role="status">'+v.status+'</strong>'+
  (overall?'<time datetime="'+esc(overall.started_at)+'">'+esc(new Date(overall.started_at).toLocaleString('de-DE',{dateStyle:'medium',timeStyle:'short'}))+'</time><span class="pd-elapsed">'+cockpitIcon('clock')+'<span data-pd-cockpit-time>'+v.duration+' s</span></span>':'')+'</div></div>'+
  '<div class="pd-pair pd-tiles">'+cockpitStates.map(([key,label])=>'<div class="pd-tile" data-tile="'+(v.counts[key]?key:'neutral')+'"><strong>'+v.counts[key]+'</strong>'+cockpitIcon(key)+'<span>'+label+'</span></div>').join('')+'</div>'+
  '<div class="pd-metrics">'+progress('Schnittstellen geprüft',v.checked,v.interfaceTotal)+progress('Diagnoseschritte abgeschlossen',v.steps,v.stepTotal)+progress('Prüfgruppen abgeschlossen',v.completed,v.total)+'</div>';
}
export function overallUpdate(c,m){
 if(m.dataset.aieDialog!=='pro-diagnostics')return;
 const s=session(c),o=s.overall;
 const set=(selector,html)=>{const n=m.querySelector(selector);if(n&&n.__pdMarkup!==html){n.__pdMarkup=html;n.innerHTML=html;}};
 set('[data-pd-overall-summary]',cockpitMarkup(o,s.process));
 const {issues}=diagnosticCockpitView(o,s.process);
 set('[data-pd-overall-alerts]',issues.length?'<div class="pd-alerts"><strong>'+issues.length+(issues.length===1?' auffällige Prüfgruppe':' auffällige Prüfgruppen')+'</strong>'+
  issues.map(({id,label})=>'<button type="button" data-pro-diag="overall-group:'+id+'">'+cockpitIcon('warning')+'<span>'+esc(label)+'</span><span class="pd-alert-chevron" aria-hidden="true">›</span></button>').join('')+'</div>':'');
 const exports=m.querySelector('[data-pd-overall-actions]');if(exports)exports.hidden=!o||o.running;
 const state=(key,label,status)=>{const n=m.querySelector('[data-pd-service-state="'+key+'"]');if(n){if(n.textContent!==label)n.textContent=label;n.dataset.state=status;paintStatus(n,status);}};
 const detail=(key,html)=>{const n=m.querySelector('[data-pd-overall-detail="'+key+'"]');if(n&&n.innerHTML!==html)n.innerHTML=html;};
 for(const [id] of overallStages){
  const x=o?.steps.find(e=>e.id===id),d=x?.details;
  let extra='';
  if(d&&id==='system')extra=row('HA-Verbindung',yes(d.ha_connected))+row('HA-Version',d.ha_version)+row('Versionsabgleich',yes(d.version_match));
  if(d&&id==='sensors')extra=row('Bereit / zugeordnet',d.ready+'/'+d.configured)+row('Fehlend / nicht verfügbar',d.missing+' / '+d.unavailable)+d.roles.filter(r=>r.status!=='ready').map(r=>row(roleNames[r.role]||r.role,r.status==='missing'?'Fehlt':'Nicht verfügbar')).join('');
  if(d&&id==='aie')extra=row('Kommunikation',d.communication)+row('Kommunikationsalter',fmt(d.heartbeat_age_seconds,' s'))+row('Gültige / erwartete Eingänge',fmt(d.input_valid)+' / '+fmt(d.input_expected));
  if(d&&id==='connection'&&x.status!=='not_applicable')extra=row('WR-Version',d.router?.version)+row('Fähigkeiten',d.capabilities);
  if(d&&id==='profile'&&d.planned!==undefined)extra=row('Bereit / geplant',d.ready+'/'+d.planned)+row('Nicht verfügbar / Fehler',d.unavailable+' / '+d.errors)+row('Veraltet',d.stale);
  if(d&&id==='dwd'&&d.total!==undefined)extra=row('Bereit / Produkte',d.ready+'/'+d.total)+row('Fehlercode',d.error_code);
  if(d&&id==='moon'&&x.status!=='not_applicable')extra=row('Dauer',fmt(d.rtt_ms,' ms'))+row('Phasenabweichung',fmt(d.phase_difference_deg,'°'))+row('Fehlercode',d.error_code);
  if(d&&id==='history')extra=row('Zeitfenster',fmt(d.window_minutes,' min'))+row('Vorhandene / abgefragte Reihen',fmt(d.available_series)+' / '+fmt(d.requested_series))+row('Grund',d.reason);
  if(d&&id==='performance')extra=row('WR-Aufrufe',d.count)+row('RTT p50 / p95',fmt(d.p50_ms,' ms')+' / '+fmt(d.p95_ms,' ms'))+row('Renderer / FPS',fmt(d.renderer)+' / '+fmt(d.auto_fps));
  const status=x?.status||'not_run',suffix=id==='sensors'&&d?.configured?' · '+d.ready+'/'+d.configured:id==='profile'&&d?.planned?' · '+d.ready+'/'+d.planned:id==='dwd'&&d?.total?' · '+d.ready+'/'+d.total:'';
  state('overall-'+id,(overallLabels[status]||'—')+suffix,status);
  detail('overall-'+id,extra||row('Status',overallLabels[status]||'—',status)+(d?.reason?row('Grund',d.reason):''));
 }
 const checks=o?.profile_checks||[],optional=o?.steps.find(e=>e.id==='connection')?.status==='not_applicable';
 for(const [group,_,defs] of profileGroups.filter(([g])=>g!=='moon')){
  const entries=checks.filter(e=>e.group===group),ready=entries.filter(e=>profileDisplayStatus(e)==='ready').length,finished=entries.filter(e=>!['pending','not_run'].includes(e.status)).length;
  const status=optional?'not_applicable':!entries.length?'not_run':entries.some(e=>e.status==='pending')||finished<entries.length&&o?.running?'pending':ready===entries.length?'ready':finished?'partial':'not_run';
  state('overall-group-'+group,optional?'Nicht erforderlich · optional':entries.length?(status==='pending'?finished+'/'+entries.length+' geprüft':ready+'/'+entries.length+' bereit'):'Nicht gestartet',status);
  defs.forEach(([capability],i)=>{
   const key=overallCapabilityKey(group,i),e=entries.find(x=>x.capability===capability),v=e?.event;
   const skipped=!e&&o?.mode==='quick'&&!quickCapabilities.has(capability),st=optional?'not_applicable':skipped?'skipped':profileDisplayStatus(e),label=optional?'Nicht erforderlich · optional':skipped?'Nicht Teil der Kurzprüfung':statusLabel[st]||'Nicht gestartet';
   state(key,label,st);
   const evidence=v?.warning_assessment?.evidence;
   detail(key,row('Status',label,st)+(e?.error_code?row('Fehlercode',e.error_code):'')+(v?row('Quelle',v.provider_ids.join(', ')||v.source_class)+row('Dauer (WS RTT)',fmt(v.rtt_ms,' ms'))+row('Datenalter / JSON',fmt(v.age_seconds,' s')+' / '+fmt(v.response_json_bytes,' B'))+row('Datenzeit',v.data_time)+row('Routing',v.routing_reason):'')+
    (evidence?.aggregate_degraded?row('Router-Gesamtantwort',evidence.dwd_specific_complete?'Andere Quelle eingeschränkt · DWD vollständig':'Eingeschränkt','partial'):''));
  });
 }
 const products=o?.steps.find(e=>e.id==='dwd')?.details?.source_status||[];
 for(const [id] of dwdServices){
  const x=products.find(p=>p.id===id),key='overall-dwd-'+id,st=optional?'not_applicable':x?.status||'not_checked',label=optional?'Nicht erforderlich · optional':serviceLabels[st]||st;
  state(key,label,st);
  detail(key,row('Status',label,st)+(x?row('Grund',x.reason)+row('Datenalter',fmt(x.age_seconds,' s'))+row('Cachezustand',x.cache_state)+row('Geprüft / beobachtet',x.observed_at):''));
 }
 for(const b of m.querySelectorAll('[data-pro-diag]')){
  if(b.dataset.proDiag==='stop-overall'){b.hidden=!o?.running;b.disabled=!o?.running||s.cancelOverall;}
  else if(b.dataset.proDiag==='overall'||b.dataset.proDiag==='overall:full')b.disabled=s.busy;
  else if(['overall-download','overall-copy'].includes(b.dataset.proDiag))b.disabled=s.busy;
 }
}
function serviceNode(asset,key,label,desc,body){
 return '<section class="pd-service-node" data-pd-service-node="'+key+'"><div class="pd-service-head">'+
  '<button type="button" class="pd-service-toggle" data-pd-service-disclosure="body" aria-expanded="false" aria-controls="pd-service-'+key+'-body"><span>'+esc(label)+'</span><span class="pd-service-state" data-pd-service-state="'+key+'">Noch nicht geprüft</span><img class="wspdiag-chevron" src="'+asset('system-chevron-silver')+'" alt=""></button>'+
  '<button type="button" class="pd-service-info" data-pd-service-disclosure="note" aria-expanded="false" aria-controls="pd-service-'+key+'-note" aria-label="Information: '+esc(label)+'"><img src="'+asset('info')+'" alt=""></button></div>'+
  '<div class="wspdiag-note" id="pd-service-'+key+'-note" data-pd-service-note hidden role="note">'+esc(desc)+'</div>'+
  '<div class="pd-service-body" id="pd-service-'+key+'-body" data-pd-service-body hidden>'+body+'</div></section>';
}
export function bindServiceDisclosures(root){
 for(const b of root.querySelectorAll('[data-pd-service-disclosure]'))b.addEventListener('click',e=>{
  e.preventDefault();e.stopPropagation();
  const kind=b.dataset.pdServiceDisclosure,group=b.closest('.pd-service-node');
  if(!group||!['body','note'].includes(kind))return;
  const panel=group.querySelector('[data-pd-service-'+kind+']');if(!panel)return;
  panel.hidden=!panel.hidden;b.setAttribute('aria-expanded',String(!panel.hidden));
 });
}
function serviceMarkup(asset){
 const children=dwdServices.map(([key,label,desc])=>serviceNode(asset,key,label,desc,'<div data-pd-service-result="'+key+'"></div>')).join('');
 return '<div class="pd-service-overview"><h3>Datenquellen & Dienststatus</h3>'+btn('services','Dienststatus lesen · ohne Datenabruf')+
  '<div data-pd-service-notice role="status" aria-live="polite"></div>'+
  serviceNode(asset,'dwd','DWD','Vom WeatherRouter gemeldeter Produktstatus. Die Aktualisierung liest nur vorhandene Statusdaten; sie löst keine Downloads aus. Bereits verfügbare Daten sind kein Nachweis eines aktuellen Netzabrufs.',children)+
  serviceNode(asset,'moon','WeatherRouter · Moon Engine','Ergebnis des letzten dedizierten Mondvergleichs. Eigenständige lokale Berechnung in WR; kein externer Wetterprovider.','<div data-pd-service-result="moon"></div>'+btn('profile:moon','Mond prüfen'))+
  serviceNode(asset,'other','Weitere Datenquellen','Hier erscheinen nur tatsächlich nachgewiesene Quellen aus den relevanten Datenabfragen. Ein nicht gewählter Provider gilt weder als ausgefallen noch als verfügbar.','<div data-pd-service-result="other"></div>')+
  '</div>';
}
const sourceName=id=>({open_meteo:'Open-Meteo',met_norway:'MET Norway',fmi:'Finnish Meteorological Institute',fmi_lightning:'FMI · Blitzbeobachtung',smhi:'SMHI',noaa_nws:'NOAA / NWS',eccc_geomet:'ECCC GeoMet',jma:'JMA'})[id]||id;
function serviceUpdate(c,m){
 if(m.dataset.aieDialog!=='pro-diagnostics')return;
 const o=sourceOverview(session(c)),products=o.dwd?.products||[],attempt=o.dwd_status_request;
 const set=(selector,html)=>{const n=m.querySelector(selector);if(n)n.innerHTML=html;};
 const state=(id,label,status)=>{const n=m.querySelector('[data-pd-service-state="'+id+'"]');if(n){n.textContent=label;n.dataset.state=status;paintStatus(n,status);}};
 const availability=session(c).availability.status;
 if(availability!=='not_checked'&&availability!=='ready'){
  const label=optionalStatusLabels[availability],status=optionalAbsent(session(c))?'not_applicable':availability==='incompatible'?'error':'unavailable';
  for(const key of ['dwd','moon','other',...dwdServices.map(x=>x[0])]){state(key,label,status);set('[data-pd-service-result="'+key+'"]',row('Status',label,status));}
  set('[data-pd-service-notice]',row('WeatherRouter',label,status));return;
 }
 const count=products.filter(p=>serviceReady(p.status)).length,fault=products.filter(p=>serviceFault(p.status)).length;
 state('dwd',o.dwd?count+'/'+dwdServices.length+' bereit'+(fault?' · '+fault+' auffällig':''):attempt?'Status nicht abrufbar':'Noch nicht geprüft',o.dwd?count===dwdServices.length?'ready':count||fault?'partial':'not_checked':attempt?'error':'not_checked');
 set('[data-pd-service-notice]',attempt?(o.dwd?row('Status gelesen',o.dwd.received_at)+row('Dauer',fmt(attempt.rtt_ms,' ms')):row('Statusabfrage',attempt.error_code||'Nicht verfügbar')):'<small>Noch kein Dienststatus gelesen.</small>');
 for(const [id] of dwdServices){
  const x=products.find(p=>p.id===id);const status=x?.status||'not_checked';
  state(id,serviceLabels[status]||status,status);
  set('[data-pd-service-result="'+id+'"]',x?row('Status',serviceLabels[status]||status,status)+row('Grund',x.reason)+row('Aktiviert',yes(x.selected))+row('Unterstützt',yes(x.supported))+row('Geprüft / beobachtet',x.observed_at)+row('Datenalter',fmt(x.age_seconds,' s'))+row('Cachezustand',x.cache_state)+row('Cachezeit',x.cached_at)+row('Cachealter',fmt(x.cached_age_seconds,' s')):'Noch keine Statusmeldung.');
 }
 const moon=o.moon;state('moon',moon?(serviceLabels[moon.status]||moon.status):'Noch nicht geprüft',moon?.status||'not_checked');
 set('[data-pd-service-result="moon"]',moon?row('Status',serviceLabels[moon.status]||moon.status,moon.status)+row('Letzte Prüfung',moon.at)+row('Dauer',fmt(moon.rtt_ms,' ms'))+row('Fehlercode',moon.error_code):'Mondvergleich noch nicht durchgeführt.');
 state('other',o.observed_providers.length?o.observed_providers.length+' nachgewiesen':'Noch kein Nachweis',o.observed_providers.length&&o.observed_providers.every(p=>p.evidence.every(e=>e.stale===false))?'ready':'not_checked');
 const other=m.querySelector('[data-pd-service-result="other"]');
 if(other){
  const expanded=new Set([...other.querySelectorAll('details[data-pd-observed-provider]')].filter(d=>d.open).map(d=>d.dataset.pdObservedProvider));
  other.innerHTML=o.observed_providers.map(p=>'<details class="pd-profile-group" data-pd-observed-provider="'+esc(p.id)+'" '+(expanded.has(p.id)?'open':'')+'><summary><span>'+esc(sourceName(p.id))+' · '+p.evidence.length+' Antworten</span></summary>'+p.evidence.map(e=>row(e.capability,e.stale===true?'Veraltet':e.stale===false?'Aktuell':'Alter unbekannt')+row('Letzte Antwort',e.at)+row('Dauer / Datenalter',fmt(e.rtt_ms,' ms')+' / '+fmt(e.age_seconds,' s'))+row('Routing',e.routing_reason)).join('')+'</details>').join('')||'Noch keine Quelle aus relevanten Datenabfragen nachgewiesen.';
 }
}
function profileMarkup(asset){
 return '<div class="pd-profile">'+btn('profile','Alle WeatherStation-Schnittstellen prüfen')+btn('stop','Prüfung beenden')+'<div data-pd-profile-summary role="status" aria-live="polite"></div><small>'+profileTotal+' fachlich relevante Prüfungen, einschließlich geplanter Datenquellen. Abfragen erfolgen nacheinander.</small>'+profileGroups.map(([key,label])=>'<details class="pd-profile-group" data-pd-group="'+key+'"><summary><span>'+esc(label)+' <b data-pd-group-status="'+key+'"></b></span><img class="wspdiag-chevron" src="'+asset('system-chevron-silver')+'" alt=""></summary>'+btn('profile:'+key,'Bereich prüfen')+'<div data-pd-group-result="'+key+'"></div></details>').join('')+'</div>';
}
const profileStatusText=x=>statusLabel[profileDisplayStatus(x)]||'Nicht gestartet';
function profileUpdate(c,m){
 if(m.dataset.aieDialog!=='pro-diagnostics')return;
 const s=session(c),p=s.profile,entries=p?.checks||[];serviceUpdate(c,m);
 const set=(selector,html)=>{const n=m.querySelector(selector);if(n)n.innerHTML=html;};
 const counts=entries=>({ready:entries.filter(e=>profileDisplayStatus(e)==='ready').length,finished:entries.filter(e=>!['pending','not_run'].includes(e.status)).length,stale:entries.filter(e=>profileDisplayStatus(e)==='stale').length,unavailable:entries.filter(e=>e.status==='unavailable'||e.status==='skipped').length,error:entries.filter(e=>e.status==='error').length});
 const a=counts(entries),optional=!!p&&entries.length>0&&entries.every(x=>x.status==='not_applicable');
 set('[data-pd-profile-summary]',optional?row('Schnittstellenprüfung','Nicht erforderlich · optional','not_applicable'):p?row(p.running?'Prüfung läuft':'Letzte Prüfung',a.finished+' / '+entries.length)+row('Verfügbar',a.ready,a.ready?'ready':'not_run')+row('Nicht verfügbar / nicht abrufbar',a.unavailable,a.unavailable?'partial':'not_run')+row('Veraltet',a.stale,a.stale?'stale':'not_run')+row('Fehler',a.error,a.error?'error':'not_run')+(p.stop_reason?row('Abbruchgrund',p.stop_reason):''):'Noch keine Profilprüfung.');
 for(const [key,_,defs] of profileGroups){
  const group=entries.filter(x=>x.group===key),n=counts(group);
  const gs=m.querySelector('[data-pd-group-status="'+key+'"]');
  if(gs){gs.textContent=optional?' · Optional':group.length?' · '+n.ready+'/'+group.length+' bereit':'';paintStatus(gs,optional?'not_applicable':!group.length?'not_run':p?.running&&n.finished<group.length?'pending':n.ready===group.length?'ready':n.error===group.length?'error':n.finished?'partial':'not_run');}
  set('[data-pd-group-result="'+key+'"]',defs.map(([capability,label])=>{
   const e=group.find(x=>x.capability===capability),v=e?.event,moon=v?.moon;
   let detail=e?profileStatusText(e)+(e.error_code?' · '+e.error_code:'')+(v?' · '+fmt(v.rtt_ms,' ms'):''):'Nicht gestartet';
   return '<div class="pd-profile-result" data-profile-state="'+profileDisplayStatus(e)+'">'+row(label,detail,profileDisplayStatus(e))+(v?row('Quelle',v.provider_ids.join(', ')||v.source_class)+row('Datenalter / JSON',fmt(v.age_seconds,' s')+' / '+fmt(v.response_json_bytes,' B'))+(v.event_count!==null?row('Ereignisse',v.event_count):''):'')+(moon?row('WR-Mondphase',moonName(moon.phase))+row('WeatherStation · lokal',moonName(moon.local_phase))+row('Beleuchtung WR / lokal',fmt(moon.illumination_percent,'%')+' / '+fmt(moon.local_illumination_percent,'%'))+row('Abweichung Beleuchtung',fmt(moon.illumination_difference_pp,' Prozentpunkte'))+row('Abweichung Phasenwinkel',fmt(moon.phase_difference_deg,'°'))+row('Mondalter',fmt(moon.moon_age_days?.toFixed(2),' Tage'))+row('Monddistanz',fmt(moon.distance_km,' km'))+row('Mondaufgang (UTC)',moon.moonrise_utc)+row('Monduntergang (UTC)',moon.moonset_utc)+row('Nächste Hauptphase',moonName(moon.next_major_phase))+row('Zeitpunkt (UTC)',moon.next_major_phase_utc):'')+'</div>';
  }).join(''));
 }
 for(const b of m.querySelectorAll('[data-pro-diag]')){
  if(b.dataset.proDiag==='stop'){b.hidden=!p?.running;b.disabled=s.cancelProfile||!p?.running;}
  else if(b.dataset.proDiag.startsWith('profile'))b.disabled=s.busy;
  else if(s.busy)b.disabled=true;
 }
 overallUpdate(c,m);processUpdate(c,m);
}
function dynamic(c,m){if(m.dataset.aieDialog!=='pro-diagnostics')return;const s=session(c),local=localSummary(c),a=statistics(s.events),router=s.router,last=s.lastManual,selected=s.catalog.find(x=>x.id===s.selection);const set=(key,html)=>{const n=m.querySelector('[data-pd="'+key+'"]');if(n)n.innerHTML=html;};set('system',row('HA-Verbindung',yes(local.ha_connected))+row('HA-Version',local.ha_version)+row('Weather Station · geladen',diagnosticVersionLabel(c))+row('Diagnosemodul','V'+diagnosticModuleVersion+' · '+diagnosticModuleChannel)+row('Versionsabgleich',yes(diagnosticIdentity(c).version_match)));set('sensors',row('Zugeordnet',local.configured_roles)+row('In HA vorhanden',local.present_roles)+row('Nicht verfügbar',local.unavailable_roles));set('router',row('Optionale Erweiterung',optionalStatusLabels[s.availability.status],s.availability.status)+row('Router erreichbar',router?yes(router.ready):'—')+row('Aktiv',yes(router?.enabled))+row('Version',router?.version)+row('Status',router?.status)+row('Consumer-Vertrag',s.availability.status==='ready'?'V1':'—')+row('Erkennung',s.availability.checked_at)+row('Letzte erfolgreiche Antwort',s.lastGood));set('catalog','<label>Fähigkeit<select data-pd-select '+(s.busy?'disabled':'')+'><option value="">Bitte auswählen</option>'+s.catalog.filter(eligible).map(x=>'<option value="'+esc(x.id)+'" '+(x.id===s.selection?'selected':'')+'>'+esc(x.name)+' · '+esc(x.id)+'</option>').join('')+'</select></label>'+row('Kontext',selected?(selected.contexts.includes('point')?'HA-Bezugsstandort':'Global'):'—')+row('Verfügbare / gemeldete Fähigkeiten',s.catalog.filter(eligible).length+' / '+s.catalog.length));set('result',last?row('Letzter Aufruf',last.kind)+row('Ergebnis',statusLabel[last.status]||last.status,last.stale===true?'stale':last.status)+row('Fehlercode',last.error_code)+row('Dauer (WS RTT)',fmt(last.rtt_ms,' ms'))+row('Antwortgröße (JSON)',fmt(last.response_json_bytes,' B'))+row('Provider',last.provider_ids.join(', ')||'—')+row('Datenalter',fmt(last.age_seconds,' s'))+row('Datenzeit',last.data_time)+row('Abrufzeit',last.fetched_at)+row('Veraltet',yes(last.stale))+row('Routing',last.routing_reason)+row('Fallback verfügbar',yes(last.fallback_available))+row('Degradiert',yes(last.degraded))+row('Korrelations-ID',last.correlation_id)+s.preview.map(([k,v])=>row(k,v)).join(''):'Noch keine Antwort.');set('performance',row('Aufrufe im Sitzungsfenster',a.count)+row('Erfolgreich',a.successful,a.successful?'ready':'not_run')+row('Nicht verfügbar',a.unavailable,a.unavailable?'partial':'not_run')+row('Fehler',a.errors,a.errors?'error':'not_run')+row('RTT p50',fmt(a.p50_ms,' ms'))+row('RTT p95',fmt(a.p95_ms,' ms'))+'<small>HA-WebSocket Hin- und Rücklauf inkl. Verarbeitung. JSON-Größe ist keine gemessene Netzlast oder Bandbreite.</small>');set('events',s.events.slice().reverse().map(x=>row(x.at+' · '+x.kind,(statusLabel[x.status]||x.status)+(x.error_code?' · '+x.error_code:'')+' · '+fmt(x.rtt_ms,' ms'),x.stale===true?'stale':x.status)).join('')||'Keine Ereignisse.');const n=m.querySelector('[data-pd-notice]');if(n)n.textContent=s.notice;for(let b of m.querySelectorAll('[data-pro-diag]'))b.disabled=s.busy||b.dataset.proDiag==='resolve'&&(!selected||!eligible(selected));profileUpdate(c,m);m.querySelector('[data-pd-select]')?.addEventListener('change',e=>{proDiagnosticSelect(c,e.target.value);dynamic(c,m);});}
/* Keep the diagnosis as a logical parent in the existing modal, not a second
   top-layer dialog. Menu identity prevents a stale return after a card rebuild. */
const proParents=new WeakMap();
const diagnosticChildTabs=new Set(['system','sources','analysis','parameters','journal']);
export function forgetProDiagnosticParent(c){
  const entry=proParents.get(c);proParents.delete(c);
  if(entry?.menu)delete entry.menu.dataset.proDiagnosticParent;
  const m=c.shadowRoot?.querySelector('.menu');if(m)delete m.dataset.proDiagnosticParent;
}
export function rememberProDiagnosticParent(c,b){
  const m=c.shadowRoot?.querySelector('.menu'),tab=b?.dataset?.aieTab;
  if(!m?.open||m.dataset.aieDialog!=='pro-diagnostics'||!diagnosticChildTabs.has(tab)||!b.closest('.wspdiag-body'))return false;
  const box=m.querySelector('.menubox');
  const expanded=[...m.querySelectorAll('[data-wspdiag-disclosure]')].filter(x=>x.getAttribute('aria-expanded')==='true').map(x=>x.getAttribute('aria-controls'));
  proParents.set(c,{menu:m,expanded,testOpen:m.querySelector('.wspdiag-test')?.open===true,serviceOpen:[...m.querySelectorAll('[data-pd-service-disclosure]')].filter(x=>x.getAttribute('aria-expanded')==='true').map(x=>x.getAttribute('aria-controls')),overallOpen:m.querySelector('[data-pd-overall-results]')?.open===true,profileOpen:[...m.querySelectorAll('[data-pd-group]')].filter(x=>x.open).map(x=>x.dataset.pdGroup),scrollTop:box?.scrollTop||0,tab});
  m.dataset.proDiagnosticParent='true';return true;
}
export function restoreProDiagnosticParent(c,asset){
  const state=proParents.get(c),m=c.shadowRoot?.querySelector('.menu');
  if(!state)return false;
  if(!m?.open||m!==state.menu||m.dataset.aieDialog==='pro-diagnostics'){forgetProDiagnosticParent(c);return false;}
  forgetProDiagnosticParent(c);openProDiagnostics(c,asset,state);return true;
}
export function restoreProDiagnosticView(m,state){
  const ids=new Set(state.expanded||[]);
  for(const b of m.querySelectorAll('[data-wspdiag-disclosure]')){
    const kind=b.dataset.wspdiagDisclosure,panel=b.closest('.wspdiag-group')?.querySelector('[data-wspdiag-'+kind+']');
    const open=ids.has(b.getAttribute('aria-controls'));if(panel)panel.hidden=!open;b.setAttribute('aria-expanded',String(open));
  }
  for(const b of m.querySelectorAll('[data-pd-service-disclosure]')){const panel=b.closest('.pd-service-node')?.querySelector('[data-pd-service-'+b.dataset.pdServiceDisclosure+']');const open=state.serviceOpen?.includes(b.getAttribute('aria-controls'))===true;if(panel)panel.hidden=!open;b.setAttribute('aria-expanded',String(open));}
  const overall=m.querySelector('[data-pd-overall-results]');if(overall)overall.open=state.overallOpen===true;const test=m.querySelector('.wspdiag-test');if(test)test.open=state.testOpen===true;for(const g of m.querySelectorAll('[data-pd-group]'))g.open=state.profileOpen?.includes(g.dataset.pdGroup)===true;
  if(diagnosticChildTabs.has(state.tab))m.querySelector('.wspdiag-body [data-aie-tab="'+state.tab+'"]')?.focus({preventScroll:true});
  const box=m.querySelector('.menubox');if(box)box.scrollTop=Number.isFinite(state.scrollTop)?Math.max(0,state.scrollTop):0;
}
export function openProDiagnostics(c,asset,state=null){forgetProDiagnosticParent(c);const m=c.shadowRoot.querySelector('.menu');if(!m)return;c._effectsPreview?.destroy?.();c._effectsPreview=null;delete m.dataset.diagnosticDialog;delete m.dataset.rainDialog;delete m.dataset.instrumentDialog;c._diagnosticToken=(c._diagnosticToken||0)+1;c._aieToken=(c._aieToken||0)+1;m.dataset.aieDialog='pro-diagnostics';m.hidden=false;m.setAttribute('aria-label','WeatherStation Pro · Diagnose');m.querySelector('.menubox').innerHTML='<div class="menutitle"><span>WeatherStation Pro · Diagnose'+diagnosticVersionMarkup(c)+processMarkup()+'</span><button data-close-menu aria-label="Schließen"><img class="premium-close-icon" src="'+asset('close-premium')+'" alt=""></button></div><button class="me-back" data-aie-tab="settings"><img src="'+asset('system-chevron-silver')+'" alt=""><span>Zurück</span></button><div class="wspdiag-main">'+overallMarkup(asset)+section(asset,'system','System & Verfügbarkeit','Status der HA-Verbindung und geladener Weather-Station-Version.','<div data-pd="system"></div><button type="button" class="wspdiag-action me-edit" data-aie-tab="system">Systemdiagnostik öffnen</button>')+section(asset,'router','WeatherRouter · Schnittstelle','Manuelle, lesende Consumer-V1-Abfragen über die bestehende HA-WebSocket-Verbindung. Standortdaten werden nur beim ausdrücklich gestarteten Punktabruf an WeatherRouter übergeben.','<div data-pd="router"></div>'+btn('discover','Verbindung & Katalog prüfen')+serviceMarkup(asset)+profileMarkup(asset)+'<details class="wspdiag-test"><summary><span>Testview · alle Fähigkeiten</span><img class="wspdiag-chevron" src="'+asset('system-chevron-silver')+'" alt=""></summary><div data-pd="catalog"></div>'+btn('resolve','Ausgewählte Daten abrufen')+'<div data-pd="result"></div></details><div role="status" aria-live="polite" data-pd-notice></div>')+section(asset,'sensors','Sensorik','Zusammenfassung der wirksamen Sensorzuordnung; keine Geräte-IDs im Export.','<div data-pd="sensors"></div><button type="button" class="wspdiag-action me-edit" data-aie-tab="sources">Sensorübersicht öffnen</button>')+section(asset,'aie','AIE · Wettererkennung','Atmospheric Intelligence Engine: bestehende Erkennungsparameter und AIE-Analyse.','<button type="button" class="wspdiag-action me-edit" data-aie-tab="analysis">AIE-Analyse öffnen</button><button type="button" class="wspdiag-action me-edit" data-aie-tab="parameters">Erkennungsparameter öffnen</button>')+section(asset,'performance','Performance & Ressourcen','Gemessene Ende-zu-Ende-Laufzeiten der Consumer-Abfragen im aktuellen Sitzungsfenster.','<div data-pd="performance"></div>')+section(asset,'storage','Datenhistorie & Speicher','WeatherRouter verwaltet seinen eigenen Speicher. Diese Diagnose speichert keine Wetterdaten dauerhaft.','<p>Abfragehistorie: maximal 100 Ereignisse pro Karteninstanz, im Arbeitsspeicher. Datenalter und Abrufzeit siehe Testview.</p><button type="button" class="wspdiag-action me-edit" data-aie-tab="journal">Wetterjournal öffnen</button>')+section(asset,'events','Fehler & Ereignisse','Letzte 100 Kommunikationsereignisse, neueste zuerst.','<div data-pd="events"></div>')+section(asset,'export','Diagnosereport · JSON','Bereinigter Report ohne Rohantworten, Token, Standortkoordinaten, HA-Entity-IDs oder personenbezogene Konfiguration.',exportMarkup(false)+btn('clear','Sitzungsdaten leeren')+'<div data-pd-export role="status" aria-live="polite"></div>')+'</div>';bindProDiagnosticDisclosures(m);bindServiceDisclosures(m);m.querySelector('.menubox').scrollTop=0;if(!m.open)m.showModal();m.focus({preventScroll:true});dynamic(c,m);if(state)restoreProDiagnosticView(m,state);}
function manualExport(out,json,message,trigger){
 if(!out)return;
 out.replaceChildren();
 out.dataset.result='error';
 const panel=document.createElement('div');
 panel.setAttribute('role','dialog');
 panel.setAttribute('aria-label','Diagnosereport manuell kopieren');
 const help=document.createElement('p');help.textContent=message;
 const field=document.createElement('textarea');
 field.readOnly=true;field.value=json;field.setAttribute('aria-label','Vollständiger JSON-Diagnosereport');
 const close=document.createElement('button');close.type='button';close.textContent='Schließen';
 close.onclick=()=>{out.replaceChildren();delete out.dataset.result;trigger.focus();};
 panel.append(help,field,close);out.append(panel);
 field.focus();field.select();
}
export async function proDiagnosticClick(c,b){
 const m=c.shadowRoot.querySelector('.menu'),action=b.dataset.proDiag,s=session(c);
 if(m?.dataset.aieDialog!=='pro-diagnostics'||!action)return false;
 if(['stop','stop-overall','stop-process'].includes(action)){stopProDiagnosticProfile(c);profileUpdate(c,m);return true;}
 if(action.startsWith('overall-group:')){
  const id=action.slice('overall-group:'.length);
  if(!overallStages.some(([key])=>key===id))return false;
  const details=m.querySelector('[data-pd-overall-results]');
  if(details)details.open=true;
  const toggle=m.querySelector('[data-pd-service-node="overall-'+id+'"] [data-pd-service-disclosure="body"]');
  if(toggle?.getAttribute('aria-expanded')==='false')toggle.click();
  toggle?.focus();return true;
 }
 if(s.busy)return true;
 if(['discover','resolve','profile','services','overall','overall:full'].includes(action)||action.startsWith('profile:')){
  const p=proDiagnosticProbe(c,action,{onUpdate:()=>profileUpdate(c,m),shouldContinue:()=>m.open&&m.dataset.aieDialog==='pro-diagnostics'&&c.shadowRoot.querySelector('.menu')===m});
  dynamic(c,m);await p;dynamic(c,m);return true;
 }
 const out=m.querySelector(action.startsWith('overall-')?'[data-pd-overall-export]':'[data-pd-export]');
 if(action==='clear'){sessions.delete(c);dynamic(c,m);if(out){out.textContent='Sitzungsdaten geleert.';delete out.dataset.result;}return true;}
 const copy=action==='copy'||action==='overall-copy';
 if(!copy&&action!=='download'&&action!=='overall-download')return false;
 const json=s.exportJSON??=JSON.stringify(proDiagnosticReport(c),null,2);
 if(out){out.replaceChildren();delete out.dataset.result;}
 try{
  if(copy){
   await navigator.clipboard.writeText(json);
   if(out){out.textContent='✓ Diagnosereport in die Zwischenablage kopiert.';out.dataset.result='success';}
  }else{
   const a=document.createElement('a');
   if(!('download' in a))throw Error('download unavailable');
   const url=URL.createObjectURL(new Blob([json],{type:'application/json'}));
   try{
    a.href=url;a.download='weather-station-diagnose-'+(diagnosticIdentity(c).version||'unbekannt')+'-'+new Date().toISOString().replace(/[:.]/g,'-')+'.json';
    m.append(a);a.click();
    if(out)out.textContent='JSON-Download angefordert.';
   }finally{a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
  }
 }catch{
  manualExport(out,json,copy?'Die Zwischenablage ist hier nicht verfügbar. Den vollständigen JSON-Text kannst du manuell auswählen und kopieren.':'Der JSON-Download konnte nicht gestartet werden. Du kannst den Bericht manuell kopieren.',b);
 }
 return true;
}
/* Operational reference view, not a sensor substitution or AIE input.
   WR V1 value resource is keyed by the exact public capability ID. */
export const dwdReferenceFields=Object.freeze([
 ['temperature','Temperatur','temperature',['°C']],
 ['relative_humidity','Luftfeuchte','humidity',['%']],
 ['dew_point','Taupunkt','dew_point',['°C']],
 ['station_pressure','Stationsdruck (DWD)',null,['hPa']],
 ['wind_speed','Windgeschwindigkeit','wind_speed',['m/s','km/h']],
 ['wind_direction','Windrichtung','wind_direction',['°']],
 ['wind_gusts','Windböen','wind_gust',['m/s','km/h']],
 ['precipitation_10min','Niederschlag (10 min)',null,['mm']],
 ['sunshine_10min','Sonnenscheindauer (10 min)',null,['h','min']]
].map(([key,label,role,units])=>Object.freeze({id:'weather.observation.'+key,label,role,units:Object.freeze(units)})));
const refSessions=new WeakMap();
const refLocation=c=>{try{return ctxFor(hass(c),{contexts:['point']});}catch{return null;}};
const sameLocation=(a,b)=>a&&b&&a.latitude===b.latitude&&a.longitude===b.longitude;
const refSession=c=>{
 if(!refSessions.has(c))refSessions.set(c,{location:null,running:false,rows:[],finished:null,stop:null,scope:[],scopeDone:0,instrumentAt:null,instrumentKey:null,enabled:null});
 return refSessions.get(c);
};
export function normalizeDwdReference(result,field){
 if(result?.schema!==schema('resolve')||result.contract_version!==1||result.capability!==field.id)throw {code:'contract_mismatch'};
 if(result.status!=='ready')throw {code:safeCode(result.unavailable?.code)||'not_available'};
 const p=result.provenance,v=result.resource?.payload?.values?.[field.id];
 if(result.resource?.type!=='value'||p?.provider_id!=='dwd'||p.source_class!=='station')throw {code:'not_dwd_station'};
 if(!v||num(v.value)===null||!field.units.includes(v.unit))throw {code:'invalid_value_or_unit'};
 const stamp=date(v.data_time)||date(result.freshness?.data_time);
 if(!stamp)throw {code:'measurement_time_missing'};
 const station=v.station;
 return {status:result.freshness?.stale===true?'stale':result.routing?.degraded===true?'partial':'ready',value:v.value,unit:v.unit,data_time:stamp,
  station:safeCode(station?.station_id)||null,distance_km:num(v.distance_km)??num(station?.distance_km),quality:safeCode(v.quality),
  fetched_at:date(result.freshness?.fetched_at),freshness:flag(result.freshness?.stale)};
}
export async function refreshDwdReference(c,{onUpdate=()=>{},shouldContinue=()=>true,fields=dwdReferenceFields,background=false}={}){
 const s=refSession(c),loc=refLocation(c);if(s.running||session(c).busy||warningSession(c).running||moonViewSession(c).running||roadSession(c).running)return false;
 const same=sameLocation(s.location,loc),old=same?new Map(s.rows.map(r=>[r.id,r])):new Map();
 if(!background||!same)s.rows=[];
 const entries=fields.map(f=>({...old.get(f.id),id:f.id,status:old.get(f.id)?.value!==undefined?'stale':'not_run'}));
 s.rows=[...s.rows.filter(r=>!fields.some(f=>f.id===r.id)),...entries];s.scope=fields.map(f=>f.id);s.scopeDone=0;s.location=loc;s.finished=null;s.stop=null;
 if(!loc){s.stop='location_missing';onUpdate();return false;}
 s.running=true;onUpdate();
 try{
  const diag=session(c);if(diag.autoTask)await diag.autoTask;
  if(!shouldContinue()){s.stop='view_closed';return false;}
  // Explicit refresh discovers again; the automatic catalog is not proof of data.
  if(diag.availability.status!=='ready'&&(background||await refreshCatalog(c,false,shouldContinue))){s.stop=diag.availability.status;return false;}
  for(const entry of entries){
   if(!shouldContinue()||!sameLocation(loc,refLocation(c))||diag.availability.status!=='ready'){s.stop='view_closed_or_location_changed';break;}
   const cap=diag.catalog.find(x=>x.id===entry.id);
   if(!cap||!eligible(cap)||!cap.types.includes('value')||!cap.contexts.includes('point')){Object.keys(entry).filter(k=>k!=='id').forEach(k=>delete entry[k]);entry.status='not_applicable';entry.error_code='capability_not_available';s.scopeDone++;onUpdate();continue;}
   entry.status=entry.value!==undefined?'stale':'pending';entry.attempted_at=new Date().toISOString();onUpdate();
   try{
    const field=dwdReferenceFields.find(f=>f.id===entry.id);
    const raw=await call(hass(c),resolveRequest(field,loc));
    if(background&&!shouldContinue()||!sameLocation(loc,refLocation(c))||!connected(hass(c))||diag.availability.status!=='ready'){entry.status=entry.value!==undefined?'stale':'not_run';s.stop='location_or_connection_changed';break;}
    Object.assign(entry,normalizeDwdReference(raw,field));delete entry.error_code;
   }catch(e){entry.status=entry.value!==undefined?'stale':'unavailable';entry.error_code=safeCode(e?.code)||'reference_error';if(['timeout','ha_disconnected','unknown_command'].includes(entry.error_code)){s.scopeDone++;s.stop=entry.error_code;discoveryFailure(c,entry.error_code);break;}}
   s.scopeDone++;onUpdate();
  }
  return !s.stop&&entries.every(x=>x.status==='ready');
 }finally{s.running=false;s.finished=new Date().toISOString();onUpdate();}
}
export function dwdReferenceSnapshot(c){
 const s=refSession(c);
 return {availability:{...session(c).availability},running:s.running,scope:[...s.scope],scope_done:s.scopeDone,finished:s.finished,stop:s.stop,rows:sameLocation(s.location,refLocation(c))?s.rows.map(x=>({...x})):[],location_changed:!!s.location&&!sameLocation(s.location,refLocation(c))};
}
const referenceNumber=v=>typeof v==='number'&&Number.isFinite(v)?new Intl.NumberFormat('de-DE',{maximumFractionDigits:2}).format(v):'—';
function referenceLocal(c,f){
 if(!f.role)return 'Nicht direkt vergleichbar';
 const e=c._state?.(f.role),raw=e?.state,unit=e?.attributes?.unit_of_measurement;
 if(raw===null||raw===undefined||String(raw).trim()===''||!Number.isFinite(Number(raw))||!f.units.includes(unit))return 'Nicht verfügbar';
 return referenceNumber(Number(raw))+' '+unit;
}
function referenceUpdate(c,m){
 if(!m.open||m.dataset.aieDialog!=='dwd-reference')return;
 const s=dwdReferenceSnapshot(c),out=m.querySelector('[data-dwd-reference-values]'),notice=m.querySelector('[data-dwd-reference-notice]'),button=m.querySelector('[data-dwd-reference-refresh]');
 if(!out||!notice||!button)return;
 const toggle=m.querySelector('[data-dwd-instruments-toggle]');if(toggle){const enabled=dwdInstrumentsEnabled(c);toggle.textContent='Referenzen in Instrumenten: '+(enabled?'An':'Aus');toggle.setAttribute('aria-pressed',String(enabled));}
 button.disabled=s.running||session(c).busy;
 const done=s.scope_done;
 notice.textContent=s.running?'DWD-Messungen werden abgerufen · '+done+'/'+s.scope.length:s.stop?'Abruf beendet · '+(optionalStatusLabels[s.stop]||s.stop):s.location_changed?'Bezugsstandort geändert · erneut abrufen':s.finished?'Letzter Abruf: '+new Date(s.finished).toLocaleString('de-DE'):optionalStatusLabels[session(c).availability.status]+' · Noch keine Referenzdaten geladen.';
 out.innerHTML=dwdReferenceFields.map(f=>{
  const v=s.rows.find(x=>x.id===f.id),valid=v?.value!==undefined,age=valid?Math.floor(Math.max(0,Date.now()-Date.parse(v.data_time))/60000):null;
  const status=valid&&session(c).availability.status!=='ready'?'stale':v?.status||'not_run',value=valid?referenceNumber(v.value)+' '+v.unit:statusLabel[status]||'—';
  return '<section class="dwd-ref-card"><h3>'+esc(f.label)+'</h3><div class="dwd-ref-pair"><div><small>DWD · Station</small><strong'+toneAttr(status)+'>'+esc(value)+'</strong></div><div><small>Lokale Wetterstation</small><strong>'+esc(referenceLocal(c,f))+'</strong></div></div>'+
   (valid?'<p>'+esc(v.station?'Station '+v.station:'Station nicht gemeldet')+(v.distance_km!==null?' · '+esc(referenceNumber(v.distance_km))+' km':'')+' · '+esc(age)+' min alt'+(status==='stale'?' · veraltet / nicht bestätigt':'')+(v.quality?' · '+esc(v.quality):'')+'</p><p>Messzeit: '+esc(new Date(v.data_time).toLocaleString('de-DE'))+(v.freshness===null?' · Gültigkeitsflag nicht gemeldet':'')+'</p>':v?.error_code?'<p'+toneAttr('partial')+'>'+esc(v.error_code)+'</p>':'')+'</section>';
 }).join('');
}
export function openDwdReference(c,asset){
 forgetProDiagnosticParent(c);const m=c.shadowRoot.querySelector('.menu');if(!m)return;
 c._effectsPreview?.destroy?.();c._effectsPreview=null;
 delete m.dataset.diagnosticDialog;delete m.dataset.rainDialog;delete m.dataset.instrumentDialog;c._diagnosticToken=(c._diagnosticToken||0)+1;c._aieToken=(c._aieToken||0)+1;
 m.dataset.aieDialog='dwd-reference';m.hidden=false;m.setAttribute('aria-label','DWD · Referenzmessungen');
 m.querySelector('.menubox').innerHTML='<div class="menutitle"><span>DWD · Referenzmessungen</span><button data-close-menu aria-label="Schließen"><img class="premium-close-icon" src="'+asset('close-premium')+'" alt=""></button></div><button class="me-back" data-aie-tab="settings"><img src="'+asset('system-chevron-silver')+'" alt=""><span>Zurück</span></button><div class="dwd-ref-main"><p>Amtliche Stationsmessungen am HA-Bezugsstandort über WeatherRouter. Die lokale Station bleibt unverändert. Messzeiten, Entfernungen und Messintervalle können abweichen.</p><button class="me-edit" data-dwd-instruments-toggle aria-pressed="true">Referenzen in Instrumenten: An</button><button class="me-edit" data-dwd-reference-refresh>Referenzdaten abrufen</button><div role="status" aria-live="polite" data-dwd-reference-notice></div><div data-dwd-reference-values></div><p>Stationsdruck ist nicht mit reduziertem Meeresspiegeldruck vergleichbar. 10-Minuten-Niederschlag und Sonnenscheindauer sind keine lokalen Tages- oder Ratenwerte.</p></div>';
 m.querySelector('.menubox').scrollTop=0;if(!m.open)m.showModal();m.focus({preventScroll:true});referenceUpdate(c,m);
}
export function dwdReferenceClick(c){
 const m=c.shadowRoot.querySelector('.menu');if(!m?.open||m.dataset.aieDialog!=='dwd-reference')return;
 const token=c._aieToken;
 return refreshDwdReference(c,{onUpdate:()=>{if(c.shadowRoot.querySelector('.menu')===m)notifyRouterView(c);},shouldContinue:()=>m.open&&m.dataset.aieDialog==='dwd-reference'&&token===c._aieToken&&c.shadowRoot.querySelector('.menu')===m});
}
/* Optional reference strips: no HA entities, no historical series and no AIE input. */
const instrumentKeys={
 temperature:['temperature'],wind_speed:['wind_speed','wind_gusts','wind_direction'],wind_gust:['wind_gusts'],wind_direction:['wind_direction'],
 humidity:['relative_humidity','dew_point'],dew_point:['dew_point'],pressure:['station_pressure'],rain:['precipitation_10min'],rain_rate:['precipitation_10min'],illuminance:['sunshine_10min']
};
const shortNames={temperature:'Temperatur',wind_speed:'Wind',wind_gusts:'Böen',wind_direction:'Richtung',relative_humidity:'Feuchte',dew_point:'Taupunkt',station_pressure:'Stationsdruck',precipitation_10min:'Niederschlag · 10 min',sunshine_10min:'Sonnenschein · 10 min'};
const instrumentStorageKey=c=>'wsp.dwd.reference:'+String(c._config?.storage_key||c._config?.title||'Wetterstation');
export function dwdInstrumentsEnabled(c){
 const s=refSession(c),key=instrumentStorageKey(c);
 if(s.enabledKey!==key){s.enabledKey=key;s.enabled=true;try{s.enabled=globalThis.localStorage?.getItem(key)!=='off';}catch{}}
 return s.enabled!==false;
}
export function toggleDwdInstruments(c){
 const enabled=!dwdInstrumentsEnabled(c),s=refSession(c);s.enabled=enabled;s.instrumentAt=null;
 try{globalThis.localStorage?.setItem(instrumentStorageKey(c),enabled?'on':'off');}catch{}
 notifyRouterView(c);if(enabled)void updateOptionalRouter(c).then(()=>updateDwdInstrumentReferences(c));
 return enabled;
}
function instrumentFields(c){
 // DWD-001: the reference overview shows every offered station reference, also without a local counterpart.
 if(c._preset==='dwd_overview')return [...dwdReferenceFields];
 const e=c._config?.entities||{},keys=new Set();
 for(const role of Object.keys(instrumentKeys)){
  if(e[role]||role==='rain'&&e.rain_total)for(const key of instrumentKeys[role])keys.add('weather.observation.'+key);
 }
 return dwdReferenceFields.filter(f=>keys.has(f.id));
}
export function dwdInstrumentRows(c,k,now=Date.now()){
 if(c._dwdView!==true||!dwdInstrumentsEnabled(c)||optionalAbsent(session(c)))return [];
 const s=dwdReferenceSnapshot(c),wanted=instrumentKeys[k]||[];
 return wanted.flatMap(key=>{
  const id='weather.observation.'+key,r=s.rows.find(x=>x.id===id);
  if(!r||r.value===undefined)return [];
  const age=Math.floor((now-Date.parse(r.data_time))/60000);
  if(!Number.isFinite(age)||age<0)return [];
  const status=r.status==='stale'||s.availability.status!=='ready'||age>120?'stale':r.status==='partial'?'partial':r.freshness===null?'unconfirmed':'ready';
  let value=r.value,unit=r.unit;
  if(['wind_speed','wind_gusts'].includes(key)){
   const target=c._config?.wind_unit==='m/s'?'m/s':'km/h';
   if(unit!==target){value=unit==='m/s'?value*3.6:value/3.6;unit=target;}
  }
  return [{id,label:shortNames[key],value,unit,age_minutes:age,status,data_time:r.data_time,station:r.station,distance_km:r.distance_km}];
 });
}
export function dwdInstrumentSlot(k){
 if(!instrumentKeys[k])return '';
 return '<div class="dwd-instrument-reference" data-dwd-instrument="'+esc(k)+'" hidden></div>';
}
export function paintDwdInstruments(c){
 const nodes=c.shadowRoot?.querySelectorAll('[data-dwd-instrument]')||[];
 for(const n of nodes){
  const rows=dwdInstrumentRows(c,n.dataset.dwdInstrument);
  const html=rows.length?'<div class="dwd-instrument-title">DWD · Referenzmessungen</div>'+rows.map(r=>{
   const note=r.status==='stale'?' · veraltet':r.status==='partial'?' · eingeschränkt':r.status==='unconfirmed'?' · Aktualität offen':'';
   return '<div class="dwd-instrument-line" data-dwd-reference-state="'+r.status+'" title="'+esc((r.station?'Station '+r.station+' · ':'')+(r.distance_km!==null?referenceNumber(r.distance_km)+' km · ':'')+new Date(r.data_time).toLocaleString('de-DE')+note)+'"><span>'+esc(r.label)+'</span><strong>'+esc(referenceNumber(r.value)+' '+r.unit)+'</strong><small>'+esc(r.age_minutes+' min'+(r.distance_km!==null?' · '+referenceNumber(r.distance_km)+' km':'')+note)+'</small></div>';
  }).join(''):'';
  if(n.innerHTML!==html)n.innerHTML=html;n.hidden=!rows.length;
 }
 const summary=c.shadowRoot?.querySelector('[data-dwd-view-summary]');
 if(summary){
  const show=c._dwdView===true&&['clean','ambient'].includes(c._preset)&&!optionalAbsent(session(c))&&dwdInstrumentsEnabled(c);
  const rows=show?[...new Map(Object.keys(instrumentKeys).flatMap(k=>dwdInstrumentRows(c,k)).map(r=>[r.id,r])).values()]:[];
  const html='<div class="dwd-instrument-title">DWD · Stationsvergleich</div>'+(rows.length?rows.map(r=>'<div class="dwd-instrument-line" data-dwd-reference-state="'+r.status+'"><span>'+esc(r.label)+'</span><strong>'+esc(referenceNumber(r.value)+' '+r.unit)+'</strong><small>'+esc(r.age_minutes+' min'+(r.status==='ready'?'':' · '+(r.status==='stale'?'veraltet':'eingeschränkt')) )+'</small></div>').join(''):'<small>Noch keine DWD-Referenzmessungen verfügbar.</small>');
  if(summary.innerHTML!==html)summary.innerHTML=html;summary.hidden=!show;
 }
}
// Reuse the reference dialog's session and requests. No timer, no polling of
// unsupported capabilities. A manually retrieved fresh session avoids duplicates.
export async function updateDwdInstrumentReferences(c,{now=Date.now()}={}){
 const s=refSession(c),diag=session(c),loc=refLocation(c);
 if(c._dwdView!==true||c.isConnected===false||globalThis.document?.visibilityState==='hidden'||!dwdInstrumentsEnabled(c)||!loc||diag.availability.status!=='ready'||diag.busy||diag.autoTask||s.running||warningSession(c).running||moonViewSession(c).running||roadSession(c).running)return false;
 const fields=instrumentFields(c).filter(f=>diag.catalog.some(x=>x.id===f.id&&eligible(x)&&x.types.includes('value')&&x.contexts.includes('point')));
 if(!fields.length)return false;
 const key=JSON.stringify([loc.latitude,loc.longitude,fields.map(f=>f.id)]);
 if(s.instrumentKey!==key){s.instrumentKey=key;s.instrumentAt=null;}
 if(s.instrumentAt!==null&&now-s.instrumentAt<900000)return false;
 const cached=sameLocation(s.location,loc)?s.rows:[];
 const due=fields.filter(f=>{const r=cached.find(x=>x.id===f.id);return !r?.attempted_at||now-Date.parse(r.attempted_at)>=900000;});
 if(!due.length)return false;
 s.instrumentAt=now;
 return refreshDwdReference(c,{fields:due,background:true,onUpdate:()=>notifyRouterView(c),shouldContinue:()=>c.isConnected!==false&&globalThis.document?.visibilityState!=='hidden'&&c._dwdView===true&&dwdInstrumentsEnabled(c)&&connected(hass(c))&&diag.availability.status==='ready'});
}
export const dwdInstrumentCSS=`
.dwd-instrument-reference[hidden]{display:none!important}
.dwd-instrument-reference{box-sizing:border-box;min-width:0;grid-column:1/-1;align-self:stretch;border-top:1px solid #bca77345;padding:5px 2px 2px;margin-top:3px;color:#c5d6e2;font:400 11px/1.35 system-ui,sans-serif;text-align:left;overflow-wrap:anywhere}
.dwd-instrument-title{color:#d9bd84;font-weight:600;letter-spacing:.02em;margin-bottom:3px}
.dwd-instrument-line{display:flex;align-items:baseline;flex-wrap:wrap;gap:2px 7px;min-width:0}
.dwd-instrument-line strong{margin-inline-start:auto;color:#d9e7f1;font-weight:600;font-variant-numeric:tabular-nums}
.dwd-instrument-line small{color:#a7bac8;font-size:10px}
.dwd-instrument-line[data-dwd-reference-state=stale] strong,.dwd-instrument-line[data-dwd-reference-state=stale] small,.dwd-instrument-line[data-dwd-reference-state=partial] small,.dwd-instrument-line[data-dwd-reference-state=unconfirmed] small{color:#e2bb79}
.overview[data-preset=one_pager] .dwd-instrument-reference{display:none!important}
`;

/* DWD CAP warning view. Distinguish provider evidence, time and spatial
   matching from a blanket all-clear. No persistent data or parallel poll. */
const warningCapability='weather.warning.official',warningSessions=new WeakMap(),warningTTL=300000;
const warningSeverity={unknown:'Nicht angegeben',minor:'Gering',moderate:'Mittel',severe:'Schwer',extreme:'Extrem'};
const warningRank={unknown:0,minor:1,moderate:2,severe:3,extreme:4};
function warningSession(c){
 if(!warningSessions.has(c))warningSessions.set(c,{location:null,running:false,result:null,attemptAt:null,receivedAt:null,lastCompleteAt:null,error:null,invalidated:false});
 return warningSessions.get(c);
}
const warningCatalog=c=>session(c).catalog.find(x=>x.id===warningCapability&&eligible(x)&&x.types.includes('hazard_feed')&&x.contexts.includes('point'));
const officialWarningStates=['active_warnings','no_active_warnings','partial_geography','coverage_unconfirmed','location_required'],warningSourceOk=['ready','unchanged','cache_hit'];
const warningText=(x,max=12000)=>typeof x==='string'?x.trim().slice(0,max):'';
const warningTime=x=>date(x);
const warningEvidenceCounters=s=>Object.fromEntries(['assessment_version','input_event_count','active_event_count','announced_event_count','proven_outside_count','official_id_resolved_count','unresolved_potentially_relevant_count','evaluation_complete','local_evaluation_complete','output_truncated','source_fresh'].filter(k=>['number','boolean'].includes(typeof s[k])).map(k=>[k,s[k]]));
export function normalizeDwdWarnings(raw){
 if(raw?.schema!==schema('resolve')||raw.contract_version!==1||raw.capability!==warningCapability)throw {code:'contract_mismatch'};
 if(raw.status!=='ready')throw {code:safeCode(raw.unavailable?.code)||'not_available'};
 const payload=raw.resource?.payload,prov=raw.provenance;
 if(raw.resource?.type!=='hazard_feed'||!Array.isArray(payload?.events))throw {code:'contract_mismatch'};
 const single=prov?.provider_id==='dwd'&&prov?.source_class==='warning';
 const aggregate=Array.isArray(prov?.sources)&&prov.sources.some(x=>x.provider_id==='dwd'&&x.source_class==='warning');
 const dwdSource=Array.isArray(payload.source_diagnostics)?payload.source_diagnostics.find(x=>x.provider_id==='dwd'&&x.capability_id==='official_weather_warnings'):null;
 if(!single&&!aggregate)throw {code:'dwd_source_not_confirmed'};
 const spatial=single?payload.spatial_filter:dwdSource?.spatial_filter;
 // Official point matching is performed by WR; never infer from a global feed.
 if(spatial?.mode!=='point'||spatial.event_relevance_evidence!=='runtime_event_geometry'||
    !Number.isInteger(spatial.matched_event_count)||spatial.matched_event_count<0)throw {code:'point_evidence_missing'};
 const assessment=assessSpatial(spatial),reasons=[];let incomplete=assessment.geography_limited;
 if(incomplete)reasons.push('missing_geometry');
 const items=[],seen=new Set();let dwdCount=0;
 for(const ev of payload.events){
  const source=ev?.provenance;
  if(aggregate&&source?.provider_id!=='dwd')continue;
  if(single&&source?.provider_id&&source.provider_id!=='dwd'){incomplete=true;continue;}
  dwdCount++;
  const id=warningText(ev?.id,512),headline=warningText(ev?.headline,500);
  if(!id||!headline||!warningText(ev?.hazard_type,120)||ev.source_semantics!=='warning_authority'){incomplete=true;continue;}
  // Actual CAP cancellation/test entries cannot become active weather warnings.
  const status=warningText(ev.status,30).toLowerCase(),messageType=warningText(ev.message_type,30).toLowerCase();
  if(status!=='actual'||!['alert','update'].includes(messageType)){incomplete=true;continue;}
  if(seen.has(id)){incomplete=true;continue;}seen.add(id);
  const from=warningTime(ev.onset)||warningTime(ev.effective),until=warningTime(ev.expires)||warningTime(ev.ends);
  if((ev.onset||ev.effective)&&!from||(ev.expires||ev.ends)&&!until||from&&until&&Date.parse(from)>Date.parse(until))incomplete=true;
  const severity=warningText(ev.severity,30).toLowerCase();
  const geometry=['Polygon','MultiPolygon'].includes(ev.geometry?.type)&&Array.isArray(ev.geometry.coordinates)?ev.geometry:null;
  items.push({id,headline,event:warningText(ev.event,250),severity:Object.hasOwn(warningSeverity,severity)?severity:'unknown',
   area:warningText(ev.area_desc,2000),description:typeof ev.description==='string'?ev.description:'',instruction:typeof ev.instruction==='string'?ev.instruction:'',
   from,until,sent:warningTime(ev.sent),level:officialLevel(ev),relevance:'local',sender:warningText(ev.sender_name,500),geometry_attribution:warningText(ev.geometry_attribution,1000),...(geometry?{geometry}:{})});
 }
 if(dwdCount!==spatial.matched_event_count||items.length!==dwdCount||payload.time_normalization_error){incomplete=true;reasons.push('incomplete_events');}
 // DWD-004: WR >= 1.0.5.7 reports a source-local DWD assessment. Only then can an
 // unrelated aggregate failure be separated from DWD; older routers stay conservative.
 const official=officialWarningStates.includes(spatial.official_warning_status)?spatial.official_warning_status:null;
 const sourceStatus=typeof spatial.source_status==='string'?safeCode(spatial.source_status):null,sourceOk=sourceStatus===null||warningSourceOk.includes(sourceStatus);
 if(official){
  if(!sourceOk){incomplete=true;reasons.push('source_error');}
  if(official==='coverage_unconfirmed'){incomplete=true;reasons.push('coverage_unconfirmed');}
  if(official==='partial_geography'&&!reasons.includes('missing_geometry')){incomplete=true;reasons.push('missing_geometry');}
  if(official==='location_required'||official==='active_warnings'&&dwdCount===0||official!=='active_warnings'&&dwdCount>0||official==='no_active_warnings'&&spatial.authority_coverage_status!=='municipality_coverage_proven'){incomplete=true;reasons.push('status_contradiction');}
 }
 if(spatial.assessment_version===2&&!assessment.complete){incomplete=true;if(!reasons.length)reasons.push('incomplete_events');}
 const dwdComplete=!!official&&!incomplete;
 if(raw.routing?.degraded===true&&!dwdComplete){incomplete=true;reasons.push('aggregate_degraded');}
 const noMatches=spatial.matched_event_count===0&&(official?official==='no_active_warnings'&&spatial.authority_coverage_status==='municipality_coverage_proven'&&sourceOk:spatial.zero_matches_mean==='no_active_matching_warning_not_outside_coverage'&&spatial.authority_coverage_status==='municipality_coverage_proven'&&sourceOk);
 if(!items.length&&!noMatches){incomplete=true;if(!reasons.includes('coverage_unconfirmed'))reasons.push('zero_matches_not_confirmed');}
 if(incomplete&&!reasons.length)reasons.push('incomplete_events');
 return {items,incomplete,no_matches:noMatches,source_stale:raw.freshness?.stale===true,fetched_at:warningTime(raw.freshness?.fetched_at),evidence:{...warningEvidenceCounters(spatial),location_valid:true,point_match:true,dwd_source_confirmed:true,matched_event_count:spatial.matched_event_count,excluded_missing_geometry:Number.isInteger(spatial.excluded_missing_geometry)?spatial.excluded_missing_geometry:null,authority_coverage_status:['event_match_proven','municipality_coverage_proven','regional_declared','unknown'].includes(spatial.authority_coverage_status)?spatial.authority_coverage_status:null,official_warning_status:official,source_status:sourceStatus,source_reason:typeof spatial.source_reason==='string'?safeCode(spatial.source_reason):null,dwd_specific_complete:dwdComplete,aggregate_degraded:raw.routing?.degraded===true,source_count:Number.isInteger(payload.source_count)?payload.source_count:null,candidate_count:Number.isInteger(raw.routing?.candidate_count)?raw.routing.candidate_count:null,reasons}};
}
export function dwdWarningSnapshot(c,now=Date.now()){
 const s=warningSession(c),diag=session(c),loc=refLocation(c),same=sameLocation(s.location,loc),r=same&&!optionalAbsent(diag)?s.result:null;
 const age=r&&s.receivedAt!==null?Math.max(0,now-s.receivedAt):null;
 const stale=!!r&&(s.invalidated||diag.availability.status!=='ready'||age>warningTTL||r.source_stale||!!s.error);
 const items=(r?.items||[]).map(x=>({...x,period:warningPeriod(x,now)}))
   .sort((a,b)=>(a.period==='expired')-(b.period==='expired')||warningRank[b.severity]-warningRank[a.severity]||a.headline.localeCompare(b.headline,'de'));
 const relevant=items.filter(x=>x.period==='active'),count=relevant.length;
 const status=optionalAbsent(diag)?'optional':!loc?'location_missing':stale?'stale':diag.availability.status!=='ready'?'unavailable':!warningCatalog(c)?'unsupported':s.running&&!r?'loading':s.error?'unavailable':!r?'not_checked':r.incomplete?'partial':count?'warnings':r.no_matches?'no_matching_warnings':'partial';
 const regional_count=same?(s.catalogue?.events||[]).filter(x=>x.relevance==='regional'&&warningPeriod(x,now)==='active').length:0;
 return {status:status==='partial'&&!r?.incomplete&&items.some(x=>x.period==='upcoming')?'announced':status,reason:r?.incomplete?r.evidence?.reasons?.[0]||null:null,running:s.running,count,regional_count,items,last_complete_at:same?s.lastCompleteAt||null:null,checked_at:r?(r.checked_at||(s.receivedAt!==null?new Date(s.receivedAt).toISOString():null)):null,error:same?s.error:null,partial:!!r?.incomplete,evidence:r?.evidence||null,location_valid:!!loc,retry_after_seconds:s.attemptAt===null?0:Math.ceil(Math.max(0,30000-(now-s.attemptAt))/1000)};
}
export function warningCatalogue(c){const s=warningSession(c);return sameLocation(s.location,refLocation(c))?s.catalogue:null;}
export function applyWarningCatalogue(c,raw){
 if(raw?.schema!=='weather_router.consumer.warning_center.v1'||raw.contract_version!==1||raw.provider_id!=='dwd'||raw.status!=='available'||!Array.isArray(raw.events))throw {code:'contract_mismatch'};
 const s=warningSession(c),events=raw.events.filter(x=>x.relevance==='local');
 const normalized=normalizeDwdWarnings({schema:schema('resolve'),contract_version:1,capability:warningCapability,status:'ready',
  provenance:{provider_id:'dwd',source_class:'warning'},resource:{type:'hazard_feed',payload:{events,spatial_filter:raw.spatial_filter}},freshness:{stale:raw.source_stale===true,fetched_at:raw.last_success_at}});
 s.location=refLocation(c);s.catalogue=raw;s.result={...normalized,evidence:{...normalized.evidence,aggregate_degraded:s.result?.evidence?.aggregate_degraded===true},checked_at:raw.last_success_at};s.receivedAt=Date.now();s.invalidated=false;if(!normalized.incomplete&&!normalized.source_stale)s.lastCompleteAt=raw.last_success_at;
 return normalized;
}
/* DWD-004: evaluates an already received warning point response (full check). No request, no raw payload, no coordinates. */
export function assessWarningResponse(result){
 try{const n=normalizeDwdWarnings(result),items=n.items.map(x=>({...x,period:warningPeriod(x)})),count=items.filter(x=>x.period==='active').length,announced=items.filter(x=>x.period==='upcoming').length;return {status:result.freshness?.stale===true?'stale':n.incomplete?'partial':count?'warnings':announced?'announced':n.no_matches?'no_matching_warnings':'partial',count,announced_count:announced,evidence:n.evidence};}
 catch(x){return {status:'not_assessable',error_code:safeCode(x?.code)||'assessment_error'};}
}
function warningDiagnostic(c){
 const w=dwdWarningSnapshot(c),full=session(c).events.filter(e=>e.kind==='resolve'&&e.capability===warningCapability&&e.warning_assessment).at(-1)||null;
 return {status:w.status,reason:w.reason,count:w.count,checked_at:w.checked_at,last_complete_at:w.last_complete_at,dialog_checked:!!w.checked_at,error:w.error,partial:w.partial,location_valid:w.location_valid,evidence:w.evidence,
  full_check:full?{at:full.at,transport_status:full.status,degraded:full.degraded,candidate_count:full.candidate_count,...full.warning_assessment}:null};
}
export async function updateDwdWarnings(c,{force=false,now=Date.now()}={}){
 const s=warningSession(c),diag=session(c),loc=refLocation(c),cap=warningCatalog(c);
 if(c.isConnected===false||!loc||!cap||diag.availability.status!=='ready'||diag.busy||diag.autoTask||refSession(c).running||s.running||moonViewSession(c).running||roadSession(c).running||(!force&&globalThis.document?.visibilityState==='hidden'))return false;
 if(!sameLocation(s.location,loc)){s.location=loc;s.result=null;s.catalogue=null;s.lastCompleteAt=null;s.error=null;s.attemptAt=null;s.receivedAt=null;s.invalidated=false;}
 if(s.attemptAt!==null&&now-s.attemptAt<(force?30000:warningTTL))return false;
 s.running=true;s.attemptAt=now;s.error=null;notifyRouterView(c);
 try{
  const result=await call(hass(c),{...resolveRequest(cap,loc),requirements:{resource_types:['hazard_feed'],source_classes:['warning']}});
  if(c.isConnected===false||!connected(hass(c))||!sameLocation(loc,refLocation(c))||diag.availability.status!=='ready'){s.invalidated=true;return false;}
  s.result=normalizeDwdWarnings(result);s.receivedAt=Date.now();s.invalidated=false;if(!s.result.incomplete&&!s.result.source_stale)s.lastCompleteAt=s.result.fetched_at||new Date(s.receivedAt).toISOString();
  if(diag.warningCenter){try{const raw=await call(hass(c),{type:requestType('warning_center'),contract_version:1,context:{type:'point',latitude:loc.latitude,longitude:loc.longitude},consumer_id:'weather_station_premium',radius_km:Math.max(10,Math.min(150,Number(c._config?.pro?.observation_radius_km)||30)),include_history:false});if(sameLocation(loc,refLocation(c)))applyWarningCatalogue(c,raw);}catch{}}
  return true;
 }catch(e){s.error=safeCode(e?.code)||'warning_error';s.invalidated=true;if(['ha_disconnected','unknown_command'].includes(s.error))discoveryFailure(c,s.error);return false;}
 finally{s.running=false;notifyRouterView(c);}
}
export function dwdWarningLabel(w){
 const lim=w.reason==='coverage_unconfirmed'?'Gebietsabdeckung nicht bestätigt':w.reason==='source_error'?'DWD-Warnquelle gestört':w.reason==='missing_geometry'?'Gebiet nicht vollständig zuordenbar':null;
 if(w.count)return w.count+' Warnmeldung'+(w.count===1?'':'en')+(w.items?.some(x=>x.period==='active'&&x.level)?' · Warnstufe '+Math.max(...w.items.filter(x=>x.period==='active').map(x=>x.level||0)):' · Warnstufe offen')+(w.status==='stale'?' · veraltet':w.status==='partial'?' · '+(lim||'eingeschränkt'):'');
 return w.status==='partial'&&lim?lim:warningStateLabel[w.status];
}
const warningStateLabel={announced:'Angekündigte Warnungen',optional:'WeatherRouter · optional',location_missing:'Bezugsstandort fehlt',stale:'Letzter Abruf nicht aktuell',unavailable:'Warnstatus nicht verfügbar',unsupported:'DWD-Warnungen nicht angeboten',loading:'Wird geladen …',not_checked:'Noch nicht abgefragt',partial:'Warnstatus eingeschränkt',warnings:'Amtliche Warnmeldungen',no_matching_warnings:'Örtliche Warnprüfung vollständig · keine aktive Warnung'};
export function dwdWarningBanner(asset){return '<button type="button" class="dwd-warning-banner" data-open-dwd-warnings hidden>'+(asset?'<img data-warning-emblem src="'+esc(asset('weather'))+'" alt="">':'')+'<span>Amtliche Wetterwarnungen</span><strong data-dwd-warning-summary></strong><span aria-hidden="true">›</span></button>';}
export function warningCenterMenu(c){return (hass(c)?.config?.components?.includes('weather_router')||session(c).availability.status==='ready')?'<button class="choice view-choice" data-open-dwd-warnings><ha-icon icon="mdi:alert-outline"></ha-icon><span>Amtliche Wetterwarnungen<small>Warnungscenter · Standort, Umgebung & Verlauf</small></span><span>›</span></button>':'';}
export function paintDwdWarnings(c){
 const root=c.shadowRoot,b=root?.querySelector('.dwd-warning-banner[data-open-dwd-warnings]');
 if(!b){const m=root?.querySelector('.menu');if(m?.open&&m.dataset.aieDialog==='dwd-warnings')warningViewUpdate(c,m);c._warningCenter?.paint?.();return;}
 const w=dwdWarningSnapshot(c),known=!!warningCatalog(c)||!!warningSession(c).result;
 const label=!w.count&&!w.regional_count&&w.evidence?.aggregate_degraded&&['no_matching_warnings','announced'].includes(w.status)?'Zusätzliche Quellenprüfung eingeschränkt · DWD vollständig geprüft':dwdWarningLabel(w);
 b.hidden=!known||w.status==='optional'||(!w.regional_count&&!w.evidence?.aggregate_degraded&&['no_matching_warnings','announced'].includes(w.status));b.dataset.warningState=w.status;
 b.classList.toggle('dwd-warning-status-only',!w.count&&!w.regional_count);b.setAttribute('aria-label',w.count?'Amtliche Wetterwarnungen · '+label:w.regional_count?'Umgebung · '+w.regional_count+' Warnungen':'Warnprüfung · '+label);b.title=label;
 const image=b.querySelector('[data-warning-emblem]');if(image&&c._asset){const src=c._asset(w.count||w.regional_count?hazardArtwork(warningHazard(w.items.find(x=>x.period==='active')||{})):'info');if(image.getAttribute('src')!==src)image.setAttribute('src',src);}
 const n=b.querySelector('[data-dwd-warning-summary]'),summary=!w.count&&w.regional_count?'Umgebung · '+w.regional_count+' Warnungen':label;if(n&&n.textContent!==summary)n.textContent=summary;const m=root.querySelector('.menu');if(m?.open&&m.dataset.aieDialog==='dwd-warnings')warningViewUpdate(c,m);c._warningCenter?.paint?.();
}
const warningReasonLabels={missing_geometry:'Warnmeldungen ohne prüfbare Geometrie vorhanden.',aggregate_degraded:'Mindestens eine weitere Router-Quellenabfrage war eingeschränkt. DWD hat geantwortet.',coverage_unconfirmed:'Örtliche Abdeckung des DWD-Warngebiets nicht bestätigt.',source_error:'Die DWD-Warnquelle meldet einen Fehler oder ist nicht aktuell geprüft.',status_contradiction:'DWD-Status und Meldungen widersprechen sich.',incomplete_events:'Nicht alle Ereignisse waren vollständig auswertbar.',zero_matches_not_confirmed:'Leere Antwort ohne bestätigten räumlichen Nachweis.'};
const warningDate=x=>x?new Date(x).toLocaleString('de-DE',{dateStyle:'short',timeStyle:'short'}):'Nicht angegeben';
const periodLabels={active:'Im Gültigkeitszeitraum',upcoming:'Angekündigt',expired:'Abgelaufen',unknown:'Gültigkeit nicht vollständig angegeben'};
export function warningCards(w){
 const relevant=w.items.filter(x=>x.period!=='expired'),expired=w.items.filter(x=>x.period==='expired');
 const card=x=>'<details class="dwd-warning-card" data-warning-severity="'+x.severity+'"><summary><span class="dwd-warning-level">'+esc(warningSeverity[x.severity])+' · '+esc(periodLabels[x.period])+'</span><strong>'+esc(x.headline)+'</strong><small>'+esc(x.from?'Ab '+warningDate(x.from):'Beginn nicht angegeben')+' · '+esc(x.until?'Bis '+warningDate(x.until):'Ende nicht angegeben')+'</small></summary><div class="dwd-warning-detail">'+(x.area?'<p><b>Warngebiet</b> '+esc(x.area)+'</p>':'')+(x.description?'<p><b>Amtliche Beschreibung</b> '+esc(x.description)+'</p>':'')+(x.instruction?'<p><b>Hinweise des DWD</b> '+esc(x.instruction)+'</p>':'')+'<p>Quelle: Deutscher Wetterdienst · Meldung '+esc(warningDate(x.sent))+'</p></div></details>';
 return relevant.map(card).join('')+(expired.length?'<details class="dwd-warning-expired"><summary>Abgelaufene Meldungen des letzten Abrufs · '+expired.length+'</summary>'+expired.map(card).join('')+'</details>':'');
}
function warningViewUpdate(c,m){
 if(!m.open||m.dataset.aieDialog!=='dwd-warnings')return;
 const w=dwdWarningSnapshot(c),out=m.querySelector('[data-warning-list]'),notice=m.querySelector('[data-warning-notice]'),button=m.querySelector('[data-warning-refresh]');
 if(!out||!notice||!button)return;
 notice.dataset.warningState=w.status;const statusHtml='<strong>'+esc(warningStateLabel[w.status])+'</strong>'+(w.count?' · '+esc(w.count)+' Meldungen':'')+'<small>Letzter bestätigter Abruf: '+esc(warningDate(w.checked_at))+'</small>'+(w.error?'<small>Fehler: '+esc(w.error)+'</small>':'')+(w.location_valid?'<small>HA-Bezugsstandort vorhanden.</small>':'')+(w.evidence?.point_match?'<small>DWD-Punktabfrage bestätigt · '+esc(w.evidence.matched_event_count)+' passende Meldungen.</small>':'')+(w.evidence?.authority_coverage_status==='unknown'?'<small>Gebietsabdeckung nicht separat bestätigt.</small>':w.evidence?.authority_coverage_status==='municipality_coverage_proven'?'<small>Örtliche DWD-Gebietsabdeckung bestätigt.</small>':'')+(w.evidence?.dwd_specific_complete&&w.evidence?.aggregate_degraded?'<small>Andere Router-Quelle eingeschränkt · DWD-Auswertung vollständig.</small>':'')+(w.evidence?.reasons||[]).map(x=>'<small>'+esc(warningReasonLabels[x]||x)+'</small>').join('');if(notice.innerHTML!==statusHtml)notice.innerHTML=statusHtml;
 const html=warningCards(w);if(out._warningHtml!==html){out._warningHtml=html;out.innerHTML=html;}
 button.disabled=w.running||session(c).busy||refSession(c).running||!warningCatalog(c)||w.retry_after_seconds>0;
 if(m._warningCooldownTimer){clearTimeout(m._warningCooldownTimer);m._warningCooldownTimer=null;}
 if(w.retry_after_seconds>0)m._warningCooldownTimer=setTimeout(()=>{m._warningCooldownTimer=null;if(m.open&&m.dataset.aieDialog==='dwd-warnings')warningViewUpdate(c,m);},w.retry_after_seconds*1000);
 button.textContent=w.running?'Warnungen werden abgerufen …':w.retry_after_seconds>0?'Erneut in '+w.retry_after_seconds+' s':'Warnungen aktualisieren';
}
export function openDwdWarnings(c,asset,options={}){
 return import('./warning-center.js?v=3.8.62').then(m=>m.openWarningCenter(c,asset,options));
}
function legacyOpenDwdWarnings(c,asset,{fromOverview=false}={}){
 forgetProDiagnosticParent(c);const m=c.shadowRoot.querySelector('.menu');if(!m)return;
 c._effectsPreview?.destroy?.();c._effectsPreview=null;
 delete m.dataset.diagnosticDialog;delete m.dataset.rainDialog;delete m.dataset.instrumentDialog;c._diagnosticToken=(c._diagnosticToken||0)+1;c._aieToken=(c._aieToken||0)+1;
 m.dataset.aieDialog='dwd-warnings';m.hidden=false;m.setAttribute('aria-label','Amtliche Wetterwarnungen');
 m.querySelector('.menubox').innerHTML='<div class="menutitle"><span>Amtliche Wetterwarnungen</span><button data-close-menu aria-label="Schließen"><img class="premium-close-icon" src="'+asset('close-premium')+'" alt=""></button></div><button class="me-back" '+(fromOverview?'data-close-menu':'data-aie-tab="settings"')+'><img src="'+asset('system-chevron-silver')+'" alt=""><span>Zurück</span></button><div class="dwd-warning-main"><div class="dwd-warning-source">Deutscher Wetterdienst · HA-Bezugsstandort</div><div class="dwd-warning-notice" data-warning-notice role="status" aria-live="polite"></div><button class="me-edit" data-warning-refresh>Warnungen aktualisieren</button><div data-warning-list></div><p>Die Ansicht zeigt über WeatherRouter räumlich zugeordnete DWD-Meldungen. Ein leerer oder eingeschränkter Feed ist keine allgemeine Entwarnung.</p></div>';
 m.querySelector('.menubox').scrollTop=0;if(!m.open)m.showModal();m.focus({preventScroll:true});warningViewUpdate(c,m);
 void updateOptionalRouter(c).then(()=>updateDwdWarnings(c,{force:true}));
}
export function dwdWarningClick(c){return updateDwdWarnings(c,{force:true});}
export const dwdWarningCSS=`
.dwd-warning-banner[hidden]{display:none!important}
.shell .dwd-warning-banner:has(img){grid-template-columns:28px minmax(0,1fr) auto auto}
.dwd-warning-banner>img{width:28px;height:28px;object-fit:contain}
.shell .dwd-warning-banner.dwd-warning-status-only{width:44px;min-height:44px;align-self:flex-end;display:grid;place-items:center;padding:6px;border:0;background:transparent;box-shadow:none}
.dwd-warning-banner.dwd-warning-status-only>:not(img){display:none}
.shell .dwd-warning-banner{box-sizing:border-box;display:grid;grid-template-columns:1fr minmax(0,1.3fr) auto;align-items:center;text-align:left;gap:6px;width:100%;margin:0 0 7px;padding:7px 10px;border:1px solid #bca16c;border-radius:8px;background:linear-gradient(180deg,#26394a,#0d1e30);color:#e1c68e;font:500 11px/1.35 system-ui}
.dwd-warning-banner strong{font:500 11px/1.35 system-ui;color:#b9c9d7;text-align:right;overflow-wrap:anywhere}
.dwd-warning-banner[data-warning-state=warnings] strong,.dwd-warning-banner[data-warning-state=partial] strong,.dwd-warning-banner[data-warning-state=stale] strong{color:#f0c47e}
.dwd-warning-banner[data-warning-state=no_matching_warnings] strong{color:#a7d8b8}
.menu[data-aie-dialog="dwd-warnings"] .dwd-warning-main{display:grid;gap:12px;min-width:0;color:#dbe5ed;font:400 13px/1.5 system-ui}
.dwd-warning-main .dwd-warning-source{color:#dfc58e;font-weight:600}
.dwd-warning-main .dwd-warning-notice{display:grid;gap:4px;padding:12px;border:1px solid #a68e60;border-radius:9px;background:linear-gradient(180deg,#233849,#132435)}
.dwd-warning-notice[data-warning-state=warnings] strong,.dwd-warning-notice[data-warning-state=partial] strong,.dwd-warning-notice[data-warning-state=stale] strong{color:#efc16b}
.dwd-warning-notice[data-warning-state=no_matching_warnings] strong{color:#a9d8b8}
.dwd-warning-main [data-warning-list]{display:grid;gap:8px;min-width:0}
.dwd-warning-main .dwd-warning-card{border:1px solid #a68e60;border-left:3px solid #a6aeb9;border-radius:8px;background:linear-gradient(180deg,#26394a,#122234);min-width:0}
.dwd-warning-card[data-warning-severity=minor]{border-left-color:#e4cc77}
.dwd-warning-card[data-warning-severity=moderate]{border-left-color:#e8a34f}
.dwd-warning-card[data-warning-severity=severe]{border-left-color:#ed7979}
.dwd-warning-card[data-warning-severity=extreme]{border-left-color:#be8df0}
.dwd-warning-card summary{cursor:pointer;padding:11px;overflow-wrap:anywhere}
.dwd-warning-card summary strong,.dwd-warning-card summary small,.dwd-warning-level{display:block;margin:4px 0}
.dwd-warning-level{color:#e4c380;font-size:12px}
.dwd-warning-main small,.dwd-warning-main>p{color:#bacbda;font:400 12px/1.45 system-ui;overflow-wrap:anywhere}
.dwd-warning-detail{padding:0 12px 12px;display:grid;gap:10px;overflow-wrap:anywhere}
.dwd-warning-detail p{margin:0;white-space:pre-line}
.dwd-warning-detail b{display:block;color:#e3c991}
.dwd-warning-expired{color:#aeb9c4}
`;

export const dwdReferenceCSS=`
.menu[data-aie-dialog="dwd-reference"] .dwd-ref-main{display:grid;gap:10px;padding:5px 0;min-width:0;color:#dbe5ed;font:400 13px/1.45 system-ui,sans-serif}
.menu[data-aie-dialog="dwd-reference"] .dwd-ref-main p{margin:0;color:#bacbda;font:inherit;overflow-wrap:anywhere}
.menu[data-aie-dialog="dwd-reference"] .dwd-ref-main button{min-height:44px;width:100%;white-space:normal!important}
.menu[data-aie-dialog="dwd-reference"] [data-dwd-reference-values]{display:grid;gap:8px;min-width:0}
.menu[data-aie-dialog="dwd-reference"] .dwd-ref-card{border:1px solid #a68e60;border-radius:8px;background:linear-gradient(180deg,#26394a,#122234);padding:10px;display:grid;gap:7px;min-width:0}
.menu[data-aie-dialog="dwd-reference"] .dwd-ref-card h3{margin:0;color:#e3c991;font:600 14px/1.35 system-ui}
.menu[data-aie-dialog="dwd-reference"] .dwd-ref-pair{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
.menu[data-aie-dialog="dwd-reference"] .dwd-ref-pair small{display:block;color:#b9c9d7;font:400 11px/1.4 system-ui}
.menu[data-aie-dialog="dwd-reference"] .dwd-ref-pair strong{display:block;color:#edf3f8;font:600 16px/1.4 system-ui;overflow-wrap:anywhere}
.menu[data-aie-dialog="dwd-reference"] [data-pd-tone="good"]{color:#91dfa9!important;-webkit-text-fill-color:#91dfa9!important}
.menu[data-aie-dialog="dwd-reference"] [data-pd-tone="warning"]{color:#efc16b!important;-webkit-text-fill-color:#efc16b!important}
.menu[data-aie-dialog="dwd-reference"] [data-pd-tone="neutral"]{color:#aeb9c4!important}
.menu[data-aie-dialog="dwd-reference"] [data-pd-tone="info"]{color:#88c7f5!important}
.menu[data-aie-dialog="dwd-reference"] [data-pd-tone="error"]{color:#f49b9b!important}
`;
export const proDiagnosticCSS=`
 .menu.menu[data-aie-dialog="pro-diagnostics"] .pd-overall{gap:12px;padding:12px;background:#1f2c3b}
.pd-hero{display:flex;align-items:center;gap:14px;padding:12px;border:1px solid #ad8b49;border-radius:9px;background:#162631;min-width:0}
.pd-ring{display:grid;place-items:center;flex:none;width:112px;aspect-ratio:1;border-radius:50%;background:var(--pd-ring);padding:7px;box-sizing:border-box}
.pd-ring>div{display:grid;align-content:center;justify-items:center;gap:2px;width:100%;height:100%;border-radius:50%;background:#162631;color:#f5f8fc}
.pd-ring strong{font:750 clamp(17px,4vw,25px)/1 system-ui}.pd-ring small{font-size:9px;color:#c5d3df}
.pd-hero-meta{display:grid;min-width:0;gap:5px;color:#f1f5fa}.pd-hero-meta>small{text-transform:uppercase;color:#c6d3db}.pd-hero-meta>strong{font-size:14px;line-height:1.28}
.pd-hero-meta time,.pd-elapsed{font-size:12px}.pd-elapsed{display:flex;align-items:center;gap:5px}.pd-elapsed svg{width:13px;height:13px;color:#b1ccdf}
.pd-pair{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;min-width:0}.pd-tiles{row-gap:7px;margin:12px 0}
.pd-tile{display:grid;grid-template-columns:1fr auto;align-items:start;gap:5px;padding:10px;min-height:56px;border:1px solid currentColor;border-radius:9px}
.pd-tile strong{font-size:19px;line-height:1.1}.pd-tile span{grid-column:1/-1;text-transform:uppercase;font-size:10px}
.pd-tile[data-tile=ready]{color:#89DCB0;background:#163C31}.pd-tile[data-tile=observed]{color:#8ECAF5;background:#193C56}.pd-tile[data-tile=warning]{color:#F0C66C;background:#48381E}.pd-tile[data-tile=error]{color:#EF7979;background:#482328}.pd-tile[data-tile=neutral]{color:#A8B7C3;background:#263541}
.pd-metrics{display:grid;gap:8px;padding:10px;border-radius:7px;background:#142332}
.pd-metric{display:grid;grid-template-columns:1fr auto;gap:2px 6px;align-items:baseline;color:#eef3f8;font-size:12px}
.pd-metric b{font-variant-numeric:tabular-nums;color:#89DCB0}.pd-metric progress{grid-column:1/-1}
.menu.menu[data-aie-dialog="pro-diagnostics"] .pd-overall .pd-metric progress{height:5px;margin:3px 0;accent-color:#89DCB0}
.pd-alerts{display:grid;gap:3px;padding:8px 10px;border:1px solid #ad8b49;border-radius:7px;background:#3b3120;color:#F0C66C}.pd-alerts>strong{font-size:12px}
.menu.menu[data-aie-dialog="pro-diagnostics"] .menubox .pd-alerts button{width:100%;min-height:36px!important;display:grid!important;grid-template-columns:16px minmax(0,1fr) 12px;align-items:center;gap:7px;padding:3px 0!important;text-align:left!important;border:0!important;background:transparent!important;color:#f5e1af!important;white-space:normal!important;text-transform:none!important}
.pd-alerts button svg{width:14px;height:14px;color:#F0C66C}
.menu.menu[data-aie-dialog="pro-diagnostics"] .menubox button.pd-cockpit-action{display:grid!important;place-items:center;align-content:center;gap:7px;min-width:0;width:100%;min-height:64px!important;box-sizing:border-box;margin:0!important;padding:7px 4px!important;border:1px solid #ad8b49!important;border-radius:7px;background:#172832!important;color:#f1f5fa!important;text-shadow:none!important;text-align:center!important;white-space:normal!important;text-transform:none!important;font:550 12px/1.3 system-ui!important}
.menu.menu[data-aie-dialog="pro-diagnostics"] .menubox button.pd-cockpit-action::before,.menu.menu[data-aie-dialog="pro-diagnostics"] .menubox button.pd-cockpit-action::after{display:none!important}
.menu.menu[data-aie-dialog="pro-diagnostics"] .menubox button.pd-cockpit-action:focus-visible,.menu.menu[data-aie-dialog="pro-diagnostics"] .menubox .pd-alerts button:focus-visible{outline:2px solid #cfe7fd;outline-offset:2px}
.menu.menu[data-aie-dialog="pro-diagnostics"] .menubox button.pd-cockpit-action:disabled{opacity:.55}
.menu.menu[data-aie-dialog="pro-diagnostics"] .menubox button[data-pro-diag="overall:full"].pd-cockpit-action{background:#224056!important}
.pd-json{display:grid;gap:8px;padding:10px;border:1px solid #ad8b49;border-radius:8px;background:#1f2c3b;color:#e5cc98}
.pd-export-feedback:empty{display:none}.pd-export-feedback{padding:8px;border-radius:5px;overflow-wrap:anywhere}
.pd-export-feedback[data-result=success]{background:#19392E;border:1px solid #70BC94;color:#93DBB2}
.pd-export-feedback[data-result=error]{background:#48381E;border:1px solid #D1B478;color:#f6dfa9}
.pd-export-feedback textarea{display:block;width:100%;min-height:10em;box-sizing:border-box;background:#142332;color:#eef3f8;border:1px solid #83B5D8;margin-bottom:8px}
@media(max-width:420px){.pd-ring{width:88px;padding:6px}.pd-ring small{font-size:8px}.pd-hero{gap:10px;padding:9px}}
 .menu.menu[data-aie-dialog="pro-diagnostics"] .menutitle .pd-header-version{display:block;margin-top:3px;font:550 12px/1.35 system-ui,sans-serif;letter-spacing:.025em;text-transform:none;color:#dfc58e;text-shadow:none;overflow-wrap:anywhere}
.menu.menu[data-aie-dialog="pro-diagnostics"] .menutitle .pd-header-version[data-pd-version-match="false"]{color:#efb28c}
/* Diagnose only: directly reuse the existing premium menu width/header/close
   artwork. No absolute stacked summary boxes and no shared CSS changes. */
.menu.menu[data-aie-dialog="pro-diagnostics"] .wspdiag-main{display:grid;grid-template-columns:minmax(0,1fr);gap:10px;padding:4px 0 12px;min-width:0}
.menu.menu[data-aie-dialog="pro-diagnostics"] .wspdiag-group{min-width:0;margin:0;padding:0;border:0;background:none}
.menu.menu[data-aie-dialog="pro-diagnostics"] .wspdiag-head{display:grid;grid-template-columns:minmax(0,1fr) 44px;align-items:stretch;gap:4px;min-width:0;padding:2px 6px 2px 0;border:1.6px solid transparent;border-radius:8px;background:radial-gradient(ellipse at 30% 0%,#bfd7e525,transparent 65%) padding-box,linear-gradient(180deg,#233849,#0b1724) padding-box,linear-gradient(145deg,#d4aa69,#a07a48 15%,#f3dcb0 29%,#a27c4b 43%,#bc9057 57%,#fce2b6 73%,#9e7849 87%,#c79b62) border-box;box-shadow:inset 0 1px #ffffff18,0 2px 5px #0005}
.menu.menu[data-aie-dialog="pro-diagnostics"] .wspdiag-head:has(.wspdiag-toggle[aria-expanded=true]){background:radial-gradient(ellipse at 24% 0%,#72c6ff55,transparent 60%) padding-box,linear-gradient(155deg,#234b75,#0e2943 70%) padding-box,linear-gradient(145deg,#fff1ce,#e9cf96 22%,#fbe6b8 46%,#c99a5a 70%,#fff1ce) border-box}
.menu.menu[data-aie-dialog="pro-diagnostics"] .menubox .wspdiag-head button:is(.wspdiag-toggle,.wspdiag-info){box-sizing:border-box;position:relative!important;min-height:44px!important;height:auto;margin:0!important;border:0!important;background:transparent!important;box-shadow:none!important;text-shadow:none!important;letter-spacing:normal!important;text-transform:none!important;color:#e8edf3!important;font:500 14px/1.35 system-ui,sans-serif!important;white-space:normal!important;overflow-wrap:anywhere;filter:none!important;transform:none!important}
.menu.menu[data-aie-dialog="pro-diagnostics"] .menubox .wspdiag-head button:is(.wspdiag-toggle,.wspdiag-info)::before,.menu.menu[data-aie-dialog="pro-diagnostics"] .menubox .wspdiag-head button:is(.wspdiag-toggle,.wspdiag-info)::after{display:none!important}
.menu.menu[data-aie-dialog="pro-diagnostics"] .menubox .wspdiag-head .wspdiag-toggle{display:grid!important;grid-template-columns:minmax(0,1fr) 14px;align-items:center;gap:9px;min-width:0!important;width:100%!important;padding:9px 5px 9px 12px!important;text-align:left!important}
.menu.menu[data-aie-dialog="pro-diagnostics"] .wspdiag-toggle>span{display:block;min-width:0;white-space:normal!important;overflow-wrap:anywhere;text-align:left}
.menu.menu[data-aie-dialog="pro-diagnostics"] .menubox .wspdiag-chevron{display:block;width:14px!important;height:14px!important;object-fit:contain;transform:rotate(180deg);transition:transform .18s;flex:none}
.menu.menu[data-aie-dialog="pro-diagnostics"] :is(.wspdiag-toggle[aria-expanded=true],:is(.wspdiag-test,.pd-profile-group)[open]>summary) .wspdiag-chevron{transform:rotate(270deg)}
.menu.menu[data-aie-dialog="pro-diagnostics"] .menubox .wspdiag-head .wspdiag-info{display:grid!important;place-items:center;align-self:stretch;width:44px!important;min-width:44px!important;max-width:44px!important;padding:0!important}
.menu.menu[data-aie-dialog="pro-diagnostics"] .menubox .wspdiag-info img{display:block;width:26px!important;height:26px!important;max-width:26px!important;max-height:26px!important;object-fit:contain}
.menu.menu[data-aie-dialog="pro-diagnostics"] .menubox .wspdiag-info[aria-expanded=true] img{filter:drop-shadow(0 0 5px #e6ca88)}
.menu.menu[data-aie-dialog="pro-diagnostics"] .menubox .wspdiag-main [hidden]{display:none!important}
.menu.menu[data-aie-dialog="pro-diagnostics"] .wspdiag-note{margin:6px 0 0;padding:10px 12px;border:1px solid #bda06a77;border-left:2px solid #d5b87a;border-radius:6px;background:linear-gradient(145deg,#273744,#172333);color:#e1d6bd;font:400 12.5px/1.5 system-ui,sans-serif;overflow-wrap:anywhere}
.menu.menu[data-aie-dialog="pro-diagnostics"] .wspdiag-body{display:grid;gap:8px;min-width:0;margin-top:6px;padding:10px 12px 12px;border:1px solid #aebaca33;border-radius:7px;background:linear-gradient(145deg,#203142bb,#14202fc9);color:#dbe5ed;font:400 13px/1.45 system-ui,sans-serif;overflow-wrap:anywhere}
.menu.menu[data-aie-dialog="pro-diagnostics"] .wspdiag-body>p{margin:0;font:inherit;color:#b9c9d7}
.menu.menu[data-aie-dialog="pro-diagnostics"] .wspdiag-row,.menu.menu[data-aie-dialog="pro-diagnostics"] .wspdiag-body .pd-row{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.08fr);align-items:start;gap:10px;padding:7px 0;border-bottom:1px solid #aebaca22;min-width:0;font-size:12.5px}
.menu.menu[data-aie-dialog="pro-diagnostics"] .wspdiag-body .pd-row>span{min-width:0;color:#b9c9d7;overflow-wrap:anywhere}
.menu.menu[data-aie-dialog="pro-diagnostics"] .wspdiag-body .pd-row>b{min-width:0;text-align:right;font-weight:550;color:#eef3f8;white-space:normal;overflow-wrap:anywhere;font-variant-numeric:tabular-nums}
.menu.menu[data-aie-dialog="pro-diagnostics"] .menubox .wspdiag-body button.wspdiag-action{display:block;width:100%;margin:2px 0!important;min-height:44px!important;padding:9px 12px!important;text-align:left;color:#e8edf3!important;font:500 13px/1.4 system-ui,sans-serif!important;letter-spacing:normal!important;text-transform:none!important;white-space:normal!important;border:1.4px solid transparent!important;border-radius:6px!important;background:linear-gradient(180deg,#233849,#0b1724) padding-box,linear-gradient(145deg,#d4aa69,#a07a48 15%,#f3dcb0 29%,#a27c4b 43%,#bc9057 57%,#fce2b6 73%,#9e7849 87%,#c79b62) border-box!important;box-shadow:inset 0 1px #ffffff15!important}
.menu.menu[data-aie-dialog="pro-diagnostics"] .menubox .wspdiag-body button.wspdiag-action::before,.menu.menu[data-aie-dialog="pro-diagnostics"] .menubox .wspdiag-body button.wspdiag-action::after{display:none!important}
.menu.menu[data-aie-dialog="pro-diagnostics"] :is(.wspdiag-test,.pd-profile-group){margin:5px 0;padding:0;min-width:0}
.menu.menu[data-aie-dialog="pro-diagnostics"] .menubox :is(.wspdiag-test,.pd-profile-group)>summary{display:grid!important;grid-template-columns:minmax(0,1fr) 14px;gap:10px;align-items:center;min-height:44px!important;padding:8px 10px!important;white-space:normal!important;overflow-wrap:anywhere;list-style:none!important;cursor:pointer;font:550 13px/1.4 system-ui,sans-serif!important;text-transform:none!important;letter-spacing:normal!important;color:#dfc58e!important;background:linear-gradient(180deg,#233849,#142536)!important;box-shadow:none!important;border:1px solid #8e744e!important;border-radius:6px!important}
.menu.menu[data-aie-dialog="pro-diagnostics"] :is(.wspdiag-test,.pd-profile-group)>summary::before,.menu.menu[data-aie-dialog="pro-diagnostics"] :is(.wspdiag-test,.pd-profile-group)>summary::after,.menu.menu[data-aie-dialog="pro-diagnostics"] :is(.wspdiag-test,.pd-profile-group)>summary::-webkit-details-marker{display:none!important}
.menu.menu[data-aie-dialog="pro-diagnostics"] :is(.wspdiag-test,.pd-profile-group)[open]>summary{margin-bottom:8px}
.menu.menu[data-aie-dialog="pro-diagnostics"] .wspdiag-body label{display:grid;gap:5px;color:#dfc58e;font-weight:500;min-width:0}
.menu.menu[data-aie-dialog="pro-diagnostics"] .wspdiag-body :is(select,.pd-shell,.pd-trigger){width:100%;min-width:0;max-width:100%}
.menu.menu[data-aie-dialog="pro-diagnostics"] .wspdiag-body select{margin:6px 0;padding:10px;box-sizing:border-box}
.menu.menu[data-aie-dialog="pro-diagnostics"] .wspdiag-body :is([data-pd-notice],[data-pd-export],small){display:block;color:#b9c9d7;font-size:12px;line-height:1.5;overflow-wrap:anywhere}
.menu.menu[data-aie-dialog="pro-diagnostics"] .wspdiag-body :is([data-pd-notice],[data-pd-export]):empty{display:none}
.menu.menu[data-aie-dialog="pro-diagnostics"] .menubox .wspdiag-head button:focus-visible,.menu.menu[data-aie-dialog="pro-diagnostics"] .menubox :is(.wspdiag-test,.pd-profile-group)>summary:focus-visible{outline:2px solid #b6dfff!important;outline-offset:-2px!important}
.menu.menu[data-aie-dialog="pro-diagnostics"] .pd-profile{display:grid;min-width:0;gap:4px;padding-bottom:8px}
.menu.menu[data-aie-dialog="pro-diagnostics"] .pd-profile-group b{color:#dbe5ed;font-size:12px;font-weight:500}
.menu.menu[data-aie-dialog="pro-diagnostics"] .pd-profile-result{margin:6px 0;padding:4px 8px;border-left:2px solid #72869d;background:#10213188;border-radius:4px}
.menu.menu[data-aie-dialog="pro-diagnostics"] .pd-profile-result[data-profile-state="ready"]{border-color:#72bb9c}
.menu.menu[data-aie-dialog="pro-diagnostics"] .pd-profile-result:is([data-profile-state="unavailable"],[data-profile-state="stale"],[data-profile-state="skipped"]){border-color:#cfb272}
.menu.menu[data-aie-dialog="pro-diagnostics"] .pd-profile-result[data-profile-state="error"]{border-color:#ce8791}
 .menu.menu[data-aie-dialog="pro-diagnostics"] .pd-service-overview{display:grid;gap:6px;min-width:0;padding:5px 0 9px}
.menu.menu[data-aie-dialog="pro-diagnostics"] .pd-service-overview h3{margin:2px 0;color:#e3c991;font:600 14px/1.4 system-ui,sans-serif}
.menu.menu[data-aie-dialog="pro-diagnostics"] .pd-service-node{min-width:0}
.menu.menu[data-aie-dialog="pro-diagnostics"] .pd-service-head{display:grid;grid-template-columns:minmax(0,1fr) 44px;gap:4px;padding:2px 4px 2px 0;border-radius:7px;border:1px solid #a68e60;background:linear-gradient(180deg,#26394a,#122234)}
.menu.menu[data-aie-dialog="pro-diagnostics"] .menubox .pd-service-head button{box-sizing:border-box;position:relative!important;min-height:44px!important;margin:0!important;border:0!important;background:transparent!important;box-shadow:none!important;text-shadow:none!important;text-transform:none!important;letter-spacing:normal!important;color:#e8edf3!important;font:500 13px/1.35 system-ui,sans-serif!important;white-space:normal!important;overflow-wrap:anywhere;transform:none!important}
.menu.menu[data-aie-dialog="pro-diagnostics"] .menubox .pd-service-head button::before,.menu.menu[data-aie-dialog="pro-diagnostics"] .menubox .pd-service-head button::after{display:none!important}
.menu.menu[data-aie-dialog="pro-diagnostics"] .menubox .pd-service-toggle{display:grid!important;grid-template-columns:minmax(0,1fr) minmax(0,auto) 14px;align-items:center;text-align:left;gap:8px;min-width:0!important;padding:8px 4px 8px 10px!important}
.menu.menu[data-aie-dialog="pro-diagnostics"] .pd-service-state{color:#c3ccd5;font-size:12px;text-align:right;max-width:145px;overflow-wrap:anywhere}
.menu.menu[data-aie-dialog="pro-diagnostics"] .pd-service-state:is([data-state="ready"],[data-state="no_active_warning"]){color:#9edcb4}
.menu.menu[data-aie-dialog="pro-diagnostics"] .pd-service-state:is([data-state="stale"],[data-state="no_data"],[data-state="temporarily_unavailable"],[data-state="not_covered"]){color:#e1c387}
.menu.menu[data-aie-dialog="pro-diagnostics"] .pd-service-state:is([data-state="error"],[data-state="source_error"]){color:#efa8a5}
.menu.menu[data-aie-dialog="pro-diagnostics"] .pd-service-toggle[aria-expanded=true] .wspdiag-chevron{transform:rotate(270deg)}
.menu.menu[data-aie-dialog="pro-diagnostics"] .menubox .pd-service-info{display:grid!important;place-items:center;min-width:44px!important;width:44px!important;max-width:44px!important;padding:0!important}
.menu.menu[data-aie-dialog="pro-diagnostics"] .pd-service-info img{width:24px!important;height:24px!important;object-fit:contain}
.menu.menu[data-aie-dialog="pro-diagnostics"] .pd-service-body{display:grid;gap:6px;min-width:0;margin:6px 0 0 10px;padding:6px 0 6px 8px;border-left:1px solid #8e744e77}
@media(max-width:420px){.menu.menu[data-aie-dialog="pro-diagnostics"] .menubox .pd-service-toggle{grid-template-columns:minmax(0,1fr) 14px;gap:2px 6px}.menu.menu[data-aie-dialog="pro-diagnostics"] .pd-service-state{grid-row:2;grid-column:1;max-width:none;text-align:left}.menu.menu[data-aie-dialog="pro-diagnostics"] .pd-service-toggle .wspdiag-chevron{grid-column:2;grid-row:1/3}}
 .menu.menu[data-aie-dialog="pro-diagnostics"] .pd-overall{margin-top:0;border-color:#b99b63}
.menu.menu[data-aie-dialog="pro-diagnostics"] [data-pd-overall-steps]{display:grid;min-width:0;gap:6px}
.menu.menu[data-aie-dialog="pro-diagnostics"] .pd-overall .pd-service-state[data-state="observed"]{color:#a7d1ef}
.menu.menu[data-aie-dialog="pro-diagnostics"] .pd-overall .pd-service-state:is([data-state="partial"],[data-state="unavailable"]){color:#e1c387}
.menu.menu[data-aie-dialog="pro-diagnostics"] .pd-overall .pd-service-state[data-state="pending"]{color:#a7d1ef}
.menu.menu[data-aie-dialog="pro-diagnostics"] .pd-overall .pd-service-toggle:focus-visible,.menu.menu[data-aie-dialog="pro-diagnostics"] .pd-overall .pd-service-info:focus-visible{outline:2px solid #b6dfff!important;outline-offset:-2px!important}
@media(max-width:420px){.menu.menu[data-aie-dialog="pro-diagnostics"] .pd-overall .pd-service-body{margin-left:4px;padding-left:4px}}
.menu.menu[data-aie-dialog="pro-diagnostics"] .pd-overall h3{margin:0;color:#e3c991;font:600 14px/1.3 system-ui,sans-serif}
.menu.menu[data-aie-dialog="pro-diagnostics"] .pd-overall progress{display:block;width:100%;height:8px;accent-color:#d6b77c;margin:5px 0}
.menu.menu[data-aie-dialog="pro-diagnostics"] .pd-overall-current{color:#dfc58e;font-size:12px;overflow-wrap:anywhere}
 .menu.menu[data-aie-dialog="pro-diagnostics"] .menutitle>span{flex:1}
.menu.menu[data-aie-dialog="pro-diagnostics"] .pd-process{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:6px;align-items:center;margin-top:5px;color:#c2d0df;font:500 11.5px/1.35 system-ui,sans-serif;letter-spacing:normal;text-shadow:none;text-transform:none;min-width:0}
.menu.menu[data-aie-dialog="pro-diagnostics"] .pd-process-main{display:grid;gap:3px;min-width:0;overflow-wrap:anywhere}
.menu.menu[data-aie-dialog="pro-diagnostics"] .pd-process progress{display:block;width:100%;height:7px;accent-color:#d6b77c}
.menu.menu[data-aie-dialog="pro-diagnostics"] .pd-process [hidden]{display:none!important}
.menu.menu[data-aie-dialog="pro-diagnostics"] .pd-process small{font:400 11px/1.3 system-ui,sans-serif;color:#d4be91}
.menu.menu[data-aie-dialog="pro-diagnostics"] .menutitle .pd-process-stop{border:1px solid #ad8c56!important;border-radius:6px!important;min-height:44px!important;padding:4px 8px!important;min-width:0!important;color:#e5cc98!important;background:linear-gradient(180deg,#26394a,#122234)!important;font:550 12px/1.3 system-ui,sans-serif!important;letter-spacing:normal!important;text-transform:none!important;box-shadow:none!important}
.menu.menu[data-aie-dialog="pro-diagnostics"] .menutitle .pd-process-stop::before,.menu.menu[data-aie-dialog="pro-diagnostics"] .menutitle .pd-process-stop::after{display:none!important}
@media(max-width:360px){.menu.menu[data-aie-dialog="pro-diagnostics"] .menubox .wspdiag-head .wspdiag-toggle{font-size:13px!important;padding-left:9px!important;gap:5px}.menu.menu[data-aie-dialog="pro-diagnostics"] .wspdiag-body{padding:9px}.menu.menu[data-aie-dialog="pro-diagnostics"] .wspdiag-body .pd-row{gap:7px}}
@media(prefers-reduced-motion:reduce){.menu.menu[data-aie-dialog="pro-diagnostics"] .wspdiag-chevron{transition:none!important}}
/* Local semantic palette. Explicit fill also fixes mobile themes that paint span text. */
${Object.entries(diagnosticStatusColors).map(([tone,color])=>
 `.menu.menu[data-aie-dialog="pro-diagnostics"] [data-pd-tone="${tone}"]{--pd-status-color:${color}}`).join('\n')}
.menu.menu[data-aie-dialog="pro-diagnostics"] .menubox :is(.pd-service-state[data-pd-tone],b[data-pd-tone],[data-pd-process-label][data-pd-tone],[data-pd-process-clock][data-pd-tone]){
 color:var(--pd-status-color)!important;-webkit-text-fill-color:var(--pd-status-color)!important;font-weight:600!important;text-shadow:none!important;
}
.menu.menu[data-aie-dialog="pro-diagnostics"] .menubox button.pd-service-toggle>span.pd-service-state[data-pd-tone]{font-size:12px!important;line-height:1.35!important}
.menu.menu[data-aie-dialog="pro-diagnostics"] .menubox button.pd-service-toggle>span.pd-service-state[data-pd-tone]::before{
 content:"";display:inline-block!important;width:7px;height:7px;border-radius:50%;background:var(--pd-status-color);margin-right:6px;vertical-align:1px;
}
.menu.menu[data-aie-dialog="pro-diagnostics"] progress[data-pd-tone]{accent-color:var(--pd-status-color)!important}
.menu.menu[data-aie-dialog="pro-diagnostics"] progress[data-pd-tone]::-webkit-progress-value{background:var(--pd-status-color)!important;border-radius:8px}
.menu.menu[data-aie-dialog="pro-diagnostics"] progress[data-pd-tone]::-moz-progress-bar{background:var(--pd-status-color)!important;border-radius:8px}

`;

// Dedicated optional, session-local Moon view. The operational astronomic model
// remains independent; both models are evaluated at the same instant/location.
const moonViewSessions=new WeakMap();
function moonViewSession(c){
 if(!moonViewSessions.has(c))moonViewSessions.set(c,{key:null,result:null,at:null,rtt_ms:null,error:null,running:false,epoch:0});
 return moonViewSessions.get(c);
}
const moonKey=req=>JSON.stringify([req.latitude,req.longitude,req.timezone??null]);
function localMoon(req){
 const l=celestial(Date.parse(req.timestamp_utc),req.latitude,req.longitude),round=x=>Math.round(x*100)/100;
 return {phase:moonPhases[Math.round(l.phase*8)%8],illumination_percent:round(l.fraction*100),phase_angle_deg:round(l.phase*360)};
}
export function moonViewSnapshot(c,now=Date.now()){
 const s=moonViewSession(c),diag=session(c);
 let req;try{req={...moonRequest(hass(c)),timestamp_utc:new Date(now).toISOString()};}catch{return {status:'location_missing',local:null,remote:null,compared_at:null,error:null,running:s.running};}
 if(s.key!==null&&s.key!==moonKey(req)){s.result=null;s.error=null;s.at=null;s.rtt_ms=null;s.epoch++;s.key=null;}
 const same=s.key===moonKey(req),available=diag.availability.status==='ready'&&connected(hass(c))&&routerComponent(hass(c))!==false;
 const remote=same&&available?s.result:null;
 const stale=remote&&Date.parse(s.at)+900000<now;
 const local=remote?{phase:remote.local_phase,illumination_percent:remote.local_illumination_percent,phase_angle_deg:remote.local_phase_angle_deg}:localMoon(req);
 return {status:s.running?'loading':routerComponent(hass(c))===false||optionalAbsent(diag)?'optional':!available?'unavailable':same&&s.error?'error':stale?'stale':remote?'ready':'not_checked',local,remote,compared_at:remote?s.at:req.timestamp_utc,rtt_ms:same&&available?s.rtt_ms:null,error:same&&available?s.error:null,running:s.running};
}
export async function refreshMoonView(c,{background=false,now=Date.now()}={}){
 const s=moonViewSession(c),diag=session(c);
 if(s.running||diag.busy||refSession(c).running||warningSession(c).running||roadSession(c).running)return false;
 await updateOptionalRouter(c);
 if(s.running||diag.busy||refSession(c).running||warningSession(c).running||roadSession(c).running||diag.availability.status!=='ready'||c.isConnected===false)return false;
 let req;try{req=moonRequest(hass(c));}catch{return false;}
 const key=moonKey(req),epoch=s.epoch,start=performance.now();if(s.key!==key){s.result=null;s.at=null;}s.key=key;s.attemptAt=now;s.error=null;s.rtt_ms=null;s.running=true;notifyRouterView(c);
 try{
  const result=await call(hass(c),req);
  if(s.epoch!==epoch||c.isConnected===false||!connected(hass(c))||diag.availability.status!=='ready'||moonKey(moonRequest(hass(c)))!==key){s.result=null;s.at=null;return false;}
  s.result=normalizeMoonComparison(result,req);s.at=req.timestamp_utc;s.rtt_ms=Math.round((performance.now()-start)*10)/10;return true;
 }catch(e){if(s.epoch===epoch){s.result=null;s.at=null;s.error=safeCode(e?.code)||'moon_error';s.rtt_ms=Math.round((performance.now()-start)*10)/10;}return false;}
 finally{s.running=false;notifyRouterView(c);}
}
const moonViewLabels={ready:'Vergleich verfügbar',loading:'Mondberechnung wird abgerufen …',optional:'WeatherRouter nicht aktiv · optional',unavailable:'WeatherRouter nicht verfügbar',location_missing:'HA-Bezugsstandort fehlt',not_checked:'Noch nicht abgefragt',error:'Mondberechnung nicht verfügbar',stale:'Letzter Vergleich · veraltet'};
const moonNumber=(n,d=1)=>Number.isFinite(n)?n.toLocaleString('de-DE',{maximumFractionDigits:d}):'—';
function moonViewDate(t,zone){if(!t)return '—';try{return new Intl.DateTimeFormat('de-DE',{dateStyle:'medium',timeStyle:'short',timeZone:zone||'UTC'}).format(new Date(t));}catch{return t;}}
/* V3.9.2: the comparison shows each source's own phase angle through the Dynamic Lunar Engine (legend orientation). */
/* phase_angle_deg of this comparison is the elongation (0–360°), not the Sun–Moon–Earth angle: derive the
   lighting from the illuminated fraction of the same source and its waxing/waning phase name. */
function lunarSpec(x){const i=moonPhases.indexOf(x.phase),wax=i>0&&i<4,k=Number.isFinite(x.illumination_percent)?Math.max(0,Math.min(1,x.illumination_percent/100)):[0,.25,.5,.75,1,.75,.5,.25][i];if(i<0||!Number.isFinite(k))return 'now';/* V3.9.2: actual orientation (time + HA location), illumination of this source */return 'sky:'+Math.round(k*10000)/100+':'+(wax?'w':'n');}
export function moonViewMarkup(w,asset,zone){
 const line=(label,value)=>'<div class="mv-line"><span>'+esc(label)+'</span><b>'+esc(value)+'</b></div>';
 const val=(n,unit,d)=>Number.isFinite(n)?moonNumber(n,d)+' '+unit:'—';
 const card=(title,x,sub)=>'<section class="mv-card"><h3>'+esc(title)+'</h3>'+(x?'<img class="mv-moon" src="'+LUNAR_PLACEHOLDER+'" data-lunar="'+esc(lunarSpec(x))+'" data-lunar-css="108" alt=""><strong class="mv-phase">'+esc(moonName(x.phase))+'</strong>'+line('Beleuchtung',val(x.illumination_percent,'%',2))+line('Phasenwinkel',val(x.phase_angle_deg,'°',2)):'<div class="mv-empty">—</div>')+'<small>'+esc(sub)+'</small></section>';
 const r=w.remote;
 return '<div class="mv-status" data-mv-state="'+esc(w.status)+'"><strong>'+esc(moonViewLabels[w.status])+'</strong>'+(w.error?'<small>'+esc(w.error)+'</small>':'')+'<small>HA-Bezugsstandort · '+esc(moonViewDate(w.compared_at,zone))+'</small></div><div class="mv-grid">'+card('Weather Station',w.local,'Lokale Berechnung · unabhängig')+card('WeatherRouter',r,'Moon Engine · optional')+'</div>'+(r?'<section class="mv-card"><h3>WeatherRouter · Monddaten</h3>'+line('Mondalter',val(r.moon_age_days,'Tage',2))+line('Entfernung',val(r.distance_km,'km',0))+line('Mondaufgang',moonViewDate(r.moonrise_utc,zone))+line('Monduntergang',moonViewDate(r.moonset_utc,zone))+line('Nächste Hauptphase',moonName(r.next_major_phase))+line('Zeitpunkt',moonViewDate(r.next_major_phase_utc,zone))+'</section><section class="mv-card"><h3>Modellvergleich</h3>'+line('Beleuchtung · Differenz',val(r.illumination_difference_pp,'Prozentpunkte',2))+line('Phasenwinkel · Differenz',val(r.phase_difference_deg,'°',2))+line('Antwortzeit',val(w.rtt_ms,'ms',1))+line('WR-Modell',r.model||'—')+'</section>':'')+'<small>Berechnete astronomische Werte, keine Messung. Verglichen wird am selben Zeitpunkt und HA-Standort; fehlende Ereignisse bleiben offen. Die bestehende Astronomie bleibt unverändert.</small>';
}
function moonViewUpdate(c,m){
 if(!m?.open||m.dataset.aieDialog!=='moon-engine')return;
 const w=moonViewSnapshot(c),out=m.querySelector('[data-moon-view]'),button=m.querySelector('[data-moon-refresh]');
 if(!out||!button)return;
 const html=moonViewMarkup(w,m._moonAsset,hass(c)?.config?.time_zone);
 if(out._moonHtml!==html){out._moonHtml=html;out.innerHTML=html;bindLunarImages(c,out);}
 button.disabled=w.running||w.status==='optional'||w.status==='location_missing'||session(c).busy||refSession(c).running||warningSession(c).running;
 button.textContent=w.running?'Wird berechnet …':'Mondvergleich aktualisieren';
}
export function openMoonEngine(c,asset){
 forgetProDiagnosticParent(c);const m=c.shadowRoot.querySelector('.menu');if(!m)return;
 c._effectsPreview?.destroy?.();c._effectsPreview=null;
 delete m.dataset.diagnosticDialog;delete m.dataset.rainDialog;delete m.dataset.instrumentDialog;c._diagnosticToken=(c._diagnosticToken||0)+1;c._aieToken=(c._aieToken||0)+1;
 m.dataset.aieDialog='moon-engine';m._moonAsset=asset;m.hidden=false;m.setAttribute('aria-label','Moon Engine · Vergleich');
 m.querySelector('.menubox').innerHTML='<div class="menutitle"><span>Moon Engine · Vergleich</span><button data-close-menu aria-label="Schließen"><img class="premium-close-icon" src="'+asset('close-premium')+'" alt=""></button></div><button class="me-back" data-aie-tab="settings"><img src="'+asset('system-chevron-silver')+'" alt=""><span>Zurück</span></button><div class="mv-main"><button class="me-edit" data-moon-refresh>Mondvergleich aktualisieren</button><div data-moon-view aria-live="polite"></div></div>';
 m.querySelector('.menubox').scrollTop=0;if(!m.open)m.showModal();m.focus({preventScroll:true});moonViewUpdate(c,m);
 void refreshMoonView(c).finally(()=>moonViewUpdate(c,m));
}
export function moonEngineClick(c){return refreshMoonView(c).finally(()=>moonViewUpdate(c,c.shadowRoot?.querySelector('.menu')));}
export const moonEngineCSS=`
.menu[data-aie-dialog="moon-engine"] .mv-main,.menu[data-aie-dialog="road-weather"] .mv-main,.mv-main [data-moon-view],.mv-main [data-road-weather]{display:grid;gap:12px;min-width:0;color:#dbe5ed;font:400 13px/1.5 system-ui}
.mv-status,.mv-card{display:grid;gap:7px;min-width:0;padding:12px;border:1px solid #aa9368;border-radius:10px;background:linear-gradient(180deg,#26394a,#101e2c);overflow-wrap:anywhere}
.mv-status strong{color:#dfc58e}.mv-status[data-mv-state=ready] strong{color:#a7d8b8}.mv-status[data-mv-state=error] strong,.mv-status[data-mv-state=stale] strong{color:#efc16b}
.mv-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.mv-grid .mv-card{text-align:center;align-content:start}
.mv-card h3{margin:0;color:#e3c88e;font:600 13px/1.4 system-ui}.mv-moon{width:min(100%,108px);height:auto;aspect-ratio:1;object-fit:contain;justify-self:center}.mv-phase{font-size:14px}.mv-empty{display:grid;place-items:center;min-height:84px;font-size:30px;color:#8296ab}
.mv-line{display:flex;justify-content:space-between;align-items:baseline;gap:6px;border-bottom:1px solid #7d96ad30;padding:3px 0;flex-wrap:wrap;text-align:left}.mv-line b{color:#e4edf5;font-weight:600}.mv-line span,.mv-main small{color:#bacbda;font-size:12px;line-height:1.4}
`;

// Explicit per-card preference, stored as a setting only. No HA entity fabrication.
// The same Moon endpoint supplies data to both the comparison and operational view.
const routerMoonPreferenceKey=c=>'wsp.wr.moon:'+JSON.stringify([c._config?.storage_key||c._config?.title||'Wetterstation',...Object.values(c._config?.entities||{}).filter(Boolean).sort()]);
export function moonRouterEnabled(c){
 const s=moonViewSession(c),key=routerMoonPreferenceKey(c);
 // 3.9.8: WeatherRouter ist Standard-Mondquelle; nur ein ausdrückliches „Aus“ (gespeichert) schaltet ab.
 if(s.preferenceKey!==key){s.preferenceKey=key;s.preferred=true;try{s.preferred=globalThis.localStorage?.getItem(key)!=='off';}catch{}}
 return s.preferred===true;
}
export function moonRouterData(c,now=Date.now()){
 if(!moonRouterEnabled(c)||c._config?.astronomy===false||c._config?.astronomy?.enabled===false||!connected(hass(c))||routerComponent(hass(c))===false||session(c).availability.status!=='ready')return null;
 const s=moonViewSession(c);let req;try{req=moonRequest(hass(c));}catch{return null;}
 const age=now-Date.parse(s.at);
 if(s.key!==moonKey(req)||!s.result||s.error||!Number.isFinite(age)||age<0||age>900000)return null;
 return {...s.result,timestamp_utc:s.at};
}
export function moonDisplaySelection(c,local,original,now=Date.now()){
 const config=c._config?.astronomy;
 if(!moonRouterEnabled(c)||config===false||config?.enabled===false)return original;
 // Solange WeatherRouter in dieser Sitzung noch nie geantwortet hat (nicht installiert, noch nicht erkannt): unverändert.
 if(session(c).availability.status!=='ready'&&!moonViewSession(c).result)return original;
 const r=moonRouterData(c,now);
 if(r)return {index:moonPhases.indexOf(r.phase),fraction:r.illumination_percent/100,source:'weather_router'};
 return Number.isFinite(local?.phase)?{index:Math.round(local.phase*8)%8,fraction:local.fraction,source:'router_fallback'}:{index:-1,fraction:null,source:'unavailable'};
}
export async function updateOperationalMoon(c,{now=Date.now()}={}){
 if(!moonRouterEnabled(c)||c._config?.astronomy===false||c._config?.astronomy?.enabled===false||c.isConnected===false||globalThis.document?.visibilityState==='hidden')return false;
 const s=moonViewSession(c),diag=session(c);
 if(diag.availability.status!=='ready'||diag.busy||diag.autoTask||s.running||refSession(c).running||warningSession(c).running)return false;
 let req;try{req=moonRequest(hass(c));}catch{return false;}
 if(s.key===moonKey(req)&&s.attemptAt!=null&&now-s.attemptAt<(s.error?120000:300000))return false;
 if(s.key===moonKey(req)&&s.at&&s.result&&now-Date.parse(s.at)<300000)return false;
 return refreshMoonView(c,{background:true,now});
}
export function setMoonRouterPreference(c,enabled){
 const s=moonViewSession(c);moonRouterEnabled(c);
 if(enabled&&session(c).availability.status!=='ready')return false;
 s.preferred=enabled===true;s.attemptAt=null;
 try{globalThis.localStorage?.setItem(routerMoonPreferenceKey(c),s.preferred?'on':'off');}catch{}
 notifyRouterView(c);
 if(s.preferred)void updateOperationalMoon(c);
 return s.preferred;
}
export function routerSensorPreferenceMarkup(c,asset){
 const enabled=moonRouterEnabled(c),availability=session(c).availability.status,ready=availability==='ready';
 return '<section class="me-group" data-wr-sensor-category'+(!ready&&!enabled?' hidden':'')+'><h3>WeatherRouter</h3><div class="me-menu"><div class="mv-card"><div class="mv-line"><b>Mond · Moon Engine</b><button class="me-edit" data-wr-moon-toggle aria-pressed="'+enabled+'">'+(enabled?'An':'Aus')+'</button></div><small data-wr-moon-status>'+(!enabled?'Lokale Mondquelle unverändert':moonRouterData(c)?'Aktive Quelle: WeatherRouter':'Aktive Quelle: Eigenberechnung (Fallback)')+'</small><small>Phase, Beleuchtung und tägliche Auf-/Untergangszeiten aus WeatherRouter. Bei Ausfall rechnet Weather Station selbst. Position und Kurve bleiben lokal.</small><button class="me-edit" data-aie-tab="moon-engine">Mondvergleich öffnen</button></div></div></section>';
}
export function paintRouterSensorPreference(c){
 const box=c.shadowRoot?.querySelector('[data-wr-sensor-category]');if(!box)return;
 const enabled=moonRouterEnabled(c),avail=session(c).availability.status,active=!!moonRouterData(c),btn=box.querySelector('[data-wr-moon-toggle]'),st=box.querySelector('[data-wr-moon-status]');
 box.hidden=avail!=='ready'&&!enabled;
 if(btn){btn.textContent=enabled?'An':'Aus';btn.setAttribute('aria-pressed',String(enabled));btn.disabled=!enabled&&avail!=='ready';}
 if(st)st.textContent=!enabled?'Lokale Mondquelle unverändert':active?'Aktive Quelle: WeatherRouter':'Aktive Quelle: Eigenberechnung (Fallback)';
}

// Road weather: explicit point requests to actual advertised DWD capabilities.
// Observation and forecast code tables are distinct (WR 1.0.5.6).
const ROAD_FIELDS=[
 {id:'weather.observation.road_surface_condition',label:'Fahrbahnzustand',kind:'station',type:'condition'},
 {id:'weather.observation.road_surface_temperature',label:'Fahrbahntemperatur',kind:'station',type:'temperature'},
 {id:'weather.road_observation.temperature',label:'Lufttemperatur an Straßenmessstelle',kind:'station',type:'temperature'},
 {id:'weather.point.road_surface_condition',label:'Fahrbahnzustand · Prognose',kind:'model',type:'condition'},
 {id:'weather.point.road_surface_temperature',label:'Fahrbahntemperatur · Prognose',kind:'model',type:'temperature'}
];
const roadSessions=new WeakMap();
function roadSession(c){if(!roadSessions.has(c))roadSessions.set(c,{location:null,running:false,rows:[],attemptAt:null,finished:null,epoch:0});return roadSessions.get(c);}
const OBS_CONDITIONS=['Trocken','Feucht','Nass','Reif','Schnee','Eis','Glatteis','Nicht trocken'];
const PRED_CONDITIONS=[null,'Trocken','Feucht','Schnee','Reif','Gefrierende Nässe','Glatteis'];
export function normalizeRoadValue(raw,field){
 if(raw?.schema!==schema('resolve')||raw.contract_version!==1||raw.capability!==field.id)throw {code:'contract_mismatch'};
 if(raw.status!=='ready')throw {code:safeCode(raw.unavailable?.code)||'not_available'};
 const p=raw.provenance,v=raw.resource?.payload?.values?.[field.id];
 if(raw.resource?.type!=='value'||p?.provider_id!=='dwd'||p.source_class!==field.kind)throw {code:'dwd_source_type_mismatch'};
 if(!v||num(v.value)===null)throw {code:'invalid_value'};
 let label;
 if(field.type==='condition'){
  const table=field.kind==='model'&&v.unit==='dwd_swsmos_RC'?PRED_CONDITIONS:field.kind==='station'&&['dwd_020241','wmo_020138'].includes(v.unit)?OBS_CONDITIONS:null;
  if(!table||!Number.isInteger(v.value)||!table[v.value])throw {code:'unknown_condition_code'};
  label=table[v.value];
 }else{
  if(v.unit!=='°C'||v.value< -120||v.value>100)throw {code:'invalid_temperature'};
  label=moonNumber(v.value,1)+' °C';
 }
 const stamp=date(v.data_time)||date(raw.freshness?.data_time),validAt=field.kind==='model'?date(v.valid_at):null;
 if(!stamp||field.kind==='model'&&!validAt)throw {code:'time_evidence_missing'};
 return {status:raw.freshness?.stale===true?'stale':raw.routing?.degraded===true?'partial':'ready',display_value:label,value:v.value,unit:v.unit,data_time:stamp,valid_at:validAt,station:safeCode(v.station?.station_id)||null,distance_km:num(v.distance_km)??num(v.station?.distance_km),freshness:flag(raw.freshness?.stale)};
}
export function roadRingRadius(c){const v=(c?._rawHass||c?._hass)?.states?.['sensor.wetterstation_konfiguration']?.attributes?.config?.pro?.road_station_max_km;return Number.isInteger(v)&&v>=5&&v<=50?v:Number.isInteger(v)&&v>50?50:30;}
export function normalizeRoadRing(raw){
 if(raw?.schema!=='weather_router.consumer.road_ring.v1'||raw.contract_version!==1||!Array.isArray(raw.stations))throw {code:'contract_mismatch'};
 const stations=raw.stations.slice(0,5).filter(x=>x&&typeof x==='object').map(x=>({station_id:safeCode(x.station_id)||null,name:typeof x.name==='string'?x.name.replace(/\s+/g,' ').trim().slice(0,60):null,distance_km:num(x.distance_km),condition_code:Number.isInteger(x.condition_code)?x.condition_code:null,water_film_mm:num(x.water_film_mm),surface_temperature_c:num(x.surface_temperature_c),observed_at:date(x.observed_at),fresh:x.fresh===true}));
 return {status:raw.status==='available'?'ready':'unavailable',reason:safeCode(raw.reason)||null,stations};
}
export function roadWeatherSnapshot(c,now=Date.now()){
 const s=roadSession(c),loc=refLocation(c),avail=session(c).availability.status,same=sameLocation(s.location,loc);
 const rows=ROAD_FIELDS.map(f=>{let r=same?s.rows.find(x=>x.id===f.id):null;if(!r)return {...f,status:'not_checked'};
 const invalid=r.status==='ready'||r.status==='partial'?avail!=='ready'||!connected(hass(c))||(f.kind==='model'?now-Date.parse(r.data_time)>6*3600000||Date.parse(r.valid_at)<now-60000:now-Date.parse(r.data_time)>60*60000):false;
 return {...f,...r,status:invalid?'stale':r.status};});
 return {availability:avail,location_valid:!!loc,running:s.running,checked_at:same?s.finished:null,rows,ring:same&&s.ring&&avail==='ready'?s.ring:null};
}
export async function refreshRoadWeather(c,{shouldContinue=()=>true,now=Date.now()}={}){
 const s=roadSession(c),diag=session(c);
 if(s.running||diag.busy||refSession(c).running||warningSession(c).running||moonViewSession(c).running)return false;
 await updateOptionalRouter(c);
 const loc=refLocation(c);
 if(!loc||diag.availability.status!=='ready'||s.running||diag.busy||refSession(c).running||warningSession(c).running||moonViewSession(c).running||!shouldContinue())return false;
 if(sameLocation(s.location,loc)&&s.attemptAt!==null&&now-s.attemptAt<30000)return false;
 s.location=loc;s.rows=[];s.ring=null;s.finished=null;s.attemptAt=now;s.running=true;const epoch=s.epoch;notifyRouterView(c);
 try{for(const f of ROAD_FIELDS){
  if(!shouldContinue()||s.epoch!==epoch||!sameLocation(loc,refLocation(c))||diag.availability.status!=='ready')break;
  const cap=diag.catalog.find(x=>x.id===f.id&&eligible(x)&&x.types.includes('value')&&x.contexts.includes('point'));
  let r;
  if(!cap)r={status:'unsupported'};
  else try{const raw=await call(hass(c),{...resolveRequest(cap,loc),requirements:{resource_types:['value'],source_classes:[f.kind]}});
   if(!connected(hass(c))||!sameLocation(loc,refLocation(c))||diag.availability.status!=='ready'||s.epoch!==epoch)break;
   r=normalizeRoadValue(raw,f);
  }catch(e){r={status:'error',error:safeCode(e?.code)||'road_error'};}
  s.rows.push({id:f.id,...r});notifyRouterView(c);
 }
 // 3.9.8: nächste Straßenmessstellen (WR road_ring ab 1.0.7.5); fehlt der Befehl, bleibt es bei der nächsten Messstelle.
 const ringCap=diag.catalog.find(x=>x.id==='weather.observation.road_surface_condition'&&eligible(x)&&x.contexts.includes('point'));
 if(ringCap&&shouldContinue()&&s.epoch===epoch&&sameLocation(loc,refLocation(c))&&diag.availability.status==='ready'){
  try{const raw=await call(hass(c),{type:requestType('road_ring'),contract_version:1,context:{type:'point',latitude:loc.latitude,longitude:loc.longitude},radius_km:roadRingRadius(c),max_stations:3,consumer_id:'weather_station_premium'});
   s.ring=normalizeRoadRing(raw);}catch(e){s.ring={status:'error',error:safeCode(e?.code)||'road_ring_error',stations:[]};}
 }
 s.finished=new Date().toISOString();return s.rows.length===ROAD_FIELDS.length;
 }finally{s.running=false;notifyRouterView(c);}
}
const roadLabels={ready:'Bereit',partial:'Eingeschränkt',stale:'Veraltet',not_checked:'Noch nicht geprüft',unsupported:'Nicht angeboten',error:'Nicht abrufbar'};
export function roadWeatherMarkup(w){
 const section=(kind,title)=>{
  const rows=w.rows.filter(r=>r.kind===kind);
  const fields=r=>[
   roadLabels[r.status]||r.status,
   r.station?'Station '+r.station+(Number.isFinite(r.distance_km)?' · '+moonNumber(r.distance_km,1)+' km':''):null,
   r.data_time?(kind==='model'?'Modelllauf: ':'Messzeit: ')+warningDate(r.data_time):null,
   r.valid_at?'Gültig: '+warningDate(r.valid_at):null,
  ];
  const meta=rows.map(fields);
  const shared=meta[0]?.map((value,i)=>value&&meta.every(values=>values[i]===value)?value:null)||[];
  const details=values=>values.filter(Boolean).map(esc).join(' · ');
  return `<section class="mv-card road-group"><h3>${title}</h3>${shared.some(Boolean)?`<p class="road-meta">${details(shared)}</p>`:''}<dl>${rows.map((r,i)=>`<div><dt>${esc(r.label)}</dt><dd><b>${esc(r.display_value||'—')}</b>${details([...meta[i].filter((v,j)=>v!==shared[j]),r.error])?`<small>${details([...meta[i].filter((v,j)=>v!==shared[j]),r.error])}</small>`:''}</dd></div>`).join('')}</dl></section>`;
 };
 return '<div class="mv-status"><strong>'+esc(w.running?'Straßenwetter wird abgefragt …':optionalStatusLabels[w.availability]||w.availability)+'</strong><small>'+esc(w.location_valid?'HA-Bezugsstandort':'HA-Bezugsstandort fehlt')+'</small></div><div class="road-groups">'+section('station','Straßenmessungen · GMA/BUFR')+section('model','Fahrbahnprognose · SWSMOS')+'</div><small>Die Werte gelten für die angegebene Mess- oder Modellstation. Quelle: Deutscher Wetterdienst · über WeatherRouter.</small>';
}
function roadWeatherUpdate(c,m){
 if(!m?.open||m.dataset.aieDialog!=='road-weather')return;
 const w=roadWeatherSnapshot(c),out=m.querySelector('[data-road-weather]'),button=m.querySelector('[data-road-refresh]');
 if(!out||!button)return;const html=roadWeatherMarkup(w);if(out._roadHtml!==html){out._roadHtml=html;out.innerHTML=html;}
 button.disabled=w.running||session(c).busy||refSession(c).running||warningSession(c).running||moonViewSession(c).running;
 button.textContent=w.running?'Wird abgerufen …':'Straßenwetter aktualisieren';
}
export function openRoadWeather(c,asset,{fromView=false}={}){
 forgetProDiagnosticParent(c);const m=c.shadowRoot.querySelector('.menu');if(!m)return;
 c._effectsPreview?.destroy?.();c._effectsPreview=null;
 delete m.dataset.diagnosticDialog;delete m.dataset.rainDialog;delete m.dataset.instrumentDialog;c._diagnosticToken=(c._diagnosticToken||0)+1;c._aieToken=(c._aieToken||0)+1;
 m.dataset.aieDialog='road-weather';m.hidden=false;m.setAttribute('aria-label','Straßenwetter · DWD');
 m.querySelector('.menubox').innerHTML='<div class="menutitle"><span>Straßenwetter · DWD</span><button data-close-menu aria-label="Schließen"><img class="premium-close-icon" src="'+asset('close-premium')+'" alt=""></button></div><button class="me-back" '+(fromView?'data-road-back':'data-aie-tab="settings"')+'><img src="'+asset('system-chevron-silver')+'" alt=""><span>Zurück</span></button><div class="mv-main"><button class="me-edit" data-road-refresh>Straßenwetter aktualisieren</button><div data-road-weather aria-live="polite"></div></div>';
 m.querySelector('.menubox').scrollTop=0;if(!m.open)m.showModal();m.focus({preventScroll:true});roadWeatherUpdate(c,m);
 void refreshRoadWeather(c,{shouldContinue:()=>m.open&&m.dataset.aieDialog==='road-weather'}).finally(()=>roadWeatherUpdate(c,m));
}
export function roadWeatherClick(c){const m=c.shadowRoot?.querySelector('.menu');return refreshRoadWeather(c,{shouldContinue:()=>m?.open&&m.dataset.aieDialog==='road-weather'}).finally(()=>roadWeatherUpdate(c,m));}
