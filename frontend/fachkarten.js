/* Premium-Fachkarten (Masterkonzept §10.10; Schlachtplan F2/F3/F5) · Weather Station Premium by Christian Köhler.
   Eigene Kartenfamilie neben der unveränderten Wetterstation: atmosphärischer Kopf, zwei Kennzahlen,
   Verlaufsgrafik, Detailzeilen, Ergebnis-/Quellenzeile. Daten nur über WeatherRouter (station_series,
   Straßenwetter-Abruf, Warnungen) und die eigene Station. Messung, Modell, Warnung und Einschätzung
   werden getrennt ausgewiesen; ohne Daten erscheint „nicht verfügbar“ statt einer erfundenen Aussage. */
import {stationSeries,precipitationNowcast,precipitationMotion,refreshRoadWeather,roadWeatherSnapshot,dwdWarningSnapshot,forgetProDiagnosticParent,resolveLatest,locationContext,updateDwdWarnings,resolveRadarMosaic} from './pro-diagnostics.js?v=3.8.44';
import {motionSummary} from './precip-motion.js?v=3.8.44';
import {mountDwdMap,updateDwdMap,destroyDwdMap,radarFromResolution,radarFromMosaic} from './dwd-map.js?v=3.8.44';
import {currentLightning,RADIUS_DEFAULT} from './dwd-messages.js?v=3.8.44';
import {proSettings} from './configuration-model.js?v=3.0.11';
import {assessRoad,FORECAST_CODES,CONDITION_LABELS} from './dwd-road.js?v=3.8.44';
import {roadInputs} from './dwd-messages.js?v=3.8.44';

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
 if(!rr.length)return null;
 const begin=wet[0]?.t??null;let dur=0;
 if(begin!==null){for(const p of rr.filter(p=>p.t>=begin)){if(p.v!==null&&p.v>=0.1)dur++;else break;}}
 const sum=rr.reduce((a,p)=>a+(p.v||0),0),maxP=Math.max(0,...prob.map(p=>p.v||0));
 const peak=wet.reduce((a,p)=>!a||p.v>a.v?p:a,null);
 const first=rr.slice(0,3).reduce((a,p)=>a+(p.v||0),0),last=rr.slice(-3).reduce((a,p)=>a+(p.v||0),0);
 const trend=!wet.length?'Trocken':last>first*1.3&&last>=0.3?'Zunehmend':first>last*1.3&&first>=0.3?'Abnehmend':'Gleichbleibend';
 return {begin,hours:dur,sum,maxProb:maxP,peak:peak?{t:peak.t,v:peak.v}:null,trend,probAtBegin:begin!==null?pAt(begin):null};
}

export function precipClass(mm){return !Number.isFinite(mm)?null:mm<0.1?'Trocken':mm<1?'Leicht':mm<4?'Mäßig':'Stark';}
/* Nebel nur als lokale Einschätzung der eigenen Station (Taupunktdifferenz + Feuchte), keine Sichtweitenmessung. */
export function fogHint(t,td,rh){if(!Number.isFinite(t)||!Number.isFinite(td))return null;const sp=t-td;return sp<=1&&(!Number.isFinite(rh)||rh>=95)?'Lokal möglich':sp<=2.5?'Dunst möglich':'Kein Hinweis';}

/* Radar-Nowcast (DWD RV/RADVOR, 5 min): Beginn, Dauer, Spitze, Entwicklung. Klassen nach mm/h. */
export const rateClass=v=>!Number.isFinite(v)?null:v<0.1?'Trocken':v<2.5?'Leicht':v<10?'Mäßig':'Stark';
export function nowcastPoints(res){return (Array.isArray(res?.series)?res.series:[]).map(x=>({t:Date.parse(x?.valid_at),v:typeof x?.rate_mm_h==='number'&&Number.isFinite(x.rate_mm_h)?x.rate_mm_h:null,kind:x?.kind})).filter(p=>Number.isFinite(p.t)).sort((a,b)=>a.t-b.t);}
export function nowcastSummary(pts){
 const v=pts.filter(p=>p.v!==null);if(!v.length)return null;
 const now=v[0],raining=now.v>=0.1,start=raining?now:v.find(p=>p.v>=0.1)||null;
 let end=null;if(start){end=v.find(p=>p.t>start.t&&p.v<0.1)||null;}
 const wet=start?v.filter(p=>p.t>=start.t&&(!end||p.t<end.t)):[];
 const peak=wet.reduce((a,p)=>!a||p.v>a.v?p:a,null),mm=v.reduce((a,p)=>a+(p.v||0)*5/60,0);
 const head=v.slice(0,6),tail=v.slice(-6),avg=a=>a.reduce((s,p)=>s+p.v,0)/Math.max(1,a.length);
 const trend=!start?'Trocken':avg(tail)>avg(head)*1.3&&avg(tail)>=0.3?'Zunehmend':avg(head)>avg(tail)*1.3&&avg(head)>=0.3?'Abschwächend':'Gleichbleibend';
 return {raining,begin:start?start.t:null,end:end?end.t:null,openEnd:!!start&&!end,durationMin:start&&end?Math.round((end.t-start.t)/60000):null,peak:peak?{t:peak.t,v:peak.v,cls:rateClass(peak.v)}:null,mm,trend,lastT:v[v.length-1].t};
}

/* ---------- Darstellung ---------- */
const HEAD=`<svg class="fk-head-art" viewBox="0 0 400 120" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><radialGradient id="fkb1" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#3fd0c9" stop-opacity=".55"/><stop offset=".6" stop-color="#1f8fa8" stop-opacity=".25"/><stop offset="1" stop-color="#0b2236" stop-opacity="0"/></radialGradient><radialGradient id="fkb2" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#d7e86a" stop-opacity=".45"/><stop offset=".5" stop-color="#2aa6a0" stop-opacity=".25"/><stop offset="1" stop-color="#0b2236" stop-opacity="0"/></radialGradient></defs><rect width="400" height="120" fill="#0a1626"/><g opacity=".9"><ellipse cx="300" cy="30" rx="90" ry="34" fill="url(#fkb1)"/><ellipse cx="360" cy="78" rx="70" ry="28" fill="url(#fkb2)"/><ellipse cx="120" cy="18" rx="80" ry="22" fill="url(#fkb1)"/></g><g fill="none" stroke="#c9a765" stroke-opacity=".35" stroke-width=".8"><path d="M0 70 Q60 52 110 64 T220 58 T330 70 T400 60"/><path d="M40 0 Q70 40 60 80 T90 120"/><path d="M250 0 Q240 50 270 90 T260 120"/></g><g stroke="#e8f0f8" stroke-opacity=".75" stroke-width="1.4" stroke-linecap="round">${[[150,70],[190,52],[230,84],[275,46],[320,96],[355,40]].map(([x,y])=>`<path d="M${x} ${y} l18 -8 m0 0 l-6 -1 m6 1 l-3 5"/>`).join('')}</g><g fill="none" stroke="#e5ca95"><circle cx="200" cy="58" r="28" stroke-opacity=".55" stroke-dasharray="3 3"/><circle cx="200" cy="58" r="14" stroke-opacity=".8"/><circle cx="200" cy="58" r="4" fill="#f0c66c" stroke="none"/></g></svg>`;
export function chartSVG(points,{min=null,max=null,yTicks=[],zero=null,from,to,xTicks=[],colors=['#4aa8ff','#7a5cff']}={}){
 const W=640,H=230,L=78,R=12,T=14,B=38;const vals=points.map(p=>p.v).filter(Number.isFinite);
 if(!vals.length)return '<div class="fk-empty">Keine Verlaufsdaten verfügbar.</div>';
 let lo=min??Math.min(...vals),hi=max??Math.max(...vals);if(hi-lo<1e-6){hi+=1;lo-=1;}
 const x=t=>L+(W-L-R)*((t-from)/Math.max(1,to-from)),y=v=>T+(H-T-B)*(1-(v-lo)/(hi-lo));
 const pts=points.filter(p=>Number.isFinite(p.v)&&p.t>=from&&p.t<=to);
 const line=pts.map((p,i)=>(i?'L':'M')+x(p.t).toFixed(1)+' '+y(p.v).toFixed(1)).join(' ');
 const area=pts.length?line+' L'+x(pts[pts.length-1].t).toFixed(1)+' '+(H-B)+' L'+x(pts[0].t).toFixed(1)+' '+(H-B)+' Z':'';
 const id='fkg'+Math.random().toString(36).slice(2,7);
 return `<svg class="fk-chart" viewBox="0 0 ${W} ${H}" role="img"><defs><linearGradient id="${id}" x1="0" x2="1"><stop offset="0" stop-color="${colors[0]}"/><stop offset="1" stop-color="${colors[1]}"/></linearGradient><linearGradient id="${id}f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${colors[0]}" stop-opacity=".55"/><stop offset="1" stop-color="${colors[1]}" stop-opacity=".05"/></linearGradient></defs>`+
  yTicks.map(([v,l])=>`<line x1="${L}" x2="${W-R}" y1="${y(v)}" y2="${y(v)}" class="fk-grid"/><text x="${L-8}" y="${y(v)+7}" class="fk-ylab">${esc(l)}</text>`).join('')+
  xTicks.map(([t,l],i,a)=>`<line x1="${x(t)}" x2="${x(t)}" y1="${T}" y2="${H-B}" class="fk-grid fk-vgrid"/><text x="${x(t)}" y="${H-10}" class="fk-xlab${l==='Jetzt'?' is-now':''}"${i===a.length-1&&a.length>1?' style="text-anchor:end"':''}>${esc(l)}</text>`).join('')+
  (zero!==null&&zero>=lo&&zero<=hi?`<line x1="${L}" x2="${W-R}" y1="${y(zero)}" y2="${y(zero)}" class="fk-zero"/><text x="${W-R-4}" y="${y(zero)-5}" class="fk-zero-lab">0 °C · Gefrierpunkt</text>`:'')+
  `<path d="${area}" fill="url(#${id}f)"/><path d="${line}" fill="none" stroke="url(#${id})" stroke-width="3.4" stroke-linejoin="round"/>`+
  (pts[0]?`<circle cx="${x(pts[0].t)}" cy="${y(pts[0].v)}" r="8" class="fk-now"/>`:'')+'</svg>';
}
function hourTicks(from,hours,step){const out=[[from,'Jetzt']];for(let h=step;h<=hours;h+=step)out.push([from+h*3600000,'+'+h+'h']);return out;}
export function fachkarteMarkup({title,subtitle,kpis=[],chart=null,rows=[],result=null,footer='',notice='',map=false}){
 return `<article class="fk-card"><header class="fk-head">${HEAD}<div class="fk-title"><h2>${esc(title)}</h2><p>${esc(subtitle)}</p></div></header>`+
  (notice?`<p class="fk-notice">${esc(notice)}</p>`:'')+
  `<div class="fk-kpis">${kpis.map(k=>`<section class="fk-kpi"><span class="fk-ico" aria-hidden="true">${esc(k.icon)}</span><div><small>${esc(k.label)}</small><strong class="${k.tone?'tone-'+k.tone:''}">${esc(k.value)}</strong>${k.sub?`<em>${esc(k.sub)}</em>`:''}</div></section>`).join('')}</div>`+
  (map?`<section class="fk-panel fk-map"><div class="fk-map-slot dwd-map-slot" data-fk-map-slot><strong>DWD-Karte</strong><small>wird geladen …</small></div></section>`:'')+
  (chart?`<section class="fk-panel"><h3>${esc(chart.title)} <small>${esc(chart.hint||'')}</small></h3>${chart.svg}</section>`:'')+
  (rows.length?`<section class="fk-panel fk-rows">${rows.map(r=>`<div class="fk-row"><span class="fk-ico" aria-hidden="true">${esc(r.icon)}</span><span>${esc(r.label)}</span><b class="${r.tone?'tone-'+r.tone:''}">${esc(r.value)}</b></div>`).join('')}</section>`:'')+
  (result?`<p class="fk-result">${esc(result)}</p>`:'')+`<footer class="fk-foot">${esc(footer)}</footer></article>`;
}

/* ---------- Datenaufbereitung je Karte ---------- */
/* Eigene Station: Regenrate-Entität, sonst AIE-Messwerte (rain_rate bzw. 5-min-Menge ×12 aus dem kumulativen Zähler). */
export function ownRainRate(c){const v=localNum(c,'rain_rate');if(v!==null)return v;const id=c?._config?.aie?.entity||'sensor.wetterstation_wetterzustand';const f=(c?._rawHass||c?._hass)?.states?.[id]?.attributes?.messwerte;if(f&&typeof f==='object'){if(Number.isFinite(f.rain_rate))return f.rain_rate;if(Number.isFinite(f.rain5))return Math.round(f.rain5*12*10)/10;}return null;}
function localNum(c,k){const s=typeof c?._state==='function'?c._state(k):null;const v=Number(s?.state);return s&&Number.isFinite(v)?v:null;}
/* Vorrat: WR-Antworten je Karte 5 min frisch, bis 30 min als Sofortanzeige (danach im Hintergrund erneuert).
   PRO lädt den Vorrat alle 5 min vor (nur sichtbarer Tab), damit Fachkarten ohne Wartezeit öffnen. */
export const FK_FRESH_MS=300000,FK_MAX_AGE_MS=1800000,FK_HOURS=12;
export const FK_CAPS=['weather.point.precipitation_1h','weather.point.precipitation_probability','weather.point.road_surface_condition','weather.point.road_surface_temperature'];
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
const motion=c=>cached(c,'motion',()=>precipitationMotion(c,{radius:150}));
/* Für Wetter-Meldungen: Zugrichtung nur aus dem Vorrat (kein zusätzlicher Abruf). */
export function cachedMotion(c){const e=store(c).get('motion');return e&&'v' in e?e.v:null;}
export async function cachedMotionSummary(c,now=Date.now()){const e=store(c).get('motion');return e&&'v' in e?motionSummary(e.v,now):null;}
export function prefetchFachkarten(c,now=Date.now()){
 if(c._fkPrefetchAt&&now-c._fkPrefetchAt<FK_FRESH_MS)return false;
 if(typeof document!=='undefined'&&document.visibilityState==='hidden')return false;
 c._fkPrefetchAt=now;
 (async()=>{for(const cap of FK_CAPS){try{await cached(c,'s:'+cap,()=>stationSeries(c,cap,{hours:FK_HOURS}));}catch{}}try{await nowcast(c);}catch{}try{await motion(c);}catch{}})();
 return true;
}

export async function roadCard(c,now=Date.now()){
 if(roadWeatherSnapshot(c))refreshRoadWeather(c).catch(()=>false);else await refreshRoadWeather(c).catch(()=>false);
 const snap=roadWeatherSnapshot(c),inp=roadInputs(c,snap,now),a=assessRoad(inp);
 const [ts,csr]=await Promise.all([series(c,'weather.point.road_surface_temperature',6),series(c,'weather.point.road_surface_condition',2)]);const pts=ts.ok?seriesPoints(ts.res,now):[],fcNow=csr.ok?seriesPoints(csr.res,now).find(p=>p.v!==null):null,fcLabel=fcNow?CONDITION_LABELS[FORECAST_CODES[fcNow.v]]:null;
 const temp=inp.obs?.temperature??pts[0]?.v??null,fromObs=inp.obs?.temperature!=null;
 const vals=pts.map(p=>p.v).filter(Number.isFinite),lo=Math.min(-2,...vals)-0.5,hi=Math.max(2,...vals)+0.5;
 const ws=localNum(c,'wind_speed'),wd=localNum(c,'wind_direction');
 const crossing=pts.find((p,i)=>i&&((pts[i-1].v>0&&p.v<=0)||(pts[i-1].v<=0&&p.v>0)));
 return fachkarteMarkup({title:FACHKARTEN.road,subtitle:'Fahrbahnmodell und regionale Messwerte via WeatherRouter',
  notice:!inp.obs&&!pts.length?'Zurzeit liefert WeatherRouter keine Straßenwetterdaten für deinen Standort.':'',
  kpis:[{icon:'🛣',label:'Fahrbahntemperatur',value:temp!==null?de(temp)+' °C':'—',sub:fromObs?'Messstelle'+(inp.obs.station?' '+inp.obs.station:'')+(inp.obs.distance_km!=null?' · '+Math.round(inp.obs.distance_km)+' km':''):pts.length?'DWD-Prognose (SWSMOS)':'nicht verfügbar',tone:temp!==null&&temp<=0?'cold':''},
   {icon:a.level!=='none'?'⚠':'🛣',label:'Fahrbahnzustand',value:a.level!=='none'?a.label:(a.road_condition||fcLabel||'—'),sub:a.level==='measured'?'gemessen':a.level==='forecast'?'Prognose':a.level==='possible'?'Einschätzung':a.road_condition?'gemessen':fcLabel?'DWD-Prognose (SWSMOS)':'',tone:a.level==='measured'?'alert':a.level!=='none'||['freezing_wet','glaze','snow','rime'].includes(FORECAST_CODES[fcNow?.v])?'warn':''}],
  chart:{title:'Fahrbahntemperatur – Verlauf',hint:'(nächste 6 Stunden · DWD-Prognose)',svg:chartSVG(pts,{min:lo,max:hi,zero:0,from:now,to:now+6*3600000,xTicks:hourTicks(now,6,2),yTicks:[[Math.ceil(hi)-1,'+'+(Math.ceil(hi)-1)+' °C'],[0,'0 °C'],[Math.floor(lo)+1,(Math.floor(lo)+1)+' °C']]})},
  rows:[{icon:'🌡',label:'Lufttemperatur (eigene Station)',value:localNum(c,'temperature')!==null?de(localNum(c,'temperature'))+' °C':'—'},
   {icon:'💧',label:'Taupunkt (eigene Station)',value:localNum(c,'dew_point')!==null?de(localNum(c,'dew_point'))+' °C':'—'},
   {icon:'≋',label:'Wind (eigene Station)',value:ws!==null?(dir(wd)?dir(wd)+' · ':'')+de(ws,0)+' km/h':'—'},
   {icon:'⚠',label:'Bewertung',value:a.label,tone:a.level==='none'?'':'warn'},
   {icon:'↘',label:'Prognose',value:crossing?(crossing.v<=0?'Unter 0 °C ab ':'Über 0 °C ab ')+hm(crossing.t):pts.length?(pts.every(p=>p.v>0)?'Bleibt über 0 °C':'Bleibt unter 0 °C'):'—'}],
  result:a.evidence?.filter(Boolean).join(' · ')||'',
  footer:'Messung: DWD-Straßenmessstelle · Prognose: DWD SWSMOS · lokal: eigene Station · über WeatherRouter'});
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
   {icon:'↗',label:'Tendenz',value:sum?.trend||'—',sub:'nächste 6 Stunden'}],
  chart:{title:'Risikoentwicklung',hint:'(nächste 12 Stunden · aus DWD-Fahrbahnprognose)',svg:chartSVG(risk,{min:0,max:4,from:now,to:now+12*3600000,xTicks:hourTicks(now,12,3),yTicks:[[0,'Gering'],[1,'Leicht'],[2,'Mittel'],[3,'Hoch'],[4,'Akut']],colors:['#4aa8ff','#a04dff']})},
  rows:[{icon:'⏱',label:'Möglicher Beginn',value:sum?.begin?(sum.begin<=now+1800000?'jetzt':'ab '+hm(sum.begin)):'—'},
   {icon:'⚠',label:'Gefahrenhöhepunkt',value:sum?.peak?(hm(sum.peak[0])+(sum.peak[1]!==sum.peak[0]?'–'+hm(sum.peak[1]):'')+' · '+sum.max):'—'},
   {icon:'≣',label:'Relevante Faktoren',value:sum?.factors?.length?sum.factors.join(', '):'—'},
   {icon:'📣',label:'Amtliche Warnung',value:warn.length?warn.map(x=>x.event||x.headline).slice(0,2).join(', '):w.status==='ready'||w.status==='calm'?'Keine Glättewarnung':'nicht verfügbar',tone:warn.length?'alert':''},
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
 const rate=ownRainRate(c),pts=nc?.status==='available'?nowcastPoints(nc):[],n=nowcastSummary(pts);
 const win=t=>hm(t-300000)+'–'+hm(t+300000),f=pts[0]?.t??now;
 const mosmixRow={icon:'☂',label:'Modell 12 h (MOSMIX)',value:s?(s.begin?precipClass(s.peak?.v)+' ab '+hm(s.begin)+' · '+de(s.sum)+' mm':'Trocken'):'—'};
 if(n){
  const begin=n.raining?'Es regnet':n.begin?win(n.begin):'Kein Regen bis '+hm(n.lastT);
  const dur=n.begin?(n.openEnd?'über '+Math.round((n.lastT-n.begin)/60000)+' min':(n.durationMin<=5?'kurz, etwa 5 min':(n.durationMin-5)+'–'+(n.durationMin+5)+' min')):'—';
  const yMax=Math.max(3,...pts.map(x=>x.v||0));
  return fachkarteMarkup({title:FACHKARTEN.precip,subtitle:'Standortbezogene Kurzfristprognose via WeatherRouter',
   kpis:[{icon:'☂',label:n.raining?'Aktuell':'Erwarteter Regenbeginn',value:begin,sub:'DWD-Radar und Radarvorhersage',tone:n.raining||n.begin?'warn':''},
    {icon:'⏱',label:n.raining?'Voraussichtlich noch':'Voraussichtliche Dauer',value:n.raining?(n.end?Math.round((n.end-now)/60000)+' min':'über '+Math.round((n.lastT-now)/60000)+' min'):dur}],
   chart:{title:'Niederschlagsintensität',hint:'(nächste 120 Minuten · 5-Minuten-Schritte)',svg:chartSVG(pts,{min:0,max:yMax,from:f,to:f+120*60000,xTicks:[[f,'Jetzt'],[f+30*60000,'+30'],[f+60*60000,'+60'],[f+90*60000,'+90'],[f+120*60000,'+120']],yTicks:[[0.5,'Leicht'],[Math.min(yMax,2.5),'Mäßig'],...(yMax>=10?[[10,'Stark']]:[])]})},
   rows:[{icon:'💧',label:'Erwartete Niederschlagsmenge (120 min)',value:de(n.mm)+' mm'},
    {icon:'≋',label:'Spitzenintensität',value:n.peak?n.peak.cls+' · '+de(n.peak.v)+' mm/h':'—'},
    {icon:'↘',label:'Prognostizierte Entwicklung',value:n.trend},
    ...motionRows,
    {icon:'☔',label:'Eigene Station jetzt',value:rate!==null?(rate>0?de(rate)+' mm/h':'trocken'):'—'},mosmixRow],
   footer:'DWD-Niederschlagsradar und Radarvorhersage (RV/RADVOR) · DWD MOSMIX · eigene Station · über WeatherRouter'+(nc?.missing_frames>0?' · '+nc.missing_frames+' Radarbild'+(nc.missing_frames>1?'er':'')+' fehlt'+(nc.missing_frames>1?'en':''):'')});
 }
 const max=Math.max(1,...rr.map(x=>x.v||0));
 return fachkarteMarkup({title:FACHKARTEN.precip,subtitle:'Standortbezogene Prognose via WeatherRouter',
  notice:!rr.length?'Zurzeit liefert WeatherRouter weder Radarvorhersage noch Niederschlagsprognose für deinen Standort.':'Radarvorhersage zurzeit nicht verfügbar (ab WeatherRouter 1.0.6.2). Angezeigt wird die stündliche DWD-Modellprognose (MOSMIX).',
  kpis:[{icon:'☂',label:'Erwarteter Regenbeginn',value:s?.begin?(s.begin<=now+1800000&&rate>0?'jetzt':'ab '+hm(s.begin)):s?'Kein Niederschlag erwartet':'—',sub:s?.probAtBegin!=null?'Wahrscheinlichkeit '+Math.round(s.probAtBegin)+' %':''},
   {icon:'⏱',label:'Voraussichtliche Dauer',value:s?.begin?(s.hours<=1?'etwa 1 Stunde':'etwa '+s.hours+' Stunden'):'—',sub:s?.begin?'stündliche Auflösung':''}],
  chart:{title:'Niederschlagsmenge',hint:'(nächste 12 Stunden · mm je Stunde · Modell)',svg:chartSVG(rr,{min:0,max:max,from:now,to:now+12*3600000,xTicks:hourTicks(now,12,3),yTicks:[[max/3,de(max/3)+' mm'],[max*2/3,de(max*2/3)+' mm'],[max,de(max)+' mm']]})},
  rows:[{icon:'💧',label:'Erwartete Niederschlagsmenge (12 h)',value:s?de(s.sum)+' mm':'—'},
   {icon:'%',label:'Höchste Niederschlagswahrscheinlichkeit',value:pr.length?Math.round(s?.maxProb||0)+' %':'—'},
   {icon:'☔',label:'Eigene Station jetzt',value:rate!==null?(rate>0?de(rate)+' mm/h':'trocken'):'—'},
   {icon:'↘',label:'Prognostizierte Entwicklung',value:s?.trend||'—'},...motionRows],
  footer:'Prognose: DWD MOSMIX (stündlich) · lokal: eigene Station · über WeatherRouter'});
}
export async function regionCard(c,now=Date.now()){
 const wu=Promise.resolve().then(()=>updateDwdWarnings(c,{force:true})).catch(()=>{});if(!dwdWarningSnapshot(c)?.status||dwdWarningSnapshot(c).status==='loading')await wu;
 const [rr,pr,cs,ts]=await Promise.all([series(c,'weather.point.precipitation_1h',6),series(c,'weather.point.precipitation_probability',6),series(c,'weather.point.road_surface_condition',12),series(c,'weather.point.road_surface_temperature',12)]);
 const r=rr.ok?seriesPoints(rr.res,now):[],p=pr.ok?seriesPoints(pr.res,now):[],ps=precipSummary(r,p);
 const next3=r.filter(x=>x.t<=now+3*3600000).reduce((a,x)=>Math.max(a,x.v||0),0);
 const ice=iceSummary(iceRiskSeries(cs.ok?seriesPoints(cs.res,now):[],ts.ok?seriesPoints(ts.res,now):[]),now);
 const a=assessRoad(roadInputs(c,roadWeatherSnapshot(c),now));
 const w=dwdWarningSnapshot(c,now),act=(w.items||[]).filter(x=>x.period!=='expired');
 const t=localNum(c,'temperature'),td=localNum(c,'dew_point'),rh=localNum(c,'humidity'),lg=currentLightning(c),rad=proSettings(c._rawHass||c._hass).radius||RADIUS_DEFAULT;
 const glatt=a.level!=='none'?a.label:ice?(ice.max==='Gering'||ice.max==='Leicht'?'Keine erhöhte Glättegefahr':ice.max+' (Prognose)'):'—';
 return fachkarteMarkup({title:FACHKARTEN.region,subtitle:'DWD- und WeatherRouter-Daten für den Standort',
  kpis:[{icon:'📣',label:'Amtliche Warnungen',value:act.length?act.length+' aktiv':w.status==='ready'||w.status==='calm'?'Keine':'—',sub:act[0]?(act[0].event||act[0].headline):'',tone:act.length?'alert':''},
   {icon:'☂',label:'Niederschlag nächste 3 h',value:r.length?precipClass(next3):'—',sub:r.length?'DWD-Modell (MOSMIX)':''}],
  map:true,
  rows:[{icon:'❄',label:'Glätte',value:glatt,tone:a.level!=='none'||(ice&&!['Gering','Leicht'].includes(ice.max))?'warn':''},
   {icon:'≡',label:'Nebel (eigene Station)',value:fogHint(t,td,rh)||'—'},
   {icon:'☔',label:'Niederschlag (6 h)',value:ps?(ps.begin?precipClass(ps.peak?.v)+' ab '+hm(ps.begin):'Trocken'):'—'},
   {icon:'ϟ',label:'Gewitter (Beobachtungsraum '+rad+' km)',value:lg?.present&&lg.km<=rad?'Blitze '+Math.round(lg.km)+' km':'Keine Blitze',tone:lg?.present&&lg.km<=rad?'alert':''},
   {icon:'→',label:'Tendenz Niederschlag',value:ps?.trend||'—'}],
  footer:'Amtliche Warnungen · DWD-Radar · MOSMIX · SWSMOS · eigene Station – über WeatherRouter'});
}
const BUILD={region:regionCard,road:roadCard,ice:iceCard,precip:precipCard};

export function openFachkarte(c,asset,kind='road'){
 const m=c.shadowRoot?.querySelector('.menu');if(!m||!BUILD[kind])return;
 forgetProDiagnosticParent(c);c._effectsPreview?.destroy?.();c._effectsPreview=null;
 delete m.dataset.diagnosticDialog;delete m.dataset.rainDialog;delete m.dataset.instrumentDialog;c._aieToken=(c._aieToken||0)+1;
 m.dataset.aieDialog='fachkarte';m.dataset.fachkarte=kind;m.hidden=false;m.setAttribute('aria-label',FACHKARTEN[kind]);
 const tabs=Object.entries(FACHKARTEN).map(([k,l])=>`<button type="button" data-fachkarte="${k}" aria-pressed="${k===kind}">${esc(l)}</button>`).join('');
 m.querySelector('.menubox').innerHTML=`<div class="menutitle"><span>${esc(FACHKARTEN[kind])}</span><button data-close-menu aria-label="Schließen"><img class="premium-close-icon" src="${asset('close-premium')}" alt=""></button></div><nav class="fk-tabs">${tabs}</nav><div class="fk-host" data-fk-host><p class="fk-loading">Daten werden über WeatherRouter geladen …</p></div>`;
 m.querySelector('.menubox').scrollTop=0;if(!m.open)m.showModal();
 const token=(c._fkToken=(c._fkToken||0)+1);
 destroyDwdMap(c);
 BUILD[kind](c).then(html=>{if(c._fkToken!==token||!m.open||m.dataset.fachkarte!==kind)return;const h=m.querySelector('[data-fk-host]');if(h)h.innerHTML=html;const slot=h?.querySelector('[data-fk-map-slot]');if(slot)mountRegionMap(c,slot,token);})
  .catch(()=>{const h=m.querySelector('[data-fk-host]');if(h&&c._fkToken===token)h.innerHTML='<p class="fk-loading">Fachkarte zurzeit nicht verfügbar.</p>';});
}
function mountRegionMap(c,slot,token){
 const l=locationContext(c._rawHass||c._hass),ps=proSettings(c._rawHass||c._hass);
 mountDwdMap(c,slot,{lat:l?.latitude,lon:l?.longitude,radius:ps.radius,lightning:currentLightning(c),motion:cachedMotion(c)}).then(()=>{
  const tryCap=caps=>caps.length?resolveLatest(c,caps[0]).then(r=>radarFromResolution(r)||tryCap(caps.slice(1))).catch(()=>tryCap(caps.slice(1))):Promise.resolve(null);
  return resolveRadarMosaic(c).then(r=>radarFromMosaic(r)).catch(()=>null).then(m=>m||tryCap(['weather.precipitation.layer','weather.radar.precipitation'])).then(radar=>{if(radar&&c._fkToken===token)updateDwdMap(c,{radar});});
 }).catch(()=>{});
 const m=c.shadowRoot?.querySelector('.menu');if(m&&!m._fkCloseHook){m._fkCloseHook=true;m.addEventListener('close',()=>{if(m.dataset.aieDialog!=='fachkarte')return;destroyDwdMap(c);const pop=c.shadowRoot?.querySelector('.dwd-messages-pop');if(pop&&!pop.hidden)c._onDwdMessagesToggle?.(true,pop);});}
}
export function fachkarteClick(c,asset,b){const k=b?.dataset?.fachkarte;if(!k)return false;openFachkarte(c,asset,k);return true;}

export const fachkartenCSS=`
.fk-tabs{display:flex;gap:6px;flex-wrap:wrap;margin:4px 0 10px}
.menu .menubox .fk-tabs>button{all:unset;cursor:pointer;padding:5px 10px!important;border:1px solid #c9a76588!important;border-radius:999px!important;font:500 11px/1.3 system-ui!important;color:#e1c68e!important;background:#0d0f14aa!important;text-transform:none!important;letter-spacing:normal!important;width:auto!important;min-height:0!important}
.menu .menubox .fk-tabs>button[aria-pressed="true"]{color:#1b140a!important;background:linear-gradient(180deg,#fff1ce,#e5ca95 45%,#b08a4f)!important}
.fk-card{position:relative;display:grid;gap:12px;padding:0 0 12px;border:1px solid #c9a765;border-radius:18px;background:linear-gradient(180deg,#0d1a2b,#0a1422);box-shadow:0 0 0 1px #0008 inset,0 10px 30px #0008;overflow:hidden;color:#e8edf3}
.fk-head{position:relative;min-height:118px;display:flex;align-items:flex-end;justify-content:center;text-align:center}
.fk-head-art{position:absolute;inset:0;width:100%;height:100%}
.fk-title{position:relative;padding:0 12px 10px;background:linear-gradient(180deg,#0a162600,#0a1626 70%);width:100%}
.menu[data-aie-dialog="fachkarte"] .menutitle>span{font-size:clamp(13px,3.8vw,20px)!important;letter-spacing:.04em!important}
.menu[data-aie-dialog="fachkarte"] .menutitle>button{flex:0 0 auto}
.fk-title h2{margin:0;font-family:Georgia,'Times New Roman',serif;font-weight:700;letter-spacing:.05em;text-transform:uppercase;font-size:clamp(13px,3.9vw,24px);overflow-wrap:anywhere;color:#eef1f5;text-shadow:0 2px 6px #000a}
.fk-title p{margin:3px 0 0;font:italic 400 12px/1.35 system-ui;color:#d9dfe7}
.fk-notice{margin:0 12px;padding:6px 10px;border-left:2px solid #c9a765;font:400 11px/1.4 system-ui;color:#c9cfd9;background:#ffffff08;border-radius:4px}
.fk-kpis{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;padding:0 12px}
.fk-kpi{display:grid;grid-template-columns:auto 1fr;gap:10px;align-items:center;padding:10px;border:1px solid #c9a76599;border-radius:12px;background:linear-gradient(145deg,#17283b,#0c1726)}
.fk-ico{display:grid;place-items:center;width:38px;height:38px;border-radius:50%;border:1.5px solid #c9a765;background:radial-gradient(#1c2b3e,#0b1522);font:400 18px/1 system-ui;color:#f1d395}
.fk-kpi small{display:block;font:400 11px/1.3 system-ui;color:#c9cfd9}
.fk-kpi strong{display:block;font-family:Georgia,'Times New Roman',serif;font-weight:700;font-size:clamp(16px,4.6vw,26px);line-height:1.15;color:#f0c66c}
.fk-kpi em{display:block;font:italic 400 10px/1.3 system-ui;color:#9fb0c0}
.tone-cold{color:#7fc3ff!important}.tone-warn{color:#f0c66c!important}.tone-alert{color:#ff9b6b!important}
.fk-panel{margin:0 12px;padding:8px 10px;border:1px solid #c8ccd433;border-radius:12px;background:#0b1424cc}
.fk-panel h3{margin:0 0 4px;font:500 13px/1.3 system-ui;color:#eef1f5}.fk-panel h3 small{font:italic 400 11px system-ui;color:#9fb0c0}
.fk-chart{display:block;width:100%;height:auto}
.fk-grid{stroke:#8aa0b8;stroke-opacity:.25;stroke-dasharray:3 4}.fk-vgrid{stroke-opacity:.15}
.fk-ylab{font:400 20px system-ui;fill:#c9cfd9;text-anchor:end}.fk-xlab{font:400 20px system-ui;fill:#c9cfd9;text-anchor:middle}.fk-xlab.is-now{fill:#f0c66c;font-weight:600}
.fk-zero{stroke:#f0c66c;stroke-width:1.4;stroke-dasharray:6 4}.fk-zero-lab{font:italic 400 18px system-ui;fill:#f0c66c;text-anchor:end}
.fk-now{fill:#f0c66c;stroke:#5b3a10;stroke-width:1.5}
.fk-empty,.fk-loading{padding:16px;text-align:center;font:400 12px/1.4 system-ui;color:#9fb0c0}
.fk-rows{display:grid;gap:0;padding:2px 10px}
.fk-row{display:grid;grid-template-columns:32px 1fr auto;gap:10px;align-items:center;padding:7px 0;border-top:1px solid #c8ccd41f}.fk-row:first-child{border-top:0}
.fk-row .fk-ico{width:28px;height:28px;font-size:14px;border-width:1px}
.fk-row span{font:400 12px/1.35 system-ui;color:#dbe3ec}.fk-row b{font:600 13px/1.3 system-ui;color:#f0c66c;text-align:right}
.fk-result{margin:0 12px;font:500 12px/1.4 system-ui;color:#e5ca95}
.fk-map .fk-map-slot{height:300px;margin:0;border-radius:10px}
.fk-foot{margin:0 12px;font:italic 400 10.5px/1.4 system-ui;color:#9fb0c0;text-align:center}
@media (max-width:420px){.fk-kpis{grid-template-columns:1fr}}
`;
