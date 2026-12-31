import {forecastHazards,floodWarnings,FLOOD_CAPABILITY,uvHazard,POLLEN_CAPS,pollenHazard} from './hazards.js?v=3.8.62';
/* Premium-Fachkarten (Masterkonzept §10.10; Schlachtplan F2/F3/F5) · Weather Station Premium by Christian Köhler.
   Eigene Kartenfamilie neben der unveränderten Wetterstation: atmosphärischer Kopf, zwei Kennzahlen,
   Verlaufsgrafik, Detailzeilen, Ergebnis-/Quellenzeile. Daten nur über WeatherRouter (station_series,
   Straßenwetter-Abruf, Warnungen) und die eigene Station. Messung, Modell, Warnung und Einschätzung
   werden getrennt ausgewiesen; ohne Daten erscheint „nicht verfügbar“ statt einer erfundenen Aussage. */
import {stationSeries,precipitationNowcast,precipitationMotion,stationRing,resolveHazardFeed,resolveLatest,riverGauges,refreshRoadWeather,roadWeatherSnapshot,dwdWarningSnapshot,forgetProDiagnosticParent,locationContext,updateDwdWarnings} from './pro-diagnostics.js?v=3.9.8';
import {motionSummary} from './precip-motion.js?v=3.8.62';
import {stationLabel} from './dwd-map.js?v=3.9.1';
import {mountMap,destroyMap} from './map-engine.js?v=3.9.10';
import {currentLightning,RADIUS_DEFAULT,aieLocal} from './dwd-messages.js?v=3.9.10';
import {proSettings} from './configuration-model.js?v=3.0.11';
import {assessRoad,FORECAST_CODES,CONDITION_LABELS,localEvidence} from './dwd-road.js?v=3.9.10';
import {roadInputs} from './dwd-messages.js?v=3.9.10';

export const FACHKARTEN=Object.freeze({region:'Regionale Wetterlage',road:'Straßenverhältnisse',ice:'Glätteentwicklung',precip:'Niederschlagsentwicklung'});
const esc=v=>String(v??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const de=(v,d=1)=>Number.isFinite(v)?(Math.round(v*10**d)/10**d).toLocaleString('de-DE',{minimumFractionDigits:d,maximumFractionDigits:d}):'—';
const hm=t=>{const x=new Date(t);return String(x.getHours()).padStart(2,'0')+':'+String(x.getMinutes()).padStart(2,'0');};
const DIRS=['N','NO','O','SO','S','SW','W','NW'];
const dir=a=>Number.isFinite(a)?DIRS[Math.round(((a%360)+360)%360/45)%8]:null;

/* ---------- reine Auswertung (testbar) ---------- */
export function seriesPoints(result,now=Date.now()){
 const rec=Array.isArray(result?.records)?result.records:[];
 return rec.map(r=>({t:Date.parse(r?.valid_at),v:typeof r?.value==='number'&&Number.isFinite(r.value)?r.value:null,raw:r})).filter(p=>Number.isFinite(p.t)&&p.t>=now-3600000).sort((a,b)=>a.t-b.t);
}
/* Glätterisiko je Stunde aus SWSMOS-Zustand (+ Temperatur): 0 Gering … 4 Akut. */
export function iceRiskSeries(cond,temp){
 const tAt=t=>temp.find(p=>Math.abs(p.t-t)<1800000)?.v??null;
 return cond.filter(p=>p.v!==null).map(p=>{const c=FORECAST_CODES[p.v],tv=tAt(p.t);
  const level=c==='glaze'?4:c==='snow'||c==='freezing_wet'?3:c==='rime'?2:c==='moist'?(tv!==null&&tv<=0.5?2:1):c==='dry'?(tv!==null&&tv<=0?1:0):null;
  return {t:p.t,v:level,code:c};}).filter(p=>p.v!==null);
}
const RISK=['Gering','Leicht','Mittel','Hoch','Akut'];/* gleiche Stufen wie die Diagrammachse */
export function iceSummary(risk,now=Date.now()){
 if(!risk.length)return null;
 const begin=risk.find(p=>p.v>=2),max=Math.max(...risk.map(p=>p.v)),peak=risk.filter(p=>p.v===max);
 const first=risk[0].v,next6=risk.filter(p=>p.t<=now+6*3600000);const m6=Math.max(...next6.map(p=>p.v));
 const trend=m6>first?'Zunehmend':m6<first||risk.slice(-3).every(p=>p.v<first)?'Abnehmend':'Gleichbleibend';
 const codes=[...new Set(risk.filter(p=>p.v>=2).map(p=>CONDITION_LABELS[p.code]))];
 return {current:RISK[first],trend,begin:begin?begin.t:null,peak:max>=2?[peak[0].t,peak[peak.length-1].t]:null,max:RISK[max],factors:codes};
}
/* MOSMIX: stündliche Modellmenge und Wahrscheinlichkeit – kein Radar-Nowcast. */
export function precipSummary(rr,prob){
 const pAt=t=>prob.find(p=>Math.abs(p.t-t)<1800000)?.v??null;
 const wet=rr.filter(p=>p.v!==null&&p.v>=0.1);
 const known=rr.filter(p=>Number.isFinite(p.v));
 if(!known.length)return null;
 const complete=known.length===rr.length&&rr.every((p,i)=>!i||p.t-rr[i-1].t===3600000);
 const begin=wet[0]?.t??null;let dur=0;
 if(begin!==null){for(const p of rr.filter(p=>p.t>=begin)){if(p.v!==null&&p.v>=0.1&&p.t===begin+dur*3600000)dur++;else break;}}
 const sum=known.reduce((a,p)=>a+p.v,0),probVals=prob.map(p=>p.v).filter(Number.isFinite),maxP=probVals.length?Math.max(...probVals):null;
 const peak=wet.reduce((a,p)=>!a||p.v>a.v?p:a,null);
 const first=rr.slice(0,3).reduce((a,p)=>a+(p.v||0),0),last=rr.slice(-3).reduce((a,p)=>a+(p.v||0),0);
 const trend=!complete?null:!wet.length?(sum>0?'Niederschlagsspuren':'Trocken'):last>first*1.3&&last>=0.3?'Zunehmend':first>last*1.3&&first>=0.3?'Abnehmend':'Gleichbleibend';
 return {begin,hours:dur,sum,maxProb:maxP,complete,peak:peak?{t:peak.t,v:peak.v}:null,trend,probAtBegin:begin!==null?pAt(begin):null};
}

export function precipClass(mm){return !Number.isFinite(mm)?null:mm<0.1?'Trocken':mm<1?'Leicht':mm<4?'Mäßig':'Stark';}
/* Nebel nur als lokale Einschätzung der eigenen Station (Taupunktdifferenz + Feuchte), keine Sichtweitenmessung. */
export function fogHint(t,td,rh){if(!Number.isFinite(t)||!Number.isFinite(td))return null;const sp=t-td;return sp<=1&&(!Number.isFinite(rh)||rh>=95)?'Lokal möglich':sp<=2.5?'Dunst möglich':'Kein Hinweis';}

/* Radar-Nowcast (DWD RV/RADVOR, 5 min): Beginn, Dauer, Spitze, Entwicklung. Klassen nach mm/h. */
export const rateClass=v=>!Number.isFinite(v)?null:v<0.1?'Trocken':v<2.5?'Leicht':v<10?'Mäßig':'Stark';
export function nowcastPoints(res){return (Array.isArray(res?.series)?res.series:[]).map(x=>({t:Date.parse(x?.valid_at),v:typeof x?.rate_mm_h==='number'&&Number.isFinite(x.rate_mm_h)?x.rate_mm_h:null,kind:x?.kind})).filter(p=>Number.isFinite(p.t)).sort((a,b)=>a.t-b.t);}
export function nowcastSummary(pts){
 const v=pts.filter(p=>p.v!==null);if(!v.length)return null;
 const obs=pts.find(p=>p.kind==='observation')??pts.find(p=>p.kind==null);
 const raining=obs?.v>=0.1,start=raining?obs:v.find(p=>p.v>=0.1)||null;
 const complete=pts.length===v.length&&pts.every((p,i)=>!i||p.t-pts[i-1].t===300000);
 let end=null;if(start){let previous=start;for(const p of pts.filter(p=>p.t>start.t)){if(p.v===null||p.t-previous.t!==300000)break;if(p.v<0.1){end=p;break;}previous=p;}}
 const wet=start?v.filter(p=>p.t>=start.t&&(!end||p.t<end.t)):[];
 const peak=wet.reduce((a,p)=>!a||p.v>a.v?p:a,null),mm=v.reduce((a,p)=>a+(p.v||0)*5/60,0);
 const head=v.slice(0,6),tail=v.slice(-6),avg=a=>a.reduce((s,p)=>s+p.v,0)/Math.max(1,a.length);
 const trend=!complete?null:!start?(mm>0?'Niederschlagsspuren':'Trocken'):avg(tail)>avg(head)*1.3&&avg(tail)>=0.3?'Zunehmend':avg(head)>avg(tail)*1.3&&avg(head)>=0.3?'Abschwächend':'Gleichbleibend';
 return {raining,complete,begin:start?start.t:null,end:end?end.t:null,openEnd:!!start&&!end,durationMin:start&&end?Math.round((end.t-start.t)/60000):null,peak:peak?{t:peak.t,v:peak.v,cls:rateClass(peak.v)}:null,mm,trend,lastT:v[v.length-1].t};
}

/* ---------- Darstellung ---------- */
const HEAD=`<svg class="fk-head-art" viewBox="0 0 400 120" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><radialGradient id="fkb1" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#3fd0c9" stop-opacity=".55"/><stop offset=".6" stop-color="#1f8fa8" stop-opacity=".25"/><stop offset="1" stop-color="#0b2236" stop-opacity="0"/></radialGradient><radialGradient id="fkb2" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#d7e86a" stop-opacity=".45"/><stop offset=".5" stop-color="#2aa6a0" stop-opacity=".25"/><stop offset="1" stop-color="#0b2236" stop-opacity="0"/></radialGradient></defs><rect width="400" height="120" fill="#0a1626"/><g opacity=".9"><ellipse cx="300" cy="30" rx="90" ry="34" fill="url(#fkb1)"/><ellipse cx="360" cy="78" rx="70" ry="28" fill="url(#fkb2)"/><ellipse cx="120" cy="18" rx="80" ry="22" fill="url(#fkb1)"/></g><g fill="none" stroke="#c9a765" stroke-opacity=".35" stroke-width=".8"><path d="M0 70 Q60 52 110 64 T220 58 T330 70 T400 60"/><path d="M40 0 Q70 40 60 80 T90 120"/><path d="M250 0 Q240 50 270 90 T260 120"/></g><g stroke="#e8f0f8" stroke-opacity=".75" stroke-width="1.4" stroke-linecap="round">${[[150,70],[190,52],[230,84],[275,46],[320,96],[355,40]].map(([x,y])=>`<path d="M${x} ${y} l18 -8 m0 0 l-6 -1 m6 1 l-3 5"/>`).join('')}</g><g fill="none" stroke="#e5ca95"><circle cx="200" cy="58" r="28" stroke-opacity=".55" stroke-dasharray="3 3"/><circle cx="200" cy="58" r="14" stroke-opacity=".8"/><circle cx="200" cy="58" r="4" fill="#f0c66c" stroke="none"/></g></svg>`;
export function chartSVG(points,{min=null,max=null,yTicks=[],zero=null,from,to,xTicks=[],step=3600000,colors=['#4aa8ff','#7a5cff']}={}){
 const W=640,H=230,L=78,R=12,T=14,B=38,visible=points.filter(p=>p.t>=from&&p.t<=to),vals=visible.map(p=>p.v).filter(Number.isFinite);
 if(!vals.length)return '<div class="fk-empty">Keine Verlaufsdaten verfügbar.</div>';
 let lo=min??Math.min(...vals),hi=max??Math.max(...vals);if(hi-lo<1e-6){hi+=1;lo-=1;}
 const x=t=>L+(W-L-R)*((t-from)/Math.max(1,to-from)),y=v=>T+(H-T-B)*(1-(v-lo)/(hi-lo));
 const paths=[];let previous=null;
 for(const p of visible){
  if(!Number.isFinite(p.v)){previous=null;continue;}
  if(!previous||p.t-previous.t>step*1.25)paths.push([]);
  paths.at(-1).push(p);previous=p;
 }
 const pts=paths.flat();
 const line=segment=>segment.map((p,i)=>(i?'L':'M')+x(p.t).toFixed(1)+' '+y(p.v).toFixed(1)).join(' ');
 const id='fkg'+Math.random().toString(36).slice(2,7);
 return `<svg class="fk-chart" viewBox="0 0 ${W} ${H}" role="img"><defs><linearGradient id="${id}" x1="0" x2="1"><stop offset="0" stop-color="${colors[0]}"/><stop offset="1" stop-color="${colors[1]}"/></linearGradient><linearGradient id="${id}f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${colors[0]}" stop-opacity=".55"/><stop offset="1" stop-color="${colors[1]}" stop-opacity=".05"/></linearGradient></defs>`+
  yTicks.map(([v,l])=>`<line x1="${L}" x2="${W-R}" y1="${y(v)}" y2="${y(v)}" class="fk-grid"/><text x="${L-8}" y="${y(v)+7}" class="fk-ylab">${esc(l)}</text>`).join('')+
  xTicks.map(([t,l],i,a)=>`<line x1="${x(t)}" x2="${x(t)}" y1="${T}" y2="${H-B}" class="fk-grid fk-vgrid"/><text x="${x(t)}" y="${H-10}" class="fk-xlab${l==='Jetzt'?' is-now':''}"${i===a.length-1&&a.length>1?' style="text-anchor:end"':''}>${esc(l)}</text>`).join('')+
  (zero!==null&&zero>=lo&&zero<=hi?`<line x1="${L}" x2="${W-R}" y1="${y(zero)}" y2="${y(zero)}" class="fk-zero"/><text x="${W-R-4}" y="${y(zero)-5}" class="fk-zero-lab">0 °C · Gefrierpunkt</text>`:'')+
  paths.map(segment=>segment.length===1?`<circle cx="${x(segment[0].t)}" cy="${y(segment[0].v)}" r="3" fill="${colors[0]}"/>`:`<path d="${line(segment)} L${x(segment.at(-1).t)} ${H-B} L${x(segment[0].t)} ${H-B} Z" fill="url(#${id}f)"/><path d="${line(segment)}" fill="none" stroke="url(#${id})" stroke-width="3.4" stroke-linejoin="round"/>`).join('')+
  (pts[0]?`<circle cx="${x(pts[0].t)}" cy="${y(pts[0].v)}" r="8" class="fk-now"/>`:'')+'</svg>';
}
function hourTicks(from,hours,step){const out=[[from,'Jetzt']];for(let h=step;h<=hours;h+=step)out.push([from+h*3600000,'+'+h+'h']);return out;}
/* 3.9.9: Eine Kennzahl mit `details` lässt sich antippen und zeigt ihre Grundlage (z. B. die Straßenmessstellen). */
function kpiMarkup(k){
 const body=`<span class="fk-ico" aria-hidden="true">${esc(k.icon)}</span><div><small>${esc(k.label)}</small><strong class="${k.tone?'tone-'+k.tone:''}">${esc(k.value)}</strong>${k.sub?`<em>${esc(k.sub)}</em>`:''}</div>`;
 if(!k.details?.rows?.length)return `<section class="fk-kpi">${body}</section>`;
 return `<details class="fk-kpi fk-kpi-more"><summary aria-label="${esc(k.label+': '+k.value+' – '+k.details.title)}">${body}<span class="fk-more-hint" aria-hidden="true">${esc(k.details.hint||'Grundlage')} ›</span></summary>`+
  `<div class="fk-more"><h4>${esc(k.details.title)}</h4><ul>${k.details.rows.map(r=>`<li><b>${esc(r.title)}</b><span class="${r.tone?'tone-'+r.tone:''}">${esc(r.value)}</span>${r.meta?`<small>${esc(r.meta)}</small>`:''}</li>`).join('')}</ul>${k.details.note?`<p>${esc(k.details.note)}</p>`:''}</div></details>`;
}
export function fachkarteMarkup({title,subtitle,kpis=[],chart=null,rows=[],result=null,footer='',notice='',map=false}){
 return `<article class="fk-card" aria-label="${esc(title)}"><p class="fk-subtitle">${esc(subtitle)}</p>`+
  (notice?`<p class="fk-notice">${esc(notice)}</p>`:'')+
  `<div class="fk-values"><div class="fk-kpis">${kpis.map(kpiMarkup).join('')}</div>`+
  (map?`<section class="fk-panel fk-visual fk-map"><div class="fk-map-slot dwd-map-slot" data-fk-map-slot><strong>DWD-Karte</strong><small>wird geladen …</small></div></section>`:'')+
  (chart?`<section class="fk-panel fk-visual"><h3>${esc(chart.title)} <small>${esc(chart.hint||'')}</small></h3>${chart.svg}</section>`:'')+
  (rows.length?`<section class="fk-panel fk-rows">${rows.map(r=>`<div class="fk-row"><span class="fk-ico" aria-hidden="true">${esc(r.icon)}</span><span>${esc(r.label)}</span><b class="${r.tone?'tone-'+r.tone:''}">${esc(r.value)}</b></div>`).join('')}</section>`:'')+
  `</div>`+(result?`<p class="fk-result">${esc(result)}</p>`:'')+`<footer class="fk-foot">${esc(footer)}</footer></article>`;
}

/* ---------- Datenaufbereitung je Karte ---------- */
/* Eigene Station: Regenrate-Entität, sonst AIE-Messwerte (rain_rate bzw. 5-min-Menge ×12 aus dem kumulativen Zähler). */
export function ownRainRate(c){const v=localNum(c,'rain_rate');if(v!==null)return v;const id=c?._config?.aie?.entity||'sensor.wetterstation_wetterzustand';const f=(c?._rawHass||c?._hass)?.states?.[id]?.attributes?.messwerte;if(f&&typeof f==='object'){if(Number.isFinite(f.rain_rate))return f.rain_rate;if(Number.isFinite(f.rain5))return Math.round(f.rain5*12*10)/10;}return null;}
function localNum(c,k){const state=c?._state?.(k)?.state;if(state==null||String(state).trim()==='')return null;const v=Number(state);return Number.isFinite(v)?v:null;}
function localPrecipitation(c,rate){
 const detected=c?._state?.('rain_detected')?.state==='on';
 return rate===null?(detected?'Feuchtesignal aktiv':'—'):de(rate,rate>0&&rate<0.1?2:1)+' mm/h'+(detected?' · Feuchtesignal aktiv':'');
}
/* Ortsbefund hat Vorrang vor „trocken“: Niesel/Regen an der eigenen Station oder gesättigte Luft
   werden nie als „kein Niederschlag“ gezeigt (Radar erfasst Niesel oft nicht). */
export function withLocal(ev,args){
 if(!ev||!(ev.rain||ev.saturated))return args;
 const k=[...(args.kpis||[])],first=k[0]||{};
 const radarDry=/Kein Niederschlag|Niederschlagsspuren|Trocken/.test(String(first.value||''));
 if(ev.rain)k[0]={icon:'☂',label:'Aktuell am Standort',value:ev.drizzle?'Nieselregen':'Niederschlag',sub:'eigene Station'+(radarDry?' · Radar ohne Echo (Niesel oft unter der Erfassungsgrenze)':''),tone:'warn'};
 const note=ev.saturated&&!ev.rain?'Luftfeuchte '+Math.round(ev.humidity)+' % – Nässe, Nebelnässen oder Nieselregen möglich, auch wenn Radar trocken zeigt.':'';
 const rows=(args.rows||[]).map(r=>r.label==='Prognostizierte Entwicklung'&&ev.rain&&/Trocken|Niederschlagsspuren/.test(String(r.value))?{...r,value:'Niesel/Regen am Standort'}:r);
 return {...args,kpis:k,rows,notice:[args.notice,note].filter(Boolean).join(' ')};
}
/* Warnstatus (dwdWarningSnapshot) in Klartext. Vorher wurden „ready“/„calm“ erwartet, die es nicht gibt –
   deshalb stand selbst bei erfolgreicher Abfrage ohne Warnung „Nicht verfügbar“ (Befund 23.12.). */
export function warningStatusText(w){
 const st=w?.status;
 if(st==='warnings')return {value:(w.count||0)+' Meldung'+(w.count===1?'':'en'),sub:''};
 if(st==='no_matching_warnings')return {value:'Keine',sub:'DWD-Punktabfrage bestätigt'};
 if(st==='partial')return {value:'Eingeschränkt',sub:w.reason==='coverage_unconfirmed'?'Gebietsabdeckung nicht bestätigt':w.reason==='missing_geometry'?'Gebiet nicht vollständig zuordenbar':w.reason==='source_error'?'DWD-Warnquelle gestört':'Teilantwort des DWD'};
 if(st==='loading'||st==='not_checked')return {value:'Wird geprüft …',sub:''};
 if(st==='stale')return {value:'Veraltet',sub:'letzter Abruf zu alt'};
 if(st==='location_missing')return {value:'Nicht verfügbar',sub:'HA-Standort fehlt'};
 if(st==='unsupported')return {value:'Nicht verfügbar',sub:'Warnquelle in WeatherRouter nicht freigegeben'};
 if(st==='optional')return {value:'Nicht verfügbar',sub:'ohne WeatherRouter'};
 return {value:'Nicht verfügbar',sub:w?.error?'Fehler: '+w.error:''};
}
const trendIcon=trend=>trend==='Zunehmend'?'↗':['Abnehmend','Abschwächend'].includes(trend)?'↘':'→';
/* Vorrat: WR-Antworten je Karte 5 min frisch, bis 30 min als Sofortanzeige (danach im Hintergrund erneuert).
   PRO lädt den Vorrat alle 5 min vor (nur sichtbarer Tab), damit Fachkarten ohne Wartezeit öffnen. */
export const FK_FRESH_MS=300000,FK_MAX_AGE_MS=1800000,FK_HOURS=12;
export const FK_CAPS=['weather.point.precipitation_1h','weather.point.precipitation_probability','weather.point.road_surface_condition','weather.point.road_surface_temperature','weather.point.wind_gusts','weather.point.weather_code','weather.point.temperature'];
const stores=new WeakMap();
function store(c){let s=stores.get(c);if(!s){s=new Map();stores.set(c,s);}return s;}
export function cached(c,key,load,now=Date.now()){
 const s=store(c),e=s.get(key);
 const refresh=()=>{if(e?.busy)return e.busy;const p=Promise.resolve().then(load).then(v=>{s.set(key,{v,at:Date.now()});return v;},err=>{const cur=s.get(key);if(cur)delete cur.busy;throw err;});s.set(key,{...(e||{}),busy:p});return p;};
 if(e&&'v' in e&&now-e.at<FK_MAX_AGE_MS){if(now-e.at>=FK_FRESH_MS&&!e.busy)refresh().catch(()=>{});return Promise.resolve(e.v);}
 return e?.busy||refresh();
}
export function fkCacheAge(c,now=Date.now()){let min=null;for(const e of store(c).values())if('v' in e&&(min===null||e.at<min))min=e.at;return min===null?null:now-min;}
function clip(res,hours,now){if(!res||!Array.isArray(res.records))return res;const end=now+hours*3600000;return {...res,records:res.records.filter(r=>{const t=Date.parse(r?.valid_at);return !Number.isFinite(t)||t<=end;})};}
async function series(c,cap,hours,now=Date.now()){try{return {ok:true,res:clip(await cached(c,'s:'+cap,()=>stationSeries(c,cap,{hours:FK_HOURS})),hours,now)};}catch(e){return {ok:false,code:e?.code||'unavailable'};}}
const nowcast=c=>cached(c,'nowcast',()=>precipitationNowcast(c));
/* Zugrichtung schaut so weit voraus wie der eingestellte Beobachtungsraum (mindestens 20 km). */
const motionRadius=c=>Math.max(20,proSettings(c._rawHass||c._hass).radius||30);
const motion=c=>cached(c,'motion:'+motionRadius(c),()=>precipitationMotion(c,{radius:motionRadius(c)}));
/* Stationsring im Beobachtungsraum (höchstens 100 km, 6 Stationen). */
const ringRadius=c=>Math.max(5,Math.min(100,proSettings(c._rawHass||c._hass).radius||30));
const ring=c=>cached(c,'ring:'+ringRadius(c),()=>stationRing(c,{radius:ringRadius(c)}));
const flood=c=>cached(c,'flood',()=>resolveHazardFeed(c,FLOOD_CAPABILITY));
export function cachedFloodResponse(c){return store(c).get('flood')?.v||null;}
const uvmax=c=>cached(c,'uvmax',()=>resolveLatest(c,'weather.point.uv_index_max_today'));
const firstNumber=raw=>{const p=raw?.resource?.payload;const vals=p?.values&&typeof p.values==='object'?Object.values(p.values):[];for(const v of [p?.value,...vals]){const n=typeof v==='number'?v:typeof v?.value==='number'?v.value:null;if(Number.isFinite(n))return n;}return null;};
/* Zusätzliche Gefahrenquellen aus dem Vorrat: Hochwasser/Sturmflut (LHP/NINA) und UV-Tageshöchstwert. */
const gaugesOn=c=>proSettings(c._rawHass||c._hass).gaugesEnabled===true;
const gaugeRadius=c=>Math.max(5,Math.min(50,proSettings(c._rawHass||c._hass).radius||25));
const gauges=c=>gaugesOn(c)?cached(c,'gauges:'+gaugeRadius(c),()=>riverGauges(c,{radius:gaugeRadius(c),consent:true})):Promise.resolve(null);
export function cachedGauges(c){if(!gaugesOn(c))return [];const e=store(c).get('gauges:'+gaugeRadius(c));return e&&'v' in e&&e.v?.status==='available'?e.v.stations||[]:[];}
const pollen=c=>Promise.all(Object.keys(POLLEN_CAPS).map(cap=>cached(c,'p:'+cap,()=>resolveLatest(c,cap)).catch(()=>null)));
export function cachedSeasonal(c,now=Date.now()){const f=store(c).get('flood'),u=store(c).get('uvmax');
 const pv={};for(const cap of Object.keys(POLLEN_CAPS)){const e=store(c).get('p:'+cap);if(e&&'v' in e)pv[cap]=firstNumber(e.v);}
 return {warnings:f&&'v' in f?floodWarnings(f.v,now):[],forecast:[u&&'v' in u?uvHazard(firstNumber(u.v)):null,pollenHazard(pv)].filter(Boolean)};}
export function cachedRing(c){const e=store(c).get('ring:'+ringRadius(c));return e&&'v' in e&&e.v?.status==='available'?e.v.stations||[]:[];}
/* Für Wetter-Meldungen: Zugrichtung nur aus dem Vorrat (kein zusätzlicher Abruf). */
export function cachedMotion(c){const e=store(c).get('motion:'+motionRadius(c));return e&&'v' in e?e.v:null;}
export async function cachedMotionSummary(c,now=Date.now()){const e=store(c).get('motion:'+motionRadius(c));return e&&'v' in e?motionSummary(e.v,now):null;}
/* Vorhergesagte Gefahren (MOSMIX) nur aus dem Vorrat – kein zusätzlicher Abruf. */
export function cachedForecastHazards(c,now=Date.now()){
 const get=cap=>{const e=store(c).get('s:'+cap);return e&&'v' in e?seriesPoints(e.v,now):[];};
 /* Selbstkorrektur (gelernt in der Integration): sensor.wetterstation_prognose_abweichung, nur wenn angewendet. */
 const bs=(c._rawHass||c._hass)?.states?.['sensor.wetterstation_prognose_abweichung'],bias=bs?.attributes?.angewendet===true&&Number.isFinite(Number(bs.state))?Number(bs.state):0;
 const temps=get('weather.point.temperature').map(p=>p.v===null?p:{...p,v:p.v+bias});
 return forecastHazards({gusts:get('weather.point.wind_gusts'),codes:get('weather.point.weather_code'),temps,precip:get('weather.point.precipitation_1h'),now});
}
export function prefetchFachkarten(c,now=Date.now()){
 if(c._fkPrefetchAt&&now-c._fkPrefetchAt<FK_FRESH_MS)return false;
 if(typeof document!=='undefined'&&document.visibilityState==='hidden')return false;
 c._fkPrefetchAt=now;
 (async()=>{for(const cap of FK_CAPS){try{await cached(c,'s:'+cap,()=>stationSeries(c,cap,{hours:FK_HOURS}));}catch{}}try{await nowcast(c);}catch{}try{await motion(c);}catch{}try{await ring(c);}catch{}try{await flood(c);}catch{}try{await uvmax(c);}catch{}try{await gauges(c);}catch{}try{await pollen(c);}catch{}})();
 return true;
}

/* 3.9.9: Grundlage des Fahrbahnzustands zum Aufklappen: jede DWD-Messstelle mit ihren Werten, dazu die eigene Station. */
export function roadStationDetails(a,inp,now=Date.now()){
 const st=a.stations?.length?a.stations:inp?.obs?.stations||[];
 const ago=t=>{const m=Math.round((now-Date.parse(t))/60000);return Number.isFinite(m)?(m<1?'gerade eben':'vor '+m+' min'):null;};
 const tone=l=>/Glatt|Eis|Schnee|Reif/.test(l)?'alert':/Nass|Feucht|Nicht trocken/.test(l)?'warn':'';
 const rows=st.map(x=>({title:(x.name||x.station_id||'Messstelle')+(x.station_id&&x.name?' ('+x.station_id+')':''),value:x.label,tone:tone(x.label),
  meta:[x.distance_km!=null?de(x.distance_km,1)+' km':null,x.water_film_mm!=null?'Wasserfilm '+de(x.water_film_mm,x.water_film_mm>0&&x.water_film_mm<10?1:0)+' mm':null,x.temperature!=null?'Fahrbahn '+de(x.temperature)+' °C':null,x.observed_at?'gemessen '+ago(x.observed_at):null].filter(Boolean).join(' · ')}));
 if(inp?.local&&(inp.local.rain||inp.local.wet_sensor||inp.local.note))rows.push({title:'Eigene Station',value:inp.local.rain?'Niederschlag':inp.local.wet_sensor?'Nässesensor':'—',tone:inp.local.rain||inp.local.wet_sensor?'warn':'',meta:[inp.local.rain_rate!=null?de(inp.local.rain_rate,1)+' mm/h':null,inp.local.note].filter(Boolean).join(' · ')});
 if(!rows.length)return null;
 const how=a.road_condition_source==='local'?'Regen oder Nässe an der eigenen Station ergibt „Nass“.':a.road_condition_source==='stations'?'Gewichtetes Mittel nach Entfernung; Glätte einer Messstelle zählt immer.':'';
 return {title:'Grundlage',hint:st.length?st.length+' Messstelle'+(st.length===1?'':'n'):'Grundlage',rows,note:['DWD-Straßenwetter, gemessen.',how].filter(Boolean).join(' ')};
}
/* 3.9.8: Herkunft des Fahrbahnzustands sichtbar: eigene Station, Mittel mehrerer Messstellen, eine Messstelle oder Prognose. */
export function roadConditionSub(a,fcLabel=null){
 const where=a.stations?.length>1?a.stations.length+' Messstellen':a.station?'Messstelle '+a.station:'';
 if(a.road_condition_source==='local')return 'Eigene Station: '+(/Niesel/.test(a.local_note||'')?'Nieselregen':/Niederschlag/.test(a.local_note||'')?'Niederschlag':'Nässesensor')+(a.stations?.length||a.station?' · DWD '+where+': '+(a.stations?.length?[...new Set(a.stations.map(x=>x.label.toLowerCase()))].join('/'):'gemessen'):'');
 if(a.road_condition_source==='stations')return 'Gemessen · gewichtetes Mittel aus '+where+(a.local_note?' · '+a.local_note:'');
 if(a.road_condition)return 'Gemessen'+(a.station?' · Messstelle '+a.station:'')+(a.local_note?' · '+a.local_note:'');
 return (fcLabel?'DWD-Prognose (SWSMOS)':'')+(a.local_note?(fcLabel?' · ':'')+a.local_note:'');
}
export async function roadCard(c,now=Date.now()){
 if(roadWeatherSnapshot(c))refreshRoadWeather(c).catch(()=>false);else await refreshRoadWeather(c).catch(()=>false);
 const snap=roadWeatherSnapshot(c),inp=roadInputs(c,snap,now),a=assessRoad(inp);
 const [ts,csr]=await Promise.all([series(c,'weather.point.road_surface_temperature',6),series(c,'weather.point.road_surface_condition',2)]);const pts=ts.ok?seriesPoints(ts.res,now):[],fcNow=csr.ok?seriesPoints(csr.res,now).find(p=>p.v!==null):null,fcLabel=fcNow?CONDITION_LABELS[FORECAST_CODES[fcNow.v]]:null;
 const temp=a.road_temperature??pts.find(p=>Number.isFinite(p.v))?.v??null,fromObs=a.road_temperature!=null;
 const vals=pts.map(p=>p.v).filter(Number.isFinite),lo=Math.min(-2,...vals)-0.5,hi=Math.max(2,...vals)+0.5;
 const ws=c._wind?.('wind_speed')??localNum(c,'wind_speed'),wd=localNum(c,'wind_direction');
 const crossing=pts.find((p,i)=>i&&p.t-pts[i-1].t<=3600000&&Number.isFinite(p.v)&&Number.isFinite(pts[i-1].v)&&(p.v>0)!==(pts[i-1].v>0));
 const complete=pts.length>=6&&pts.every((p,i)=>Number.isFinite(p.v)&&(!i||p.t-pts[i-1].t===3600000));
 return fachkarteMarkup({title:FACHKARTEN.road,subtitle:'Fahrbahnmodell, nahe Messstellen und eigene Station via WeatherRouter',
  notice:!inp.obs&&!pts.length?'Zurzeit liefert WeatherRouter keine Straßenwetterdaten für deinen Standort.':'',
  kpis:[{icon:'🛣',label:'Fahrbahntemperatur',value:temp!==null?de(temp)+' °C':'—',sub:fromObs?(inp.obs.combined?'Gewichtetes Mittel aus '+inp.obs.station:'Messstelle'+(inp.obs.station?' '+inp.obs.station:'')+(inp.obs.distance_km!=null?' · '+de(inp.obs.distance_km,1)+' km':'')):pts.length?'DWD-Prognose (SWSMOS)':'nicht verfügbar',tone:temp!==null&&temp<=0?'cold':''},
   {icon:'🛣',label:'Fahrbahnzustand',value:a.road_condition||fcLabel||'—',sub:roadConditionSub(a,fcLabel),tone:a.level==='measured'?'alert':a.local_note||a.road_condition_source==='local'?'warn':'',details:roadStationDetails(a,inp,now)}],
  chart:{title:'Fahrbahntemperatur – Verlauf',hint:'(nächste 6 Stunden · DWD-Prognose)',svg:chartSVG(pts,{min:lo,max:hi,zero:0,from:now,to:now+6*3600000,xTicks:hourTicks(now,6,2),yTicks:[[Math.ceil(hi)-1,'+'+(Math.ceil(hi)-1)+' °C'],[0,'0 °C'],[Math.floor(lo)+1,(Math.floor(lo)+1)+' °C']]})},
  rows:[{icon:'🌡',label:'Lufttemperatur (eigene Station)',value:localNum(c,'temperature')!==null?de(localNum(c,'temperature'))+' °C':'—'},
   {icon:'💧',label:'Taupunkt (eigene Station)',value:localNum(c,'dew_point')!==null?de(localNum(c,'dew_point'))+' °C':'—'},
   {icon:'≋',label:'Wind (eigene Station)',value:!Number.isFinite(ws)?'—':ws===0?'Windstill':(dir(wd)?dir(wd)+' · ':'')+de(ws,0)+' km/h'},
   {icon:'⚠',label:'Bewertung',value:a.level!=='none'||a.road_condition?a.label:'—',tone:a.level==='none'?'':'warn'},
   {icon:crossing?crossing.v<=0?'↘':'↗':'→',label:'Prognose',value:crossing?(crossing.v<=0?'0 °C oder kälter ab ':'Über 0 °C ab ')+hm(crossing.t):complete?(pts.every(p=>p.v>0)?'Bleibt über 0 °C':'Bleibt bei 0 °C oder darunter'):'—'}],
  result:a.evidence?.filter(Boolean).join(' · ')||'',
  footer:'Messung: bis zu 3 DWD-Straßenmessstellen (entfernungsgewichtet) · Prognose: DWD SWSMOS · lokal: eigene Station · über WeatherRouter'});
}
export async function iceCard(c,now=Date.now()){
 const [cs,ts]=await Promise.all([series(c,'weather.point.road_surface_condition',12),series(c,'weather.point.road_surface_temperature',12)]);
 const cond=cs.ok?seriesPoints(cs.res,now):[],temp=ts.ok?seriesPoints(ts.res,now):[];
 const risk=iceRiskSeries(cond,temp),sum=iceSummary(risk,now);
 const w=dwdWarningSnapshot(c,now),warn=(w.items||[]).filter(x=>x.period!=='expired'&&/GLÄTTE|GLATTEIS|FROST|SCHNEE|EIS/i.test((x.event||'')+' '+(x.headline||'')));
 const snap=roadWeatherSnapshot(c),a=assessRoad(roadInputs(c,snap,now));
 return fachkarteMarkup({title:FACHKARTEN.ice,subtitle:'Warnung, Modell und lokale Evidenz im Zusammenspiel',
  notice:!risk.length?'Zurzeit liefert WeatherRouter keine Fahrbahnprognose für deinen Standort.':'',
  kpis:[{icon:'❄',label:'Aktuelle Einstufung',value:a.level!=='none'?a.label:sum?.current||'—',sub:a.level!=='none'?(a.level==='measured'?'gemessen':a.level==='forecast'?'Prognose':'Einschätzung'):sum?'DWD-Prognose':'',tone:a.level==='measured'?'alert':a.level!=='none'?'warn':''},
   {icon:trendIcon(sum?.trend),label:'Tendenz',value:sum?.trend||'—',sub:'nächste 6 Stunden'}],
  chart:{title:'Risikoentwicklung',hint:'(nächste 12 Stunden · aus DWD-Fahrbahnprognose)',svg:chartSVG(risk,{min:0,max:4,from:now,to:now+12*3600000,xTicks:hourTicks(now,12,3),yTicks:[[0,'Gering'],[1,'Leicht'],[2,'Mittel'],[3,'Hoch'],[4,'Akut']],colors:['#4aa8ff','#a04dff']})},
  rows:[{icon:'⏱',label:'Möglicher Beginn',value:sum?.begin?(sum.begin<=now+1800000?'jetzt':'ab '+hm(sum.begin)):'—'},
   {icon:'⚠',label:'Gefahrenhöhepunkt',value:sum?.peak?(hm(sum.peak[0])+(sum.peak[1]!==sum.peak[0]?'–'+hm(sum.peak[1]):'')+' · '+sum.max):'—'},
   {icon:'≣',label:'Relevante Faktoren',value:sum?.factors?.length?sum.factors.join(', '):'—'},
   ...((()=>{const fh=cachedForecastHazards(c,now).filter(h=>['black_ice','freezing_wet','ice','snow','frost'].includes(h.id));const bs=(c._rawHass||c._hass)?.states?.['sensor.wetterstation_prognose_abweichung'],b=bs?.attributes?.angewendet===true?Number(bs.state):null;return [{icon:'⏱',label:'Modell 12 h (MOSMIX)'+(Number.isFinite(b)&&b!==0?' · an deine Station angepasst ('+(b>0?'+':'−')+String(Math.abs(b)).replace('.',',')+' °C)':''),value:fh.length?fh.map(h=>h.detail.replace(' (DWD MOSMIX)','')).slice(0,3).join(' · '):'Keine Glätte-/Schneesignale'}];})()),
   {icon:'📣',label:'Amtliche Warnung',value:warn.length?warn.map(x=>x.event||x.headline).slice(0,2).join(', '):(w.status==='no_matching_warnings'?'Keine Glättewarnung':warningStatusText(w).value),tone:warn.length?'alert':''},
   {icon:'🛡',label:'Quellenlage',value:['DWD-Prognose',a.road_condition?'Messstelle':null,localNum(c,'temperature')!==null?'WS90':null,warn.length?'Warnung':null].filter(Boolean).join(', ')||'—'}],
  result:sum?`Bewertung: ${sum.max==='Gering'||sum.max==='Leicht'?'Keine erhöhte Glättegefahr erwartet':'Lokal erhöhte Glättegefahr möglich'} · Modell, Warnung und Messung getrennt ausgewiesen`:'',
  footer:'Amtliche Warnung · DWD SWSMOS · DWD-Messstelle · eigene Station – getrennt ausgewiesen'});
}
export async function precipCard(c,now=Date.now()){
 let nc=null;try{nc=await nowcast(c);}catch{nc=null;}
 let mv=null;try{mv=motionSummary(await motion(c),now);}catch{mv=null;}
 const motionRows=mv?[{icon:'➤',label:'Zugrichtung',value:mv.direction},...(mv.detail?[{icon:'⌖',label:'Regen in Zugrichtung',value:mv.detail+(mv.reliability?' · Zuverlässigkeit '+mv.reliability:'')}]:[])]:[{icon:'➤',label:'Zugrichtung',value:'nicht bewertet'}];
 const [r,p]=await Promise.all([series(c,'weather.point.precipitation_1h',12),series(c,'weather.point.precipitation_probability',12)]);
 const rr=r.ok?seriesPoints(r.res,now):[],pr=p.ok?seriesPoints(p.res,now):[],s=precipSummary(rr,pr);
 const ev=localEvidence(aieLocal(c,{sensorWet:c?._state?.('rain_detected')?.state==='on',rainRate:ownRainRate(c)}));
 const local=localPrecipitation(c,ownRainRate(c))+(ev.note&&!ev.rain&&!ev.wetSensor?' · '+ev.note.replace('am Standort ',''):''),pts=nc?.status==='available'?nowcastPoints(nc).filter(p=>p.t>=now-900000&&p.t<=now+120*60000):[],n=nowcastSummary(pts);
 const win=t=>hm(t-300000)+'–'+hm(t+300000),f=pts[0]?.t??now;
 const modelComplete=s?.complete&&rr.length>=12;
 const modelStatus=s?.begin?precipClass(s.peak?.v)+' ab '+hm(s.begin):modelComplete?s.trend:'—';
 const mosmixRow={icon:'☂',label:'Modell 12 h (MOSMIX)',value:modelStatus};
 if(n){
  const complete=n.complete&&!nc.missing_frames;
  const begin=n.raining?'Radar zeigt Niederschlag':n.begin?win(n.begin):complete?(n.mm>0?'Niederschlagsspuren':'Kein Niederschlag bis '+hm(n.lastT)):'—';
  const dur=n.end?(n.durationMin<=5?'etwa 5 min':(n.durationMin-5)+'–'+(n.durationMin+5)+' min'):n.begin&&complete?'Bis zum Ende der Reihe':'—';
  const yMax=Math.max(3,...pts.map(x=>x.v||0));
  return fachkarteMarkup(withLocal(ev,{title:FACHKARTEN.precip,subtitle:'Standortbezogene Kurzfristprognose via WeatherRouter',
   notice:complete?'':'Radarvorhersage mit Datenlücken. Der Verlauf zeigt die verfügbaren Zeitpunkte.',
   kpis:[{icon:'☂',label:n.raining?'Aktuell':'Erwarteter Regenbeginn',value:begin,sub:'DWD-Radar und Radarvorhersage',tone:n.raining||n.begin?'warn':''},
    {icon:'⏱',label:n.raining?'Voraussichtlich noch':'Voraussichtliche Dauer',value:n.raining&&n.end?Math.max(0,Math.round((n.end-now)/60000))+' min':dur}],
   chart:{title:'Niederschlagsintensität',hint:'(nächste 120 Minuten · 5-Minuten-Schritte)',svg:chartSVG(pts,{min:0,max:yMax,from:f,to:f+120*60000,step:300000,xTicks:[[f,'Jetzt'],[f+30*60000,'+30'],[f+60*60000,'+60'],[f+90*60000,'+90'],[f+120*60000,'+120']],yTicks:[[0.5,'Leicht'],[Math.min(yMax,2.5),'Mäßig'],...(yMax>=10?[[10,'Stark']]:[])]})},
   rows:[{icon:'💧',label:'Erwartete Niederschlagsmenge (120 min)',value:complete&&pts.length>=24?de(n.mm)+' mm':'—'},
    {icon:'≋',label:'Spitzenintensität',value:n.peak?n.peak.cls+' · '+de(n.peak.v)+' mm/h':'—'},
    {icon:trendIcon(n.trend),label:'Prognostizierte Entwicklung',value:n.trend||'—'},
    ...motionRows,
    {icon:'☔',label:'Eigene Station jetzt',value:local},mosmixRow],
   footer:'DWD-Niederschlagsradar und Radarvorhersage (RV/RADVOR) · DWD MOSMIX · eigene Station · über WeatherRouter'+(nc?.missing_frames>0?' · '+nc.missing_frames+' Radarbild'+(nc.missing_frames>1?'er':'')+' fehlt'+(nc.missing_frames>1?'en':''):'')}));
 }
 const max=Math.max(1,...rr.map(x=>x.v||0));
 return fachkarteMarkup(withLocal(ev,{title:FACHKARTEN.precip,subtitle:'Standortbezogene Prognose via WeatherRouter',
  notice:!s?'Für den Standort sind Radarvorhersage und Niederschlagsprognose zurzeit nicht verfügbar.':modelComplete?'Radarvorhersage zurzeit nicht verfügbar. Angezeigt wird die stündliche DWD-Modellprognose (MOSMIX).':'Radarvorhersage zurzeit nicht verfügbar. Die stündliche DWD-Modellprognose (MOSMIX) ist lückenhaft.',
  kpis:[{icon:'☂',label:'Erwarteter Regenbeginn',value:s?.begin?'ab '+hm(s.begin):modelComplete?(s.sum>0?'Niederschlagsspuren':'Kein Niederschlag erwartet'):'—',sub:s?.probAtBegin!=null?'Wahrscheinlichkeit '+Math.round(s.probAtBegin)+' %':''},
   {icon:'⏱',label:'Voraussichtliche Dauer',value:s?.begin?(s.hours<=1?'etwa 1 Stunde':'etwa '+s.hours+' Stunden'):'—',sub:s?.begin?'stündliche Auflösung':''}],
  chart:{title:'Niederschlagsmenge',hint:'(nächste 12 Stunden · mm je Stunde · Modell)',svg:chartSVG(rr,{min:0,max:max,from:now,to:now+12*3600000,xTicks:hourTicks(now,12,3),yTicks:[[max/3,de(max/3)+' mm'],[max*2/3,de(max*2/3)+' mm'],[max,de(max)+' mm']]})},
  rows:[{icon:'💧',label:'Erwartete Niederschlagsmenge (12 h)',value:modelComplete?de(s.sum)+' mm':'—'},
   {icon:'%',label:'Höchste Niederschlagswahrscheinlichkeit',value:s?.maxProb!=null?Math.round(s.maxProb)+' %':'—'},
   {icon:'☔',label:'Eigene Station jetzt',value:local},
   {icon:trendIcon(s?.trend),label:'Prognostizierte Entwicklung',value:modelComplete?s.trend:'—'},...motionRows],
  footer:'Prognose: DWD MOSMIX (stündlich) · lokal: eigene Station · über WeatherRouter'}));
}
export async function regionCard(c,now=Date.now()){
 const wu=Promise.resolve().then(()=>updateDwdWarnings(c,{force:true})).catch(()=>{});if(!dwdWarningSnapshot(c)?.status||dwdWarningSnapshot(c).status==='loading')await wu;
 const [rr,pr,cs,ts]=await Promise.all([series(c,'weather.point.precipitation_1h',6),series(c,'weather.point.precipitation_probability',6),series(c,'weather.point.road_surface_condition',12),series(c,'weather.point.road_surface_temperature',12)]);
 const r=rr.ok?seriesPoints(rr.res,now):[],p=pr.ok?seriesPoints(pr.res,now):[],ps=precipSummary(r,p);
 const next3=precipSummary(r.filter(x=>x.t>=now&&x.t<=now+3*3600000),p);
 const ice=iceSummary(iceRiskSeries(cs.ok?seriesPoints(cs.res,now):[],ts.ok?seriesPoints(ts.res,now):[]),now);
 const a=assessRoad(roadInputs(c,roadWeatherSnapshot(c),now));
 const w=dwdWarningSnapshot(c,now),act=(w.items||[]).filter(x=>x.period!=='expired');
 const t=localNum(c,'temperature'),td=localNum(c,'dew_point'),rh=localNum(c,'humidity'),lg=currentLightning(c),rad=proSettings(c._rawHass||c._hass).radius||RADIUS_DEFAULT;
 const glatt=a.level!=='none'?a.label:ice?(ice.max==='Gering'||ice.max==='Leicht'?'Keine erhöhte Glättegefahr':ice.max+' (Prognose)'):'—';
 return fachkarteMarkup({title:FACHKARTEN.region,subtitle:'DWD- und WeatherRouter-Daten für den Standort',
  kpis:[{icon:'📣',label:'Amtliche Warnungen',value:act.length?act.length+' Meldung'+(act.length===1?'':'en'):warningStatusText(w).value,sub:act[0]?(act[0].event||act[0].headline):warningStatusText(w).sub,tone:act.length?'alert':w.status==='partial'||w.status==='stale'?'warn':''},
   {icon:'☂',label:'Niederschlag nächste 3 h',value:next3?.peak?precipClass(next3.peak.v):next3?.complete&&r.filter(x=>x.t>=now&&x.t<=now+3*3600000).length>=3?next3.trend:'—',sub:next3?'DWD-Modell (MOSMIX)':''}],
  map:true,
  rows:[...(()=>{const g=cachedGauges(c);return g.length?[{icon:'≋',label:'Pegel (WSV)',value:g.slice(0,3).map(x=>x.name+' '+Math.round(x.distance_km)+' km: '+x.water_level_cm+' cm'+(x.trend?' '+(x.trend==='steigend'?'↑':x.trend==='fallend'?'↓':'→'):'')+(x.state_mnw_mhw==='high'?' (über MHW)':'')).join(' · '),tone:g.some(x=>x.state_mnw_mhw==='high')?'warn':''}]:[];})(),...(()=>{const st=cachedRing(c).filter(x=>stationLabel(x));return st.length?[{icon:'⌖',label:'Messstationen im Umkreis (DWD, 10 min)',value:st.slice(0,3).map(x=>(x.name||x.station_id)+' '+Math.round(x.distance_km)+' km: '+stationLabel(x)).join(' · ')}]:[];})(),{icon:'❄',label:'Glätte',value:glatt,tone:a.level!=='none'||(ice&&!['Gering','Leicht'].includes(ice.max))?'warn':''},
   {icon:'≡',label:'Nebel (eigene Station)',value:fogHint(t,td,rh)||'—'},
   {icon:'☔',label:'Niederschlag (6 h)',value:ps?.begin?precipClass(ps.peak?.v)+' ab '+hm(ps.begin):ps?.complete&&r.length>=6?ps.trend:'—'},
   {icon:'ϟ',label:'Gewitter (Beobachtungsraum '+rad+' km)',value:!lg?'—':lg.present&&lg.km<=rad?'Blitze '+Math.round(lg.km)+' km':'Keine Blitze',tone:lg?.present&&lg.km<=rad?'alert':''},
   {icon:trendIcon(ps?.trend),label:'Tendenz Niederschlag',value:ps?.complete&&r.length>=6?ps.trend:'—'}],
  footer:'Amtliche Warnungen · DWD-Radar · MOSMIX · SWSMOS · eigene Station – über WeatherRouter'});
}
const BUILD={region:regionCard,road:roadCard,ice:iceCard,precip:precipCard};

export function openFachkarte(c,asset,kind='road'){
 const m=c.shadowRoot?.querySelector('.menu');if(!m||!BUILD[kind])return;
 forgetProDiagnosticParent(c);c._effectsPreview?.destroy?.();c._effectsPreview=null;
 delete m.dataset.diagnosticDialog;delete m.dataset.rainDialog;delete m.dataset.instrumentDialog;c._aieToken=(c._aieToken||0)+1;
 m.dataset.aieDialog='fachkarte';m.dataset.fachkarte=kind;m.hidden=false;m.setAttribute('aria-label',FACHKARTEN[kind]);
 const tabs=Object.entries(FACHKARTEN).map(([k,l])=>`<button type="button" data-fachkarte="${k}" aria-pressed="${k===kind}" aria-label="${esc(l)}"><span>${k==='precip'?'Niederschlags&shy;entwicklung':esc(l)}</span></button>`).join('');
 m.querySelector('.menubox').innerHTML=`<div class="menutitle fk-head">${HEAD}<span>${esc(FACHKARTEN[kind])}</span><button data-close-menu aria-label="Schließen"><img class="premium-close-icon" src="${asset('close-premium')}" alt=""></button></div><nav class="fk-tabs" aria-label="Fachkarten">${tabs}</nav><div class="fk-host" data-fk-host><p class="fk-loading">Daten werden über WeatherRouter geladen …</p></div>`;
 m.querySelector('.menubox').scrollTop=0;if(!m.open)m.showModal();
 const token=(c._fkToken=(c._fkToken||0)+1);
 destroyMap(c);
 BUILD[kind](c).then(html=>{if(c._fkToken!==token||!m.open||m.dataset.fachkarte!==kind)return;const h=m.querySelector('[data-fk-host]');if(h)h.innerHTML=html;const slot=h?.querySelector('[data-fk-map-slot]');if(slot)mountRegionMap(c,slot);})
  .catch(()=>{const h=m.querySelector('[data-fk-host]');if(h&&c._fkToken===token)h.innerHTML='<p class="fk-loading">Fachkarte zurzeit nicht verfügbar.</p>';});
}
function mountRegionMap(c,slot){
 const l=locationContext(c._rawHass||c._hass),ps=proSettings(c._rawHass||c._hass);
 void mountMap(c,slot,{lat:l?.latitude,lon:l?.longitude,radius:ps.radius,lightning:currentLightning(c),motion:cachedMotion(c),stations:cachedRing(c),gauges:cachedGauges(c)},{view:'dwd',instance:'fachkarte-region'});
 const m=c.shadowRoot?.querySelector('.menu');if(m&&!m._fkCloseHook){m._fkCloseHook=true;m.addEventListener('close',()=>{if(m.open||!m.querySelector('[data-fk-map-slot]'))return;destroyMap(c);const pop=c.shadowRoot?.querySelector('.dwd-messages-pop');if(pop&&!pop.hidden)c._onDwdMessagesToggle?.(true,pop);});}
}
export function fachkarteClick(c,asset,b){const k=b?.dataset?.fachkarte;if(!k)return false;openFachkarte(c,asset,k);return true;}

export const fachkartenCSS=`
.menu:is([data-aie-dialog="fachkarte"],[data-aie-dialog="road-weather"],:has(.view-menu-title)){box-sizing:border-box;width:100%;height:100%;overflow:hidden;padding:10px}
.menu.menu[data-aie-dialog="fachkarte"] .menubox{width:min(1120px,100%);container-type:inline-size}
.fk-tabs{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:5px;margin:6px 0 10px;padding:3px;border:1px solid #b78e4f90;border-radius:9px;background:#0a1422}
.menu.menu[data-aie-dialog="fachkarte"] .menubox .fk-tabs>button{display:grid;place-items:stretch;min-height:44px!important;width:100%!important;margin:0!important;padding:0!important;border:1px solid transparent!important;box-sizing:border-box;font:600 12px/1.2 system-ui!important;text-align:center;text-transform:none!important;letter-spacing:normal!important;color:#f0d7a4!important;cursor:pointer;overflow-wrap:normal;word-break:normal}
.fk-tabs>button>span{display:grid;place-items:center;min-width:0;padding:5px;border-radius:4px}
.menu.menu[data-aie-dialog="fachkarte"] .menubox .fk-tabs>button::before,.menu.menu[data-aie-dialog="fachkarte"] .menubox .fk-tabs>button::after{display:none!important}
.menu.menu[data-aie-dialog="fachkarte"] .menubox .fk-tabs>button[aria-pressed="true"]{border-color:#d6b276!important;color:#f7fbff!important}
.fk-tabs>button[aria-pressed="true"]>span{background:linear-gradient(155deg,#286095,#10283f 65%,#145581)}
.fk-card{display:grid;gap:10px;padding:4px 0 10px;color:#e8edf3}
.menu.menu .menubox>.fk-head{position:sticky;top:0;isolation:isolate;overflow:hidden;background:#0a1626!important}
.fk-head-art{position:absolute;inset:0;width:100%;height:100%;z-index:-1;pointer-events:none}
.fk-subtitle{margin:0;color:#e0e7f1;font:400 12px/1.4 system-ui}
.menu[data-aie-dialog="fachkarte"] .menutitle>span{font-size:clamp(13px,3.8vw,20px)!important;letter-spacing:.04em!important}
.menu[data-aie-dialog="fachkarte"] .menutitle>button{flex:0 0 auto}
.fk-notice{margin:0;padding:6px 10px;border-left:2px solid #c9a765;font:400 12px/1.4 system-ui;color:#c9cfd9;background:#ffffff08;border-radius:4px}
.fk-values{display:grid;align-items:start;gap:10px}
.fk-kpis{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
.fk-kpi{display:grid;grid-template-columns:auto 1fr;gap:10px;align-items:center;padding:10px;border:1px solid #c9a76599;border-radius:12px;background:linear-gradient(145deg,#17283b,#0c1726)}
.fk-kpis{align-items:start}.fk-kpi-more{display:block;padding:0}.fk-kpi-more[open]{grid-column:1 / -1}.fk-kpi-more>summary{display:grid;grid-template-columns:auto 1fr;gap:10px;align-items:center;padding:10px;cursor:pointer;list-style:none;border-radius:12px;position:relative}.fk-kpi-more>summary::-webkit-details-marker{display:none}
.fk-kpi-more>summary:focus-visible{outline:2px solid #e8c77a;outline-offset:2px}.fk-more-hint{grid-column:1 / -1;justify-self:end;font-size:.78em;color:#e8c77a;letter-spacing:.02em}.fk-kpi-more[open] .fk-more-hint{opacity:.7}
.fk-more{padding:0 12px 12px;border-top:1px solid #c9a76555}.fk-more h4{margin:10px 0 6px;font-size:.82em;color:#c9a765;font-weight:600;letter-spacing:.06em;text-transform:uppercase}.fk-more ul{list-style:none;margin:0;padding:0;display:grid;gap:8px}
.fk-more li{display:grid;grid-template-columns:1fr auto;gap:2px 10px}.fk-more li b{font-weight:500;color:#e9eef6;font-size:.9em}.fk-more li span{font-weight:700;color:#f0d79a}.fk-more li small{grid-column:1 / -1;color:#9fb0c6;font-size:.78em}.fk-more p{margin:10px 0 0;color:#9fb0c6;font-size:.76em}
.fk-ico{display:grid;place-items:center;width:38px;height:38px;border-radius:50%;border:1.5px solid #c9a765;background:radial-gradient(#1c2b3e,#0b1522);font:400 18px/1 system-ui;color:#f1d395}
.fk-kpi small{display:block;font:400 11px/1.3 system-ui;color:#c9cfd9}
.fk-kpi strong{display:block;font-family:Georgia,'Times New Roman',serif;font-weight:700;font-size:clamp(16px,4.6vw,26px);line-height:1.15;color:#f0c66c}
.fk-kpi em{display:block;font:italic 400 10px/1.3 system-ui;color:#9fb0c0}
.tone-cold{color:#7fc3ff!important}.tone-warn{color:#f0c66c!important}.tone-alert{color:#ff9b6b!important}
.fk-panel{min-width:0;margin:0;padding:8px 10px;border:1px solid #c8ccd433;border-radius:12px;background:#0b1424cc}
.fk-panel h3{margin:0 0 4px;font:500 13px/1.3 system-ui;color:#eef1f5}.fk-panel h3 small{font:italic 400 11px system-ui;color:#9fb0c0}
.fk-chart{display:block;width:100%;height:auto}
.fk-grid{stroke:#8aa0b8;stroke-opacity:.25;stroke-dasharray:3 4}.fk-vgrid{stroke-opacity:.15}
.fk-ylab{font:400 20px system-ui;fill:#c9cfd9;text-anchor:end}.fk-xlab{font:400 20px system-ui;fill:#c9cfd9;text-anchor:middle}.fk-xlab.is-now{fill:#f0c66c;font-weight:600}
.fk-zero{stroke:#f0c66c;stroke-width:1.4;stroke-dasharray:6 4}.fk-zero-lab{font:italic 400 18px system-ui;fill:#f0c66c;text-anchor:end}
.fk-now{fill:#f0c66c;stroke:#5b3a10;stroke-width:1.5}
.fk-empty,.fk-loading{padding:16px;text-align:center;font:400 12px/1.4 system-ui;color:#9fb0c0}
.fk-rows{display:grid;gap:0;padding:2px 10px}
.fk-row{display:grid;grid-template-columns:28px minmax(0,1fr) minmax(0,44%);gap:8px;align-items:center;padding:7px 0;border-top:1px solid #c8ccd41f}.fk-row:first-child{border-top:0}
.fk-row .fk-ico{width:28px;height:28px;font-size:14px;border-width:1px}
.fk-row span{font:400 12px/1.35 system-ui;color:#dbe3ec}.fk-row b{font:600 13px/1.3 system-ui;color:#f0c66c;text-align:right;overflow-wrap:break-word}
.fk-result{margin:0;font:500 12px/1.4 system-ui;color:#e5ca95}
.fk-map .fk-map-slot{height:300px;margin:0;border-radius:10px}
.fk-foot{margin:0;font:italic 400 11px/1.4 system-ui;color:#9fb0c0;text-align:center}
@container (min-width:680px){.fk-values{grid-template-columns:minmax(0,1.08fr) minmax(0,1fr);grid-template-rows:auto 1fr}.fk-visual{grid-column:1;grid-row:1 / span 2}.fk-kpis,.fk-rows{grid-column:2}.fk-kpi{padding:8px;grid-template-columns:1fr;gap:6px}.fk-kpi .fk-ico{width:28px;height:28px;font-size:14px}.fk-kpi strong{font-size:clamp(17px,2.4cqw,26px)}}
@container (max-width:760px){.fk-tabs{grid-template-columns:repeat(2,minmax(0,1fr))}}
@container (max-width:380px){.fk-kpis{grid-template-columns:1fr}}
.menu .menubox:has(>.view-menu-title){box-sizing:border-box;width:min(490px,100%);max-height:88dvh;overflow-y:auto}
.menu .menubox>.view-menu-title{background:#242f40!important;isolation:isolate}
.menu .menubox:has(>.view-menu-title) .view-family{margin:12px 0 5px}
.menu .menubox:has(>.view-menu-title) button.view-choice{grid-template-columns:24px minmax(0,1fr) 12px;gap:8px;min-height:44px;margin:2px 0;padding-inline:9px!important}
.menu .menubox:has(>.view-menu-title) .view-choice>span:nth-child(2){min-width:0;font-size:clamp(11px,3.55vw,15px);letter-spacing:.025em;overflow-wrap:normal;word-break:normal}
.menu .menubox:has(>.view-menu-title) .view-choice small{font-size:clamp(9px,2.7vw,12px);letter-spacing:.02em;overflow-wrap:normal}
.menu.menu[data-aie-dialog="road-weather"] .menubox{width:min(900px,100%);container-type:inline-size}
.menu[data-aie-dialog="road-weather"] .menutitle{background:#242f40!important}
.road-groups{display:grid;gap:8px;margin:9px 0}
.road-group h3{margin:0 0 6px!important}
.road-meta{margin:0;color:#d4deeb;font:400 12px/1.4 system-ui}
.road-group dl{margin:8px 0 0}
.road-group dl>div{display:grid;grid-template-columns:minmax(0,1.3fr) minmax(0,1fr);gap:8px;align-items:baseline;padding:7px 0;border-top:1px solid #c8ccd433}
.road-group dd{margin:0;text-align:right;overflow-wrap:break-word}
.road-group dd small{display:block;color:#cad9e8}
@container (min-width:630px){.road-groups{grid-template-columns:repeat(2,minmax(0,1fr));align-items:start}}
`;
