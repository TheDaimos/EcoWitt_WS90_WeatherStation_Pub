/* Local menu preferences and presentation of the existing sourceStatus contract. */
import {SOURCE_SPECS,SOURCE_STATES,sourceStatus} from './configuration-model.js?v=3.0.11';
export const sensorContext=c=>c._ccNativeWizard||c._ccWizard?'wizard':'sources';
const legacyKey=c=>{const v=c._yamlConfig||c._config;return 'wsp.sensor-ui:'+JSON.stringify([c._hass?.user?.id||'local',v.storage_key||v.title||'Wetterstation',v.entities?.temperature||'']);};
export function localCardIdentity(c){const v=c._yamlConfig||c._config,user=c._hass?.user?.id||'local';if(v.storage_key)return [user,'key',v.storage_key];let path=c._localCardPath;if(!path){const parts=[];for(let n=c;n&&n!==document.documentElement;n=n.parentElement||n.getRootNode()?.host){parts.push(n.localName+':'+(n.parentElement?[...n.parentElement.children].filter(x=>x.localName===n.localName).indexOf(n):0));}path=location.pathname+'|'+parts.reverse().join('/');if(c.isConnected)c._localCardPath=path;}return [user,v.title||'Wetterstation',path];}
const key=c=>'wsp.sensor-ui:v307:'+JSON.stringify(localCardIdentity(c));
const runtimePreferences=new WeakMap();
function preferences(c){const id=key(c);let memory=runtimePreferences.get(c);if(!memory){memory=new Map();runtimePreferences.set(c,memory);}if(!memory.has(id)){let p={};try{p=JSON.parse(localStorage.getItem(id)??localStorage.getItem(legacyKey(c)))||{};}catch{}memory.set(id,p&&typeof p==='object'&&!Array.isArray(p)?p:{});}return memory.get(id);}
export function groupOpen(c,id,fallback=false){return preferences(c)[sensorContext(c)]?.[id]??fallback;}
export function bindSensorGroups(c,root){
 for(const d of root.querySelectorAll('details[data-cc-group]')){
  if(d._sensorBound)continue;d._sensorBound=true;
  d.addEventListener('click',e=>{if(e.defaultPrevented||!e.target.closest('summary'))return;const p=preferences(c),context=sensorContext(c);p[context]={...p[context],[d.dataset.ccGroup]:!d.open};try{localStorage.setItem(key(c),JSON.stringify(p));}catch{}});
 }
}
export function captureSensorView(c,role){
 const root=c.shadowRoot,context=sensorContext(c),row=role?root.querySelector('[data-cc-source="'+role+'"],[data-me-row="'+role+'"]'):root.activeElement?.closest('[data-cc-source],[data-me-row]');
 const containers=[...root.querySelectorAll('.menubox,[data-cc-root],.cc-content')];
 const state={role:role||row?.dataset.ccSource||row?.dataset.meRow,focus:root.activeElement?.className,scroll:containers.map(e=>({selector:e.matches('.menubox')?'.menubox':e.matches('.cc-content')?'.cc-content':'[data-cc-root]',top:e.scrollTop,offset:row?row.getBoundingClientRect().top-e.getBoundingClientRect().top:null}))};
 c._sensorViews??={};c._sensorViews[context]=state;return state;
}
export function restoreSensorView(c,state=c._sensorViews?.[sensorContext(c)]){
 if(!state)return;requestAnimationFrame(()=>{if(c._ccPicker||c._ccHelpState)return;const root=c.shadowRoot,row=state.role?root.querySelector('[data-cc-source="'+state.role+'"],[data-me-row="'+state.role+'"]'):null;
  for(const s of state.scroll){const el=root.querySelector(s.selector);if(!el)continue;el.scrollTop=s.top;if(row&&s.offset!==null&&el.scrollHeight>el.clientHeight)el.scrollTop+=row.getBoundingClientRect().top-el.getBoundingClientRect().top-s.offset;}
  const action=state.focus?.includes('cc-info')?row?.querySelector('[data-cc-info]'):row?.querySelector('.cc-gear,.me-edit')||row?.querySelector('button');action?.focus({preventScroll:true});
 });
}
export function sourceReady(c,v,k){const h=c._rawHass||c._hass,s=sourceStatus(v.sources[k],SOURCE_SPECS[k],h);if(s.status==='computed'&&k==='indoor_dew_point'){const t=sourceStatus(v.sources.indoor_temperature,SOURCE_SPECS.indoor_temperature,h),rh=sourceStatus(v.sources.indoor_humidity,SOURCE_SPECS.indoor_humidity,h);return t.status==='ready'&&rh.status==='ready'&&t.value>=-45&&t.value<=60&&rh.value>0;}if(s.status==='computed'&&k==='dew_point'){const t=sourceStatus(v.sources.temperature,SOURCE_SPECS.temperature,h),rh=sourceStatus(v.sources.humidity,SOURCE_SPECS.humidity,h);return t.status==='ready'&&rh.status==='ready'&&t.value>=-45&&t.value<=60&&rh.value>0;}if(s.status==='computed'&&k==='sun')return Number.isFinite(h?.states?.['sun.sun']?.attributes?.elevation);return ['ready','computed'].includes(s.status);}
export function sensorStatus(c,k,v){
 if(k==='rain_total'&&v.sources.rain.mode!=='disabled'&&(!v.sources[k].entity||v.sources[k].entity==='sensor.wetterstation_regenzaehler')&&(c._rawHass||c._hass)?.states?.['sensor.wetterstation_konfiguration']?.attributes?.backend==='native')return {status:'computed',warn:false,kind:'computed',text:'Intern automatisch · externer Statistikzähler optional'};
 // V3.5.1: without an own mm/h sensor WSP derives the intensity from the cumulative counter (WS90 has none).
 if(k==='rain_rate'&&!v.sources[k]?.entity&&v.sources.rain?.mode==='entity'&&v.sources.rain.entity&&(c._rawHass||c._hass)?.states?.['sensor.wetterstation_konfiguration']?.attributes?.backend==='native')return {status:'computed',warn:false,kind:'computed',text:'Aus kumulativem Zähler berechnet · externe mm/h-Anzeige optional'};
 // WSP-PROD-009: indoor dew point calculated by the backend from indoor temperature and humidity (no UI calculation)
 if(k==='indoor_dew_point'){const x=v.sources[k],h=c._rawHass||c._hass,calc=x.mode==='calculated'||x.mode==='auto'&&!x.entity,unassigned=x.mode==='disabled'&&!x.entity&&(!x.origin||x.origin==='unassigned');
  if(calc||unassigned){const ok=sourceReady(c,{sources:{...v.sources,[k]:{entity:'',mode:'calculated'}}},k),some=['indoor_temperature','indoor_humidity'].some(r=>v.sources[r]?.mode!=='disabled'&&v.sources[r]?.entity);
   const live=h?.states?.['sensor.wetterstation_aie_eingangswerte']?.attributes?.innenraum,value=calc&&live?.taupunkt_quelle==='berechnet'&&Number.isFinite(live.taupunkt)?' · '+String(live.taupunkt).replace('.',',')+' °C':'';
   if(calc)return ok?{status:'computed',warn:false,kind:'computed',text:'Wird vom System berechnet · manuelle Zuweisung möglich'+value}:some?{status:'computed',warn:true,kind:'warning',text:'Berechnung benötigt gültige Innentemperatur und Innenluftfeuchtigkeit'}:{status:'computed',warn:false,kind:'computed',text:'Wird berechnet, sobald Innentemperatur und -feuchte zugeordnet sind · manuelle Zuweisung möglich'};
   if(ok)return {status:'disabled',warn:false,kind:'neutral',text:'Automatische Berechnung möglich · Zahnrad → „Automatisch“'};}}
 const source=v.sources[k],s=sourceStatus(source,SOURCE_SPECS[k],c._rawHass||c._hass);
 const unassigned=s.status==='unconfigured'||s.status==='disabled'&&!source?.entity;
 const disabled=s.status==='disabled'&&!unassigned;
 const computedMissing=s.status==='computed'&&!sourceReady(c,v,k);
 const warn=unassigned||computedMissing||['unavailable','invalid','unit'].includes(s.status);
 const text=unassigned?'Nicht zugeordnet / deaktiviert':disabled?'Bewusst deaktiviert':computedMissing?'Berechnet · Grundlagen fehlen':SOURCE_STATES[s.status];
 return {...s,warn,kind:unassigned?'unassigned':warn?'warning':s.status==='computed'?'computed':'neutral',text};
}
