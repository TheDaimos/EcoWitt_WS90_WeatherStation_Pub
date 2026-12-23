/* Priorisierte Gefahren · Weather Station Premium by Christian Köhler.
   Bündelt amtliche DWD-Warnungen, DWD-Straßenmessung/-prognose und die eigene Station (AIE)
   zu einer nach Gefährlichkeit sortierten Liste. Reine Logik, keine Abrufe.
   Rangfolge nach Christians Vorgabe: Blitzeis/Glatteis, Eis, Schnee, Frost sowie Sturm/Sturmböen
   stehen vorn; schwere Sturm-/Orkanböen werden nach DWD-Böenstufen eingeordnet. */

/* DWD-Böenstufen (km/h): Windböen ab 50, Sturmböen ab 65, schwere Sturmböen ab 90,
   orkanartige Böen ab 105, Orkanböen ab 120. */
export const GUST_CLASSES=[[120,'orkan','Orkanböen'],[105,'orkanartig','Orkanartige Böen'],[90,'schwere_sturmboeen','Schwere Sturmböen'],[65,'sturmboeen','Sturmböen'],[50,'windboeen','Windböen']];
export const HAZARD_RANK={black_ice:100,orkan:96,ice:90,orkanartig:86,snow:80,schwere_sturmboeen:76,freezing_wet:72,frost:60,sturmboeen:56,thunder:50,heavy_rain:45,windboeen:30,fog:20};
export const HAZARD_TITLE={black_ice:'Blitzeis / Glatteis',ice:'Eisglätte',snow:'Schnee / Schneeglätte',freezing_wet:'Überfrierende Nässe',frost:'Frost / Reifglätte',thunder:'Gewitter',heavy_rain:'Starkregen',fog:'Nebel',
 orkan:'Orkanböen',orkanartig:'Orkanartige Böen',schwere_sturmboeen:'Schwere Sturmböen',sturmboeen:'Sturmböen',windboeen:'Windböen'};
export const HAZARD_ICON={black_ice:'⚠',ice:'❄',snow:'❄',freezing_wet:'❄',frost:'✱',thunder:'ϟ',heavy_rain:'☔',fog:'≋',orkan:'⇶',orkanartig:'⇶',schwere_sturmboeen:'⇶',sturmboeen:'⇶',windboeen:'〰'};
/* Stärke der Quelle: amtliche Warnung vor Messung vor Prognose vor eigener Einschätzung. */
const SOURCE_RANK={warning:4,measured:3,forecast:2,possible:1};
const SOURCE_LABEL={warning:'Amtliche Warnung',measured:'Gemessen',forecast:'Vorhergesagt',possible:'Möglich'};

const num=v=>typeof v==='number'&&Number.isFinite(v)?v:typeof v==='string'&&v.trim()!==''&&Number.isFinite(Number(v))?Number(v):null;
export function gustClass(kmh){const v=num(kmh);if(v===null)return null;const c=GUST_CLASSES.find(([min])=>v>=min);return c?c[1]:null;}

/* DWD-Warnereignis (Text) → Gefahr. Reihenfolge wichtig: spezifisch vor allgemein. */
export function warningHazard(w){
 const t=String((w?.event||'')+' '+(w?.headline||'')).toUpperCase();
 if(/GLATTEIS|BLITZEIS|GEFRIERENDE?R? (REGEN|SPRÜH|NIESEL)/.test(t))return 'black_ice';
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
const AIE_FLAG={freezing_rain_possible:'black_ice',ice:'ice',sunrise_ice_possible:'frost',hoarfrost_possible:'frost',snow_possible:'snow',sleet_possible:'snow',thunderstorm:'thunder',heavy_rain:'heavy_rain',fog_possible:'fog'};

/* road = assessRoad()-Ergebnis, warnings = dwdWarningSnapshot().items, flags = AIE-Zustände,
   gust = aktuelle Böe der eigenen Station in km/h. Ergebnis: sortierte, deduplizierte Liste. */
export function assessHazards({road=null,warnings=[],flags=[],gust=null}={}){
 const by=new Map();
 const add=(id,source,detail)=>{if(!id||!(id in HAZARD_RANK))return;const prev=by.get(id);
  if(!prev||SOURCE_RANK[source]>SOURCE_RANK[prev.source])by.set(id,{id,source,detail,rank:HAZARD_RANK[id],title:HAZARD_TITLE[id],icon:HAZARD_ICON[id],source_label:SOURCE_LABEL[source]});};
 for(const w of Array.isArray(warnings)?warnings:[]){if(w?.period==='expired')continue;add(warningHazard(w),'warning',w.headline||w.event||'');}
 if(road&&road.level&&road.level!=='none'&&ROAD_KIND[road.kind])add(ROAD_KIND[road.kind],road.level,(road.evidence||[]).slice(-1)[0]||road.label||'');
 for(const f of Array.isArray(flags)?flags:[])add(AIE_FLAG[f],'possible','Eigene Station');
 const g=num(gust),gc=gustClass(g);
 if(gc)add(gc,'measured','Böe '+Math.round(g)+' km/h an der eigenen Station');
 else if(flags.includes?.('storm')||flags.includes?.('storm_gust'))add('sturmboeen','possible','Eigene Station: Sturm');
 return [...by.values()].sort((a,b)=>b.rank-a.rank||SOURCE_RANK[b.source]-SOURCE_RANK[a.source]);
}

const esc=v=>String(v??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
/* Kompakte Leiste über den Wetter-Meldungen; leer, wenn keine Gefahr vorliegt. */
export function hazardsMarkup(list,{max=3}={}){
 if(!list?.length)return '';
 const top=list.slice(0,max),more=list.length-top.length;
 return '<div class="dwd-hazards" role="status" aria-label="Priorisierte Gefahren">'+top.map(h=>'<span class="dwd-hazard" data-hazard="'+esc(h.id)+'" data-source="'+esc(h.source)+'" title="'+esc(h.detail)+'"><b aria-hidden="true">'+esc(h.icon)+'</b>'+esc(h.title)+'<small>'+esc(h.source_label)+'</small></span>').join('')+(more>0?'<span class="dwd-hazard more">+'+more+'</span>':'')+'</div>';
}
export const hazardsCSS=`.dwd-hazards{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 8px}
.dwd-hazard{display:inline-flex;align-items:center;gap:6px;padding:4px 10px;border-radius:999px;border:1px solid rgba(214,178,96,.55);background:rgba(20,26,36,.82);color:#f1e3c2;font-size:13px;line-height:1.2}
.dwd-hazard b{font-weight:400}
.dwd-hazard small{opacity:.72;font-size:11px}
.dwd-hazard[data-source="warning"],.dwd-hazard[data-source="measured"]{border-color:#e0794f;background:rgba(80,28,18,.72);color:#ffe3d3}
.dwd-hazard[data-hazard="black_ice"],.dwd-hazard[data-hazard="orkan"]{border-color:#ff5a4a;box-shadow:0 0 0 1px rgba(255,90,74,.35)}
.dwd-hazard.more{border-style:dashed}`;
