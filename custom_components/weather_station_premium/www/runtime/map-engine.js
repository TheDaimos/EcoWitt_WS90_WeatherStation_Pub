/* PME-01 · Kartenengine-Schnittstelle (Weather Station Premium by Christian Köhler).
   Ansichten sprechen nur mit dieser Datei. Dahinter zeichnet entweder die interne Kartenengine (dwd-map.js, unverändert)
   oder – wenn gewünscht und verfügbar – die getrennt installierte Premium Map Engine (PME).
   Regeln: Vorgabe AUS. Ohne PME läuft alles wie bisher. Immer nur eine Karte je Platz. Bei jeder Störung übernimmt die
   interne Karte; der Wunsch bleibt gespeichert. Inhalte und Datenabrufe bleiben hier, PME zeichnet nur.
   Die PME bekommt nur vier Consumer-Befehle über die vorhandene HA-Verbindung; keine Adressen, keine zweite Verbindung. */
import {mountDwdMap,updateDwdMap,destroyDwdMap,refreshDwdRadar,setDwdMapStyle,readMapStyle,normalizeMapStyle,mapFeatures,radarFromResolution,radarSmooth,destination,MAP_STYLES,MAPLIBRE_VERSION,dwdMapCSS} from './dwd-map.js?v=3.9.1';
import {resolveRadarMosaic,resolveLatest,dwdWarningSnapshot,updateOptionalRouter,updateDwdWarnings,stationRing,precipitationMotion,riverGauges,locationContext} from './pro-diagnostics.js?v=3.9.2';
import {parseOperaProtocolUrl,haAccessToken} from './radar-opera.js?v=3.8.62';
import {stageThresholds,clampRadius} from './dwd-messages.js?v=3.8.62';
import {proSettings} from './configuration-model.js?v=3.0.11';
import {warningHazard} from './hazards.js?v=3.8.62';

export const PME_DOMAIN='premium_map_engine',PME_CLIENT='/premium_map_engine/client.js',APP_ID='weather_station_premium',APP_VERSION='3.9.7',PME_PROFILE='WSP-DEV';
/* Erprobung Schritt für Schritt: nur diese Ansichten dürfen PME benutzen. Warnungscenter und Vorschaubilder bleiben intern. */
export const PME_VIEWS=Object.freeze({dwd:'DWD-Karte'});
const WISH_KEY='wsp.map.engine.v1',RADAR_KEY='wsp.dwd.map.radar.v1';
export const RETRY_DELAYS=Object.freeze([15000,60000,300000]); // höchstens drei selbsttätige Versuche, danach nur von Hand
const RADAR_MS=300000,LOST_MS=45000,CONTEXT_MS=12000;
/* Bereit heißt: erster vollständiger Aufbau. Die Karte ist schon vorher zu sehen; langsame Netze und Geräte bekommen Zeit. */
const LIMITS={handshakeTimeout:6000,loadTimeout:30000,readyTimeout:45000};
const REQUEST={required:['core.map','data.weather_station'],optional:['precipitation.radar_tiles','hazard.areas','hydrology.gauges','terrain.relief3d','core.lighting','celestial.sun_moon','celestial.stars'],dataContracts:{'pme.layers':[1],'weather_router.consumer':[1,2]}};
/* Gleichnamige Premiumstile sind in beiden Engines vorhanden; die übrigen bekommen den nächstliegenden. */
export const PME_THEMES=Object.freeze({platin:'platin',bronze:'bronze',graphit:'graphit',mitternacht:'mitternacht',positron:'meteo-light',liberty:'aurora-color',bright:'aurora-light',dark:'meteo-dark',fiord:'aurora-dark'});

/* ---------- Wunsch (je Browser, wie der Kartenstil) ---------- */
let volatileWish=null;
export function pmeWanted(){try{return globalThis.localStorage?.getItem(WISH_KEY)==='pme';}catch{return volatileWish===true;}}
function saveWish(on){volatileWish=!!on;try{globalThis.localStorage?.setItem(WISH_KEY,on?'pme':'own');}catch{}}

/* ---------- Gelände (3.9.3, je Browser wie der Kartenstil) ----------
   Aus · Schattierung · Schattierung und 3D. Nur mit der Premium Map Engine und deren Funktion terrain.relief3d
   (optional angefragt: ohne Freigabe bleibt die Karte flach). Höhen werden nicht überhöht (exaggeration 1). */
const TERRAIN_KEY='wsp.dwd.map.terrain.v1';
export const TERRAIN_MODES=Object.freeze([['off','Aus'],['shade','Schattierung'],['3d','Schattierung und 3D']]);
export const TERRAIN_DEFAULT='shade';
let volatileTerrain=null;
export const normalizeTerrain=v=>TERRAIN_MODES.some(([id])=>id===v)?v:TERRAIN_DEFAULT;
export function readTerrain(){try{const v=globalThis.localStorage?.getItem(TERRAIN_KEY);return normalizeTerrain(v??volatileTerrain);}catch{return normalizeTerrain(volatileTerrain);}}
export function saveTerrain(v){v=normalizeTerrain(v);volatileTerrain=v;try{globalThis.localStorage?.setItem(TERRAIN_KEY,v);}catch{}return v;}
/** Szene für die PME: shading und terrain stehen immer drin, auch bei „Aus“, sonst lädt der Client die Höhenquelle nicht. */
export function terrainScene(terrain=readTerrain(),style=readMapStyle()){
 const t=normalizeTerrain(terrain),dark=!!MAP_STYLES[normalizeMapStyle(style)]?.dark;
 return {shading:t!=='off',shadingStrength:dark?1.7:.8,terrain:t==='3d',exaggeration:1};
}
/* Himmel der PME: jede Option einzeln schaltbar. Werte genau wie die Szene der Engine (celestial, stars, twinkle). */
const SKY_KEY='wsp.dwd.map.sky.v1';
export const SKY_OPTIONS=Object.freeze({
 celestial:Object.freeze({label:'Sonne und Mond',modes:[['auto','Automatisch'],['on','Immer'],['off','Aus']],def:'auto'}),
 stars:Object.freeze({label:'Sterne',modes:[['figures','Sternbilder'],['stars','Nur Sterne'],['off','Aus']],def:'figures'}),
 twinkle:Object.freeze({label:'Funkeln',modes:[['on','An'],['off','Aus']],def:'on'}),
});
let volatileSky={};
export function normalizeSky(o){const r={};for(const[k,d]of Object.entries(SKY_OPTIONS)){const v=o?.[k];r[k]=d.modes.some(([id])=>id===v)?v:d.def;}return r;}
export function readSky(){let v;try{const ls=globalThis.localStorage;if(!ls)return normalizeSky(volatileSky);v=ls.getItem(SKY_KEY);}catch{return normalizeSky(volatileSky);}try{return normalizeSky(v?JSON.parse(v):{});}catch{return normalizeSky({});}}
export function saveSky(key,v){const cur={...readSky(),[key]:v},n=normalizeSky(cur);volatileSky=n;try{globalThis.localStorage?.setItem(SKY_KEY,JSON.stringify(n));}catch{}return n;}
/** Himmelsteil der Szene. „Automatisch“ lässt den Himmel in der Gefahrenansicht leer, wie die PME es vorsieht. */
export function skyScene(sky=readSky()){const k=normalizeSky(sky);return {celestial:k.celestial,stars:k.stars,twinkle:k.twinkle==='on'};}
/** Nach dem Aufbau und bei jeder Wahl: Himmelsteil der Szene an die PME. */
export function applySky(s,sky=readSky()){if(s?.engine!=='pme'||!s.card?.map?.setScene)return false;try{s.card.map.setScene(skyScene(sky));return true;}catch{return false;}}
export function chooseSky(c,key,v){const n=saveSky(key,v);const s=sessions.get(c);if(applySky(s,n))skyLight(s);changed();return n;}
export const TERRAIN_MISSING='Höhendaten fehlen. In der Premium Map Engine unter ‚Speicher‘ laden, dann diese Ansicht neu öffnen.';
export const TERRAIN_REFUSED='Gelände ist in dieser Fassung der Premium Map Engine nicht freigegeben. Die Karte bleibt flach.';
/* Zuletzt gesehene Lage der Höhenquelle: Die Einstellungen schließen die Karte dahinter, der Hinweis soll trotzdem stimmen. */
const terrainSeen={granted:null,available:null};
/** Lage des Geländes: 'off' | 'refused' | 'missing' | 'ok' | null (noch keine PME-Karte gesehen). */
export function terrainState(c){
 const s=sessions.get(c);
 if(s?.engine==='pme'&&s.card){
  terrainSeen.granted=s.link?.has?!!s.link.has('terrain.relief3d'):true;
  let scene=null;try{scene=s.card.map.getScene?.();}catch{}
  if(scene&&typeof scene.terrainAvailable==='boolean')terrainSeen.available=scene.terrainAvailable;
 }else if(terrainSeen.granted===null)return null;
 if(readTerrain()==='off')return 'off';
 if(terrainSeen.granted===false)return 'refused';
 return terrainSeen.available===false?'missing':'ok';
}
function applyTerrain(c,s){
 if(s?.engine!=='pme'||!s.card)return;
 try{s.card.map.setScene?.(terrainScene(readTerrain(),s.style));}catch{}
 terrainNote(c,s);
}
/** Hinweis unter der Karte, nur bei eingeschaltetem Gelände ohne Höhendaten. Kein Fehler, kein Rückfall. */
function terrainNote(c,s){
 const box=s.slot._foot?.querySelector('[data-terrain-note]');if(!box)return;
 const state=terrainState(c),text=state==='missing'?TERRAIN_MISSING:'';
 if(box.textContent!==text)box.textContent=text;box.hidden=!text;
}
/** Einstellung „Gelände“ wurde geändert: speichern und eine offene PME-Karte ohne Neuaufbau umstellen. */
export function chooseTerrain(c,v){const t=saveTerrain(v);const s=sessions.get(c);if(s)applyTerrain(c,s);changed();return t;}

/* ---------- Himmelslicht (3.9.4) ----------
   Sonne, Mond, Dämmerung und Sterne für die echte Uhrzeit und die Kartenmitte. Ohne diesen Aufruf zeigt die PME
   ihr festes Lichtprofil „Tag“ (Sonne 40° hoch im Westsüdwesten) – auch nachts. Gerechnet wird mit der Ephemeride
   der Engine (sunAt/moonAt), erneuert jede Minute und nach dem Verschieben der Karte. Ältere Engines ohne
   sunAt behalten ihr Profil. */
const SKY_MS=60000;
export function skyLight(s,time=Date.now()){
 const eng=s?.card?.engine,map=s?.card?.map;if(s?.engine!=='pme'||!map?.setLighting||typeof eng?.sunAt!=='function')return null;
 try{const at=map.getCamera().center,sun=eng.sunAt(time,at),moon=eng.moonAt?.(time,at)??null;map.setLighting('auto',sun,moon,{time,lngLat:at});s.skyAt=time;return {sun,moon};}catch{return null;}
}

/* ---------- Kartengröße (3.9.4): Normal · Groß · Vollbild ----------
   Normal und Groß gelten je Browser (wie der Kartenstil); Vollbild ist ein vorübergehender Zustand. Vollbild nutzt die
   Vollbild-Schnittstelle des Browsers und sonst eine bildschirmfüllende Fläche (z. B. Companion-App, iPhone).
   Im Vollbild wandern Fußzeile und Quellenvermerk in die Kartenfläche, damit der Vermerk sichtbar bleibt. */
const SIZE_KEY='wsp.dwd.map.size.v1';
export const MAP_SIZES=Object.freeze([['normal','Normal'],['large','Groß'],['full','Vollbild']]);
let volatileSize=null;
export function readMapSize(){try{const v=globalThis.localStorage?.getItem(SIZE_KEY)??volatileSize;return v==='large'?'large':'normal';}catch{return volatileSize==='large'?'large':'normal';}}
function saveMapSize(v){volatileSize=v;try{globalThis.localStorage?.setItem(SIZE_KEY,v);}catch{}}
function sizeShown(s){return s.full?'full':readMapSize();}
function paintSize(s){
 const slot=s.slot;slot.dataset.mapSize=sizeShown(s);
 for(const b of slot.querySelectorAll(':scope>.wsp-map-size [data-map-size]'))b.setAttribute('aria-pressed',String(b.dataset.mapSize===sizeShown(s)));
}
function ensureSize(c,s){
 const slot=s.slot;if(!slot?.isConnected)return;let box=slot.querySelector(':scope>.wsp-map-size');
 if(!box){
  box=document.createElement('div');box.className='wsp-map-size';box.setAttribute('role','group');box.setAttribute('aria-label','Kartengröße');
  box.innerHTML=MAP_SIZES.map(([v,l])=>'<button type="button" data-map-size="'+v+'" aria-pressed="false">'+l+'</button>').join('');
  for(const ev of ['pointerdown','touchstart','wheel','dblclick'])box.addEventListener(ev,e=>e.stopPropagation(),{passive:true});
  box.addEventListener('click',e=>{const b=e.target.closest('[data-map-size]');if(!b)return;e.preventDefault();e.stopPropagation();chooseMapSize(c,b.dataset.mapSize);});
  slot.append(box);
 }
 paintSize(s);
}
/** Größe wählen; bei offener Karte sofort wirksam, ohne Neuaufbau. */
export function chooseMapSize(c,v){
 const s=sessions.get(c);if(!s){if(v!=='full')saveMapSize(v);return v;}
 if(v==='full'){if(!s.full)enterFull(c,s);}else{saveMapSize(v);if(s.full)leaveFull(s);}
 paintSize(s);resized(s);return v;
}
function resized(s){const go=()=>{try{const gl=s.card?.map?.map||(s.engine==='own'?s.raw:null);gl?.resize?.();}catch{}};requestAnimationFrame(go);setTimeout(go,350);}
function enterFull(c,s){
 const slot=s.slot;s.full=true;s.fullHome={foot:slot._foot?.parentNode?[slot._foot.parentNode,slot._foot.nextSibling]:null};
 const dock=document.createElement('div');dock.className='wsp-map-dock';if(slot._foot)dock.append(slot._foot);if(slot._credits)dock.append(slot._credits);slot.append(dock);s.dock=dock;
 const native=slot.requestFullscreen&&document.fullscreenEnabled!==false;
 /* Ohne Vollbild-Schnittstelle (iPhone, manche WebViews): eigene modale Ebene ganz oben. Ein position:fixed im
    Kartendialog bliebe in dessen Rahmen gefangen. Die Kartenfläche zieht samt Zeichenfläche um und kehrt danach zurück. */
 const pseudo=()=>{
  if(!s.full)return;const layer=document.createElement('dialog');layer.className='wsp-map-layer';layer.setAttribute('aria-label','Karte im Vollbild');
  const mark=document.createComment('wsp-map-slot');slot.before(mark);s.mark=mark;(slot.getRootNode()?.host?slot.getRootNode():slot.ownerDocument.body).append(layer);
  layer.append(slot);layer.addEventListener('cancel',e=>{e.preventDefault();chooseMapSize(c,readMapSize());});
  try{layer.showModal();}catch{layer.setAttribute('open','');}
  s.layer=layer;slot.classList.add('wsp-map-pseudo-full');s.fullKind='fläche';paintSize(s);resized(s);
 };
 s.onKey=e=>{if(e.key==='Escape'&&s.full&&s.fullKind==='fläche'){e.stopPropagation();e.preventDefault();chooseMapSize(c,readMapSize());}};
 slot.ownerDocument.addEventListener('keydown',s.onKey,true);
 s.onFs=()=>{const doc=slot.ownerDocument,fs=doc.fullscreenElement;if(!fs&&s.full&&s.fullKind==='browser')chooseMapSize(c,readMapSize());};
 slot.ownerDocument.addEventListener('fullscreenchange',s.onFs);
 if(native){s.fullKind='browser';slot.requestFullscreen({navigationUI:'hide'}).then(()=>{resized(s);},()=>{if(s.full)pseudo();});}else pseudo();
}
function leaveFull(s){
 const slot=s.slot,doc=slot.ownerDocument;s.full=false;slot.classList.remove('wsp-map-pseudo-full');
 if(s.layer){if(s.mark?.parentNode){s.mark.replaceWith(slot);}try{s.layer.close();}catch{}s.layer.remove();s.layer=null;s.mark=null;}
 doc.removeEventListener('keydown',s.onKey,true);doc.removeEventListener('fullscreenchange',s.onFs);
 if(s.fullKind==='browser'&&doc.fullscreenElement)doc.exitFullscreen?.().catch(()=>{});
 s.fullKind=null;
 /* Fußzeile und Vermerk wieder unter die Karte */
 if(s.dock){const after=slot;if(slot._credits)after.after(slot._credits);if(slot._foot)after.after(slot._foot);s.dock.remove();s.dock=null;}
}

/* ---------- Zustände ---------- */
export const ENGINE_STATES=Object.freeze({
 not_installed:{label:'Nicht installiert',tone:'neutral'},installed_off:{label:'Installiert, aber nicht aktiviert',tone:'neutral'},ready:{label:'Verfügbar und betriebsbereit',tone:'good'},
 starting:{label:'Wird initialisiert',tone:'info'},active:{label:'Aktiv und in Verwendung',tone:'good'},partial:{label:'Teilweise verfügbar',tone:'warning'},
 unreachable:{label:'Nicht erreichbar',tone:'warning'},incompatible:{label:'Inkompatibel',tone:'error'},error:{label:'PME-Fehler – interne Kartenengine aktiv',tone:'error'}});
const REASONS={'pme.not_installed':'Die Premium Map Engine ist nicht installiert oder in Home Assistant noch nicht gestartet.','pme.unavailable':'Die Premium Map Engine antwortet nicht.','pme.api_incompatible':'Diese Fassung der Premium Map Engine spricht eine andere Schnittstelle.','consumer.version_incompatible':'Für diese Version der Wetterstation gibt es kein passendes Kartenprofil.',
 'module.load_failed':'Kartenmodule konnten nicht geladen werden.','module.missing':'Kartenmodule fehlen.','module.damaged':'Kartenmodule sind beschädigt.','core.init_failed':'Die Premiumkarte konnte nicht starten.','browser.webgl_unavailable':'Dieses Gerät bietet kein WebGL 2.','browser.worker_blocked':'Der Browser blockiert Hintergrundrechner.','browser.context_lost':'Die Grafik des Geräts ist ausgefallen.','feature.required_missing':'Eine benötigte Funktion fehlt im Kartenprofil.'};
export const reasonText=code=>REASONS[code]||'Die Premiumkarte ist gerade nicht verfügbar.';
/* Vorübergehend = ein späterer Versuch kann gelingen. Unverträgliche Fassungen werden nie von selbst erneut versucht. */
export function classify(code){
 if(!code)return null;
 if(['pme.not_installed','pme.unavailable'].includes(code))return 'unreachable';
 if(['pme.api_incompatible','pme.request_invalid','consumer.version_incompatible','contract.data_incompatible','feature.required_missing'].includes(code)||code.startsWith('profile.'))return 'incompatible';
 return 'error';
}
export const isTemporary=code=>['pme.not_installed','pme.unavailable','module.load_failed','browser.context_lost'].includes(code);

const sessions=new WeakMap(),listeners=new Set();
/* Zuletzt bekannter Befund dieses Browserfensters; ohne Karte die Grundlage der Anzeige. */
const known={code:null,status:null,version:null,engine:null,profile:null,missing:[],checking:null,checkedAt:null};
const hassOf=c=>c?._rawHass||c?._hass||null;
export const pmeInstalled=hass=>!!hass?.config?.components?.includes?.(PME_DOMAIN);
/* Der Kartenplatz wurde ersetzt (anderer Dialog), die Wetterstation steht noch: verwaiste Karte aufräumen. */
const orphan=(c,s)=>c.isConnected===true&&!s.slot.isConnected;
function sessionOf(c){const s=sessions.get(c);if(s&&orphan(c,s)){destroyMap(c);return undefined;}return s;}
const online=hass=>hass?.connection?.connected!==false;
export function onEngineChange(fn){listeners.add(fn);return ()=>listeners.delete(fn);}
function changed(){for(const fn of [...listeners]){try{fn();}catch{}}}

export function engineStatus(c){
 const hass=hassOf(c),s=sessionOf(c),wanted=pmeWanted(),installed=pmeInstalled(hass);let state;
 if(s?.engine==='pme')state=s.limited.size||known.status==='degraded'?'partial':'active';
 else if(!installed)state='not_installed';
 else if(!wanted)state='installed_off';
 else if(s?.phase==='starting'||known.checking)state='starting';
 else if(known.code)state=classify(known.code);
 else state=known.status==='degraded'?'partial':'ready';
 const effective=s?.engine||null;
 return {state,...ENGINE_STATES[state],wanted,installed,effective,code:wanted?known.code:null,reason:wanted&&known.code&&installed?reasonText(known.code):null,version:installed?known.version:null,engine:known.engine,profile:known.profile,missing:[...new Set([...(s?.limited||[]),...known.missing])],
  used:effective==='pme'?'Premium Map Engine'+(known.engine?' (Engine '+known.engine+')':''):effective==='own'?'Interne Kartenengine (MapLibre '+MAPLIBRE_VERSION+')':'Zurzeit keine Karte geöffnet',retryable:wanted&&installed&&effective!=='pme'&&!!known.code};
}

/* ---------- Verbindung ---------- */
let clientLoader=()=>import(PME_CLIENT);
/** Nur für Prüfungen ohne Home Assistant. */
export function setPmeClientLoader(fn){clientLoader=fn||(()=>import(PME_CLIENT));}
const fail=code=>Object.assign(new Error(code),{code});
const limit=(p,ms)=>{let t;return Promise.race([p,new Promise((_,no)=>{t=setTimeout(()=>no(fail('pme.unavailable')),ms);})]).finally(()=>clearTimeout(t));};
function remember(link){
 known.checkedAt=Date.now();known.status=link.status;known.version=link.answer?.integration||known.version;known.profile=link.profile?link.profile.id+(link.profile.revision?' · Revision '+link.profile.revision:''):null;
 known.missing=(link.reasons||[]).filter(r=>r.code==='feature.missing').map(r=>r.detail);known.code=link.status==='fallback'?link.fallback?.reason||'pme.unavailable':null;
}
async function connect(c,instance){
 const hass=hassOf(c);
 if(!pmeInstalled(hass)&&!c._pmeHost)throw fail('pme.not_installed');
 if(!c._pmeHost&&!online(hass))throw fail('pme.unavailable');
 const pme=await limit(clientLoader(),10000).catch(e=>{throw fail(e?.code||'pme.unavailable');});known.version=pme.CLIENT_VERSION||known.version;
 const link=await pme.connectPme(c._pmeHost||pme.hassHost(hass),{consumer:{id:APP_ID,version:APP_VERSION},instance:{id:instance,kind:'card'},profile:PME_PROFILE,...REQUEST},LIMITS);
 remember(link);return link;
}
/** Verfügbarkeit prüfen, ohne eine Karte zu öffnen. Ausgeschaltet wird nur die Versionsnummer gelesen, keine Anmeldung. */
export function checkEngine(c){
 if(known.checking)return known.checking;const hass=hassOf(c);if(!pmeInstalled(hass)&&!c?._pmeHost){Object.assign(known,{code:null,status:null,version:null,engine:null,profile:null,missing:[]});changed();return Promise.resolve();}
 known.checking=(async()=>{
  try{
   if(!pmeWanted()){const pme=await limit(clientLoader(),10000);known.version=pme.CLIENT_VERSION||null;return;}
   if(sessionOf(c)?.engine==='pme')return;
   const link=await connect(c,'einstellungen');await link.dispose();
  }catch(e){if(pmeWanted()){known.code=e?.code||'pme.unavailable';known.checkedAt=Date.now();}}
 })().finally(()=>{known.checking=null;changed();});
 changed();return known.checking;
}

/* ---------- Inhalte für PME (rein, prüfbar) ---------- */
const HAZARD_PHENOMENON={storm_surge:'storm_surge',flood:'flood',heat:'heat',black_ice:'black_ice',orkan:'wind',orkanartig:'wind',schwere_sturmboeen:'wind',sturmboeen:'wind',windboeen:'wind',ice:'ice',snow:'snow',frost:'frost',thunder:'thunderstorm',heavy_rain:'rain',fog:'fog'};
const PERIODS=['active','upcoming','expired','cancelled','historical'];
export function warningsForPme(items,now=Date.now()){
 return {type:'FeatureCollection',features:(items||[]).filter(w=>w?.geometry&&PERIODS.includes(w.period)).map(w=>({type:'Feature',geometry:w.geometry,properties:{id:String(w.id),level:Number.isInteger(w.level)&&w.level>=1&&w.level<=4?w.level:null,phenomenon:HAZARD_PHENOMENON[warningHazard(w)]||'other',onset:w.from||null,
  expires:['cancelled','historical','expired'].includes(w.period)&&!(Date.parse(w.until)<now)?new Date(now-60000).toISOString():w.until||null,issued:w.sent||null,headline:w.headline||w.event||null,description:w.description||null,instruction:w.instruction||null}}))};
}
/** Eingaben für adapters.fromWeatherStation: dieselben Angaben, die auch die interne Karte zeichnet. */
export function pmeInput(state,{now=Date.now()}={}){
 const {lat,lon,radius,lightning:l,motion,stations,gauges}=state,r=clampRadius(radius),wet=motion?.motion?.status==='ok'&&Number.isFinite(motion.track?.nearest_wet_km)?motion.track.nearest_wet_km:null;
 const strike=l?.present&&Number.isFinite(l.km)&&Number.isFinite(l.azimuth)?destination(lat,lon,l.km,l.azimuth):null,warnings=warningsForPme(state.warnings,now);
 const spot=(id,at,condition,text)=>({type:'FeatureCollection',features:[{type:'Feature',geometry:{type:'Point',coordinates:at},properties:{id,condition,text}}]});
 const meta=(title,source,semantics='observation')=>({title,source,semantics:state.simulated?'simulation':semantics,quality:'ok'});
 return {station:{lat,lon},radiusKm:r,now,simulated:!!state.simulated,
  answers:{...(state.mosaic?{mosaic:state.mosaic}:{}),...(stations?.length?{stations:{status:'available',attribution:'Deutscher Wetterdienst',stations}}:{}),...(gauges?.length?{gauges:{status:'available',attribution:'Wasserstraßen- und Schifffahrtsverwaltung',stations:gauges}}:{}),...(motion?.motion?.status==='ok'&&motion.motion.speed_km_h>0?{motion:{status:'available',...motion}}:{})},
  layers:[...(warnings.features.length?[{id:'warnings',type:'warnings',data:warnings,meta:meta('Amtliche Warnflächen','Deutscher Wetterdienst','official_warning'),options:{now,showExpired:true,unrated:true}}]:[]),
   /* Genau ein Zeichen je Angabe: Die Wetterstation kennt nur Entfernung und Richtung des nächsten Blitzes, keine Liste. */
   ...(wet!==null?[{id:'nearest-rain',type:'points',data:spot('nearest-rain',destination(lat,lon,wet,motion.motion.from_deg),'rain','Regen in '+Math.round(wet)+' km'),meta:meta('Nächster Niederschlag','Deutscher Wetterdienst')}]:[]),
   ...(strike?[{id:'nearest-strike',type:'points',data:spot('nearest-strike',strike,'thunderstorm','Blitz in '+Math.round(l.km)+' km'),meta:meta('Nächster Blitz',l.provider==='blitzortung_local'?'Lokale Blitzerkennung (Home Assistant)':'Blitzortung über WeatherRouter')}]:[])]};
}
/** Alter WeatherRouter ohne Mosaik: eine einzelne Kachelquelle in derselben Form. */
export function mosaicFromTile(r){
 return r?{contract_version:2,status:'ready',reference_time:r.data_time,layers:[{source_id:'dwd',resource_type:'raster_tile',tile_url:r.tile_url,coverage_verified:true,coverage_scope:'global',attribution:r.attribution,render:{max_zoom:r.max_zoom,opacity:0.8},times:{valid_at:r.data_time},legend:{entries:[]}}]}:null;
}
async function loadTile(c,url,{signal}={}){
 const own=parseOperaProtocolUrl('wsp-radar-opera://-|'+url);let headers={Accept:'image/png'};
 if(own){const token=await haAccessToken(hassOf(c));if(!token)throw new Error('missing_opera_tile_authorization');headers.Authorization='Bearer '+token;}
 else if(!/^https:\/\//.test(url))throw new Error('untrusted_tile_url');
 const r=await fetch(url,{signal,credentials:'omit',redirect:own?'error':'follow',headers});if(!r.ok)throw new Error('tile_http_'+r.status);return r.blob();
}

/* ---------- Ansicht: eine Sitzung je Karte (c) ---------- */
/** slot: Kartenplatz. state wie mountDwdMap. view: Schlüssel aus PME_VIEWS, sonst immer intern. */
export async function mountMap(c,slot,state,{view=null,instance=view||'karte',style=readMapStyle()}={}){
 if(!slot)return null;const cur=sessions.get(c);
 if(cur&&cur.slot===slot&&cur.view===view&&(cur.engine||cur.phase==='starting')){updateMap(c,state);return cur.raw;}
 destroyMap(c);
 const s={slot,view,instance,style,state:{...state},engine:null,phase:null,raw:null,link:null,card:null,camera:null,tries:0,timer:0,watch:0,moveTimer:0,misses:0,limited:new Set(),offs:[],turn:0,radar:{key:null,at:0,busy:false,again:false}};sessions.set(c,s);
 return start(c,s);
}
async function start(c,s){
 const usable=Number.isFinite(s.state.lat)&&Number.isFinite(s.state.lon);
 if(!pmeWanted()||!Object.hasOwn(PME_VIEWS,s.view)||!usable||!pmeInstalled(hassOf(c))&&!c._pmeHost){return useOwn(c,s,null);}
 return usePme(c,s);
}
async function useOwn(c,s,code){
 if(sessions.get(c)!==s)return null;const mine=++s.turn;dropPme(s);clearFrame(s);s.engine='own';s.phase=null;s.slot.dataset.mapEngine='own';
 const map=await mountDwdMap(c,s.slot,ownState(s.state),{style:s.style});if(sessions.get(c)!==s||s.turn!==mine)return map;
 s.raw=map;if(map&&s.camera)try{map.jumpTo(s.camera);}catch{}ensureSize(c,s);
 note(c,s,code);if(code)planRetry(c,s,code);changed();return map;
}
/* Nur Felder der internen Karte; Radar holt sie selbst. */
const ownState=({mosaic,simulated,...rest})=>rest;
async function usePme(c,s,{keep=false}={}){
 const mine=++s.turn,live=()=>sessions.get(c)===s&&s.turn===mine&&!orphan(c,s);s.phase='starting';clearTimeout(s.timer);
 if(!keep){s.engine=null;s.slot.dataset.mapState='loading';}changed();
 let link=null;
 try{
  link=await connect(c,s.instance);if(!live()){link.dispose();return null;}
  if(link.status==='fallback')throw fail(link.fallback?.reason||'pme.unavailable');
  await link.load();if(!live()){link.dispose();return null;}
  /* Erst jetzt weicht die interne Karte: nie zwei Karten im selben Platz. */
  if(s.engine==='own'){remembersCamera(s);destroyDwdMap(c);}
  s.link?.dispose();s.link=link;s.engine=null;s.raw=null;
  const canvas=frame(s),f=mapFeatures(s.state),mid=s.camera?.center||[(f.bounds[0][0]+f.bounds[1][0])/2,(f.bounds[0][1]+f.bounds[1][1])/2];
  const card=await link.mount(canvas,{base:'openfreemap',themeId:PME_THEMES[normalizeMapStyle(s.style)],center:mid,zoom:s.camera?.zoom??7.5,radiusKm:clampRadius(s.state.radius),scene:terrainScene(readTerrain(),s.style)});
  if(!live()){card.destroy();link.dispose();return null;}
  s.card=card;s.raw=card.map;s.engine='pme';s.phase=null;s.since=Date.now();known.code=null;known.engine=card.engine?.PME_VERSION||null;
  s.slot.dataset.mapState='ready';s.slot.dataset.mapEngine='pme';
  if(!s.camera)card.map.fitBounds(f.bounds,{padding:18,duration:0});
  creditsBelow(s,card);watch(c,s);terrainNote(c,s);skyLight(s);applySky(s);ensureSize(c,s);if(s.full&&s.dock&&s.slot._foot&&!s.dock.contains(s.slot._foot))s.dock.append(s.slot._foot,s.slot._credits);draw(c,s,true);refreshPmeRadar(c,s);changed();return card.map;
 }catch(e){
  if(!live()){link?.dispose();return null;}
  const code=e?.code&&String(e.code).includes('.')?e.code:'core.init_failed';known.code=code;
  if(link&&s.link!==link){s.link?.dispose();s.link=link;}
  if(link)link.reportFallback?.(code);
  s.phase=null;
  if(s.engine==='own'){note(c,s,code);planRetry(c,s,code);changed();return s.raw;}
  return useOwn(c,s,code);
 }
}
function remembersCamera(s){try{if(s.engine==='own'&&s.raw?.getCenter){const p=s.raw.getCenter();s.camera={center:[p.lng,p.lat],zoom:s.raw.getZoom()};}else if(s.card){const {center,zoom}=s.card.map.getCamera();s.camera={center,zoom};}}catch{}}
/* Kartenfläche und Fußzeile wie bei der internen Karte, damit der Wechsel nichts verschiebt. */
function frame(s){
 const {slot}=s;clearFrame(s);slot.innerHTML='<div class="dwd-map-body"><div class="dwd-map-canvas"></div></div>';slot.dataset.mapState='loading';
 const foot=document.createElement('div');foot.className='dwd-map-foot dwd-map-foot-out';foot.innerHTML='<span class="dwd-map-label"></span><div class="dwd-radar-ctl" role="group" aria-label="Radardarstellung" hidden><button type="button" data-radar-mode="precise"><span>Präzise</span></button><button type="button" data-radar-mode="smooth"><span>Weich</span></button></div><small class="dwd-map-source"></small><p class="wsp-terrain-note" data-terrain-note role="note" hidden></p>';
 foot.querySelector('.dwd-radar-ctl').addEventListener('click',e=>{const b=e.target.closest('[data-radar-mode]');if(!b)return;e.stopPropagation();try{localStorage.setItem(RADAR_KEY,b.dataset.radarMode);}catch{}s.redraw?.();});
 const credits=document.createElement('div');credits.className='dwd-map-credits';credits.setAttribute('aria-label','Kartenquellen');credits.innerHTML='<a href="https://openfreemap.org" target="_blank" rel="noopener">OpenFreeMap</a> © <a href="https://www.openmaptiles.org/" target="_blank" rel="noopener">OpenMapTiles</a> Daten von <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>';
 slot.after(foot);foot.after(credits);slot._foot=foot;slot._credits=credits;return slot.querySelector('.dwd-map-canvas');
}
/* Quellen stehen wie seit 3.8.64 unter der Karte, nicht darüber; der Text kommt laufend aus der Karte selbst. */
function creditsBelow(s,card){
 const root=card.root,hide=document.createElement('style');hide.textContent='.maplibregl-ctrl-attrib{display:none!important}';root.append(hide);
 const read=()=>{const inner=root.querySelector('.maplibregl-ctrl-attrib-inner');if(inner?.textContent.trim()&&s.slot._credits)s.slot._credits.replaceChildren(...[...inner.childNodes].map(n=>n.cloneNode(true)));};
 const seen=new MutationObserver(read);seen.observe(root,{childList:true,subtree:true,characterData:true});s.offs.push(()=>seen.disconnect());read();
}
/* Während die Karte läuft: Grafikverlust, verschwundene Integration, Bewegung der Karte. */
function watch(c,s){
 const {link,card}=s,later=(ms,test,code)=>{clearTimeout(s.watch);s.watch=setTimeout(()=>{if(sessions.get(c)===s&&s.link===link&&s.engine==='pme'&&test())switchToOwn(c,s,code);},ms);};
 s.offs.push(link.on('code',({code})=>{if(code==='browser.context_lost')later(CONTEXT_MS,()=>link.codes.includes(code),code);}),
  link.on('feature',f=>{s.limited.add(f);changed();}),
  link.on('connection',({ok,code})=>{if(ok)clearTimeout(s.watch);else later(LOST_MS,()=>link.online===false&&online(hassOf(c)),code||'pme.unavailable');}),
  card.map.on('camera',()=>{clearTimeout(s.moveTimer);s.moveTimer=setTimeout(()=>{refreshPmeRadar(c,s);skyLight(s);},240);}));
 clearInterval(s.skyTimer);s.skyTimer=setInterval(()=>{if(sessions.get(c)===s&&s.engine==='pme')skyLight(s);},SKY_MS);
}
function clearFrame(s){s.slot._foot?.remove();s.slot._credits?.remove();delete s.slot._foot;delete s.slot._credits;}
function dropPme(s){
 clearTimeout(s.watch);clearTimeout(s.moveTimer);clearInterval(s.skyTimer);for(const off of s.offs.splice(0))try{off?.();}catch{}
 if(s.card){try{s.card.destroy();}catch{}s.card=null;s.raw=null;}
}
function switchToOwn(c,s,code){
 remembersCamera(s);known.code=code;s.link?.reportFallback?.(code);if(Date.now()-s.since>RADAR_MS)s.tries=0;dropPme(s);s.slot.dataset.mapState='loading';void useOwn(c,s,code);
}
function planRetry(c,s,code){
 /* Nach einem Grafikausfall braucht das Gerät Ruhe: der kürzeste Versuch entfällt. */
 if(code==='browser.context_lost')s.tries=Math.max(s.tries,1);
 clearTimeout(s.timer);if(!pmeWanted()||!isTemporary(code)||s.tries>=RETRY_DELAYS.length)return;
 s.timer=setTimeout(()=>{if(sessions.get(c)!==s||s.engine!=='own'||!pmeWanted()||!s.slot.isConnected){if(sessions.get(c)===s)sessionOf(c);return;}/* Erst die interne Karte fertig aufbauen lassen, sonst sähe man auf langsamen Geräten nur den Wechsel. */
  if(!online(hassOf(c))||globalThis.document?.hidden||s.slot.dataset.mapState==='loading'){planRetry(c,s,code);return;}s.tries++;void usePme(c,s,{keep:true});},RETRY_DELAYS[s.tries]);
}
/* Hinweis unter der internen Karte; die Karte selbst bleibt frei. */
function note(c,s,code){
 const foot=s.slot._foot;if(!foot)return;let n=foot.querySelector('.wsp-map-engine-note');
 if(!code){n?.remove();return;}
 if(!n){n=document.createElement('small');n.className='wsp-map-engine-note';n.setAttribute('role','status');foot.append(n);}
 n.innerHTML='<span></span><button type="button" data-map-engine-retry><span>Erneut verbinden</span></button>';n.firstChild.textContent=reasonText(code)+' Interne Karte aktiv.';
 n.lastChild.hidden=classify(code)==='incompatible';n.lastChild.addEventListener('click',e=>{e.stopPropagation();void reconnectEngine(c);});
}

/* ---------- Zeichnen ---------- */
const signature=s=>{const {lat,lon,radius,lightning,motion,stations,gauges,warnings}=s.state;return JSON.stringify([lat,lon,radius,lightning,motion?.motion,motion?.track,stations,gauges,(warnings||[]).map(w=>[w.id,w.sent,w.period,w.level])]);};
function draw(c,s,force=false){
 if(s.engine!=='pme')return;s.redraw=()=>draw(c,s,true);
 if(!Object.hasOwn(s.state,'warnings'))s.snapshot=true;if(s.snapshot)s.state.warnings=dwdWarningSnapshot(c).items;
 const key=signature(s);if(!force&&key===s.key)return;s.key=key;
 const {map,engine}=s.card,r=clampRadius(s.state.radius),[outer,mid,inner]=stageThresholds(r);
 try{
  const out=engine.adapters.fromWeatherStation({...pmeInput(s.state),load:(url,o)=>loadTile(c,url,o)});
  for(const l of out.layers)if(l.type==='radar-tiles')l.options={...l.options,mode:radarSmooth()?'soft':'precise'};
  engine.adapters.applyAdapted(map,{...out,radii:{observation:outer,storm:mid,danger:inner,aura:false}},'wsp');s.misses=0;footer(s,out);
  s.link.setWeatherState(s.radar.failed?'weather.missing':s.state.mosaic&&out.layers.find(l=>l.type==='radar-tiles')?.meta?.quality==='stale'?'weather.stale':null);
 }catch{if(++s.misses>=2)switchToOwn(c,s,'core.init_failed');else setTimeout(()=>{if(sessions.get(c)===s)draw(c,s,true);},400);}
}
const clock=v=>new Date(v).toLocaleTimeString('de-DE',{hour:'2-digit',minute:'2-digit'});
function footer(s,out){
 const foot=s.slot._foot;if(!foot)return;const radar=out.layers.find(l=>l.type==='radar-tiles'),src=radar?.data.sources||[],dwd=src.find(x=>/^dwd/.test(x.id)),opera=src.find(x=>/^opera/.test(x.id));
 const warned=out.layers.find(l=>l.id==='warnings'),
  /* Vor Engine 0.10.1 zeichnet die PME keine Warnfläche ohne amtliche Stufe: dann hier nennen, nie verschweigen. */
  silent=typeof s.card.map.setBaseMap==='function'?0:(warned?.data.features||[]).filter(f=>f.properties.level===null).length,lost=silent+out.rejected.filter(x=>!/^Radar$|^Messstellen$|^Pegel/.test(x.what)).length;
 foot.querySelector('.dwd-map-label').textContent='DWD-Karte · '+(dwd?.validAt?'Radar '+clock(dwd.validAt)+' DWD · ':'')+(opera?.validAt?'OPERA '+clock(opera.validAt)+(dwd?' außerhalb DWD · ':' (DWD nicht verfügbar) · '):'')+'Beobachtungsraum '+clampRadius(s.state.radius)+' km';
 foot.querySelector('.dwd-map-source').textContent=[s.state.simulated?'SIMULATION – erfundene Wetterdaten':'',warned&&!s.state.simulated?'Warnflächen · Quelle: Deutscher Wetterdienst':'',dwd?(radarSmooth()?'Datenbasis: Deutscher Wetterdienst, eigene Bearbeitung':'Quelle: Deutscher Wetterdienst'):'',opera?'Radar außerhalb DWD: EUMETNET OPERA':'',lost?lost+' Angabe'+(lost===1?'':'n')+' nicht darstellbar':'','Dargestellt mit Premium Map Engine'+(known.engine?' (Engine '+known.engine+')':'')].filter(Boolean).join(' · ');
 const ctl=foot.querySelector('.dwd-radar-ctl');ctl.hidden=!radar;for(const b of ctl.querySelectorAll('button'))b.setAttribute('aria-pressed',String((b.dataset.radarMode==='smooth')===radarSmooth()));
}
/* Radar für den sichtbaren Ausschnitt, höchstens alle fünf Minuten je Ausschnitt – dieselbe Anfrage wie die interne Karte. */
function refreshPmeRadar(c,s){
 if(sessions.get(c)!==s||s.engine!=='pme'||s.state.radar===false)return;if(s.radar.busy){s.radar.again=true;return;}
 const [[w,so],[e,n]]=s.card.map.getBounds(),wrap=x=>((x+180)%360+360)%360-180,viewport={west:e-w>=360?-180:wrap(w),south:Math.max(-90,so),east:e-w>=360?180:wrap(e),north:Math.min(90,n)},key=Object.values(viewport).map(v=>v.toFixed(2)).join(','),now=Date.now();
 if(key===s.radar.key&&now-s.radar.at<RADAR_MS)return;Object.assign(s.radar,{busy:true,key,at:now});
 const single=async()=>{for(const cap of ['weather.precipitation.layer','weather.radar.precipitation']){const r=await resolveLatest(c,cap).then(radarFromResolution).catch(()=>null);if(r)return mosaicFromTile(r);}return null;};
 void resolveRadarMosaic(c,undefined,viewport,Math.round(s.card.map.getCamera().zoom)).then(r=>r?.layers?.length||r?.status==='unavailable'?r:single(),single).then(answer=>{
  if(sessions.get(c)!==s||s.engine!=='pme')return;const usable=!!answer?.layers?.length;
  /* Ohne neue Antwort bleibt das letzte Bild mit seiner Uhrzeit stehen, wie bei der internen Karte. */
  s.radar.failed=!usable;if(usable||answer?.status==='unavailable')s.state.mosaic=usable?answer:null;draw(c,s,true);
 }).finally(()=>{s.radar.busy=false;if(s.radar.again){s.radar.again=false;refreshPmeRadar(c,s);}});
}

/* ---------- Schnittstelle der Ansichten ---------- */
export function updateMap(c,state){
 const s=sessionOf(c);if(!s){updateDwdMap(c,state);return;}
 Object.assign(s.state,state);
 if(s.engine==='own')updateDwdMap(c,ownState(state));else if(s.engine==='pme')draw(c,s);
}
export function refreshRadar(c){const s=sessions.get(c);if(s?.engine==='pme')refreshPmeRadar(c,s);else if(!s||s.engine==='own')refreshDwdRadar(c);}
export function destroyMap(c){
 const s=sessions.get(c);sessions.delete(c);
 if(s){s.turn++;clearTimeout(s.timer);if(s.full)leaveFull(s);dropPme(s);s.link?.dispose();s.link=null;const pme=s.engine!=='own';delete s.slot.dataset.mapEngine;delete s.slot.dataset.mapSize;s.slot.querySelector(':scope>.wsp-map-size')?.remove();if(pme){delete s.slot.dataset.mapState;clearFrame(s);}}
 destroyDwdMap(c);if(s)changed();
}
/** Karte verlässt die Seite (Dashboardwechsel): PME-Karte und Anmeldung beenden; bei Rückkehr entsteht sie neu. */
export function suspendMap(c){const s=sessions.get(c);if(!s)return;if(s.engine!=='pme'&&s.phase!=='starting'){clearTimeout(s.timer);return;}remembersCamera(s);const {slot,state,view,instance,style,camera}=s;destroyMap(c);c._mapResume={slot,state,view,instance,style,camera};}
export function resumeMap(c){const r=c._mapResume;delete c._mapResume;const open=sessions.get(c);if(open?.engine==='own'&&pmeWanted()&&known.code)planRetry(c,open,known.code);if(!r||!r.slot.isConnected||open)return;void mountMap(c,r.slot,r.state,{view:r.view,instance:r.instance,style:r.style});const s=sessions.get(c);if(s)s.camera=r.camera;}
/** Kartenstil wurde in den Einstellungen geändert. Die interne Karte hat ihn schon übernommen. */
export function syncMapStyle(c){const s=sessions.get(c);if(!s)return;s.style=readMapStyle();if(s.engine==='pme'){s.card.map.setTheme(PME_THEMES[normalizeMapStyle(s.style)]);applyTerrain(c,s);}}
export function engineMap(c){const s=sessions.get(c);return s?.raw||null;}

/** Schalter: speichern und eine offene Karte sofort umstellen. Kein Neustart von Home Assistant, kein Neuladen. */
export async function chooseEngine(c,on){
 saveWish(on);known.code=null;const s=sessionOf(c);
 if(s&&Object.hasOwn(PME_VIEWS,s.view)){s.tries=0;clearTimeout(s.timer);
  if(on&&s.engine==='own')await usePme(c,s,{keep:true});
  else if(!on&&(s.engine==='pme'||s.phase==='starting')){remembersCamera(s);dropPme(s);s.link?.dispose();s.link=null;await useOwn(c,s,null);}
  else if(!on){s.link?.dispose();s.link=null;note(c,s,null);}
 }
 if(!on||!sessions.has(c))await checkEngine(c);changed();
}
/** Kontrollierte Wiederverbindung von Hand: genau ein Versuch, danach wieder höchstens drei selbsttätige. */
export async function reconnectEngine(c){
 if(!pmeWanted())return;const s=sessionOf(c);if(s?.phase==='starting'||known.checking)return;
 if(s&&s.engine==='own'&&Object.hasOwn(PME_VIEWS,s.view)){s.tries=0;clearTimeout(s.timer);await usePme(c,s,{keep:true});}else if(s?.engine!=='pme')await checkEngine(c);
}
/** Bei jeder HA-Aktualisierung aufrufbar: reagiert nur, wenn die Integration dazukommt oder verschwindet. */
export function noticeHass(c){
 const on=pmeInstalled(hassOf(c));if(c._pmeSeen===on)return;const first=c._pmeSeen===undefined;c._pmeSeen=on;if(first)return;
 if(on){known.code=null;if(pmeWanted())void reconnectEngine(c);}changed();
}

/* ---------- Einstellungen ---------- */
const esc=v=>String(v??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
function statusMarkup(c){
 const e=engineStatus(c);
 return '<p class="wsp-map-engine-state" data-tone="'+e.tone+'"><i aria-hidden="true"></i><b>'+esc(e.label)+'</b></p>'+(e.reason?'<p class="wsp-map-engine-reason">'+esc(e.reason)+'</p>':'')+
  '<dl><dt>Gewünscht</dt><dd>'+(e.wanted?'Premium Map Engine':'Interne Kartenengine')+'</dd><dt>Verwendet</dt><dd>'+esc(e.used)+'</dd><dt>Installierte PME</dt><dd>'+esc(e.installed?e.version||'Version wird gelesen …':'Nicht installiert')+'</dd>'+(e.wanted&&e.profile?'<dt>Kartenprofil</dt><dd>'+esc(e.profile)+'</dd>':'')+(e.wanted&&e.missing.length?'<dt>Nicht verfügbar</dt><dd>'+esc(e.missing.length)+' Kartenfunktion'+(e.missing.length===1?'':'en')+'</dd>':'')+'</dl>'+
  (e.retryable?'<button type="button" class="wsp-map-engine-retry" data-aie-map-engine-retry>Erneut verbinden</button>':'');
}
function skyMarkup(){
 const cur=readSky();
 return '<div class="wsp-map-terrain" data-map-sky-setting'+(pmeWanted()?'':' hidden')+'>'+Object.entries(SKY_OPTIONS).map(([k,d])=>'<div class="wsp-map-engine-row"><span id="wsp-sky-'+k+'">'+d.label+'</span><div class="aie-size-options" role="radiogroup" aria-labelledby="wsp-sky-'+k+'">'+d.modes.map(([v,l])=>'<button type="button" role="radio" data-aie-map-sky="'+k+'" data-sky-value="'+v+'" aria-checked="'+(v===cur[k])+'" aria-pressed="'+(v===cur[k])+'">'+l+'</button>').join('')+'</div></div>').join('')+'<small>Himmel über der geneigten Karte, berechnet für Standort und Uhrzeit. Sterne und Sternbilder erscheinen nur bei dunklem Himmel. „Automatisch“ blendet den Himmel bei Gefahrenlagen aus. Nur mit der Premium Map Engine, gilt nur für diesen Browser.</small></div>';
}
function terrainMarkup(c){
 const cur=readTerrain(),st=terrainState(c),note=st==='missing'?TERRAIN_MISSING:st==='refused'?TERRAIN_REFUSED:'';
 return '<div class="wsp-map-terrain" data-map-terrain-setting'+(pmeWanted()?'':' hidden')+'><div class="wsp-map-engine-row"><span id="wsp-terrain-label">Gelände</span><div class="aie-size-options" role="radiogroup" aria-labelledby="wsp-terrain-label">'+TERRAIN_MODES.map(([v,l])=>'<button type="button" role="radio" data-aie-map-terrain="'+v+'" aria-checked="'+(v===cur)+'" aria-pressed="'+(v===cur)+'">'+l+'</button>').join('')+'</div></div><small data-terrain-setting-note'+(note?'':' hidden')+'>'+esc(note)+'</small><small>Höhenschattierung und echte Höhen ohne Überhöhung, nur mit der Premium Map Engine. Gilt nur für diesen Browser.</small></div>';
}
export function mapEngineSetting(c){
 const on=pmeWanted();
 return '<div class="aie-setting wsp-map-engine" data-map-engine-setting><span>Kartenengine</span><div class="wsp-map-engine-row"><span id="wsp-pme-label">Premium Map Engine (PME) verwenden</span><div class="aie-size-options" role="group" aria-labelledby="wsp-pme-label">'+[['own','Aus'],['pme','An']].map(([v,l])=>'<button type="button" data-aie-map-engine="'+v+'" aria-pressed="'+((v==='pme')===on)+'">'+l+'</button>').join('')+'</div></div><div data-map-engine-status aria-live="polite">'+statusMarkup(c)+'</div>'+terrainMarkup(c)+skyMarkup()+'<small>Gilt für die DWD-Karte und nur für diesen Browser. Die Premium Map Engine ist eine eigene, freiwillige Integration. Fällt sie aus, zeichnet sofort die interne Karte; deine Wahl bleibt gespeichert.</small></div>';
}
/** Nach dem Öffnen der Einstellungen: Anzeige aktuell halten und die Verfügbarkeit einmal prüfen. */
export function bindMapEngineSetting(c,root){
 const box=root?.querySelector('[data-map-engine-setting]');if(!box)return;let off=null;
 const paint=()=>{if(!box.isConnected){off?.();return;}const out=box.querySelector('[data-map-engine-status]'),html=statusMarkup(c);if(out._html!==html){out._html=html;out.innerHTML=html;}const on=pmeWanted();for(const b of box.querySelectorAll('[data-aie-map-engine]'))b.setAttribute('aria-pressed',String((b.dataset.aieMapEngine==='pme')===on));
  const tb=box.querySelector('[data-map-terrain-setting]');if(tb){tb.hidden=!on;const cur=readTerrain(),st=terrainState(c),note=st==='missing'?TERRAIN_MISSING:st==='refused'?TERRAIN_REFUSED:'',n=tb.querySelector('[data-terrain-setting-note]');
   for(const b of tb.querySelectorAll('[data-aie-map-terrain]')){const v=String(b.dataset.aieMapTerrain===cur);b.setAttribute('aria-checked',v);b.setAttribute('aria-pressed',v);}
   if(n.textContent!==note)n.textContent=note;n.hidden=!note;}
  const sb=box.querySelector('[data-map-sky-setting]');if(sb){sb.hidden=!on;const cur=readSky();for(const b of sb.querySelectorAll('[data-aie-map-sky]')){const v=String(cur[b.dataset.aieMapSky]===b.dataset.skyValue);b.setAttribute('aria-checked',v);b.setAttribute('aria-pressed',v);}}};
 off=onEngineChange(paint);paint();void checkEngine(c);
}
export function mapEngineClick(c,b,feedback=()=>{}){
 const d=b?.dataset;if(!d)return false;
 if(d.aieMapEngine){const on=d.aieMapEngine==='pme';feedback(c,on?'Premium Map Engine gewünscht.':'Interne Kartenengine aktiv.');void chooseEngine(c,on);return true;}
 if(d.aieMapTerrain){const t=chooseTerrain(c,d.aieMapTerrain);feedback(c,'Gelände: '+TERRAIN_MODES.find(([id])=>id===t)[1]+'.');return true;}
 if(d.aieMapSky){const k=d.aieMapSky,n=chooseSky(c,k,d.skyValue),o=SKY_OPTIONS[k];if(o){for(const x of b.parentElement?.querySelectorAll?.('[data-aie-map-sky]')??[]){const v=String(x.dataset.skyValue===n[k]);x.setAttribute('aria-checked',v);x.setAttribute('aria-pressed',v);}feedback(c,o.label+': '+o.modes.find(([id])=>id===n[k])[1]+'.');}return true;}
 if(d.aieMapEngineRetry!==undefined){feedback(c,'Verbindung wird geprüft …');void reconnectEngine(c);return true;}
 return false;
}

/* ---------- Vergleich im Premium Map Laboratory ---------- */
/** Echte Angaben für den HA-Standort, einmal geholt für beide Karten: dieselben Abrufe wie in der Wetterstation. */
export async function liveState(hass,root){
 const c={_hass:hass,_rawHass:hass,shadowRoot:root},l=locationContext(hass),ps=proSettings(hass),safe=p=>p.then(v=>v,()=>null);try{await updateOptionalRouter(c);}catch{}
 const [,ring,motion,gauges]=await Promise.all([safe(updateDwdWarnings(c,{force:true})),safe(stationRing(c,{radius:Math.max(5,Math.min(100,ps.radius))})),safe(precipitationMotion(c,{radius:Math.max(20,ps.radius)})),ps.gaugesEnabled?safe(riverGauges(c,{radius:Math.max(5,Math.min(50,ps.radius)),consent:true})):null]);
 return {lat:l?.latitude,lon:l?.longitude,radius:ps.radius,lightning:null,motion,stations:ring?.status==='available'?ring.stations||[]:[],gauges:gauges?.status==='available'?gauges.stations||[]:[],warnings:dwdWarningSnapshot(c).items};
}
/** Zeichnet eine Karte dieser Anwendung in einen fremden Platz, mit fest gewählter Engine. Ändert keine Einstellung.
    engine 'own' | 'pme' · hass · root (ShadowRoot des Aufrufers, für Stylesheets) · live: Wetterdaten über WeatherRouter wie in der Wetterstation. */
export async function openEngine({engine,hass,root,slot,state,style='graphit',live=false,instance='labor',host=null}){
 const c={_hass:hass,_rawHass:hass,_pmeHost:host,shadowRoot:root,forced:engine},from=performance.now();let raw,link=null,card=null;
 if(live)try{await updateOptionalRouter(c);}catch{}
 const s={slot,view:'dwd',instance,style,state:{...state,...(live?{}:{radar:false})},engine:null,phase:null,raw:null,link:null,card:null,camera:null,tries:RETRY_DELAYS.length,timer:0,watch:0,moveTimer:0,misses:0,limited:new Set(),offs:[],turn:0,radar:{key:null,at:0,busy:false,again:false}};
 sessions.set(c,s);raw=engine==='pme'?await usePme(c,s):await useOwn(c,s,null);
 if(engine==='pme'&&s.engine!=='pme'){const code=known.code;destroyMap(c);throw fail(code||'pme.unavailable');}
 if(!raw){const state=slot.dataset.mapState;destroyMap(c);throw fail(state==='no_webgl'?'browser.webgl_unavailable':'core.init_failed');}
 link=s.link;card=s.card;const map=engine==='pme'?raw.map:raw;
 if(engine==='own')await new Promise(ok=>{if(map.loaded())ok();else{map.once('load',ok);setTimeout(ok,15000);}});
 /* Die interne Radarsuche setzt die Warnflächen auf den Bestand der Wetterstation zurück: die übergebenen danach wieder einsetzen. */
 if(engine==='own'&&s.state.warnings){map.on('idle',()=>{if(sessions.get(c)===s)updateDwdMap(c,{warnings:s.state.warnings});});updateDwdMap(c,{warnings:s.state.warnings});}
 return {map,link,card,readyMs:Math.round(performance.now()-from),label:engine==='pme'?'Premium Map Engine · Engine '+(card.engine?.PME_VERSION||''):'Interne Kartenengine · Weather Station Premium '+APP_VERSION,
  update:next=>updateMap(c,next),refresh:()=>refreshRadar(c),setStyle(id){s.style=normalizeMapStyle(id);if(engine==='pme')card.map.setTheme(PME_THEMES[s.style]);else setStyleOnly(c,s.style);},destroy:()=>destroyMap(c)};
}
/* setDwdMapStyle speichert die Wahl der Person; im Labor darf das nicht passieren. */
function setStyleOnly(c,id){const before=readMapStyle();setDwdMapStyle(c,id);try{localStorage.setItem('wsp.dwd.map.style.v1',before);}catch{}}
export {MAP_STYLES};

export const mapEngineCSS=`
.menu .menubox .aie-setting.wsp-map-engine{display:block!important}
.aie-setting.wsp-map-engine>span{display:block;margin-bottom:6px;text-align:left}
.wsp-map-engine-row{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px}
.wsp-map-engine-row>span{font:500 13px/1.4 system-ui;color:#e8edf3}
.wsp-map-engine-state{display:flex;align-items:center;gap:8px;margin:0 0 4px;font:400 13px/1.4 system-ui;color:#e8edf3}
.wsp-map-engine-state i{flex:none;width:10px;height:10px;border-radius:50%;background:#A8B7C3}
.wsp-map-engine-state[data-tone=good] i{background:#89DCB0}.wsp-map-engine-state[data-tone=warning] i{background:#F0C66C;border-radius:2px}.wsp-map-engine-state[data-tone=error] i{background:#EF7979;border-radius:0;transform:rotate(45deg)}.wsp-map-engine-state[data-tone=info] i{background:#8ECAF5}
.wsp-map-engine-reason{margin:0 0 6px;font:400 12px/1.45 system-ui;color:#d4deeb}
.wsp-map-engine dl{display:grid;grid-template-columns:minmax(0,auto) minmax(0,1fr);gap:3px 14px;margin:0 0 8px;font:400 12px/1.45 system-ui}
.wsp-map-engine dt{color:#9fb0c0}.wsp-map-engine dd{margin:0;color:#f1d395;overflow-wrap:anywhere}
.wsp-map-engine>small{display:block;font:400 11px/1.45 system-ui;color:#9fb0c0;text-align:left}
.menu .menubox .wsp-map-engine .wsp-map-engine-retry{min-height:36px!important;margin:0 0 8px!important}
.wsp-map-engine-note{flex:0 0 100%;display:flex;flex-wrap:wrap;align-items:center;gap:4px 10px;font:400 11px/1.4 system-ui;color:#f1d395}
.wsp-map-engine-note button{all:unset;cursor:pointer;font:600 11px/1.4 system-ui;color:#eef6ff;text-decoration:underline;text-underline-offset:2px;min-height:32px;display:inline-flex;align-items:center}
.wsp-map-engine-note button[hidden]{display:none}.wsp-map-engine-note button:focus-visible{outline:2px solid #e8f4ff;outline-offset:2px}
.dwd-map-foot .dwd-radar-ctl[hidden]{display:none}
.wsp-map-terrain{margin:4px 0 10px;padding-top:8px;border-top:1px solid rgba(255,255,255,.08)}
.wsp-map-terrain[hidden]{display:none}
.wsp-map-terrain .wsp-map-engine-row{margin-bottom:2px}
.wsp-map-terrain .aie-size-options{flex-wrap:wrap;justify-content:flex-end}
.wsp-map-terrain>small{display:block;margin-top:6px;font:400 11px/1.45 system-ui;color:#9fb0c0;text-align:left}
.wsp-map-terrain>small[data-terrain-setting-note]{color:#f1d395}.wsp-map-terrain>small[hidden]{display:none}
.dwd-map-foot .wsp-terrain-note{flex:0 0 100%;margin:2px 0 0;font:400 11px/1.4 system-ui;color:#f1d395}
.dwd-map-foot .wsp-terrain-note[hidden]{display:none}
.dwd-map-slot[data-map-size=large]{height:clamp(380px,68vh,760px)!important;min-height:380px!important}
.dwd-map-slot[data-map-size=full]{height:100%!important;min-height:0!important;margin:0!important;border-radius:0!important;border:0!important}
.dwd-map-slot:fullscreen{width:100vw;height:100vh;background:#0b1322}
.wsp-map-layer{position:fixed;inset:0;width:100vw;max-width:none;height:100vh;height:100dvh;max-height:none;margin:0;padding:0;border:0;background:#0b1322;overflow:hidden}
.wsp-map-layer::backdrop{background:#0b1322}
.dwd-map-slot.wsp-map-pseudo-full{position:absolute!important;inset:0!important;width:100%!important;height:100%!important;margin:0!important;border-radius:0!important;border:0!important;padding-top:env(safe-area-inset-top)!important}
.wsp-map-size{position:absolute;top:8px;left:8px;z-index:5;display:flex;gap:2px;padding:2px;border:1px solid #c9a76599;border-radius:9px;background:#0b1322d9;box-shadow:0 2px 8px #0008}
.wsp-map-size button{min-height:30px;padding:3px 10px;border:0;border-radius:7px;background:none;color:#dfe6f0;font:500 12px/1 system-ui;cursor:pointer}
.wsp-map-size button[aria-pressed=true]{background:#1f4f80;color:#fff;box-shadow:inset 0 0 0 1px #c9a76566}
.wsp-map-size button:focus-visible{outline:2px solid #f1d395;outline-offset:1px}
@media (pointer:coarse){.wsp-map-size button{min-height:44px;min-width:44px;font-size:13px}}
.wsp-map-pseudo-full .wsp-map-size{top:calc(8px + env(safe-area-inset-top));left:calc(8px + env(safe-area-inset-left))}
.wsp-map-pseudo-full .wsp-map-size button{min-height:44px;min-width:44px;font-size:13px}
.dwd-map-slot[data-map-state=no_webgl] .wsp-map-size,.dwd-map-slot[data-map-state=loading] .wsp-map-size{display:none}
.wsp-map-dock{position:absolute;left:0;right:0;bottom:0;z-index:5;max-height:38%;overflow:auto;padding:6px 10px calc(6px + env(safe-area-inset-bottom));background:linear-gradient(#0b132200,#0b1322e6 22%)}
.wsp-map-dock .dwd-map-foot{margin:0}.wsp-map-dock .dwd-map-credits{margin:4px 0 0}
.dwd-map-credits .maplibregl-ctrl.maplibregl-ctrl-attrib{background:transparent}
`;
/** Beide Stilblöcke für einen fremden Platz (Labor). */
export const engineCSS=dwdMapCSS+mapEngineCSS;
