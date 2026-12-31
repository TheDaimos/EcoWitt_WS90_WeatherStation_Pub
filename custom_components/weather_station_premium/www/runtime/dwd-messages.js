/* DWD-005 Stufe 1 · Wetter-Meldungen (Weather Station Premium by Christian Köhler).
   Reine Logik + Darstellung, noch nicht in die Karte eingebunden (Schlachtplan S7/S8).
   Quelle ausschließlich WeatherRouter: weather.lightning.observed.nearest_distance / .nearest_azimuth
   (nächster Blitz im 20-Minuten-Fenster). Meldungen nur bei echter Änderung, mit Hysterese,
   nur für die laufende Kartensitzung (keine Wetterdaten im Browser-Speicher). */

import {localEvidence,combineRoadStations} from './dwd-road.js?v=3.9.10';
import {warningPeriod,officialLevel} from './warning-assessment.js?v=3.8.62';
import {warningHazard} from './hazards.js?v=3.8.62';

export const LIGHTNING_DISTANCE='weather.lightning.observed.nearest_distance';
export const LIGHTNING_AZIMUTH='weather.lightning.observed.nearest_azimuth';
export const RADIUS_DEFAULT=30,RADIUS_MIN=10,RADIUS_MAX=150;
export const MESSAGE_TTL_MS=3*3600000,MESSAGE_MAX=40;
const DIRS=['Nord','Nordost','Ost','Südost','Süd','Südwest','West','Nordwest'];
const sessions=new WeakMap();

export const clampRadius=r=>{const n=Number(r);return Number.isFinite(n)?Math.min(RADIUS_MAX,Math.max(RADIUS_MIN,Math.round(n))):RADIUS_DEFAULT;};
/* Stufen in Dritteln: 1 = äußeres Drittel … 3 = inneres Drittel, 0 = außerhalb. */
export const stageThresholds=radius=>{const r=clampRadius(radius);return [r,r*2/3,r/3];};
export const direction=az=>Number.isFinite(az)?DIRS[Math.round(((az%360)+360)%360/45)%8]:null;
const fmtKm=km=>(km<10?km.toFixed(1).replace('.',','):String(Math.round(km)))+' km';

export function stageFor(km,radius,previous=0){
 if(!Number.isFinite(km))return 0;
 const t=stageThresholds(radius),h=Math.max(1,clampRadius(radius)*0.05);
 let s=0;for(let i=0;i<3;i++)if(km<=t[i])s=i+1;
 /* Hysterese: eine Stufe wird erst verlassen, wenn die Grenze um h überschritten ist. */
 if(s<previous&&previous>0&&km<=t[previous-1]+h)return previous;
 return s;
}

/* WR-Wert → Beobachtung. null-Wert = ausdrücklich kein Blitz im Fenster. */
function valueOf(result,id){
 if(!result||result.status!=='ready'||result.capability!==id)return {ok:false};
 const v=result.resource?.payload?.values?.[id]??result.resource?.payload;
 if(!v||typeof v!=='object')return {ok:false};
 if(v.value===null||v.event_present===false)return {ok:true,present:false,at:v.data_time||result.freshness?.data_time||null,provider:result.provenance?.provider_id||null};
 const n=Number(v.value);return Number.isFinite(n)?{ok:true,present:true,value:n,at:v.data_time||result.freshness?.data_time||null,provider:result.provenance?.provider_id||null}:{ok:false};
}
export function lightningObservation(distanceResult,azimuthResult){
 const d=valueOf(distanceResult,LIGHTNING_DISTANCE);if(!d.ok)return null;
 if(!d.present)return {present:false,at:d.at,provider:d.provider};
 const a=valueOf(azimuthResult,LIGHTNING_AZIMUTH);
 return {present:true,km:d.value,azimuth:a.ok&&a.present?a.value:null,at:d.at,provider:d.provider};
}

/* Lokale Quelle (bevorzugt, Wunsch Christian 19.12.): die in WSP schon konfigurierbaren Rollen
   lightning_distance / lightning_azimuth (z. B. Blitzortung-Integration). Keine Entity-ID im Code.
   Frisch = Entfernung in den letzten 20 Minuten aktualisiert, sonst „kein Blitz im Fenster“. */
export const LIGHTNING_WINDOW_MS=20*60000;
const KM={km:1,kilometer:1,kilometers:1,mi:1.609344,m:.001};
export function localLightningObservation(c,now=Date.now()){
 const d=typeof c?._state==='function'?c._state('lightning_distance'):null;if(!d||['unknown','unavailable'].includes(d.state))return null;
 const f=KM[String(d.attributes?.unit_of_measurement||'km').toLowerCase()],v=Number(d.state);
 const at=Date.parse(d.last_updated||d.last_changed||'');
 if(!f||!Number.isFinite(at))return null;
 if(!Number.isFinite(v)||v<0||now-at>LIGHTNING_WINDOW_MS)return {present:false,at:new Date(Number.isFinite(at)?at:now).toISOString(),provider:'blitzortung_local'};
 const a=c._state('lightning_azimuth'),az=Number(a?.state);
 return {present:true,km:v*f,azimuth:Number.isFinite(az)&&az>=0&&az<=360?az%360:null,at:new Date(at).toISOString(),provider:'blitzortung_local'};
}
/* Quellenwahl: 'auto' (Standard) = lokal, wenn konfiguriert und lesbar, sonst WeatherRouter; 'local'; 'router'. */
export const LIGHTNING_SOURCES=Object.freeze(['auto','local','router']);
export function chooseLightning(c,routerObs,{pref='auto',now=Date.now()}={}){
 const p=LIGHTNING_SOURCES.includes(pref)?pref:'auto';
 const local=p==='router'?null:localLightningObservation(c,now);
 if(local)return {source:'local',obs:local};
 if(p==='local')return {source:'none',obs:null};
 return routerObs?{source:'router',obs:routerObs}:{source:'none',obs:null};
}

function session(c){if(!sessions.has(c))sessions.set(c,{messages:[],unread:0,last:null,seq:0});return sessions.get(c);}
export function messageSnapshot(c,now=Date.now()){const s=session(c);s.messages=s.messages.filter(m=>now-m.at<MESSAGE_TTL_MS);return {messages:s.messages.slice(),unread:s.unread};}
export function currentLightning(c){return session(c).obs||null;}
export function markRead(c){session(c).unread=0;}

/* Neue Meldung nur bei: neuem Gewitter im Raum, Stufenwechsel, Richtungswechsel (anderer Achtel-Sektor
   bei gleicher Stufe), Ende. Gibt die neue Meldung zurück oder null. */
export function updateLightning(c,obs,{now=Date.now(),radius=RADIUS_DEFAULT,locationId='home'}={}){
 const s=session(c);if(!obs)return null;
 const prev=s.last,r=clampRadius(radius);
 const stage=obs.present?stageFor(obs.km,r,prev?.stage||0):0,dir=obs.present?direction(obs.azimuth):null;
 let msg=null;const where=obs.present?fmtKm(obs.km)+(dir?' '+dir:''):'';
 if(stage>0&&!(prev?.stage>0))msg={event:'start',title:'Gewitter '+where,detail:'Blitze beobachtet, nächster Einschlag '+where+'.'};
 else if(stage>0&&stage>prev.stage)msg={event:'closer',title:'Gewitter näher · '+where,detail:'Blitze rücken näher, jetzt '+where+'.'};
 else if(stage>0&&stage<prev.stage)msg={event:'farther',title:'Gewitter entfernt sich · '+where,detail:'Die nächsten Blitze sind jetzt '+where+' entfernt.'};
 else if(stage>0&&dir&&prev?.dir&&dir!==prev.dir)msg={event:'direction',title:'Gewitter jetzt '+where,detail:'Nächster Einschlag jetzt im '+dir+'en, '+fmtKm(obs.km)+'.'};
 else if(stage===0&&prev?.stage>0)msg={event:'end',title:'Keine Blitze mehr im Umkreis von '+r+' km',detail:'In den letzten 20 Minuten wurde im Beobachtungsraum kein Blitz mehr registriert.'};
 s.last={stage,dir};s.obs=obs;
 if(!msg)return null;
 const m={id:'m'+(++s.seq),kind:'observation',type:'lightning',locationId,at:now,observed_at:obs.at||null,provider:obs.provider||null,...msg};
 s.messages.unshift(m);s.messages=s.messages.filter(x=>now-x.at<MESSAGE_TTL_MS).slice(0,MESSAGE_MAX);s.unread++;return m;
}

/* ---------- Straßenmeldungen (DWD-003 R2) ---------- */
export const ROAD_INTERVAL_MS=15*60000;
const ROAD_IDS={obsCond:'weather.observation.road_surface_condition',obsTemp:'weather.observation.road_surface_temperature',fcCond:'weather.point.road_surface_condition',fcTemp:'weather.point.road_surface_temperature'};
const ok=r=>r&&(r.status==='ready'||r.status==='partial');
/* Aus dem vorhandenen Straßenwetter-Abruf (pro-diagnostics) und der eigenen Station die Eingänge für assessRoad bilden. */
export function roadInputs(c,snapshot,now=Date.now()){
 const row=id=>snapshot?.rows?.find(r=>r.id===id),oc=row(ROAD_IDS.obsCond),ot=row(ROAD_IDS.obsTemp),fc=row(ROAD_IDS.fcCond),ft=row(ROAD_IDS.fcTemp);
 const age=r=>ok(r)&&Date.parse(r.data_time)?(now-Date.parse(r.data_time))/60000:null;
 const single=ok(oc)||ok(ot)?{condition:ok(oc)?oc.value:null,temperature:ok(ot)?ot.value:null,age_min:age(oc)??age(ot),station:(ok(oc)?oc.station:null)||(ok(ot)?ot.station:null),distance_km:(ok(oc)?oc.distance_km:null)??(ok(ot)?ot.distance_km:null)}:null;
 const forecast=ok(fc)&&Date.parse(fc.valid_at)?{condition:fc.value,temperature:ok(ft)?ft.value:null,hours_ahead:(Date.parse(fc.valid_at)-now)/3600000}:null;
 const num=k=>{const st=typeof c?._state==='function'?c._state(k):null;const v=Number(st?.state);return st&&Number.isFinite(v)?v:null;};
 const on=k=>{const st=typeof c?._state==='function'?c._state(k):null;return st?st.state==='on':null;};
 const wet=on('rain_detected')===true||on('surface_moisture')===true;
 const ev=localEvidence(aieLocal(c,{sensorWet:wet,rainRate:num('rain_rate')}));
 const cfg=(c?._rawHass||c?._hass)?.states?.['sensor.wetterstation_konfiguration']?.attributes?.config?.pro?.road_station_max_km;
 const max_station_km=Number.isInteger(cfg)&&cfg>=5&&cfg<=100?cfg:30;
 // 3.9.8: mehrere Messstellen (WR road_ring) vor der einzelnen nächsten Messstelle; Temperatur notfalls aus der Einzelabfrage.
 const multi=snapshot?.ring?.status==='ready'?combineRoadStations(snapshot.ring.stations,{max_km:max_station_km,now}):null;
 // 3.9.9: Hat dieses Fenster WeatherRouter noch nicht erkannt, gelten die Messstellen der WSP-Sensoren (gleiche Regeln, Hintergrund).
 const sensor=(c?._rawHass||c?._hass)?.states?.['sensor.wetterstation_fahrbahnzustand']?.attributes?.messstellen;
 const fromSensor=!multi&&!single&&Array.isArray(sensor)?combineRoadStations(sensor.map(x=>({station_id:x?.id,name:x?.name,distance_km:x?.km,condition_code:x?.zustand_code,water_film_mm:x?.wasserfilm_mm,surface_temperature_c:x?.fahrbahntemperatur,observed_at:x?.gemessen})),{max_km:max_station_km,now}):null;
 const obs=multi?{...multi,temperature:multi.temperature??single?.temperature??null}:single||fromSensor;
 return {obs,forecast,local:{temperature:num('temperature'),dew_point:num('dew_point'),rain_rate:num('rain_rate'),wet:ev.wet,rain:ev.rainConfirmed,wet_sensor:ev.wetSensor,flags:ev.flags,note:ev.note},evidence:ev,max_station_km};
}
/* AIE-Zustände und Messwerte der eigenen Station (gleiche Quellen wie road.py). */
export function aieLocal(c,{sensorWet=false,rainRate=null}={}){
 const hs=(c?._rawHass||c?._hass)?.states||{},ws=hs['sensor.wetterstation_wetterzustand'],act=hs['sensor.wetterstation_aie_bewertung'];
 const ok=v=>typeof v==='string'&&v&&v!=='unknown'&&v!=='unavailable';
 const flags=[...(ok(ws?.state)?[ws.state]:[]),...(Array.isArray(ws?.attributes?.nebenzustaende)?ws.attributes.nebenzustaende:[]),...(Array.isArray(act?.attributes?.zustaende)?act.attributes.zustaende:[])].filter(ok);
 return {flags:[...new Set(flags)],messwerte:ws?.attributes?.messwerte||null,sensorWet,rainRate};
}
const ROAD_KIND={measured:'observation',forecast:'forecast',possible:'assessment'};
export function updateRoad(c,a,{now=Date.now(),locationId='home'}={}){
 const s=session(c);if(!a)return null;const key=a.level+':'+(a.kind||'');const prev=s.road;s.road=key;s.roadResult=a;
 if(prev===undefined&&a.level==='none')return null;
 if(prev===key)return null;
 const where=a.station?(' · Messstelle '+a.station+(a.distance_km!=null?' ('+Math.round(a.distance_km)+' km)':'')):'';
 const msg=a.level==='none'?{event:'road_clear',title:'Keine Glättehinweise mehr',detail:'Weder Messstelle noch Prognose noch eigene Station zeigen Glätte.'+where}:{event:'road_'+a.level,title:a.label,detail:a.evidence.filter(Boolean).join(' · ')+where};
 const m={id:'m'+(++s.seq),kind:a.level==='none'?'observation':ROAD_KIND[a.level],type:'road',locationId,at:now,provider:'dwd',...msg};
 s.messages.unshift(m);s.messages=s.messages.filter(x=>now-x.at<MESSAGE_TTL_MS).slice(0,MESSAGE_MAX);s.unread++;return m;
}
/* Priorisierte Gefahren: Meldung, sobald eine Gefahr ab Rang „Sturmböen“ neu auftritt (nicht bei jeder Aktualisierung). */
export const HAZARD_MESSAGE_RANK=56;
export function updateHazardMessages(c,list,{now=Date.now(),locationId='home'}={}){
 const shown=(list||[]).filter(h=>h.source!=='possible');
 const s=session(c),cur=new Set(shown.filter(h=>h.rank>=HAZARD_MESSAGE_RANK).map(h=>h.id)),prev=s.hazards||null;s.hazards=cur;
 if(prev===null)return [];
 const out=[];
 for(const h of shown){if(h.rank<HAZARD_MESSAGE_RANK||prev.has(h.id))continue;
  const m={id:'m'+(++s.seq),kind:h.source==='warning'?'warning':h.source==='measured'?'observation':h.source==='forecast'?'forecast':'assessment',type:'hazard',locationId,at:now,provider:h.source==='warning'?'dwd':'local',event:'hazard_'+h.id,title:h.title+' · '+h.source_label,detail:h.detail||''};
  s.messages.unshift(m);s.unread++;out.push(m);}
 if(out.length)s.messages=s.messages.filter(x=>now-x.at<MESSAGE_TTL_MS).slice(0,MESSAGE_MAX);
 return out;
}
/* Regenannäherung aus der Zugrichtung (WR precipitation_motion): Meldung beim Übergang zu „nähert sich“. */
export function updateRainApproach(c,mv,{now=Date.now(),locationId='home'}={}){
 const s=session(c);const near=!!(mv&&mv.detail&&mv.arrival&&mv.arrival!=='jetzt'&&mv.reliability&&mv.reliability!=='gering');
 const prev=s.rainNear;s.rainNear=near;if(!near||prev===true)return null;
 const m={id:'m'+(++s.seq),kind:'forecast',type:'rain',locationId,at:now,provider:'dwd',event:'rain_approach',title:'Regen nähert sich '+mv.direction.replace(/ · .*$/,''),detail:mv.detail+' · Zuverlässigkeit '+mv.reliability};
 s.messages.unshift(m);s.messages=s.messages.filter(x=>now-x.at<MESSAGE_TTL_MS).slice(0,MESSAGE_MAX);s.unread++;return m;
}
/* Ohne Straßenmessung und ohne Prognose ist „keine Glätte“ keine Aussage: dann gar keine Bewertung. */
export function roadAssessment(c,road,now=Date.now()){const i=roadInputs(c,road.snapshot(c),now),a=road.assess(i);return !i.obs&&!i.forecast&&a.level==='none'?null:a;}
export function currentRoad(c){return session(c).roadResult||null;}

/* ---------- Ablauf in der Karte ---------- */
export const ROUTER_INTERVAL_MS=120000;
const runs=new WeakMap();
/* Aufruf bei jedem Kartenupdate: lokal ist billig (HA-Zustand); WeatherRouter nur als Rückfall,
   nur in DWD-Ansichten mit PRO, höchstens alle 2 min, nie parallel. */
export function updateDwdMessages(c,{now=Date.now(),pro=false,resolve=null,radius=RADIUS_DEFAULT,pref='auto',road=null,rain=null}={}){
 const host=c.shadowRoot?.querySelector('[data-dwd-messages-host]');const show=!!pro;
 if(host)host.hidden=!show;if(!show)return null;
 if(!c._dwdView){paintDwdMessages(c,{radius,now});return null;}
 const r=runs.get(c)||{at:0,busy:false,obs:null};runs.set(c,r);
 const local=pref==='router'?null:localLightningObservation(c,now);
 if(!local&&pref!=='local'&&resolve&&!r.busy&&now-r.at>=ROUTER_INTERVAL_MS){r.busy=true;r.at=now;
  Promise.all([resolve(LIGHTNING_DISTANCE),resolve(LIGHTNING_AZIMUTH).catch(()=>null)]).then(([d,a])=>{r.obs=lightningObservation(d,a);}).catch(()=>{r.obs=null;}).finally(()=>{r.busy=false;updateLightning(c,chooseLightning(c,r.obs,{pref}).obs,{radius});paintDwdMessages(c,{radius});});}
 /* Regenannäherung: aus dem Fachkarten-Vorrat (kein eigener Abruf). */
 if(typeof rain==='function'){Promise.resolve().then(()=>rain(c)).then(mv=>{if(updateRainApproach(c,mv,{now:Date.now()}))paintDwdMessages(c,{radius});}).catch(()=>{});}
 /* Straßenwerte: vorhandener Abruf, höchstens alle 15 min, nur hier (DWD-Ansicht + PRO). */
 if(road?.refresh&&road?.snapshot&&road?.assess){
  if(!r.roadBusy&&now-(r.roadAt||0)>=ROAD_INTERVAL_MS){r.roadBusy=true;r.roadAt=now;Promise.resolve(road.refresh(c)).then(done=>{if(done===false)r.roadAt=now-ROAD_INTERVAL_MS+60000;}).catch(()=>{}).finally(()=>{r.roadBusy=false;updateRoad(c,roadAssessment(c,road));paintDwdMessages(c,{radius});});}
  else if(!r.roadBusy)updateRoad(c,roadAssessment(c,road,now),{now});
 }
 const pick=chooseLightning(c,local?null:r.obs,{pref,now});
 updateLightning(c,pick.obs,{now,radius});paintDwdMessages(c,{radius,now});return pick.source;
}
/* Only verified official local/regional events and evidenced measurements belong in the
   current section. Keep each official ID, even when hazard mapping is unknown or two
   alerts share a phenomenon. Forecasts and AIE indications remain separate. */
export function activeMessageRows({snapshot={},regional=[],other=[],hazards=[],now=Date.now()}={}){
 const by=new Map(),types=new Set();
 const add=(w,source,stale=false)=>{
  if(!w?.id||!w.headline||!['local','regional'].includes(w.relevance)||warningPeriod(w,now)!=='active')return;
  const hazard=warningHazard(w),level=Number.isInteger(w.level)&&w.level>=1&&w.level<=4?w.level:officialLevel(w);
  if(by.has(String(w.id)))return;
  by.set(String(w.id),{id:String(w.id),kind:'warning',title:w.headline,source,scope:w.relevance,level,stale,hazard});
  if(hazard&&w.relevance==='local')types.add(hazard);
 };
 for(const w of snapshot.items||[])add(w,'DWD',snapshot.status==='stale');
 for(const w of regional||[])if(w.relevance==='regional'&&w.status==='actual'&&['alert','update'].includes(w.message_type)&&w.source_semantics==='warning_authority')add(w,'DWD',snapshot.status==='stale');
 for(const w of other||[])add(w,w.source_label||'Amtliche Hochwasserinformation');
 const rows=[...by.values()].sort((a,b)=>(b.level||0)-(a.level||0)||(a.scope==='regional')-(b.scope==='regional'));
 for(const h of hazards||[])if(h.source==='measured'&&!types.has(h.id)){
  // A high gauge and precipitation near freezing are observations, not proof of inundation or ice.
  const title=h.id==='flood'?'Erhöhter Pegel':h.id==='freezing_wet'?'Niederschlag bei niedriger Temperatur':h.title;
  rows.push({id:'measurement:'+h.id,kind:'observation',title,source:'Messhinweis',detail:h.detail,hazard:h.id,level:null});
 }
 return rows;
}
export function activeMessageSummary(rows=[]){
 const warnings=rows.filter(x=>x.kind==='warning'),measured=rows.length-warnings.length;
 const level=Math.max(0,...warnings.map(x=>x.level||0));
 const stale=warnings.some(x=>x.stale);
 const label=[warnings.length?warnings.length+(warnings.length===1?' Warnung':' Warnungen'):'',measured?measured+(measured===1?' Messhinweis':' Messhinweise'):''].filter(Boolean).join(' · ');
 return {level:level||null,tone:warnings.length?(level===4?'extreme':level===3?'severe':level===1?'minor':'moderate'):measured?'observation':'normal',label:label+(stale?' · zuletzt bekannt':''),warnings:warnings.length,measured};
}
function summaryMarkup(unread,rows,open){
 const x=activeMessageSummary(rows);
 return x.label?esc(x.label)+(unread&&!open?' <b class="dwd-msg-count">'+unread+'</b> neu':''):unread&&!open?'<b class="dwd-msg-count">'+unread+'</b> neu':'keine neuen';
}
export function activeMessagesMarkup(rows=[],status=null){
 const contents=rows.map(x=>'<li class="dwd-current-row" data-current-kind="'+esc(x.kind)+'" data-current-level="'+esc(x.level||'unknown')+'">'+
 (x.kind==='warning'?'<button type="button" data-open-dwd-warnings data-warning-id="'+esc(x.id)+'" class="dwd-current-action">':'<div class="dwd-current-action">')+
 '<span><strong>'+esc(x.title)+'</strong><small>'+esc(x.source)+(x.scope?' · '+(x.scope==='regional'?'Umgebung':'Bezugsstandort'):'')+(x.level?' · Stufe '+x.level:'')+(x.stale?' · letzter bekannter Stand':'')+(x.detail?' · '+esc(x.detail):'')+'</small></span>'+
 (x.kind==='warning'?'<span aria-hidden="true">›</span></button>':'</div>')+'</li>').join('');
 const warningLink=status&&status!=='optional'?'<button type="button" class="dwd-current-link" data-open-dwd-warnings>Amtliche Wetterwarnungen &amp; Quellenstatus <span aria-hidden="true">›</span></button>':'';
 return contents||warningLink?'<section class="dwd-current" aria-label="Aktuelle Warnungen und Messhinweise">'+(contents?'<ul>'+contents+'</ul>':'')+warningLink+'</section>':'';
}
export function paintDwdMessages(c,{radius=RADIUS_DEFAULT,now=Date.now()}={}){
 const host=c.shadowRoot?.querySelector('[data-dwd-messages-host]');if(!host||host.hidden)return;
 const snap=messageSnapshot(c,now),btn=host.querySelector('[data-dwd-messages]'),rows=c._activeWeatherMessages||[],status=c._activeWarningStatus||null;
 const mapSlot=!!c._dwdView;
 if(!btn||host._messageMapSlot!==mapSlot){
  const wasOpen=btn?.getAttribute('aria-expanded')==='true';
  if(btn&&host._messageMapSlot)c._onDwdMessagesToggle?.(false,null);
  host._messageMapSlot=mapSlot;host._messagePanelHTML=messagesPanel(snap.messages,{radius,rows,status});
  host.innerHTML=messagesDropdown(snap.unread,snap.messages,{open:wasOpen,chevron:c._asset?.('system-chevron-silver')||'',radius,mapSlot,rows,status});
  if(wasOpen&&mapSlot)c._onDwdMessagesToggle?.(true,host.querySelector('.dwd-messages-pop'));
  return;
 }
 const open=btn.getAttribute('aria-expanded')==='true';
 const summary=summaryMarkup(snap.unread,rows,open);if(btn.querySelector('strong').innerHTML!==summary)btn.querySelector('strong').innerHTML=summary;
 const tone=activeMessageSummary(rows).tone;if(btn.dataset.warningTone!==tone)btn.dataset.warningTone=tone;
 const panel=host.querySelector('[data-dwd-messages-panel]'),html=messagesPanel(snap.messages,{radius,rows,status});
 if(panel&&host._messagePanelHTML!==html){host._messagePanelHTML=html;panel.outerHTML=html;}
}
export function dwdMessagesClick(c,e){
 const t=e.target.closest?.('[data-dwd-map-toggle]');
 if(t){const open=t.getAttribute('aria-expanded')!=='true';t.setAttribute('aria-expanded',String(open));setMapOpen(open);c._onDwdMessagesToggle?.(true,t.closest('.dwd-messages-pop'));return true;}
 const b=e.target.closest?.('[data-dwd-messages]');if(!b)return false;
 const pop=b.parentElement.querySelector('.dwd-messages-pop'),open=pop.hidden;pop.hidden=!open;b.setAttribute('aria-expanded',String(open));
 if(open){markRead(c);b.querySelector('strong').innerHTML=summaryMarkup(0,c._activeWeatherMessages||[],true);}
 c._onDwdMessagesToggle?.(open,pop);
 return true;
}

/* ---------- Darstellung ---------- */
const esc=v=>String(v??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const KIND={observation:'Beobachtung',warning:'Amtliche Warnung',forecast:'Prognose',assessment:'Einschätzung'};
const time=t=>{const d=new Date(t);return String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0');};
const PROVIDERS={dwd:'Deutscher Wetterdienst (DWD) · Straßenwetter',blitzortung_local:'Lokale Blitzerkennung (Home Assistant)',fmi:'Finnischer Wetterdienst (FMI)',dwd:'Deutscher Wetterdienst (DWD)',eccc:'Environment Canada'};
export function messagesButton(unread,{open=false,chevron='',rows=[]}={}){return '<button type="button" class="dwd-messages-button" data-warning-tone="'+activeMessageSummary(rows).tone+'" data-dwd-messages aria-expanded="'+open+'" aria-controls="wsp-dwd-messages"><span>Wetter-Meldungen</span><strong>'+summaryMarkup(unread,rows,open)+'</strong>'+(chevron?'<img class="dwd-msg-chevron" src="'+chevron+'" alt="">':'<span aria-hidden="true">›</span>')+'</button>';}
/* Drop-down: das Fenster liegt als Ebene unter dem Knopf und verschiebt keine Kacheln. */
/* mapSlot: DWD-Karte – schmal unter der Liste (ein-/ausklappbar, Zustand pro Browser), ab 900 px rechts daneben. */
const MAP_OPEN_KEY='wsp.dwd.map.open.v1';
export function mapOpen(){try{return globalThis.localStorage?.getItem(MAP_OPEN_KEY)!=='0';}catch{return true;}}
function setMapOpen(v){try{globalThis.localStorage?.setItem(MAP_OPEN_KEY,v?'1':'0');}catch{}}
export function messagesDropdown(unread,list,{open=false,chevron='',radius=RADIUS_DEFAULT,mapSlot=false,rows=[],status=null}={}){return '<div class="dwd-messages-dd" data-dwd-messages-dd>'+messagesButton(unread,{open,chevron,rows})+'<div class="dwd-messages-pop'+(mapSlot?' has-map-slot':'')+'" id="wsp-dwd-messages" role="region" aria-label="Wetter-Meldungen"'+(open?'':' hidden')+'>'+messagesPanel(list,{radius,rows,status})+(mapSlot?'<button type="button" class="dwd-map-toggle" data-dwd-map-toggle aria-expanded="'+mapOpen()+'"><span>DWD-Karte</span>'+(chevron?'<img class="dwd-msg-chevron" src="'+chevron+'" alt="">':'<span aria-hidden="true">›</span>')+'</button>':'')+(mapSlot?'<aside class="dwd-map-slot" data-dwd-map-slot aria-label="DWD-Karte"><strong>DWD-Karte</strong><small>Beobachtungsraum '+clampRadius(radius)+' km · Radar folgt</small></aside>':'')+'</div></div>';}
export function messagesPanel(list,{radius=RADIUS_DEFAULT,rows=[],status=null}={}){
 const activeTypes=new Set(rows.map(x=>x.hazard).filter(Boolean));
 list=list.filter(m=>!(m.type==='hazard'&&activeTypes.has(String(m.event).replace(/^hazard_/,''))));
 const items=list.length?list.map(m=>'<li class="dwd-msg" data-kind="'+esc(m.kind)+'" data-event="'+esc(m.event)+'"><time>'+time(m.at)+'</time><span class="dwd-msg-icon" aria-hidden="true">'+(m.type==='hazard'?'⚠':m.type==='rain'?'☂':m.type==='road'?(m.event==='road_clear'?'○':'❄'):m.event==='end'?'○':'ϟ')+'</span><div><strong>'+esc(m.title)+'</strong><small>'+esc(m.detail)+'</small><em>'+KIND[m.kind]+' · '+esc(PROVIDERS[m.provider]||m.provider||'Quelle unbekannt')+(m.provider==='blitzortung_local'?'':' über WeatherRouter')+'</em></div></li>').join(''):'<li class="dwd-msg-empty">Zurzeit keine Meldungen im Umkreis von '+clampRadius(radius)+' km.</li>';
 return '<section class="dwd-messages" data-dwd-messages-panel>'+activeMessagesMarkup(rows,status)+'<header><span>Weitere Wetter-Meldungen</span><small>Beobachtungsraum '+clampRadius(radius)+' km · neueste oben</small></header><ol>'+items+'</ol></section>';
}
export const dwdMessagesCSS=`
.dwd-messages-button{box-sizing:border-box;display:grid;grid-template-columns:1fr auto auto;align-items:center;gap:6px;width:100%;margin:0 0 7px;padding:7px 10px;border:1px solid #bca16c;border-radius:8px;background:linear-gradient(180deg,#26394a,#0d1e30);color:#e1c68e;font:500 11px/1.35 system-ui;text-align:left;cursor:pointer}
.dwd-messages-button[data-warning-tone=minor]{border-color:#d6bd69;background:#453c24;color:#f3d283}
.dwd-messages-button[data-warning-tone=moderate]{border-color:#e68d49;background:#4b3021;color:#ffbc83}
.dwd-messages-button[data-warning-tone=severe]{border-color:#e26861;background:#54262a;color:#ffb5ad}
.dwd-messages-button[data-warning-tone=extreme]{border-color:#ce78b7;background:#47243e;color:#f3b1e6}
.dwd-messages-button[data-warning-tone=observation]{border-color:#bca16c;background:#3a3325;color:#e5c27e}
.dwd-messages-button[data-warning-tone]:not([data-warning-tone=normal]) strong{color:inherit;text-align:right;overflow-wrap:anywhere}
.dwd-messages-button{grid-template-columns:minmax(0,1fr) minmax(0,auto) auto}
.dwd-current{padding:7px;min-width:0}
.dwd-current ul{list-style:none;padding:0;margin:0;display:grid;gap:4px;max-height:none;overflow:visible}
.dwd-current-row{min-width:0;list-style:none;border:1px solid #e68d49;border-radius:8px;background:#4b3021;color:#ffdbc5}
.dwd-current-row[data-current-level="1"]{border-color:#d6bd69;background:#453c24;color:#f3d283}
.dwd-current-row[data-current-level="3"]{border-color:#e26861;background:#54262a;color:#ffb5ad}
.dwd-current-row[data-current-level="4"]{border-color:#ce78b7;background:#47243e;color:#f3b1e6}
.dwd-current-row[data-current-kind=observation]{border-color:#bca16c;background:#3a3325;color:#e5c27e}
.dwd-current-action,.dwd-current-link{box-sizing:border-box;width:100%;display:flex;align-items:center;justify-content:space-between;gap:6px;min-width:0;min-height:44px;padding:6px 9px;border:0;background:transparent;color:inherit;text-align:left;font:inherit;overflow-wrap:anywhere}
button.dwd-current-action,.dwd-current-link{cursor:pointer}
.dwd-current-action strong,.dwd-current-action small{display:block;font:500 11px/1.35 system-ui}
.dwd-current-action small{font-weight:400;opacity:.88}
.dwd-current-link{color:#e1c68e;font:500 11px/1.35 system-ui}
.dwd-current-action:focus-visible,.dwd-current-link:focus-visible{outline:2px solid #f1d395;outline-offset:-2px;border-radius:6px}
.dwd-messages-button strong{font:500 11px/1.35 system-ui;color:#b9c9d7}
.dwd-msg-count{display:inline-block;min-width:16px;padding:0 5px;margin-right:3px;border-radius:999px;background:linear-gradient(180deg,#fff1ce,#e5ca95 45%,#b08a4f);color:#1b140a;font:700 10px/16px system-ui;text-align:center}
.dwd-messages{margin:0;border:1px solid #c1cbd2b0;border-radius:12px;background:#0b1322e6;overflow:hidden}
.dwd-messages>header{display:flex;justify-content:space-between;align-items:baseline;gap:8px;padding:8px 11px;border-bottom:1px solid #c8ccd433}
.dwd-messages>header span{font-family:Georgia,'Times New Roman',serif;font-weight:650;letter-spacing:.1em;text-transform:uppercase;font-size:12px;color:#f1d395}
.dwd-messages>header small{font:400 10px/1.3 system-ui;color:#9fb0c0}
.dwd-messages ol{list-style:none;margin:0;padding:4px 0;max-height:260px;overflow:auto}
.dwd-msg{display:grid;grid-template-columns:38px 20px 1fr;gap:6px;align-items:start;padding:7px 11px}
.dwd-msg+.dwd-msg{border-top:1px solid #c8ccd41a}
.dwd-msg time{font:600 11px/1.4 system-ui;color:#c9cfd9}
.dwd-msg-icon{font:700 15px/1.1 system-ui;color:#f0c66c;text-align:center}
.dwd-msg[data-event=end] .dwd-msg-icon,.dwd-msg[data-event=road_clear] .dwd-msg-icon{color:#89dcb0}
.dwd-msg[data-event^=road_] .dwd-msg-icon{color:#a9d4ff}
.dwd-msg strong{display:block;font:600 12px/1.35 system-ui;color:#eef1f5}
.dwd-msg small{display:block;font:400 11px/1.35 system-ui;color:#b9c9d7}
.dwd-msg em{display:block;margin-top:2px;font:italic 400 10px/1.3 system-ui;color:#8fa1b3}
.dwd-msg-empty{padding:10px 11px;font:400 11px/1.4 system-ui;color:#9fb0c0}
.dwd-messages-dd{position:relative;z-index:6}
.dwd-msg-chevron{width:15px;height:15px;object-fit:contain;transform:rotate(-90deg);transition:transform .24s}
.dwd-messages-button[aria-expanded=true]{border-color:#c9a765;border-bottom-left-radius:0;border-bottom-right-radius:0}
.dwd-messages-button[aria-expanded=true] .dwd-msg-chevron{transform:rotate(90deg)}
.dwd-messages-pop{position:relative;margin-top:-8px;padding:0}/* 3.8.59: klappt im Fluss auf und schiebt den Inhalt darunter, statt ihn halb zu verdecken */
.dwd-messages-pop[hidden]{display:none}
.dwd-messages-pop .dwd-messages{border:1px solid #c9a765;border-top:0;border-radius:0 0 8px 8px;background:linear-gradient(145deg,#26394b,#101c2a);box-shadow:0 10px 24px #0009}
.dwd-messages-pop .dwd-messages>header span{display:none}
.dwd-messages-pop .dwd-messages>header{padding:6px 11px}
/* Karte: schmal unter der Liste, ab 900 px rechts daneben (Wunsch Christian 19.12.: auch mobil). */
.dwd-messages-pop.has-map-slot{border:1px solid #c9a765;border-top:0;border-radius:0 0 8px 8px;background:linear-gradient(145deg,#26394b,#101c2a);box-shadow:0 10px 24px #0009;overflow:hidden}
.dwd-messages-pop.has-map-slot[hidden]{display:none}
.dwd-messages-pop.has-map-slot .dwd-messages{border:0;border-radius:0;box-shadow:none;background:none}
.dwd-messages-pop.has-map-slot .dwd-messages ol{max-height:200px}
.dwd-map-toggle{all:unset;box-sizing:border-box;display:flex;align-items:center;justify-content:space-between;width:calc(100% - 20px);margin:0 10px 6px;padding:6px 10px;border:1px solid #c9a76588;border-radius:8px;background:#0d0f14aa;color:#e1c68e;font:500 11px/1.35 system-ui;cursor:pointer}
.dwd-map-toggle[aria-expanded=true] .dwd-msg-chevron{transform:rotate(90deg)}
.dwd-map-toggle[aria-expanded=false]+.dwd-map-slot{display:none}
.dwd-map-slot{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;height:230px;margin:0 10px 10px;border:1px dashed #c9a76599;border-radius:8px;background:repeating-linear-gradient(135deg,#ffffff06 0 10px,#0000 10px 20px);text-align:center;padding:12px;box-sizing:border-box}
.dwd-map-slot strong{font-family:Georgia,'Times New Roman',serif;letter-spacing:.1em;text-transform:uppercase;font-size:12px;color:#f1d395}
.dwd-map-slot small{font:400 11px/1.4 system-ui;color:#9fb0c0;max-width:300px}
@container station (min-width:900px){.dwd-map-toggle{display:none}.dwd-map-toggle[aria-expanded=false]+.dwd-map-slot{display:flex}.dwd-messages-pop.has-map-slot{display:grid;grid-template-columns:minmax(320px,1fr) minmax(0,1.2fr)}.dwd-messages-pop.has-map-slot[hidden]{display:none}.dwd-messages-pop.has-map-slot .dwd-messages{border-right:1px solid #c8ccd433}.dwd-messages-pop.has-map-slot .dwd-messages ol{max-height:260px}.dwd-map-slot{height:auto;min-height:220px;margin:10px}}
@media (prefers-reduced-motion:reduce){.dwd-msg-chevron{transition:none}}
`;
