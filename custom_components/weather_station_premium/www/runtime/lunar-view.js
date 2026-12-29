/* Weather Station Premium · Dynamic Lunar Engine adapter for the card (WSP-LUNAR-ENGINE-001)
   Christian Köhler, ursprünglicher Schöpfer und Projektgründer.

   Moon images in the card are ordinary <img>/<image> elements with a data-lunar attribute:
     data-lunar="canon:<0..7>"          phase legend (named phases, documented legend orientation)
     data-lunar="now"                   actual moon now (local ephemeris, zenith-up when the HA location exists)
     data-lunar="phase:<deg>:<w|n>"     given phase angle, waxing (w) / waning (n), legend orientation
     data-lunar="sky:<pct>:<w|n>"       given illumination (e.g. WeatherRouter) in the actual orientation
   Orientation rule (owner decision 29.12.2026): phase overview = uniform legend orientation;
   current moon, live sky and WeatherRouter moon view = actual orientation for time and HA location.
   bindLunarImages() renders each one once through the shared engine and sets an object URL.
   Tile size follows the element's laid-out size (data-lunar-css is only the fallback while hidden);
   a ResizeObserver re-renders on growth. URLs of elements removed by re-rendered markup are released
   at the next bind, so object URLs stay bounded over days.
   Elements keep their CSS, filters, layout and event handling; nothing else changes.
   No timer: callers bind after their own (minute/state) updates; unchanged states hit the cache. */
import {sharedLunarEngine,lunarNow,canonicalPhase} from './lunar-engine/lunar-engine.js?v=3.9.2';

export const LUNAR_PLACEHOLDER='data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
const D2R=Math.PI/180;
const fin=Number.isFinite;
function position(card){const lat=+card?._hass?.config?.latitude,lon=+card?._hass?.config?.longitude;return fin(lat)&&fin(lon)&&Math.abs(lat)<=90&&Math.abs(lon)<=180&&!(card?._hass?.config?.latitude==null)?{lat,lon}:null;}
export function lunarHemisphere(card){const p=position(card);return p&&p.lat<0?'south':'north';}
/** Display state of the moon now. External illumination (WeatherRouter) may refine the fraction. */
export function lunarStateNow(card,now=Date.now(),router=null){
 const p=position(card);
 const ext=router&&fin(router.illumination_percent)?{fraction:router.illumination_percent/100,waxing:typeof router.phase==='string'?/waxing|first_quarter/.test(router.phase):undefined,source:'weather_router'}:{};
 const s=lunarNow(now,p?.lat,p?.lon,ext);
 if(s&&!p){s.rotation=lunarHemisphere(card)==='south'?Math.PI:0;s.orientation='celestial-north-up-fallback';}
 return s;
}
export function lunarStateFor(spec,card,now){
 const s=String(spec||'');
 if(s==='now')return lunarStateNow(card,now,card?._lunarRouter||null);
 let m=s.match(/^canon:([0-7])$/);if(m)return canonicalPhase(+m[1],lunarHemisphere(card));
 // sky:<illumination %>:<w|n> – a given illumination (e.g. a WeatherRouter value) shown in the moon's actual
 // orientation at this time and HA location (parallactic angle; north-up fallback without location)
 m=s.match(/^sky:(-?[\d.]+):([wn])$/);
 if(m&&fin(+m[1])){const pct=Math.max(0,Math.min(100,+m[1]));const st=lunarStateNow(card,now,{illumination_percent:pct,phase:m[2]==='w'?'waxing':'waning'});
  if(st){st.source='given-illumination';st.orientation=st.orientation||'actual';}return st;}
 m=s.match(/^phase:(-?[\d.]+):([wn])$/);
 if(m&&fin(+m[1])){const i=Math.max(0,Math.min(180,+m[1]))*D2R,wax=m[2]==='w',south=lunarHemisphere(card)==='south';
  return {phaseAngle:i,waxing:wax,brightLimbPA:(wax?270:90)*D2R,rotation:south?Math.PI:0,orientation:'legend'};}
 return null;
}
const views=new WeakMap();
function view(card){let v=views.get(card);if(!v){v={run:0,off:null,ro:null,watched:new Set(),pending:new Set(),raf:0,bound:new Set(),last:new Map()};views.set(card,v);}return v;}
/* Rendered tiles match the element's device size. When the layout changes the size noticeably
   (overlay opened before layout settled, rotation, window resize, preset switch), the affected
   element is rendered again once (any growth, or shrinking below 70 %). One observer per card. */
function watch(card,v,el,css){
 if(typeof ResizeObserver!=='function')return;
 v.ro??=new ResizeObserver(entries=>{
  for(const e of entries){const el=e.target,want=+el.dataset.lunarTile||0,w=e.contentRect.width;
   if(!el.isConnected){v.ro.unobserve(el);v.watched.delete(el);continue;}
   // any growth: never show an upscaled tile; shrinking below 70 % renders a lighter tile
   if(w>0&&want>0&&(w>want+.5||w<want*.7))v.pending.add(el);}
  if(v.pending.size&&!v.raf)v.raf=requestAnimationFrame(()=>{v.raf=0;const list=[...v.pending].filter(e=>e.isConnected);v.pending.clear();if(list.length)bindLunarImages(card,null,{only:list});});
 });
 for(const old of v.watched)if(!old.isConnected){v.ro.unobserve(old);v.watched.delete(old);}
 el.dataset.lunarTile=String(css);
 if(!v.watched.has(el)){v.watched.add(el);v.ro.observe(el);}
}
/**
 * Render every [data-lunar] element under root. Safe to call often: identical states reuse
 * cached tiles and URLs; outdated renders are dropped.
 */
export function bindLunarImages(card,root=card?.shadowRoot,{now=Date.now(),only=null}={}){
 if(!card||(!only&&!root?.querySelectorAll))return;
 const engine=sharedLunarEngine(),v=view(card),run=++v.run;
 // elements removed by re-rendered markup give their object URL back (no orphaned blobs)
 for(const el of v.bound)if(!el.isConnected){if(el.dataset.lunarUrl)engine.release(el.dataset.lunarUrl);delete el.dataset.lunarUrl;v.bound.delete(el);}
 v.off??=engine.onReady(()=>{if(card.isConnected!==false)bindLunarImages(card);});
 const quality=card._graphicQuality||'high';
 for(const el of only||root.querySelectorAll('[data-lunar]')){
  const spec=el.getAttribute('data-lunar'),state=lunarStateFor(spec,card,now);
  if(!state){continue;}
  const rect=el.getBoundingClientRect?.()||{width:0},css=Math.max(24,Math.ceil(rect.width>0?rect.width:(+el.getAttribute('data-lunar-css')||Number(el.getAttribute('width'))||96)));
  el._lunarToken=run;watch(card,v,el,css);
  const apply=url=>{if(!url||el._lunarToken!==run||el.getAttribute('data-lunar')!==spec)return;const old=el.dataset.lunarUrl;if(old===url)return;engine.retain(url);
   if(el.tagName.toLowerCase()==='image')el.setAttribute('href',url);else el.src=url;el.dataset.lunarUrl=url;el.dataset.lunarSource=state.source||state.orientation||'';v.bound.add(el);if(old)engine.release(old);
   const prev=v.last.get(spec);if(prev!==url){engine.retain(url);v.last.set(spec,url);if(prev)engine.release(prev);}};
  const ready=engine.peekURL(state,{css,quality});if(ready){apply(ready);continue;}
  engine.url(state,{css,quality}).then(apply,()=>{});   // a newer request may own the element by then (token check)
 }
}
/** Synchronous URL for markup strings (cached render) or the transparent placeholder. */
export function lunarPeek(card,spec,css=96){
 const state=lunarStateFor(spec,card,Date.now());if(!state)return LUNAR_PLACEHOLDER;
 // exact cached render, else the last image this card showed for the same spec (a minute old at most;
 // bindLunarImages replaces it right away) – avoids an empty frame when markup is rebuilt every minute
 return sharedLunarEngine().peekURL(state,{css,quality:card?._graphicQuality||'high'})||views.get(card)?.last.get(spec)||LUNAR_PLACEHOLDER;
}
/** Release the object URLs of elements that are about to be removed. */
export function releaseLunarImages(card,root=card?.shadowRoot){
 const engine=sharedLunarEngine();
 for(const el of root?.querySelectorAll?.('[data-lunar-url]')||[]){engine.release(el.dataset.lunarUrl);delete el.dataset.lunarUrl;}
}
export function disconnectLunar(card){const v=views.get(card);if(!v)return;const engine=sharedLunarEngine();
 for(const el of v.bound){if(el.dataset.lunarUrl)engine.release(el.dataset.lunarUrl);delete el.dataset.lunarUrl;}v.bound.clear();
 for(const url of v.last.values())engine.release(url);v.last.clear();
if(v.off){v.off();v.off=null;}if(v.ro){v.ro.disconnect();v.ro=null;}v.watched.clear();v.pending.clear();if(v.raf){cancelAnimationFrame(v.raf);v.raf=0;}}
export {sharedLunarEngine};
