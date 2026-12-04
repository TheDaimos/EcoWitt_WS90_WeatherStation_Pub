/* Procedural glass surface: no stock images, no external dependencies. */
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function weatherMode({temperature,dewPoint,humidity,rain,enabled=true,dewThreshold=2}){
 if(!enabled)return 'off';
 if(Number.isFinite(temperature)&&temperature<=0)return 'frost';
 if(rain===true)return 'rain';
 if(Number.isFinite(temperature)&&Number.isFinite(dewPoint)&&temperature-dewPoint<=dewThreshold&&temperature-dewPoint>=-1)return 'dew';
 if(Number.isFinite(humidity)&&humidity>=98)return 'dew';
 return 'clear';
}
function rng(seed){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)|0;return (seed>>>0)/4294967296;};}
export class WeatherGlass{
 constructor(canvas,{intensity=.8,regrow_seconds=90,brush_radius=36}={}){
  this.canvas=canvas;this.ctx=canvas.getContext('2d');this.surface=document.createElement('canvas');this.mask=document.createElement('canvas');this.intensity=clamp(Number(intensity)||.8,.15,1);this.regrow=Math.max(0,Number(regrow_seconds)||0);this.brush=clamp(Number(brush_radius)||36,15,100);this.mode='off';this.active=false;this.last=null;this.observer=new ResizeObserver(()=>this.resize());this.observer.observe(canvas.parentElement);this.handlers={pointerdown:e=>this.start(e),pointermove:e=>this.move(e),pointerup:e=>this.end(e),pointercancel:e=>this.end(e),lostpointercapture:e=>this.end(e)};for(const [k,v] of Object.entries(this.handlers))canvas.addEventListener(k,v);this.resize();
 }
 resize(){const r=this.canvas.parentElement.getBoundingClientRect();const w=Math.round(r.width),h=Math.round(r.height);if(!w||!h||w===this.w&&h===this.h)return;let old=null;if(this.w&&this.h){old=document.createElement('canvas');old.width=this.mask.width;old.height=this.mask.height;old.getContext('2d').drawImage(this.mask,0,0);}this.w=w;this.h=h;this.dpr=Math.min(window.devicePixelRatio||1,1.5,Math.sqrt(3000000/(w*h)));for(const c of [this.canvas,this.surface,this.mask]){c.width=Math.max(1,Math.round(w*this.dpr));c.height=Math.max(1,Math.round(h*this.dpr));}const m=this.mask.getContext('2d');m.fillStyle='#fff';m.fillRect(0,0,this.mask.width,this.mask.height);if(old){m.clearRect(0,0,this.mask.width,this.mask.height);m.drawImage(old,0,0,this.mask.width,this.mask.height);}this.drawSurface();this.render();}
 setMode(mode){if(mode===this.mode)return;this.mode=mode;const m=this.mask.getContext('2d');m.fillStyle='#fff';m.fillRect(0,0,this.mask.width,this.mask.height);this.wiped=false;this.drawSurface();this.render();this.setWipe(this.active&&mode!=='off'&&mode!=='clear');}
 setWipe(active){this.active=!!active&&['rain','dew','frost','fog','snow'].includes(this.mode);this.canvas.classList.toggle('wiping',this.active);this.canvas.setAttribute('aria-hidden','true');if(!this.active)this.last=null;}
 drawSurface(){if(!this.w)return;const c=this.surface.getContext('2d'),w=this.w,h=this.h,r=rng(1821),a=this.intensity;c.setTransform(this.dpr,0,0,this.dpr,0,0);c.clearRect(0,0,w,h);if(this.mode==='off'||this.mode==='clear')return;
 if(this.mode==='rain'||this.mode==='dew'){
  const dew=this.mode==='dew',count=Math.min(9500,Math.floor(w*h/(dew?100:1050)*a));if(dew){const g=c.createLinearGradient(0,0,w,h);g.addColorStop(0,'rgba(188,220,236,.16)');g.addColorStop(.5,'rgba(205,229,245,.05)');g.addColorStop(1,'rgba(180,213,233,.17)');c.fillStyle=g;c.fillRect(0,0,w,h);}
  for(let i=0;i<count;i++){const x=r()*w,y=r()*h,rr=dew?.35+r()**2*1.7:1.5+r()**2*6.6,ry=rr*(dew?1:1+r()*.45);c.save();c.translate(x,y);c.scale(1,ry/rr);let g=c.createRadialGradient(-rr*.28,-rr*.38,.1,0,0,rr);g.addColorStop(0,'rgba(230,250,255,.07)');g.addColorStop(.48,'rgba(170,213,244,.06)');g.addColorStop(.78,'rgba(10,25,40,.34)');g.addColorStop(.91,'rgba(235,249,255,.64)');g.addColorStop(1,'rgba(8,19,30,.38)');c.fillStyle=g;c.beginPath();c.arc(0,0,rr,0,Math.PI*2);c.fill();c.strokeStyle=`rgba(240,253,255,${dew?.34:.78})`;c.lineWidth=dew?.4:.7;c.beginPath();c.arc(0,0,rr*.76,3.8,5.1);c.stroke();if(!dew&&rr>4&&r()<.28){const l=18+r()*55;c.strokeStyle='rgba(220,244,255,.16)';c.lineWidth=rr*.32;c.beginPath();c.moveTo(rr*.2,-rr);c.bezierCurveTo(rr*.8,-l*.3,-rr*.4,-l*.65,rr*.1,-l);c.stroke();}c.restore();}
 }else if(this.mode==='fog'){
  const drift=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches?0:Date.now()/1000;
  for(let i=0;i<12;i++){const x=((r()*w+drift*(2+i%3))%(w*1.6))-w*.3,y=h*(.25+r()*.7),rx=w*(.28+r()*.4),ry=h*(.035+r()*.08);c.save();c.translate(x,y);c.scale(1,ry/rx);const g=c.createRadialGradient(0,0,0,0,0,rx);g.addColorStop(0,`rgba(194,219,235,${.095*a})`);g.addColorStop(.55,`rgba(174,202,223,${.045*a})`);g.addColorStop(1,'rgba(174,202,223,0)');c.fillStyle=g;c.beginPath();c.arc(0,0,rx,0,Math.PI*2);c.fill();c.restore();}
 }else if(this.mode==='snow'){
  const drift=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches?0:Date.now()/1000;
  for(let i=0;i<Math.min(260,Math.floor(w*h/3500));i++){const x=(r()*w+drift*(2+i%3))%w,y=(r()*h+drift*(4+i%5))%h,rr=.7+r()*2;c.fillStyle=`rgba(225,243,255,${(.2+r()*.4)*a})`;c.beginPath();c.arc(x,y,rr,0,Math.PI*2);c.fill();}
 }else if(this.mode==='frost'){
  // Frost zones at the edges, fernlike branching crystals and fine grain.
  const edge=c.createLinearGradient(0,0,w,0);edge.addColorStop(0,'rgba(180,222,247,.22)');edge.addColorStop(.18,'rgba(170,210,239,.025)');edge.addColorStop(.8,'rgba(170,210,239,.02)');edge.addColorStop(1,'rgba(180,222,247,.23)');c.fillStyle=edge;c.fillRect(0,0,w,h);
  function branch(x,y,angle,len,depth){if(len<3)return;let ex=x+Math.cos(angle)*len,ey=y+Math.sin(angle)*len;c.lineWidth=depth===2?1.05:depth===1?.7:.36;c.strokeStyle=`rgba(211,240,255,${(.28+r()*.52)*a})`;c.beginPath();c.moveTo(x,y);c.lineTo(ex,ey);c.stroke();if(depth>0){for(let j=1;j<=6;j++){let t=j/7,xx=x+(ex-x)*t,yy=y+(ey-y)*t;for(let side of [-1,1])branch(xx,yy,angle+side*(.57+r()*.32),len*(.34*(1-t)+.10)*(0.65+r()*.6),depth-1);}}}
  let count=Math.min(58,Math.max(14,Math.floor((w+h)/39*a)));for(let i=0;i<count;i++){let side=i%4,x=side===0?r()*w:side===1?w+r()*15:side===2?r()*w:-r()*15,y=side===0?-r()*15:side===1?r()*h:side===2?h+r()*15:r()*h;let dir=[Math.PI/2,Math.PI,-Math.PI/2,0][side]+(r()-.5)*1.45;let len=(45+r()*120)*a;for(let j=0;j<3;j++)branch(x,y,dir+(j-1)*.52,len*(.75+r()*.35),2);}
  for(let i=0;i<Math.min(8000,w*h/75);i++){let x=r()*w,y=r()*h,d=Math.min(x,w-x,y,h-y);if(r()>Math.exp(-d/85)*a)continue;c.fillStyle=`rgba(223,244,255,${.08+r()*.25})`;c.fillRect(x,y,.4+r()*1.5,.4+r()*1.5);}
 }
 }
 render(){const c=this.ctx;c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,this.canvas.width,this.canvas.height);if(this.mode==='off'||this.mode==='clear')return;c.globalCompositeOperation='source-over';c.drawImage(this.surface,0,0);c.globalCompositeOperation='destination-in';c.drawImage(this.mask,0,0);c.globalCompositeOperation='source-over';}
 point(e){const r=this.canvas.getBoundingClientRect();return [(e.clientX-r.left)*this.canvas.width/r.width,(e.clientY-r.top)*this.canvas.height/r.height];}
 start(e){if(!this.active||e.button!==0)return;e.preventDefault();e.stopPropagation();this.pointer=e.pointerId;this.canvas.setPointerCapture(e.pointerId);this.last=this.point(e);this.erase(this.last,this.last);}
 move(e){if(this.pointer!==e.pointerId||!this.last)return;e.preventDefault();e.stopPropagation();const p=this.point(e);this.erase(this.last,p);this.last=p;}
 end(e){if(this.pointer!==e.pointerId)return;this.pointer=null;this.last=null;this.lastWipe=Date.now();}
 erase(a,b){const m=this.mask.getContext('2d');m.save();m.globalCompositeOperation='destination-out';m.lineWidth=this.brush*2*this.dpr;m.lineCap='round';m.strokeStyle='#fff';m.beginPath();m.moveTo(...a);m.lineTo(b[0]+.01,b[1]+.01);m.stroke();m.restore();this.wiped=true;this.lastWipe=Date.now();this.render();}
 clearAll(){if(!['rain','dew','frost','fog','snow'].includes(this.mode))return;const m=this.mask.getContext('2d');m.clearRect(0,0,this.mask.width,this.mask.height);this.wiped=true;this.lastWipe=Date.now();this.render();}
 tick(freezeDrift=false){if(!freezeDrift&&['fog','snow'].includes(this.mode)&&!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches){this.drawSurface();this.render();}if(!this.wiped||!this.regrow||this.last||Date.now()-this.lastWipe<this.regrow*1000)return;const m=this.mask.getContext('2d');m.fillStyle='rgba(255,255,255,.045)';m.fillRect(0,0,this.mask.width,this.mask.height);this.render();if(Date.now()-this.lastWipe>this.regrow*1000+120000){m.fillStyle='#fff';m.fillRect(0,0,this.mask.width,this.mask.height);this.wiped=false;this.render();}}
 destroy(){this.observer.disconnect();for(const [k,v] of Object.entries(this.handlers))this.canvas.removeEventListener(k,v);}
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
