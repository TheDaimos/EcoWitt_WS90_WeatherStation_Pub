import {roleVisible} from './sensor-visibility.js?v=3.0.11';
/* Weather Station Premium — read-only system diagnostics, V2.1.0. */
const KEYS=['voltage','battery','signal_strength'];
const LABEL={voltage:'Kondensator',battery:'Batterie',signal_strength:'Empfang',availability:'Verfügbarkeit'};
const PERIOD=[['24h','24 Stunden'],['7d','7 Tage'],['month','Monat'],['year','Jahr']];
const COLOR={voltage:'#e8c780',battery:'#a4d6aa',signal_strength:'#9fcdf0'};
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const finite=v=>v!==null&&v!==undefined&&String(v).trim()!==''&&Number.isFinite(Number(v));
const number=v=>finite(v)?Number(v):NaN;
const format=(v,d=1)=>Number.isFinite(v)?v.toLocaleString('de-DE',{minimumFractionDigits:0,maximumFractionDigits:d}):'—';
const clamp=x=>Math.max(0,Math.min(1,x));
const positive=(x,fallback)=>finite(x)&&Number(x)>0?Number(x):fallback;
const bounds=(v,fallback=null)=>Array.isArray(v)&&v.length===2&&v.every(finite)&&+v[1]>+v[0]?[+v[0],+v[1]]:fallback;
const usable=s=>!!s&&!['unknown','unavailable',''].includes(s.state);
const voltage=(v,u)=>u==='V'?v:u==='mV'?v/1000:NaN;
export function solarEvidence(config,previous,lux,luxUnit,volts,now,explicit){
 const cfg=config&&typeof config==='object'?config:{};
 const on=positive(cfg.solar_lux_on,10000),off=Math.min(on,positive(cfg.solar_lux_off,5000));
 const windowMs=positive(cfg.solar_trend_minutes,5)*60000,delta=positive(cfg.solar_trend_delta_v,.02);
 const light=Number.isFinite(lux)&&lux>=0&&String(luxUnit).toLowerCase()==='lx';
 const bright=cfg.solar_indicator!==false&&light&&(previous?.bright?lux>=off:lux>=on);
 let samples=(previous?.samples||[]).filter(s=>s.t<=now&&s.t>=now-windowMs*2);
 // The oldest sample in the window is retained, no fake history before the first observation.
 if(!Number.isFinite(volts))samples=[];
 else if(!samples.length||now-samples.at(-1).t>=15000||samples.at(-1).v!==volts){samples.push({t:now,v:volts});}
 // Bound memory use even if noisy sensors update very frequently.
 if(samples.length>1024)samples=samples.slice(-1024);
 const base=[...samples].reverse().find(s=>s.t<=now-windowMs);
 const rising=!!base&&Number.isFinite(volts)&&volts-base.v>=delta-1e-9;
 const mode=cfg.solar_indicator===false?'hidden':explicit==='on'?'confirmed':bright&&rising&&explicit!=='off'?'likely':bright?'bright':'hidden';
 const note=mode==='confirmed'?'Solaraufladung bestätigt (Statusentität)':mode==='likely'?'Solaraufladung plausibel: hohe Helligkeit und steigende Kondensatorspannung':mode==='bright'?(explicit==='off'?'Hohe Helligkeit · Solar-Ladestatus aus':'Hohe Helligkeit · Solaraufladung möglich, nicht bestätigt'):explicit==='off'?'Solar-Ladestatus aus':light?'Kein Helligkeitsindiz für Solaraufladung':'Helligkeitsdaten fehlen oder Einheit nicht lx';
 return {bright,samples,mode,note,lux:light?lux:null,rising,explicit};
}
function snapshot(card,k){
 const state=card._state(k),unit=card._u(k),v=card._n(k),available=usable(state),cfg=card._config.diagnostics||{};
 let range=null;
 if(k==='voltage')range=bounds(cfg.voltage_range);
 if(k==='battery')range=unit==='%'?[0,100]:bounds(cfg.battery_range);
 if(k==='signal_strength')range=unit.toLowerCase()==='dbm'?bounds(cfg.signal_range,[-100,-40]):bounds(cfg.signal_range);
 const fraction=available&&Number.isFinite(v)&&range?clamp((v-range[0])/(range[1]-range[0])):null;
 const value=available?(Number.isFinite(v)?format(v,k==='signal_strength'?0:2)+(unit?' '+unit:''):String(state.state)):'—';
 let status=available?'Messwert verfügbar':'Nicht verfügbar';
 // Only user-provided thresholds have semantic meaning; the visual scale is not a health threshold.
 const warn=cfg.warning_below?.[k];
 const warning=available&&Number.isFinite(v)&&finite(warn)&&v<+warn;
 if(warning)status='Unter konfigurierter Warnschwelle';
 else if(available&&finite(warn)&&Number.isFinite(v))status='Oberhalb konfigurierter Warnschwelle';
 if(k==='battery'&&unit==='%'&&Number.isFinite(v)&&(v<0||v>100))status='Prozentwert außerhalb 0–100';
 return {k,state,unit,v,available,value,fraction,status,warning,range};
}
function dateText(value){const t=Date.parse(value);return Number.isFinite(t)?new Date(t).toLocaleString('de-DE'):'—';}
function sunMarkup(){return '<span class="diag-sun" aria-hidden="true"><svg viewBox="0 0 32 32" focusable="false"><defs><radialGradient id="diag-gold-sun"><stop offset="0" stop-color="#fffde2"/><stop offset=".43" stop-color="#ffe197"/><stop offset=".78" stop-color="#d9a24b"/><stop offset="1" stop-color="#805221"/></radialGradient><linearGradient id="diag-gold-ray" x2="1" y2="1"><stop stop-color="#fff0ad"/><stop offset=".5" stop-color="#a56d29"/><stop offset="1" stop-color="#f9dc91"/></linearGradient></defs><g stroke="url(#diag-gold-ray)" stroke-linecap="round" stroke-width="2.6">'+Array.from({length:8},(_,i)=>`<path d="M16 2V6" transform="rotate(${i*45} 16 16)"/>`).join('')+'</g><circle cx="16" cy="16" r="8" fill="url(#diag-gold-sun)" stroke="#f8d78b" stroke-width=".7"/><path d="M11 14Q13 10 18 11" fill="none" stroke="#fff9da" stroke-width="1" stroke-linecap="round"/></svg></span>';}
function indicator(k){return k==='signal_strength'?'<span class="diag-meter diag-signal" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span>':`<span class="diag-meter diag-${k}" aria-hidden="true"><i></i>${k==='voltage'?'<b>ϟ</b>':''}</span>`;}
export function diagnosticMarkup(card,asset){return `<div class="diag-header" data-diagnostic-header><button class="diag-gear" type="button" data-diag-gear title="Einstellungen" aria-label="Einstellungen"><img src="${asset('settings-gear')}" alt=""></button><span class="diag-separator" aria-hidden="true"></span><div class="diag-meters">${KEYS.filter(k=>card._id(k)).map(k=>`<button class="diag-button" data-diagnostic="${k}" type="button" aria-haspopup="dialog" title="${LABEL[k]}"><span class="diag-name">${LABEL[k]}${k==='voltage'?sunMarkup():''}</span><span class="diag-line">${indicator(k)}<span class="diag-value">—</span></span></button>`).join('')}</div><span class="diag-separator" aria-hidden="true"></span></div>`;}
export function updateDiagnostics(card){
 const root=card.shadowRoot,header=root.querySelector('[data-diagnostic-header]');if(!header)return;
 const cfg=card._config.diagnostics||{},hass=card._hass;
 const voltageId=card._id('voltage'),luxId=card._id('illuminance');
 const key=[voltageId,luxId,cfg.solar_charging_entity].join('|');
 if(card._solarEvidenceKey!==key){card._solarEvidence=null;card._solarEvidenceKey=key;}
 const explicit=hass?.states?.[cfg.solar_charging_entity]?.state;
 card._solarEvidence=solarEvidence(cfg,card._solarEvidence,card._n('illuminance'),card._u('illuminance'),voltage(card._n('voltage'),card._u('voltage')),Date.now(),explicit);
 const show=card._config.show_diagnostics!==false&&[...header.querySelectorAll('[data-diagnostic]')].some(b=>roleVisible(card,b.dataset.diagnostic));header.hidden=false;header.querySelector('.diag-meters').hidden=!show;for(const sep of header.querySelectorAll('.diag-separator'))sep.hidden=!show;
 const footer=root.querySelector('.foot');if(footer)footer.dataset.hasDiagnostics=String(show);
 for(const b of header.querySelectorAll('[data-diagnostic]')){
   const k=b.dataset.diagnostic,s=snapshot(card,k),sun=k==='voltage'?card._solarEvidence:null;
   b.dataset.available=String(s.available);b.dataset.warning=String(s.warning);b.dataset.scaled=String(s.fraction!==null);
   b.dataset.solar=sun?.mode||'hidden';b.style.setProperty('--diag-fill',String(s.fraction??0));
   b.style.setProperty('--diag-color',COLOR[k]);
   const v=b.querySelector('.diag-value');if(v.textContent!==s.value)v.textContent=s.value;
   if(k==='signal_strength')for(const [i,bar] of [...b.querySelectorAll('.diag-signal i')].entries())bar.dataset.lit=String(s.fraction!==null&&s.fraction>0&&i<Math.ceil(s.fraction*5));
   const title=`${LABEL[k]}: ${s.value} · ${s.status}${sun?' · '+sun.note+(sun.lux!==null?' ('+format(sun.lux,0)+' lx)':''):''} · Verlauf öffnen`;
   if(b.title!==title)b.title=title;if(b.getAttribute('aria-label')!==title)b.setAttribute('aria-label',title);
 }
 const avail=root.querySelector('.status-row > [data-status]');if(avail){avail.setAttribute('title','Verfügbarkeit aller konfigurierten Entitäten anzeigen');avail.setAttribute('aria-label',avail.textContent+' · Entitätsstatus öffnen');}
 const dlg=root.querySelector('.menu[data-diagnostic-dialog]');
 if(dlg?.open){const k=dlg.dataset.diagnosticDialog;if(k==='availability')refreshAvailability(card);else card._set('[data-diag-current]',currentContent(card,k));}
}
function currentContent(card,k){const s=snapshot(card,k),sun=k==='voltage'?card._solarEvidence:null;return `<div class="diag-current"><div><div class="label">Aktuell</div><strong style="color:${COLOR[k]}">${esc(s.value)}</strong></div><div><div class="label">Status</div><b>${esc(s.status)}</b></div></div><div class="hint">Letzte Aktualisierung: ${esc(dateText(s.state?.last_updated))}</div>${sun?`<div class="info-section diag-solar-info"><b>Solar / Licht</b><div>${esc(sun.note)}</div><div class="hint">${sun.lux!==null?format(sun.lux,0)+' lx · ':''}Lux und Spannungsanstieg sind Indizien, keine Bestätigung der Stromquelle. Ein Netz-/Batteriebetrieb wird nicht abgeleitet.</div></div>`:''}${s.range?`<div class="hint">Anzeigeskala: ${format(s.range[0],2)} bis ${format(s.range[1],2)} ${esc(s.unit)} (keine automatische Gesundheitsbewertung).</div>`:''}`;}
function availabilityContent(card){const entries=Object.keys(card._config.entities).filter(k=>card._id(k));return `<div class="hint">Momentaufnahme der HA-Entitäten. „Verfügbar“ bedeutet nicht zwingend aktuell; es gibt keine gemeinsame Recorder-Zeitreihe für diese Zählung.</div><div class="diag-entities">${entries.map(k=>{const s=card._state(k),id=card._id(k);return `<div class="diag-entity"><span class="diag-led" data-ok="${usable(s)}"></span><b class="diag-entity-title">${esc(s?.attributes?.friendly_name||LABEL[k]||k)}</b><button type="button" class="diag-copy" data-diag-copy="${esc(id)}" title="Entity-ID kopieren" aria-label="Entity-ID ${esc(id)} kopieren"><span>${esc(id)}</span><svg viewBox="0 0 20 20" aria-hidden="true"><rect x="6" y="6" width="10" height="11" rx="1.5"/><path d="M4 13H3V3h10v1"/></svg><span class="diag-copy-feedback" aria-live="polite"></span></button><small class="diag-updated"><span class="diag-updated-prefix">Aktualisiert: </span>${esc(dateText(s?.last_updated))}</small><span class="diag-entity-status">${usable(s)?'Verfügbar':'Nicht verfügbar'}</span></div>`;}).join('')}</div>`;}
function refreshAvailability(card){const slot=card.shadowRoot.querySelector('[data-diag-content]');if(!slot)return;const html=availabilityContent(card);if(slot._wspAvailability===html)return;const t=document.createElement('template');t.innerHTML=html;const oldRows=[...slot.querySelectorAll('.diag-entity')],newRows=[...t.content.querySelectorAll('.diag-entity')];if(oldRows.length===newRows.length&&oldRows.every((r,i)=>r.querySelector('[data-diag-copy]').dataset.diagCopy===newRows[i].querySelector('[data-diag-copy]').dataset.diagCopy)){for(const [i,row] of oldRows.entries()){const fresh=newRows[i];for(const sel of ['.diag-entity-title','.diag-updated','.diag-entity-status']){const el=row.querySelector(sel),src=fresh.querySelector(sel);if(el.innerHTML!==src.innerHTML)el.innerHTML=src.innerHTML;}row.querySelector('.diag-led').dataset.ok=fresh.querySelector('.diag-led').dataset.ok;}}else slot.innerHTML=html;slot._wspAvailability=html;}
export async function copyDiagnostic(card,b){const id=b.dataset.diagCopy;if(!id)return;let ok=false;try{if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(id);ok=true;}}catch{}if(!ok){const t=document.createElement('textarea');t.value=id;t.style.cssText='position:fixed;left:0;top:0;opacity:0;pointer-events:none';b.closest('.menubox').append(t);t.select();try{ok=document.execCommand('copy');}catch{}t.remove();b.focus({preventScroll:true});}const target=[...card.shadowRoot.querySelectorAll('[data-diag-copy]')].find(x=>x.dataset.diagCopy===id);if(!target)return;target.dataset.copyState=ok?'ok':'error';target.querySelector('.diag-copy-feedback').textContent=ok?'Kopiert':'Kopieren fehlgeschlagen';clearTimeout(target._copyTimer);target._copyTimer=setTimeout(()=>{delete target.dataset.copyState;target.querySelector('.diag-copy-feedback').textContent='';},1600);}
function historyContent(h,k,unit){
 if(!h?.has)return `<div class="hint">${esc(h?.reason||'Keine numerischen Verlaufsdaten im gewählten Zeitraum.')}</div>`;
 const points=h.values||[],valid=points.filter(p=>Number.isFinite(p.v)),nums=valid.map(p=>p.v);if(!nums.length)return '<div class="hint">Keine numerischen Verlaufsdaten.</div>';
 const low=Math.min(...nums,Number.isFinite(h.min)?h.min:Infinity),high=Math.max(...nums,Number.isFinite(h.max)?h.max:-Infinity),padding=high===low?Math.max(.05,Math.abs(high)*.02):(high-low)*.08;
 const lo=low-padding,hi=high+padding,W=460,H=164,L=48,R=449,T=9,B=139;
 const x=i=>L+(R-L)*(points.length===1?.5:i/Math.max(1,points.length-1)),y=v=>B-(B-T)*(v-lo)/(hi-lo);
 let runs=[],run=[];points.forEach((p,i)=>{if(Number.isFinite(p.v))run.push([x(i),y(p.v)]);else if(run.length){runs.push(run);run=[];}});if(run.length)runs.push(run);
 const grid=[0,.5,1].map(f=>`<line x1="${L}" x2="${R}" y1="${B-f*(B-T)}" y2="${B-f*(B-T)}" stroke="#8da8c3" stroke-opacity=".22" stroke-dasharray="3 4"/><text x="3" y="${B-f*(B-T)+3}" fill="#b4c6d9" font-size="10">${format(lo+f*(hi-lo),2)}</text>`).join('');
 const stamp=t=>Number.isFinite(t)?new Intl.DateTimeFormat('de-DE',{timeZone:h.tz||'UTC',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}).format(t):'—';
 const curves=runs.map(r=>r.length===1?`<circle cx="${r[0][0]}" cy="${r[0][1]}" r="3" fill="${COLOR[k]}"/>`:`<polyline points="${r.map(p=>p.join(',')).join(' ')}" fill="none" stroke="${COLOR[k]}" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/>`).join('');
 const stat=(l,v)=>`<div><span class="label">${l}</span><b>${format(v,2)} ${esc(unit)}</b></div>`;
 return `<div class="diag-history-stats">${stat('Minimum',h.min)}${stat('Maximum',h.max)}${stat('Durchschnitt',h.mean)}</div><svg class="diag-history-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${LABEL[k]} im gewählten Zeitraum">${grid}${curves}<text x="${L}" y="156" font-size="10" fill="#b4c6d9">${esc(stamp(h.start))}</text><text x="${R}" y="156" text-anchor="end" font-size="10" fill="#b4c6d9">${esc(stamp(h.end))}</text></svg><div class="hint">${esc(h.source||'HA Recorder')} · Abdeckung ${format(h.coverage*100,0)} %${h.approx?' · aggregiert':''}</div>`;
}
export async function diagnosticPeriod(card,k,p,fetchHistory){
 const m=card.shadowRoot.querySelector('.menu');if(!m?.open||m.dataset.diagnosticDialog!==k||!PERIOD.some(x=>x[0]===p))return;
 const token=card._diagnosticToken=(card._diagnosticToken||0)+1;
 for(const b of m.querySelectorAll('[data-diag-period]')){const active=b.dataset.diagPeriod===p;b.classList.toggle('active',active);b.setAttribute('aria-pressed',String(active));}
 const slot=m.querySelector('[data-diag-history]');slot.innerHTML='<div class="hint" role="status">Verlauf wird geladen …</div>';
 let html;try{const id=card._id(k);const h=id?await fetchHistory(card._hass,id,p):null;html=historyContent(h,k,card._u(k));}catch{html='<div class="hint">Recorder-Verlauf konnte nicht geladen werden. Berechtigung und Aufzeichnung der Entität prüfen.</div>';}
 if(m.open&&m.dataset.diagnosticDialog===k&&card._diagnosticToken===token&&slot.isConnected)slot.innerHTML=html;
}
export function openDiagnostic(card,k,fetchHistory,asset){
 if(k!=='availability'&&(!KEYS.includes(k)||!card._id(k)))return;
 const m=card.shadowRoot.querySelector('.menu');delete m.dataset.rainDialog;delete m.dataset.instrumentDialog;m.dataset.diagnosticDialog=k;m.hidden=false;m.setAttribute('aria-label',LABEL[k]+' · Systemdiagnose');
 const head=`<div class="menutitle"><span>${LABEL[k]} · Systemdiagnose</span><button data-close-menu aria-label="Schließen"><img class="premium-close-icon" src="${asset('close-premium')}" alt=""></button></div>`;
 m.querySelector('.menubox').innerHTML=head+(k==='availability'?`<div data-diag-content>${availabilityContent(card)}</div>`:`<div data-diag-current>${currentContent(card,k)}</div><div class="diag-periods">${PERIOD.map(([v,l])=>`<button class="choice" data-diag-period="${v}" aria-pressed="false">${l}</button>`).join('')}</div><div data-diag-history aria-live="polite"></div><button class="choice" data-info-entity="${k}">HA-Entitätsdetails öffnen ›</button>`);
 if(k==='availability')m.querySelector('[data-diag-content]')._wspAvailability=availabilityContent(card);if(!m.open)m.showModal();if(k!=='availability')diagnosticPeriod(card,k,'24h',fetchHistory);
}
export const diagnosticCSS=`
[data-system-controls] .diag-meters[hidden],[data-system-controls] .diag-separator[hidden]{display:none!important}

.diag-header{display:none!important}.diag-header:not([hidden]){display:flex!important;align-items:center;justify-content:flex-end;gap:8px;min-width:0;flex-wrap:nowrap;white-space:nowrap}
.effect-controls>.status{display:none}
.status-row{grid-column:1/-1;display:flex;flex-direction:column;align-items:flex-end;justify-content:flex-end;gap:4px;min-width:0}.status-row>.effect-state{flex:0 0 auto;min-width:0;width:100%;text-align:right}.status-row>.status{margin:0;white-space:nowrap;cursor:pointer;color:#a8c9b4;border:0;background:none;min-height:25px;padding:2px;box-shadow:none;text-transform:none;letter-spacing:0;font-size:10px;width:auto;height:auto;max-height:none;flex:none}.status-row>.status:before,.status-row>.status:after{display:none}
.status-row{flex-direction:row;align-items:center;gap:8px;flex-wrap:nowrap;justify-content:flex-end;min-width:0}.status-row>.effect-state{flex:1 1 auto;min-width:120px;text-align:right}.effect-controls{width:min(760px,100%);flex:0 1 min(760px,100%)}
.foot[data-has-diagnostics=true]{position:relative;margin:0;height:12px;min-height:0;display:block}.foot[data-has-diagnostics=true]>[data-diagnostics]{display:none}.foot[data-has-diagnostics=true]>span:last-child{position:absolute;bottom:0;right:3px;font-size:8px;line-height:9px;z-index:8;opacity:.72;pointer-events:none}

.effect-controls .diag-button{width:auto;height:auto;min-height:30px;max-height:none;padding:2px 4px;border:0;border-radius:4px;background:none;box-shadow:none;text-shadow:none;text-transform:none;letter-spacing:0;display:grid;gap:3px;text-align:left;color:#cbd8e6;flex:none;white-space:nowrap}.effect-controls .diag-button:before,.effect-controls .diag-button:after{display:none}.effect-controls .diag-button:hover{filter:brightness(1.22)}
.diag-name{display:flex;gap:2px;align-items:center;height:11px;white-space:nowrap;font-size:9px;line-height:11px;font-weight:600}.diag-line{display:flex;align-items:center;gap:4px}.diag-value{font-size:10px;font-weight:650;font-variant-numeric:tabular-nums;white-space:nowrap}.diag-meter{display:block;position:relative;flex:none;width:29px;height:12px;border:1px solid #b0b8c0;border-radius:3px;background:linear-gradient(180deg,#e1e6e9 0%,#6a747d 16%,#202831 24%,#07111b 70%,#66717a 84%,#d1d8dd 100%);box-shadow:0 1px 3px #000b,inset 0 0 0 1px #0006;isolation:isolate}.diag-meter>i{position:absolute;left:2px;top:2px;bottom:2px;width:calc((100% - 4px)*var(--diag-fill,0));border-radius:1px;background:linear-gradient(180deg,#ffffffb8 0%,var(--diag-color) 25%,#101b2370 58%,var(--diag-color) 86%);box-shadow:inset 0 1px 1px #fff5,0 0 3px var(--diag-color);max-width:calc(100% - 4px)}
.diag-meter.diag-battery:after{content:'';position:absolute;right:-4px;top:3px;width:3px;height:5px;border-radius:0 2px 2px 0;background:linear-gradient(#edf2f7,#6f7d88,#b7c3ca)}.diag-battery{margin-right:3px}.diag-voltage>b{position:absolute;inset:0;text-align:center;line-height:10px;color:#ffe1a0;font-size:11px;text-shadow:0 1px 2px #000}.diag-voltage{border-color:#d5b879;background:linear-gradient(180deg,#fff1bc,#806139 18%,#241c16 26%,#101720 72%,#806139 87%,#edd5a2)}
.diag-meter.diag-signal{display:flex;align-items:flex-end;gap:2px;width:28px;height:13px;border:0;background:none;box-shadow:none}.diag-signal>i{position:static;width:4px;max-width:none;height:var(--bar-height);border:1px solid #788b9a;border-radius:1px;background:linear-gradient(90deg,#26394a,#576877 45%,#152331 95%);box-shadow:0 1px 2px #0008}.diag-signal>i:nth-child(1){--bar-height:4px}.diag-signal>i:nth-child(2){--bar-height:6px}.diag-signal>i:nth-child(3){--bar-height:8px}.diag-signal>i:nth-child(4){--bar-height:10px}.diag-signal>i:nth-child(5){--bar-height:13px}.diag-signal>i[data-lit=true]{background:linear-gradient(90deg,#365a74,#c3e6fb 40%,#5f9ac6 77%,#25425e);border-color:#bad9ef;box-shadow:0 0 4px #80c4f955}
.diag-button[data-scaled=false] .diag-meter:not(.diag-signal)>i{display:none}.diag-button[data-scaled=false] .diag-meter:not(.diag-signal){background:repeating-linear-gradient(135deg,#455361 0px,#455361 2px,#24313b 2px,#24313b 4px);border-color:#b9b8ad}.diag-button[data-scaled=false] .diag-voltage{border-color:#d5b879}.diag-button[data-available=false]{opacity:.55}.diag-button[data-warning=true] .diag-value{color:#ffb47d}.diag-button[data-warning=true] .diag-meter{border-color:#e89b62}.diag-sun{display:inline-flex;width:18px;height:18px;position:relative;opacity:0;pointer-events:none;align-items:center;justify-content:center}.diag-sun svg{width:100%;height:100%;filter:drop-shadow(0 1px 2px #0009)}.diag-button[data-solar=bright] .diag-sun,.diag-button[data-solar=likely] .diag-sun,.diag-button[data-solar=confirmed] .diag-sun{opacity:1}.diag-button[data-solar=likely] .diag-sun svg,.diag-button[data-solar=confirmed] .diag-sun svg{filter:drop-shadow(0 0 4px #ffc14c) drop-shadow(0 0 6px #f8b32e77)}
@container station (min-width:1000px){.effect-controls{width:min(840px,72%);flex:0 1 min(840px,72%)}.status-row>.effect-state{flex:1 1 150px;width:auto;text-align:left}.status-row{flex-wrap:nowrap}}
@container station (max-width:760px){header{flex-wrap:wrap}.effect-controls{width:100%;flex:1 0 100%}.status-row{gap:4px;justify-content:flex-end;flex-wrap:wrap}.status-row>.effect-state{flex:1 0 100%;width:100%;text-align:right}.diag-header:not([hidden]){gap:5px}.diag-button .diag-name{font-size:9px}.diag-button .diag-value{font-size:9px}.diag-meters{gap:5px;flex-wrap:wrap}}
@container station (max-width:390px){.diag-header:not([hidden]){flex:1 1 100%;justify-content:flex-end}.status-row>.status{min-height:16px}.foot[data-has-diagnostics=true]{height:10px}.diag-meters{gap:2px}.diag-separator{height:39px;flex-basis:3px}}
.menu[data-diagnostic-dialog] .menubox{width:min(570px,100%);border:3px solid transparent;background:linear-gradient(145deg,#283a4b,#101923 75%) padding-box,linear-gradient(130deg,#dbe4eb,#555e66 18%,#252b33 38%,#e0e5e8 51%,#59616b 72%,#c0c8d0) border-box;gap:10px;padding:14px}.diag-current{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin:6px 0}.diag-current strong{font-size:28px;font-weight:600}.diag-current b{font-size:13px}.diag-current .label{margin-bottom:3px}.diag-solar-info{margin-top:8px}.diag-periods{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:5px}.diag-periods .choice{text-align:center;font-size:12px;padding:8px 2px;min-height:38px;white-space:nowrap}.diag-history-stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:7px}.diag-history-stats>div{display:grid;gap:3px}.diag-history-stats b{font-size:13px}.diag-history-svg{display:block;width:100%;height:auto;margin:8px 0 3px}.diag-entities{display:grid;gap:6px;margin-top:8px}.diag-entity{display:grid;grid-template-columns:9px minmax(0,1fr) auto;gap:7px;align-items:start;padding:7px 0;border-bottom:1px solid #8799aa33;font-size:11px}.diag-entity b,.diag-entity small{display:block;overflow-wrap:anywhere}.diag-entity small{color:#adbdcc;font-size:10px;margin-top:2px}.diag-led{width:7px;height:7px;border-radius:50%;background:#c78661;margin-top:4px}.diag-led[data-ok=true]{background:#83bd96;box-shadow:0 0 5px #83bd9655}

.shell[data-preset=one_pager] .foot[data-has-diagnostics=true]{height:0}.shell[data-preset=one_pager] .foot[data-has-diagnostics=true]>span:last-child{bottom:-9px}
.diag-meters{display:flex;align-items:center;gap:9px;min-width:0;flex-wrap:nowrap;justify-content:flex-end}
.effect-controls .diag-gear{width:42px;height:42px;min-width:42px;min-height:42px;max-height:none;flex:none;padding:1px;border:0;background:none;box-shadow:none;display:grid;place-items:center;transition:filter .15s,transform .15s}.effect-controls .diag-gear::before,.effect-controls .diag-gear::after{display:none}.diag-gear img{display:block;width:100%;height:100%;object-fit:contain;filter:drop-shadow(0 2px 3px #0008)}.effect-controls .diag-gear:hover{filter:drop-shadow(0 0 5px #f4c36888) brightness(1.13)}.effect-controls .diag-gear:active{transform:scale(.91);filter:brightness(1.3)}
.diag-separator{flex:0 0 5px;height:48px;display:block;position:relative;pointer-events:none;background:linear-gradient(180deg,transparent 0%,#8095a22b 14%,#c9d4df99 35%,#f0f5ffdf 50%,#c9d4df99 65%,#8095a22b 86%,transparent 100%);clip-path:polygon(50% 0,68% 23%,85% 50%,68% 77%,50% 100%,32% 77%,15% 50%,32% 23%)}
.menu[data-diagnostic-dialog=availability] .menubox{width:min(1050px,100%);container:diagnosis / inline-size}.menu[data-diagnostic-dialog=availability] .menutitle{background:#20303f}
.diag-entity{grid-template-columns:9px minmax(0,1fr) auto;grid-template-areas:'led name status' '. entity entity' '. updated updated';align-items:center;gap:4px 8px;padding:8px 0}.diag-entity-title{grid-area:name;min-width:0}.diag-entity .diag-led{grid-area:led;align-self:start;margin-top:5px}.diag-entity-status{grid-area:status;text-align:right;white-space:nowrap}.diag-updated{grid-area:updated;min-width:0}.diag-entity .diag-copy{grid-area:entity;min-width:0;display:flex;gap:5px;align-items:center;justify-content:flex-start;text-align:left;position:relative;padding:3px 4px;margin:0;border:1px solid transparent;border-radius:4px;background:none;color:#b8c8d8;font:inherit;box-shadow:none;overflow:visible;white-space:normal;overflow-wrap:anywhere;min-height:25px}.diag-copy svg{width:13px;height:13px;flex:none;fill:none;stroke:#dac292;stroke-width:1.4}.diag-copy:hover,.diag-copy:focus-visible{background:#7f9bb51a;border-color:#aabed13b}.diag-copy[data-copy-state=ok]{color:#a7e6b6;background:#4d9d6330;border-color:#83c798;box-shadow:0 0 8px #83c79844}.diag-copy[data-copy-state=error]{color:#f5b88e;border-color:#d39770}.diag-copy-feedback{position:absolute;z-index:3;right:0;top:-19px;background:#11251c;color:#b8f1c7;border-radius:4px;padding:2px 5px;font-size:10px;white-space:nowrap;pointer-events:none}.diag-copy-feedback:empty{display:none}.diag-copy[data-copy-state=error] .diag-copy-feedback{background:#38241e;color:#ffd2b8}
@container diagnosis (min-width:570px){.diag-entity{grid-template-columns:9px minmax(95px,1fr) minmax(165px,1.8fr) minmax(120px,1.1fr) 90px;grid-template-areas:'led name entity updated status';gap:9px;align-items:center;padding:3px 0}.diag-entity .diag-copy{min-height:23px;padding:2px 4px}.diag-entity .diag-led{align-self:center;margin:0}.diag-updated-prefix{display:none}.diag-entity small{margin:0}}
@container diagnosis (min-width:805px){.diag-entity{grid-template-columns:9px minmax(120px,1fr) minmax(200px,1.7fr) minmax(215px,1.2fr) 100px;gap:14px}.diag-updated-prefix{display:inline}}
@container station (max-width:390px){.effect-controls .diag-gear{width:34px;height:34px;min-width:34px;min-height:34px}.diag-separator{height:39px;flex-basis:3px}.diag-meters{gap:1px}.diag-header:not([hidden]){gap:3px}.diag-header>.diag-separator:last-child{display:none}}
@media(prefers-reduced-motion:reduce){.effect-controls .diag-gear{transition:none}}
`;
