/* DWD-001 · DWD · Wetterübersicht (Pilot).
   A separate view composition. It only reads the existing optional
   WeatherRouter reference and warning sessions; it starts no request,
   no timer and stores no weather data. Local values are shown as local
   measurements beside the reference, never corrected or substituted. */
import {dwdReferenceSnapshot,dwdInstrumentRows,dwdInstrumentsEnabled,dwdWarningSnapshot} from './pro-diagnostics.js?v=3.8.16';
import {DWD_OVERVIEW} from './views.js?v=3.8.16';

const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=(v,digits=1)=>typeof v==='number'&&Number.isFinite(v)?new Intl.NumberFormat('de-DE',{maximumFractionDigits:digits,minimumFractionDigits:0}).format(v):'—';
const cardinals=['N','NNO','NO','ONO','O','OSO','SO','SSO','S','SSW','SW','WSW','W','WNW','NW','NNW'];
const cardinal=d=>typeof d==='number'&&Number.isFinite(d)?cardinals[Math.round(((d%360)+360)%360/22.5)%16]:'';
const clock=t=>{const d=new Date(t);return Number.isFinite(d.getTime())?d.toLocaleTimeString('de-DE',{hour:'2-digit',minute:'2-digit'}):'—';};
const stateNote={stale:'veraltet',partial:'eingeschränkt',unconfirmed:'Aktualität offen'};
const availabilityText={not_checked:'WeatherRouter wird erkannt …',not_installed:'WeatherRouter nicht eingerichtet · optional',not_detected:'WeatherRouter nicht verfügbar · optional',disabled:'WeatherRouter deaktiviert · optional',unavailable:'WeatherRouter vorübergehend nicht erreichbar',incompatible:'WeatherRouter-Schnittstelle nicht kompatibel',ha_disconnected:'Home Assistant nicht verbunden'};
const absent=s=>['not_installed','not_detected','disabled'].includes(s);
const warningLabels={optional:'WeatherRouter · optional',location_missing:'Bezugsstandort fehlt',stale:'Letzter Abruf nicht aktuell',unavailable:'Warnstatus nicht verfügbar',unsupported:'DWD-Warnungen nicht angeboten',loading:'Wird geladen …',not_checked:'Noch nicht abgefragt · zum Prüfen öffnen',partial:'Warnstatus eingeschränkt',warnings:'Amtliche Warnmeldungen',no_matching_warnings:'Keine passenden DWD-Warnungen gemeldet'};

/* Local measurement of the own station. Units are taken from HA, wind follows the
   chosen card unit. Missing or non-numeric states stay a dash. */
function local(c,role,{wind=false}={}){
 const e=c._state?.(role),raw=e?.state,unit=e?.attributes?.unit_of_measurement||'';
 if(raw===undefined||raw===null||String(raw).trim()===''||!Number.isFinite(Number(raw)))return null;
 let value=Number(raw),u=unit;
 if(wind){const target=c._config?.wind_unit==='m/s'?'m/s':'km/h';if(u==='m/s'&&target==='km/h'){value*=3.6;u=target;}else if(u==='km/h'&&target==='m/s'){value/=3.6;u=target;}}
 return {value,unit:u};
}
const rowsFor=(c,k)=>{const m=new Map();for(const r of dwdInstrumentRows(c,k))m.set(r.id.split('.').pop(),r);return m;};

export function dwdOverviewState(c,now=Date.now()){
 const snap=dwdReferenceSnapshot(c),availability=snap.availability?.status||'not_checked',enabled=dwdInstrumentsEnabled(c);
 const r={};for(const k of ['temperature','wind_speed','humidity','pressure','rain','illuminance'])for(const [id,row] of rowsFor(c,k))r[id]=row;
 const offered=id=>{const row=snap.rows.find(x=>x.id==='weather.observation.'+id);return row?.error_code==='capability_not_available'?false:row?true:null;};
 const anyValue=Object.keys(r).length>0;
 const status=absent(availability)?'optional':!enabled?'references_off':availability!=='ready'?(anyValue?'stale':availability):snap.running?(anyValue?'refreshing':'loading'):anyValue?'ready':snap.finished?'empty':'waiting';
 return {status,availability,running:snap.running,finished:snap.finished,rows:r,offered,warning:dwdWarningSnapshot(c,now),now};
}

const headline={optional:'WeatherRouter nicht verfügbar · optional. Die lokale Wetterstation arbeitet unverändert weiter.',references_off:'DWD-Referenzmessungen sind ausgeschaltet.',loading:'DWD-Messungen werden abgerufen …',refreshing:'Aktualisierung läuft …',waiting:'Noch keine DWD-Messungen abgerufen.',empty:'Der WeatherRouter hat keine passenden DWD-Messungen geliefert.',stale:'Verbindung unterbrochen · zuletzt empfangene Werte, nicht aktuell.',ready:''};

function meta(row,{distance=true}={}){
 if(!row)return '';
 const parts=['Messzeit '+clock(row.data_time),'vor '+row.age_minutes+' min'];
 if(distance&&typeof row.distance_km==='number')parts.push(fmt(row.distance_km)+' km entfernt');
 if(stateNote[row.status])parts.push(stateNote[row.status]);
 return '<small class="dov-meta" data-dwd-reference-state="'+esc(row.status)+'">'+esc(parts.join(' · '))+'</small>';
}
function dwdValue(row,s,id,{digits=1,suffix=''}={}){
 if(row)return '<strong class="dov-val" data-dwd-reference-state="'+esc(row.status)+'">'+esc(fmt(row.value,digits))+'<small>'+esc(row.unit)+'</small>'+suffix+'</strong>';
 const off=s.offered(id)===false,none=!off&&['ready','stale','empty'].includes(s.status);
 return '<strong class="dov-val dov-missing" title="'+(off?'Vom WeatherRouter nicht angeboten':'Kein Wert geliefert')+'">—</strong>'+(off?'<small class="dov-meta">nicht angeboten</small>':none?'<small class="dov-meta">nicht geliefert</small>':'');
}
function localValue(v,digits=1){return v?esc(fmt(v.value,digits))+'<small>'+esc(v.unit)+'</small>':'—';}
function cell(label,inner){return '<div class="dov-cell"><span class="dov-label">'+esc(label)+'</span>'+inner+'</div>';}
function card(key,emblem,title,body,asset,{info='dwd-reference',wide=false}={}){
 return '<section class="dov-card'+(wide?' dov-wide':'')+'" data-dov-card="'+key+'"><div class="dov-head"><img class="dov-emblem" src="'+esc(asset(emblem))+'" alt=""><span class="dov-title">'+esc(title)+'</span><button type="button" class="dov-info" data-aie-tab="'+info+'" title="Details zu den DWD-Referenzmessungen" aria-label="Details zu den DWD-Referenzmessungen"><img class="premium-info-icon" src="'+esc(asset('info'))+'" alt=""></button></div>'+body+'</section>';
}

export function dwdOverviewMarkup(c,asset,now=Date.now()){
 const s=dwdOverviewState(c,now),R=s.rows,t=R.temperature;
 const text=headline[s.status]??availabilityText[s.status]??'',extra=['stale','references_off'].includes(s.status)&&s.availability!=='ready'&&availabilityText[s.availability]?availabilityText[s.availability]:'';
 const notice=text?'<p class="dov-notice" data-dov-status="'+esc(s.status)+'">'+esc(text)+(s.status==='references_off'?' <button type="button" class="dov-link" data-dwd-instruments-toggle>Einschalten</button>':'')+(extra?'<span>'+esc(extra)+'</span>':'')+'</p>':'';
 const lt=local(c,'temperature');
 const hero='<section class="dov-hero" data-dov-card="temperature"><div class="dov-hero-main"><img class="dov-emblem dov-emblem-lg" src="'+esc(asset('temperature'))+'" alt=""><div class="dov-hero-ref"><span class="dov-kicker">DWD · CDC Referenztemperatur</span>'+
  (t?'<span class="dov-hero-value" data-dwd-reference-state="'+esc(t.status)+'">'+esc(fmt(t.value))+'<small>'+esc(t.unit)+'</small></span>'+meta(t):'<span class="dov-hero-value dov-missing">—</span>'+(s.offered('temperature')===false?'<small class="dov-meta">nicht angeboten</small>':''))+
  '</div></div><div class="dov-hero-local"><span class="dov-kicker">Lokale Wetterstation</span><span class="dov-local-value">'+localValue(lt)+'</span><small class="dov-meta">eigene Messung · unverändert</small></div>'+
  '<button type="button" class="dov-info dov-hero-info" data-aie-tab="dwd-reference" title="Details zu den DWD-Referenzmessungen" aria-label="Details zu den DWD-Referenzmessungen"><img class="premium-info-icon" src="'+esc(asset('info'))+'" alt=""></button></section>';
 const lw=local(c,'wind_speed',{wind:true}),lg=local(c,'wind_gust',{wind:true}),ld=local(c,'wind_direction');
 const dir=R.wind_direction;
 const wind=card('wind','wind-emblem','Wind',
  '<div class="dov-pair">'+cell('DWD · Mittelwind',dwdValue(R.wind_speed,s,'wind_speed')+meta(R.wind_speed,{distance:false}))+cell('DWD · Böen',dwdValue(R.wind_gusts,s,'wind_gusts'))+cell('DWD · Richtung',dir?'<strong class="dov-val" data-dwd-reference-state="'+esc(dir.status)+'">'+esc(fmt(dir.value,0))+'<small>°</small> <em>'+esc(cardinal(dir.value))+'</em></strong>':dwdValue(null,s,'wind_direction'))+'</div>'+
  '<div class="dov-local"><span>Lokal</span><b>'+localValue(lw)+'</b><b>'+(lg?'Böen '+localValue(lg):'')+'</b><b>'+(ld?esc(fmt(ld.value,0))+'° '+esc(cardinal(ld.value)):'')+'</b></div>',asset);
 const lh=local(c,'humidity'),ldp=local(c,'dew_point');
 const humid=card('humidity','humidity','Feuchte & Taupunkt',
  '<div class="dov-pair">'+cell('DWD · Relative Feuchte',dwdValue(R.relative_humidity,s,'relative_humidity',{digits:0})+meta(R.relative_humidity,{distance:false}))+cell('DWD · Taupunkt',dwdValue(R.dew_point,s,'dew_point'))+'</div>'+
  '<div class="dov-local"><span>Lokal</span><b>'+localValue(lh,0)+'</b><b>'+(ldp?'Taupunkt '+localValue(ldp):'')+'</b></div>',asset);
 const press=card('pressure','pressure','Stationsdruck',
  '<div class="dov-pair">'+cell('DWD · Luftdruck in Stationshöhe',dwdValue(R.station_pressure,s,'station_pressure')+meta(R.station_pressure,{distance:false}))+'</div>'+
  '<p class="dov-note">Druck in Höhe der DWD-Station, nicht auf Meeresniveau reduziert. Kein direkter Vergleich mit dem lokalen Luftdruck.</p>',asset);
 const precip=card('precipitation','rain-emblem','Niederschlag & Sonne',
  '<div class="dov-pair">'+cell('DWD · Niederschlag · letzte 10 min',dwdValue(R.precipitation_10min,s,'precipitation_10min')+meta(R.precipitation_10min,{distance:false}))+cell('DWD · Sonnenscheindauer · letzte 10 min',dwdValue(R.sunshine_10min,s,'sunshine_10min')+meta(R.sunshine_10min,{distance:false}))+'</div>'+
  '<p class="dov-note">10-Minuten-Werte der DWD-Station. Keine Tagesmenge, keine Regenrate, keine Helligkeit.</p>',asset);
 const w=s.warning,count=w.count;
 const wlabel=count?count+' amtliche Warnmeldung'+(count===1?'':'en')+(w.status==='stale'?' · veraltet':w.status==='partial'?' · eingeschränkt':''):warningLabels[w.status]||'Warnstatus';
 const warn=s.status==='optional'?'':'<button type="button" class="dov-warning" data-open-dwd-warnings data-warning-state="'+esc(w.status)+'"><img class="dov-emblem" src="'+esc(asset('weather'))+'" alt=""><span class="dov-warning-text"><small>Amtliche Wetterwarnungen · DWD</small><strong>'+esc(wlabel)+'</strong></span><img class="dov-chevron" src="'+esc(asset('system-chevron-silver'))+'" alt=""></button>';
 const source='<footer class="dov-source">Quelle: Deutscher Wetterdienst (DWD) · Stationsmessungen (CDC) über WeatherRouter'+(t?.station?'':'')+(s.finished?' · Abruf '+esc(clock(s.finished)):'')+'</footer>';
 return '<header class="dov-top"><div><span class="dov-brand">DWD · Wetterübersicht</span><span class="dov-sub">Amtliche Referenzmessungen neben der eigenen Wetterstation</span></div></header>'+notice+hero+warn+'<div class="dov-grid">'+wind+humid+press+precip+'</div>'+source;
}

export function dwdOverviewSection(){return '<section class="dwd-overview" data-dwd-overview hidden aria-label="DWD · Wetterübersicht"></section>';}
export function paintDwdOverview(c,asset){
 const el=c.shadowRoot?.querySelector('[data-dwd-overview]');if(!el)return;
 const on=c._preset===DWD_OVERVIEW;el.hidden=!on;if(!on)return;
 const html=dwdOverviewMarkup(c,asset);if(el._dovHTML!==html){el._dovHTML=html;el.innerHTML=html;}
}

export const dwdOverviewCSS=`
.dwd-overview[hidden]{display:none!important}
.dwd-overview{display:flex;flex-direction:column;gap:12px;min-width:0;color:#dfe9f2}
.shell[data-preset=dwd_overview] .dwd-warning-banner,.shell[data-preset=dwd_overview] [data-dwd-view-summary]{display:none!important}
.dov-top{display:flex;justify-content:space-between;align-items:end;gap:10px;padding:2px 4px 0}
.dov-brand{display:block;font:600 clamp(15px,2.4cqw,20px)/1.15 Georgia,'Times New Roman',serif;letter-spacing:.06em;color:#e5ca95;text-transform:uppercase}
.dov-sub{display:block;font-size:12px;color:#a9bccb;margin-top:3px}
.dov-notice{margin:0;padding:9px 12px;border:1px solid #8aa3b84a;border-radius:10px;background:#0e1a2799;font-size:12.5px;color:#c8d7e3;display:flex;flex-wrap:wrap;gap:4px 10px;align-items:center}
.dov-notice span{color:#9fb3c3;font-size:11.5px}
.dov-link{font:inherit;color:#e5ca95;background:none;border:1px solid #bca16c80;border-radius:7px;padding:2px 9px;cursor:pointer}
.dov-hero,.dov-card{position:relative;min-width:0;border:1px solid #a6b9cb55;border-radius:18px;background:radial-gradient(ellipse at 18% 0%,#38526b66,transparent 62%),linear-gradient(150deg,#1d2b37,#0a121d 78%);box-shadow:inset 0 1px 1px #eef5fc55,inset 0 -2px 4px #000a,0 6px 16px #0006;isolation:isolate}
.dov-hero::before,.dov-card::before{content:'';position:absolute;inset:2px;border-radius:15px;pointer-events:none;background:linear-gradient(140deg,#f1f8ff10,transparent 32%,transparent 80%,#78b4ef0c);z-index:-1}
.dov-hero{display:grid;grid-template-columns:minmax(0,auto) minmax(0,auto);justify-content:center;gap:14px clamp(22px,7cqw,120px);align-items:center;padding:clamp(16px,3.2cqw,34px) clamp(16px,3.4cqw,38px)}
.dov-hero-main{display:flex;align-items:center;gap:clamp(12px,2.4cqw,26px);min-width:0}
.dov-emblem{width:34px;height:34px;object-fit:contain;flex-shrink:0;filter:drop-shadow(0 2px 4px #0009)}
.dov-emblem-lg{width:clamp(58px,9cqw,104px);height:clamp(58px,9cqw,104px)}
.dov-hero-ref,.dov-hero-local{display:flex;flex-direction:column;gap:5px;min-width:0}
.dov-hero-local{border-left:1px solid #a1b5c53b;padding-left:clamp(14px,2.6cqw,28px)}
.dov-kicker{font-size:11px;letter-spacing:.16em;text-transform:uppercase;color:#d0ba89}
.dov-hero-value{font-size:clamp(46px,9.5cqw,104px);font-weight:300;letter-spacing:-.06em;line-height:1;font-variant-numeric:tabular-nums;color:#eef6ff;text-shadow:0 2px 18px #8acbff30}
.dov-hero-value small,.dov-local-value small,.dov-val small{font-size:.4em;letter-spacing:0;margin-left:4px;color:#c5d5e4;font-weight:400}
.dov-local-value{font-size:clamp(30px,5.2cqw,54px);font-weight:300;letter-spacing:-.04em;line-height:1.05;font-variant-numeric:tabular-nums;color:#dfe9f2}
.dov-meta{display:block;font-size:11.5px;color:#a7bac8;line-height:1.35}
.dov-meta[data-dwd-reference-state=stale],.dov-meta[data-dwd-reference-state=partial],.dov-meta[data-dwd-reference-state=unconfirmed]{color:#e2bb79}
[data-dwd-reference-state=stale].dov-hero-value,[data-dwd-reference-state=stale].dov-val{color:#c9b99a}
.dov-info{position:absolute;top:10px;right:10px;background:none;border:0;padding:4px;cursor:pointer;line-height:0}
.dov-info img{width:27px;height:27px;object-fit:contain;filter:drop-shadow(0 2px 3px #0008)}
.dov-warning{display:grid;grid-template-columns:auto minmax(0,1fr) auto;align-items:center;gap:12px;width:100%;box-sizing:border-box;text-align:left;padding:10px 14px;border:1px solid #bca16c;border-radius:13px;background:linear-gradient(180deg,#26394a,#0d1e30);color:#e1c68e;cursor:pointer;font:inherit}
.dov-warning .dov-emblem{width:30px;height:30px}
.dov-warning-text{display:flex;flex-direction:column;gap:2px;min-width:0}
.dov-warning-text small{font-size:10.5px;letter-spacing:.12em;text-transform:uppercase;color:#c9b58b}
.dov-warning-text strong{font-size:14px;font-weight:550;color:#eedcb3;overflow-wrap:anywhere}
.dov-warning[data-warning-state=warnings]{border-color:#e0a25a;background:linear-gradient(180deg,#463422,#1f160d)}
.dov-chevron{width:18px;height:18px;object-fit:contain;opacity:.9;transform:scaleX(-1)}
.dov-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(300px,100%),1fr));gap:12px}
.dov-card{display:flex;flex-direction:column;gap:10px;padding:14px 16px 14px}
.dov-head{display:flex;align-items:center;gap:10px;padding-right:34px}
.dov-title{font-size:12.5px;font-weight:680;letter-spacing:.032em;text-transform:uppercase;color:#e5ca95}
.dov-pair{display:grid;grid-template-columns:repeat(auto-fit,minmax(118px,1fr));gap:10px 14px}
.dov-cell{display:flex;flex-direction:column;gap:3px;min-width:0}
.dov-label{font-size:10.5px;color:#aebfcd;letter-spacing:.02em;overflow-wrap:anywhere}
.dov-val{font-size:clamp(22px,3.4cqw,30px);font-weight:450;letter-spacing:-.03em;font-variant-numeric:tabular-nums;color:#e9f2fa;line-height:1.1;white-space:nowrap}
.dov-val em{font-style:normal;font-size:.55em;color:#d0ba89;margin-left:4px;letter-spacing:.04em}
.dov-missing{color:#7f93a3}
.dov-local{display:flex;flex-wrap:wrap;gap:4px 14px;align-items:baseline;border-top:1px solid #8098ad33;padding-top:8px;font-size:12.5px;color:#c4d3df}
.dov-local span{font-size:10.5px;letter-spacing:.14em;text-transform:uppercase;color:#9fb3c3}
.dov-local b{font-weight:500;font-variant-numeric:tabular-nums}
.dov-local b:empty{display:none}
.dov-local small{font-size:.8em;margin-left:2px;color:#a9bccb}
.dov-note{margin:0;font-size:11.5px;line-height:1.4;color:#9fb3c3;border-top:1px solid #8098ad33;padding-top:8px}
.dov-source{font-size:11px;color:#8ea3b4;text-align:center;padding:2px 6px 4px}
@container(min-width:600px){.dov-top{justify-content:center;text-align:center}}
@container(max-width:599px){.dov-hero{grid-template-columns:1fr}.dov-hero-local{border-left:0;border-top:1px solid #a1b5c53b;padding:12px 0 0}.dov-hero-main{padding-right:30px}}
@container(max-width:379px){.dov-card{padding:12px}.dov-pair{grid-template-columns:1fr 1fr}.dov-val{font-size:21px}}
`;
