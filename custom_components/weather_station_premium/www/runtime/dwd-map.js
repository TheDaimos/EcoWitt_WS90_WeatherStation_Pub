/* DWD-005 Stufe 2 · DWD-Karte (Weather Station Premium by Christian Köhler).
   MapLibre GL 6.6.0 (BSD-3, mitgeliefert unter vendor/maplibre) mit OpenFreeMap-Vektorstilen wie im
   GewitterRadar-MapLibre-Labor V0.90. Geladen erst beim Öffnen; ohne WebGL/Netz ruhiger Hinweis statt Karte.
   Ebenen: Beobachtungsraum (Gold), Stufenringe, HA-Standort, nächster Blitz. Radar/Grenzen folgen (WR). */
import {RADIUS_DEFAULT,clampRadius,stageThresholds} from './dwd-messages.js?v=3.8.62';
import {resolveRadarMosaic,resolveLatest,dwdWarningSnapshot} from './pro-diagnostics.js?v=3.8.62';
import {operaPolicyFromMosaic} from './radar-composite.js?v=3.8.62';
import {operaLayerFromMosaic,operaProtocolUrl,registerOperaPolicy,registerRadarOpera,setOperaAuth,haAccessToken} from './radar-opera.js?v=3.8.62';
import {guardTouches} from './touch-guard.js?v=3.9.1';
import {radarHaloUrl,radarCoreUrl,radarTileTemplate,registerRadarHalo} from './radar-halo.js?v=3.8.62';

export const MAPLIBRE_VERSION='6.6.0';
export const MAP_STYLES=Object.freeze({
 positron:{label:'Hell',sub:'Positron · ruhig, Standard',url:'https://tiles.openfreemap.org/styles/positron',dark:false},
 liberty:{label:'Farbig',sub:'Liberty',url:'https://tiles.openfreemap.org/styles/liberty',dark:false},
 bright:{label:'Kräftig',sub:'Bright',url:'https://tiles.openfreemap.org/styles/bright',dark:false},
 dark:{label:'Dunkel',sub:'Dark',url:'https://tiles.openfreemap.org/styles/dark',dark:true},
 fiord:{label:'Nachtblau',sub:'Fiord',url:'https://tiles.openfreemap.org/styles/fiord',dark:true},
 platin:{label:'Platin',sub:'Premium · hell',url:'https://tiles.openfreemap.org/styles/positron',dark:false,palette:{land:'#e9ebee',water:'#c9d3dc',road:'#ffffff',roadCase:'#b9c0c8',green:'#dfe4e2',built:'#dde0e4',text:'#4a5260',halo:'#f4f5f7'}},
 bronze:{label:'Bronze',sub:'Premium · warm',url:'https://tiles.openfreemap.org/styles/positron',dark:false,palette:{land:'#efe6d8',water:'#c8d4d8',road:'#f8f1e6',roadCase:'#c8a882',green:'#e4e2cf',built:'#e6dccd',text:'#5a4632',halo:'#f6efe4'}},
 graphit:{label:'Graphit',sub:'Premium · dunkel',url:'https://tiles.openfreemap.org/styles/dark',dark:true,palette:{land:'#22262b',water:'#151a20',road:'#3a4048',roadCase:'#2b3036',green:'#232a27',built:'#2a2e34',text:'#b8bec6',halo:'#1a1d21'}},
 mitternacht:{label:'Mitternachtsblau',sub:'Premium · dunkel',url:'https://tiles.openfreemap.org/styles/dark',dark:true,palette:{land:'#101c2a',water:'#0a1320',road:'#26394b',roadCase:'#1a2a3a',green:'#12222a',built:'#16243a',text:'#a9b8c8',halo:'#0b1420'}}});
/* 3.8.59: Premium-Stile = OpenFreeMap-Basis, im Browser umgefärbt (keine eigenen Kacheln, keine Marken). */
export function recolorStyle(json,pal){
 const st=JSON.parse(JSON.stringify(json));const role=l=>{const id=(l.id||'').toLowerCase(),sl=(l['source-layer']||'').toLowerCase();
  if(l.type==='background')return 'land';if(sl==='water'||/water|ocean|river|lake/.test(id))return 'water';
  if(sl==='transportation'||/road|highway|street|motorway|bridge|tunnel/.test(id))return /casing|case|outline/.test(id)?'roadCase':'road';
  if(sl==='landcover'||/park|wood|forest|grass|green/.test(id))return 'green';if(sl==='building'||/building|landuse|residential/.test(id))return 'built';return null;};
 for(const l of st.layers||[]){const p=l.paint=l.paint||{};
  if(l.type==='symbol'){p['text-color']=pal.text;p['text-halo-color']=pal.halo;continue;}
  const r=role(l);if(!r)continue;const c=pal[r];
  if(l.type==='background')p['background-color']=c;else if(l.type==='fill'){p['fill-color']=c;delete p['fill-pattern'];}else if(l.type==='line')p['line-color']=c;}
 return st;
}
const styleCache=new Map();
export async function styleFor(id){const s=MAP_STYLES[normalizeMapStyle(id)];if(!s.palette)return s.url;
 if(!styleCache.has(id))styleCache.set(id,fetch(s.url).then(r=>{if(!r.ok)throw new Error('style_http_'+r.status);return r.json();}).then(j=>recolorStyle(j,s.palette)).catch(e=>{styleCache.delete(id);throw e;}));
 try{return await styleCache.get(id);}catch{return s.url;}}
export const MAP_STYLE_DEFAULT='positron';
const STYLE_KEY='wsp.dwd.map.style.v1';
const ATTRIBUTION='<a href="https://openfreemap.org" target="_blank" rel="noopener">OpenFreeMap</a> © <a href="https://www.openmaptiles.org/" target="_blank" rel="noopener">OpenMapTiles</a> Daten von <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>';
const GOLD='#d9b46a',BRONZE='#a8743f';

export const normalizeMapStyle=s=>Object.hasOwn(MAP_STYLES,s)?s:MAP_STYLE_DEFAULT;
export function readMapStyle(){try{return normalizeMapStyle(globalThis.localStorage?.getItem(STYLE_KEY));}catch{return MAP_STYLE_DEFAULT;}}
export function saveMapStyle(s){s=normalizeMapStyle(s);try{globalThis.localStorage?.setItem(STYLE_KEY,s);}catch{}return s;}

/* ---------- Geometrie (rein, testbar) ---------- */
const R=6371.0088,rad=d=>d*Math.PI/180,deg=r=>r*180/Math.PI;
export function destination(lat,lon,km,az){
 const d=km/R,b=rad(az),p1=rad(lat),l1=rad(lon);
 const p2=Math.asin(Math.sin(p1)*Math.cos(d)+Math.cos(p1)*Math.sin(d)*Math.cos(b));
 const l2=l1+Math.atan2(Math.sin(b)*Math.sin(d)*Math.cos(p1),Math.cos(d)-Math.sin(p1)*Math.sin(p2));
 return [((deg(l2)+540)%360)-180,deg(p2)];
}
export function circle(lat,lon,km,steps=96){const ring=[];for(let i=0;i<=steps;i++)ring.push(destination(lat,lon,km,i*360/steps));return ring;}
const dec1=v=>String(Math.round(v*10)/10).replace('.',',');
export function stationLabel(s){const p=[];if(Number.isFinite(s?.temperature_c))p.push(dec1(s.temperature_c)+' °C');if(Number.isFinite(s?.wind_gust_kmh))p.push('Böe '+Math.round(s.wind_gust_kmh));if(Number.isFinite(s?.precipitation_10min_mm)&&s.precipitation_10min_mm>0)p.push(dec1(s.precipitation_10min_mm*6)+' mm/h');return p.join(' · ');}
export function mapFeatures({lat,lon,radius=RADIUS_DEFAULT,lightning=null,motion=null,stations=null,gauges=null}){
 const r=clampRadius(radius),stages=stageThresholds(r);
 const rings={type:'FeatureCollection',features:stages.map((km,i)=>({type:'Feature',properties:{stage:i+1,outer:i===0},geometry:{type:'LineString',coordinates:circle(lat,lon,km)}}))};
 const area={type:'FeatureCollection',features:[{type:'Feature',properties:{},geometry:{type:'Polygon',coordinates:[circle(lat,lon,r)]}}]};
 const home={type:'FeatureCollection',features:[{type:'Feature',properties:{},geometry:{type:'Point',coordinates:[lon,lat]}}]};
 const strike={type:'FeatureCollection',features:lightning?.present&&Number.isFinite(lightning.km)&&Number.isFinite(lightning.azimuth)?[{type:'Feature',properties:{km:Math.round(lightning.km)},geometry:{type:'Point',coordinates:destination(lat,lon,lightning.km,lightning.azimuth)}}]:[]};
 const b=circle(lat,lon,r*1.08,8),xs=b.map(p=>p[0]),ys=b.map(p=>p[1]);
 /* Zugrichtung: Pfeil von stromaufwärts zum Standort, Punkt an der nächsten Regenzone. */
 const m=motion?.motion,t=motion?.track,ok=m?.status==='ok'&&Number.isFinite(m.from_deg);
 const len=ok?Math.min(r,Math.max(r*0.6,Number(t?.nearest_wet_km)||0)):0;
 const tip=ok?destination(lat,lon,Math.min(len*0.12,r*0.12),m.from_deg):null;
 const motionFc={type:'FeatureCollection',features:ok?[
  {type:'Feature',properties:{part:'shaft'},geometry:{type:'LineString',coordinates:[destination(lat,lon,len,m.from_deg),tip]}},
  {type:'Feature',properties:{part:'head'},geometry:{type:'LineString',coordinates:[destination(lat,lon,len*0.22,m.from_deg-14),tip,destination(lat,lon,len*0.22,m.from_deg+14)]}},
  ...(Number.isFinite(t?.nearest_wet_km)?[{type:'Feature',properties:{part:'rain',km:Math.round(t.nearest_wet_km)},geometry:{type:'Point',coordinates:destination(lat,lon,t.nearest_wet_km,m.from_deg)}}]:[])]:[]};
 /* Stationsring: DWD-Messstationen mit aktuellen 10-Minuten-Werten (öffentliche Stationskoordinaten). */
 const stationFc={type:'FeatureCollection',features:(Array.isArray(stations)?stations:[]).filter(s=>Number.isFinite(s?.latitude)&&Number.isFinite(s?.longitude)).map(s=>({type:'Feature',
  properties:{name:s.name||'',label:stationLabel(s),gust:Number.isFinite(s.wind_gust_kmh)?s.wind_gust_kmh:-1,rain:Number.isFinite(s.precipitation_10min_mm)?s.precipitation_10min_mm:-1},
  geometry:{type:'Point',coordinates:[s.longitude,s.latitude]}}))};
 const gaugeFc={type:'FeatureCollection',features:(Array.isArray(gauges)?gauges:[]).filter(g=>Number.isFinite(g?.latitude)&&Number.isFinite(g?.longitude)).map(g=>({type:'Feature',
  properties:{label:(g.water||g.name||'')+' '+g.water_level_cm+' cm'+(g.trend==='steigend'?' ↑':g.trend==='fallend'?' ↓':''),high:g.state_mnw_mhw==='high'?1:0},geometry:{type:'Point',coordinates:[g.longitude,g.latitude]}}))};
 return {rings,area,home,strike,motion:motionFc,stations:stationFc,gauges:gaugeFc,bounds:[[Math.min(...xs),Math.min(...ys)],[Math.max(...xs),Math.max(...ys)]]};
}

/* ---------- Laden ---------- */
let loading=null;
export function loadMapLibre(){
 if(!loading)loading=import(new URL('./vendor/maplibre/maplibre-gl.mjs?v=3.8.62',import.meta.url).href).then(m=>m.default&&m.default.Map?m.default:m).catch(e=>{loading=null;throw e;});
 return loading;
}
function ensureCSS(root){if(root.querySelector('link[data-maplibre-css]'))return;const l=document.createElement('link');l.rel='stylesheet';l.dataset.maplibreCss='';l.href=new URL('./vendor/maplibre/maplibre-gl.css?v=3.8.62',import.meta.url).href;root.appendChild(l);}
const webgl=()=>{try{const c=document.createElement('canvas');return !!(c.getContext('webgl2')||c.getContext('webgl'));}catch{return false;}};

const RADAR_KEY='wsp.dwd.map.radar.v1';
export function radarSmooth(){try{return globalThis.localStorage?.getItem(RADAR_KEY)!=='precise';}catch{return true;}}
function setRadarSmooth(v){try{globalThis.localStorage?.setItem(RADAR_KEY,v?'smooth':'precise');}catch{}}
/* F4: Radar (WeatherRouter raster_tile) und Verwaltungsgrenzen aus den OpenFreeMap-Vektordaten
   (OpenMapTiles-Schema „boundary“): Bundesländer Gold, Landkreise Bronze. */
export function radarFromResolution(r){
 const p=r?.resource?.payload;if(r?.status!=='ready'||r?.resource?.type!=='raster_tile'||typeof p?.tile_url!=='string'||!/^https:\/\//.test(p.tile_url))return null;
 return {tile_url:p.tile_url,tile_size:Number(p.tile_size)||256,max_zoom:Number(p.max_zoom)||18,attribution:typeof p.attribution==='string'?p.attribution:'DWD Radar über WeatherRouter',data_time:r.freshness?.data_time||r.data_time||null};
}
export function radarFromMosaic(r){
 if(!r||r.status==='unavailable'||!Array.isArray(r.layers))return null;
 const l=r.layers.find(x=>typeof x?.tile_url==='string'&&/^https:\/\//.test(x.tile_url)&&x.raster_plan?.plan_complete!==false&&
  (/^dwd(?:\/|$)/.test(x.source_id)||/^https:\/\/(?:brz-)?maps\.dwd\.de\//.test(x.tile_url)));
 if(!l)return null;
 const cov=l.coverage&&['west','south','east','north'].every(k=>Number.isFinite(l.coverage[k]))?{west:l.coverage.west,south:l.coverage.south,east:l.coverage.east,north:l.coverage.north}:null;
 return {tile_url:l.tile_url,tile_size:Number(l.tile_size)||256,max_zoom:Number(l.max_zoom)||18,attribution:typeof l.attribution==='string'?l.attribution:'DWD Radar über WeatherRouter',data_time:l.times?.valid_at||l.data_time||null,coverage:cov};
}
/* DWD zuerst (alle 5 min), OPERA aus dem WeatherRouter-Ringpuffer nur ergänzend: außerhalb der DWD-Abdeckung oder wenn DWD fehlt. */
export function operaPlan(radar,opera){
 if(!opera)return null;
 if(!radar)return {url:operaProtocolUrl(opera.tile_url,'-'),role:'fallback'};
 let policy=opera.policy;
 if(policy?.unknown)return null;
 /* Ältere WeatherRouter-Antwort ohne Ausschlüsse: DWD-Rechteck als Ausschluss, ohne Freigabe. */
 if(!policy||!policy.draw_exclusions.length)policy=radar.coverage?{draw_exclusions:[{scope:'bbox',bbox:radar.coverage}],dwd_nodata_mask:null,key:'cov:'+JSON.stringify(radar.coverage)}:null;
 if(!policy)return null;
 return {url:operaProtocolUrl(opera.tile_url,registerOperaPolicy(policy)),role:'outside',released:!!policy.dwd_nodata_mask};
}
function vectorSource(map){const src=map.getStyle?.()?.sources||{};return Object.keys(src).find(k=>src[k].type==='vector')||null;}
function addRadarAndBorders(map,state){
 const r=state.radar,style=map.getStyle();
 const before=style?.layers?.find(l=>l.type==='symbol'||l.id==='wsp-border-kreis'||l.id==='wsp-border-land'||l.id==='wsp-area-fill')?.id;
 const tpl=r?radarTileTemplate(r.tile_url):null;
 const raster=(id,url,opacity)=>{
  const src=map.getSource(id);
  /* Neuer Radarzeitpunkt: Kacheln austauschen statt Quelle zu löschen – das alte Bild bleibt stehen, bis das neue da ist. */
  if(src&&src._wspUrl!==url&&typeof src.setTiles==='function'){src.setTiles([url]);src._wspUrl=url;}
  if(!map.getSource(id)){map.addSource(id,{type:'raster',tiles:[url],tileSize:tpl.size,maxzoom:r.max_zoom,attribution:id==='wsp-radar'?r.attribution:undefined});map.getSource(id)._wspUrl=url;}
  if(!map.getLayer(id))map.addLayer({id,type:'raster',source:id,paint:{'raster-opacity':opacity,'raster-resampling':'nearest','raster-fade-duration':0}},before);
 };
 const op=operaPlan(r,state.opera);
 if(op?.url){
  const src=map.getSource('wsp-radar-opera');
  if(src&&src._wspUrl!==op.url&&typeof src.setTiles==='function'){src.setTiles([op.url]);src._wspUrl=op.url;}
  if(!map.getSource('wsp-radar-opera')){map.addSource('wsp-radar-opera',{type:'raster',tiles:[op.url],tileSize:state.opera.tile_size,maxzoom:state.opera.max_zoom,attribution:state.opera.attribution});map.getSource('wsp-radar-opera')._wspUrl=op.url;}
  if(!map.getLayer('wsp-radar-opera'))map.addLayer({id:'wsp-radar-opera',type:'raster',source:'wsp-radar-opera',paint:{'raster-opacity':0.6,'raster-resampling':'nearest','raster-fade-duration':0}},['wsp-radar-halo','wsp-radar'].find(id=>map.getLayer(id))||before);
 }else{if(map.getLayer('wsp-radar-opera'))map.removeLayer('wsp-radar-opera');if(map.getSource('wsp-radar-opera'))map.removeSource('wsp-radar-opera');}
 const halo=tpl&&radarHaloUrl(tpl.url);
 if(halo&&radarSmooth())raster('wsp-radar-halo',halo,0.84);
 if(r)raster('wsp-radar',(halo&&radarCoreUrl(tpl.url))||tpl.url,0.72);
 if(map.getLayer('wsp-radar-halo'))map.setLayoutProperty('wsp-radar-halo','visibility',radarSmooth()?'visible':'none');
 const vs=vectorSource(map);
 if(vs&&!map.getLayer('wsp-border-kreis'))map.addLayer({id:'wsp-border-kreis',type:'line',source:vs,'source-layer':'boundary',filter:['all',['==',['get','admin_level'],6],['!=',['get','maritime'],1]],paint:{'line-color':BRONZE,'line-width':['interpolate',['linear'],['zoom'],6,0.4,10,1.2],'line-opacity':0.75}});
 if(vs&&!map.getLayer('wsp-border-land'))map.addLayer({id:'wsp-border-land',type:'line',source:vs,'source-layer':'boundary',filter:['all',['==',['get','admin_level'],4],['!=',['get','maritime'],1]],paint:{'line-color':GOLD,'line-width':['interpolate',['linear'],['zoom'],5,1,10,2.6],'line-opacity':0.95}});
 if(vs&&!map.getLayer('wsp-border-state'))map.addLayer({id:'wsp-border-state',type:'line',source:vs,'source-layer':'boundary',filter:['all',['==',['get','admin_level'],2],['!=',['get','maritime'],1]],paint:{'line-color':'#bd9347','line-width':['interpolate',['linear'],['zoom'],4,1.4,10,3.8],'line-opacity':0.98}});
}
function addLayers(map,f,state={}){
 try{addRadarAndBorders(map,state.warningOnly?{...state,radar:null,opera:null}:state);}catch{}
 const add=(id,data)=>{if(map.getSource(id))map.getSource(id).setData(data);else map.addSource(id,{type:'geojson',data});};
 add('wsp-area',f.area);add('wsp-rings',f.rings);add('wsp-home',f.home);add('wsp-strike',f.strike);add('wsp-motion',f.motion);add('wsp-stations',f.stations);add('wsp-gauges',f.gauges);
 const layer=l=>{if(!map.getLayer(l.id))map.addLayer(l);};
 layer({id:'wsp-gauge-dot',type:'circle',source:'wsp-gauges',paint:{'circle-radius':5,'circle-color':['case',['==',['get','high'],1],'#ff5a4a','#2f7fd8'],'circle-stroke-color':'#e8eef5','circle-stroke-width':1.5}});
 layer({id:'wsp-gauge-label',type:'symbol',source:'wsp-gauges',layout:{'text-field':['get','label'],'text-font':['Noto Sans Regular'],'text-size':10,'text-offset':[0,1.1],'text-anchor':'top'},paint:{'text-color':'#cfe4ff','text-halo-color':'#0b1322','text-halo-width':1.2}});
 layer({id:'wsp-station-dot',type:'circle',source:'wsp-stations',paint:{'circle-radius':5,'circle-color':['case',['>=',['get','gust'],65],'#e0794f',['>',['get','rain'],0],'#4aa8ff','#e9cf96'],'circle-stroke-color':'#0b1322','circle-stroke-width':1.5}});
 layer({id:'wsp-station-label',type:'symbol',source:'wsp-stations',layout:{'text-field':['get','label'],'text-font':['Noto Sans Regular'],'text-size':10,'text-offset':[0,1.1],'text-anchor':'top','text-allow-overlap':false},paint:{'text-color':'#f1e3c2','text-halo-color':'#0b1322','text-halo-width':1.2}});
 layer({id:'wsp-motion-line',type:'line',source:'wsp-motion',filter:['!=',['get','part'],'rain'],layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':'#4aa8ff','line-width':3,'line-opacity':0.9}});
 layer({id:'wsp-motion-rain',type:'circle',source:'wsp-motion',filter:['==',['get','part'],'rain'],paint:{'circle-radius':6,'circle-color':'#4aa8ff','circle-opacity':0.85,'circle-stroke-color':'#e8eef5','circle-stroke-width':1.5}});
 layer({id:'wsp-area-fill',type:'fill',source:'wsp-area',paint:{'fill-color':GOLD,'fill-opacity':0.06}});
 add('wsp-warnings',{type:'FeatureCollection',features:(state.warnings||[]).filter(w=>w.geometry&&['active','upcoming','expired','cancelled','historical'].includes(w.period)).map(w=>({type:'Feature',geometry:w.geometry,properties:{id:w.id,level:w.level||0,period:w.period,selected:w.id===state.selectedWarning}}))});
 const warningColor=['match',['get','level'],1,'#ffeb3b',2,'#fb8c00',3,'#e53935',4,'#880e4f','#8c9aaa'];
 layer({id:'wsp-warnings-fill',type:'fill',source:'wsp-warnings',paint:{'fill-color':warningColor,'fill-opacity':['case',['get','selected'],0.35,0.16]}});
 layer({id:'wsp-warnings-line',type:'line',source:'wsp-warnings',paint:{'line-color':warningColor,'line-width':['case',['get','selected'],4,2],'line-opacity':0.94}});
 layer({id:'wsp-rings',type:'line',source:'wsp-rings',paint:{'line-color':['case',['get','outer'],GOLD,BRONZE],'line-width':['case',['get','outer'],2.4,1.2],'line-dasharray':['case',['get','outer'],['literal',[1]],['literal',[2,2]]],'line-opacity':0.95}});
 layer({id:'wsp-home',type:'circle',source:'wsp-home',paint:{'circle-radius':6,'circle-color':'#1c4fa8','circle-stroke-color':GOLD,'circle-stroke-width':2.5}});
 layer({id:'wsp-strike-halo',type:'circle',source:'wsp-strike',paint:{'circle-radius':13,'circle-color':'#f0c66c','circle-opacity':0.28}});
 layer({id:'wsp-strike',type:'circle',source:'wsp-strike',paint:{'circle-radius':6,'circle-color':'#f0c66c','circle-stroke-color':'#5b2f06','circle-stroke-width':1.5}});
}

const maps=new WeakMap();
const wrappedLon=x=>((x+180)%360+360)%360-180;
export function mapViewport(bounds){
 const west=bounds.getWest(),east=bounds.getEast();
 return {west:east-west>=360?-180:wrappedLon(west),south:Math.max(-90,bounds.getSouth()),east:east-west>=360?180:wrappedLon(east),north:Math.min(90,bounds.getNorth())};
}

export function refreshDwdRadar(c){
 if(maps.get(c)?.state?.warningOnly)return;
 const e=maps.get(c);if(!e?.map||!e.ready||e.busy)return;
 const now=Date.now(),viewport=mapViewport(e.map.getBounds()),key=Object.values(viewport).map(n=>n.toFixed(2)).join(',');
 if(key===e.radarKey&&now-e.radarAt<300000)return;
 e.busy=true;e.radarKey=key;e.radarAt=now;
 const fallback=async()=>{
  for(const cap of ['weather.precipitation.layer','weather.radar.precipitation']){
   const r=await resolveLatest(c,cap).then(radarFromResolution).catch(()=>null);
   if(r)return r;
  }
  return null;
 };
 let opera=null;
 void resolveRadarMosaic(c,undefined,viewport,Math.round(e.map.getZoom())).then(r=>{opera=operaLayerFromMosaic(r);if(opera)opera.policy=operaPolicyFromMosaic(r);return radarFromMosaic(r)||(r?.status==='unavailable'?null:fallback());},fallback).then(radar=>{
  if(maps.get(c)===e)updateDwdMap(c,{radar,opera});
 }).finally(()=>{e.busy=false;if(e.queued){e.queued=false;refreshDwdRadar(c);}});
}
/* Keep MapLibre's live source attribution and lifecycle, but place it adjacent to
   the map. A separate fallback covers pending/offline source metadata only. */
function mountMapCredits(ml,map,slot,foot,entry){
 const control=new ml.AttributionControl({compact:false});map.addControl(control);
 const native=slot.querySelector('.maplibregl-ctrl-attrib');
 const credits=document.createElement('div');credits.className='dwd-map-credits';credits.setAttribute('aria-label','Kartenquellen');
 const fallback=document.createElement('span');fallback.innerHTML=ATTRIBUTION;
 if(native)credits.append(native);credits.append(fallback);foot.after(credits);slot._credits=credits;
 const paint=()=>{fallback.hidden=!!native&&!native.classList.contains('maplibregl-attrib-empty')&&!!native.querySelector('.maplibregl-ctrl-attrib-inner')?.textContent.trim();};
 paint();if(native){entry.creditObserver=new MutationObserver(paint);entry.creditObserver.observe(native,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['class']});}
}
/* slot: sichtbares .dwd-map-slot-Element. state: {lat,lon,radius,lightning}. */
export async function mountDwdMap(c,slot,state,{style=readMapStyle(),styleObject=null}={}){
 if(!slot)return null;const cur=maps.get(c);
 if(cur&&cur.slot===slot&&cur.map){updateDwdMap(c,state);return cur.map;}
 destroyDwdMap(c);
 if(!Number.isFinite(state?.lat)||!Number.isFinite(state?.lon)){slot.dataset.mapState='no_location';return null;}
 if(!webgl()){slot.dataset.mapState='no_webgl';return null;}
 slot.dataset.mapState='loading';const entry={slot,map:null,style};maps.set(c,entry);
 try{
  const ml=await loadMapLibre();const selected=styleObject||globalThis.__WSP_MAP_STYLE_OVERRIDE__||await styleFor(style);if(maps.get(c)!==entry)return null;
  registerRadarHalo(ml);registerRadarOpera(ml);setOperaAuth(()=>haAccessToken(c._rawHass||c._hass));
  ensureCSS(c.shadowRoot);
  slot.innerHTML='<div class="dwd-map-body"><div class="dwd-map-canvas"></div></div>';
  /* Fußzeile (Radarzeit, Präzise/Weich, Quelle) unter der Kartenkachel: die Karte behält ihre volle Fläche. */
  let foot=slot.nextElementSibling?.classList?.contains('dwd-map-foot')?slot.nextElementSibling:null;
  if(!foot){foot=document.createElement('div');foot.className='dwd-map-foot dwd-map-foot-out';slot.after(foot);}
  foot.innerHTML='<span class="dwd-map-label">DWD-Karte · Beobachtungsraum '+clampRadius(state.radius)+' km</span>';slot._foot=foot;
  const f=mapFeatures(state);
  const map=new ml.Map({container:slot.querySelector('.dwd-map-canvas'),style:selected,bounds:f.bounds,fitBoundsOptions:{padding:18},attributionControl:false,dragRotate:false,pitchWithRotate:false,maxZoom:13,minZoom:4});
  entry.map=map;entry.state=state;mountMapCredits(ml,map,slot,foot,entry);
  map.touchZoomRotate.disableRotation();
  entry.touchGuard=guardTouches(map); /* Phantomfinger nach dem Drei-Finger-Screenshot zählen nicht mit */
  map.on('click','wsp-warnings-fill',event=>{const ids=[...new Set((event.features||[]).map(f=>f.properties?.id).filter(Boolean))];if(ids.length)entry.state.onWarningSelect?.(ids);});
  map.on('style.load',()=>{entry.styleReady=true;addLayers(map,mapFeatures(entry.state),entry.state);paintRadarControl(slot,entry);});
  map.on('load',()=>{entry.ready=entry.styleReady=true;addLayers(map,mapFeatures(entry.state),entry.state);paintRadarControl(slot,entry);slot.dataset.mapState='ready';refreshDwdRadar(c);});
  map.on('moveend',()=>{clearTimeout(entry.moveTimer);entry.moveTimer=setTimeout(()=>{if(maps.get(c)!==entry)return;if(entry.busy)entry.queued=true;else refreshDwdRadar(c);},240);});
  map.on('error',()=>{if(slot.dataset.mapState!=='ready')slot.dataset.mapState='style_error';});
  return map;
 }catch{if(maps.get(c)===entry){destroyDwdMap(c);slot.dataset.mapState='load_error';}return null;}
}
function paintRadarControl(slot,e){
 if(e.state?.warningOnly){const foot=slot?._foot;if(foot){const credits=[...new Set((e.state.warnings||[]).map(w=>w.geometry_attribution).filter(Boolean))];foot.textContent=(e.state.warningHistory?'Historische Warnflächen · ':'')+'Quelle: Deutscher Wetterdienst · Amtliche Warngebiete'+(credits.length?' · '+credits.join(' · '):'');}return;}
 if(!slot)return;const root=slot._foot||slot,r=e.state?.radar;let ctl=root.querySelector('.dwd-radar-ctl');
 const lab=root.querySelector('.dwd-map-label'),t=Date.parse(r?.data_time);
 const hasWarnings=e.state.warnings?.some(w=>w.geometry&&w.period==='active');
 if(lab){const hm=v=>new Date(v).toLocaleTimeString('de-DE',{hour:'2-digit',minute:'2-digit'}),op=operaPlan(r,e.state?.opera),to=Date.parse(e.state?.opera?.data_time);
 lab.textContent='DWD-Karte · '+(Number.isFinite(t)?'Radar '+hm(t)+(op?' DWD':'')+' · ':'')+(op&&Number.isFinite(to)?(op.role==='fallback'?'Radar '+hm(to)+' OPERA (DWD nicht verfügbar) · ':'OPERA '+hm(to)+' außerhalb DWD · '):'')+'Beobachtungsraum '+clampRadius(e.state.radius)+' km'+(hasWarnings?' · Warnflächen zum Standort':'');lab.title=hasWarnings?'Quelle: Deutscher Wetterdienst':'';}
 const foot=slot._foot||slot.querySelector('.dwd-map-foot');if(!foot)return;
 let source=foot.querySelector('.dwd-map-source');
 if(!source){source=document.createElement('small');source.className='dwd-map-source';foot.appendChild(source);}
 const radarSource=r?(radarSmooth()&&radarHaloUrl(r.tile_url)?'Datenbasis: Deutscher Wetterdienst, eigene Bearbeitung':'Quelle: Deutscher Wetterdienst'):null;
 const operaSource=operaPlan(r,e.state?.opera)?'Radar außerhalb DWD: EUMETNET OPERA':null;
 source.textContent=[hasWarnings?'Warnflächen · Quelle: Deutscher Wetterdienst':'',radarSource,operaSource].filter(Boolean).join(' · ');
 source.hidden=!source.textContent;
 if(!r||!radarHaloUrl(r.tile_url)){ctl?.remove();return;}
 if(!ctl){source.insertAdjacentHTML('beforebegin','<div class="dwd-radar-ctl" role="group" aria-label="Radardarstellung"><button type="button" data-radar-mode="precise"><span>Präzise</span></button><button type="button" data-radar-mode="smooth"><span>Weich</span></button></div>');ctl=root.querySelector('.dwd-radar-ctl');
  ctl.addEventListener('click',ev=>{const b=ev.target.closest('[data-radar-mode]');if(!b)return;ev.stopPropagation();setRadarSmooth(b.dataset.radarMode==='smooth');addRadarAndBorders(e.map,e.state);paintRadarControl(slot,e);});}
 const sm=radarSmooth();for(const b of ctl.querySelectorAll('[data-radar-mode]'))b.setAttribute('aria-pressed',String((b.dataset.radarMode==='smooth')===sm));
}
export function updateDwdMap(c,state){
 const e=maps.get(c);if(!e?.map)return;
 const old=e.state;
 const warnings=Object.hasOwn(state,'warnings')?state.warnings:e.state.warningOnly?e.state.warnings:dwdWarningSnapshot(c).items;
 const warningKey=JSON.stringify(warnings.map(w=>[w.id,w.sent,w.period]));
 e.state={...e.state,...state,warnings};
 if(!e.styleReady)return;
 if(warningKey===e.warningKey&&Object.keys(state).every(key=>old[key]===state[key]))return;
 e.warningKey=warningKey;
 if(Object.hasOwn(state,'radar')&&state.radar?.tile_url!==e.radarUrl){
  for(const id of ['wsp-radar','wsp-radar-halo']){const src=e.map.getSource(id);if(src&&typeof src.setTiles==='function'&&state.radar)continue;if(e.map.getLayer(id))e.map.removeLayer(id);if(src)e.map.removeSource(id);}
  e.radarUrl=state.radar?.tile_url;
 }
 addLayers(e.map,mapFeatures(e.state),e.state);paintRadarControl(e.slot,e);
}
export function destroyDwdMap(c){const e=maps.get(c);maps.delete(c);clearTimeout(e?.moveTimer);e?.creditObserver?.disconnect();e?.touchGuard?.stop();try{e?.map?.remove();}catch{}if(e?.slot){delete e.slot.dataset.mapState;e.slot._foot?.remove();e.slot._credits?.remove();delete e.slot._foot;delete e.slot._credits;}}
export function setDwdMapStyle(c,s){const e=maps.get(c);s=saveMapStyle(s);if(e?.map&&e.style!==s){e.style=s;void styleFor(s).then(st=>{if(maps.get(c)!==e||e.style!==s)return;e.styleReady=false;e.map.setStyle(st,{diff:false});});}return s;}

/* ---------- Einstellung mit Vorschaubildern ----------
   Ein unsichtbares Kartenfenster rendert jeden Stil einmal am HA-Standort; die Bilder bleiben nur im Speicher. */
const thumbs=new Map();let thumbRun=null;
export function mapStyleSetting(){
 const cur=readMapStyle();
 return '<div class="aie-setting dwd-map-style"><span>Kartenstil · DWD-Karte</span><div class="dwd-map-style-grid" role="radiogroup" aria-label="Kartenstil">'+Object.entries(MAP_STYLES).map(([id,s])=>'<button type="button" data-aie-map-style="'+id+'" role="radio" aria-checked="'+(id===cur)+'" aria-pressed="'+(id===cur)+'"><span class="dwd-map-thumb'+(s.dark?' is-dark':'')+'" data-dwd-map-thumb="'+id+'">'+(thumbs.get(id)?'<img src="'+thumbs.get(id)+'" alt="">':'')+'</span><b>'+s.label+'</b><small>'+s.sub+'</small></button>').join('')+'</div><small>Gilt im PRO-Modus für die DWD-Karte in den Wetter-Meldungen. Vorschau am HA-Standort; Kartendaten von OpenFreeMap/OpenStreetMap.</small></div>';
}
export async function renderMapStyleThumbs(root,{lat,lon}){
 if(thumbRun||!Number.isFinite(lat)||!Number.isFinite(lon)||!webgl())return;
 const paint=()=>{for(const [id,src] of thumbs){const t=root.querySelector('[data-dwd-map-thumb="'+id+'"]');if(t&&!t.querySelector('img'))t.innerHTML='<img src="'+src+'" alt="">';}};
 paint();if(thumbs.size===Object.keys(MAP_STYLES).length)return;
 thumbRun=(async()=>{let host,map;try{
  const ml=await loadMapLibre();host=document.createElement('div');host.style.cssText='position:fixed;left:-10000px;top:0;width:240px;height:150px';document.body.appendChild(host);
  const f=mapFeatures({lat:lat-0.06,lon,radius:34});/* Ausschnitt leicht nach Süden: Ortsnamen am Rand nicht abgeschnitten */
  for(const [id,s] of Object.entries(MAP_STYLES)){if(thumbs.has(id))continue;
   if(!map)map=new ml.Map({container:host,style:await styleFor(id),bounds:f.bounds,interactive:false,attributionControl:false,preserveDrawingBuffer:true,canvasContextAttributes:{preserveDrawingBuffer:true}});else map.setStyle(await styleFor(id));
   await new Promise((ok,fail)=>{const t=setTimeout(()=>fail(new Error('timeout')),15000);map.once('idle',()=>{clearTimeout(t);ok();});});
   try{thumbs.set(id,map.getCanvas().toDataURL('image/jpeg',0.72));}catch{}
   paint();}
 }catch{}finally{try{map?.remove();}catch{}host?.remove();thumbRun=null;}})();
 return thumbRun;
}
export function mapStyleClick(c,b){const id=b.dataset.aieMapStyle;if(!id)return false;const s=setDwdMapStyle(c,id);for(const n of b.closest('.dwd-map-style-grid')?.querySelectorAll('[data-aie-map-style]')||[]){const on=n.dataset.aieMapStyle===s;n.setAttribute('aria-checked',String(on));n.setAttribute('aria-pressed',String(on));}return true;}

export const dwdMapCSS=`
.dwd-map-slot{position:relative}
.dwd-map-slot[data-map-state=ready],.dwd-map-slot[data-map-state=loading]{display:flex;align-items:stretch;justify-content:initial;gap:0;padding:0;border-style:solid;background:#0b1322;overflow:hidden}
.dwd-map-slot[data-map-state=ready]>strong,.dwd-map-slot[data-map-state=ready]>small{display:none}
.dwd-map-body{position:relative;flex:1;min-height:180px}
.dwd-map-canvas,.dwd-map-canvas.maplibregl-map{position:absolute!important;inset:0}
.dwd-map-foot{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:5px;padding:4px 7px;background:#202e3d;text-align:left}
.dwd-map-foot.dwd-map-foot-out{background:transparent;padding:6px 2px 0}
.dwd-map-credits{min-width:0;margin:6px 2px 0;color:#c5d3e1;font:400 12px/1.5 system-ui;text-align:left;overflow-wrap:anywhere}
.dwd-map-credits .maplibregl-ctrl-attrib{float:none;margin:0;padding:0;background:transparent;color:inherit;font:inherit;border:0;border-radius:0;box-shadow:none;text-align:inherit;max-width:100%}
.dwd-map-credits .maplibregl-ctrl-attrib-inner{display:block;color:inherit;font:inherit}
.dwd-map-credits .maplibregl-ctrl-attrib-button{display:none!important}
.dwd-map-credits a,.dwd-map-credits .maplibregl-ctrl-attrib a{color:#d8bf8c;text-decoration:underline;text-underline-offset:2px}
.dwd-map-credits a:focus-visible{outline:2px solid #e8cd93;outline-offset:2px}
.dwd-map-credits [hidden]{display:none!important}
.dwd-radar-ctl{display:inline-flex;margin-inline-start:auto;border:1px solid #c9a765;border-radius:6px;overflow:hidden;background:#0b1322}
.dwd-map-foot .dwd-radar-ctl>button,.menu.menu[data-aie-dialog="fachkarte"] .menubox .dwd-radar-ctl>button{all:unset;cursor:pointer;display:grid;box-sizing:border-box;min-height:36px!important;padding:0!important;margin:0!important;font:600 11px/1.3 system-ui!important;color:#eef6ff!important}
.dwd-radar-ctl>button>span{display:grid;place-items:center;padding:4px 9px}
.menu.menu[data-aie-dialog="fachkarte"] .menubox .dwd-radar-ctl>button::before,.menu.menu[data-aie-dialog="fachkarte"] .menubox .dwd-radar-ctl>button::after{display:none!important}
.dwd-radar-ctl>button[aria-pressed="true"]>span{background:#215680}
.dwd-radar-ctl button:focus-visible{outline:2px solid #e8f4ff!important;outline-offset:-3px!important}
.dwd-map-label{color:#f1d395;font:600 11px/1.3 system-ui}
.dwd-map-source{flex:0 0 100%;min-height:2.6em;font:400 10px/1.3 system-ui;color:#d4deeb}
.dwd-map-slot[data-map-state=no_webgl]::after,.dwd-map-slot[data-map-state=load_error]::after,.dwd-map-slot[data-map-state=style_error]::after,.dwd-map-slot[data-map-state=no_location]::after{content:'Karte zurzeit nicht verfügbar';font:400 11px/1.4 system-ui;color:#c9cfd9}
.menu .aie-setting.dwd-map-style{display:block!important;grid-template-columns:none!important}
.menu .aie-setting.dwd-map-style>*{grid-column:auto!important}
.aie-setting.dwd-map-style>span{display:block;margin-bottom:4px}
.aie-setting.dwd-map-style>small{display:block;font:400 11px/1.4 system-ui;color:#9fb0c0}
.menu .dwd-map-style-grid{display:grid!important;grid-template-columns:repeat(auto-fill,minmax(98px,1fr))!important;gap:7px;width:100%!important;margin:6px 0 8px}
.menu .menubox .aie-setting .dwd-map-style-grid>button[data-aie-map-style]{justify-self:stretch!important;box-sizing:border-box!important;display:flex!important;flex-direction:column!important;align-items:stretch!important;justify-content:flex-start!important;gap:3px;width:100%!important;min-width:0!important;min-height:0!important;height:auto!important;margin:0!important;padding:5px!important;text-align:left!important;text-transform:none!important;letter-spacing:normal!important;border:1px solid #c8ccd455!important;border-radius:8px!important;background:#0d0f14aa!important;box-shadow:none!important;cursor:pointer}
.menu .menubox .dwd-map-style-grid>button::before,.menu .dwd-map-style-grid>button::after{display:none!important}
.menu .menubox .aie-setting .dwd-map-style-grid>button[data-aie-map-style][aria-pressed="true"]{border-color:${GOLD}!important;box-shadow:0 0 0 1px ${GOLD} inset!important}
.menu .menubox .dwd-map-thumb{display:block!important;aspect-ratio:8/5;width:100%!important;min-width:100%!important;align-self:stretch!important;max-width:none!important;height:auto!important;flex:none!important;border-radius:5px;overflow:hidden;background:linear-gradient(135deg,#e9edf1,#cfd7de)}
.menu .menubox .dwd-map-thumb.is-dark,.dwd-map-thumb.is-dark{background:linear-gradient(135deg,#1b2430,#0d131b)}
.dwd-map-thumb img{display:block;width:100%;height:100%;object-fit:cover}
.dwd-map-style-grid b{font:600 11px/1.2 system-ui;color:#eef1f5}
.dwd-map-style-grid small{font:400 9.5px/1.25 system-ui;color:#9fb0c0}
`;
