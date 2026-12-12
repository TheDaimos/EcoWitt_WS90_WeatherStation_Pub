// Weather Station Premium · Silvester-Feuerwerk live (V3.7.3 DEV, Claude)
// One fireworks layer over the whole card, exactly where rain and snow may appear: it sits directly below the live weather
// glass and mirrors that surface's coverage mask and clip (Wetterglas-Überdeckung, Räumliche Wetterdarstellung, lunar
// window). Only the visible slice of the card is simulated on screen; the world is pinned to the card, so a burst scrolls
// with the page. Density follows the New Year's Eve calendar (calendar.js). Switch "Feuerwerk live" (default on).
import {Engine,planCalendarChunk,windInput} from './engine.js?v=3.7.13';
import {intensity} from './calendar.js?v=3.7.13';
const KEY='wsp.fireworks.live',SIM='wsp.fireworks.at';
export const liveEnabled=()=>{try{return localStorage.getItem(KEY)!=='0'}catch{return true}};
export const setLiveEnabled=on=>{try{localStorage.setItem(KEY,on?'1':'0')}catch{}};
// optional simulated wall clock (Live-Test in the effect preview, demo, tests): {"at":<ms>,"set":<ms>} → time runs on from
// "at"; a Live-Test ends by itself after 20 minutes so a dashboard never stays in New Year's Eve mode
export const TEST_MS=20*60000;
export function liveNow(){try{const o=JSON.parse(localStorage.getItem(SIM)||'null');if(o&&Number.isFinite(o.at)){const run=Date.now()-(o.set||Date.now());if(run<TEST_MS)return new Date(o.at+run);localStorage.removeItem(SIM)}}catch{}return new Date()}
export function startTest(at){try{localStorage.setItem(SIM,JSON.stringify({at,set:Date.now()}))}catch{}}
export function endTest(){try{localStorage.removeItem(SIM)}catch{}}
export const testActive=()=>{try{const o=JSON.parse(localStorage.getItem(SIM)||'null');return !!o&&Date.now()-(o.set||0)<TEST_MS}catch{return false}};
export const liveIntensity=()=>intensity(liveNow()).value;
const MIRROR=['mask-image','-webkit-mask-image','mask-size','-webkit-mask-size','mask-position','-webkit-mask-position','mask-repeat','-webkit-mask-repeat','clip-path','-webkit-clip-path'];

export class LiveFireworks{
 constructor(card,surface){
  this.card=card;this.surface=surface;this.dead=false;
  const wrap=document.createElement('div');wrap.className='wsp-fw-live';wrap.setAttribute('aria-hidden','true');
  Object.assign(wrap.style,{position:'absolute',inset:'0',pointerEvents:'none',overflow:'hidden',borderRadius:'inherit'});
  const slice=document.createElement('div');slice.className='wsp-fw-slice';Object.assign(slice.style,{position:'absolute',left:'0',right:'0',top:'0',height:'0',pointerEvents:'none'});
  wrap.append(slice);surface.parentElement.insertBefore(wrap,surface);this.wrap=wrap;this.slice=slice;
  this.mirror();this.mo=new MutationObserver(()=>this.mirror());this.mo.observe(surface,{attributes:true,attributeFilter:['style','class','hidden']});
  this.chunk=0;this.anchor=0;this.view={W:1,H:1,top:0,h:1};
 }
 mirror(){const cs=getComputedStyle(this.surface),st=this.wrap.style;st.zIndex=cs.zIndex==='auto'?'4':cs.zIndex;st.display=cs.display==='none'?'none':'';
  for(const p of MIRROR){const v=this.surface.style.getPropertyValue(p);if(v)st.setProperty(p,v);else st.removeProperty(p)}}
 async start(){
  if(this.engine||this.starting)return;this.starting=true;
  const red=matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  this.engine=await Engine.create(this.slice,{seed:'wsp-live-'+liveNow().getFullYear(),opts:{strobe:!red,flash:red?.35:.6,density:.9}});this.starting=false;
  if(this.dead){this.engine.destroy();this.engine=null;return}
  const e=this.engine;e.sim.load([]);this.anchor=liveNow().getTime();this.chunk=0;
  e.page=dpr=>({s:this.scale()*dpr,offX:0,offY:this.view.top*dpr,cardH:this.view.H*dpr});
  e.beforeFrame=()=>this.frame();
  e.sim.place=ev=>this.place(ev);
  this.wind();e.start();
 }
 // image metres → CSS px: a typical 100 m burst radius fills about a quarter of the smaller visible side
 scale(){const v=this.view;return Math.max(.6,Math.min(v.W,Math.max(240,v.h))*.0027)}
 // the visible slice of the card (works inside HA's own scroll containers: plain geometry, no scroll events needed)
 measure(){const b=this.wrap.getBoundingClientRect(),vh=window.innerHeight||document.documentElement.clientHeight;
  // fixed slice height (viewport, at most the card) – only its position follows the scroll, so the GPU targets are not
  // re-allocated while scrolling
  const h=Math.max(1,Math.min(b.height,vh)),top=Math.max(0,Math.min(b.height-h,-b.top)),visible=b.bottom>0&&b.top<vh&&b.width>0;
  this.view={W:b.width,H:b.height,top,h};const st=this.slice.style,tp=Math.round(top)+'px',hp=Math.round(h)+'px';if(st.top!==tp)st.top=tp;if(st.height!==hp)st.height=hp;return visible}
 frame(){
  const e=this.engine;if(!e)return;const vis=this.measure();
  if(!vis){if(!e.paused)e.pause();return}if(e.paused)e.resume();
  // the show timeline follows the wall clock; re-anchor after a long pause (hidden tab, sleep) instead of catching up
  const wall=(liveNow().getTime()-this.anchor)/1000;if(Math.abs(wall-e.sim.t)>12){e.sim.reset();e.sim.load([]);this.anchor=liveNow().getTime()-0;this.chunk=0;}
  while(e.sim.t+5>this.chunk*60){const start=new Date(this.anchor+this.chunk*60000),ev=planCalendarChunk('wsp-live',start,60);for(const x of ev){x.t+=this.chunk*60;x.eid+=(this.chunk+1)*100000}e.sim.events.push(...ev);this.chunk++;}
  if(!this._w||performance.now()-this._w>8000){this._w=performance.now();this.wind()}
 }
 // where a shell breaks on the card: mostly inside the visible slice (so there is always something to see), sometimes
 // elsewhere on the card (a scroll reveals fireworks everywhere); rising from lower on the page
 place(ev){const v=this.view,s=this.scale(),r=Math.abs(Math.sin(ev.eid*12.9898)*43758.5453)%1,r2=Math.abs(Math.sin(ev.eid*78.233)*12345.678)%1;
  const inView=r<.78&&v.h>0,yTop=inView?v.top+v.h*.12:0,ySpan=inView?v.h*.6:v.H;const yCard=yTop+r2*ySpan,xCard=v.W*(.1+.8*((ev.x+260)/520));
  const H=v.H/s;ev.x=xCard/s;ev.h=H-yCard/s;ev.y0=ev.h-Math.min(v.h*.45,260)/s;ev.z=(ev.z||0)*.3;}
 wind(){const g=this.card?._glass,env=g?.env||{};const inp=windInput({direction:env.windDirection,speed:env.windSpeed,gust:env.windGust??env.windSpeed,unit:'km/h',source:'ws90'});this.engine?.sim.setWind(inp.ok?inp:windInput({direction:0,speed:0}),0)}
 destroy(){this.dead=true;this.mo?.disconnect();this.engine?.destroy();this.engine=null;this.wrap?.remove()}
}

// called after every card update (glass-window sync list): starts, keeps or ends the live layer
export function syncLive(card){
 const root=card.shadowRoot||card;const surface=[...root.querySelectorAll('canvas.weather-glass')].find(c=>!c.closest('.wgp-stage'));
 const want=!!surface&&liveEnabled()&&liveIntensity()>0&&!card._effectsPreview&&getComputedStyle(surface).display!=='none';
 let L=card._wspFireworks;
 if(L&&(!want||L.surface!==surface)){L.destroy();card._wspFireworks=L=null}
 if(want&&!L){L=card._wspFireworks=new LiveFireworks(card,surface);L.start()}
 return !!L}
