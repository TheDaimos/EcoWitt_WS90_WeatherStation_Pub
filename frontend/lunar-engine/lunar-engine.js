/* Weather Station Premium · Dynamic Lunar Engine (WSP-LUNAR-ENGINE-001) · public facade
   Christian Köhler, ursprünglicher Schöpfer und Projektgründer.

   One shared renderer for every moon view of Weather Station Premium (moon window, astronomy
   view, live weather sky, astronomy previews, eclipse/super/micro moon previews, WeatherRouter
   moon view) and for the standalone Lunar Engine Laboratory.

   - two masters (silver, registered blood) × three quality tiers, loaded lazily, decoded once
   - analytic sphere lighting on the CPU (lunar-renderer.js), no raster shadow masks
   - bounded caches for masters, sampled textures, rendered tiles and object URLs
   - no timers, no animation loop: callers redraw only when their state changes
   - works offline, no WebGL requirement, no network beyond the two local masters */
import {lightingFromState,lunarGeometry,canonicalPhase,TAU} from './lunar-geometry.js?v=3.9.2';
import {shadeTile,DEFAULT_LOOK} from './lunar-renderer.js?v=3.9.2';
import {LunarAssets,pickTier,makeCanvas,LUNAR_TIERS,tierPx} from './lunar-assets.js?v=3.9.2';
import {LunarCache} from './lunar-cache.js?v=3.9.2';
import {LUNAR_MASTERS} from './lunar-masters.js?v=3.9.2';
export {lunarGeometry,canonicalPhase,lightingFromState,DEFAULT_LOOK,LUNAR_TIERS,LUNAR_MASTERS};
export {eclipseAt,diskCoverage,ECLIPSE_SCENARIOS,CONTACTS,UMBRA_R,PENUMBRA_R} from './lunar-eclipse.js?v=3.9.2';
export const LUNAR_ENGINE_VERSION='1.0.0';
/** Disc diameter relative to the tile (silver geometry). Old artwork used PHASE_DISC = .803 incl. glow. */
export const DISC_FRACTION=2*LUNAR_MASTERS.silverDisc.r;
export const GLOW_FRACTION=.803;   // tile fraction the former phase artwork was drawn at (disc + glow)

const q=(v,s)=>Number.isFinite(v)?Math.round(v/s):'x';
function keyOf(L,ecl,look,tier,N){
 return [tier,N,q(L.phaseAngle,.0015),q(L.brightLimbPA,.008),ecl?q(ecl.center[0],.004)+'/'+q(ecl.center[1],.004)+'/'+q(ecl.umbra,.01):'-',
  look?JSON.stringify(look):'-'].join('|');
}

export class LunarEngine{
 constructor(opts={}){
  this.assets=new LunarAssets(opts);
  this.tiles=new LunarCache(opts.tileBytes||24*1024*1024,64,v=>{if(v.canvas&&'width' in v.canvas){v.canvas.width=v.canvas.height=1;}});
  this.urls=new LunarCache(1e15,opts.urlEntries||40,(v)=>{if(v.refs<=0)try{URL.revokeObjectURL(v.url);}catch{}else v.orphan=true;});
  this.timings=[];this.renders=0;this.listeners=new Set();this.disposed=false;
 }
 /** Notify UI code when a master finished loading (so it can redraw once). */
 onReady(fn){this.listeners.add(fn);return ()=>this.listeners.delete(fn);}
 #ready(){for(const fn of [...this.listeners])try{fn();}catch{}}
 /** Tile size in device pixels for a CSS size; never larger than the selected master. */
 tileSize(cssPx,{dpr=globalThis.devicePixelRatio||1,quality='high',maxPx=2048}={}){
  const want=Math.max(16,Math.min(maxPx,Math.ceil(cssPx*Math.min(4,Math.max(1,dpr)))));
  const tier=pickTier(quality,want);
  return {tier,N:Math.min(want,tierPx(tier)),requested:want};
 }
 /**
  * Render (or fetch from cache) one tile. Synchronous when the masters are decoded,
  * otherwise returns null and starts loading (onReady fires once).
  * state: lunarGeometry()/canonicalPhase() result or {fraction, waxing} etc.
  * opts:  {css|N, quality, dpr, look, eclipse:{center:[x,y],umbra,penumbra}|null}
  */
 tile(state,opts={}){
  if(this.disposed)return null;
  const {tier,N}=opts.N?{tier:pickTier(opts.quality,opts.N),N:Math.min(opts.N,tierPx(pickTier(opts.quality,opts.N)))}:this.tileSize(opts.css||96,opts);
  const L=lightingFromState(state),ecl=opts.eclipse||null,look=opts.look||null;
  const key=keyOf(L,ecl,look,tier,N),hit=this.tiles.get(key);if(hit)return hit;
  const silverImg=this.assets.image(tier,'silver');
  const bloodImg=ecl?this.assets.image(tier,'blood'):null;
  if(!silverImg||(ecl&&!bloodImg)){
   Promise.all([this.assets.whenImage(tier,'silver'),ecl?this.assets.whenImage(tier,'blood'):null]).then(()=>this.#ready(),()=>this.#ready());
   return null;
  }
  const t0=performance.now();
  const silver=this.assets.texture(tier,'silver',N),blood=ecl?this.assets.texture(tier,'blood',N):null;
  const canvas=makeCanvas(N,N),ctx=canvas.getContext('2d');
  const img=ctx.createImageData(N,N);
  shadeTile(img.data,silver,blood,N,LUNAR_MASTERS.silverDisc,L,look||undefined,ecl);
  ctx.putImageData(img,0,0);
  const ms=performance.now()-t0;this.renders++;this.timings.push(ms);if(this.timings.length>240)this.timings.shift();
  const rec={canvas,N,tier,key,ms,rotation:L.rotation,fraction:L.fraction};
  this.tiles.set(key,rec,N*N*4);
  return rec;
 }
 async tileAsync(state,opts={}){
  for(let i=0;i<3;i++){const t=this.tile(state,opts);if(t)return t;
   const {tier}=opts.N?{tier:pickTier(opts.quality,opts.N)}:this.tileSize(opts.css||96,opts);
   await Promise.all([this.assets.whenImage(tier,'silver'),opts.eclipse?this.assets.whenImage(tier,'blood'):null]);}
  return this.tile(state,opts);
 }
 /**
  * Draw the moon with its disc centred at (x,y) and disc radius R (CSS px of the context).
  * Rotation (zenith-up view) is applied here, around the disc centre.
  */
 draw(ctx,x,y,R,state,opts={}){
  const css=2*R/DISC_FRACTION,t=this.tile(state,{...opts,css});
  if(!t)return false;
  const L=lightingFromState(state),S=css,sd=LUNAR_MASTERS.silverDisc,ox=sd.cx*S,oy=sd.cy*S;
  ctx.save();ctx.translate(x,y);if(L.rotation)ctx.rotate(L.rotation);
  ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
  if(opts.alpha!=null)ctx.globalAlpha*=opts.alpha;
  ctx.drawImage(t.canvas,-ox,-oy,S,S);ctx.restore();return true;
 }
 /** Object URL (PNG) of a rotated tile for <img>/<image>; cached and reference counted. */
 async url(state,opts={}){
  const t=await this.tileAsync(state,opts);if(!t)return null;
  const L=lightingFromState(state),rot=Math.round(((L.rotation||0)%TAU)*1000)/1000;
  const key=t.key+'|r'+rot;const hit=this.urls.get(key);if(hit)return hit.url;
  const N=t.N,c=makeCanvas(N,N),ctx=c.getContext('2d');
  if(rot){const sd=LUNAR_MASTERS.silverDisc;ctx.translate(sd.cx*N,sd.cy*N);ctx.rotate(rot);ctx.translate(-sd.cx*N,-sd.cy*N);ctx.imageSmoothingQuality='high';}
  ctx.drawImage(t.canvas,0,0);
  const blob=c.convertToBlob?await c.convertToBlob({type:'image/png'}):await new Promise(r=>c.toBlob(r,'image/png'));
  if('width' in c){c.width=c.height=1;}
  const url=URL.createObjectURL(blob),rec={url,refs:0,bytes:blob.size};
  this.urls.set(key,rec,blob.size);return url;
 }
 /** Synchronous lookup of an already produced URL (no rendering). */
 peekURL(state,opts={}){
  const {tier,N}=opts.N?{tier:pickTier(opts.quality,opts.N),N:Math.min(opts.N,tierPx(pickTier(opts.quality,opts.N)))}:this.tileSize(opts.css||96,opts);
  const L=lightingFromState(state),rot=Math.round(((L.rotation||0)%TAU)*1000)/1000;
  return this.urls.peek(keyOf(L,opts.eclipse||null,opts.look||null,tier,N)+'|r'+rot)?.url||null;
 }
 /** Reference counting for URLs handed to the DOM: release() when the element no longer shows it. */
 retain(url){for(const v of this.urls.map.values())if(v.value.url===url){v.value.refs++;return;}}
 release(url){for(const [k,v] of this.urls.map)if(v.value.url===url){v.value.refs=Math.max(0,v.value.refs-1);if(v.value.refs===0&&v.value.orphan){try{URL.revokeObjectURL(url);}catch{}this.urls.map.delete(k);}return;}}
 stats(){
  const t=[...this.timings].sort((a,b)=>a-b),pct=p=>t.length?+t[Math.min(t.length-1,Math.floor(p*(t.length-1)))].toFixed(2):null;
  return {version:LUNAR_ENGINE_VERSION,renders:this.renders,render_ms:{median:pct(.5),p90:pct(.9),max:pct(1),samples:t.length},
   tiles:this.tiles.stats(),urls:this.urls.stats(),assets:this.assets.stats()};
 }
 dispose(){this.disposed=true;this.tiles.clear();for(const v of this.urls.map.values())try{URL.revokeObjectURL(v.value.url);}catch{}this.urls.map.clear();this.assets.clear();this.listeners.clear();}
}
let shared=null;
/** The engine instance shared by all Weather Station Premium views of this page. */
export function sharedLunarEngine(){if(!shared||shared.disposed)shared=new LunarEngine();return shared;}
/** Display state for "now": local ephemeris; zenith-up when the observer is known. */
export function lunarNow(t=Date.now(),lat,lon,{fraction,waxing,source}={}){
 const g=lunarGeometry(t,lat,lon);if(!g)return null;
 const s={...g,rotation:g.parallactic??0,source:source||'local-ephemeris'};
 // An external illumination value (e.g. WeatherRouter) may replace the local fraction; orientation stays local.
 if(Number.isFinite(fraction)&&fraction>=0&&fraction<=1){s.fraction=fraction;s.phaseAngle=Math.acos(2*fraction-1);if(typeof waxing==='boolean'){s.waxing=waxing;}}
 return s;
}
