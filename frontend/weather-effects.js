/* Weather Station Premium · Wetterglas V3.5.0 — procedural glass and sky simulation (shared core of Living and Living+).
   V3.5.0 world, glass and sky extensions live in weather-effects-extras.js and are driven from the hooks below.
   No images, no external dependencies. The AIE (or weatherMode fallback) decides WHICH phenomenon is shown
   via setMode(); measured values passed to update() only decide HOW strong it looks. Nothing here confirms weather. */
import {WeatherExtras} from './weather-effects-extras.js?v=3.7.11';
import {SKY_PREVIEW_GROUPS,METEOR_SHOWERS} from './astro-catalog.js?v=3.7.11';
import {readSkyPrefs,writeSkyPrefs,skyStatus} from './weather-astro.js?v=3.7.11';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const rand=(a=1,b)=>b===undefined?Math.random()*a:a+Math.random()*(b-a);
const fin=v=>typeof v==='number'&&Number.isFinite(v);
export function weatherMode({temperature,dewPoint,humidity,rain,enabled=true,dewThreshold=2}){
 if(!enabled)return 'off';
 if(Number.isFinite(temperature)&&temperature<=0)return 'frost';
 if(rain===true)return 'rain';
 if(Number.isFinite(temperature)&&Number.isFinite(dewPoint)&&temperature-dewPoint<=dewThreshold&&temperature-dewPoint>=-1)return 'dew';
 if(Number.isFinite(humidity)&&humidity>=98)return 'dew';
 return 'clear';
}
// Sky ambience is illustrative. Actual sky condition is only accepted from an optional HA weather entity.
export function atmosphereMode({enabled=true,glass='clear',condition='',sunAltitude=NaN,humidity=NaN}={}){
 if(!enabled)return 'off';
 if(['frost','rain','fog','snow'].includes(glass))return glass==='snow'?'frost':glass;
 if(condition==='fog')return 'fog';
 if(glass==='dew')return 'dew';
 if(['rainy','pouring','lightning-rainy','hail'].includes(condition))return 'rain';
 if(['snowy','snowy-rainy'].includes(condition))return 'frost';
 if(condition==='sunny')return 'sunny';
 if(condition==='clear-night')return 'stars';
 if(Number.isFinite(sunAltitude))return sunAltitude>=0?'daylight':sunAltitude>=-6?'twilight':'night';
 return 'neutral';
}
export const GLASS_MODES=['off','clear','rain','dew','fog','snow','frost'];
const WIPE_MODES=['rain','dew','frost','fog','snow'];
const DEFAULT_PROTECT='[data-live],.reading,.hero-value,.windread,.statgrid b,.wgp-protect';
export const dewPointFrom=(t,rh)=>{if(!fin(t)||!fin(rh)||rh<=0)return NaN;const a=17.625,b=243.04,g=Math.log(Math.min(rh,100)/100)+a*t/(b+t);return b*g/(a-g)};
export const humidityFrom=(t,td)=>fin(t)&&fin(td)?clamp(100*Math.exp(17.625*td/(243.04+td))/Math.exp(17.625*t/(243.04+t)),0,100):NaN;
export const moonPhaseNow=(now=Date.now())=>(((now-Date.UTC(2000,0,6,18,14))/864e5/29.530588853)%1+1)%1;

/* ---------- shared sprites (built once per document) ---------- */
const mk=(w,h)=>{const c=document.createElement('canvas');c.width=Math.max(1,w);c.height=Math.max(1,h);return c};
const SP=96,SR=34,SC=48;let SPR=null;
function prng(seed){let q=seed%2147483647||7;return ()=>(q=(q*16807)%2147483647)/2147483647}
function dropSprite(ice){
 const c=mk(SP,SP),x=c.getContext('2d');
 let g=x.createRadialGradient(SC+2,SC+7,SR*.4,SC+2,SC+7,SR*1.25);g.addColorStop(0,'rgba(0,0,0,.34)');g.addColorStop(1,'rgba(0,0,0,0)');
 x.fillStyle=g;x.beginPath();x.arc(SC+2,SC+7,SR*1.25,0,7);x.fill();
 x.save();x.beginPath();x.arc(SC,SC,SR,0,7);x.clip();
 g=x.createRadialGradient(SC,SC+SR*.35,0,SC,SC+SR*.2,SR*1.15);
 if(ice){g.addColorStop(0,'rgba(235,246,255,.55)');g.addColorStop(.6,'rgba(200,225,245,.35)');g.addColorStop(1,'rgba(150,185,215,.55)')}
 else{g.addColorStop(0,'rgba(185,220,255,.20)');g.addColorStop(.55,'rgba(110,150,195,.10)');g.addColorStop(1,'rgba(20,35,60,.30)')}
 x.fillStyle=g;x.fillRect(0,0,SP,SP);
 g=x.createRadialGradient(SC,SC+SR*.3,SR*.62,SC,SC+SR*.3,SR*1.3);g.addColorStop(0,'rgba(4,10,20,0)');g.addColorStop(1,ice?'rgba(40,60,85,.45)':'rgba(3,9,18,.72)');
 x.fillStyle=g;x.fillRect(0,0,SP,SP);
 if(ice){const r=prng(4711);x.strokeStyle='rgba(255,255,255,.55)';x.lineWidth=1.4;for(let k=0;k<6;k++){const a=k*Math.PI/3+.3;x.beginPath();x.moveTo(SC,SC);x.lineTo(SC+Math.cos(a)*SR*.8,SC+Math.sin(a)*SR*.8);x.stroke()}
  for(let k=0;k<140;k++){x.fillStyle=`rgba(255,255,255,${.05+r()*.3})`;x.fillRect(SC+(r()*2-1)*SR,SC+(r()*2-1)*SR,1.5,1.5)}}
 // lower caustic: a bead on glass focuses light onto its lower edge
 x.beginPath();x.arc(SC,SC,SR*.9,.12*Math.PI,.88*Math.PI);x.arc(SC,SC-SR*.22,SR*.86,.86*Math.PI,.14*Math.PI,true);x.closePath();
 g=x.createLinearGradient(0,SC+SR*.3,0,SC+SR);g.addColorStop(0,'rgba(220,242,255,0)');g.addColorStop(1,ice?'rgba(255,255,255,.7)':'rgba(220,242,255,.62)');x.fillStyle=g;x.fill();
 x.restore();
 x.strokeStyle=ice?'rgba(240,250,255,.5)':'rgba(210,235,255,.22)';x.lineWidth=1.3;x.beginPath();x.arc(SC,SC,SR-.6,0,7);x.stroke();
 x.save();x.translate(SC-SR*.36,SC-SR*.44);x.rotate(-.65);x.fillStyle='rgba(255,255,255,.92)';x.beginPath();x.ellipse(0,0,SR*.22,SR*.12,0,0,7);x.fill();x.restore();
 x.fillStyle='rgba(255,255,255,.5)';x.beginPath();x.arc(SC+SR*.32,SC-SR*.5,SR*.06,0,7);x.fill();
 return c;
}
/* snowflakes: soft irregular clumps of crystals, not textbook stars */
function flakeSprite(seed,soft){const S2=64,c=mk(S2,S2),x=c.getContext('2d'),r=prng(seed);
 const n=soft?3:5+Math.floor(r()*6);
 for(let k=0;k<n;k++){const a=r()*6.3,d=r()*(soft?4:11),px=32+Math.cos(a)*d,py=32+Math.sin(a)*d*.85,rr=(soft?16:7+r()*8);
  const g=x.createRadialGradient(px,py-rr*.15,0,px,py,rr);
  if(soft){g.addColorStop(0,'rgba(255,255,255,.55)');g.addColorStop(.45,'rgba(240,246,255,.32)');g.addColorStop(1,'rgba(230,240,255,0)')}
  else{g.addColorStop(0,'rgba(255,255,255,.95)');g.addColorStop(.55,'rgba(245,249,255,.7)');g.addColorStop(.85,'rgba(225,235,250,.18)');g.addColorStop(1,'rgba(220,232,250,0)')}
  x.fillStyle=g;x.beginPath();x.arc(px,py,rr,0,7);x.fill()}
 if(!soft){x.globalCompositeOperation='source-atop';const g=x.createLinearGradient(0,14,0,52);g.addColorStop(0,'rgba(255,255,255,0)');g.addColorStop(1,'rgba(150,170,200,.35)');x.fillStyle=g;x.fillRect(0,0,S2,S2);
  x.globalCompositeOperation='source-over';for(let k=0;k<8;k++){x.fillStyle='rgba(255,255,255,.9)';x.fillRect(32+(r()-.5)*24,32+(r()-.5)*20,1,1)}}
 return c}
/* wet snow resting on the pane: flattened, translucent edge, slight gloss */
function stuckSprite(seed){const S2=64,c=mk(S2,S2),x=c.getContext('2d'),r=prng(seed);
 for(let k=0;k<7;k++){const a=r()*6.3,d=r()*12,px=32+Math.cos(a)*d,py=32+Math.sin(a)*d*.7,rr=8+r()*9;
  const g=x.createRadialGradient(px,py,0,px,py,rr);g.addColorStop(0,'rgba(250,252,255,.85)');g.addColorStop(.6,'rgba(232,240,250,.55)');g.addColorStop(.9,'rgba(170,190,215,.25)');g.addColorStop(1,'rgba(170,190,215,0)');x.fillStyle=g;x.beginPath();x.arc(px,py,rr,0,7);x.fill()}
 x.globalCompositeOperation='source-atop';const g=x.createLinearGradient(0,16,0,52);g.addColorStop(0,'rgba(255,255,255,.15)');g.addColorStop(1,'rgba(120,145,180,.4)');x.fillStyle=g;x.fillRect(0,0,S2,S2);
 x.globalCompositeOperation='source-over';x.fillStyle='rgba(255,255,255,.7)';x.beginPath();x.ellipse(27,25,4,2,-.5,0,7);x.fill();return c}
/* V3.5.1: clouds get a transparent margin (CLOUD_PAD) so no puff is clipped by the sprite bounds any more
   (the clipping produced ruler-straight tops/bottoms and cut-off left sides). Puffs are smaller towards the
   ends and a few extra turrets break up the outline, so every edge fades out softly and irregularly. */
const CLOUD_PAD=72;
function cloudSprite(seed,dark){const c=mk(360+CLOUD_PAD*2,170+CLOUD_PAD*2),x=c.getContext('2d'),r=prng(seed);x.translate(CLOUD_PAD,CLOUD_PAD);
 for(let k=0;k<34;k++){const turret=k>=26,u=r(),px=40+u*280,taper=.55+.45*Math.sin(u*Math.PI),py=(turret?52:72)+(r()-.5)*(turret?36:46)-Math.sin(u*Math.PI)*(turret?38:26),rr=(turret?16+r()*26:22+r()*40)*taper;
  const g=x.createRadialGradient(px,py-rr*.3,0,px,py,rr);
  if(dark){g.addColorStop(0,'rgba(34,46,68,.55)');g.addColorStop(1,'rgba(14,22,38,0)')}else{g.addColorStop(0,'rgba(255,255,255,.5)');g.addColorStop(.7,'rgba(205,220,238,.25)');g.addColorStop(1,'rgba(190,205,225,0)')}
  x.fillStyle=g;x.beginPath();x.arc(px,py,rr,0,7);x.fill()}return c}
function sprites(){if(SPR)return SPR;SPR={DROP:dropSprite(false),ICE:dropSprite(true),FLAKES:[11,23,37,51,73,97].map(k=>flakeSprite(k*48271,false)),BOKEH:flakeSprite(5,true),STUCK:[3,17,29,41].map(k=>stuckSprite(k*69621)),CLOUDS:[1,2,3].map(i=>({l:cloudSprite(i*7919,false),d:cloudSprite(i*7919,true)}))};return SPR}
const mix=(a,b,t)=>a.map((v,i)=>Math.round(v+(b[i]-v)*t)),rgb=a=>`rgb(${a.join(',')})`;

/* ---------- engine ---------- */
export class WeatherGlass{
 constructor(canvas,cfg={}){
  this.canvas=canvas;this.cfg=cfg||{};this.gx=canvas.getContext('2d');
  this.intensity=clamp(Number(this.cfg.intensity)||.8,.15,1);
  this.brush=clamp(Number(this.cfg.brush_radius)||36,15,100);
  const rg=Number(this.cfg.regrow_seconds);this.regrow=Number.isFinite(rg)?Math.max(0,rg):90;
  this.fps=[15,20,24,30,60].includes(Number(this.cfg.fps))?Number(this.cfg.fps):30;
  this.protectSel=this.cfg.protect_readings===false?null:(typeof this.cfg.protect_selector==='string'?this.cfg.protect_selector:DEFAULT_PROTECT);
  this.paintSky=!!this.cfg.paint_sky;this.skyOn=this.cfg.sky!==false;
  this.sky=this.cfg.sky_canvas||canvas.parentElement?.querySelector(':scope>canvas.weather-sky')||null;this.sx=this.sky?.getContext('2d')||null;
  this.mode='off';this.active=false;this.wiped=false;this.last=null;this.pointer=null;
  this.env={temperature:NaN,dewPoint:NaN,humidity:NaN,rainRate:0,rainFloor:0,windSpeed:0,windDirection:NaN,sunAltitude:NaN,atmosphere:'neutral',moonPhase:moonPhaseNow(),cloud:null,storm:false,aieStates:'',precipType:'',scenario:'',now:NaN,moonImage:'',moonAltitude:NaN,moonAzimuth:NaN,moonFraction:NaN,skyPreview:'',latitude:NaN,longitude:NaN};
  this.D={};this.W=0;this.H=0;this.DPR=1;this.CELL=6;this.GW=0;this.GH=0;
  this.fog=new Float32Array(0);this.fogN=new Float32Array(0);this.prot=new Uint8Array(0);this.fogImg=null;
  this.stat=mk(1,1);this.sxs=this.stat.getContext('2d');this.frost=mk(1,1);this.fxs=this.frost.getContext('2d');this.fogc=mk(1,1);this.fgs=this.fogc.getContext('2d');this.fogLow=mk(1,1);this.flx=this.fogLow.getContext('2d');
  this.drops=[];this.stuck=[];this.tips=[];this.streaks=[];this.flakes=[];this.stars=[];this.clouds=[];this.milky=null;
  this.ledge=0;this.frostLen=0;this.thawT=0;this.fogT=0;this.evapT=0;this.time=0;this.flash=0;this.bolt=null;this.nextBolt=4;this.shooting=null;this.nextShoot=8;this.zoneT=0;
  this.MAXD=900;this.raf=0;this.lastT=0;this.acc=0;this.visible=true;this.stillDue=0;
  try{this.mq=matchMedia('(prefers-reduced-motion: reduce)');this.reduced=this.mq.matches;this.onMq=()=>{this.reduced=this.mq.matches||!!this.cfg.reduced_motion;this.schedule();this.still()};this.mq.addEventListener?.('change',this.onMq)}catch{this.reduced=false}
  if(this.cfg.reduced_motion)this.reduced=true;
  this.handlers={pointerdown:e=>this.start(e),pointermove:e=>this.move(e),pointerup:e=>this.end(e),pointercancel:e=>this.end(e),lostpointercapture:e=>this.end(e)};
  for(const [k,v] of Object.entries(this.handlers))canvas.addEventListener(k,v);
  canvas.setAttribute('aria-hidden','true');
  this.onVis=()=>{this.lastT=0;this.schedule()};document.addEventListener('visibilitychange',this.onVis);
  this.observer=new ResizeObserver(()=>this.resize());this.observer.observe(canvas.parentElement);
  try{this.io=new IntersectionObserver(es=>{this.visible=es.some(e=>e.isIntersecting);this.lastT=0;this.schedule()});this.io.observe(canvas)}catch{}
  this.extras=new WeatherExtras(this);
  this.derive();this.resize();
 }
 /* ----- public API (compatible with V1/V2.1) ----- */
 setMode(mode){mode=GLASS_MODES.includes(mode)?mode:'clear';if(mode===this.mode)return;const was=this.mode;this.mode=mode;this.wiped=false;this.derive();
  if(mode==='off'){this.clearAll(true)}
  if(was==='off'&&mode!=='off')this.warm(4);
  this.setWipe(this.active&&WIPE_MODES.includes(mode));this.schedule();this.refresh();}
 update(env={}){let changed=false;for(const k of Object.keys(this.env))if(k in env&&env[k]!==undefined&&this.env[k]!==env[k]){this.env[k]=env[k];changed=true}
  if(changed){this.derive();this.schedule();if(this.reduced&&Date.now()-this.stillDue>2000){this.stillDue=Date.now();this.still()}else if(!this.reduced)this.refresh()}}
 refresh(){if(this.reduced){this.still();return}if(!this.raf&&this.W){this.renderSky();this.render()}}
 lightning(){if(this.mode==='off')return;this.bolt=this.makeBolt();this.schedule()}
 setWipe(active){this.active=!!active&&WIPE_MODES.includes(this.mode);this.canvas.classList.toggle('wiping',this.active);if(!this.active)this.last=null;}
 clearAll(force){this.fog.fill(0);this.sxs.clearRect(0,0,this.W,this.H);this.fxs.clearRect(0,0,this.W,this.H);this.drops=[];this.stuck=[];this.tips=[];this.frostLen=0;this.ledge=0;
  if(force===true){this.streaks=[];this.flakes=[];this.bolt=null;this.flash=0}this.extras?.clear(force);
  if(WIPE_MODES.includes(this.mode)){this.wiped=true;this.lastWipe=Date.now()}this.fogT=1/15;this.stepFog(0,true);this.render();}
 pause(on){this.paused=!!on;this.lastT=0;if(!on)this.schedule()}
 tick(){/* called ~1 Hz by the card; the engine runs its own frame loop */this.zoneT=99;this.schedule();if(this.reduced)this.still();}
 destroy(){cancelAnimationFrame(this.raf);this.raf=0;this.dead=true;this.observer?.disconnect();this.io?.disconnect();document.removeEventListener('visibilitychange',this.onVis);try{this.mq?.removeEventListener?.('change',this.onMq)}catch{}
  for(const [k,v] of Object.entries(this.handlers))this.canvas.removeEventListener(k,v);this.gx.clearRect(0,0,this.canvas.width,this.canvas.height);this.sx?.clearRect(0,0,this.sky.width,this.sky.height);}
 /* ----- derived weather from mode + measured values ----- */
 derive(){const e=this.env,m=this.mode,D=this.D;
  const T=fin(e.temperature)?e.temperature:6;let Td=fin(e.dewPoint)?e.dewPoint:dewPointFrom(T,e.humidity);if(!fin(Td))Td=T-4;Td=Math.min(Td,T);
  const spread=T-Td,cond=clamp((3-spread)/3,0,1),fogc=clamp((1.2-spread)/1.2,0,1),rr=fin(e.rainRate)?Math.max(0,e.rainRate):0,ws=fin(e.windSpeed)?Math.max(0,e.windSpeed):0;
  D.T=T;D.spread=spread;D.rh=fin(e.humidity)?e.humidity:humidityFrom(T,Td);D.wind=ws;
  const floor=fin(e.rainFloor)?Math.max(0,e.rainFloor):0;D.rain=m==='rain'?Math.max(.4,rr,floor):0;
  D.snow=m==='snow'?Math.max(1.2,rr,floor):0;
  D.condens=m==='dew'?Math.max(.65,cond):m==='fog'?Math.max(.45,cond*.8):m==='rain'?cond*.8:0;
  D.fogSky=m==='fog'?Math.max(.6,fogc):m==='dew'?fogc*.5:0;
  D.freezing=m==='frost'||(m==='snow'&&T<=0)||((m==='dew'||m==='fog')&&T<=0);D.iceHold=m!=='off'&&T<=.5;D.cold=clamp(-T/8,.2,1);
  const to=((fin(e.windDirection)?e.windDirection:270)+180)*Math.PI/180;D.wx=Math.sin(to)*clamp(ws/100,0,1.2);
  const a=e.atmosphere||'neutral',sun=e.sunAltitude;
  D.dark=fin(sun)?clamp(-sun/14,0,1):['night','stars'].includes(a)?1:a==='twilight'?.5:0;
  D.cloud=fin(e.cloud)?clamp(e.cloud,0,1):(m==='rain'||m==='snow')?.9:a==='sunny'||a==='stars'?0:null;
  D.stars=!this.skyOn||m==='off'||m==='rain'||m==='snow'||m==='fog'?0:fin(e.cloud)?D.dark*(1-e.cloud)*(1-D.fogSky*.8):a==='stars'?D.dark:(a==='night'||a==='twilight'||a==='dew'||a==='frost'||a==='clear')?D.dark*.5:0;
  D.sun=fin(sun)?sun:NaN;D.sunny=a==='sunny'||(fin(e.cloud)&&e.cloud<.4&&fin(sun)&&sun>8);
  D.storm=!!e.storm&&m!=='off';D.moon=fin(e.moonPhase)?e.moonPhase:moonPhaseNow();
  this.extras?.derive();
 }
 /* ----- geometry ----- */
 resize(){const r=this.canvas.parentElement?.getBoundingClientRect();if(!r)return;const w=Math.round(r.width),h=Math.round(r.height);if(!w||!h||(w===this.W&&h===this.H))return;
  const keep=this.W?[this.stat,this.frost].map(c=>{const k=mk(c.width,c.height);k.getContext('2d').drawImage(c,0,0);return k}):null;
  this.W=w;this.H=h;this.DPR=Math.min(window.devicePixelRatio||1,2,Math.sqrt(2.2e6/(w*h)));const cw=Math.round(w*this.DPR),ch=Math.round(h*this.DPR);
  for(const c of [this.canvas,this.stat,this.frost,this.fogc,this.sky].filter(Boolean)){c.width=cw;c.height=ch}
  for(const x of [this.gx,this.sxs,this.fxs,this.fgs,this.sx].filter(Boolean))x.setTransform(this.DPR,0,0,this.DPR,0,0);
  if(keep){this.sxs.drawImage(keep[0],0,0,w,h);this.fxs.drawImage(keep[1],0,0,w,h)}
  const ogw=this.GW,ogh=this.GH,old=this.fog;this._fogNOld=this.fogN;this.CELL=w*h>9e5?8:6;this.GW=Math.ceil(w/this.CELL);this.GH=Math.ceil(h/this.CELL);
  this.fog=new Float32Array(this.GW*this.GH);this.fogN=new Float32Array(this.GW*this.GH);this.prot=new Uint8Array(this.GW*this.GH);
  for(let i=0;i<this.fogN.length;i++)this.fogN[i]=ogw?this._fogNOld?.[Math.min(ogh-1,Math.floor(Math.floor(i/this.GW)*ogh/this.GH))*ogw+Math.min(ogw-1,Math.floor((i%this.GW)*ogw/this.GW))]??.7+.3*Math.random():.7+.3*Math.random();
  if(ogw)for(let y=0;y<this.GH;y++)for(let x=0;x<this.GW;x++)this.fog[y*this.GW+x]=old[Math.min(ogh-1,Math.floor(y*ogh/this.GH))*ogw+Math.min(ogw-1,Math.floor(x*ogw/this.GW))];
  this.fogLow.width=this.GW;this.fogLow.height=this.GH;this.fogImg=this.flx.createImageData(this.GW,this.GH);
  // V3.6.16: a small size change (e.g. a tile a few px taller) keeps the glass droplet pattern and the stars; they are
  // only rebuilt on the first layout or when the pixel density really changes.
  if(!this.pattern||Math.abs((this._patternDPR||0)-this.DPR)>.15){this.buildPattern();this._patternDPR=this.DPR;}
  if(!this.stars||!this._skyW||Math.abs(w-this._skyW)>40||Math.abs(h-this._skyH)>Math.max(60,this._skyH*.08)){this.buildSky();this._skyW=w;this._skyH=h;}
  this.zones();this.extras?.resize();this.still();
 }
 zones(){this.zoneT=0;this.prot.fill(0);if(!this.protectSel||!this.W)return;const root=this.canvas.getRootNode?.()||document,r0=this.canvas.getBoundingClientRect();if(!r0.width)return;let list=[];
  try{list=[...root.querySelectorAll(this.protectSel)]}catch{return}
  const C=this.CELL,GW=this.GW,GH=this.GH;
  for(const el of list){const r=el.getBoundingClientRect();if(!r.width||!r.height)continue;const x0=Math.max(0,Math.floor((r.left-r0.left-6)/C)),x1=Math.min(GW-1,Math.ceil((r.right-r0.left+6)/C)),y0=Math.max(0,Math.floor((r.top-r0.top-6)/C)),y1=Math.min(GH-1,Math.ceil((r.bottom-r0.top+6)/C));
   for(let y=y0;y<=y1;y++)this.prot.fill(1,y*GW+x0,y*GW+x1+1)}}
 inZone(x,y){if(x<0||y<0||x>=this.W||y>=this.H)return false;return this.prot[Math.floor(y/this.CELL)*this.GW+Math.floor(x/this.CELL)]===1}
 buildPattern(){const DPR=this.DPR,T=Math.round(180*DPR),c=mk(T,T),x=c.getContext('2d');x.scale(DPR,DPR);
  for(let k=0;k<1500;k++){const px=rand(180),py=rand(180),r=.25+Math.random()**3*1.6;x.fillStyle=`rgba(225,240,252,${rand(.25,.7)})`;x.beginPath();x.arc(px,py,r,0,7);x.fill();
   if(r>.9){x.fillStyle='rgba(5,12,24,.35)';x.beginPath();x.arc(px,py-r*.35,r*.7,Math.PI,0);x.fill()}}
  this.pattern=this.fgs.createPattern(c,'repeat');try{this.pattern.setTransform(new DOMMatrix().scale(1/DPR))}catch{}}
 buildSky(){const W=this.W,H=this.H;this.stars=[];const n=Math.min(700,Math.round(W*H/1300));
  for(let i=0;i<n;i++){const b=Math.random()**3;this.stars.push({x:rand(W),y:rand(H*.95),r:.55+b*1.6,ph:rand(6.3),sp:rand(.6,2.6),c:Math.random()<.15?'255,220,190':Math.random()<.2?'190,215,255':'240,245,255',b:.35+b*.65})}
  if(!this.sky){this.milky=null;return}
  this.milky=mk(Math.round(W*this.DPR),Math.round(H*this.DPR));const m=this.milky.getContext('2d');m.scale(this.DPR,this.DPR);m.translate(W*.5,Math.min(H*.42,420));m.rotate(-.55);
  for(let i=0;i<70;i++){const px=rand(-W,W),py=(Math.random()-.5)*(Math.random()*90),rr=rand(20,70);const g=m.createRadialGradient(px,py,0,px,py,rr);g.addColorStop(0,'rgba(170,185,230,.06)');g.addColorStop(1,'rgba(170,185,230,0)');m.fillStyle=g;m.beginPath();m.arc(px,py,rr,0,7);m.fill()}
  for(let i=0;i<2400;i++){const px=rand(-W,W),py=(Math.random()+Math.random()+Math.random()-1.5)*55;m.fillStyle=`rgba(235,240,255,${rand(.1,.6)})`;m.fillRect(px,py,rand(.4,1.1),rand(.4,1.1))}
  for(let i=0;i<14;i++){m.fillStyle='rgba(5,8,16,.25)';m.beginPath();m.ellipse(rand(-W,W),(Math.random()-.5)*20,rand(30,90),rand(4,10),0,0,7);m.fill()}
  this.clouds=[];for(let i=0;i<9;i++)this.clouds.push({x:rand(-200,W),y:rand(-40,Math.min(H*.55,500)),s:rand(.7,1.6),k:i%3,v:rand(.6,1.4),o:i/9});}
 /* ----- glass physics ----- */
 critR(x,y){let r=6.2*(1-clamp(this.D.wind,0,90)/260);if(this.inZone(x,y))r*=.62;return r}
 paintStatic(x,y,r){if(r<.35)return;const S=sprites(),s=r/SR;this.sxs.drawImage(S.DROP,x-SC*s,y-SC*s,SP*s,SP*s)}
 clearStatic(x,y,r){const c=this.sxs;c.save();c.globalCompositeOperation='destination-out';c.beginPath();c.arc(x,y,r,0,7);c.fill();c.restore()}
 clearFog(x,y,r){const C=this.CELL,GW=this.GW,GH=this.GH,r2=(r/C)**2,cx=x/C,cy=y/C,x0=Math.max(0,Math.floor(cx-r/C)),x1=Math.min(GW-1,Math.ceil(cx+r/C)),y0=Math.max(0,Math.floor(cy-r/C)),y1=Math.min(GH-1,Math.ceil(cy+r/C));
  for(let j=y0;j<=y1;j++)for(let i=x0;i<=x1;i++){const d=(i-cx)**2+(j-cy)**2;if(d<=r2)this.fog[j*GW+i]*=Math.min(1,d/r2*.6)}}
 addDrop(x,y,r,grow=0){if(r<1.5&&!grow){this.paintStatic(x,y,r);return}
  const d={x,y,r,vx:0,vy:0,mov:false,hold:0,acc:0,fr:false,grow,seed:rand(100),dead:false};this.drops.push(d);this.absorb(d);
  if(this.drops.length>this.MAXD){let k=this.drops.length-this.MAXD*.9;for(const o of this.drops){if(k<=0)break;if(!o.mov&&!o.dead&&o.r<4){o.dead=true;this.paintStatic(o.x,o.y,o.r);k--}}this.drops=this.drops.filter(o=>!o.dead)}}
 absorb(d){for(const o of this.drops){if(o===d||o.dead)continue;const dx=o.x-d.x,dy=o.y-d.y,rr=(o.r+d.r)*.82;
  if(dx*dx+dy*dy<rr*rr){const big=o.r>d.r&&!d.mov?o:d,sm=big===o?d:o;big.r=Math.cbrt(big.r**3+sm.r**3);big.x=(big.x*big.r+sm.x*sm.r*.3)/(big.r+sm.r*.3);sm.dead=true;if(big!==d){d.dead=true;return}}}}
 stepGlass(dt){if(!this.W||!this.fogImg)return;const D=this.D,W=this.W,H=this.H,area=W*H/1e5,I=this.intensity;
  if(D.rain>0){const rate=Math.min(240,area*(4+D.rain*7)*(1+D.wind/60))*I;let n=rate*dt;
   while(n>0){if(n<1&&Math.random()>n)break;n--;const x=rand(W),y=rand(H);if(this.inZone(x,y)&&Math.random()<.75)continue;
    this.addDrop(x,y,.6+Math.random()**2.2*(2.6+Math.min(D.rain,30)*.16));if(D.rain>6&&Math.random()<.25)for(let k=0;k<3;k++)this.paintStatic(x+rand(-8,8),y+rand(-8,8),rand(.3,.9))}}
  if(D.condens>.55&&!D.freezing&&this.drops.length<this.MAXD*.8){let n=area*D.condens*2.2*I*dt;while(n>0){if(n<1&&Math.random()>n)break;n--;
   const x=rand(W),y=rand(H),i=Math.min(this.GH-1,y/this.CELL|0)*this.GW+Math.min(this.GW-1,x/this.CELL|0);if(this.fog[i]>.55&&!this.prot[i])this.addDrop(x,y,1,rand(.06,.3)*D.condens)}}
  const drying=D.rain===0&&D.condens<.3;
  for(const d of this.drops){if(d.dead)continue;
   if(D.freezing&&!d.fr&&Math.random()<dt*.35*D.cold){d.fr=true;d.mov=false;if(!D.snow&&Math.random()<.08&&!this.inZone(d.x,d.y))this.seedStar(d.x,d.y,d.r)}
   if(!D.freezing&&!D.iceHold&&d.fr&&Math.random()<dt*.4)d.fr=false;
   if(d.fr)continue;
   if(d.grow&&!d.mov){d.r+=d.grow*dt;if(Math.random()<dt*2)this.absorb(d)}
   if(drying){d.r-=dt*(.05+Math.max(0,D.T)*.012)*(1.3-(fin(D.rh)?D.rh:80)/100);if(d.r<.6){d.dead=true;continue}}
   const rc=this.critR(d.x,d.y);
   if(!d.mov&&d.r>rc&&Math.random()<dt*(1+(d.r-rc)*3)){d.mov=true;d.vy=0}
   if(d.mov){if(d.hold>0){d.hold-=dt;continue}
    if(Math.random()<dt*1.6/(1+d.r*.4))d.hold=rand(.04,.35)/(1+d.r*.2);
    const tv=18+(d.r-rc*.7)*62;d.vy+=(tv-d.vy)*Math.min(1,dt*5);d.vx=D.wx*(26+d.r*9)+Math.sin(d.seed+d.y*.045)*6;
    const ox=d.x,oy=d.y;d.x+=d.vx*dt;d.y+=d.vy*dt;d.acc+=Math.hypot(d.x-ox,d.y-oy);
    this.clearStatic(d.x,d.y,d.r*.95);this.clearFog(d.x,d.y-d.r*.5,d.r+2.5);
    if(d.acc>d.r*1.3+rand(d.r*2.5)){d.acc=0;const rd=d.r*rand(.16,.36);d.r=Math.cbrt(Math.max(0,d.r**3-rd**3));this.addDrop(ox+rand(-.6,.6),oy-d.r*.6,rd)}
    this.absorb(d);if(d.r<rc*.72){d.mov=false;d.vy=0}
    if(d.y-d.r>H+4||d.x<-20||d.x>W+20)d.dead=true}}
  this.drops=this.drops.filter(d=>!d.dead);
  this.evapT+=dt;if(this.evapT>.5){const a=(drying?.05:D.rain>0?.012:0)*(D.T>20?2:1);if(a){const c=this.sxs;c.save();c.globalCompositeOperation='destination-out';c.fillStyle=`rgba(0,0,0,${a})`;c.fillRect(0,0,W,H);c.restore()}this.evapT=0}
  this.stepFog(dt);this.stepFrost(dt);this.stepStuck(dt);this.extras?.stepGlass(dt);}
 stepFog(dt,noGrow){this.fogT+=dt;if(this.fogT<1/15)return;const t=noGrow?0:this.fogT;this.fogT=0;const D=this.D,GW=this.GW,GH=this.GH,fog=this.fog;if(!this.fogImg)return;
  const base=Math.max(D.condens*.95,D.freezing?.32*D.cold:0)*this.intensity,grow=this.regrow===0&&this.wiped?0:(.05+.25*D.condens+(D.freezing?.1:0))*clamp(90/(this.regrow||90),.3,3);
  for(let y=0;y<GH;y++)for(let x=0;x<GW;x++){const i=y*GW+x,tgt=base*this.fogN[i]*(this.prot[i]?.3:1)*(1-.25*Math.min(1,D.wind/40));let d=fog[i];
   if(d<tgt){const n=((x>0?fog[i-1]:tgt)+(x<GW-1?fog[i+1]:tgt)+(y>0?fog[i-GW]:tgt)+(y<GH-1?fog[i+GW]:tgt))*.25;d+=t*grow*(.08+1.6*n)*(tgt-d)}else d+=(tgt-d)*t*.18;fog[i]=d}
  const px=this.fogImg.data,fr=D.freezing,cr=fr?226:205,cg=fr?238:224,cb=fr?250:240;let any=0;
  for(let i=0;i<fog.length;i++){const k=i*4,a=Math.min(255,fog[i]*255);px[k]=cr;px[k+1]=cg;px[k+2]=cb;px[k+3]=a;any+=a}
  this.fogAny=any>fog.length*.5;this.flx.putImageData(this.fogImg,0,0);
  const g=this.fgs,W=this.W,H=this.H;g.clearRect(0,0,W,H);if(!this.fogAny)return;g.globalCompositeOperation='source-over';g.fillStyle=this.pattern;g.fillRect(0,0,W,H);
  g.globalCompositeOperation='destination-in';g.imageSmoothingEnabled=true;g.drawImage(this.fogLow,0,0,W,H);
  g.globalCompositeOperation='destination-over';g.globalAlpha=.42;g.drawImage(this.fogLow,0,0,W,H);g.globalAlpha=1;g.globalCompositeOperation='source-over';}
 /* frost: dendritic growth from the frame inwards; wiped areas regrow from their rim */
 seedStar(x,y,r){const a0=rand(6.3);for(let k=0;k<6;k++)this.tips.push({x:x+Math.cos(a0+k*1.047)*r,y:y+Math.sin(a0+k*1.047)*r,a:a0+k*1.047,life:rand(10,26)*(1+this.D.cold),dep:1,acc:0})}
 seedEdge(){const W=this.W,H=this.H,s=Math.random()*4|0,x=s===1?W:s===3?0:rand(W),y=s===0?0:s===2?H:rand(H),a=[Math.PI/2,Math.PI,-Math.PI/2,0][s]+rand(-.7,.7);this.tips.push({x,y,a,life:rand(40,140)*(.6+this.D.cold*.6),dep:0,acc:0})}
 stepFrost(dt){const D=this.D,W=this.W,H=this.H,c=this.fxs;
  if(!D.freezing){if(D.iceHold){this.tips.length=0;return}if(this.frostLen>0){this.thawT+=dt;const a=Math.min(.3,dt*(.6+Math.max(0,D.T)*.15));c.save();c.globalCompositeOperation='destination-out';c.fillStyle=`rgba(0,0,0,${a})`;c.fillRect(0,0,W,H);c.restore();this.frostLen*=1-a;this.tips.length=0;if(this.thawT>6){c.clearRect(0,0,W,H);this.frostLen=0}}return}
  this.thawT=0;const hum=clamp(1-D.spread/6,.25,1),rate=48*D.cold*hum*this.intensity,budget=(W*H/13)*D.cold*this.intensity;
  if(!(this.regrow===0&&this.wiped)&&this.tips.length<260&&this.frostLen<budget&&Math.random()<dt*(3+4*D.cold))this.seedEdge();
  c.lineCap='round';
  for(const p of this.tips){const step=rate*dt*rand(.5,1.5)*(p.dep?.8:1);if(this.inZone(p.x,p.y)){p.life-=step*9;if(p.dep>1)p.life=0}
   const nx=p.x+Math.cos(p.a)*step,ny=p.y+Math.sin(p.a)*step;c.strokeStyle=`rgba(222,240,255,${p.dep===0?.55:p.dep===1?.45:.35})`;c.lineWidth=p.dep===0?1.3:p.dep===1?.85:.5;
   c.beginPath();c.moveTo(p.x,p.y);c.lineTo(nx,ny);c.stroke();p.x=nx;p.y=ny;p.life-=step;p.acc+=step;this.frostLen+=step;p.a+=rand(-.06,.06);
   if(p.dep<3&&p.acc>rand(5,12)){p.acc=0;for(const sgn of [-1,1])if(Math.random()<.7)this.tips.push({x:p.x,y:p.y,a:p.a+sgn*rand(.85,1.2),life:p.life*rand(.25,.5),dep:p.dep+1,acc:0})}
   if(p.x<-5||p.y<-5||p.x>W+5||p.y>H+5)p.life=0}
  this.tips=this.tips.filter(p=>p.life>0);if(this.tips.length>900)this.tips.splice(0,this.tips.length-900);}
 stepStuck(dt){const D=this.D;for(const f of this.stuck){f.age+=dt;if(D.T>.5){f.s-=dt*(.6+D.T*.08);if(f.s<1.2){f.dead=true;this.addDrop(f.x,f.y,rand(1.6,2.8))}}else if(f.age>240)f.dead=true}
  this.stuck=this.stuck.filter(f=>!f.dead);if(this.stuck.length>260)this.stuck.splice(0,this.stuck.length-260);
  const tgt=D.snow>0&&D.T<=.5?clamp(D.snow*4,0,22)*this.intensity:0;
  if(tgt>this.ledge)this.ledge=Math.min(tgt,this.ledge+dt*clamp(D.snow*.25,.2,3));else if(D.T>.5||this.mode==='off'||this.mode==='clear')this.ledge=Math.max(0,this.ledge-dt*(.4+Math.max(0,D.T)*.1));}
 /* ----- sky behind the instruments ----- */
 stepSky(dt){const D=this.D,W=this.W,H=this.H,I=this.intensity;this.time+=dt;
  for(const c of this.clouds){c.x+=(D.wx>=0?1:-1)*(3+D.wind*.45)*c.v*dt;if(c.x>W+40+CLOUD_PAD*c.s)c.x=-(380+CLOUD_PAD)*c.s;if(c.x<-(400+CLOUD_PAD)*c.s)c.x=W+20+CLOUD_PAD*c.s}
  const want=D.rain>0&&this.sky?Math.min(420,Math.round((D.rain*20+30)*I*W/500*Math.min(2,H/650))):0;
  while(this.streaks.length<want)this.streaks.push({x:rand(-W*.3,W*1.3),y:rand(-H,0),z:Math.random()});let excess=this.streaks.length-want;
  for(const s of this.streaks){const v=650+s.z*650;s.y+=v*dt;s.x+=v*dt*D.wx*.8;if(s.y>H+30){if(excess>0){s.dead=true;excess--;continue}s.y=rand(-80,-10);s.x=rand(-W*.3,W*1.3)}}if(this.streaks.some(s=>s.dead))this.streaks=this.streaks.filter(s=>!s.dead);
  const wantF=D.snow>0?Math.min(520,Math.round((D.snow*80+90)*I*W/500*Math.min(2,H/650))):0;
  while(this.flakes.length<wantF)this.flakes.push({x:rand(-W*.2,W*1.2),y:rand(-H,0),z:Math.random()**1.6,ph:rand(6.3),k:Math.random()*6|0,rot:rand(6.3),spin:rand(-1.5,1.5)});let excessF=this.flakes.length-wantF;
  for(const f of this.flakes){const v=(20+f.z*60)*(1+Math.sin(this.time*2.1+f.ph)*.18);f.y+=v*dt;f.rot+=f.spin*dt;f.x+=(D.wx*90*(.4+f.z)+Math.sin(this.time*(.9+f.z)+f.ph)*(8+f.z*18))*dt;
   if(f.z>.55&&f.z<.85&&Math.random()<dt*.12&&!this.inZone(f.x,f.y)){this.stuck.push({x:f.x,y:f.y,s:rand(3.5,8),rot:rand(6.3),k:Math.random()*4|0,age:0});f.y=-10}
   if(f.y>H+10){if(excessF>0){f.dead=true;excessF--;continue}f.y=rand(-40,-5);f.x=rand(-W*.2,W*1.2)}if(f.x>W*1.25)f.x=-W*.2;if(f.x<-W*.25)f.x=W*1.2}
  if(this.flakes.some(f=>f.dead))this.flakes=this.flakes.filter(f=>!f.dead);
  if(D.stars>.45){this.nextShoot-=dt;if(this.nextShoot<0&&!this.shooting){this.shooting={x:rand(W*.1,W*.8),y:rand(20,Math.min(H*.35,320)),a:rand(.35,.75),t:0};this.nextShoot=rand(8,25)}}
  if(this.shooting){this.shooting.t+=dt;if(this.shooting.t>.9)this.shooting=null}
  if(D.storm){this.nextBolt-=dt;if(this.nextBolt<0){this.bolt=this.makeBolt();this.nextBolt=rand(3,11)}}
  if(this.bolt){this.bolt.t+=dt;if(this.bolt.t>.75)this.bolt=null}
  let env=0;if(this.bolt){const k=[[0,0],[.05,1],[.12,.15],[.2,.85],[.32,.1],[.42,.45],[.75,0]],t=this.bolt.t;for(let i=1;i<k.length;i++)if(t>=k[i-1][0]&&t<=k[i][0]){env=k[i-1][1]+(k[i][1]-k[i-1][1])*(t-k[i-1][0])/(k[i][0]-k[i-1][0]);break}}
  this.flash=env*I;this.extras?.stepSky(dt);}
 makeBolt(){const segs=[],W=this.W,H=Math.min(this.H,700),x0=rand(W*.15,W*.85);const br=(x,y,a,len,w,d)=>{let cx=x,cy=y;const n=Math.round(len/14);for(let i=0;i<n;i++){const nx=cx+Math.cos(a)*14+rand(-9,9),ny=cy+Math.sin(a)*14;segs.push([cx,cy,nx,ny,w]);cx=nx;cy=ny;if(d<2&&Math.random()<.09)br(cx,cy,a+rand(-.9,.9),len*rand(.2,.45),w*.5,d+1)}};
  br(x0,-5,Math.PI/2+rand(-.25,.25),H*rand(.5,.95),2.2,0);return{segs,t:0}}
 drawMoon(c,x,y,R,p){const D=this.D,A=this.extras?.astro;if(A?.ownsMoon())return;const g=c.createRadialGradient(x,y,R*.8,x,y,R*5);g.addColorStop(0,`rgba(200,215,240,${.18*D.dark})`);g.addColorStop(1,'rgba(200,215,240,0)');c.fillStyle=g;c.beginPath();c.arc(x,y,R*5,0,7);c.fill();
  if(fin(D.rh)&&D.rh>85&&fin(D.cloud)&&D.cloud>.2&&D.cloud<.85){c.strokeStyle=`rgba(210,220,240,${.07*D.dark})`;c.lineWidth=6;c.beginPath();c.arc(x,y,R*6.5,0,7);c.stroke()}
  if(A?.phaseMoon(c,x,y,R,p))return;
  c.save();c.beginPath();c.arc(x,y,R,0,7);c.clip();c.fillStyle='#e9ecf2';c.fillRect(x-R,y-R,2*R,2*R);c.fillStyle='rgba(120,130,150,.25)';
  for(const [a,b,s] of [[-.3,-.2,.28],[.25,.15,.22],[-.1,.4,.16],[.4,-.35,.12],[-.45,.2,.1]]){c.beginPath();c.arc(x+a*R,y+b*R,s*R,0,7);c.fill()}
  const k=Math.cos(p*2*Math.PI),wax=p<.5;c.fillStyle='rgba(10,16,30,.93)';c.beginPath();c.arc(x,y,R,-Math.PI/2,Math.PI/2,wax);c.ellipse(x,y,Math.abs(k)*R,R,0,Math.PI/2,-Math.PI/2,(k>0)===wax);c.fill();c.restore()}
 renderSky(){const c=this.sx;if(!c)return;const D=this.D,W=this.W,H=this.H,S=sprites(),t=this.time;c.clearRect(0,0,W,H);c.globalAlpha=1;if(this.mode==='off')return;
  const cl=fin(D.cloud)?D.cloud:0,sun=fin(D.sun)?D.sun:(D.dark>.5?-20:20);
  if(this.paintSky){const day=clamp((sun+4)/30,0,1),tw=clamp(1-Math.abs(sun+3)/9,0,1),grey=[38,46,60];const top=mix([6,11,24],[24,58,102],day),bot=mix(mix([11,22,42],[78,120,170],day),[150,92,70],tw*.8);
   const g=c.createLinearGradient(0,0,0,H);g.addColorStop(0,rgb(mix(top,mix(grey,[110,125,145],day),cl*.75)));g.addColorStop(1,rgb(mix(bot,mix(grey,[130,142,160],day),cl*.7)));c.fillStyle=g;c.fillRect(0,0,W,H)}
  if(D.stars>0){if(D.stars>.6&&cl<.35&&this.milky){c.globalAlpha=(D.stars-.6)*2.2;c.drawImage(this.milky,0,0,W,H);c.globalAlpha=1}
   for(const s of this.stars){const tw2=.55+.45*Math.sin(t*s.sp+s.ph)*Math.sin(t*s.sp*.37+s.ph*2),al=Math.min(1,D.stars*s.b*tw2*1.9);if(al<.03)continue;
    c.fillStyle=`rgba(${s.c},${al})`;c.beginPath();c.arc(s.x,s.y,s.r,0,7);c.fill();
    if(s.r>1.4&&al>.5){c.strokeStyle=`rgba(${s.c},${al*.35})`;c.lineWidth=.6;c.beginPath();c.moveTo(s.x-s.r*4,s.y);c.lineTo(s.x+s.r*4,s.y);c.moveTo(s.x,s.y-s.r*4);c.lineTo(s.x,s.y+s.r*4);c.stroke()}}}
  if(this.shooting){const sh=this.shooting,p=sh.t/.9,len=120,x=sh.x+Math.cos(sh.a)*p*260,y=sh.y+Math.sin(sh.a)*p*260,g=c.createLinearGradient(x,y,x-Math.cos(sh.a)*len,y-Math.sin(sh.a)*len);
   g.addColorStop(0,`rgba(255,255,255,${(1-p)*.9})`);g.addColorStop(1,'rgba(255,255,255,0)');c.strokeStyle=g;c.lineWidth=1.4;c.beginPath();c.moveTo(x,y);c.lineTo(x-Math.cos(sh.a)*len,y-Math.sin(sh.a)*len);c.stroke()}
  if(this.paintSky&&D.dark>.25)this.drawMoon(c,W*.8,Math.min(H*.13,90),Math.min(W,H)*.045,D.moon);
  if(this.paintSky&&sun>-3){const sy=H*.82-clamp(sun,-3,60)/60*H*.72,sxp=W*.22,v=clamp((sun+3)/8,0,1)*(1-cl*.85),g=c.createRadialGradient(sxp,sy,0,sxp,sy,H*.5);
   g.addColorStop(0,`rgba(255,240,205,${.75*v})`);g.addColorStop(.06,`rgba(255,225,170,${.4*v})`);g.addColorStop(.35,`rgba(255,200,140,${.08*v})`);g.addColorStop(1,'rgba(255,200,140,0)');c.fillStyle=g;c.fillRect(0,0,W,H)}
  this.extras?.renderSkyBack(c);c.globalAlpha=1;
  if(cl>0)for(const k of this.clouds){const al=clamp(cl*1.25-k.o*.9,0,1);if(al<=0)continue;const sp=S.CLOUDS[k.k],w=(360+CLOUD_PAD*2)*k.s,h=(170+CLOUD_PAD*2)*k.s,cx=k.x-CLOUD_PAD*k.s,cy=k.y-CLOUD_PAD*k.s;
   c.globalAlpha=al*(.35+.55*D.dark);c.drawImage(sp.d,cx,cy,w,h);c.globalAlpha=al*(1-D.dark)*.55;c.drawImage(sp.l,cx,cy,w,h);if(this.flash>0){c.globalAlpha=this.flash*al*.9;c.drawImage(sp.l,cx,cy,w,h)}}
  c.globalAlpha=1;
  if(D.fogSky>0){for(let i=0;i<4;i++){const y=Math.min(H,700)*(.25+i*.2)+Math.sin(t*.07+i)*20,x=((t*(4+D.wind)*(i%2?1:-1)*.6+i*W*.4)%(W*1.6))-W*.3,fg=c.createRadialGradient(x,y,0,x,y,W*.7);
   fg.addColorStop(0,`rgba(${mix([60,70,88],[190,200,212],1-D.dark*.8).join(',')},${.3*D.fogSky})`);fg.addColorStop(1,'rgba(150,160,175,0)');c.fillStyle=fg;c.fillRect(0,0,W,H)}}
  if(this.bolt){c.lineCap='round';for(const [x0,y0,x1,y1,w] of this.bolt.segs){c.strokeStyle=`rgba(190,210,255,${this.flash*.35})`;c.lineWidth=w*5;c.beginPath();c.moveTo(x0,y0);c.lineTo(x1,y1);c.stroke();c.strokeStyle=`rgba(255,255,255,${Math.min(1,this.flash*1.4)})`;c.lineWidth=w;c.beginPath();c.moveTo(x0,y0);c.lineTo(x1,y1);c.stroke()}}
  if(this.flash>0){c.fillStyle=`rgba(200,215,255,${this.flash*.35})`;c.fillRect(0,0,W,H)}
  if(this.streaks.length){c.lineCap='round';for(const s of this.streaks){const l=10+s.z*22;c.strokeStyle=`rgba(185,210,240,${.07+s.z*.2+this.flash*.3})`;c.lineWidth=.5+s.z*.9;c.beginPath();c.moveTo(s.x,s.y);c.lineTo(s.x-D.wx*.8*l,s.y-l);c.stroke()}}
  for(const f of this.flakes){if(f.z>.85){const s=10+(f.z-.85)*90;c.globalAlpha=.28+this.flash*.3;c.drawImage(S.BOKEH,f.x-s,f.y-s,s*2,s*2);continue}
   const s=2.4+f.z*13;c.globalAlpha=.55+f.z*.45;if(s<2.6){c.fillStyle='#f4f8ff';c.beginPath();c.arc(f.x,f.y,s*.45,0,7);c.fill();continue}
   c.save();c.translate(f.x,f.y);c.rotate(f.rot);c.scale(1,.75+.25*Math.abs(Math.cos(f.rot*.7)));c.drawImage(S.FLAKES[f.k],-s,-s,s*2,s*2);c.restore()}
  c.globalAlpha=1;this.extras?.renderSky(c);c.globalAlpha=1;
  if(this.paintSky){const day=clamp((sun+4)/30,0,1);c.fillStyle=`rgba(8,14,26,${.38+.25*day-.22*D.stars})`;c.fillRect(0,0,W,H)}
  this.extras?.postSky(c);}
 render(){const c=this.gx,W=this.W,H=this.H,D=this.D,S=sprites();if(!W)return;c.clearRect(0,0,W,H);if(this.mode==='off')return;
  this.extras?.renderBehind(c);c.globalAlpha=1;
  if(this.fogAny)c.drawImage(this.fogc,0,0,W,H);c.drawImage(this.stat,0,0,W,H);if(this.frostLen>0)c.drawImage(this.frost,0,0,W,H);this.extras?.renderFilm(c);
  for(const d of this.drops){const sp=d.fr?S.ICE:S.DROP;let rx=d.r,ry=d.r;if(d.mov&&d.hold<=0){ry*=1.18;rx*=.92}const a=rx/SR,b=ry/SR;c.drawImage(sp,d.x-SC*a,d.y-SC*b,SP*a,SP*b)}
  for(const f of this.stuck){const s=f.s*1.15;c.save();c.translate(f.x,f.y);c.rotate(f.rot);c.globalAlpha=D.T>.5?.7:.9;c.drawImage(S.STUCK[f.k],-s,-s*.85,2*s,1.7*s);c.restore()}
  c.globalAlpha=1;
  if(this.ledge>.5){const L=this.ledge,g=c.createLinearGradient(0,H-L*1.4,0,H);g.addColorStop(0,'rgba(240,246,255,.95)');g.addColorStop(1,'rgba(190,205,225,.95)');c.fillStyle=g;c.beginPath();c.moveTo(0,H);
   for(let x=0;x<=W;x+=12)c.lineTo(x,H-L*(.75+.25*Math.sin(x*.05)+.12*Math.sin(x*.17)));c.lineTo(W,H);c.fill();c.strokeStyle='rgba(255,255,255,.6)';c.lineWidth=1;c.stroke()}
  this.extras?.renderGlass(c);c.globalAlpha=1;
  if(D.sunny&&fin(D.sun)&&D.sun>8&&D.rain===0&&this.cfg.flare!==false){const v=(1-(fin(D.cloud)?D.cloud/.4:0))*clamp((D.sun-8)/20,0,1)*.6,hh=Math.min(H,700),sy=hh*.82-clamp(D.sun,0,60)/60*hh*.72,sxp=W*.22;
   if(v>0)for(const [t,r,col] of [[.35,26,'255,220,160'],[.6,14,'160,220,255'],[.85,40,'210,170,255'],[1.15,9,'255,240,200']]){const x=sxp+(W/2-sxp)*t*2,y=sy+(hh/2-sy)*t*2,g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,`rgba(${col},${.12*v})`);g.addColorStop(.8,`rgba(${col},${.05*v})`);g.addColorStop(1,`rgba(${col},0)`);c.fillStyle=g;c.beginPath();c.arc(x,y,r,0,7);c.fill()}}
  if(this.flash>0){c.fillStyle=`rgba(230,238,255,${this.flash*.12})`;c.fillRect(0,0,W,H)}}
 /* ----- loop ----- */
 busy(){const D=this.D;return this.mode!=='off'&&(D.rain>0||D.snow>0||D.condens>0||D.fogSky>0||D.freezing||D.stars>0||D.storm||this.drops.length||this.stuck.length||this.frostLen>0||this.ledge>0||this.bolt||this.fogAny||this.streaks.length||this.flakes.length||!!this.extras?.busy())}
 schedule(){if(this.dead)return;const run=!this.paused&&!this.reduced&&this.visible&&!document.hidden&&this.busy();if(run&&!this.raf)this.raf=requestAnimationFrame(t=>this.frame(t));}
 frame(now){this.raf=0;if(this.dead)return;const dt=Math.min(.05,(now-(this.lastT||now))/1000);this.lastT=now;this.acc+=dt;
  const idle=this.D.rain===0&&this.D.snow===0&&!this.D.freezing&&!this.D.storm&&!this.drops.some(d=>d.mov||d.grow)&&!this.bolt,step=1/(idle&&(this.D.stars>0||this.extras?.calm())?15:this.fps);
  if(this.acc+.001>=step){const s=Math.min(.05,this.acc);this.acc=0;this.zoneT+=s;if(this.zoneT>2)this.zones();this.stepSky(s);this.stepGlass(s);this.renderSky();this.render()}
  this.schedule();}
 warm(seconds){for(let i=0;i<seconds*20;i++){this.stepSky(.05);this.stepGlass(.05)}}
 still(){if(!this.W||!this.reduced)return;if(!this.warmedStill){this.warm(12);this.warmedStill=true}this.fogT=1/15;this.stepGlass(0);this.renderSky();this.render()}
 /* ----- wiping ----- */
 point(e){const r=this.canvas.getBoundingClientRect();return [(e.clientX-r.left)*this.W/r.width,(e.clientY-r.top)*this.H/r.height]}
 start(e){if(!this.active||(e.button!==undefined&&e.button!==0))return;e.preventDefault();e.stopPropagation();this.pointer=e.pointerId;try{this.canvas.setPointerCapture(e.pointerId)}catch{}this.last=this.point(e);this.erase(this.last,this.last)}
 move(e){if(this.pointer!==e.pointerId||!this.last)return;e.preventDefault();e.stopPropagation();const p=this.point(e);this.erase(this.last,p);this.last=p}
 end(e){if(this.pointer!==e.pointerId)return;this.pointer=null;this.last=null;this.lastWipe=Date.now()}
 erase(a,b){const R=this.brush,n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/6));
  for(let i=0;i<=n;i++){const x=a[0]+(b[0]-a[0])*i/n,y=a[1]+(b[1]-a[1])*i/n;this.clearFog(x,y,R);this.clearStatic(x,y,R);
   for(const d of this.drops)if(!d.dead&&Math.hypot(d.x-x,d.y-y)<R+d.r){d.dead=true;if(Math.random()<.25&&!d.fr)this.paintStatic(x+rand(-R,R)*.9,y+R*.9,rand(.6,1.6))}
   for(const f of this.stuck)if(Math.hypot(f.x-x,f.y-y)<R)f.dead=true}
  this.drops=this.drops.filter(d=>!d.dead);this.stuck=this.stuck.filter(f=>!f.dead);
  const f=this.fxs;f.save();f.globalCompositeOperation='destination-out';f.lineCap='round';f.lineWidth=R*2;f.strokeStyle='rgba(0,0,0,.88)';f.beginPath();f.moveTo(a[0],a[1]);f.lineTo(b[0]+.01,b[1]);f.stroke();f.restore();
  if(this.D.freezing){f.strokeStyle='rgba(225,240,255,.18)';f.lineWidth=.6;const ang=Math.atan2(b[1]-a[1],b[0]-a[0])+Math.PI/2;for(let k=0;k<4;k++){const o=rand(-R,R);f.beginPath();f.moveTo(a[0]+Math.cos(ang)*o,a[1]+Math.sin(ang)*o);f.lineTo(b[0]+Math.cos(ang)*o,b[1]+Math.sin(ang)*o);f.stroke()}
   if(Math.random()<.5){const an=rand(6.3);this.tips.push({x:b[0]+Math.cos(an)*R,y:b[1]+Math.sin(an)*R,a:an+Math.PI,life:rand(15,40),dep:1,acc:0})}}
  this.tips=this.tips.filter(p=>Math.hypot(p.x-b[0],p.y-b[1])>R);this.frostLen=Math.max(0,this.frostLen-Math.PI*R*R/(this.W*this.H)*this.frostLen*.4);
  this.extras?.erase(a,b,R);this.wiped=true;this.lastWipe=Date.now();this.fogT=1/15;this.stepFog(0,true);this.render();}
}

/* ---------- Wetterglas · Effekt-Prototyp (preview inside the settings menu) ---------- */
export const PREVIEW_PRESETS=[
 ['Live-Werte',null],
 ['Sternklare Nacht',{rain:0,wind:5,dir:270,t:2,td:-5,sun:-35,cloud:0,storm:false}],
 ['Nieselregen',{rain:.8,wind:8,dir:240,t:9,td:8.2,sun:12,cloud:95,storm:false}],
 ['Starkregen & Sturm',{rain:28,wind:70,dir:250,t:12,td:10.5,sun:8,cloud:100,storm:false}],
 ['Gewitter',{rain:14,wind:38,dir:220,t:19,td:16,sun:-4,cloud:100,storm:true}],
 ['Taunacht',{rain:0,wind:2,dir:90,t:6.4,td:5.2,sun:-30,cloud:5,storm:false}],
 ['Nebel',{rain:0,wind:1,dir:90,t:3.5,td:3.3,sun:4,cloud:100,storm:false}],
 ['Frostmorgen',{rain:0,wind:3,dir:60,t:-6,td:-7.2,sun:3,cloud:0,storm:false}],
 ['Schneefall',{rain:3,wind:16,dir:300,t:-1.5,td:-2.4,sun:6,cloud:100,storm:false}],
 ['Sommersonne',{rain:0,wind:10,dir:200,t:29,td:13,sun:55,cloud:8,storm:false}],
 ['Leichter Frost',{rain:0,wind:2,dir:80,t:-1.5,td:-2.6,sun:6,cloud:20,storm:false}],
 ['Starker Frost',{rain:0,wind:1,dir:60,t:-10,td:-11.2,sun:-8,cloud:0,storm:false}],
 ['Reifnacht',{rain:0,wind:1,dir:90,t:-3,td:-3.4,sun:-25,cloud:5,storm:false}],
 ['Dunst bei Frost',{rain:0,wind:3,dir:250,t:-2.4,td:-3,sun:4,cloud:70,storm:false}],
 ['Starker Beschlag',{rain:0,wind:0,dir:90,t:7,td:6.85,sun:-12,cloud:60,storm:false}],
 ['Glatteis',{rain:1.5,wind:6,dir:250,t:-1.2,td:-1.8,sun:2,cloud:100,storm:false,kind:'freezing',states:'freezing_rain_possible',scenario:'glaze'}],
 ['Eiszapfen',{rain:0,wind:3,dir:200,t:-2,td:-4.5,sun:18,cloud:15,storm:false,scenario:'icicles'}],
 ['Neuschnee',{rain:2.5,wind:24,dir:290,t:-3,td:-4,sun:8,cloud:100,storm:false,scenario:'snowcover'}],
 ['Nassschnee',{rain:3,wind:10,dir:250,t:.8,td:.4,sun:5,cloud:100,storm:false,scenario:'wetsnow'}],
 ['Tauwetter',{rain:0,wind:6,dir:220,t:5,td:3,sun:15,cloud:60,storm:false,scenario:'thaw'}],
 ['Bodenfrost',{rain:0,wind:1,dir:90,t:1.5,td:.2,sun:-3,cloud:0,storm:false,states:'hoarfrost_possible,sunrise_ice_possible',scenario:'groundfrost'}],
 ['Hagelschauer',{rain:18,wind:45,dir:240,t:14,td:11,sun:20,cloud:100,storm:true,kind:'hail',states:'hail_possible'}],
 ['Graupel',{rain:4,wind:25,dir:300,t:1.5,td:.5,sun:10,cloud:95,storm:false,kind:'graupel',states:'graupel_possible'}],
 ['Nachtglanz',{rain:0,wind:1,dir:90,t:6.4,td:5.4,sun:-30,cloud:0,storm:false,scenario:'lights',moon:.4}],
 ['Mondkorona',{rain:0,wind:2,dir:90,t:4,td:3.4,sun:-30,cloud:40,storm:false,moon:.5}],
 ['Halo & Nebensonnen',{rain:0,wind:8,dir:300,t:-2,td:-8,sun:18,cloud:35,storm:false}],
 ['Diamantstaub',{rain:0,wind:2,dir:0,t:-14,td:-16,sun:8,cloud:0,storm:false}],
 ['Sonnenstrahlen',{rain:0,wind:10,dir:250,t:8,td:2,sun:6,cloud:55,storm:false}],
 ['Hitzeflimmern',{rain:0,wind:6,dir:180,t:33,td:12,sun:55,cloud:5,storm:false}],
 ['Adventsnacht',{rain:0,wind:3,dir:90,t:-3,td:-6,sun:-30,cloud:5,storm:false,scenario:'advent'}]
];
const PRESET_EXTRA={kind:'',states:'',scenario:'',moon:NaN,sky:''};
/* Sky preview: each astronomical effect / gimmick on its own, with a fitting simulated sky (preview only, never live). */
const SKY_NIGHT={rain:0,wind:3,dir:270,t:3,td:-3,sun:-28,cloud:0,storm:false,kind:'',states:'',scenario:''};
const SKY_SCENE=id=>id.startsWith('solar.')?{...SKY_NIGHT,t:20,td:9,sun:38,cloud:5}:id==='greenflash'?{...SKY_NIGHT,t:16,td:6,sun:.5}:id==='nlc'?{...SKY_NIGHT,t:14,td:8,sun:-10}:id==='zodiacal'?{...SKY_NIGHT,sun:-22}:id.startsWith('ufo.')?{...SKY_NIGHT,sun:-20,cloud:20}:SKY_NIGHT;
const SKY_LABEL=Object.fromEntries([...SKY_PREVIEW_GROUPS.flatMap(g=>g[1]),...METEOR_SHOWERS.map(s=>[s.id,s.name.de])]);
const fmtDate=iso=>iso?iso.slice(8,10)+'.'+iso.slice(5,7)+'.'+iso.slice(0,4):'';
const TYPE_DE={P:'Halbschatten',U:'partiell',T:'total',A:'ringförmig',H:'hybrid'};
function skyStatusText(ms,lat,lon){const s=skyStatus(ms,lat,lon),parts=[];
 if(s.showers.length)parts.push('Sternschnuppen im typischen Fenster: '+s.showers.map(x=>x.name+(x.radiantAlt===null?' (Standort fehlt)':x.radiantAlt>0?` (Radiant ${Math.round(x.radiantAlt)}° hoch)`:' (Radiant unter dem Horizont)')).join(', '));else parts.push('Heute kein Meteorstrom im typischen Fenster');
 if(s.nextLunar)parts.push(`nächste Mondfinsternis ${fmtDate(s.nextLunar.date)} (${TYPE_DE[s.nextLunar.type]}, ${s.nextLunar.region}; Max. ${s.nextLunar.maxTD} TT)`);
 if(s.nextSolar)parts.push(`nächste Sonnenfinsternis ${fmtDate(s.nextSolar.date)} (global ${TYPE_DE[s.nextSolar.globalType]}, ${s.nextSolar.region})`);
 if(s.comets.length)parts.push('Kometen-Kandidaten dieses Jahr: '+s.comets.join(', '));
 return parts.join(' · ')+'. Live erscheinen nur Sternschnuppen bei Dunkelheit, klarem Himmel und Radiant über dem Horizont; Finsternisse, Kometen, Polarlicht und Satelliten ohne Kontakt- bzw. Positionsdaten nur als Kalenderhinweis.'}
const skyMarkup=()=>{const p=readSkyPrefs();return `<div class="wgp-sky" data-wgp-sky><div class="wgp-sky-head"><b>Himmelsereignisse &amp; Gimmicks</b><small>Vorschau: jedes Ereignis einzeln, simuliert und beschleunigt – keine Beobachtung</small></div>
<div class="wgp-chips" role="group" aria-label="Live-Schalter"><button data-wgp-pref="astro" aria-pressed="${p.astro}">Himmelsereignisse live</button><button data-wgp-pref="fun" aria-pressed="${p.fun}">Fun-Gimmicks live</button><button data-wgp-sky-id="" aria-pressed="true">Vorschau aus</button></div>
<div class="wgp-sky-group"><span>Sternschnuppen</span><div class="wgp-chips"><select data-wgp-meteor aria-label="Meteorstrom"><option value="">Meteorstrom wählen …</option>${METEOR_SHOWERS.map(s=>`<option value="${s.id}">${s.name.de} (${s.iau})</option>`).join('')}</select></div></div>
${SKY_PREVIEW_GROUPS.map(([g,items])=>`<div class="wgp-sky-group"><span>${g}</span><div class="wgp-chips">${items.map(([id,l])=>`<button data-wgp-sky-id="${id}" aria-pressed="false">${l}</button>`).join('')}</div></div>`).join('')}
<p class="wgp-sky-status" data-wgp-sky-status></p></div>`};
const SLIDERS=[['rain','Regenrate',0,40,.1,'mm/h',1],['wind','Wind',0,120,1,'km/h',0],['dir','Windrichtung',0,359,1,'°',0],['t','Temperatur',-15,35,.1,'°C',1],['td','Taupunkt',-20,30,.1,'°C',1],['sun','Sonnenhöhe',-60,60,1,'°',0],['cloud','Bewölkung',0,100,1,'%',0]];
/* Simulation-only, simplified mode choice for the visual preview (AIE thresholds for fog/dew; no AIE windows or hysteresis). */
export function previewMode(s){if(s.kind==='freezing'||s.kind==='hail')return s.rain>.05?'rain':'clear';if(s.kind==='graupel')return s.t<=1?'snow':'rain';const sp=s.t-s.td,rh=humidityFrom(s.t,s.td);if(s.rain>.05)return s.t<=1?'snow':'rain';if(s.t<=0)return 'frost';if(rh>=95&&sp<=1&&s.wind<=5)return 'fog';if(rh>=90&&sp<=2)return 'dew';return 'clear'}
export const previewCSS=`.wgp{display:grid;gap:12px}.wgp-note{margin:0;color:#c2d5e6;font-size:12px}.wgp-stage{position:relative;height:clamp(300px,52vh,440px);border-radius:14px;overflow:hidden;isolation:isolate;border:2px solid transparent;background:linear-gradient(#0b1424,#0b1424) padding-box,linear-gradient(130deg,#dbe4eb,#555e66 18%,#252b33 38%,#e0e5e8 51%,#59616b 72%,#c0c8d0) border-box}
.wgp-stage canvas{position:absolute;inset:0;width:100%;height:100%;display:block}.wgp-stage canvas.weather-sky{z-index:0}.wgp-stage canvas.weather-glass{z-index:2;pointer-events:none}.wgp-stage canvas.weather-glass.wiping{pointer-events:auto;touch-action:none;cursor:crosshair}
.wgp-ui{position:absolute;inset:0;z-index:1;display:flex;flex-direction:column;justify-content:center;gap:10px;padding:16px;pointer-events:none}.wgp-badge{position:absolute;left:12px;top:10px;z-index:3;font-size:11px;letter-spacing:.12em;color:#e5ca95;text-transform:uppercase;text-shadow:0 1px 2px #000}
.wgp-big{text-align:center;font-size:clamp(44px,11vw,72px);font-weight:300;line-height:1;color:#f3f6fa;text-shadow:0 2px 6px #0008}.wgp-big small{font-size:.32em;vertical-align:top;color:#aab8c7}.wgp-state{text-align:center;color:#9cc4ee;font-size:12px;min-height:16px}
.wgp-row{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;text-align:center;background:#0a142080;border:1px solid #a0bee624;border-radius:12px;padding:8px}.wgp-row span{display:block;font-size:11px;color:#aab8c7}.wgp-row b{font-size:17px;font-weight:400;color:#eef3f8;white-space:nowrap}
.wgp-tools{position:absolute;right:10px;top:8px;z-index:3;display:flex;gap:6px}.wgp-chips{display:flex;flex-wrap:wrap;gap:6px}.wgp button{font:500 13px/1.1 var(--primary-font-family,system-ui,sans-serif);color:#e6edf3;background:linear-gradient(160deg,#223142,#0f1822);border:1px solid #6b7886;border-radius:9px;padding:0 12px;min-height:36px;cursor:pointer}.wgp button:hover{border-color:#b69a63}.wgp button:focus-visible{outline:2px solid #ddbc7b;outline-offset:2px}.wgp-tools button{background:#0e1826cc;backdrop-filter:blur(4px)}.wgp button[aria-pressed=true]{background:linear-gradient(#3a2f17,#251e0f);border-color:#d4b06a;color:#f4dfae}
.wgp-sl{display:grid;grid-template-columns:104px minmax(0,1fr) 70px;align-items:center;gap:8px}.wgp-sl label{font-size:12px;color:#aab8c7}.wgp-sl output{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap;font-size:13px}.wgp-sl input{width:100%;accent-color:#d4b06a}
.wgp-tags{display:flex;flex-wrap:wrap;gap:5px}.wgp-tags span{font-size:11px;padding:3px 8px;border-radius:999px;border:1px solid #24344f;color:#8d9bb2}.wgp-tags span.on{color:#cfe3ff;border-color:#3c6ea8;background:#11243f}.wgp-stats{font:11px/1.4 ui-monospace,monospace;color:#8d9bb2}
@media(max-width:460px){.wgp-sl{grid-template-columns:88px minmax(0,1fr) 62px}}
.wgp-sky{display:grid;gap:8px;padding-top:10px;border-top:1px solid #a0bee624}.wgp-sky-head{display:flex;flex-wrap:wrap;align-items:baseline;gap:4px 10px}.wgp-sky-head b{font-size:13px;letter-spacing:.08em;text-transform:uppercase;color:#e5ca95}.wgp-sky-head small,.wgp-sky-status{font-size:11px;color:#9fb0c4;margin:0}.wgp-sky-group{display:grid;gap:4px}.wgp-sky-group>span{font-size:11px;color:#aab8c7;letter-spacing:.06em}.wgp select{font:500 13px/1.1 var(--primary-font-family,system-ui,sans-serif);color:#e6edf3;background:#0f1822;border:1px solid #6b7886;border-radius:9px;min-height:36px;padding:0 8px;max-width:100%}`;
const TIER_LABELS={classic:'Classic',living:'Living',livingplus:'Living+'};
/* V3.7.3 DEV (Claude): Effekt-Vorschau neu geordnet – das Vorschaubild steht fest (Desktop/iPad quer links, Handy/iPad hoch
   oben), nur die Bedienung scrollt. Kategorien und Untergruppen klappen mit dem Premium-Chevron; Erklärtexte liegen hinter
   einem kleinen Info-i. Reine DOM-Umordnung: alle Knöpfe bleiben dieselben Elemente innerhalb von .wgp (Event-Delegation),
   Funktionen und Inhalte unverändert. Geöffnete Bereiche werden gemerkt. */
const ACC_KEY='wsp.preview.sections',ACC_DEFAULT={wetter:true};
const readAcc=()=>{try{const v=JSON.parse(localStorage.getItem(ACC_KEY)||'null');return v&&typeof v==='object'?v:{...ACC_DEFAULT}}catch{return {...ACC_DEFAULT}}};
const writeAcc=v=>{try{localStorage.setItem(ACC_KEY,JSON.stringify(v))}catch{}};
const ART={chev:new URL('./assets/system-chevron-silver.webp',import.meta.url).href,info:new URL('./assets/info.webp',import.meta.url).href};
export const previewLayoutCSS=`.wgp.wgp-shell{display:block;container:wgp/inline-size}
.wgp-grid{display:grid;gap:14px;grid-template-columns:minmax(0,1fr);align-items:start}
.wgp-fixed{position:sticky;top:var(--wgp-top,0px);z-index:6;display:grid;gap:8px;padding:4px 0 10px;background:var(--wgp-bg,#16212f);box-shadow:0 10px 14px -12px #000c}
.wgp-fixed .wgp-stage{height:clamp(200px,33vh,340px)}.wgp-fixed .wgp-ui{padding-top:44px;justify-content:flex-start;gap:6px}
.wgp-panel{display:grid;gap:10px;min-width:0}
@container wgp (min-width:820px){.wgp-grid{grid-template-columns:minmax(0,1.3fr) minmax(0,1fr);gap:18px}.wgp-fixed{padding:0;box-shadow:none;background:none}.wgp-fixed .wgp-stage{height:clamp(300px,calc(100dvh - 250px),560px)}.wgp-fixed .wgp-ui{padding-top:16px;justify-content:center;gap:10px}}
.wgp-acc{border:1px solid #a0bee62e;border-radius:12px;background:#0c151f8c}.wgp-acc>.wgp-acc-h{display:flex;align-items:center;gap:8px;padding:0 6px 0 0}
.wgp .wgp-acc-t{flex:1;display:flex;align-items:center;justify-content:space-between;gap:8px;background:none;border:0;min-height:44px;padding:0 10px 0 14px;text-align:left;font:600 14px/1.2 Georgia,serif;letter-spacing:.04em;color:#e5ca95}
.wgp .wgp-acc-t:hover{border:0;color:#f4dfae}.wgp-chev{width:18px;height:18px;object-fit:contain;transform:rotate(-90deg);transition:transform .2s ease;opacity:.9}.wgp-acc-t[aria-expanded=true] .wgp-chev{transform:rotate(90deg)}
.wgp-acc-b{display:grid;gap:10px;padding:2px 12px 14px}.wgp-acc-b[hidden]{display:none}
.wgp-sub{border-top:1px solid #a0bee61f}.wgp-sub>.wgp-acc-h{display:flex;align-items:center;gap:6px}.wgp .wgp-sub .wgp-acc-t{min-height:38px;padding:0 4px;font:500 12px/1.2 var(--primary-font-family,system-ui,sans-serif);letter-spacing:.06em;color:#aab8c7}.wgp-sub .wgp-chev{width:14px;height:14px}.wgp-sub>.wgp-acc-b{padding:0 0 10px}
.wgp-i{flex:none;width:30px;height:30px;display:grid;place-items:center;cursor:pointer;border-radius:50%}.wgp-i:focus-visible{outline:2px solid #ddbc7b;outline-offset:1px}.wgp-i img{width:19px;height:19px;object-fit:contain;opacity:.85}.wgp-i:hover img{opacity:1}.wgp-i[aria-pressed=true] img{opacity:1;filter:drop-shadow(0 0 3px #d4b06a88)}
.wgp-infotext{margin:0;font-size:11px;line-height:1.45;color:#9fb0c4}.wgp-infotext[hidden]{display:none}.wgp-infotext p,.wgp-infotext small{display:block;margin:0 0 4px;font-size:11px;color:#9fb0c4}
.wgp-fixed-row{display:flex;align-items:center;gap:6px;min-height:30px}.wgp-fixed-row .wgp-infotext{flex:1}
.wgp-fw-select{flex:1;min-width:0;min-height:44px;background:#0c151f;color:#e6edf5;border:1px solid #a0bee652;border-radius:10px;padding:0 10px;font:inherit;font-size:14px}.wgp-fw-one{flex-wrap:nowrap}.wgp-fw-one>button{flex:none;white-space:nowrap}.wgp-panel .aie-coverage-section{margin:0}.wgp-panel .wgp-sky{border-top:0;padding-top:0}`;
function el(tag,cls,html){const e=document.createElement(tag);if(cls)e.className=cls;if(html!=null)e.innerHTML=html;return e}
function infoButton(label,nodes){const b=el('span','wgp-i');b.setAttribute('role','button');b.tabIndex=0;b.setAttribute('aria-label','Info: '+label);b.setAttribute('aria-pressed','false');b.innerHTML=`<img src="${ART.info}" alt="">`;
 const t=el('div','wgp-infotext');t.hidden=true;for(const n of nodes)if(n)t.append(n);b.dataset.wgpInfo='';b._wgpText=t;return [b,t]}
function accordion(id,title,nodes,{sub=false,open,info=[]}={}){const st=readAcc(),isOpen=open??!!st[id];const s=el('section',sub?'wgp-acc wgp-sub':'wgp-acc');s.dataset.wgpAcc=id;
 const h=el('div','wgp-acc-h'),t=el('button','wgp-acc-t');t.type='button';t.setAttribute('aria-expanded',String(isOpen));t.dataset.wgpAccToggle=id;t.append(el('span','',title));const ch=el('img','wgp-chev');ch.src=ART.chev;ch.alt='';t.append(ch);h.append(t);
 const b=el('div','wgp-acc-b');b.hidden=!isOpen;
 if(info.some(Boolean)){const [ib,it]=infoButton(title,info);h.append(ib);b.prepend(it)}
 for(const n of nodes)if(n)b.append(n);s.append(h,b);return s}
/* V3.7.3 DEV (Claude): Silvester-Feuerwerk in der Effekt-Vorschau. Die Engine (frontend/fireworks/, Labs-Stand
   feature/fireworks-engine 3d2b9b5) wird erst beim ersten Klick geladen und zeichnet transparent im feststehenden
   Vorschaubild unter der Beschriftung, ohne Klicks abzufangen. Nur Vorschau · simuliert; kein Live-Kalender. */
const FW_PROGS=[['grand','Grand Show'],['classic','Klassisch'],['golden','Goldene Eleganz'],['japanese','Japanisch'],['silver','Silber & Eis'],['bombardment','Bombardement'],['mega','Mega-Bombardement'],['ambient','Ruhiges Neujahr']];
function fireworksSection(stage){
 const progs=el('div','wgp-chips');for(const [k,l] of FW_PROGS){const b=el('button','',l);b.type='button';b.dataset.wgpFw=k;progs.append(b)}
 const live=el('div','wgp-chips'),lb=el('button','','Feuerwerk live');lb.type='button';lb.dataset.wgpFwLive='';const liveOn=()=>{try{return localStorage.getItem('wsp.fireworks.live')!=='0'}catch{return true}};lb.setAttribute('aria-pressed',String(liveOn()));lb.classList.toggle('on',liveOn());live.append(lb);
 const test=el('div','wgp-chips');for(const [k,l] of [['21:00','Live-Test 21:00'],['23:55','Live-Test 23:55'],['00:00','Live-Test 00:00'],['end','Test beenden']]){const b=el('button','',l);b.type='button';b.dataset.wgpFwTest=k;test.append(b)}
 const ctl=el('div','wgp-chips');for(const [k,l] of [['finale','Finale ▸'],['midnight','Ab 23:59'],['stop','Stopp']]){const b=el('button','',l);b.type='button';b.dataset.wgpFwCmd=k;ctl.append(b)}
 const one=el('div','wgp-chips wgp-fw-one'),sel=el('select','wgp-fw-select');sel.setAttribute('aria-label','Einzeleffekt');const go=el('button','','Zünden');go.type='button';go.dataset.wgpFwCmd='single';one.append(sel,go);
 import('./fireworks/effects.js?v=3.7.11').then(m=>{for(const k of m.FAMILY_ORDER){const o=document.createElement('option');o.value=k;o.textContent=m.PROFILES[k].label;sel.append(o)}sel.value='kugelblitz'}).catch(()=>{one.hidden=true});
 const status=el('p','wgp-infotext wgp-fw-status');status.dataset.wgpFwStatus='';
 const intro=el('p','','Feuerwerk als simulierte Vorschau: Programme, Finale, Einzeleffekte und die Silvester-Dramaturgie ab 23:59. Es wird nichts beobachtet und kein Kalender aktiviert.');
 const testInfo=el('p','','Live-Test: stellt eine simulierte Silvester-Uhrzeit ein und schließt die Vorschau – das Feuerwerk läuft dann wie an Silvester auf der ganzen Karte. „Test beenden“ oder nach 20 Minuten automatisch zurück zur echten Uhrzeit.');
 const liveInfo=el('p','','„Feuerwerk live“ (Standard: an): an Silvester über die ganze Karte, wo auch Regen und Schnee erscheinen – tagsüber selten, ab 21 Uhr mehr, Höhepunkt um Mitternacht, Ausklang bis zum Morgen des 01.01.');
 const sec=accordion('silvester','Silvester',[live,test,progs,ctl,one,status],{info:[intro,liveInfo,testInfo]});
 let fw=null,loading=null,cal=null,calChunk=0;
 const engine=()=>fw?Promise.resolve(fw):loading||(loading=import('./fireworks/engine.js?v=3.7.11').then(async m=>{
  const red=matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  fw=await m.Engine.create(stage,{seed:'wsp-preview',opts:{strobe:!red,flash:red?.35:.7},onStats:st=>{status.textContent=st.renderer==='webgl2'?'':'Darstellung: '+st.renderer;if(cal)calTick(m)}});
  const ui=stage.querySelector('.wgp-ui');if(ui&&fw.canvas)stage.insertBefore(fw.canvas,ui);fw.canvas?.classList.add('wgp-fw-canvas');fw._m=m;return fw}));
 const calTick=m=>{while(fw.sim.t+5>calChunk*60){const start=new Date(cal.getTime()+calChunk*60000),ev=m.planCalendarChunk('wsp-preview',start,60);for(const e of ev){e.t+=calChunk*60;e.eid+=(calChunk+1)*100000}fw.sim.events.push(...ev);calChunk++}};
 const mark=k=>{for(const b of sec.querySelectorAll('[data-wgp-fw]'))b.classList.toggle('on',b.dataset.wgpFw===k)};
 sec.addEventListener('click',async e=>{const b=e.target.closest?.('button');if(!b)return;if(b.dataset.wgpFwTest!==undefined){e.stopPropagation();const k=b.dataset.wgpFwTest,card=stage.getRootNode()?.host;
   import('./fireworks/live.js?v=3.7.11').then(m=>{if(k==='end'){m.endTest()}else{const y=new Date().getFullYear(),[h,mi]=k.split(':').map(Number);m.startTest(k==='00:00'?new Date(y+1,0,1,0,0,0).getTime()-2000:new Date(y,11,31,h,mi,0).getTime());try{localStorage.setItem('wsp.fireworks.live','1')}catch{}}
    const close=stage.closest('.menu')?.querySelector('[data-close-menu]');close?.click();setTimeout(()=>card&&m.syncLive(card),400)});return}
  if(b.dataset.wgpFwLive!==undefined){e.stopPropagation();const on=!liveOn();try{localStorage.setItem('wsp.fireworks.live',on?'1':'0')}catch{}b.setAttribute('aria-pressed',String(on));b.classList.toggle('on',on);return}const prog=b.dataset.wgpFw,cmd=b.dataset.wgpFwCmd;if(!prog&&!cmd)return;e.stopPropagation();
  const f=await engine();cal=null;
  if(prog){f.sim.reset();f.sim.programme(prog);mark(prog);f.start();f.resume()}
  else if(cmd==='finale'){f.sim.reset();f.sim.programme('grand');mark('grand');f.sim.advance(69);f.start();f.resume()}
  else if(cmd==='midnight'){f.sim.reset();f.sim.load([]);mark('');cal=new Date(new Date().getFullYear(),11,31,23,59,0);calChunk=0;calTick(f._m);f.start();f.resume()}
  else if(cmd==='single'){f.start();f.resume();f.sim.single(sel.value||'peony',Math.floor(Math.random()*8),0)}
  else if(cmd==='stop'){f.stop();f.sim.reset();f.sim.load([]);f.render();mark('')}});
 sec._wgpDestroy=()=>{fw?.destroy();fw=null};
 return sec}
export function layoutPreview(box){
 if(!box||box.classList.contains('wgp-shell'))return;const host=box.parentElement;if(!host)return;
 const q=s=>box.querySelector(s),stage=q('[data-wgp-stage]');if(!stage)return;
 const intro=host.querySelector(':scope>p.aie-quality'),cov=[...host.querySelectorAll(':scope>.aie-coverage-section')],note=q('.wgp-note');
 const presets=q('[data-wgp-preset]')?.parentElement,sliders=[...box.querySelectorAll('.wgp-sl')],sliderWrap=sliders[0]?.parentElement;
 const sky=q('[data-wgp-sky]'),tiers=q('[data-wgp-tiers]'),storm=q('[data-wgp-storm]'),extras=storm?.parentElement,sleigh=q('[data-wgp-sleigh]'),lights=q('[data-wgp-lights]'),fps=q('[data-wgp-fps]'),tags=q('[data-wgp-tags]'),stats=q('[data-wgp-stats]');
 // sky: live switches, groups; head text and calendar status become info
 const skyHead=sky?.querySelector('.wgp-sky-head small'),skyStatus=sky?.querySelector('[data-wgp-sky-status]'),skySwitch=sky?.querySelector(':scope>.wgp-chips');
 const groups=sky?[...sky.querySelectorAll(':scope>.wgp-sky-group')]:[];let fun=null;const skySubs=[];const meteor=groups.find(g=>g.querySelector('[data-wgp-meteor]'));
 for(const g of groups){if(g===meteor)continue;const name=g.querySelector(':scope>span')?.textContent||'';const chips=g.querySelector('.wgp-chips');
  if(/gimmick/i.test(name)){fun=chips;continue}
  if(/sternschnuppen/i.test(name)&&meteor){const mc=meteor.querySelector('.wgp-chips');if(mc&&chips)mc.append(...chips.children);continue}
  skySubs.push(accordion('himmel.'+name.toLowerCase().replace(/[^a-zäöü]+/g,'-'),name,[chips],{sub:true}))}
 if(meteor){const mc=meteor.querySelector('.wgp-chips');skySubs.unshift(accordion('himmel.sternschnuppen','Sternschnuppen',[mc],{sub:true}))}
 // weather: presets + thunderstorm toggle, fine sliders folded
 const stormRow=el('div','wgp-chips');if(storm)stormRow.append(storm);
 const fine=accordion('wetter.feinregler','Feinregler',sliders,{sub:true});
 const fixed=el('div','wgp-fixed'),row=el('div','wgp-fixed-row'),panel=el('div','wgp-panel'),grid=el('div','wgp-grid');
 fixed.append(stage);
 const gimmicks=el('div','wgp-chips');if(sleigh)gimmicks.append(sleigh);if(lights)gimmicks.append(lights);
 const covNotes=cov.map(c=>c.querySelector(':scope>small')).filter(Boolean);
 const diag=accordion('darstellung.diagnose','Diagnose',[tags,stats],{sub:true});const fpsRow=el('div','wgp-chips');if(fps)fpsRow.append(fps);
 panel.append(
  accordion('wetter','Wetter',[presets,stormRow,fine]),
  accordion('himmel','Himmel',[skySwitch,...skySubs],{info:[skyHead,skyStatus]}),
  accordion('gimmicks','Gimmicks',[fun,gimmicks]),
  fireworksSection(stage),
  accordion('darstellung','Darstellung',[tiers,fpsRow,...cov,diag],{info:[intro,note,...covNotes]}));
 grid.append(fixed,panel);
 for(const n of [sky,extras,sliderWrap!==box?sliderWrap:null,presets?.parentElement===box?null:null])if(n&&n!==box&&!n.querySelector('button,input,select,[data-wgp-stats]'))n.remove();
 sky?.remove();extras?.remove();if(sliderWrap&&sliderWrap!==box&&!sliderWrap.children.length)sliderWrap.remove();
 box.prepend(grid);box.classList.add('wgp-shell');
 // sticky offset below the dialog title; background matches the dialog
 const title=host.querySelector(':scope>.menutitle');const fit=()=>{box.style.setProperty('--wgp-top',(title?title.offsetHeight:0)+'px');const bg=getComputedStyle(host).backgroundColor;if(bg&&bg!=='rgba(0, 0, 0, 0)')box.style.setProperty('--wgp-bg',bg)};fit();
 const ro=typeof ResizeObserver!=='undefined'?new ResizeObserver(fit):null;ro?.observe(host);
 const onClick=e=>{const b=e.target.closest?.('button,.wgp-i');if(!b||!box.contains(b))return;
  if(b.dataset.wgpAccToggle!==undefined){e.stopPropagation();const open=b.getAttribute('aria-expanded')!=='true';b.setAttribute('aria-expanded',String(open));b.closest('.wgp-acc').querySelector(':scope>.wgp-acc-b').hidden=!open;const st=readAcc();st[b.dataset.wgpAccToggle]=open;writeAcc(st)}
  else if(b.dataset.wgpInfo!==undefined){e.stopPropagation();const on=b.getAttribute('aria-pressed')!=='true';b.setAttribute('aria-pressed',String(on));b._wgpText.hidden=!on;if(on){const sec=b.closest('.wgp-acc');const body=sec?.querySelector(':scope>.wgp-acc-b');if(body&&body.hidden)sec.querySelector(':scope>.wgp-acc-h>.wgp-acc-t')?.click()}}};
 const onKey=e=>{if((e.key==='Enter'||e.key===' ')&&e.target.classList?.contains('wgp-i')){e.preventDefault();e.target.click()}};
 box.addEventListener('click',onClick);box.addEventListener('keydown',onKey);
 return ()=>{box.querySelector('[data-wgp-acc=silvester]')?._wgpDestroy?.();ro?.disconnect();box.removeEventListener('click',onClick);box.removeEventListener('keydown',onKey)}}
export function previewMarkup(tiers=null,active='living'){const f=(v,d)=>Number(v).toLocaleString('de-DE',{minimumFractionDigits:d,maximumFractionDigits:d});
 return `<style>${previewCSS}${previewLayoutCSS}</style><div class="wgp" data-wgp><p class="wgp-note">Simulierte Werte – keine Live-Messung und keine Wetterbestätigung. Die Vorschau nutzt dieselbe Engine wie die Karte; die Live-Effekte bleiben unverändert.</p>
<div class="wgp-stage" data-wgp-stage><canvas class="weather-sky" aria-hidden="true"></canvas><div class="wgp-ui"><div class="wgp-protect"><div class="wgp-big"><span data-wgp-v="t">–</span><small>°C</small></div><div class="wgp-state" data-wgp-v="state"></div></div>
<div class="wgp-row wgp-protect"><div><span>Luftfeuchte</span><b data-wgp-v="rh">–</b></div><div><span>Taupunkt</span><b data-wgp-v="td">–</b></div><div><span>Wind</span><b data-wgp-v="wind">–</b></div></div>
<div class="wgp-row wgp-protect"><div><span>Regenrate</span><b data-wgp-v="rain">–</b></div><div><span>Abstand</span><b data-wgp-v="spread">–</b></div><div><span>Effekt</span><b data-wgp-v="mode">–</b></div></div></div>
<canvas class="weather-glass" aria-hidden="true"></canvas><span class="wgp-badge">Vorschau · simuliert</span><div class="wgp-tools"><button data-wgp-wipe aria-pressed="false">Wischen</button><button data-wgp-clear>Klar</button></div></div>
<div class="wgp-chips">${PREVIEW_PRESETS.map((p,i)=>`<button data-wgp-preset="${i}" aria-pressed="${i===0}">${p[0]}</button>`).join('')}</div>
<div>${SLIDERS.map(([k,l,mn,mx,st,u])=>`<div class="wgp-sl"><label for="wgp-${k}">${l}</label><input type="range" id="wgp-${k}" data-wgp-s="${k}" min="${mn}" max="${mx}" step="${st}"><output data-wgp-o="${k}"></output></div>`).join('')}</div>
${skyMarkup()}${tiers?`<div class="wgp-chips" data-wgp-tiers role="group" aria-label="Darstellungsstufe der Vorschau">${tiers.map(t=>`<button data-wgp-tier="${t}" aria-pressed="${t===active}">${TIER_LABELS[t]||t}</button>`).join('')}</div>`:''}<div class="wgp-chips"><button data-wgp-storm aria-pressed="false">Gewitter</button><button data-wgp-sleigh>Schlitten</button><button data-wgp-lights aria-pressed="false">Lichter in der Ferne</button><button data-wgp-fps aria-pressed="false">60 fps</button></div><div class="wgp-tags" data-wgp-tags></div><div class="wgp-stats" data-wgp-stats></div></div>`}
const MODE_LABEL={off:'Aus',clear:'Klar',rain:'Regen',dew:'Kondensation',fog:'Nebel',snow:'Schnee',frost:'Eisblumen'};
/* live: {t,td,rain,wind,dir,sun} from the card; missing values fall back to a neutral night. */
export function mountPreview(root,live={},cfg={}){const q=s=>root.querySelector(s),qa=s=>[...root.querySelectorAll(s)];const box=q('[data-wgp]');if(!box)return null;
 const fmt=(v,d)=>fin(v)?Number(v).toLocaleString('de-DE',{minimumFractionDigits:d,maximumFractionDigits:d}):'–';
 const pick=(v,d)=>fin(v)?v:d;
 const fromLive=()=>({rain:pick(live.rain,0),wind:pick(live.wind,4),dir:pick(live.dir,250),t:pick(live.t,6.4),td:Math.min(pick(live.td,pick(live.t,6.4)-2),pick(live.t,6.4)),sun:pick(live.sun,-20),cloud:live.cloud??40,storm:false,...PRESET_EXTRA,states:live.states||''});
 const skySync=()=>{for(const b of qa('[data-wgp-sky-id]'))b.setAttribute('aria-pressed',String(b.dataset.wgpSkyId===(S.sky||'')));const sel=q('[data-wgp-meteor]');if(sel)sel.value=(S.sky||'').startsWith('meteor.')&&S.sky!=='meteor.fireball'?S.sky:'';const st=q('[data-wgp-sky-status]');if(st)st.textContent=skyStatusText(Date.now(),live.lat,live.lon)};
 const setSky=id=>{Object.assign(S,id?SKY_SCENE(id):{});S.sky=id;clearPresets();glass.extras?.reset();if(glass.env)glass.env.scenario='';sync();skySync()};
 const S=fromLive();
 const make=tier=>{const C=cfg.tiers?.[tier]||WeatherGlass,g=new C(q('.wgp-stage canvas.weather-glass'),{...cfg,paint_sky:true,sky:true,fps:30,protect_selector:'.wgp-protect',sky_canvas:q('.wgp-stage canvas.weather-sky')});g.previewTier=tier;return g};
 let glass=make(cfg.tier||'living');const api={get glass(){return glass},state:S};
 const sync=()=>{if(S.td>S.t)S.td=S.t;for(const [k,,,,,u,d] of SLIDERS){const i=q(`[data-wgp-s="${k}"]`);if(i)i.value=S[k];const o=q(`[data-wgp-o="${k}"]`);if(o)o.textContent=fmt(+S[k],d)+' '+u}
  const mode=previewMode(S),rh=humidityFrom(S.t,S.td),set=(k,v)=>{const n=q(`[data-wgp-v="${k}"]`);if(n)n.textContent=v};
  set('t',fmt(S.t,1));set('rh',fmt(rh,0)+' %');set('td',fmt(S.td,1)+' °C');set('wind',fmt(S.wind,0)+' km/h');set('rain',fmt(S.rain,1)+' mm/h');set('spread',fmt(S.t-S.td,1)+' K');set('mode',MODE_LABEL[mode]);
  const atmo=S.sun<-6?(S.cloud<30?'stars':'night'):S.sun<0?'twilight':(S.cloud<35?'sunny':'daylight');
  glass.setMode(mode);glass.update({temperature:S.t,dewPoint:S.td,humidity:rh,rainRate:S.rain,windSpeed:S.wind,windDirection:S.dir,sunAltitude:S.sun,atmosphere:atmo,cloud:S.cloud/100,storm:S.storm,aieStates:S.states||'',precipType:S.kind||'',scenario:S.scenario||'',moonPhase:fin(S.moon)?S.moon:moonPhaseNow(),skyPreview:S.sky||''});
  const D=glass.D||{},tags=[['Regen',D.rain>0],['Schnee',D.snow>0],['Beschlag',D.condens>.25],['Frost',D.freezing],['Nebel',D.fogSky>.2],['Nacht',D.dark>.6],['Sterne',D.stars>.3],['Sturm',S.wind>=62],['Gewitter',S.storm]];const X=glass.extras,XE=X?.E||{};if(X)tags.push(['Glatteis',X.glaze>.05||XE.freezingRain],['Eiszapfen',[...X.icicles.values()].some(l=>l.some(i=>i.len>1))],['Schneedecke',X.snow>.05],['Nassschnee',!!XE.wetSnow],['Bodenfrost',X.frostG>.1||XE.groundFrost],['Hagel',XE.hail],['Graupel',XE.graupel],['Korona',XE.corona],['Halo',XE.halo],['Diamantstaub',XE.diamond],['Strahlen',XE.rays],['Flimmern',XE.shimmer],['Schneemann',!!X.man],['Schlitten',!!X.sleigh]);
  const tg=q('[data-wgp-tags]');if(tg)tg.innerHTML=tags.map(([n,on])=>`<span class="${on?'on':''}">${n}</span>`).join('');if(S.sky)tags.push(['Vorschau: '+(SKY_LABEL[S.sky]||S.sky),true]);if((S.sky||'').startsWith('solar.'))tags.push(['Simulation – nie ohne zertifizierten Sonnenfilter in die Sonne schauen',true]);set('state',tags.filter(t=>t[1]).map(t=>t[0]).join(' · ')||'Trocken');
  q('[data-wgp-storm]')?.setAttribute('aria-pressed',String(S.storm));};
 const clearPresets=()=>qa('[data-wgp-preset]').forEach(b=>b.setAttribute('aria-pressed','false'));
 const onInput=e=>{if(e.target?.dataset?.wgpMeteor!==undefined){e.stopPropagation();setSky(e.target.value);return}const k=e.target?.dataset?.wgpS;if(!k)return;e.stopPropagation();S[k]=+e.target.value;if(k==='td'&&S.td>S.t)S.t=S.td;clearPresets();sync()};
 const onClick=e=>{const b=e.target.closest?.('button');if(!b||!box.contains(b))return;const d=b.dataset;
  if(d.wgpPreset!==undefined){e.stopPropagation();const p=PREVIEW_PRESETS[+d.wgpPreset];Object.assign(S,PRESET_EXTRA,p?.[1]||fromLive());glass.extras?.reset();if(glass.env)glass.env.scenario='';qa('[data-wgp-preset]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));sync();skySync()}
  else if(d.wgpStorm!==undefined){e.stopPropagation();S.storm=!S.storm;sync()}
  else if(d.wgpSkyId!==undefined){e.stopPropagation();setSky(d.wgpSkyId)}
  else if(d.wgpPref!==undefined){e.stopPropagation();const p=readSkyPrefs();p[d.wgpPref]=!p[d.wgpPref];writeSkyPrefs(p);b.setAttribute('aria-pressed',String(p[d.wgpPref]));glass.extras?.astro?.setPrefs(p)}
  else if(d.wgpSleigh!==undefined){e.stopPropagation();glass.extras?.launchSleigh();glass.schedule?.()}
  else if(d.wgpLights!==undefined){e.stopPropagation();if(glass.extras){glass.extras.lights=!glass.extras.lights;glass.extras.lightList=null;b.setAttribute('aria-pressed',String(glass.extras.lights));glass.schedule?.()}}
  else if(d.wgpWipe!==undefined){e.stopPropagation();const on=b.getAttribute('aria-pressed')!=='true';glass.setWipe(on);b.setAttribute('aria-pressed',String(glass.active));b.textContent=glass.active?'Stopp':'Wischen'}
  else if(d.wgpClear!==undefined){e.stopPropagation();glass.clearAll()}
  else if(d.wgpFps!==undefined){e.stopPropagation();glass.fps=glass.fps===60?30:60;b.setAttribute('aria-pressed',String(glass.fps===60))}
  else if(d.wgpTier!==undefined){e.stopPropagation();if(d.wgpTier===glass.previewTier)return;const fps=glass.fps;glass.destroy();glass=make(d.wgpTier);glass.fps=fps;qa('[data-wgp-tier]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));const sky=q('.wgp-stage canvas.weather-sky');if(sky)sky.hidden=d.wgpTier==='classic';const w=q('[data-wgp-wipe]');if(w){w.setAttribute('aria-pressed','false');w.textContent='Wischen'}glass.setMode('off');sync();glass.warm?.(3);glass.schedule?.()}};
 box.addEventListener('input',onInput);box.addEventListener('change',onInput);box.addEventListener('click',onClick);
 let n=0;const stats=setInterval(()=>{const st=q('[data-wgp-stats]');if(st)st.textContent=glass.drops?`${TIER_LABELS[glass.previewTier]||''} · ${glass.drops.length} Tropfen · ${glass.drops.filter(d=>d.mov).length} laufen · Eis ${glass.fronds?glass.fronds.length+glass.flowers.length:glass.tips.length} · Auflösung ×${fmt(glass.DPR,2)}`:`${TIER_LABELS[glass.previewTier]||''} · Standbild`;if(++n%2===0)glass.tick()},1000);
 const unlayout=cfg.layout===false?null:layoutPreview(box);
 sync();skySync();glass.warm?.(3);glass.schedule?.();
 api.destroy=()=>{unlayout?.();clearInterval(stats);box.removeEventListener('input',onInput);box.removeEventListener('change',onInput);box.removeEventListener('click',onClick);glass.destroy()};return api;
}
