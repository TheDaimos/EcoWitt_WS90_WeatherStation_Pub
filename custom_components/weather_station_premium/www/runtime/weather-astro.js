/* Weather Station Premium · Astronomy Effect Engine + Fun-Gimmicks V3.5.0 (Claude)
   Based on docs/DUE-DATES-FOR-ASTRONOMY-EFFECT.md. Two strictly separated modes:
   LIVE    – only what can honestly be derived: annual meteor showers from their typical windows when it is dark,
             clear (stars visible), and the radiant is above the local horizon; the real lunar distance scales the
             moon. Eclipses, comets, aurora, NLC, satellites etc. need explicit data (contacts/positions/
             confirmations) and are calendar information until such data exists. Never an invented live event.
   PREVIEW – every effect independently, looping, clearly marked as preview.
   Fun-Gimmicks (UFOs) are pure fun, off by default, switchable in the preview menu. Everything is drawn on
   the sky canvas behind the tiles: readings, graphs and premium artwork are never covered or distorted. */
import {METEOR_SHOWERS,METEOR_STYLES,LUNAR_ECLIPSES,SOLAR_ECLIPSES,RARE_EVENTS,COMETS,SEASONS,ASTRO_WINDOW} from './astro-catalog.js?v=3.5.1';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const fin=Number.isFinite;
const rand=(a=1,b)=>b===undefined?Math.random()*a:a+Math.random()*(b-a);
const TAU=Math.PI*2,D2R=Math.PI/180;
const mk=(w,h)=>{const c=document.createElement('canvas');c.width=Math.max(1,Math.round(w));c.height=Math.max(1,Math.round(h));return c};
const ease=t=>t<.5?2*t*t:1-(-2*t+2)**2/2;
/* Original artwork: the hi-res lunar phase images of the moon window and the operator's blood-moon series. */
export const ASTRO_ASSET=n=>new URL('./assets/'+n,import.meta.url).href;
export const BLOOD_MOON=['blood-moon-01-partial-half','blood-moon-02-partial-crescent','blood-moon-03-total-early','blood-moon-04-total-bright','blood-moon-05-total-deep','blood-moon-06-total-late','blood-moon-07-egress-crescent','blood-moon-08-egress-half'];
const PHASE_DISC=.803,BLOOD_DISC=.92;
/* Keyframes of the lunar-eclipse loops: [time, frame, moon light, red] – frame 'full' = phase image moon-4, numbers = blood-moon series. */
const ECLIPSE_KEYS={
 total:[[0,'full',1,0],[.07,'full',1,0],[.17,1,.45,.35],[.25,2,.25,.55],[.33,3,.14,.9],[.42,4,.16,1],[.5,5,.07,.85],[.58,4,.16,1],[.66,6,.14,.9],[.74,7,.25,.55],[.82,8,.45,.35],[.92,'full',1,0],[1,'full',1,0]],
 partial:[[0,'full',1,0],[.12,'full',1,0],[.3,1,.45,.35],[.44,2,.25,.55],[.56,2,.25,.55],[.7,1,.45,.35],[.88,'full',1,0],[1,'full',1,0]],
 penumbral:[[0,'full',1,0],[1,'full',1,0]]};
/* ---------- preferences (menu switches) ---------- */
export const SKY_PREFS_KEY='wsp.sky.prefs';
export function readSkyPrefs(){try{const v=JSON.parse(localStorage.getItem(SKY_PREFS_KEY)||'{}');return {astro:v.astro!==false,fun:v.fun===true}}catch{return {astro:true,fun:false}}}
export function writeSkyPrefs(p){try{localStorage.setItem(SKY_PREFS_KEY,JSON.stringify({astro:p.astro!==false,fun:!!p.fun}))}catch{}}
/* ---------- ephemeris helpers (same simplified model as astronomy.js) ---------- */
const gmst=ms=>((280.46061837+360.98564736629*(ms/864e5-10957.5))%360+360)%360;
export function altAz(ra,dec,lat,lon,ms){const h=(gmst(ms)+lon-ra)*D2R,la=lat*D2R,de=dec*D2R;
 return {az:((Math.atan2(Math.sin(h),Math.cos(h)*Math.sin(la)-Math.tan(de)*Math.cos(la))/D2R+180)%360+360)%360,alt:Math.asin(clamp(Math.sin(la)*Math.sin(de)+Math.cos(la)*Math.cos(de)*Math.cos(h),-1,1))/D2R}}
/* Main terms of the lunar distance (Meeus ch. 47), km. */
export function moonDistanceKm(ms){const d=ms/864e5-10957.5,mm=(134.963+13.064993*d)*D2R,el=(297.85+12.190749*d)*D2R;return 385000.56-20905.355*Math.cos(mm)-3699.111*Math.cos(2*el-mm)-2955.968*Math.cos(2*el)-569.925*Math.cos(2*mm)}
/* ---------- calendar ---------- */
const DOY=md=>{const [m,d]=md.split('-').map(Number);return Math.round((Date.UTC(2001,m-1,d)-Date.UTC(2001,0,1))/864e5)};
const cdiff=(a,b)=>{let x=a-b;if(x>182)x-=365;if(x<-182)x+=365;return x};
const localMD=ms=>{const d=new Date(ms);return String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const localISO=ms=>{const d=new Date(ms);return d.getFullYear()+'-'+localMD(ms)};
export function inWindowMD(md,from,to){const x=DOY(md),a=DOY(from),b=DOY(to);return a<=b?x>=a&&x<=b:x>=a||x<=b}
/* Activity profile 0..1 inside the typical window (Gaussian around the peak, floor .1). */
export function showerProfile(s,ms){const md=localMD(ms),[from,to]=s.schedule.calendarWindow.split('..');if(!inWindowMD(md,from,to))return 0;
 const x=DOY(md)+new Date(ms).getHours()/24,p=DOY(s.schedule.peak),span=Math.abs(cdiff(DOY(to),DOY(from)))||10,w=clamp(span/7,.8,4);return Math.max(.1,Math.exp(-.5*(cdiff(x,p)/w)**2))}
const inRange=ms=>{const iso=localISO(ms);return iso>=ASTRO_WINDOW[0]&&iso<=ASTRO_WINDOW[1]};
/* Calendar status for the menu: what the catalogue says, never a confirmed observation. */
export function skyStatus(ms,lat,lon){const iso=localISO(ms),out={inCatalogWindow:inRange(ms),showers:[],nextLunar:null,nextSolar:null,nextSeason:null,rare:[],comets:[]};
 for(const s of METEOR_SHOWERS){const p=showerProfile(s,ms);if(p>0){const r=fin(lat)&&fin(lon)?altAz(s.radiant.ra,s.radiant.dec,lat,lon,ms):null;out.showers.push({id:s.id,name:s.name.de,profile:+p.toFixed(2),radiantAlt:r?+r.alt.toFixed(1):null,state:r?(r.alt>0?'active_possible':'below_horizon'):'data_missing'})}}
 out.nextLunar=LUNAR_ECLIPSES.find(e=>e.date>=iso)||null;out.nextSolar=SOLAR_ECLIPSES.find(e=>e.date>=iso)||null;
 for(const [y,...q] of SEASONS)for(const [i,v] of q.entries()){const t=Date.UTC(y,+v.slice(0,2)-1,+v.slice(3,5),+v.slice(6,8),+v.slice(9,11));if(!out.nextSeason&&t>=ms)out.nextSeason={name:['Frühlings-Äquinoktium','Sommer-Sonnenwende','Herbst-Äquinoktium','Winter-Sonnenwende'][i],utc:new Date(t).toISOString()}}
 out.rare=RARE_EVENTS.filter(e=>e.date>=iso).slice(0,2);const y=String(new Date(ms).getFullYear());out.comets=COMETS.filter(c=>c.window.includes(y)).map(c=>c.name.de);return out}
/* ---------- comet presets (spec 7.1) ---------- */
const COMET={ice_blue:{coma:['218,243,255','141,201,241','56,91,144'],ion:['218,236,255','120,170,230'],ionL:1,dust:0,rc:1},
 green_coma:{coma:['191,236,205','105,198,155','47,121,93'],ion:['200,215,235','130,160,210'],ionL:.7,dust:.35,rc:1.2},
 blue_ion:{coma:['230,238,255','170,200,245','80,110,180'],ion:['211,229,255','106,157,231','54,91,170'],ionL:1.25,dust:0,rc:.8,knots:true},
 gold_dust:{coma:['255,244,224','220,195,155','143,128,108'],ion:null,dust:1,dustCol:['255,240,213','220,195,155','143,128,108'],rc:1.1},
 dual_tail:{coma:['235,245,240','170,215,190','80,120,110'],ion:['211,229,255','106,157,231'],ionL:1.1,dust:.9,dustCol:['255,240,213','220,200,165','150,135,115'],rc:1},
 faint:{coma:['215,220,228','150,158,170','70,76,90'],ion:null,dust:.15,dustCol:['220,222,228','160,165,175','90,95,105'],rc:.55,faint:.45},
 sodium:{coma:['240,240,235','200,200,190','100,100,95'],ion:['205,222,255','110,150,220'],ionL:.9,dust:.7,dustCol:['250,238,215','210,190,160','140,128,110'],sodium:true,rc:.9},
 outburst:{coma:['230,245,240','160,210,190','70,110,100'],ion:null,dust:.2,dustCol:['235,235,228','180,180,170','100,100,95'],rc:1.3,outburst:true},
 antitail:{coma:['236,242,250','180,195,220','90,100,130'],ion:['211,229,255','120,160,225'],ionL:.8,dust:.8,dustCol:['250,240,220','215,198,168','145,132,115'],anti:true,rc:.9}};
/* ---------- fun: UFO variants after the classic illustrations ---------- */
const UFO={silver:{hull:['#eef2f6','#9aa6b3','#4b5562'],dome:['rgba(210,240,255,.95)','rgba(90,150,200,.6)'],lights:'130,235,255',under:'150,220,255',beam:'170,225,255',beamOn:true},
 dark:{hull:['#6d7480','#323844','#151a22'],dome:['rgba(120,170,210,.7)','rgba(30,50,70,.8)'],lights:'110,210,255',under:'255,214,120',ring:'230,90,220',beamOn:false},
 amber:{hull:['#8f96a2','#4b4f57','#1d2026'],dome:['rgba(200,190,170,.65)','rgba(60,55,50,.85)'],lights:'255,214,150',under:'255,170,80',spokes:true,beamOn:false},
 duo:{hull:['#a8c4e6','#4f6f9a','#1d2c46'],dome:['rgba(190,220,255,.8)','rgba(50,80,130,.8)'],lights:'200,225,255',under:'215,235,255',beam:'170,210,255',beamOn:true,flare:true,pair:true}};

export class SkyShow{
 constructor(extras){this.x=extras;this.g=extras.g;this.prefs=readSkyPrefs();this.prefsT=0;this.meteors=[];this.trains=[];this.preview='';this.pt=0;this.ufos=[];this.nextUfo=rand(900,2400);this.liveT=99;this.live={showers:[],rate:0};this.acc=0;this.cometC=null;this.cometKey='';this.nlc=null;}
 get W(){return this.g.W}get H(){return this.g.H}
 now(){return this.x.now()}
 setPrefs(p){this.prefs={...this.prefs,...p};writeSkyPrefs(this.prefs);this.prefsT=0}
 lat(){return this.g.env.latitude}lon(){return this.g.env.longitude}
 derive(){const id=String(this.g.env.skyPreview||'');if(id!==this.preview){this.preview=id;this.pt=0;this.meteors=[];this.trains=[];this.ufos=[];if(id.startsWith('ufo.'))this.spawnUfo(id.slice(4))}this.liveT=99}
 /* LIVE meteor rate: Σ showers (rate at peak ~ ZHR/14 per minute, compressed for display), radiant height, darkness, moonlight, clear sky. */
 updateLive(){const g=this.g,D=g.D,e=g.env,ms=this.now();this.live={showers:[],rate:0,reason:''};const sun=fin(D.sun)?D.sun:NaN;
  if(!this.prefs.astro){this.live.reason='aus';return}if(!this.x.E.on||g.mode==='rain'||g.mode==='snow'||g.mode==='fog'){this.live.reason='Wetter';return}
  if(!fin(this.lat())||!fin(this.lon())){this.live.reason='Standort fehlt';return}if(!(fin(sun)&&sun<-6)){this.live.reason='nicht dunkel';return}if(!(D.stars>.25)){this.live.reason='Himmel nicht klar';return}
  const dark=clamp((-6-sun)/6,0,1),moonUp=fin(e.moonAltitude)&&e.moonAltitude>0?(fin(e.moonFraction)?e.moonFraction:.5):0;
  for(const s of METEOR_SHOWERS){const p=showerProfile(s,ms);if(!p)continue;const r=altAz(s.radiant.ra,s.radiant.dec,this.lat(),this.lon(),ms);if(r.alt<=0)continue;
   const peak=s.zhr?clamp(s.zhr/14,.15,9):.3,rate=peak*p*Math.sin(r.alt*D2R)*dark*(1-.55*moonUp)*D.stars;this.live.showers.push({s,r,rate});this.live.rate+=rate}}
 radiantScreen(r){const hh=Math.min(this.H,700),da=((r.az-180+540)%360)-180;return {x:this.W*(.5+da/360*1.4),y:hh*.85-(r.alt/90)*hh*1.1}}
 spawnMeteor(s,rs){const W=this.W,H=this.H,st=METEOR_STYLES[s?.style||'perseid']||METEOR_STYLES.perseid,fireball=!s||Math.random()<st.fire;
  let x=rand(W*.02,W*.98),y=rand(-H*.02,Math.min(H,700)*.6),dx=x-rs.x,dy=y-rs.y,d=Math.hypot(dx,dy)||1;if(d<20){dx=rand(-1,1);dy=1;d=Math.hypot(dx,dy)}
  const v=(s?.speedKms||25)*14*rand(.85,1.15),len=clamp((50+d*.28)*st.len,30,420)*(fireball?1.4:1),life=fireball?rand(1.2,2.6):clamp(len/v*rand(1.4,2.4),.15,.9)*(s&&s.speedKms<25?1.8:1);
  const warm=Math.random()<st.warm,green=Math.random()<st.green,blue=st.blue&&Math.random()<st.blue,col=green?'168,234,198':fireball?'255,214,150':warm?'255,230,184':blue?'210,228,255':'220,234,255';
  this.meteors.push({x,y,ux:dx/d,uy:dy/d,v:fireball?v*.45:v,len,life,age:0,w:st.width*1.35*(fireball?2.4:1)*rand(.8,1.2),col,fire:fireball,faint:st.faint||1,persist:Math.random()<(fireball?.6:st.persist),frag:fireball&&Math.random()<.5})}
 step(dt){const g=this.g;this.pt+=dt;this.prefsT-=dt;if(this.prefsT<=0){this.prefs=readSkyPrefs();this.prefsT=5}
  this.liveT+=dt;if(this.liveT>30){this.liveT=0;this.updateLive()}
  // Meteors: preview of a single shower / fireball, or the live calendar rate.
  let rate=0,src=null;const pv=this.preview;
  if(pv.startsWith('meteor.')){src=pv==='meteor.fireball'?null:METEOR_SHOWERS.find(s=>s.id===pv);rate=pv==='meteor.fireball'?5:26}
  else if(!pv&&this.live.rate>0&&!g.reduced)rate=this.live.rate;
  if(rate>0){this.acc+=dt*rate/60;while(this.acc>1||Math.random()<this.acc*.02){this.acc=Math.max(0,this.acc-1);let rs,s=src;
    if(pv){rs={x:this.W*(pv==='meteor.fireball'?.86:.72),y:-Math.min(this.H,700)*.08}}else{const pick=this.live.showers[Math.floor(rand(this.live.showers.length))];if(!pick)break;s=pick.s;rs=this.radiantScreen(pick.r)}
    this.spawnMeteor(s,rs);if(this.meteors.length>40)break}}
  for(const m of this.meteors){m.age+=dt;m.x+=m.ux*m.v*dt;m.y+=m.uy*m.v*dt;if(m.age>=m.life&&!m.done){m.done=true;if(m.persist)this.trains.push({x:m.x,y:m.y,ux:m.ux,uy:m.uy,len:m.len*.8,age:0,life:rand(2.5,6),col:m.col,ph:rand(TAU)});if(m.frag)for(let k=0;k<3;k++)this.meteors.push({...m,age:m.life*.6,life:m.life*rand(.85,1),len:m.len*.3,w:m.w*.4,ux:m.ux+rand(-.08,.08),uy:m.uy+rand(-.08,.08),frag:false,persist:false,done:false})}}
  this.meteors=this.meteors.filter(m=>m.age<m.life);for(const t of this.trains)t.age+=dt;this.trains=this.trains.filter(t=>t.age<t.life);
  // Fun: live UFO appearances only when switched on (rare), preview loops.
  if(pv.startsWith('ufo.')){if(!this.ufos.length)this.spawnUfo(pv.slice(4))}
  else if(!pv&&this.prefs.fun&&this.x.E.on&&!g.reduced){this.nextUfo-=dt;if(this.nextUfo<0){this.spawnUfo(['silver','dark','amber','duo'][Math.floor(rand(4))]);this.nextUfo=g.D.dark>.6?rand(1200,2700):rand(2700,5400)}}
  for(const u of this.ufos)u.t+=dt;this.ufos=this.ufos.filter(u=>u.t<u.dur)}
 busy(){return this.meteors.length>0||this.trains.length>0||this.ufos.length>0||!!this.preview||this.live.rate>0}
 calm(){return !this.meteors.length&&!this.ufos.length&&!this.preview}
 /* Lunar distance scales the live moon (supermoon ~+14 %, micromoon smaller); preview presets force the extremes. */
 moonScale(){const pv=this.preview;if(pv==='moon.super')return 1.14;if(pv==='moon.micro')return .9;return clamp(384400/moonDistanceKm(this.now()),.88,1.16)}
 /* ---------- rendering behind clouds (astronomical layer) ---------- */
 renderBack(c){const pv=this.preview,g=this.g,D=g.D;if(!pv&&!this.meteors.length&&!this.trains.length)return;const W=this.W,H=this.H;c.save();
  if(pv==='zodiacal')this.zodiacal(c);if(pv==='gegenschein')this.gegenschein(c);if(pv==='aurora.high'||pv==='aurora.mid')this.aurora(c,pv==='aurora.mid');if(pv==='nlc')this.nlcDraw(c);
  if(pv.startsWith('planets.'))this.planets(c,pv==='planets.parade');if(pv==='sat.iss')this.iss(c);if(pv==='sat.starlink')this.starlink(c);if(pv==='apophis')this.apophis(c);
  if(pv.startsWith('comet.'))this.comet(c,pv.slice(6));if(pv.startsWith('lunar.')||pv.startsWith('moon.'))this.previewMoon(c);if(pv.startsWith('solar.'))this.solar(c,pv.slice(6));if(pv==='greenflash')this.greenFlash(c);
  // Meteors: thin head with soft bloom, tail with exponentially fading opacity; persistent trains drift slightly.
  c.globalCompositeOperation='lighter';c.lineCap='round';
  for(const t of this.trains){const a=.18*(1-t.age/t.life),sx=Math.sin(t.age*.6+t.ph)*6;c.strokeStyle=`rgba(${t.col},${a})`;c.lineWidth=1.2+t.age*.5;c.beginPath();c.moveTo(t.x,t.y);for(let k=1;k<=6;k++){const f=k/6;c.lineTo(t.x-t.ux*t.len*f+Math.sin(f*3+t.age)*sx,t.y-t.uy*t.len*f+Math.cos(f*2.3+t.age)*sx*.6)}c.stroke()}
  for(const m of this.meteors){const p=m.age/m.life,fade=(p<.15?p/.15:p>.75?(1-p)/.25:1)*m.faint*(m.fire?1:.9),L=m.len*Math.min(1,.35+p*1.4),tx=m.x-m.ux*L,ty=m.y-m.uy*L;
   const q=c.createLinearGradient(m.x,m.y,tx,ty);q.addColorStop(0,`rgba(248,250,255,${.95*fade})`);q.addColorStop(.12,`rgba(${m.col},${.75*fade})`);q.addColorStop(.45,`rgba(${m.col},${.28*fade})`);q.addColorStop(1,`rgba(${m.col},0)`);
   c.strokeStyle=q;c.lineWidth=m.w;c.beginPath();c.moveTo(m.x,m.y);c.lineTo(tx,ty);c.stroke();
   const r=m.w*(m.fire?5:2.6),b=c.createRadialGradient(m.x,m.y,0,m.x,m.y,r);b.addColorStop(0,`rgba(248,250,255,${fade})`);b.addColorStop(.35,`rgba(${m.col},${.45*fade})`);b.addColorStop(1,`rgba(${m.col},0)`);c.fillStyle=b;c.beginPath();c.arc(m.x,m.y,r,0,TAU);c.fill()}
  c.restore()}
 renderFront(c){if(!this.ufos.length)return;for(const u of this.ufos)this.drawUfoFlight(c,u)}
 /* Preview moon: the full-moon artwork (from the card's lunar window) at the painted moon position, with eclipse shading. */
 img(n){this.imgs||(this.imgs={});let im=this.imgs[n];if(!im){im=this.imgs[n]=new Image();im.decoding='async';im.onload=()=>{this.g.refresh?.()};im.src=ASTRO_ASSET(n)}return im.complete&&im.naturalWidth?im:null}
 phaseImg(p){const i=((Math.round((fin(p)?p:.5)*8)%8)+8)%8;return this.img('moon-'+i+'.webp')}
 bloodImg(k){return this.img('astronomy/blood-moon/'+BLOOD_MOON[k-1]+'.webp')}
 /* The astronomy preview draws its own moon for eclipses, super/micro moon and the conjunction. */
 ownsMoon(){const v=this.preview;return v.startsWith('lunar.')||v.startsWith('moon.')||v==='planets.conjunction'}
 previewScale(){return this.preview.startsWith('moon.')?this.moonScale():1}
 /* Preview sky (painted mode): the core calls this instead of painting the disc – the phase artwork is used. */
 phaseMoon(c,x,y,R,p){const im=this.phaseImg(p);if(!im)return false;const S=2*R/PHASE_DISC;c.drawImage(im,x-S/2,y-S/2,S,S);return true}
 coverage(type,p){if(!type)return 0;return p<.35?ease(p/.35):p<.65?1:ease((1-p)/.35)}
 eclipseState(type,p){const K=ECLIPSE_KEYS[type]||ECLIPSE_KEYS.penumbral;let a=K[0],b=K[K.length-1];for(let i=1;i<K.length;i++)if(p<=K[i][0]){a=K[i-1];b=K[i];break}
  const t=ease(clamp((p-a[0])/Math.max(1e-6,b[0]-a[0]),0,1)),bump=(c0,c1)=>p<c0||p>c1?0:Math.sin((p-c0)/(c1-c0)*Math.PI);
  const pen=type==='penumbral'?bump(.12,.88):type==='total'?Math.max(bump(.02,.2),bump(.8,.98)):Math.max(bump(.04,.32),bump(.68,.94))*.8;
  return {a:a[1],b:b[1],t,light:(a[2]+(b[2]-a[2])*t)*(1-.32*pen),red:a[3]+(b[3]-a[3])*t,pen}}
 /* Glass and sky corona follow the eclipsed moon: dimmer and blood red in totality. */
 moonTint(){const st=this.ecl;if(!st||!this.preview.startsWith('lunar.'))return {l:this.preview==='moon.super'?1.12:this.preview==='moon.micro'?.92:1,r:0};return {l:clamp(st.light,0,1),r:st.red}}
 drawMoonFrame(c,f,x,y,R,alpha){if(alpha<=.003)return true;const im=f==='full'?this.img('moon-4.webp'):this.bloodImg(f);if(!im)return false;const S=2*R/(f==='full'?PHASE_DISC:BLOOD_DISC);c.globalAlpha=alpha;c.drawImage(im,x-S/2,y-S/2,S,S);c.globalAlpha=1;return true}
 eclipseStars(c,k){if(k<.03)return;const W=this.W,hh=Math.min(this.H,700);if(!this.eStars||this.eStars.w!==W){const r=Math.random;this.eStars={w:W,list:Array.from({length:90},()=>({x:r()*W,y:r()*hh*.75,s:.4+r()*.9,ph:r()*9}))}}
  c.save();for(const st of this.eStars.list){const a=k*.55*(.6+.4*Math.sin(this.pt*1.7+st.ph));c.fillStyle=`rgba(235,235,255,${a})`;c.fillRect(st.x,st.y,st.s,st.s)}c.restore()}
 previewMoon(c){const W=this.W,H=this.H,pv=this.preview,sup=pv.startsWith('moon.'),R=Math.min(W,H)*.045*(sup?this.moonScale():1),x=W*.8,y=Math.min(H*.13,90);
  const type=sup?'':pv.slice(6),T=36,p=(this.pt%T)/T,st=sup?{a:'full',b:'full',t:0,light:1,red:0,pen:0}:this.eclipseState(type,p);this.ecl=st;
  // Totality darkens the sky: fainter stars appear, the moon's own glow turns from silver to copper.
  this.eclipseStars(c,clamp((st.red-.6)/.4,0,1)*(1-st.light));
  const L=st.light*(sup?this.moonTint().l:1),hq=c.createRadialGradient(x,y,R*.85,x,y,R*4.2);hq.addColorStop(0,`rgba(214,228,255,${.24*L})`);hq.addColorStop(.35,`rgba(170,195,240,${.08*L})`);hq.addColorStop(1,'rgba(170,195,240,0)');c.fillStyle=hq;c.beginPath();c.arc(x,y,R*4.2,0,TAU);c.fill();
  if(st.red>.02){const rq=c.createRadialGradient(x,y,R*.9,x,y,R*3.2);rq.addColorStop(0,`rgba(190,70,40,${.3*st.red})`);rq.addColorStop(.4,`rgba(140,45,35,${.1*st.red})`);rq.addColorStop(1,'rgba(120,40,30,0)');c.fillStyle=rq;c.beginPath();c.arc(x,y,R*3.2,0,TAU);c.fill()}
  const okA=this.drawMoonFrame(c,st.a,x,y,R,1),okB=st.b===st.a?true:this.drawMoonFrame(c,st.b,x,y,R,st.t);
  if(!okA&&!okB){c.fillStyle=st.red>.3?'#7a2e1c':'#dfe3ea';c.beginPath();c.arc(x,y,R,0,TAU);c.fill()}
  // Penumbra: soft smoky dimming from the shadow side (east/left), clipped to the disc.
  if(st.pen>.01){c.save();c.beginPath();c.arc(x,y,R*1.002,0,TAU);c.clip();const q=c.createLinearGradient(x-R*1.1,y,x+R*1.1,y);q.addColorStop(0,`rgba(40,22,16,${.62*st.pen})`);q.addColorStop(.55,`rgba(40,26,20,${.3*st.pen})`);q.addColorStop(1,`rgba(40,26,20,${.08*st.pen})`);c.fillStyle=q;c.fillRect(x-R,y-R,R*2,R*2);c.restore()}
  // Rim light: the earth's refracted sunset light glows faintly on the limb during totality.
  if(st.red>.5){c.save();c.globalCompositeOperation='lighter';c.strokeStyle=`rgba(255,140,90,${.18*(st.red-.5)*2})`;c.lineWidth=Math.max(1,R*.06);c.beginPath();c.arc(x,y,R*.98,0,TAU);c.stroke();c.restore()}
  if(sup){const n=Math.min(W,H)*.045;c.save();c.setLineDash([3,4]);c.strokeStyle='rgba(220,230,255,.45)';c.lineWidth=1;c.beginPath();c.arc(x,y,n,0,TAU);c.stroke();c.setLineDash([]);c.fillStyle='rgba(235,240,255,.7)';c.font='11px system-ui,sans-serif';c.textAlign='center';const pc=Math.round((this.moonScale()-1)*100);c.textAlign='right';c.fillText((pc>0?'+':'')+pc+' % Durchmesser · gestrichelt: mittlere Größe',x+R*1.6,y+Math.max(R,n)+16);c.textAlign='start';c.restore()}}
 solar(c,type){const W=this.W,H=this.H,hh=Math.min(H,700),T=30,p=(this.pt%T)/T;if(type==='mercury')return this.mercury(c,p);
  const sx=W*.22,sy=hh*.82-clamp(this.g.D.sun,-6,60)/60*hh*.72,Rs=clamp(Math.min(W,H)*.05,18,48),Rm=type==='annular'?Rs*.93:Rs*1.035,dmin=type==='partial'?Rs*.62:type==='annular'?Rs*.02:Rs*.015,k=this.coverage('x',p),dx=(1-k)*(Rs+Rm)*1.15*(p<.5?-1:1),mx=sx+dx,my=sy+dmin*(1-k*0)+(-dx*.18);
  const d=Math.hypot(mx-sx,my-sy),cov=this.overlap(Rs,Rm,d)/(Math.PI*Rs*Rs),totality=type==='total'&&d<=Rm-Rs+.5;this.solarState={type,totality,corona:totality};
  // Sky light changes non-linearly: only strong coverage darkens; totality gives a deep blue dusk with a 360° horizon glow.
  const dark=type==='total'?clamp((cov-.85)/.15,0,1)**1.6*(totality?1:.75):type==='annular'?clamp((cov-.8)/.2,0,1)*.35:clamp((cov-.7)/.3,0,1)*.25;
  if(dark>0){c.fillStyle=`rgba(10,18,44,${.78*dark})`;c.fillRect(0,0,W,H);const q=c.createLinearGradient(0,hh*.62,0,hh);q.addColorStop(0,'rgba(255,170,110,0)');q.addColorStop(1,`rgba(255,170,110,${.35*dark})`);c.fillStyle=q;c.fillRect(0,hh*.62,W,H-hh*.62);
   if(totality){c.fillStyle='rgba(255,245,230,.9)';c.beginPath();c.arc(sx+Rs*5.5,sy+Rs*1.6,1.8,0,TAU);c.fill()}}
  if(totality){c.save();c.globalCompositeOperation='lighter';const cr=c.createRadialGradient(sx,sy,Rs,sx,sy,Rs*3.4);cr.addColorStop(0,'rgba(245,248,255,.85)');cr.addColorStop(.18,'rgba(220,232,255,.32)');cr.addColorStop(1,'rgba(200,215,255,0)');c.fillStyle=cr;c.beginPath();c.arc(sx,sy,Rs*3.4,0,TAU);c.fill();
   if(!this.streamers)this.streamers=Array.from({length:26},(_,i)=>({a:i/26*TAU+rand(-.12,.12),l:rand(1.6,4.6),w:rand(.04,.12)}));for(const s of this.streamers){const g=c.createLinearGradient(sx,sy,sx+Math.cos(s.a)*Rs*s.l,sy+Math.sin(s.a)*Rs*s.l);g.addColorStop(0,'rgba(240,244,255,.35)');g.addColorStop(1,'rgba(240,244,255,0)');c.fillStyle=g;c.beginPath();c.moveTo(sx+Math.cos(s.a-s.w)*Rs,sy+Math.sin(s.a-s.w)*Rs);c.lineTo(sx+Math.cos(s.a)*Rs*s.l,sy+Math.sin(s.a)*Rs*s.l);c.lineTo(sx+Math.cos(s.a+s.w)*Rs,sy+Math.sin(s.a+s.w)*Rs);c.closePath();c.fill()}
   c.restore();c.fillStyle='rgba(255,120,150,.75)';for(const a of [.6,2.3,4.1]){c.beginPath();c.ellipse(sx+Math.cos(a)*Rs,sy+Math.sin(a)*Rs,Rs*.06,Rs*.035,a,0,TAU);c.fill()}
   c.fillStyle='#04060b';c.beginPath();c.arc(mx,my,Rm,0,TAU);c.fill();return}
  // Sun disk with the moon silhouette cut out (moon itself is invisible against the bright sky).
  const S=Math.ceil(Rs*8),off=this._sunC&&this._sunC.width===S?this._sunC:(this._sunC=mk(S,S)),s=off.getContext('2d'),o=S/2;s.setTransform(1,0,0,1,0,0);s.globalCompositeOperation='source-over';s.clearRect(0,0,S,S);
  const gl=s.createRadialGradient(o,o,Rs*.8,o,o,Rs*4);gl.addColorStop(0,`rgba(255,240,210,${.45*(1-cov*.8)})`);gl.addColorStop(1,'rgba(255,240,210,0)');s.fillStyle=gl;s.beginPath();s.arc(o,o,Rs*4,0,TAU);s.fill();
  const disk=s.createRadialGradient(o,o,0,o,o,Rs);disk.addColorStop(0,'#fffdf7');disk.addColorStop(.8,'#fff3d6');disk.addColorStop(1,'#ffd28a');s.fillStyle=disk;s.beginPath();s.arc(o,o,Rs,0,TAU);s.fill();
  s.globalCompositeOperation='destination-out';s.fillStyle='#000';s.beginPath();s.arc(o+mx-sx,o+my-sy,Rm,0,TAU);s.fill();
  // Baily's beads just before / after totality.
  if(type==='total'&&d<Rm-Rs+Rs*.09&&!totality){s.globalCompositeOperation='lighter';const ang=Math.atan2(sy-my,sx-mx);for(let i=-2;i<=2;i++){const a=ang+i*.12;s.fillStyle='rgba(255,252,240,.95)';s.beginPath();s.arc(o+Math.cos(a)*Rs,o+Math.sin(a)*Rs,1.6+Math.random()*.8,0,TAU);s.fill()}}
  c.drawImage(off,sx-o,sy-o)}
 overlap(r1,r2,d){if(d>=r1+r2)return 0;if(d<=Math.abs(r1-r2))return Math.PI*Math.min(r1,r2)**2;const a=r1*r1*Math.acos((d*d+r1*r1-r2*r2)/(2*d*r1)),b=r2*r2*Math.acos((d*d+r2*r2-r1*r1)/(2*d*r2)),k=.5*Math.sqrt((-d+r1+r2)*(d+r1-r2)*(d-r1+r2)*(d+r1+r2));return a+b-k}
 mercury(c,p){const W=this.W,H=this.H,hh=Math.min(H,700),R=Math.min(W,H)*.13,x=W*.78,y=Math.max(R+14,hh*.3);const q=c.createRadialGradient(x,y,0,x,y,R);q.addColorStop(0,'#fff6dc');q.addColorStop(.75,'#ffd98f');q.addColorStop(1,'#e8a54c');c.fillStyle=q;c.beginPath();c.arc(x,y,R,0,TAU);c.fill();
  const px=x-R*.95+R*1.9*p,py=y+R*.25-R*.12*p;c.fillStyle='#050608';c.beginPath();c.arc(px,py,Math.max(2,R*.028),0,TAU);c.fill();c.fillStyle='rgba(255,255,255,.55)';c.font='11px system-ui,sans-serif';c.textAlign='center';c.fillText('Teleskop-Simulation · vergrößert',x,y+R+16);c.textAlign='start'}
 greenFlash(c){const W=this.W,hh=Math.min(this.H,700),x=W*.2,yH=hh*.5,R=Math.min(W,this.H)*.055,ph=(this.pt%7)/7;c.save();c.beginPath();c.rect(0,0,W,yH);c.clip();
  const q=c.createRadialGradient(x,yH,0,x,yH,R*3);q.addColorStop(0,'rgba(255,150,80,.55)');q.addColorStop(1,'rgba(255,120,60,0)');c.fillStyle=q;c.fillRect(x-R*3,yH-R*3,R*6,R*3);
  const top=yH-R*.35+ph*R*.5;c.fillStyle='rgba(255,120,60,.95)';c.beginPath();c.ellipse(x,yH,R,R*.62,0,Math.PI,TAU);c.fill();
  const a=ph>.55&&ph<.75?Math.sin((ph-.55)/.2*Math.PI):0;if(a>0){c.strokeStyle=`rgba(80,255,150,${a})`;c.lineWidth=2.2;c.beginPath();c.ellipse(x,yH,R*.55,R*.62*.98,0,Math.PI*1.25,Math.PI*1.75);c.stroke()}
  c.restore();c.fillStyle='rgba(10,16,30,.6)';c.fillRect(0,yH,W,this.H-yH)}
 zodiacal(c){const W=this.W,hh=Math.min(this.H,700),x0=W*.16,y0=hh*.98,ang=-1.08,L=hh*1.1,dx=Math.cos(ang),dy=Math.sin(ang);c.save();c.globalCompositeOperation='lighter';for(let i=0;i<28;i++){const t=i/27,x=x0+dx*L*t,y=y0+dy*L*t,r=hh*(.2*(1-t)+.04),a=.065*Math.pow(1-t,1.2)+.008;const q=c.createRadialGradient(x,y,0,x,y,r);q.addColorStop(0,`rgba(255,238,205,${a})`);q.addColorStop(1,'rgba(255,238,205,0)');c.fillStyle=q;c.beginPath();c.arc(x,y,r,0,TAU);c.fill()}c.restore()}
 gegenschein(c){const W=this.W,x=W*.55,y=Math.min(this.H,700)*.3,q=c.createRadialGradient(x,y,0,x,y,W*.12);q.addColorStop(0,'rgba(235,235,225,.07)');q.addColorStop(1,'rgba(235,235,225,0)');c.save();c.translate(x,y);c.scale(1.5,1);c.translate(-x,-y);c.fillStyle=q;c.beginPath();c.arc(x,y,W*.12,0,TAU);c.fill();c.restore()}
 /* Aurora: transparent waving curtains with vertical rays; green below, red above, violet fringe (spec palette). */
 aurora(c,mid){const W=this.W,hh=Math.min(this.H,700),t=this.pt;c.save();c.globalCompositeOperation='lighter';
  if(mid){const q=c.createRadialGradient(W*.5,hh*.55,hh*.05,W*.5,hh*.55,W*.7);q.addColorStop(0,'rgba(201,71,104,.16)');q.addColorStop(.5,'rgba(201,71,104,.07)');q.addColorStop(1,'rgba(201,71,104,0)');c.fillStyle=q;c.fillRect(0,0,W,hh);
   for(let x=0;x<W;x+=7){const h=hh*(.18+.08*Math.sin(x*.01+t*.3)),y=hh*.5;const g=c.createLinearGradient(x,y,x,y-h);g.addColorStop(0,'rgba(120,233,160,.05)');g.addColorStop(1,'rgba(201,71,104,0)');c.fillStyle=g;c.fillRect(x,y-h,4,h)}c.restore();return}
  for(let band=0;band<3;band++){const base=hh*(.32+band*.07),amp=hh*(.05+band*.015),sp=.12+band*.05,ph=band*1.7,rayH=hh*(.22-band*.04);
   for(let x=-10;x<W+10;x+=3){const y=base+Math.sin(x*.006+t*sp+ph)*amp+Math.sin(x*.017-t*sp*1.7)*amp*.35,flick=.55+.45*Math.sin(x*.05+t*1.3+band)*Math.sin(x*.011-t*.4),h=rayH*(.6+.4*flick),a=(.15+.13*flick)*(1-band*.22);
    const g=c.createLinearGradient(x,y,x,y-h);g.addColorStop(0,`rgba(158,131,232,${a*.6})`);g.addColorStop(.08,`rgba(120,233,160,${a})`);g.addColorStop(.55,`rgba(120,233,160,${a*.35})`);g.addColorStop(.8,`rgba(201,71,104,${a*.35})`);g.addColorStop(1,'rgba(201,71,104,0)');c.fillStyle=g;c.fillRect(x,y-h,3,h+2)}}
  c.restore()}
 nlcDraw(c){const W=this.W,hh=Math.min(this.H,700),nw=Math.round(W*1.5),nh=Math.round(hh*.26);if(!this.nlc||this.nlc.width!==nw){const n=mk(nw,nh),x=n.getContext('2d');x.lineCap='round';
   for(let k=0;k<7;k++){const cx=Math.random()*nw,cw=nw*(.12+Math.random()*.2),cy=nh*(.3+Math.random()*.45);for(let i=0;i<26;i++){const y0=cy+(Math.random()-.5)*nh*.35,f=.02+Math.random()*.03,amp=1.5+Math.random()*3.5,ph=Math.random()*6,x0=cx-cw*(.5+Math.random()*.3),x1=cx+cw*(.5+Math.random()*.3);
    const g=x.createLinearGradient(x0,0,x1,0),al=.06+Math.random()*.12,col=Math.random()<.6?'175,215,255':'235,245,255';g.addColorStop(0,`rgba(${col},0)`);g.addColorStop(.5,`rgba(${col},${al})`);g.addColorStop(1,`rgba(${col},0)`);x.strokeStyle=g;x.lineWidth=.8+Math.random()*1.6;x.beginPath();
    for(let px=x0;px<=x1;px+=5){const y=y0+Math.sin(px*f+ph)*amp+Math.sin(px*.006+k)*nh*.08;px===x0?x.moveTo(px,y):x.lineTo(px,y)}x.stroke()}}
   x.globalCompositeOperation='destination-in';const v=x.createLinearGradient(0,0,0,nh);v.addColorStop(0,'rgba(0,0,0,0)');v.addColorStop(.35,'rgba(0,0,0,1)');v.addColorStop(.8,'rgba(0,0,0,.8)');v.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=v;x.fillRect(0,0,nw,nh);this.nlc=n}
  const y0=hh*.2,tw=c.createLinearGradient(0,y0+nh*.5,0,hh*.62);tw.addColorStop(0,'rgba(40,70,120,0)');tw.addColorStop(1,'rgba(40,70,120,.22)');c.fillStyle=tw;c.fillRect(0,y0+nh*.5,W,hh*.62-y0-nh*.5);
  const off=(this.pt*3)%(nw-W);c.save();c.globalCompositeOperation='lighter';c.drawImage(this.nlc,-off,y0);c.restore()}
 planets(c,parade){const W=this.W,hh=Math.min(this.H,700),pts=parade?[['Merkur',.12,'235,225,210',1.2],['Venus',.28,'255,248,232',2.8],['Mars',.47,'232,140,100',1.6],['Jupiter',.66,'250,240,215',2.2],['Saturn',.84,'235,215,165',1.7]].map(([n,f,col,r])=>[n,W*f,hh*(.62-.35*Math.sin(f*Math.PI)),col,r]):[['Venus',W*.8-34,Math.min(this.H*.13,90)+30,'255,248,232',2.8],['Jupiter',W*.8+44,Math.min(this.H*.13,90)+52,'250,240,215',2]];
  if(!parade)this.previewMoonCrescent(c);for(const [,x,y,col,r] of pts){const q=c.createRadialGradient(x,y,0,x,y,r*5);q.addColorStop(0,`rgba(${col},.95)`);q.addColorStop(.25,`rgba(${col},.4)`);q.addColorStop(1,`rgba(${col},0)`);c.fillStyle=q;c.beginPath();c.arc(x,y,r*5,0,TAU);c.fill()}}
 previewMoonCrescent(c){const W=this.W,R=Math.min(W,this.H)*.045,x=W*.8,y=Math.min(this.H*.13,90),im=this.img('moon-1.webp');if(im){const S=2*R/PHASE_DISC;c.drawImage(im,x-S/2,y-S/2,S,S);return}c.fillStyle='rgba(245,240,225,.95)';c.beginPath();c.arc(x,y,R,-1.4,1.4);c.arc(x-R*.35,y,R*.95,1.25,-1.25,true);c.fill()}
 iss(c){const W=this.W,hh=Math.min(this.H,700),T=40,p=(this.pt%T)/T,x=-20+(W+40)*p,y=hh*(.55-.35*Math.sin(p*Math.PI)),a=p>.78?clamp(1-(p-.78)/.08,0,1):1;if(a<=0)return;const q=c.createRadialGradient(x,y,0,x,y,9);q.addColorStop(0,`rgba(255,252,240,${a})`);q.addColorStop(.3,`rgba(255,248,225,${.35*a})`);q.addColorStop(1,'rgba(255,248,225,0)');c.fillStyle=q;c.beginPath();c.arc(x,y,9,0,TAU);c.fill()}
 starlink(c){const W=this.W,hh=Math.min(this.H,700),T=34,p=(this.pt%T)/T;for(let i=0;i<24;i++){const f=p-i*.012;if(f<0||f>1)continue;const x=W*1.05-(W*1.1)*f,y=hh*(.18+.25*f);c.fillStyle='rgba(235,240,255,.85)';c.beginPath();c.arc(x,y,1.3,0,TAU);c.fill()}}
 apophis(c){const W=this.W,hh=Math.min(this.H,700),p=(this.pt%60)/60,x=W*(.35+.3*p),y=hh*(.3+.05*p);c.fillStyle='rgba(240,240,235,.8)';c.beginPath();c.arc(x,y,1.4,0,TAU);c.fill();c.fillStyle='rgba(255,255,255,.4)';c.font='10px system-ui,sans-serif';c.fillText('(99942) Apophis · Vorschau',x+8,y-6)}
 /* Comets: coma, nucleus, ion/dust/sodium tails per preset; tail points away from the sun (below the horizon on the left). */
 /* Comet pose: slow drift against the stars; the tail always points away from the (set) sun, west below the horizon. */
 cometPose(){const W=this.W,hh=Math.min(this.H,700),t=this.pt,x=W*(.6+.07*Math.sin(t*.021)),y=Math.min(hh*.3,200)+hh*.025*Math.sin(t*.017+1),sx=W*.04,sy=hh*1.25;return {x,y,ang:Math.atan2(y-sy,x-sx),sx,sy}}
 comet(c,id){const P=COMET[id]||COMET.faint,W=this.W,H=this.H,hh=Math.min(H,700),t=this.pt,cp=this.cometPose(),x=cp.x,y=cp.y,L=Math.min(W,H)*.6,ang=cp.ang;c.save();c.translate(x,y);c.rotate(ang);c.globalCompositeOperation='lighter';
  const fa=P.faint||1;
  if(P.dust){const D=P.dustCol||P.coma,sp=.12+.12*P.dust;for(let k=0;k<3;k++){const w=sp*(1-k*.25),q=c.createLinearGradient(0,0,L*.9,0);q.addColorStop(0,`rgba(${D[0]},${.3*P.dust*fa})`);q.addColorStop(.4,`rgba(${D[1]},${.14*P.dust*fa})`);q.addColorStop(1,`rgba(${D[2]},0)`);c.fillStyle=q;c.beginPath();c.moveTo(0,-4);c.quadraticCurveTo(L*.45,-L*w*.15,L*.9,-L*w*.3+L*.12);c.quadraticCurveTo(L*.5,L*w*.6+L*.04,0,4);c.closePath();c.fill()}}
  if(P.sodium){c.strokeStyle=`rgba(242,203,114,${.35*fa})`;c.lineWidth=1;c.beginPath();c.moveTo(0,0);c.lineTo(L*.85,L*.03);c.stroke()}
  if(P.ion){const I=P.ion,len=L*(P.ionL||1);const band=c.createLinearGradient(0,0,len,0);band.addColorStop(0,`rgba(${I[0]},${.2*fa})`);band.addColorStop(.5,`rgba(${I[1]},${.08*fa})`);band.addColorStop(1,`rgba(${I[1]},0)`);c.fillStyle=band;c.fillRect(0,-len*.03,len,len*.06);
   for(let k=0;k<7;k++){const off=(k-3)*len*.007,wob=Math.sin(t*.3+k)*len*.006;c.strokeStyle=`rgba(${I[k%2?1:0]},${(.16-.012*Math.abs(k-3))*fa})`;c.lineWidth=k===3?1.6:.8;c.beginPath();c.moveTo(0,off*.3);c.quadraticCurveTo(len*.5,off+wob,len*(1-.04*Math.abs(k-3)),off*1.6+wob*1.5);c.stroke()}
   if(P.knots)for(let k=0;k<3;k++){const f=((t*.015+k*.33)%1),kx=len*(.15+.75*f);const q=c.createRadialGradient(kx,0,0,kx,0,len*.03);q.addColorStop(0,`rgba(${I[0]},${.18*(1-f)})`);q.addColorStop(1,`rgba(${I[0]},0)`);c.fillStyle=q;c.beginPath();c.arc(kx,0,len*.03,0,TAU);c.fill()}}
  if(P.anti){c.strokeStyle=`rgba(230,225,210,${.22*fa})`;c.lineWidth=1.2;c.beginPath();c.moveTo(0,0);c.lineTo(-L*.18,-L*.01);c.stroke()}
  const rc=Math.min(W,H)*.035*P.rc*(P.outburst?1+.25*Math.sin(t*.25):1),C=P.coma,q=c.createRadialGradient(-rc*.15,0,0,0,0,rc*2.2);q.addColorStop(0,`rgba(255,255,255,${.95*fa})`);q.addColorStop(.1,`rgba(${C[0]},${.7*fa})`);q.addColorStop(.35,`rgba(${C[1]},${.3*fa})`);q.addColorStop(.7,`rgba(${C[2]},${.1*fa})`);q.addColorStop(1,`rgba(${C[2]},0)`);c.fillStyle=q;c.beginPath();c.ellipse(0,0,rc*2.2,rc*1.9,0,0,TAU);c.fill();
  if(P.outburst){const f=(t*.08)%1;c.strokeStyle=`rgba(${C[0]},${.18*(1-f)})`;c.lineWidth=2;c.beginPath();c.arc(0,0,rc*(1.2+f*2.4),0,TAU);c.stroke()}
  c.restore()}
 /* ---------- UFOs ---------- */
 spawnUfo(kind){const W=this.W,H=this.H;if(!W)return;const top=this.x.anchors.tiles.length?Math.min(...this.x.anchors.tiles.map(t=>t.y)):H*.4,dir=Math.random()<.5?1:-1,y=clamp(top*.45,40,Math.max(60,top-50)),hx=W*rand(.3,.7);
  this.ufos.push({kind,t:0,dur:13,dir,hx,hy:y,s:clamp(W/1000,.7,1.3)*(kind==='duo'?.8:1),ph:rand(TAU)})}
 drawUfoFlight(c,u){const W=this.W,t=u.t,V=UFO[u.kind]||UFO.silver;let x,y,s=u.s,tilt=0,beam=0,blur=0;
  if(t<1.6){const p=ease(t/1.6);x=u.dir>0?-160+(u.hx+160)*p:W+160-(W+160-u.hx)*p;y=u.hy-40*(1-p);tilt=u.dir*.25*(1-p);blur=1-p}
  else if(t<9.5){const h=t-1.6;x=u.hx+Math.sin(h*.9+u.ph)*14;y=u.hy+Math.sin(h*1.7)*5;tilt=Math.sin(h*.9+u.ph)*.06;beam=V.beamOn?clamp(Math.min(h-1,8-h)/1,0,1):0}
  else{const p=(t-9.5)/3.5,e=p*p;x=u.hx+u.dir*e*W*.9;y=u.hy-e*u.hy*1.3;s*=1-e*.7;tilt=-u.dir*.3*e;blur=e}
  const items=V.pair?[[0,0,1],[-120*s,70*s,.8]]:[[0,0,1]];
  for(const [ox,oy,k] of items){if(blur>.05)for(let g=3;g>0;g--){c.globalAlpha=.12*blur;this.drawUfo(c,x+ox-u.dir*g*18*blur,y+oy,s*k,tilt,V,u.t,0)}c.globalAlpha=1;this.drawUfo(c,x+ox,y+oy,s*k,tilt,V,u.t,beam)}c.globalAlpha=1}
 drawUfo(c,x,y,s,tilt,V,t,beam){c.save();c.translate(x,y);c.rotate(tilt);c.scale(s,s);
  if(beam>0){const H=this.H/s,q=c.createLinearGradient(0,10,0,H*.8);q.addColorStop(0,`rgba(${V.beam},${.42*beam})`);q.addColorStop(1,`rgba(${V.beam},0)`);c.fillStyle=q;c.beginPath();c.moveTo(-18,10);c.lineTo(18,10);c.lineTo(90,H*.8);c.lineTo(-90,H*.8);c.closePath();c.fill();
   c.globalCompositeOperation='lighter';for(let k=0;k<6;k++){const fx=-60+k*24+Math.sin(t*.8+k)*6;c.strokeStyle=`rgba(${V.beam},${.08*beam})`;c.lineWidth=3;c.beginPath();c.moveTo(fx*.2,12);c.lineTo(fx,H*.7);c.stroke()}
   for(let k=0;k<14;k++){const f=((t*.25+k/14)%1),sx=Math.sin(k*7.3)*70*f;c.fillStyle=`rgba(255,255,255,${.6*beam*(1-f)})`;c.fillRect(sx,H*.75*(1-f),1.4,1.4)}c.globalCompositeOperation='source-over'}
  // Underside glow and emitter.
  const ug=c.createRadialGradient(0,8,2,0,8,34);ug.addColorStop(0,`rgba(${V.under},.95)`);ug.addColorStop(.4,`rgba(${V.under},.35)`);ug.addColorStop(1,`rgba(${V.under},0)`);c.fillStyle=ug;c.beginPath();c.ellipse(0,8,34,10,0,0,TAU);c.fill();
  // Hull: wide metallic disc with rim band.
  const h=c.createLinearGradient(0,-12,0,14);h.addColorStop(0,V.hull[0]);h.addColorStop(.5,V.hull[1]);h.addColorStop(1,V.hull[2]);c.fillStyle=h;c.beginPath();c.ellipse(0,0,64,13,0,0,TAU);c.fill();
  c.strokeStyle='rgba(255,255,255,.55)';c.lineWidth=.8;c.beginPath();c.ellipse(0,-1,63,11,0,Math.PI*1.05,Math.PI*1.95);c.stroke();c.strokeStyle='rgba(0,0,0,.35)';c.beginPath();c.ellipse(0,3,60,9,0,.1,Math.PI-.1);c.stroke();
  // Underside ring details.
  c.fillStyle=`rgba(${V.under},.9)`;c.beginPath();c.ellipse(0,9,16,4,0,0,TAU);c.fill();if(V.ring){c.strokeStyle=`rgba(${V.ring},.85)`;c.lineWidth=1.4;c.beginPath();c.ellipse(0,8,28,6,0,0,TAU);c.stroke()}
  if(V.spokes){c.strokeStyle=`rgba(${V.under},.55)`;c.lineWidth=.8;for(let k=0;k<20;k++){const a=k/20*TAU;c.beginPath();c.moveTo(Math.cos(a)*16,9+Math.sin(a)*4);c.lineTo(Math.cos(a)*30,9+Math.sin(a)*7);c.stroke()}}
  // Dome.
  const d=c.createLinearGradient(-18,-26,14,-6);d.addColorStop(0,V.dome[0]);d.addColorStop(1,V.dome[1]);c.fillStyle=d;c.beginPath();c.ellipse(0,-9,22,15,0,Math.PI,TAU);c.fill();c.strokeStyle='rgba(255,255,255,.5)';c.lineWidth=.7;c.beginPath();c.ellipse(-5,-15,9,4,-.3,Math.PI*1.1,Math.PI*1.7);c.stroke();
  // Chasing rim lights.
  for(let k=0;k<14;k++){const a=Math.PI*(.06+k/13*.88),lx=Math.cos(a)*-56,ly=Math.sin(a)*5,on=.35+.65*Math.max(0,Math.sin(t*6-k*.7));c.fillStyle=`rgba(${V.lights},${on})`;c.beginPath();c.ellipse(lx,ly,2.6,1.2,0,0,TAU);c.fill();if(on>.8){const q=c.createRadialGradient(lx,ly,0,lx,ly,7);q.addColorStop(0,`rgba(${V.lights},.45)`);q.addColorStop(1,`rgba(${V.lights},0)`);c.fillStyle=q;c.beginPath();c.arc(lx,ly,7,0,TAU);c.fill()}}
  if(V.flare){c.globalCompositeOperation='lighter';const q=c.createLinearGradient(-120,9,120,9);q.addColorStop(0,'rgba(200,225,255,0)');q.addColorStop(.5,'rgba(220,235,255,.55)');q.addColorStop(1,'rgba(200,225,255,0)');c.fillStyle=q;c.fillRect(-120,8,240,2);const r=c.createRadialGradient(0,9,0,0,9,20);r.addColorStop(0,'rgba(255,255,255,.95)');r.addColorStop(1,'rgba(200,225,255,0)');c.fillStyle=r;c.beginPath();c.arc(0,9,20,0,TAU);c.fill();c.globalCompositeOperation='source-over'}
  c.restore()}
}
