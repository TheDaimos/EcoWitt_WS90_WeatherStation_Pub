/* Weather Station Premium · Wetterglas-Erweiterungen V3.5.0 (Claude)
   Shared by Living and Living+ (Classic unchanged). Adds world effects behind the glass (snow caps, drifts,
   wet snow, icicles, ground frost, hail/graupel piles, snowman), effects on the glass (glaze with scraper,
   hail/graupel impacts, night glints) and sky effects (hail/graupel fall, corona, halo with sundogs,
   diamond dust, crepuscular rays, heat shimmer with mirage strip, distant lights, seasonal sleigh).
   Illustration only: the AIE decides what is happening, the measured values only shape the expression.
   Nothing here measures or confirms weather. Graphs, numbers and card content are never distorted. */
import {SkyShow} from './weather-astro.js?v=3.6.19';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const fin=Number.isFinite;
const rand=(a=1,b)=>b===undefined?Math.random()*a:a+Math.random()*(b-a);
const mk=(w,h)=>{const c=document.createElement('canvas');c.width=Math.max(1,Math.round(w));c.height=Math.max(1,Math.round(h));return c};
const TAU=Math.PI*2;
function prng(seed){let s=(Math.abs(Math.floor(seed))%2147483646)+1;return()=>(s=s*16807%2147483647)/2147483647}
const ease=t=>t*t;

// Anchors are read from the card DOM inside the canvas' own container; nothing in the card markup is changed.
export const ANCHOR_TILES='section.panel,.wgp-row';
export const ANCHOR_ICONS='.aie-primary img,.aie-secondary img,.wsp-preview-icon';

/* Season helpers (local date). First Advent = fourth Sunday before Christmas Day. */
export function adventStart(year){const x=new Date(year,11,25).getDay();const fourth=25-(x===0?7:x);return new Date(year,11,fourth-21)}
export function seasonOf(ms){const d=new Date(ms),y=d.getFullYear(),m=d.getMonth(),day=d.getDate();
 const advent=(d>=adventStart(y)&&(m<11||day<=26));const sleigh=(m===11)||(m===0&&day<=6);const eve=m===11&&day===24;return {advent,sleigh,eve}}

/* ---------- small prerendered textures ---------- */
let TEX=null;
function textures(){if(TEX)return TEX;
 // Glaze film: clear glassy ice with a few irregular frozen runnels, sparse frozen beads and micro bubbles.
 const G=mk(256,256),g=G.getContext('2d'),r=prng(3501);
 g.fillStyle='rgba(210,230,250,.07)';g.fillRect(0,0,256,256);
 for(let i=0;i<14;i++){let x=r()*256,y=r()*256;const len=40+r()*140,w=1.5+r()*3.5,ph=r()*6,amp=1+r()*4,pts=[];for(let k=0;k<=len;k+=5)pts.push([x+Math.sin(k*.05+ph)*amp+k*.06*(r()-.5),y+k]);
  for(const [col,off,lw] of [['rgba(90,130,170,.07)',1,w+1],['rgba(255,255,255,.09)',0,w]]){g.strokeStyle=col;g.lineWidth=lw;g.lineCap='round';g.beginPath();pts.forEach(([px,py],k)=>{const yy=(py+off)%256;k?g.lineTo(px+off,yy):g.moveTo(px+off,yy)});g.stroke()}}
 for(let i=0;i<26;i++){const x=r()*256,y=r()*256,s=1.4+r()**2*4.5,q=g.createRadialGradient(x-s*.3,y-s*.35,0,x,y,s);q.addColorStop(0,'rgba(255,255,255,.55)');q.addColorStop(.55,'rgba(230,242,255,.10)');q.addColorStop(.85,'rgba(120,160,200,.22)');q.addColorStop(1,'rgba(255,255,255,.18)');g.fillStyle=q;g.beginPath();g.ellipse(x,y,s,s*1.12,0,0,TAU);g.fill()}
 for(let i=0;i<70;i++){g.strokeStyle=`rgba(255,255,255,${.08+r()*.14})`;g.lineWidth=.5;g.beginPath();g.arc(r()*256,r()*256,.3+r()*.9,0,TAU);g.stroke()}
 // Hoar fringe strip for ground frost (needles growing from an edge, both directions).
 const F=mk(240,24),f=F.getContext('2d'),q=prng(3502);
 for(let i=0;i<420;i++){const x=q()*240,up=q()<.55,len=(1.5+q()**2*9)*(up?1:.7),a=(up?-Math.PI/2:Math.PI/2)+(q()-.5)*1.3;f.strokeStyle=`rgba(235,245,255,${.25+q()*.55})`;f.lineWidth=.5+q()*.6;f.beginPath();f.moveTo(x,12);f.lineTo(x+Math.cos(a)*len,12+Math.sin(a)*len);f.stroke();
  if(len>5&&q()<.5){const b=a+(q()<.5?.7:-.7),m=len*.55;f.beginPath();f.moveTo(x+Math.cos(a)*m,12+Math.sin(a)*m);f.lineTo(x+Math.cos(a)*m+Math.cos(b)*len*.35,12+Math.sin(a)*m+Math.sin(b)*len*.35);f.stroke()}}
 for(let i=0;i<70;i++){f.fillStyle=`rgba(255,255,255,${.4+q()*.6})`;f.fillRect(q()*240,8+q()*8,.8,.8)}
 TEX={glaze:G,fringe:F};return TEX}

export class WeatherExtras{
 constructor(glass){this.g=glass;const cfg=glass.cfg||{};this.enabled=cfg.extended_effects!==false;this.seasonal=cfg.seasonal!==false;this.lights=!!cfg.distant_lights;
  this.snow=0;this.wet=0;this.glaze=0;this.frostG=0;this.hailCover=0;this.graupelCover=0;this.coverKind='hail';
  this.icicles=new Map();this.anchors={tiles:[],icons:[]};this.anchorT=99;this.t=0;this.E={};
  this.hail=[];this.bounce=[];this.shave=[];this.chunks=[];this.dust=[];this.trail=[];this.sleigh=null;this.nextSleigh=rand(120,600);this.man=null;this.wasSnowy=false;
  this.glazeMask=null;this.glazeC=null;this.glazeDirty=true;this.glazeT=0;this.scenario='';this.shimmerTmp=null;this.lightList=null;this.astro=new SkyShow(this);}
 get plus(){return !!this.g.plusQuality}
 now(){return fin(this.g.env.now)?this.g.env.now:Date.now()}
 /* ---------- derived conditions ---------- */
 derive(){const g=this.g,D=g.D,e=g.env,m=g.mode,E=this.E,st=new Set(String(e.aieStates||'').split(',').filter(Boolean)),kind=String(e.precipType||'');
  const on=this.enabled&&m!=='off';E.on=on;const T=D.T,sun=fin(D.sun)?D.sun:(D.dark>.5?-20:20),cl=fin(D.cloud)?D.cloud:0;E.sun=sun;E.cl=cl;
  E.hail=on&&(st.has('hail_possible')||kind==='hail');E.graupel=on&&!E.hail&&(st.has('graupel_possible')||kind==='graupel');
  E.freezingRain=on&&(st.has('freezing_rain_possible')||kind==='freezing'||(m==='rain'&&T<=.5));
  E.sunriseIce=on&&st.has('sunrise_ice_possible');
  E.groundFrost=on&&(st.has('hoarfrost_possible')||E.sunriseIce||(T>-1.5&&T<3&&D.spread<2.5&&D.wind<8&&(D.dark>.5||sun<8)&&m!=='rain'&&m!=='snow'));
  E.snowing=on&&D.snow>0;E.wetSnow=E.snowing&&T>.3;
  E.diamond=on&&this.plus&&T<=-8&&D.wind<12&&cl<.3&&(m==='clear'||m==='frost');
  E.halo=on&&sun>3&&sun<35&&cl>.12&&cl<.65&&T<8&&(m==='clear'||m==='frost'||m==='dew')&&(this.g.paintSky||this.rareDay(.35));
  E.corona=on&&(D.fogSky>.15||D.condens>.35||(D.rh>88&&cl>.2&&cl<.85))&&(m==='fog'||m==='dew'||m==='clear'||m==='frost');
  E.rays=on&&this.plus&&sun>-3&&sun<25&&cl>.25&&cl<.85&&(m==='clear'||m==='dew'||m==='frost');
  E.shimmer=on&&this.plus&&T>=27&&sun>20&&cl<.5&&D.wind<30&&m==='clear';
  E.glints=on&&D.dark>.45;E.season=seasonOf(this.now());
  const url=String(e.moonImage||'');if(url!==this.moonUrl){this.moonUrl=url;this.moonImg=null;if(url){const im=new Image();im.decoding='async';im.onload=()=>{if(this.moonUrl!==url)return;this.moonImg=im;this.g.derive?.();this.g.refresh?.()};im.src=url}}
  const alt=e.moonAltitude;E.moonVis=on&&!this.g.paintSky&&this.moonImg&&fin(alt)?clamp((alt+1)/4,0,1)*clamp((D.dark-.25)/.4,0,1)*(m==='rain'||m==='snow'?.3:1):0;
  const sc=String(e.scenario||'');if(sc!==this.scenario){this.scenario=sc;this.seed(sc)}
  this.astro?.derive()}
 rareDay(p){const d=Math.floor(this.now()/864e5);return ((d*2654435761)>>>0)%1000/1000<p}
 /* Preview only: start a scene in a meaningful state instead of waiting for hours of weather. */
 seed(sc){const s=this.g.paintSky;if(!s||!sc)return;
  if(sc==='icicles'){this.snow=.7;this.wet=.9;this.preIcicles(.8)}
  if(sc==='snowcover'){this.snow=.85}
  if(sc==='wetsnow'){this.snow=.9;this.wet=.3}
  if(sc==='thaw'){this.snow=1;this.wet=.6;this.preIcicles(1);this.spawnMan(true);this.man.melt=.35}
  if(sc==='advent'){this.snow=.95;this.preIcicles(.6);this.spawnMan(true);this.man.advent=true;this.launchSleigh()}
  if(sc==='glaze'){this.glaze=.75;this.glazeDirty=true}
  if(sc==='groundfrost'){this.frostG=.9}
  if(sc==='lights'){this.lights=true;this.lightList=null}}
 reset(){this.snow=this.wet=this.glaze=this.frostG=this.hailCover=this.graupelCover=0;for(const l of this.icicles.values())for(const i of l)i.len=0;this.man=null;this.chunks=[];this.sleigh=null;this.trail=[];this.bounce=[];this.shave=[];this.lights=!!this.g.cfg?.distant_lights;this.lightList=null;this.scenario='';this.wasSnowy=false;if(this.glazeMask){const m=this.glazeMask.getContext('2d');m.fillStyle='#fff';m.fillRect(0,0,this.glazeMask.width,this.glazeMask.height);this.glazeDirty=true}}
 preIcicles(f){this.refreshAnchors(true);for(const list of this.icicles.values())for(const i of list)i.len=i.max*f*rand(.4,1)}
 /* ---------- anchors (card tiles and weather icons, relative to the glass canvas) ---------- */
 refreshAnchors(force){this.anchorT=0;const g=this.g,c=g.canvas,root=c.parentElement;if(!root||!g.W)return;const cr=c.getBoundingClientRect();if(!cr.width)return;
  const sx=g.W/cr.width,sy=g.H/cr.height,read=sel=>[...root.querySelectorAll(sel)].map(el=>{const r=el.getBoundingClientRect();return r.width>8&&r.height>8?{x:(r.left-cr.left)*sx,y:(r.top-cr.top)*sy,w:r.width*sx,h:r.height*sy}:null}).filter(a=>a&&a.x+a.w>0&&a.y+a.h>0&&a.x<g.W&&a.y<g.H);
  this.anchors={tiles:read(ANCHOR_TILES),icons:read(ANCHOR_ICONS)};this.manSpot?.();
  const all=[...this.anchors.tiles.map((a,i)=>['t'+i,a,false]),...this.anchors.icons.map((a,i)=>['i'+i,a,true])];
  for(const [key,a,icon] of all){const n=Math.max(2,Math.round(icon?3:a.w/30)),old=this.icicles.get(key);if(old&&old.length===n&&!force)continue;
   const r=prng((icon?7:3)*1000+(key.charCodeAt(0)+Number(key.slice(1))*31)),yf=clamp((a.y+a.h)/g.H,0,1),list=[];
   for(let k=0;k<n;k++){const big=r();list.push({f:clamp((k+.15+r()*.7)/n,.04,.96),max:(icon?4+r()*12:(8+38*big**1.6)*(.55+.9*yf)),w:icon?1.6+r()*1.4:2.2+r()*3.4,len:old?.[k]?.len||0,seed:r()*9,drip:rand(2,9)})}
   this.icicles.set(key,list)}}
 /* ---------- simulation ---------- */
 stepGlass(dt){if(!this.enabled)return;const g=this.g,D=g.D,E=this.E;this.t+=dt;this.anchorT+=dt;if(this.anchorT>1.5)this.refreshAnchors();if(!E.on){return}
  const T=D.T,sunUp=E.sun>4;
  // Snow cover on tiles and icons: grows with snowfall at or below about 1 °C, melts into water above.
  if(E.snowing&&T<=1)this.snow=Math.min(1,this.snow+dt*.0035*Math.min(3,D.snow)*(T<=0?1:.55));
  let melt=0;if(this.snow>0){if(T>.5)melt=dt*.0022*(T-.3)*(1+(D.rain>0?.6:0));else if(sunUp&&T>-5)melt=dt*.00035*clamp(E.sun/30,0,1)*(1-E.cl)}
  melt=Math.min(melt,this.snow);this.snow-=melt;this.wet=Math.min(1,this.wet+melt*1.1);
  if(D.rain>0&&T>.3)this.wet=Math.min(1,this.wet+dt*.002*Math.min(4,D.rain));
  if(T>.5&&D.rain===0&&melt===0)this.wet=Math.max(0,this.wet-dt*.0009*(1+T*.08));
  // Wet snow slides off tile edges in clumps (Living+), the rest turns to beads on the glass.
  if(this.plus&&this.snow>.25&&T>.4&&Math.random()<dt*.06*this.snow)this.slideChunk();
  // Icicles: only from melt water that refreezes (or freezing rain), never from nothing.
  const sunMelt=sunUp&&T>-6&&T<=.5&&this.snow>.12,grow=T<=.3&&(this.wet>.02||sunMelt||E.freezingRain);
  for(const [key,list] of this.icicles){const a=this.anchorOf(key);if(!a)continue;for(const i of list){
   if(grow&&i.len<i.max){const src=Math.max(this.wet,sunMelt?.35:0,E.freezingRain?.6:0);const d=dt*(this.g.paintSky?.55:.09)*src*rand(.4,1.6)*(1-i.len/i.max*.6);i.len=Math.min(i.max,i.len+d);if(this.wet>0)this.wet=Math.max(0,this.wet-d*.0006)}
   else if(T>1.5&&i.len>0){i.len=Math.max(0,i.len-dt*(T-1.2)*.12);i.drip-=dt*(1+T*.2);if(i.drip<0){i.drip=rand(3,9);const x=a.x+a.w*i.f;if(i.len>2)g.addDrop?.(x+rand(-1,1),a.y+a.h+i.len+rand(6,40),rand(.9,1.6))}}}}
  // Glaze (glatteis): freezing rain builds a glassy film; melt water refreezing adds a little.
  const gl0=this.glaze;if(E.freezingRain)this.glaze=Math.min(1,this.glaze+dt*.012*(Math.max(.3,D.rain)+.5));else if(T<=0&&this.wet>.25)this.glaze=Math.min(.6,this.glaze+dt*.0012*this.wet);
  if(T>1&&this.glaze>0){const d=Math.min(this.glaze,dt*.006*(T-.5));this.glaze-=d;if(Math.random()<d*400)g.addDrop?.(rand(g.W),rand(g.H*.2,g.H),rand(1.2,2.6),.4)}
  if(this.glaze>0){if(!this.glazeMask)this.allocGlaze();if(this.glaze>gl0){const m=this.glazeMask.getContext('2d');m.globalCompositeOperation='source-over';m.fillStyle=`rgba(255,255,255,${Math.min(1,dt*.04)})`;m.fillRect(0,0,this.glazeMask.width,this.glazeMask.height)}this.glazeT+=dt;if(this.glazeT>.25){this.glazeT=0;this.glazeDirty=true}}
  // Ground frost (Bodenfrost) at lower tile edges.
  this.frostG=clamp(this.frostG+(E.groundFrost?dt*.012:-(dt*.01*(T>3||E.sun>15?2:.5))),0,1);
  // Hail / graupel: impacts on the glass and small piles on tile tops.
  const ice=E.hail||E.graupel;if(ice){this.coverKind=E.hail?'hail':'graupel';const k=E.hail?.02:.012;if(E.hail)this.hailCover=Math.min(1,this.hailCover+dt*k);else this.graupelCover=Math.min(1,this.graupelCover+dt*k);
   let n=dt*(E.hail?18:16)*g.intensity*(g.W*g.H/4e5);while(n>0){if(Math.random()<n)this.impact(E.hail);n-=1}}
  for(const k of ['hailCover','graupelCover'])if(this[k]>0&&T>1.5){const d=Math.min(this[k],dt*.0012*Math.min(12,T-1));this[k]-=d;if(Math.random()<d*150)g.addDrop?.(rand(g.W),g.H-rand(4,30),rand(1,1.8))}
  for(const b of this.bounce){b.vy+=900*dt;b.x+=b.vx*dt;b.y+=b.vy*dt;b.life-=dt;if(b.soft&&b.life<.6){b.vy=Math.min(b.vy,40)}}this.bounce=this.bounce.filter(b=>b.life>0&&b.y<g.H+10);
  for(const s of this.shave){s.vy+=500*dt;s.x+=s.vx*dt;s.y+=s.vy*dt;s.rot+=s.vr*dt;s.life-=dt}this.shave=this.shave.filter(s=>s.life>0&&s.y<g.H+10);
  for(const c of this.chunks){c.vy+=600*dt;c.y+=c.vy*dt;c.x+=c.vx*dt;c.life-=dt;if(c.life<=0&&!c.done){c.done=true;for(let j=0;j<3;j++)g.addDrop?.(c.x+rand(-6,6),Math.min(g.H-4,c.y+rand(-4,8)),rand(1,2))}}this.chunks=this.chunks.filter(c=>c.life>0);
  this.stepMan(dt)}
 anchorOf(key){const i=Number(key.slice(1));return (key[0]==='t'?this.anchors.tiles:this.anchors.icons)[i]}
 impact(hard){const g=this.g,x=rand(g.W),y=rand(g.H*.05,g.H*.92),r=hard?rand(2.2,4.6):rand(1.3,2.4);
  this.bounce.push({x,y,vx:rand(-60,60),vy:hard?rand(-220,-90):rand(-20,10),r,life:hard?rand(.35,.7):rand(.8,1.6),soft:!hard});
  if(hard&&g.D.T>0)for(let k=0;k<2;k++)g.paintStatic?.(x+rand(-r*3,r*3),y+rand(-r*2,r*3),rand(.4,1))}
 slideChunk(){const a=this.anchors.tiles[Math.floor(rand(this.anchors.tiles.length))];if(!a)return;const left=Math.random()<.5;this.chunks.push({x:left?a.x+4:a.x+a.w-4,y:a.y-3,vx:left?rand(-30,-8):rand(8,30),vy:rand(5,30),s:rand(3,6),life:rand(.6,1.1)})}
 allocGlaze(){const g=this.g;this.glazeMask=mk(g.W/2,g.H/2);const m=this.glazeMask.getContext('2d');m.fillStyle='#fff';m.fillRect(0,0,this.glazeMask.width,this.glazeMask.height);this.glazeC=mk(g.W/2,g.H/2);this.glazeDirty=true}
 resize(){if(this.glazeMask)this.allocGlaze();this.refreshAnchors(true);this.dust=[];this.shimmerTmp=null;this.lightList=null}
 /* ---------- sky simulation ---------- */
 stepSky(dt){if(!this.enabled)return;const g=this.g,E=this.E,W=g.W,H=g.H,D=g.D;if(!E.on){this.hail.length=0;return}this.astro.step(dt);
  const want=(E.hail||E.graupel)?Math.min(this.plus?300:180,Math.round((E.hail?140:170)*g.intensity*W/600*Math.min(2,H/650))):0;
  while(this.hail.length<want)this.hail.push({x:rand(-40,W+40),y:rand(-H,0),z:Math.random(),ph:rand(TAU)});
  for(const p of this.hail){const v=E.hail?700+p.z*500:220+p.z*240;p.y+=v*dt;p.x+=v*dt*D.wx*(E.hail?.5:.9)+(E.hail?0:Math.sin(this.t*3+p.ph)*8*dt);if(p.y>H+10){if(this.hail.length>want)p.dead=true;else{p.y=rand(-60,-5);p.x=rand(-40,W+40)}}}
  if(this.hail.some(p=>p.dead))this.hail=this.hail.filter(p=>!p.dead);
  if(E.diamond){const n=Math.round(70*g.intensity*W/900);while(this.dust.length<n)this.dust.push({x:rand(W),y:rand(H),vx:rand(-6,6),vy:rand(3,10),ph:rand(TAU),sp:rand(.6,1.8),c:Math.random()})}else this.dust.length=0;
  for(const d of this.dust){d.x+=(d.vx+D.wx*20)*dt;d.y+=d.vy*dt;if(d.y>H){d.y=-2;d.x=rand(W)}if(d.x<-5)d.x=W;if(d.x>W+5)d.x=0}
  // Seasonal sleigh: rare, clear dark nights between 1 Dec and 6 Jan.
  const s=E.season;if(this.seasonal&&s?.sleigh&&D.dark>.75&&D.stars>.25&&!this.sleigh&&!g.reduced){this.nextSleigh-=dt;if(this.nextSleigh<0){this.launchSleigh();this.nextSleigh=s.eve?rand(300,600):rand(1200,2400)}}
  if(this.sleigh){const sl=this.sleigh;sl.t+=dt;if(sl.t>sl.dur)this.sleigh=null;else{const p=this.sleighPos(sl);for(let k=0;k<(this.plus?3:2);k++)this.trail.push({x:p.x-sl.dir*p.s*6+rand(-2,2),y:p.y+rand(-2,3),vx:rand(-8,8),vy:rand(4,14),life:rand(1,2),max:2})}}
  for(const t of this.trail){t.x+=t.vx*dt;t.y+=t.vy*dt;t.life-=dt}this.trail=this.trail.filter(t=>t.life>0)}
 launchSleigh(){const g=this.g;if(!g.W)return;const dir=Math.random()<.5?1:-1;this.sleigh={t:0,dur:rand(5.5,7),dir,y0:Math.min(g.H*.3,220)*rand(.35,.75),arc:rand(10,30),s:clamp(g.W/1400,.55,1.05)*rand(.85,1.1)}}
 sleighPos(sl){const g=this.g,p=sl.t/sl.dur,L=260*sl.s,x=sl.dir>0?-L+(g.W+2*L)*p:g.W+L-(g.W+2*L)*p,y=sl.y0-Math.sin(p*Math.PI)*sl.arc+Math.sin(sl.t*2.4)*2;return {x,y,s:sl.s}}
 /* ---------- snowman ---------- */
 spawnMan(force){const g=this.g;if(this.man||!g.W)return;const S=this.E.season||seasonOf(this.now());this.man={x:0,ground:g.H,R:clamp(Math.min(g.W,g.H)*.06,16,40),melt:0,fall:-1,dir:1,head:null,fade:force?1:0,advent:!!S.advent,gone:0};this.manSpot()}
 // Stand on the top edge of the upper-left tile when the space above is empty (never over readings); else bottom-left of the glass.
 manSpot(){const m=this.man,g=this.g;if(!m||m.fall>=0)return;const R0=clamp(Math.min(g.W,g.H)*.06,16,40),t=[...this.anchors.tiles].sort((a,b)=>a.y-b.y||a.x-b.x)[0];
  if(t){const x=t.x+Math.max(R0*1.8,t.w*.12),blocked=[...this.anchors.icons,...this.anchors.tiles].filter(a=>a!==t&&a.y+a.h<=t.y+2&&a.x<x+R0*2&&a.x+a.w>x-R0*2).reduce((y,a)=>Math.max(y,a.y+a.h),0),free=t.y-blocked-8,R=Math.min(R0,free/4.7);
   if(R>=14){m.x=x;m.ground=t.y-1;m.R=R;m.dir=1;return}}
  m.x=clamp(g.W*.07,30,90);m.ground=g.H-Math.max(3,g.ledge*.5)-1;m.R=R0;m.dir=1}
 stepMan(dt){const g=this.g,E=this.E,T=g.D.T;const snowy=this.snow>.55;
  if(this.seasonal&&!this.man&&snowy&&!this.wasSnowy&&E.on&&Math.random()<.6)this.spawnMan(false);this.wasSnowy=snowy;
  const m=this.man;if(!m)return;m.fade=Math.min(1,m.fade+dt*.5);if(T>1)m.melt=Math.min(1,m.melt+dt*.0004*(T-.5)*(this.g.paintSky?40:1));
  if(m.melt>=.55&&m.fall<0)m.fall=0;
  if(m.fall>=0&&m.fall<1){m.fall=Math.min(1,m.fall+dt/1.1);if(m.fall>=1&&!m.head){const R=m.R*(1-.35*m.melt);m.head={x:m.x+m.dir*R*(1+3.5*(1-.22*m.melt)),vx:m.dir*R*1.6,rot:0}}}
  if(m.head){m.head.x+=m.head.vx*dt;m.head.rot+=m.head.vx*dt/(m.R*.5);m.head.vx*=Math.pow(.25,dt)}
  if(m.melt>=1){m.gone+=dt;if(m.gone>2){for(let k=0;k<5;k++)g.addDrop?.(m.x+rand(-m.R*2,m.R*3),m.ground-rand(2,14),rand(1.2,2.4));this.man=null}}}
 /* ---------- glass wiping ---------- */
 erase(a,b,R){if(!this.enabled||this.glaze<.05||!this.glazeMask)return;const m=this.glazeMask.getContext('2d');m.save();m.globalCompositeOperation='destination-out';m.lineCap='round';m.lineWidth=R;m.strokeStyle='rgba(0,0,0,.72)';m.beginPath();m.moveTo(a[0]/2,a[1]/2);m.lineTo(b[0]/2+.01,b[1]/2);m.stroke();m.restore();this.glazeDirty=true;
  const dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy)||1;for(let k=0;k<4;k++)this.shave.push({x:b[0]+rand(-R,R)*.6,y:b[1]+rand(-R,R)*.4,vx:dx/l*rand(30,90)+rand(-20,20),vy:dy/l*rand(20,60)-rand(20,60),rot:rand(TAU),vr:rand(-9,9),s:rand(1.5,3.5),life:rand(.6,1.2)})}
 clear(force){this.bounce=[];this.shave=[];if(this.glazeMask){const m=this.glazeMask.getContext('2d');m.clearRect(0,0,this.glazeMask.width,this.glazeMask.height);this.glazeDirty=true}if(force===true){this.hail=[];this.trail=[];this.sleigh=null}}
 // Slow ambient effects (rays, halo, shimmer, glints) run at 15 fps when nothing fast is moving.
 calm(){const E=this.E,m=this.man;return !!E.on&&this.astro.calm()&&!E.hail&&!E.graupel&&!this.bounce.length&&!this.shave.length&&!this.chunks.length&&!this.sleigh&&!this.trail.length&&!(m&&(m.fall>=0&&m.fall<1||m.head&&Math.abs(m.head.vx)>1))}
 busy(){const E=this.E;if(!this.enabled||!E.on)return false;const T=this.g.D.T;
  return this.astro.busy()||E.hail||E.graupel||this.bounce.length>0||this.shave.length>0||this.chunks.length>0||!!this.sleigh||this.trail.length>0||this.dust.length>0||E.shimmer||E.rays||
   (this.man&&(this.man.fade<1||this.man.fall>=0&&this.man.fall<1||T>1||this.man.head&&Math.abs(this.man.head.vx)>1))||(this.snow>0&&T>.5)||(this.glaze>0&&T>1)||(E.glints&&this.g.drops.length>0)||(this.hailCover+this.graupelCover>0&&T>1.5)||
   (this.wet>0&&T<=.3)||E.freezingRain||(this.frostG>0&&this.frostG<1)||E.groundFrost&&this.frostG<1||[...this.icicles.values()].some(l=>l.some(i=>i.len>0&&T>1.5))}
 /* ---------- rendering: behind the glass (world) ---------- */
 renderBehind(c){if(!this.enabled||!this.E.on)return;const g=this.g;
  if(this.frostG>.02)this.drawGroundFrost(c);
  if(this.snow>.02)for(const [a,icon] of [...this.anchors.tiles.map(a=>[a,false]),...this.anchors.icons.map(a=>[a,true])])this.drawCap(c,a,icon);
  const pile=Math.max(this.hailCover,this.graupelCover);if(pile>.03){for(const a of this.anchors.tiles)this.drawPellets(c,a,pile);this.drawPellets(c,{x:0,y:g.H+1,w:g.W,h:0},Math.min(1,pile*1.6))}
  for(const [key,list] of this.icicles){const a=this.anchorOf(key);if(!a)continue;for(const i of list)if(i.len>.6)this.drawIcicle(c,a.x+a.w*i.f,a.y+a.h-1,i)}
  for(const ch of this.chunks){c.fillStyle='rgba(225,232,240,.85)';c.beginPath();c.ellipse(ch.x,ch.y,ch.s,ch.s*.7,0,0,TAU);c.fill()}
  if(this.man)this.drawMan(c,this.man)}
 drawGroundFrost(c){const F=textures().fringe,a=this.frostG;c.save();c.globalAlpha=a*.9;for(const t of this.anchors.tiles){const y=t.y+t.h-12;for(let x=t.x+6;x<t.x+t.w-6;x+=236){const w=Math.min(236,t.x+t.w-6-x);c.drawImage(F,0,0,w,24,x,y,w,24)}
   if(this.E.sunriseIce){const gr=c.createLinearGradient(0,t.y+t.h-3,0,t.y+t.h+2);gr.addColorStop(0,'rgba(190,225,255,0)');gr.addColorStop(.5,`rgba(210,235,255,${.5*a})`);gr.addColorStop(1,'rgba(190,225,255,0)');c.fillStyle=gr;c.fillRect(t.x+8,t.y+t.h-3,t.w-16,5)}}
  c.restore()}
 drawCap(c,a,icon){const s=this.snow,wet=this.E.wetSnow||(this.g.D.T>.5),D=this.g.D,base=(icon?5:this.plus?11:9)*Math.min(1,s*1.25),drift=clamp(D.wx*2.2,-1,1)*Math.min(1,s*1.4),x0=a.x+(icon?a.w*.12:4),x1=a.x+a.w-(icon?a.w*.12:4),y=a.y+(icon?a.h*.08:1),w=x1-x0;if(w<8||base<.6)return;
  const r=prng(Math.round(a.x*7+a.y*3)),n=Math.max(6,Math.round(w/14)),pts=[];for(let k=0;k<=n;k++){const u=k/n,edge=Math.min(1,Math.min(u,1-u)*6),h=base*edge**.6*(.8+.35*r())*(1+drift*(u-.5)*1.5);pts.push([x0+u*w,y-Math.max(0,h)])}
  const over=Math.abs(drift)*base*.7;c.beginPath();c.moveTo(x0,y);for(const [px,py] of pts)c.lineTo(px,py);if(over>1){const ex=drift>0?x1:x0;c.quadraticCurveTo(ex+Math.sign(drift)*over,y-base*.4,ex+Math.sign(drift)*over*.6,y+over*.5)}c.lineTo(x1,y);c.closePath();
  const gr=c.createLinearGradient(0,y-base,0,y+2);gr.addColorStop(0,wet?'rgba(222,228,236,.88)':'rgba(250,252,255,.97)');gr.addColorStop(1,wet?'rgba(160,175,192,.85)':'rgba(196,212,232,.95)');c.fillStyle=gr;c.fill();
  c.strokeStyle=wet?'rgba(140,160,182,.5)':'rgba(255,255,255,.7)';c.lineWidth=.7;c.stroke();
  if(!wet&&(D.sunny||D.dark>.5)){c.fillStyle='rgba(255,255,255,.9)';for(let k=0;k<Math.round(w/25);k++){const px=x0+r()*w;if(Math.sin(this.t*3+px)>.6)c.fillRect(px,y-base*.6*r(),1,1)}}
  if(wet){c.fillStyle='rgba(175,200,225,.55)';for(let k=0;k<Math.round(w/40);k++){const px=x0+r()*w;c.beginPath();c.ellipse(px,y+1.5,1.2,2.2,0,0,TAU);c.fill()}}}
 drawPellets(c,a,p){const r=prng(Math.round(a.x*5+a.y)),hard=this.coverKind==='hail',n=Math.round(a.w/(hard?7:5)*p);for(let k=0;k<n;k++){const x=a.x+6+r()*(a.w-12),row=r()<p*.5?1:0,s=hard?1.6+r()*1.8:1.1+r()*1.2,y=a.y-s-row*s*1.6;
  const q=c.createRadialGradient(x-s*.35,y-s*.35,0,x,y,s);if(hard){q.addColorStop(0,'rgba(255,255,255,.98)');q.addColorStop(.6,'rgba(225,238,250,.9)');q.addColorStop(1,'rgba(160,185,210,.85)')}else{q.addColorStop(0,'rgba(245,246,248,.92)');q.addColorStop(1,'rgba(200,206,214,.85)')}c.fillStyle=q;c.beginPath();c.arc(x,y,s,0,TAU);c.fill()}}
 drawIcicle(c,x,y,i){const L=i.len,w=i.w*clamp(L/12,.5,1),n=Math.max(4,Math.round(L/3)),bend=Math.sin(i.seed)*.6;
  c.beginPath();c.moveTo(x-w/2,y);for(let k=1;k<=n;k++){const t=k/n,hw=w/2*(1-t)**.85*(1+.14*Math.sin(t*L*.8+i.seed));c.lineTo(x-hw+bend*t*t,y+t*L)}for(let k=n;k>=0;k--){const t=k/n,hw=w/2*(1-t)**.85*(1+.14*Math.sin(t*L*.8+i.seed+1.3));c.lineTo(x+hw+bend*t*t,y+t*L)}c.closePath();
  const gr=c.createLinearGradient(x-w/2,0,x+w/2,0);gr.addColorStop(0,'rgba(200,226,248,.72)');gr.addColorStop(.35,'rgba(255,255,255,.35)');gr.addColorStop(.6,'rgba(235,246,255,.22)');gr.addColorStop(1,'rgba(170,205,235,.75)');c.fillStyle=gr;c.fill();
  c.strokeStyle='rgba(255,255,255,.55)';c.lineWidth=.5;c.stroke();c.strokeStyle='rgba(255,255,255,.75)';c.lineWidth=.6;c.beginPath();c.moveTo(x-w*.15,y+1);c.lineTo(x-w*.1+bend*.3,y+L*.6);c.stroke();
  if(this.g.D.T>.5||this.wet>.2){const q=c.createRadialGradient(x+bend-.4,y+L+1,0,x+bend,y+L+1.4,1.8);q.addColorStop(0,'rgba(255,255,255,.9)');q.addColorStop(1,'rgba(170,205,235,.5)');c.fillStyle=q;c.beginPath();c.arc(x+bend,y+L+1.4,1.6,0,TAU);c.fill()}}
 drawMan(c,m){const g=this.g,R0=m.R,mm=m.melt,R=R0*(1-.35*mm),sq=1-.22*mm,ground=m.ground,ang=m.fall<0?0:m.dir*1.45*ease(m.fall);
  c.save();c.globalAlpha=m.fade*(m.melt>=1?Math.max(0,1-m.gone/2):1);c.translate(m.x+m.dir*R,ground);c.rotate(ang);c.translate(-m.dir*R,0);
  const ball=(cy,r)=>{const q=c.createRadialGradient(-r*.35,cy-r*.4,r*.1,0,cy,r*1.05);q.addColorStop(0,'#ffffff');q.addColorStop(.7,'#e9f0f8');q.addColorStop(1,'#b9c8da');c.fillStyle=q;c.beginPath();c.ellipse(0,cy,r,r*sq,0,0,TAU);c.fill();c.strokeStyle='rgba(150,170,195,.45)';c.lineWidth=.8;c.stroke()};
  const b1=R,b2=R*.72,y1=-b1*sq,y2=y1-(b1+b2*.85)*sq,hr=R*.5,y3=y2-(b2+hr*.85)*sq;
  ball(y1,b1);ball(y2,b2);
  // Arms (twigs) droop while melting.
  c.strokeStyle='#4a3424';c.lineWidth=Math.max(1.2,R*.07);c.lineCap='round';for(const s of [-1,1]){const ax=s*b2*.85,ay=y2-b2*.1,ex=ax+s*R*.95,ey=ay-R*(.45-.8*mm);c.beginPath();c.moveTo(ax,ay);c.lineTo(ex,ey);c.moveTo(ax+s*R*.62,ay+(ey-ay)*.62);c.lineTo(ax+s*R*.8,ay+(ey-ay)*.62-R*.22);c.stroke()}
  c.fillStyle='#1d1d22';for(let k=0;k<3;k++){c.beginPath();c.arc(0,y2-b2*.45+k*b2*.42,Math.max(1,R*.06),0,TAU);c.fill()}
  if(!m.head){ball(y3,hr);this.drawFace(c,0,y3,hr,mm,m)}
  if(m.advent){const sw=R*.2;c.fillStyle='#b3262e';c.beginPath();c.ellipse(0,y2-b2*.82*sq,b2*.82,sw*.55,0,0,TAU);c.fill();c.fillStyle='#b3262e';c.beginPath();c.moveTo(b2*.35,y2-b2*.75);c.lineTo(b2*.6,y2+b2*.35);c.lineTo(b2*.3,y2+b2*.38);c.closePath();c.fill();
   c.strokeStyle='rgba(255,255,255,.85)';c.lineWidth=Math.max(1,R*.05);c.beginPath();c.moveTo(b2*.42,y2-b2*.2);c.lineTo(b2*.52,y2+b2*.05);c.moveTo(b2*.5,y2+.12*b2);c.lineTo(b2*.56,y2+b2*.3);c.stroke()}
  c.restore();
  if(m.head){const hx=m.head.x,hy=ground-hr;c.save();c.globalAlpha=m.fade*(m.melt>=1?Math.max(0,1-m.gone/2):1);c.translate(hx,hy);c.rotate(m.head.rot);const q=c.createRadialGradient(-hr*.35,-hr*.4,hr*.1,0,0,hr*1.05);q.addColorStop(0,'#fff');q.addColorStop(1,'#bccada');c.fillStyle=q;c.beginPath();c.arc(0,0,hr,0,TAU);c.fill();this.drawFace(c,0,0,hr,mm,m);c.restore()}}
 drawFace(c,x,y,r,mm,m){c.fillStyle='#1d1d22';for(const s of [-1,1]){c.beginPath();c.arc(x+s*r*.32,y-r*.18,Math.max(.9,r*.1),0,TAU);c.fill()}
  for(let k=-2;k<=2;k++){c.beginPath();c.arc(x+k*r*.17,y+r*.36+Math.abs(k)*-r*.06,Math.max(.6,r*.055),0,TAU);c.fill()}
  const nl=r*(.95-.4*mm),da=.35*mm;c.fillStyle='#e0782a';c.beginPath();c.moveTo(x,y-r*.06);c.lineTo(x+Math.cos(da)*nl,y+Math.sin(da)*nl+r*.04);c.lineTo(x,y+r*.12);c.closePath();c.fill();
  if(m.advent){c.fillStyle='#c22a33';c.beginPath();c.moveTo(x-r*.95,y-r*.55);c.quadraticCurveTo(x-r*.1,y-r*2.3,x+r*.9,y-r*1.55);c.lineTo(x+r*.9,y-r*.55);c.closePath();c.fill();
   c.fillStyle='#f6f7fa';c.beginPath();c.ellipse(x,y-r*.6,r*1.02,r*.22,0,0,TAU);c.fill();c.beginPath();c.arc(x+r*.95,y-r*1.55,r*.24,0,TAU);c.fill()}
  else{c.fillStyle='#22242b';c.fillRect(x-r*.75,y-r*.78,r*1.5,r*.14);c.fillRect(x-r*.5,y-r*1.55,r,r*.8)}}
 /* ---------- rendering: on the glass ---------- */
 renderFilm(c){if(this.enabled&&this.E.on)this.renderCorona(c);if(!this.enabled||this.glaze<.02||!this.glazeC)return;if(this.glazeDirty){this.glazeDirty=false;const x=this.glazeC.getContext('2d'),w=this.glazeC.width,h=this.glazeC.height;x.globalCompositeOperation='source-over';x.clearRect(0,0,w,h);
   x.fillStyle=x.createPattern(textures().glaze,'repeat');x.save();x.scale(.5,.5);x.fillRect(0,0,w*2,h*2);x.restore();x.fillStyle='rgba(0,0,0,0)';x.fillRect(0,0,w,h);x.globalCompositeOperation='destination-in';x.drawImage(this.glazeMask,0,0,w,h);x.globalCompositeOperation='source-over'}
  const W=this.g.W,H=this.g.H,a=clamp(this.glaze,0,1);c.save();c.globalAlpha=a*.85;c.drawImage(this.glazeC,0,0,W,H);
  // Glassy sheen: one broad diagonal highlight, like light on a frozen pane.
  const q=c.createLinearGradient(0,0,W,H);q.addColorStop(0,'rgba(255,255,255,0)');q.addColorStop(.42,'rgba(255,255,255,0)');q.addColorStop(.5,`rgba(235,245,255,${.07*a})`);q.addColorStop(.58,'rgba(255,255,255,0)');q.addColorStop(1,'rgba(255,255,255,0)');c.globalCompositeOperation='source-atop';c.fillStyle=q;c.globalAlpha=1;c.fillRect(0,0,W,H);c.restore()}
 renderGlass(c){if(!this.enabled||!this.E.on)return;const g=this.g,D=g.D;
  for(const b of this.bounce){const q=c.createRadialGradient(b.x-b.r*.35,b.y-b.r*.35,0,b.x,b.y,b.r);q.addColorStop(0,b.soft?'rgba(245,246,248,.95)':'rgba(255,255,255,1)');q.addColorStop(1,b.soft?'rgba(195,202,212,.85)':'rgba(170,200,230,.85)');c.fillStyle=q;c.globalAlpha=Math.min(1,b.life*3);c.beginPath();c.arc(b.x,b.y,b.r,0,TAU);c.fill()}
  c.globalAlpha=1;c.strokeStyle='rgba(240,248,255,.85)';c.lineWidth=.8;for(const s of this.shave){c.globalAlpha=Math.min(1,s.life*2);c.save();c.translate(s.x,s.y);c.rotate(s.rot);c.beginPath();c.arc(0,0,s.s,0,Math.PI*1.4);c.stroke();c.restore()}c.globalAlpha=1;
  // Night glints: only distant light sources (stars, moon, lightning, optional distant lights). Card content is never mirrored.
  if(this.E.glints&&g.drops.length){const moon=.5-.5*Math.cos(TAU*(fin(D.moon)?D.moon:0)),base=D.dark*(D.stars*.7+moon*.45*(1-(fin(D.cloud)?D.cloud:0)*.7)+(this.lights?.35:0))+g.flash*1.2;if(base>.05){const big=g.drops.filter(d=>d.r>1.2).sort((a,b)=>b.r-a.r).slice(0,this.plus?42:20),pal=this.lights?['255,196,130','255,226,170','170,210,255','255,150,120']:['220,232,255','236,242,255'];
   for(const d of big){const ph=d.seed??(d.x*.37+d.y),tw=.5+.5*Math.sin(this.t*(1.3+(ph%1.7))+ph*7);const a=Math.min(1,base*tw*(.5+d.r/8));if(a<.06)continue;const x=d.x-d.r*.38,y=d.y-d.r*.42,col=g.flash>.1?'215,225,255':pal[Math.abs(Math.round(ph*13))%pal.length],l=1.5+d.r*.9*a;
    c.strokeStyle=`rgba(${col},${a*.85})`;c.lineWidth=.6;c.beginPath();c.moveTo(x-l,y);c.lineTo(x+l,y);c.moveTo(x,y-l);c.lineTo(x,y+l);c.stroke();c.fillStyle=`rgba(${col},${a})`;c.beginPath();c.arc(x,y,.7+a*.6,0,TAU);c.fill()}}}}
 /* ---------- rendering: sky (behind the tiles) ---------- */
 sunPos(){const g=this.g,hh=Math.min(g.H,700),sun=this.E.sun;return {x:g.W*.22,y:hh*.82-clamp(sun,-6,60)/60*hh*.72,hh}}
 // Live moon position from the calculated azimuth/altitude (south view: east left, west right); the preview uses the phase artwork at a fixed spot.
 moonPos(){const g=this.g,e=g.env,W=g.W,H=g.H,hh=Math.min(H,700),R=clamp(Math.min(W,H)*.042,16,44);
  if(!g.paintSky&&fin(e.moonAltitude)&&fin(e.moonAzimuth)){const R2=R*(this.astro?.moonScale()||1);let az=((e.moonAzimuth%360)+360)%360;const x=W*clamp((az-90)/180,.07,.93),top=this.anchors.tiles.length?Math.min(...this.anchors.tiles.map(t=>t.y)):hh*.6,lo=R2*1.5,hi=Math.max(lo,top-R2*1.3),y=hi-(hi-lo)*clamp(e.moonAltitude/60,0,1);return {x,y,R:R2}}
  return {x:W*.8,y:Math.min(H*.13,90),R:Math.min(W,H)*.045*(this.astro?.previewScale()||1)}}
 moonLight(){const e=this.g.env;return fin(e.moonFraction)?clamp(e.moonFraction,0,1):.5-.5*Math.cos(TAU*(fin(this.g.D.moon)?this.g.D.moon:0))}
 /* The real lunar artwork in the live sky, behind clouds, fog and precipitation. */
 renderSkyBack(c){const E=this.E;if(!this.enabled||!E.on)return;this.astro.renderBack(c);c.globalAlpha=1;c.globalCompositeOperation='source-over';if(!(E.moonVis>0)||!this.moonImg)return;const p=this.moonPos(),ill=this.moonLight(),v=E.moonVis;
  const q=c.createRadialGradient(p.x,p.y,p.R*.6,p.x,p.y,p.R*4.2);q.addColorStop(0,`rgba(214,228,255,${.22*v*(.3+.7*ill)})`);q.addColorStop(.35,`rgba(170,195,240,${.07*v*(.3+.7*ill)})`);q.addColorStop(1,'rgba(170,195,240,0)');c.fillStyle=q;c.beginPath();c.arc(p.x,p.y,p.R*4.2,0,TAU);c.fill();
  c.save();c.globalAlpha=v;c.drawImage(this.moonImg,p.x-p.R,p.y-p.R,p.R*2,p.R*2);c.restore()}
 /* Corona on fogged glass: rings around the moon and small ones around bright stars, only where the pane is
    actually fogged (masked by the condensation field) – wiping the glass clears the corona with the fog. */
 renderCorona(c){const g=this.g,D=g.D,E=this.E;if(!g.fogAny||D.dark<.35||!g.fogLow)return;const moonOn=g.paintSky?D.dark>.25:E.moonVis>0,starsOn=D.stars>.15;if(!moonOn&&!starsOn)return;
  const W=g.W,H=g.H,w=Math.max(1,Math.round(W/2)),h=Math.max(1,Math.round(H/2));if(!this.coronaC||this.coronaC.width!==w||this.coronaC.height!==h)this.coronaC=mk(w,h);const x=this.coronaC.getContext('2d');x.setTransform(1,0,0,1,0,0);x.globalCompositeOperation='source-over';x.clearRect(0,0,w,h);x.setTransform(.5,0,0,.5,0,0);
  if(moonOn){const p=this.moonPos(),ill=this.moonLight(),tn=this.astro?.moonTint()||{l:1,r:0},s=(.3+.7*ill)*(g.paintSky?1:E.moonVis)*tn.l,R=p.R;if(tn.r>.03){const rq=x.createRadialGradient(p.x,p.y,R*.8,p.x,p.y,R*7);rq.addColorStop(0,`rgba(255,120,80,${.55*tn.r})`);rq.addColorStop(.2,`rgba(220,80,55,${.3*tn.r})`);rq.addColorStop(.45,`rgba(170,60,60,${.12*tn.r})`);rq.addColorStop(1,'rgba(150,50,60,0)');x.fillStyle=rq;x.beginPath();x.arc(p.x,p.y,R*7,0,TAU);x.fill()}const q=x.createRadialGradient(p.x,p.y,R*.8,p.x,p.y,R*10);
   q.addColorStop(0,`rgba(244,248,255,${.8*s})`);q.addColorStop(.13,`rgba(214,230,255,${.42*s})`);q.addColorStop(.22,`rgba(150,190,255,${.16*s})`);q.addColorStop(.29,`rgba(255,240,196,${.4*s})`);q.addColorStop(.36,`rgba(255,160,110,${.42*s})`);q.addColorStop(.42,`rgba(190,90,120,${.16*s})`);q.addColorStop(.48,`rgba(140,120,235,${.22*s})`);q.addColorStop(.56,`rgba(110,205,255,${.3*s})`);q.addColorStop(.64,`rgba(170,255,200,${.14*s})`);q.addColorStop(.72,`rgba(255,215,150,${.2*s})`);q.addColorStop(.8,`rgba(255,140,140,${.14*s})`);q.addColorStop(.9,`rgba(160,140,240,${.06*s})`);q.addColorStop(1,'rgba(160,140,240,0)');x.fillStyle=q;x.beginPath();x.arc(p.x,p.y,R*10,0,TAU);x.fill()}
  if(starsOn){if(!this.brightStars||this.brightStars.src!==g.stars){this.brightStars=g.stars.filter(s=>s.b>.35).sort((a,b)=>b.b-a.b).slice(0,this.plus?26:14);this.brightStars.src=g.stars}
   for(const st of this.brightStars){const tw=.65+.35*Math.sin(g.time*st.sp+st.ph),a=Math.min(1,D.stars*st.b*1.4*tw),r=6+st.b*12;if(a<.05)continue;const q=x.createRadialGradient(st.x,st.y,0,st.x,st.y,r);
    q.addColorStop(0,`rgba(255,255,255,${.55*a})`);q.addColorStop(.25,`rgba(${st.c},${.22*a})`);q.addColorStop(.55,`rgba(150,200,255,${.12*a})`);q.addColorStop(.75,`rgba(255,180,140,${.08*a})`);q.addColorStop(1,'rgba(255,180,140,0)');x.fillStyle=q;x.beginPath();x.arc(st.x,st.y,r,0,TAU);x.fill()}}
  x.setTransform(1,0,0,1,0,0);x.globalCompositeOperation='destination-in';x.imageSmoothingEnabled=true;x.drawImage(g.fogLow,0,0,w,h);x.globalCompositeOperation='source-over';
  c.save();c.globalCompositeOperation='lighter';c.drawImage(this.coronaC,0,0,W,H);c.restore()}
 renderSky(c){if(!this.enabled||!this.E.on)return;const g=this.g,D=g.D,W=g.W,H=g.H,E=this.E;
  if(this.lights&&D.dark>.4){if(!this.lightList){const r=prng(911);this.lightList=Array.from({length:12},()=>({x:r()*W,y:H*(.86+r()*.12),s:2+r()*5,c:['255,196,130','255,226,170','170,210,255','255,150,120','190,255,200'][Math.floor(r()*5)],ph:r()*9}))}
   for(const l of this.lightList){const a=.22*D.dark*(.75+.25*Math.sin(this.t*.7+l.ph)),q=c.createRadialGradient(l.x,l.y,0,l.x,l.y,l.s*3);q.addColorStop(0,`rgba(${l.c},${a})`);q.addColorStop(1,`rgba(${l.c},0)`);c.fillStyle=q;c.fillRect(l.x-l.s*3,l.y-l.s*3,l.s*6,l.s*6)}}
  if(E.rays){const p=this.sunPos(),str=clamp(1-Math.abs(E.cl-.55)/.35,0,1)*clamp((E.sun+3)/6,0,1);if(str>0){c.save();c.globalCompositeOperation='lighter';const L=Math.max(W,H)*1.4;for(let i=0;i<11;i++){const a0=-.2+i*.32+Math.sin(i*7.3)*.08,hw=.02+(Math.sin(i*3.1)+1)*.02,al=.09*str*(.45+.55*Math.sin(this.t*.12+i*1.7)**2);
   const q=c.createLinearGradient(p.x,p.y,p.x+Math.cos(a0)*L,p.y+Math.sin(a0)*L);q.addColorStop(0,`rgba(255,236,195,${al})`);q.addColorStop(1,'rgba(255,236,195,0)');c.fillStyle=q;c.beginPath();c.moveTo(p.x,p.y);c.lineTo(p.x+Math.cos(a0-hw)*L,p.y+Math.sin(a0-hw)*L);c.lineTo(p.x+Math.cos(a0+hw)*L,p.y+Math.sin(a0+hw)*L);c.closePath();c.fill()}c.restore()}}
  if(E.halo){const p=this.sunPos(),rr=Math.min(W,p.hh)*.33,a=.16*clamp(1-Math.abs(E.cl-.35)/.3,0,1);if(a>0){const q=c.createRadialGradient(p.x,p.y,rr*.86,p.x,p.y,rr*1.12);q.addColorStop(0,'rgba(255,150,110,0)');q.addColorStop(.38,`rgba(255,150,110,${a})`);q.addColorStop(.55,`rgba(255,240,215,${a*.85})`);q.addColorStop(.78,`rgba(175,210,255,${a*.45})`);q.addColorStop(1,'rgba(175,210,255,0)');
   c.fillStyle=q;c.beginPath();c.arc(p.x,p.y,rr*1.12,0,TAU);c.arc(p.x,p.y,rr*.86,0,TAU,true);c.fill();
   if(E.sun<30)for(const s of [-1,1]){const x=p.x+s*rr*1.03,y=p.y,q2=c.createLinearGradient(x-s*8,y,x+s*rr*.35,y);q2.addColorStop(0,`rgba(255,140,100,${a*2.2})`);q2.addColorStop(.15,`rgba(255,245,225,${a*2.4})`);q2.addColorStop(.35,`rgba(170,205,255,${a*1.2})`);q2.addColorStop(1,'rgba(200,220,255,0)');c.fillStyle=q2;c.beginPath();c.ellipse(x+s*rr*.12,y,rr*.2,rr*.05,0,0,TAU);c.fill()}}}
  if(E.corona&&D.dark>.4&&(g.paintSky||E.moonVis>0)){const mp=this.moonPos(),x=mp.x,y=mp.y,R=mp.R,ill=this.moonLight(),tn=this.astro?.moonTint()||{l:1,r:0},s0=clamp(D.fogSky*1.4+.15,0,1)*D.dark*(.25+.75*ill)*(g.paintSky?1:E.moonVis),s=s0*tn.l;if(tn.r>.03&&s0>.04){const rq=c.createRadialGradient(x,y,R*.9,x,y,R*5.5);rq.addColorStop(0,`rgba(210,90,60,${.28*s0*tn.r})`);rq.addColorStop(.4,`rgba(170,60,55,${.1*s0*tn.r})`);rq.addColorStop(1,'rgba(150,50,60,0)');c.fillStyle=rq;c.beginPath();c.arc(x,y,R*5.5,0,TAU);c.fill()}if(s>.04){
   const q=c.createRadialGradient(x,y,R*.9,x,y,R*7.5);q.addColorStop(0,`rgba(235,242,255,${.32*s})`);q.addColorStop(.22,`rgba(205,222,255,${.16*s})`);q.addColorStop(.36,`rgba(255,242,205,${.14*s})`);q.addColorStop(.48,`rgba(255,172,128,${.13*s})`);q.addColorStop(.56,`rgba(150,135,220,${.06*s})`);q.addColorStop(.68,`rgba(135,200,255,${.08*s})`);q.addColorStop(.8,`rgba(255,190,140,${.06*s})`);q.addColorStop(1,'rgba(255,190,140,0)');c.fillStyle=q;c.beginPath();c.arc(x,y,R*7.5,0,TAU);c.fill()}}
  for(const d of this.dust){const f=Math.sin(this.t*d.sp*2+d.ph),a=f>.94?(f-.94)*16:.12;if(a<.05)continue;c.fillStyle=`rgba(${d.c<.3?'255,225,200':d.c<.6?'200,225,255':'255,255,255'},${Math.min(1,a)})`;c.fillRect(d.x,d.y,1.2,1.2);if(a>.6){c.strokeStyle=`rgba(255,255,255,${a*.5})`;c.lineWidth=.5;c.beginPath();c.moveTo(d.x-3,d.y+.6);c.lineTo(d.x+4,d.y+.6);c.moveTo(d.x+.6,d.y-3);c.lineTo(d.x+.6,d.y+4);c.stroke()}}
  if(this.hail.length){const hard=E.hail;for(const p of this.hail){const s=hard?1.6+p.z*3.4:1.1+p.z*2.2,a=hard?.7+p.z*.3:.5+p.z*.4;if(hard){c.strokeStyle=`rgba(225,238,255,${a*.35})`;c.lineWidth=s*.8;c.beginPath();c.moveTo(p.x,p.y);c.lineTo(p.x-D.wx*.5*s*5,p.y-s*5);c.stroke()}
   c.fillStyle=hard?`rgba(250,253,255,${a})`:`rgba(236,238,242,${a})`;c.beginPath();c.arc(p.x,p.y,s,0,TAU);c.fill()}}
  for(const t of this.trail){const a=Math.min(1,t.life/t.max)*(.5+.5*Math.sin(this.t*20+t.x));c.fillStyle=`rgba(255,240,205,${a*.8})`;c.fillRect(t.x,t.y,1.3,1.3)}
  if(this.sleigh)this.drawSleigh(c);c.globalAlpha=1;c.globalCompositeOperation='source-over';this.astro.renderFront(c)}
 drawSleigh(c){const sl=this.sleigh,p=this.sleighPos(sl),s=p.s,d=sl.dir,fade=Math.min(1,sl.t/.6,(sl.dur-sl.t)/.6);c.save();c.globalAlpha=.92*fade;c.translate(p.x,p.y);c.scale(d*s,s);
  const ink='rgba(10,16,30,.95)',rim='rgba(190,205,235,.35)';c.fillStyle=ink;c.strokeStyle=ink;c.lineCap='round';
  // Sleigh body with curled runner, sack and driver (generic, no named character).
  c.beginPath();c.moveTo(-34,-6);c.quadraticCurveTo(-36,6,-22,8);c.lineTo(4,8);c.quadraticCurveTo(12,8,12,-2);c.lineTo(6,-4);c.lineTo(4,0);c.lineTo(-26,0);c.lineTo(-28,-8);c.closePath();c.fill();
  c.lineWidth=1.6;c.beginPath();c.moveTo(-30,12);c.lineTo(8,12);c.quadraticCurveTo(16,12,15,6);c.stroke();c.beginPath();c.moveTo(-20,8);c.lineTo(-20,12);c.moveTo(-4,8);c.lineTo(-4,12);c.stroke();
  c.beginPath();c.ellipse(-24,-10,8,7,-.3,0,TAU);c.fill();c.beginPath();c.ellipse(-8,-7,6,7,0,0,TAU);c.fill();c.beginPath();c.arc(-7,-17,3.6,0,TAU);c.fill();c.beginPath();c.moveTo(-10,-19);c.quadraticCurveTo(-6,-27,0,-23);c.lineTo(-4,-18);c.closePath();c.fill();
  c.strokeStyle=rim;c.lineWidth=.8;c.beginPath();c.moveTo(-34,-6);c.quadraticCurveTo(-36,6,-22,8);c.stroke();
  // Reindeer in single file with a galloping gait and harness line.
  c.strokeStyle=ink;c.lineWidth=.9;c.beginPath();c.moveTo(10,-3);c.lineTo(38+5*26,-9);c.stroke();
  for(let k=0;k<5;k++){const bx=36+k*26,ph=sl.t*12+k*1.3,by=-9+Math.sin(ph)*1.6;c.fillStyle=ink;c.beginPath();c.ellipse(bx,by,10,4.2,0,0,TAU);c.fill();
   c.beginPath();c.moveTo(bx+7,by-2);c.lineTo(bx+11,by-9);c.lineTo(bx+14,by-8);c.lineTo(bx+11,by-1);c.closePath();c.fill();c.beginPath();c.ellipse(bx+14,by-9,3.4,2,-.3,0,TAU);c.fill();
   c.strokeStyle=ink;c.lineWidth=1.1;c.beginPath();c.moveTo(bx+11,by-11);c.lineTo(bx+9,by-17);c.moveTo(bx+10,by-14);c.lineTo(bx+7,by-16);c.moveTo(bx+13,by-11);c.lineTo(bx+15,by-17);c.moveTo(bx+14,by-14);c.lineTo(bx+17,by-15);c.stroke();
   c.lineWidth=1.3;for(const [lx,o] of [[-7,0],[-4,Math.PI],[5,Math.PI*.5],[8,Math.PI*1.5]]){const sw=Math.sin(ph+o)*.6;c.beginPath();c.moveTo(bx+lx,by+3);c.lineTo(bx+lx+Math.sin(sw)*6,by+3+Math.cos(sw)*6);c.stroke()}
   c.beginPath();c.moveTo(bx-9,by-1);c.lineTo(bx-12,by-3);c.stroke()}
  c.restore()}
 /* Heat shimmer only on the sky canvas (behind the tiles): readings, graphs and numbers stay undistorted. */
 postSky(c){if(!this.enabled||!this.E.on||!this.E.shimmer)return;const g=this.g,sky=g.sky;if(!sky)return;const W=sky.width,H=sky.height,y0=Math.round(H*.74),h=H-y0;if(h<10)return;
  if(!this.shimmerTmp||this.shimmerTmp.width!==W||this.shimmerTmp.height!==h)this.shimmerTmp=mk(W,h);const t=this.shimmerTmp.getContext('2d');t.clearRect(0,0,W,h);t.drawImage(sky,0,y0,W,h,0,0,W,h);
  c.save();c.setTransform(1,0,0,1,0,0);c.clearRect(0,y0,W,h);const band=Math.max(4,Math.round(7*g.DPR)),amp=1.6*g.DPR;for(let y=0;y<h;y+=band){const k=y/h,off=Math.sin(y*.09/g.DPR+this.t*5.3)*amp*(.3+k)+Math.sin(y*.031/g.DPR-this.t*3.1)*amp*.6*k;c.drawImage(this.shimmerTmp,0,y,W,band,off,y0+y,W,band)}
  const m=Math.round(H*.06);c.globalAlpha=.22;c.translate(0,H);c.scale(1,-1);c.drawImage(this.shimmerTmp,0,h-m*2,W,m*2,Math.sin(this.t*4)*amp,0,W,m);c.setTransform(1,0,0,1,0,0);c.globalAlpha=1;
  const q=c.createLinearGradient(0,H-m,0,H);q.addColorStop(0,'rgba(170,205,240,0)');q.addColorStop(1,'rgba(170,205,240,.12)');c.fillStyle=q;c.fillRect(0,H-m,W,m);c.restore()}
}
