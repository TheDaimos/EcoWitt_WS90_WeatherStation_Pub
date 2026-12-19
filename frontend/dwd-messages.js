/* DWD-005 Stufe 1 · Wetter-Meldungen (Weather Station Premium by Christian Köhler).
   Reine Logik + Darstellung, noch nicht in die Karte eingebunden (Schlachtplan S7/S8).
   Quelle ausschließlich WeatherRouter: weather.lightning.observed.nearest_distance / .nearest_azimuth
   (nächster Blitz im 20-Minuten-Fenster). Meldungen nur bei echter Änderung, mit Hysterese,
   nur für die laufende Kartensitzung (keine Wetterdaten im Browser-Speicher). */

export const LIGHTNING_DISTANCE='weather.lightning.observed.nearest_distance';
export const LIGHTNING_AZIMUTH='weather.lightning.observed.nearest_azimuth';
export const RADIUS_DEFAULT=30,RADIUS_MIN=10,RADIUS_MAX=100;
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

function session(c){if(!sessions.has(c))sessions.set(c,{messages:[],unread:0,last:null,seq:0});return sessions.get(c);}
export function messageSnapshot(c,now=Date.now()){const s=session(c);s.messages=s.messages.filter(m=>now-m.at<MESSAGE_TTL_MS);return {messages:s.messages.slice(),unread:s.unread};}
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
 s.last={stage,dir};
 if(!msg)return null;
 const m={id:'m'+(++s.seq),kind:'observation',type:'lightning',locationId,at:now,observed_at:obs.at||null,provider:obs.provider||null,...msg};
 s.messages.unshift(m);s.messages=s.messages.filter(x=>now-x.at<MESSAGE_TTL_MS).slice(0,MESSAGE_MAX);s.unread++;return m;
}

/* ---------- Darstellung ---------- */
const esc=v=>String(v??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const KIND={observation:'Beobachtung',warning:'Amtliche Warnung',forecast:'Prognose'};
const time=t=>{const d=new Date(t);return String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0');};
const PROVIDERS={fmi:'Finnischer Wetterdienst (FMI)',dwd:'Deutscher Wetterdienst (DWD)',eccc:'Environment Canada'};
export function messagesButton(unread,{open=false,chevron=''}={}){return '<button type="button" class="dwd-messages-button" data-dwd-messages aria-haspopup="true" aria-expanded="'+open+'" aria-controls="wsp-dwd-messages"><span>Wetter-Meldungen</span><strong>'+(unread>0?'<b class="dwd-msg-count">'+unread+'</b> neu':'keine neuen')+'</strong>'+(chevron?'<img class="dwd-msg-chevron" src="'+chevron+'" alt="">':'<span aria-hidden="true">›</span>')+'</button>';}
/* Drop-down: das Fenster liegt als Ebene unter dem Knopf und verschiebt keine Kacheln. */
export function messagesDropdown(unread,list,{open=false,chevron='',radius=RADIUS_DEFAULT}={}){return '<div class="dwd-messages-dd" data-dwd-messages-dd>'+messagesButton(unread,{open,chevron})+'<div class="dwd-messages-pop" id="wsp-dwd-messages" role="region" aria-label="Wetter-Meldungen"'+(open?'':' hidden')+'>'+messagesPanel(list,{radius})+'</div></div>';}
export function messagesPanel(list,{radius=RADIUS_DEFAULT}={}){
 const items=list.length?list.map(m=>'<li class="dwd-msg" data-kind="'+esc(m.kind)+'" data-event="'+esc(m.event)+'"><time>'+time(m.at)+'</time><span class="dwd-msg-icon" aria-hidden="true">'+(m.event==='end'?'○':'ϟ')+'</span><div><strong>'+esc(m.title)+'</strong><small>'+esc(m.detail)+'</small><em>'+KIND[m.kind]+' · '+esc(PROVIDERS[m.provider]||m.provider||'Quelle unbekannt')+' über WeatherRouter</em></div></li>').join(''):'<li class="dwd-msg-empty">Zurzeit keine Meldungen im Umkreis von '+clampRadius(radius)+' km.</li>';
 return '<section class="dwd-messages" data-dwd-messages-panel><header><span>Wetter-Meldungen</span><small>Beobachtungsraum '+clampRadius(radius)+' km · neueste oben</small></header><ol>'+items+'</ol></section>';
}
export const dwdMessagesCSS=`
.dwd-messages-button{box-sizing:border-box;display:grid;grid-template-columns:1fr auto auto;align-items:center;gap:6px;width:100%;margin:0 0 7px;padding:7px 10px;border:1px solid #bca16c;border-radius:8px;background:linear-gradient(180deg,#26394a,#0d1e30);color:#e1c68e;font:500 11px/1.35 system-ui;text-align:left;cursor:pointer}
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
.dwd-msg[data-event=end] .dwd-msg-icon{color:#89dcb0}
.dwd-msg strong{display:block;font:600 12px/1.35 system-ui;color:#eef1f5}
.dwd-msg small{display:block;font:400 11px/1.35 system-ui;color:#b9c9d7}
.dwd-msg em{display:block;margin-top:2px;font:italic 400 10px/1.3 system-ui;color:#8fa1b3}
.dwd-msg-empty{padding:10px 11px;font:400 11px/1.4 system-ui;color:#9fb0c0}
.dwd-messages-dd{position:relative;z-index:6}
.dwd-msg-chevron{width:15px;height:15px;object-fit:contain;transform:rotate(-90deg);transition:transform .24s}
.dwd-messages-button[aria-expanded=true]{border-color:#c9a765;border-bottom-left-radius:0;border-bottom-right-radius:0}
.dwd-messages-button[aria-expanded=true] .dwd-msg-chevron{transform:rotate(90deg)}
.dwd-messages-pop{position:absolute;left:0;right:0;top:calc(100% - 8px);padding:0}
.dwd-messages-pop[hidden]{display:none}
.dwd-messages-pop .dwd-messages{border:1px solid #c9a765;border-top:0;border-radius:0 0 8px 8px;background:linear-gradient(145deg,#26394b,#101c2a);box-shadow:0 10px 24px #0009}
.dwd-messages-pop .dwd-messages>header span{display:none}
.dwd-messages-pop .dwd-messages>header{padding:6px 11px}
@media (prefers-reduced-motion:reduce){.dwd-msg-chevron{transition:none}}
`;
