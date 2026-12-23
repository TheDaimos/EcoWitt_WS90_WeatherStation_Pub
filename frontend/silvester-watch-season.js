import {adventStart} from './weather-effects-extras.js?v=3.8.52';

export function silvesterWatchSeason(date=new Date()){
 const now=new Date(date),year=now.getFullYear();
 const seasonYear=now.getMonth()===0?year-1:year;
 const start=adventStart(seasonYear);start.setDate(start.getDate()-3);
 const fireworksStart=new Date(seasonYear,11,27);
 const end=new Date(seasonYear+1,0,7);
 const visible=now>=start&&now<end;
 return {visible,fireworks:visible&&now>=fireworksStart,start,fireworksStart,end};
}

const sessions=new WeakMap();
const nextDelay=()=>35000+Math.random()*40000;

class MiniatureSeason{
 constructor(card,node){
  this.card=card;this.node=node;this.host=node.querySelector('[data-silvester-fireworks]');
  this.document=node.ownerDocument;this.motion=this.document.defaultView.matchMedia('(prefers-reduced-motion: reduce)');
  this.dead=false;this.busy=false;this.loading=false;this.engine=null;
  this.onChange=()=>this.update();
  this.document.addEventListener('visibilitychange',this.onChange);
  this.motion.addEventListener('change',this.onChange);
  this.observe=typeof IntersectionObserver==='function'?new IntersectionObserver(this.onChange):null;
  this.observe?.observe(node);
  this.scheduleDay();
 }
 scheduleDay(){
  const now=new Date(),midnight=new Date(now.getFullYear(),now.getMonth(),now.getDate()+1,0,0,1);
  this.dayTimer=setTimeout(()=>{if(this.dead)return;this.update();this.scheduleDay();},midnight-now);
 }
 allowed(){
  if(this.dead||this.document.hidden||this.motion.matches||!this.node.isConnected||!silvesterWatchSeason().fireworks)return false;
  const rect=this.node.getBoundingClientRect(),height=this.document.defaultView.innerHeight;
  return rect.width>0&&rect.height>0&&rect.bottom>0&&rect.top<height;
 }
 update(){
  if(this.dead)return;
  this.node.hidden=!silvesterWatchSeason().visible;
  this.node.dataset.motionPaused=String(this.document.hidden);
  if(!this.allowed()){this.stopBurst();this.engine?.destroy();this.engine=null;return;}
  if(!this.burstTimer&&!this.busy&&!this.loading)this.schedule(8000+Math.random()*6000);
 }
 schedule(delay=nextDelay()){
  if(this.dead)return;
  this.burstTimer=setTimeout(()=>{this.burstTimer=null;void this.burst();},delay);
 }
 async burst(){
  if(this.busy||this.loading||!this.allowed())return;
  this.busy=true;
  try{
   if(!this.engine){
    this.loading=true;
    const {Engine}=await import('./fireworks/engine.js?v=3.7.13');
    if(!this.allowed()){this.busy=false;return;}
    const engine=await Engine.create(this.host,{seed:'wsp-miniature-'+new Date().getFullYear(),opts:{quality:1,density:.3,smoke:.15,sparks:.55,flash:0,strobe:false,bloom:.32,glow:.7}});
    if(this.dead){engine.destroy();return;}
    this.engine=engine;
    engine.page=dpr=>({s:this.scale()*dpr,offX:0,offY:0,cardH:this.host.clientHeight*dpr});
    engine.sim.place=event=>{
     const scale=this.scale(),width=this.host.clientWidth,height=this.host.clientHeight;
     event.x=width*(.2+.6*Math.random())/scale;
     event.h=height*(.45+.25*Math.random())/scale;
     event.y0=event.h-40/scale;event.riseT=1.35;event.z=0;
    };
    engine.beforeFrame=()=>{if(!this.allowed()||engine.sim.done&&engine.sim.t>.2)this.finishBurst();};
   }
   if(!this.allowed()){this.update();return;}
   const profiles=['silverWillow','goldRain','peony','chrysanthemum'];
   const engine=this.engine;
   engine.sim.reset();engine.sim.load([]);
   engine.sim.single(profiles[Math.floor(Math.random()*profiles.length)],0,0);
   engine.acc=0;engine.start();
   this.stopTimer=setTimeout(()=>this.finishBurst(),14000);
  }catch{this.busy=false;if(this.allowed())this.schedule();}
  finally{this.loading=false;}
 }
 scale(){return Math.max(.16,this.host.clientHeight/470);}
 stopBurst(){
  clearTimeout(this.burstTimer);this.burstTimer=null;
  clearTimeout(this.stopTimer);this.stopTimer=null;
  this.engine?.stop();
  if(this.engine){this.engine.sim.reset();this.engine.sim.load([]);this.engine.render();}
  this.busy=false;
 }
 finishBurst(){this.stopBurst();if(this.allowed())this.schedule();}
 destroy(){
  this.dead=true;clearTimeout(this.dayTimer);this.stopBurst();
  this.observe?.disconnect();
  this.document.removeEventListener('visibilitychange',this.onChange);
  this.motion.removeEventListener('change',this.onChange);
  this.engine?.destroy();this.engine=null;
 }
}

export function syncSilvesterWatch(card){
 const node=card.shadowRoot?.querySelector('[data-silvester-ornament]');
 let session=sessions.get(card);
 if(session&&session.node!==node){session.destroy();sessions.delete(card);session=null;}
 if(!node)return false;
 if(!session){session=new MiniatureSeason(card,node);sessions.set(card,session);}
 session.update();return !node.hidden;
}

export function stopSilvesterWatch(card){
 const session=sessions.get(card);if(!session)return;
 session.destroy();sessions.delete(card);
}
