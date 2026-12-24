/* Native master availability is explicit. Never invent detail by upscaling. */
export const GRAPHIC_QUALITIES=['normal','high','extra'];
export const GRAPHIC_LABELS={normal:'Normal',high:'High',extra:'Extra High'};
const BLOOD=['01-partial-half','02-partial-crescent','03-total-early','04-total-bright','05-total-deep','06-total-late','07-egress-crescent','08-egress-half'];
export const GRAPHIC_MASTERS=new Set([...Array.from({length:8},(_,i)=>'moon-'+i),'wsp-brand-lockup','system-chevron-left','system-chevron-right',...BLOOD.map(n=>'astronomy/blood-moon/blood-moon-'+n)]);
const FIXED_NATIVE_PNG=new Set(['sensor-eye-open','sensor-eye-closed']);
export function normalizeGraphicQuality(q){return GRAPHIC_QUALITIES.includes(q)?q:'high';}
export function graphicQualityKey(c){const x=c._config||{};return 'wsp.graphics.quality:'+JSON.stringify(x.storage_key?[x.storage_key]:[x.title||'Wetterstation',...Object.entries(x.entities||{}).sort(([a],[b])=>a.localeCompare(b))]);}
export function readGraphicQuality(c){try{return normalizeGraphicQuality(globalThis.localStorage?.getItem(graphicQualityKey(c)));}catch{return 'high';}}
export function saveGraphicQuality(c,q){q=normalizeGraphicQuality(q);try{globalThis.localStorage?.setItem(graphicQualityKey(c),q);}catch{}return q;}
export function graphicMasterName(path){let n=String(path).split('?')[0];if(n.includes('/assets/'))n=n.split('/assets/').pop();n=n.replace(/^quality\/(normal|high)\//,'').replace(/\.(png|webp|svg)$/,'');if(n==='system-chevron-silver'||n==='gewitterradar-chevron-left-silver-hires')n='system-chevron-left';if(n==='gewitterradar-chevron-right-silver-hires')n='system-chevron-right';return GRAPHIC_MASTERS.has(n)?n:null;}
export function graphicPath(n,q){
 const master=graphicMasterName(n);if(!master)return null;
 q=normalizeGraphicQuality(q);
 // The 640 px Normal lockup is below the resolution floor at the 214 px header size.
 const tier=q==='normal'&&master==='wsp-brand-lockup'?'high':q;
 return (tier==='extra'?master+'.png':'quality/'+tier+'/'+master+'.webp')+'?v=3.8.56';
}
export function graphicAsset(n,q='high'){
 const path=graphicPath(n,q)||n+(FIXED_NATIVE_PNG.has(n)?'.png':'.webp');
 return new URL('./assets/'+path,import.meta.url).href;
}
export function paintGraphicQuality(root,q){for(const img of root?.querySelectorAll('img[src]')||[]){const path=graphicPath(img.getAttribute('src'),q);if(path){const url=new URL('./assets/'+path,import.meta.url).href;if(img.src!==url)img.src=url;}}}
export function graphicQualityMarkup(c){const q=normalizeGraphicQuality(c._graphicQuality);return '<div class="aie-setting aie-icon-size"><span>Grafikqualität</span><div class="aie-size-options" role="group" aria-label="Grafikqualität">'+GRAPHIC_QUALITIES.map(v=>'<button type="button" data-aie-graphic-quality="'+v+'" aria-pressed="'+(v===q)+'">'+GRAPHIC_LABELS[v]+'</button>').join('')+'</div><small>Normal · ressourcenschonend · High · hohe Auflösung · Extra High · native Originalauflösung. Gilt für verfügbare Hi-Res-Master, unabhängig von der Wetter-Icon-Größe. Speicherung pro Browser und Karte.</small></div>';}
