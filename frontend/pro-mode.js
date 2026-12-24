/* DWD-006 · PRO mode state (Weather Station Premium).
   PRO is a status mark, no edition: active only while a compatible, ready WeatherRouter
   offers at least one capability WSP actually uses for DWD. Derived from the existing
   router session only (no request, no timer). Switching off is debounced against short
   transport losses; an absent, disabled or incompatible router ends PRO at once. */
import {routerCapabilityState,dwdReferenceFields} from './pro-diagnostics.js?v=3.8.57';
import {VIEWS} from './views.js?v=3.8.57';

export const PRO_HOLD_MS=90000;
export const PRO_CAPABILITIES=Object.freeze([...dwdReferenceFields.map(f=>f.id),'weather.warning.official',
 'weather.observation.road_surface_condition','weather.observation.road_surface_temperature','weather.road_observation.temperature']);
const ABSENT=new Set(['not_installed','not_detected','disabled','incompatible']);
const states=new WeakMap();

export function proState(c,now=Date.now()){
 const r=routerCapabilityState(c),usable=r.ids.filter(id=>PRO_CAPABILITIES.includes(id));
 const s=states.get(c)||{active:false,since:null,lostAt:null};
 let reason;
 if(r.status==='ready'&&usable.length){s.active=true;s.since??=now;s.lostAt=null;reason='ready';}
 else if(ABSENT.has(r.status)){s.active=false;s.since=null;s.lostAt=null;reason=r.status;}
 else if(s.active){s.lostAt??=now;if(now-s.lostAt>=PRO_HOLD_MS){s.active=false;s.since=null;s.lostAt=null;reason='lost';}else reason='holding';}
 else reason=r.status==='ready'?'no_usable_capability':r.status;
 states.set(c,s);
 return {active:s.active,reason,usable_count:s.active||reason==='holding'?usable.length:0,since:s.since};
}

/* DWD-006 S3 · stamp and DWD/Standard switch (design accepted by Christian Köhler 2026-12-19).
   Both start hidden; paintPro only toggles visibility and moves the existing status button into a
   pair container while PRO is active, so the normal header and drawer stay exactly as in 3.8.57. */
/* Stempelgrafik: Christian Köhlers PRO-Stempel aus GewitterRadar (gewitterradar-pro-wordmark-v1.png, GR 183c8fd1),
   bewusst mit den Lücken des Originals freigestellt (Wunsch Christian 19.12.2026). */
export const proStampMarkup=asset=>'<button type="button" class="wsp-pro-stamp" data-pro-stamp hidden title="WeatherRouter PRO · Status anzeigen" aria-label="PRO-Modus aktiv · Status anzeigen"><img src="'+asset('wsp-pro-stamp')+'" alt="PRO" width="330" height="233" draggable="false"></button><span class="wsp-pro-by" data-pro-by hidden>powered by · <i>WeatherRouter</i></span>';
export const proSwitchMarkup=()=>'<span class="dwd-mode-switch" data-dwd-switch role="group" aria-label="Ansicht DWD oder Standard" hidden><button type="button" data-dwd-mode="dwd" aria-pressed="false">DWD</button><button type="button" data-dwd-mode="standard" aria-pressed="false">Standard</button></span>';
export function counterpart(choice){if(typeof choice!=='string')return null;const base=choice.endsWith('_dwd')?choice.slice(0,-4):choice;return Object.hasOwn(VIEWS,base)?{base,dwd:base+'_dwd',isDwd:choice.endsWith('_dwd')}:null;}
export function paintPro(c,now=Date.now()){
 const r=c.shadowRoot;if(!r)return null;const p=proState(c,now),stamp=r.querySelector('[data-pro-stamp]'),row0=r.querySelector('.system-drawer .status-row');let sw=r.querySelector('[data-dwd-switch]');if(!sw&&row0){row0.insertAdjacentHTML('beforeend',proSwitchMarkup());sw=row0.lastElementChild;}const row=r.querySelector('.system-drawer .status-row'),status=row?.querySelector('[data-status]');
 autoSwap(c,p);
 if(stamp)stamp.hidden=!p.active;const by=r.querySelector('[data-pro-by]');if(by)by.hidden=!p.active;
 const pair=row?.querySelector('.dwd-status-pair'),cp=p.active?counterpart(c._viewChoice):null;
 if(sw&&status&&row){
  if(cp){if(!pair){const n=document.createElement('span');n.className='dwd-status-pair';status.before(n);n.append(sw,status);}sw.hidden=false;for(const b of sw.querySelectorAll('[data-dwd-mode]'))b.setAttribute('aria-pressed',String((b.dataset.dwdMode==='dwd')===cp.isDwd));}
  else{sw.hidden=true;if(pair){pair.before(status);pair.after(sw);pair.remove();}}
 }
 return p;
}
export function proClick(c,e){
 const t=e.target;if(t.closest?.('[data-pro-stamp]'))return 'stamp';
 const b=t.closest?.('[data-dwd-mode]');if(!b)return null;const cp=counterpart(c._viewChoice);if(!cp)return 'switch';
 const want=b.dataset.dwdMode==='dwd'?cp.dwd:cp.base;setModePref(cp.base,b.dataset.dwdMode==='dwd'?'dwd':'standard');if(want!==c._viewChoice)c._setPreset(want);paintPro(c);return 'switch';
}
export const proCSS=`
/* One compact visual mark, with independent About and PRO interactions. */
.wsp-brand-signature{position:relative;display:block;width:100%;max-width:214px;min-width:0}
.shell>header>.aie-brand.wsp-brand-lockup>.wsp-brand-signature:has(>.wsp-pro-stamp:not([hidden])){max-width:260px}
.shell>header>.aie-brand.wsp-brand-lockup>.wsp-brand-signature:has(>.wsp-pro-stamp:not([hidden]))>.brand.wsp-brand-stack{width:82%;padding:0;gap:0;display:block}
.wsp-pro-stamp{position:absolute;z-index:2;right:0;top:-3px;display:grid;place-items:start center;width:31.5%;max-width:82px;min-width:44px;min-height:44px;cursor:pointer;background:none;border:0;padding:0;font:inherit}
.wsp-pro-stamp[hidden],.wsp-pro-by[hidden]{display:none}
.wsp-pro-stamp img{display:block;width:100%;max-width:82px;height:auto;filter:drop-shadow(0 1px 1px #0006)}
.wsp-pro-stamp:focus-visible{outline:2px solid #e9cf96;outline-offset:1px;border-radius:4px}
.wsp-pro-by{display:block;position:relative;margin:0;text-align:center;white-space:nowrap;font:italic 10px/1.3 Georgia,serif;color:#c9cfd9}
.wsp-pro-by i{font-style:normal;color:#e5ca95}
/* „powered by · WeatherRouter“ mittig unter dem Weather-Station-Logo (82 % Breite), nicht unter Logo + Stempel. */
.wsp-brand-signature:has(>.wsp-pro-stamp:not([hidden]))>.wsp-pro-by{width:82%}
.shell>header>.aie-brand.wsp-brand-lockup:has(.wsp-pro-stamp:not([hidden]))>.wsp-silvester-ornament{width:82%;max-width:213.2px}
@container station (min-width:760px){.shell>header:has(.wsp-brand-signature>.wsp-pro-stamp:not([hidden])){grid-template-columns:minmax(0,260px) minmax(0,1fr) auto}.shell>header:has(.wsp-brand-signature>.wsp-pro-stamp:not([hidden])):has(.aie-center[hidden]){grid-template-columns:minmax(0,1fr) auto}}
@container station (max-width:600px){.wsp-pro-by{font-size:8px}}
.dwd-status-pair{display:flex;align-items:center;gap:6px;flex:0 0 auto;margin-left:auto}
.dwd-mode-switch{display:inline-flex;align-items:center;gap:2px;padding:2px;border-radius:999px;background:#0d0f14cc;box-shadow:inset 0 0 0 1px #c8ccd455}
.dwd-mode-switch[hidden]{display:none}
.dwd-mode-switch button{all:unset;cursor:pointer;padding:4px 9px;border-radius:999px;font-size:10.5px;font-weight:600;letter-spacing:.08em;text-transform:uppercase;color:#c9cfd9;line-height:1.2}
@container station (min-width:760px){.system-drawer .status-row:has(.dwd-status-pair){flex-wrap:nowrap;justify-content:space-between}.dwd-status-pair{gap:5px}.dwd-mode-switch button{padding:3px 7px;font-size:9.5px;letter-spacing:.05em}}
.dwd-mode-switch button[aria-pressed="true"]{color:#1b140a;background:linear-gradient(180deg,#fff1ce,#e5ca95 45%,#b08a4f);box-shadow:0 1px 2px #0008}
`;

/* DWD-006 S4 · view swap (ENTSCHEIDUNGEN §6.3). Only on transitions, never on every paint:
   PRO starts → a standard view becomes its DWD counterpart unless "Standard" was chosen for it;
   WeatherRouter gone (absent, disabled, incompatible or lost after the hold) → a DWD view falls
   back to its standard counterpart. The per-view choice lives in browser storage (light, per viewer). */
const PREF_KEY='wsp.dwd.mode.v1',UNRESOLVED=new Set(['not_checked','checking','holding']);
function prefs(){try{const v=JSON.parse(globalThis.localStorage?.getItem(PREF_KEY)||'{}');return v&&typeof v==='object'?v:{};}catch{return {};}}
export function modePref(base){return prefs()[base]==='standard'?'standard':'dwd';}
export function setModePref(base,mode){try{const v=prefs();if(mode==='standard')v[base]='standard';else delete v[base];globalThis.localStorage?.setItem(PREF_KEY,JSON.stringify(v));}catch{}}
export function autoSwap(c,p){
 if(UNRESOLVED.has(p.reason))return null;
 const cp=counterpart(c._viewChoice);if(!cp||typeof c._setPreset!=='function')return null;
 const was=c._proWas;c._proWas=p.active;if(was===p.active)return null;
 if(p.active&&!cp.isDwd&&modePref(cp.base)==='dwd'){c._setPreset(cp.dwd);return cp.dwd;}
 if(!p.active&&cp.isDwd){c._setPreset(cp.base);return cp.base;}
 return null;
}

/* DWD-006 · Menüfilterung (ENTSCHEIDUNGEN §6.3): im PRO-Modus nur die DWD-Ansichten samt Übersicht und
   Straßenwetter, sonst nur die Standardansichten. Die gewählte Ansicht bleibt immer sichtbar. */
export function menuViewChoices(choices,proActive,current){
 const keep=([id])=>id===current||(proActive?id.endsWith('_dwd'):!id.endsWith('_dwd'));
 return {family:proActive?'Weather Station · DWD':'Weather Station',choices:choices.filter(keep),dwdExtras:!!proActive};
}
