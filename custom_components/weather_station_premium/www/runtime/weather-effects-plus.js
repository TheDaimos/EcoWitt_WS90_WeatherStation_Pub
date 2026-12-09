/* Weather Station Premium · Living+ V3.5.0 — detail tier on top of the shared Living core.
   Same physics, wipe, sky, masks and AIE contract as Living; adds hoar-frost bands, curved feather fronds,
   free-standing ice flowers in three growth stages, layered condensation with persistent run channels,
   halos around coalesced beads, wipe smears and a thaw cycle (crystals -> beads -> runners).
   Purely illustrative glass simulation: nothing here measures or confirms weather. */
import {WeatherGlass} from './weather-effects.js?v=3.6.10';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const rand=(a=1,b)=>b===undefined?Math.random()*a:a+Math.random()*(b-a);
const mkc=(w,h)=>{const c=document.createElement('canvas');c.width=Math.max(1,Math.round(w));c.height=Math.max(1,Math.round(h));return c};
const TAU=Math.PI*2;
// Small deterministic value noise for large-scale density variation (no texture images).
function hash(x,y,s){let h=(x*374761393+y*668265263+s*982451653)|0;h=(h^(h>>>13))*1274126177|0;return ((h^(h>>>16))>>>0)/4294967296}
function vnoise(x,y,s){const xi=Math.floor(x),yi=Math.floor(y),xf=x-xi,yf=y-yi,u=xf*xf*(3-2*xf),v=yf*yf*(3-2*yf);
 const a=hash(xi,yi,s),b=hash(xi+1,yi,s),c=hash(xi,yi+1,s),d=hash(xi+1,yi+1,s);return a+(b-a)*u+(c-a)*v+(a-b-c+d)*u*v}
const smooth=(e0,e1,x)=>{const t=clamp((x-e0)/(e1-e0),0,1);return t*t*(3-2*t)};

export class WeatherGlassPlus extends WeatherGlass{
 // Living+ quality for the V3.5.0 extensions (prototype getter: valid during the shared constructor).
 get plusQuality(){return true}
 constructor(canvas,cfg={}){
  super(canvas,cfg);
  this.tier='livingplus';this.ensurePlus();this.onPerf=typeof cfg.onPerf==='function'?cfg.onPerf:null;
  if(!this.rime)this.allocPlus();
 }
 // The shared constructor already resizes/steps before subclass fields exist (reduced motion still frame).
 ensurePlus(){if(this.fronds)return;this.fronds=[];this.flowers=[];this.icePts=[];this.wasFreezing=false;this.moistAtFreeze=false;this.thawing=false;this.clock=0;this._dryHold=45;this.perf={t0:performance.now(),steps:0,cost:0,n:0}}
 /* ---------- geometry ---------- */
 resize(){const W0=this.W,H0=this.H;super.resize();if(this.W&&(this.W!==W0||this.H!==H0||!this.rime||this.rime.length!==this.GW*this.GH))this.allocPlus(W0,H0)}
 allocPlus(){
  const GW=this.GW,GH=this.GH,C=this.CELL,W=this.W,H=this.H,n=GW*GH;if(!n||!W)return;
  const oldR=this.rime,oGW=this.rGW,oGH=this.rGH;
  this.rime=new Float32Array(n);this.dry=new Float32Array(n);this.edge=new Float32Array(n);this.patch=new Float32Array(n);this.rGW=GW;this.rGH=GH;
  for(let y=0;y<GH;y++)for(let x=0;x<GW;x++){const i=y*GW+x,px=x*C+C/2,py=y*C+C/2,nx=px/Math.max(W,1),ny=py/Math.max(H,1);
   // Condensation is denser low on the pane and forms large soft clouds instead of a uniform grey.
   const v=vnoise(nx*3.1,ny*3.1,7)*.62+vnoise(nx*8.3,ny*8.3,11)*.38;
   this.fogN[i]=clamp((.6+.42*v)*(.8+.32*ny)+(Math.random()-.5)*.07,.42,1.15);
   // Hoar frost starts at the frame, thickest at the bottom edge.
   this.edge[i]=Math.min(px,W-px,py*1.25,(H-py)*.72);
   this.patch[i]=vnoise(nx*5.3,ny*5.3,23)*.7+vnoise(nx*13,ny*13,29)*.3;
   if(oldR&&oGW&&oGH)this.rime[i]=oldR[Math.min(oGH-1,Math.floor(y*oGH/GH))*oGW+Math.min(oGW-1,Math.floor(x*oGW/GW))];
  }
  this.rimeLow=mkc(GW,GH);this.rlx=this.rimeLow.getContext('2d');this.rimeImg=this.rlx.createImageData(GW,GH);
  this.rimeC=mkc(W*this.DPR,H*this.DPR);this.rcx=this.rimeC.getContext('2d');this.rcx.setTransform(this.DPR,0,0,this.DPR,0,0);
  this.buildRimePattern();
 }
 buildRimePattern(){const DPR=this.DPR,T=Math.round(150*DPR),c=mkc(T,T),x=c.getContext('2d');x.scale(DPR,DPR);x.lineCap='round';
  // Fine ice needles and grains: matte, sparkling, never the round droplets of condensation.
  for(let k=0;k<1300;k++){const px=rand(150),py=rand(150),a=rand(TAU),l=.6+Math.random()**2*3.4;x.strokeStyle=`rgba(${Math.random()<.2?'255,255,255':'226,240,252'},${rand(.25,.85)})`;x.lineWidth=rand(.35,.9);
   x.beginPath();x.moveTo(px,py);x.lineTo(px+Math.cos(a)*l,py+Math.sin(a)*l);x.stroke();if(l>2.6&&Math.random()<.5){const b=a+rand(.8,1.2)*(Math.random()<.5?1:-1);x.beginPath();x.moveTo(px+Math.cos(a)*l*.5,py+Math.sin(a)*l*.5);x.lineTo(px+Math.cos(a)*l*.5+Math.cos(b)*l*.45,py+Math.sin(a)*l*.5+Math.sin(b)*l*.45);x.stroke()}}
  for(let k=0;k<500;k++){x.fillStyle=`rgba(240,248,255,${rand(.2,.7)})`;x.fillRect(rand(150),rand(150),rand(.5,1.3),rand(.5,1.3))}
  this.rimePattern=this.rcx.createPattern(c,'repeat');try{this.rimePattern.setTransform(new DOMMatrix().scale(1/DPR))}catch{}}
 /* ---------- condensation: shaped density, persistent run channels, halos, bimodal beads ---------- */
 clearFog(x,y,r){super.clearFog(x,y,r);if(!this.dry)return;this.ensurePlus();const C=this.CELL,GW=this.GW,GH=this.GH,until=this.clock+this._dryHold*rand(.75,1.3),cx=x/C,cy=y/C,rr=(r/C)**2;
  for(let j=Math.max(0,Math.floor(cy-r/C));j<=Math.min(GH-1,Math.ceil(cy+r/C));j++)for(let i=Math.max(0,Math.floor(cx-r/C));i<=Math.min(GW-1,Math.ceil(cx+r/C));i++)if((i-cx)**2+(j-cy)**2<=rr){const k=j*GW+i;if(this.dry[k]<until)this.dry[k]=until}}
 absorb(d){const r0=d.r;super.absorb(d);
  // A bead that swallowed its neighbours leaves a clear halo around itself.
  if(!d.dead&&!d.mov&&d.r>Math.max(2,r0+.05)&&!this.D.freezing&&this.D.condens>.3){const h=this._dryHold;this._dryHold=30;this.clearFog(d.x,d.y,d.r*1.9+2);this._dryHold=h}}
 stepGlass(dt){this.ensurePlus();const D=this.D;
  if(this.W&&D.condens>.78&&!D.freezing&&this.drops.length<this.MAXD*.75){let n=this.W*this.H/1e5*(D.condens-.78)*7*this.intensity*dt;
   while(n>0){if(n<1&&Math.random()>n)break;n--;const x=rand(this.W),y=rand(this.H);this.addDrop(x,y,rand(1.2,2.1),rand(.06,.3))}}
  this.perf.steps++;super.stepGlass(dt);}
 stepFog(dt,noGrow){
  this.ensurePlus();this.clock+=dt;this.fogT+=dt;if(this.fogT<1/15)return;const t=noGrow?0:this.fogT;this.fogT=0;if(!this.fogImg||!this.rime||this.rime.length!==this.GW*this.GH)return;
  const D=this.D,GW=this.GW,GH=this.GH,fog=this.fog,rime=this.rime,dry=this.dry,now=this.clock,W=this.W,H=this.H;
  const base=Math.max(D.condens*.95,D.freezing?.18*D.cold:0)*this.intensity,grow=this.regrow===0&&this.wiped?0:(.05+.25*D.condens+(D.freezing?.06:0))*clamp(90/(this.regrow||90),.3,3);
  const hum=clamp(1-D.spread/5,.3,1),rimeStr=D.freezing?clamp(.3+.7*D.cold,0,1)*hum*this.intensity:0,band=(14+105*D.cold)*clamp(1-D.spread/6,.35,1)*(.6+.4*this.intensity);
  for(let y=0;y<GH;y++)for(let x=0;x<GW;x++){const i=y*GW+x,tgt=base*this.fogN[i]*(this.prot[i]?.3:1)*(1-.25*Math.min(1,D.wind/40));let d=fog[i];
   if(d<tgt){if(dry[i]<=now){const n=((x>0?fog[i-1]:tgt)+(x<GW-1?fog[i+1]:tgt)+(y>0?fog[i-GW]:tgt)+(y<GH-1?fog[i+GW]:tgt))*.25;d+=t*grow*(.08+1.6*n)*(tgt-d)}}else d+=(tgt-d)*t*.18;
   let r=rime[i];
   if(D.freezing){const p=this.patch[i],tr=clamp(rimeStr*smooth(band*(1.05+(p-.5)*.9),0,this.edge[i])+(D.cold>.4&&p>.64?(p-.64)*2.4*rimeStr*.75:0),0,1);
    if(r<tr){if(dry[i]<=now){const n=((x>0?rime[i-1]:0)+(x<GW-1?rime[i+1]:0)+(y>0?rime[i-GW]:0)+(y<GH-1?rime[i+GW]:0))*.25;r+=t*.22*(.15+2.2*n+(this.edge[i]<8?1:0))*(tr-r)}}else r-=t*.01*(r-tr)}
   else if(!D.iceHold&&r>0){d=Math.max(d,r*.85);r=Math.max(0,r-t*(.12*r+.01))}
   fog[i]=d;rime[i]=r}
  const px=this.fogImg.data,fr=D.freezing,cr=fr?226:205,cg=fr?238:224,cb=fr?250:240,rp=this.rimeImg.data;let any=0,anyR=0;
  for(let i=0;i<fog.length;i++){const k=i*4,a=Math.min(255,fog[i]*255),b=Math.min(255,rime[i]*255);px[k]=cr;px[k+1]=cg;px[k+2]=cb;px[k+3]=a;any+=a;rp[k]=234;rp[k+1]=243;rp[k+2]=252;rp[k+3]=b;anyR+=b}
  const fogAny=any>fog.length*.5,rimeAny=anyR>fog.length*.3;this.fogAny=fogAny||rimeAny;
  const g=this.fgs;g.clearRect(0,0,W,H);if(!this.fogAny)return;
  if(fogAny){this.flx.putImageData(this.fogImg,0,0);g.globalCompositeOperation='source-over';g.fillStyle=this.pattern;g.fillRect(0,0,W,H);
   g.globalCompositeOperation='destination-in';g.imageSmoothingEnabled=true;g.drawImage(this.fogLow,0,0,W,H);
   g.globalCompositeOperation='destination-over';g.globalAlpha=.42;g.drawImage(this.fogLow,0,0,W,H);g.globalAlpha=1;g.globalCompositeOperation='source-over'}
  if(rimeAny){const c=this.rcx;this.rlx.putImageData(this.rimeImg,0,0);c.globalCompositeOperation='source-over';c.clearRect(0,0,W,H);c.fillStyle=this.rimePattern;c.fillRect(0,0,W,H);
   c.globalCompositeOperation='destination-in';c.imageSmoothingEnabled=true;c.drawImage(this.rimeLow,0,0,W,H);
   c.globalCompositeOperation='destination-over';c.globalAlpha=.62;c.drawImage(this.rimeLow,0,0,W,H);c.globalAlpha=1;c.globalCompositeOperation='source-over';g.drawImage(this.rimeC,0,0,W,H)}
 }
 /* ---------- ice: feather fronds from the frame, free ice flowers, thaw to beads ---------- */
 seedEdgeFrond(){const W=this.W,H=this.H,u=Math.random(),s=u<.45?2:u<.65?1:u<.85?3:0;
  const x=s===1?W:s===3?0:rand(W),y=s===0?0:s===2?H:rand(H),a=[Math.PI/2,Math.PI,-Math.PI/2,0][s]+rand(-.75,.75),cold=this.D.cold;
  this.fronds.push({x,y,a,curv:(Math.random()<.5?-1:1)*rand(.004,.02),len:0,max:rand(35,170)*(.6+.8*cold),w:rand(1,1.5),depth:0,sp:rand(1.4,2.2),bl:rand(7,15)*(.8+.4*cold),side:Math.random()<.4?(Math.random()<.5?1:-1):0,acc:0,cacc:0,k:rand(.7,1.25),light:rand(.75,1.1),jit:.03})}
 seedFlower(){const W=this.W,H=this.H,u=Math.random(),maxR=u<.55?rand(4,14):u<.85?rand(18,46):rand(55,110)*(.75+.45*this.D.cold);
  for(let tries=0;tries<12;tries++){const x=rand(10,W-10),y=rand(10,H-10);
   if(this.flowers.some(f=>Math.hypot(f.x-x,f.y-y)<(f.maxR+maxR)*.8))continue;
   const fl={x,y,maxR,k:rand(.6,1.3),bias:rand(TAU),core:0,young:maxR<40};this.flowers.push(fl);
   // Arms cluster around a preferred growth direction, differ strongly in length and curl:
   // a shrub or rosette with ragged outline, never an evenly spaced star.
   const n=maxR<15?4+(Math.random()*4|0):7+(Math.random()*7|0);
   for(let i=0;i<n;i++){const g=(Math.random()+Math.random()+Math.random()-1.5)*2.1,a=fl.bias+g,toward=Math.abs(g)<1.1;
    this.fronds.push({x:x+rand(-1.5,1.5),y:y+rand(-1.5,1.5),a,curv:(Math.random()<.5?-1:1)*rand(.006,.035),len:0,max:maxR*rand(.3,1)*(toward?1.15:.7),w:fl.young?1.35:.8,depth:toward?1:2,sp:fl.young?rand(1.3,2):rand(1.6,2.6),bl:maxR<15?rand(2,4):rand(4,10),side:Math.random()<.3?(Math.random()<.5?1:-1):0,acc:0,cacc:0,k:fl.k*(maxR<15?.45:1)*rand(.7,1.2),light:rand(.8,1.12),flower:fl,young:fl.young,jit:.09,maxDepth:3})}
   this.drawCore(fl,1.2);return true}
  return false}
 drawCore(fl,r){const c=this.fxs,g=c.createRadialGradient(fl.x,fl.y,0,fl.x,fl.y,r*2.2);g.addColorStop(0,`rgba(250,253,255,${fl.young?.8:.62})`);g.addColorStop(.5,'rgba(230,242,252,.35)');g.addColorStop(1,'rgba(230,242,252,0)');
  c.fillStyle=g;c.beginPath();c.arc(fl.x,fl.y,r*2.2,0,TAU);c.fill();fl.core=r}
 line(x0,y0,x1,y1,w,a){const c=this.fxs;c.lineWidth=w;c.strokeStyle=`rgba(8,18,32,${a*.32})`;c.beginPath();c.moveTo(x0+.7,y0+.9);c.lineTo(x1+.7,y1+.9);c.stroke();
  c.strokeStyle=`rgba(228,242,255,${a})`;c.beginPath();c.moveTo(x0,y0);c.lineTo(x1,y1);c.stroke()}
 growFrond(f,dt,speed){const step=speed*dt*f.k*rand(.6,1.4);if(step<=0)return;
  const nx=f.x+Math.cos(f.a)*step,ny=f.y+Math.sin(f.a)*step,prog=f.len/f.max,alpha=clamp((f.depth===0?.62:.5)*f.light*(f.young?1.15:1),.15,.85);
  this.line(f.x,f.y,nx,ny,f.w*(1-prog*.45),alpha);
  f.x=nx;f.y=ny;f.len+=step;f.acc+=step;f.cacc+=step;this.frostLen+=step*1.6;f.a+=f.curv*step+rand(-1,1)*(f.jit||.025);
  if(this.inZone(f.x,f.y))f.len+=step*6;
  while(f.acc>=f.sp){f.acc-=f.sp;const L=f.bl*Math.pow(1-clamp(f.len/f.max,0,1),.7)*rand(.7,1.15);if(L<.6)break;
   for(const sgn of f.side?[f.side]:[-1,1]){const b=f.a+sgn*rand(.9,1.15),ex=f.x+Math.cos(b)*L,ey=f.y+Math.sin(b)*L;this.line(f.x,f.y,ex,ey,Math.max(.35,f.w*.55),alpha*.85);
    // Double feathering on long barbs, as on mature fronds.
    if(L>6&&!f.young){const m=.55,mx=f.x+Math.cos(b)*L*m,my=f.y+Math.sin(b)*L*m,bb=b+sgn*.9;this.line(mx,my,mx+Math.cos(bb)*L*.32,my+Math.sin(bb)*L*.32,.35,alpha*.6)}}
   if(Math.random()<.14)this.notePoint(f.x,f.y)}
  if(f.young&&Math.random()<.4){const c=this.fxs;c.fillStyle=`rgba(240,248,255,${.2*f.light})`;c.beginPath();c.arc(f.x+rand(-2,2),f.y+rand(-2,2),rand(1.2,3),0,TAU);c.fill()}
  const md=f.maxDepth||2,gap=f.flower?rand(6,15):rand(18,42);
  if(f.depth<md&&f.cacc>gap&&f.len<f.max*.85){f.cacc=0;const sgn=Math.random()<.5?-1:1;
   this.fronds.push({...f,a:f.a+sgn*rand(.45,1.05),curv:f.curv*rand(.4,1.6)+sgn*rand(0,.012),len:0,max:(f.max-f.len)*rand(.3,.65),w:f.w*.75,depth:f.depth+1,bl:f.bl*.7,acc:0,cacc:0})}
  if(f.flower){const fl=f.flower,want=Math.min(5,fl.maxR*.16)*Math.min(1,f.len/f.max+.2);if(want>fl.core+.6)this.drawCore(fl,want)}
  if(f.len>=f.max||f.x<-6||f.y<-6||f.x>this.W+6||f.y>this.H+6)f.done=true}
 notePoint(x,y){const p=this.icePts;if(p.length<2200)p.push({x,y});else p[Math.random()*p.length|0]={x,y}}
 thawBeads(){for(const p of this.icePts){if(Math.random()<.7)this.paintStatic(p.x+rand(-1,1),p.y+rand(-1,1),rand(.4,1.15));if(Math.random()<.06)this.addDrop(p.x,p.y,rand(1.1,1.7),rand(.05,.16))}this.icePts.length=0}
 stepFrost(dt){this.ensurePlus();const D=this.D,W=this.W,H=this.H;if(!W)return;
  if(!D.freezing){
   if(D.iceHold){this.tips.length=0;return}
   this.wasFreezing=false;this.fronds.length=0;this.flowers.length=0;
   if(this.frostLen>0){if(!this.thawing){this.thawing=true;this.thawBeads()}super.stepFrost(dt);if(this.frostLen<=0)this.thawing=false}
   return}
  if(!this.wasFreezing){this.wasFreezing=true;this.thawing=false;let m=0;for(let i=0;i<this.fog.length;i+=7)m+=this.fog[i];this.moistAtFreeze=this.drops.length>25||m/(this.fog.length/7)>.12||D.spread<1.5}
  this.tips.length=0;this.thawT=0;
  const hum=clamp(1-D.spread/6,.25,1),speed=(12+30*D.cold)*hum*this.intensity,budget=(W*H/10)*D.cold*this.intensity*(.55+.45*hum);
  if(this.fronds.length<170&&this.frostLen<budget&&Math.random()<dt*(1.1+2.4*D.cold))this.seedEdgeFrond();
  const want=Math.round(W*H/1e5*(1+7*D.cold*hum)*this.intensity*(this.moistAtFreeze?1.5:.55));
  if(this.flowers.length<want&&this.frostLen<budget*1.2&&Math.random()<dt*(.5+1.3*hum))this.seedFlower();
  this.fxs.lineCap='round';
  for(const f of this.fronds)if(!f.done)this.growFrond(f,dt,speed);
  if(this.fronds.some(f=>f.done))this.fronds=this.fronds.filter(f=>!f.done);if(this.fronds.length>420)this.fronds.splice(0,this.fronds.length-420);
 }
 busy(){return super.busy()||!!this.fronds?.length}
 /* ---------- wiping: smears and bead rims on wet glass, scratches and regrowth on ice ---------- */
 erase(a,b){this.ensurePlus();const D=this.D,R=this.brush,fz=D.freezing||D.iceHold;
  this._dryHold=this.regrow===0?1e9:Math.max(8,(this.regrow||90)*.5);super.erase(a,b);this._dryHold=45;
  const len=Math.hypot(b[0]-a[0],b[1]-a[1]),ux=len?(b[0]-a[0])/len:1,uy=len?(b[1]-a[1])/len:0,nx=-uy,ny=ux,C=this.CELL,GW=this.GW,GH=this.GH;
  if(this.rime){const n=Math.max(1,Math.ceil(len/5));for(let s=0;s<=n;s++){const x=a[0]+(b[0]-a[0])*s/n,y=a[1]+(b[1]-a[1])*s/n,cx=x/C,cy=y/C,rr=(R/C)**2;
   for(let j=Math.max(0,Math.floor(cy-R/C));j<=Math.min(GH-1,Math.ceil(cy+R/C));j++)for(let i=Math.max(0,Math.floor(cx-R/C));i<=Math.min(GW-1,Math.ceil(cx+R/C));i++)if((i-cx)**2+(j-cy)**2<=rr)this.rime[j*GW+i]*=fz?.1:0}}
  for(const f of this.fronds)if(!f.done&&Math.hypot(f.x-b[0],f.y-b[1])<R+2)f.done=true;
  if(!fz&&D.condens>.2&&len>1){
   // Smears along the stroke: a cloth never wipes perfectly clean.
   const resid=.32*D.condens*this.intensity;for(let o=-R*.85;o<=R*.85;o+=rand(4,8)){if(Math.random()>.38)continue;const n=Math.max(1,Math.ceil(len/C));
    for(let s=0;s<=n;s++){const x=a[0]+(b[0]-a[0])*s/n+nx*o,y=a[1]+(b[1]-a[1])*s/n+ny*o,i=Math.floor(y/C)*GW+Math.floor(x/C);if(x>=0&&y>=0&&x<this.W&&y<this.H&&i>=0&&i<this.fog.length)this.fog[i]=Math.max(this.fog[i],resid*rand(.6,1))}}
   // Water pushed aside collects as a rim of beads along both edges of the stroke.
   for(let s=0;s<len;s+=rand(5,9))for(const sgn of [-1,1])if(Math.random()<.45){const x=a[0]+ux*s+nx*sgn*R*rand(.9,1.05),y=a[1]+uy*s+ny*sgn*R*rand(.9,1.05);
    if(Math.random()<.12)this.addDrop(x,y,rand(2,3.2));else this.paintStatic(x,y,rand(.7,1.7))}}
  if(D.freezing&&Math.random()<.35){const an=rand(TAU);this.fronds.push({x:b[0]+Math.cos(an)*R,y:b[1]+Math.sin(an)*R,a:an+Math.PI+rand(-.4,.4),curv:rand(-.008,.008),len:0,max:rand(8,26),w:.8,depth:1,sp:2.4,bl:rand(3,6),side:0,acc:0,cacc:0,k:.6,light:.9})}
  this.fogT=1/15;this.stepFog(0,true);this.render()}
 clearAll(force){super.clearAll(force);this.fronds=[];this.flowers=[];this.icePts=[];if(this.rime){this.rime.fill(0);this.fogT=1/15;this.stepFog(0,true);this.render()}}
 /* ---------- performance report for the automatic tier ---------- */
 frame(now){this.ensurePlus();const t0=performance.now();super.frame(now);const p=this.perf,c=performance.now()-t0;p.cost+=c;p.n++;
  const el=(performance.now()-p.t0)/1000;if(el>=5){const fps=p.steps/el,cost=p.cost/Math.max(1,p.n);if(this.onPerf&&p.steps>3)this.onPerf({fps,target:this.fps,cost});p.t0=performance.now();p.steps=0;p.cost=0;p.n=0}}
}
