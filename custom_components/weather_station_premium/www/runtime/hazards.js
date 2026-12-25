import {warningPeriod} from './warning-assessment.js?v=3.8.61';
import {hazardArtwork} from './warning-artwork.js?v=3.8.61';
/* Priorisierte Gefahren · Weather Station Premium by Christian Köhler.
   Bündelt amtliche DWD-Warnungen, DWD-Straßenmessung/-prognose und die eigene Station (AIE)
   zu einer nach Gefährlichkeit sortierten Liste. Reine Logik, keine Abrufe.
   Rangfolge nach Christians Vorgabe: Blitzeis/Glatteis, Eis, Schnee, Frost sowie Sturm/Sturmböen
   stehen vorn; schwere Sturm-/Orkanböen werden nach DWD-Böenstufen eingeordnet. */

/* DWD-Böenstufen (km/h): Windböen ab 50, Sturmböen ab 65, schwere Sturmböen ab 90,
   orkanartige Böen ab 105, Orkanböen ab 120. */
export const GUST_CLASSES=[[120,'orkan','Orkanböen'],[105,'orkanartig','Orkanartige Böen'],[90,'schwere_sturmboeen','Schwere Sturmböen'],[65,'sturmboeen','Sturmböen'],[50,'windboeen','Windböen']];
export const HAZARD_RANK={pollen:15,black_ice:100,orkan:96,ice:90,orkanartig:86,storm_surge:84,flood:70,heat:42,uv:25,snow:80,schwere_sturmboeen:76,freezing_wet:72,frost:60,sturmboeen:56,thunder:50,heavy_rain:45,windboeen:30,fog:20};
export const HAZARD_TITLE={pollen:'Starker Pollenflug',black_ice:'Blitzeis / Glatteis',storm_surge:'Sturmflut',flood:'Hochwasser',heat:'Hitze',uv:'Hohe UV-Strahlung',ice:'Eisglätte',snow:'Schnee / Schneeglätte',freezing_wet:'Überfrierende Nässe',frost:'Frost / Reifglätte',thunder:'Gewitter',heavy_rain:'Starkregen',fog:'Nebel',
 orkan:'Orkanböen',orkanartig:'Orkanartige Böen',schwere_sturmboeen:'Schwere Sturmböen',sturmboeen:'Sturmböen',windboeen:'Windböen'};
export const HAZARD_ICON={pollen:'✿',black_ice:'⚠',storm_surge:'≋',flood:'≋',heat:'☀',uv:'☀',ice:'❄',snow:'❄',freezing_wet:'❄',frost:'✱',thunder:'ϟ',heavy_rain:'☔',fog:'≋',orkan:'⇶',orkanartig:'⇶',schwere_sturmboeen:'⇶',sturmboeen:'⇶',windboeen:'〰'};
/* Stärke der Quelle: amtliche Warnung vor Messung vor Prognose vor eigener Einschätzung. */
const SOURCE_RANK={warning:4,measured:3,forecast:2,possible:1};
const SOURCE_LABEL={warning:'Amtliche Warnung',measured:'Gemessen',forecast:'Vorhergesagt',possible:'Möglich'};

const num=v=>typeof v==='number'&&Number.isFinite(v)?v:typeof v==='string'&&v.trim()!==''&&Number.isFinite(Number(v))?Number(v):null;
export function gustClass(kmh){const v=num(kmh);if(v===null)return null;const c=GUST_CLASSES.find(([min])=>v>=min);return c?c[1]:null;}

/* DWD-Warnereignis (Text) → Gefahr. Reihenfolge wichtig: spezifisch vor allgemein. */
export function warningHazard(w){
 const t=String((w?.event||'')+' '+(w?.headline||'')).toUpperCase();
 if(/STURMFLUT|STORM SURGE/.test(t))return 'storm_surge';
 if(/HOCHWASSER|ÜBERSCHWEMMUNG|FLOOD/.test(t))return 'flood';
 if(/HITZE/.test(t))return 'heat';
 if(/UV-STRAHLUNG|UV-INDEX/.test(t))return 'uv';
 if(/GLATTEIS|BLITZEIS|GEFRIERENDE[MNRS]? (REGEN|SPRÜH|NIESEL)/.test(t))return 'black_ice';
 if(/ORKANBÖEN|ORKAN\b/.test(t)&&!/ORKANARTIG/.test(t))return 'orkan';
 if(/ORKANARTIG/.test(t))return 'orkanartig';
 if(/SCHWERE STURMBÖEN|EXTREME STURM/.test(t))return 'schwere_sturmboeen';
 if(/STURMBÖEN|STURM\b/.test(t))return 'sturmboeen';
 if(/GLÄTTE|EISGLÄTTE|GLAETTE/.test(t))return 'ice';
 if(/SCHNEE|SCHNEEVERWEHUNG/.test(t))return 'snow';
 if(/FROST/.test(t))return 'frost';
 if(/GEWITTER/.test(t))return 'thunder';
 if(/STARKREGEN|DAUERREGEN|UNWETTER.*REGEN/.test(t))return 'heavy_rain';
 if(/WINDBÖEN/.test(t))return 'windboeen';
 if(/NEBEL/.test(t))return 'fog';
 return null;
}
const ROAD_KIND={black_ice:'black_ice',ice:'ice',snow:'snow',freezing_wet:'freezing_wet',frost:'frost'};
const AIE_FLAG={uv_high:'uv',freezing_rain_possible:'black_ice',ice:'ice',sunrise_ice_possible:'frost',hoarfrost_possible:'frost',snow_possible:'snow',sleet_possible:'snow',thunderstorm:'thunder',heavy_rain:'heavy_rain',fog_possible:'fog'};

/* MOSMIX-Prognose (12 h) → vorhergesagte Gefahren. Reihen: [{t:ms, v:Zahl|null}].
   Böen FX1 in m/s (×3,6 → km/h), Wetter ww (WMO), Temperatur TTT °C, Niederschlag RR1c mm. */
export const WW_HAZARD=code=>{const c=num(code);if(c===null)return null;
 if([56,57,66,67].includes(c))return 'black_ice';
 if((c>=70&&c<=79)||c===85||c===86||c===68||c===69||c===83||c===84)return 'snow';
 if(c>=95&&c<=99)return 'thunder';
 if(c===65||c===82||c===81)return 'heavy_rain';
 if(c>=40&&c<=49)return 'fog';
 return null;};
const WET_WW=c=>c!==null&&((c>=50&&c<=69)||(c>=80&&c<=84));
export const HEAT_C=30,UV_HIGH=8;
/* UV-Tageshöchstwert (beliebige freigegebene Quelle über WeatherRouter) → Gefahr ab „sehr hoch“ (8). */
export function uvHazard(value){const v=num(value);return v!==null&&v>=UV_HIGH?{id:'uv',t:0,detail:'UV-Index heute bis '+Math.round(v)+(v>=11?' (extrem)':' (sehr hoch)')}:null;}
export function forecastHazards({gusts=[],codes=[],temps=[],precip=[],hours=12,now=Date.now()}={}){
 const end=now+hours*3600000,inW=p=>p&&Number.isFinite(p.t)&&p.t>=now-1800000&&p.t<=end&&num(p.v)!==null;
 const hm=t=>{const d=new Date(t);return String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0');};
 const out=new Map(),put=(id,t,detail)=>{if(!out.has(id)||t<out.get(id).t)out.set(id,{id,t,detail});};
 const g=gusts.filter(inW);
 if(g.length){const top=g.reduce((a,b)=>num(b.v)>num(a.v)?b:a);const kmh=num(top.v)*3.6,gc=gustClass(kmh);
  if(gc){const first=g.find(p=>gustClass(num(p.v)*3.6)===gc);put(gc,first.t,HAZARD_TITLE[gc]+' bis '+Math.round(kmh)+' km/h ab '+hm(first.t)+' (DWD MOSMIX)');}}
 for(const p of codes.filter(inW)){const id=WW_HAZARD(p.v);if(id)put(id,p.t,HAZARD_TITLE[id]+' ab '+hm(p.t)+' (DWD MOSMIX)');}
 const tAt=t=>{const x=temps.filter(inW).reduce((a,b)=>!a||Math.abs(b.t-t)<Math.abs(a.t-t)?b:a,null);return x?num(x.v):null;};
 for(const p of codes.filter(inW)){const c=num(p.v),tt=tAt(p.t);if(WET_WW(c)&&tt!==null&&tt<=0.5&&!out.has('black_ice'))put('freezing_wet',p.t,'Niederschlag bei '+String(Math.round(tt*10)/10).replace('.',',')+' °C ab '+hm(p.t)+' (DWD MOSMIX)');}
 for(const p of precip.filter(inW)){const tt=tAt(p.t);if(num(p.v)>=0.1&&tt!==null&&tt<=0.5&&!out.has('black_ice')&&!out.has('freezing_wet')&&!out.has('snow'))put('freezing_wet',p.t,'Niederschlag bei '+String(Math.round(tt*10)/10).replace('.',',')+' °C ab '+hm(p.t)+' (DWD MOSMIX)');}
 const cold=temps.filter(inW).find(p=>num(p.v)<=0);if(cold)put('frost',cold.t,'Frost ab '+hm(cold.t)+' (DWD MOSMIX)');
 const hot=temps.filter(inW).reduce((m,p)=>num(p.v)>=HEAT_C&&(!m||num(p.v)>num(m.v))?p:m,null);if(hot)put('heat',hot.t,'Hitze bis '+Math.round(num(hot.v))+' °C um '+hm(hot.t)+' (DWD MOSMIX)');
 return [...out.values()].sort((a,b)=>a.t-b.t);
}

/* road = assessRoad()-Ergebnis, warnings = dwdWarningSnapshot().items, flags = AIE-Zustände,
   gust = aktuelle Böe der eigenen Station in km/h. Ergebnis: sortierte, deduplizierte Liste. */
export function assessHazards({road=null,warnings=[],flags=[],gust=null,forecast=[],stations=[],gauges=[]}={}){
 const by=new Map();
 const add=(id,source,detail)=>{if(!id||!(id in HAZARD_RANK))return;const prev=by.get(id);
  if(!prev||SOURCE_RANK[source]>SOURCE_RANK[prev.source])by.set(id,{id,source,detail,rank:HAZARD_RANK[id],title:HAZARD_TITLE[id],icon:HAZARD_ICON[id],source_label:SOURCE_LABEL[source]});};
 for(const w of Array.isArray(warnings)?warnings:[]){if(w?.period!=='active'||w?.relevance&&w.relevance!=='local')continue;add(warningHazard(w),'warning',w.headline||w.event||'');const row=by.get(warningHazard(w));if(row&&w.source_label)row.source_label=w.source_label;}
 if(road&&road.level&&road.level!=='none'&&ROAD_KIND[road.kind])add(ROAD_KIND[road.kind],road.level,(road.evidence||[]).slice(-1)[0]||road.label||'');
 for(const f of Array.isArray(flags)?flags:[])add(AIE_FLAG[f],'possible','Eigene Station');
 for(const f of Array.isArray(forecast)?forecast:[])add(f.id,'forecast',f.detail);
 const g=num(gust),gc=gustClass(g);
 if(gc)add(gc,'measured','Böe '+Math.round(g)+' km/h an der eigenen Station');
 else if(flags.includes?.('storm')||flags.includes?.('storm_gust'))add('sturmboeen','possible','Eigene Station: Sturm');
 /* Stationsring: gemessene Böen und gefrierender Niederschlag an DWD-Stationen im Beobachtungsraum. */
 for(const st of Array.isArray(stations)?stations:[]){const sg=num(st?.wind_gust_kmh),sc=gustClass(sg),where=' an Station '+(st.name||st.station_id||'')+(num(st.distance_km)!==null?' ('+Math.round(st.distance_km)+' km)':'');
  if(sc)add(sc,'measured','Böe '+Math.round(sg)+' km/h'+where);
  const rr=num(st?.precipitation_10min_mm),tt=num(st?.temperature_c);if(rr!==null&&rr>0&&tt!==null&&tt<=0.5)add('freezing_wet','measured','Niederschlag bei '+String(Math.round(tt*10)/10).replace('.',',')+' °C'+where);}
 /* Pegel: nur die WSV-eigene Einstufung (über MHW bzw. Höchstem Schifffahrtswasserstand) zählt. */
 for(const p of Array.isArray(gauges)?gauges:[]){const hi=p?.state_mnw_mhw==='high',hsw=p?.state_nsw_hsw==='high';if(!hi&&!hsw)continue;
  add('flood','measured','Pegel '+(p.name||'')+(p.water?' ('+p.water+')':'')+': '+p.water_level_cm+' cm'+(hi?', über mittlerem Hochwasser':'')+(hsw?', über Höchstem Schifffahrtswasserstand':'')+(p.trend?', '+p.trend:''));}
 return [...by.values()].sort((a,b)=>b.rank-a.rank||SOURCE_RANK[b.source]-SOURCE_RANK[a.source]);
}

const esc=v=>String(v??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
/* Kompakte Leiste über den Wetter-Meldungen; leer, wenn keine Gefahr vorliegt. */
export function hazardsMarkup(list,{max=3,asset=null}={}){
 if(!list?.length)return '';
 const top=list.slice(0,max),more=list.length-top.length;

 return '<div class="dwd-hazards" role="status" aria-label="Priorisierte Gefahren">'+top.map(h=>'<'+(h.source==='warning'?'button type="button" data-open-dwd-warnings':'span')+' class="dwd-hazard" data-hazard="'+esc(h.id)+'" data-source="'+esc(h.source)+'" title="'+esc(h.detail)+'">'+(asset?'<img src="'+esc(asset(hazardArtwork(h.id)))+'" alt="">':'')+'<span>'+esc(h.title)+'<small>'+esc(h.source_label)+'</small></span></'+(h.source==='warning'?'button':'span')+'>').join('')+(more>0?'<span class="dwd-hazard more">+'+more+'</span>':'')+'</div>';
}
export const hazardsCSS=`.dwd-hazards{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 8px}
.dwd-hazards-top:empty{display:none}
/* Amtliche Warnungen und Gefahren über den Zustandssymbolen (eigene Zeile „warn“ im Kopf, nur wenn etwas anzuzeigen ist). */
.shell>header>.wsp-warn-top{grid-area:warn;min-width:0;display:flex;flex-direction:column;gap:6px;position:relative;z-index:12}
.shell>header>.wsp-warn-top .dwd-warning-banner{margin:0}
.shell>header>.wsp-warn-top .dwd-hazards{margin:0}
.shell>header>.wsp-warn-top:not(:has(>.dwd-warning-banner:not([hidden]))):not(:has(>.dwd-hazards-top:not(:empty))),.shell[data-preset=dwd_overview]>header>.wsp-warn-top:not(:has(>.dwd-hazards-top:not(:empty))){display:none}
.dwd-hazard{display:inline-flex;align-items:center;gap:6px;padding:4px 10px;border-radius:999px;border:1px solid rgba(214,178,96,.55);background:rgba(20,26,36,.82);color:#f1e3c2;font-size:13px;line-height:1.2}
.dwd-hazard b{font-weight:400}
.dwd-hazard small{opacity:.72;font-size:11px}
.dwd-hazard[data-source="warning"],.dwd-hazard[data-source="measured"]{border-color:#ba9b62;background:linear-gradient(180deg,#233849,#102032);color:#f1e3c2}
.dwd-hazard>img{width:32px;height:32px;object-fit:contain;flex:none}.dwd-hazard>span{display:grid;gap:2px}.dwd-hazard small{display:block;font-size:10px}.dwd-hazard{border-radius:8px;min-height:40px;padding:4px 8px}
.dwd-hazard[data-hazard="black_ice"],.dwd-hazard[data-hazard="orkan"]{border-color:#ff5a4a;box-shadow:0 0 0 1px rgba(255,90,74,.35)}
.dwd-hazard.more{border-style:dashed}`;

/* Hochwasser/Sturmflut (LHP/NINA über WeatherRouter, Fähigkeit natural_hazards.flood.warning).
   Nur punktgenau gefilterte Antworten werden verwendet; kein Raten aus einem Landesfeed. */
export const FLOOD_CAPABILITY='natural_hazards.flood.warning';
export function floodWarnings(raw,now=Date.now()){
 if(raw?.status!=='ready'||raw?.resource?.type!=='hazard_feed')return [];
 const p=raw.resource.payload||{},diagnostics=p.source_diagnostics||[],single=p.spatial_filter;
 return (Array.isArray(p.events)?p.events:[]).filter(e=>{
  const sf=single||diagnostics.find(s=>s.provider_id===e.provenance?.provider_id)?.spatial_filter;
  return sf?.mode==='point'&&typeof e?.headline==='string'&&(!e.status||e.status==='actual')&&!['cancel','cancelled'].includes(e.message_type);
 }).map((e,i)=>{const end=Date.parse(e.expires||e.ends||''),start=Date.parse(e.onset||e.effective||'');
  return {...e,id:e.id||'flood:'+i,event:String(e.event||e.hazard_type||'Hochwasser'),headline:e.headline,
   period:warningPeriod(e,now),relevance:'local',
   source_label:e.provenance?.attribution||'LHP/NINA · amtliche Hochwasserinformation',provider:e.provenance?.provider_id||'nina_flood',level:null,
   from:e.onset||e.effective,until:e.expires||e.ends,area:e.area_desc,sender:e.sender_name||'BBK / warnung.bund.de',description:e.description,instruction:e.instruction};
 });
}

/* Pollen (CAMS Europe über WeatherRouter, modelliert, Körner/m³). Ab „hoch“ als Gefahr. */
export const POLLEN_CAPS={'pollen.birch':['Birke',50],'pollen.grass':['Gräser',50],'pollen.alder':['Erle',50],'pollen.mugwort':['Beifuß',30],'pollen.ragweed':['Ambrosia',20]};
export function pollenHazard(values){
 const hits=Object.entries(POLLEN_CAPS).map(([cap,[name,lim]])=>[name,num(values?.[cap]),lim]).filter(([,v,lim])=>v!==null&&v>=lim);
 return hits.length?{id:'pollen',t:0,detail:hits.map(([n,v])=>n+' '+Math.round(v)+' Körner/m³').join(' · ')+' (CAMS-Modell)'}:null;
}
