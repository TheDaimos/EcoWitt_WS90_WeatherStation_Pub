// Fireworks Simulation Engine · deterministic node tests (no browser). Run: node labs/fireworks/tests/engine.test.mjs
import {Sim} from '../engine/engine.js';
import {KIND} from '../engine/physics.js';
import {worldWind,projectWind,windInput,WindField} from '../engine/wind.js';
import {planProgramme,PROGRAMMES} from '../engine/director.js';
import {PROFILES,FAMILY_ORDER} from '../engine/effects.js';
import {intensity,showKey} from '../engine/calendar.js';
let pass=0,fail=0;const ok=(c,id,msg)=>{if(c){pass++;}else{fail++;console.log('FAIL',id,msg);}};
const near=(a,b,e)=>Math.abs(a-b)<=e;
const meanX=(s,kind=KIND.STAR)=>{let n=0,x=0;const P=s.P;for(let i=0;i<P.cap;i++)if(kind<0?P.kind[i]:P.kind[i]===kind){x+=P.px[i];n++;}return n?x/n:NaN;};
function single(profile,wind,{t=6,seed=7,opts={}}={}){const s=new Sim({seed,opts});s.load([]);s.setWind(wind);s.single(profile,0,0);s.advance(t);return s;}
const calm=windInput({direction:0,speed:0});
// P03: meteorological origin → world vector (wind FROM west blows TO east)
{const w=worldWind(270,10);ok(near(w.east,10,1e-9)&&near(w.north,0,1e-9),'P03','west wind → +east '+JSON.stringify(w));
 const n=worldWind(0,5);ok(near(n.north,-5,1e-9),'P03','north wind → −north');
 ok(near(projectWind(worldWind(270,10),0).x,10,1e-9),'P03','view north: east is screen-right');
 ok(near(projectWind(worldWind(270,10),180).x,-10,1e-9),'P03','view south: east is screen-left');
 ok(near(projectWind(worldWind(180,10),90).x,-10,1e-9),'P03','view east, south wind blows to the left (north)');}
// P07: invalid / stale → neutral fallback with diagnosis, no invented value
{const a=windInput({direction:NaN,speed:12});ok(!a.ok&&a.speed===0&&a.issues.includes('direction'),'P07','missing direction');
 const b=windInput({direction:90,speed:10,ageSec:3600});ok(!b.ok&&b.issues.includes('stale'),'P07','stale');
 const c=windInput({direction:90,speed:36,unit:'km/h'});ok(c.ok&&near(c.speed,10,1e-9),'P07','km/h → m/s');}
// P04: gusts change coherently (no jumps)
{const f=new WindField();f.set(windInput({direction:270,speed:20,gust:45}));let maxd=0,prev=f.at(0).x;for(let t=1/120;t<60;t+=1/120){const x=f.at(t).x;maxd=Math.max(maxd,Math.abs(x-prev));prev=x;}ok(maxd<.05,'P04','max change per step '+maxd.toFixed(4));}
// P01/P02: calm reference, left/right wind gives mirror drift with the same seed (linear drag → exact antisymmetry)
{const c=single('peony',calm,{t:4.5}),r=single('peony',windInput({direction:270,speed:30}),{t:4.5}),l=single('peony',windInput({direction:90,speed:30}),{t:4.5});
 const dc=meanX(c),dr=meanX(r)-dc,dl=meanX(l)-dc;ok(Math.abs(dc)<6,'P01','calm centre '+dc.toFixed(2));ok(dr>3&&dl<-3,'P02','drift r '+dr.toFixed(2)+' l '+dl.toFixed(2));ok(near(dr,-dl,Math.abs(dr)*.02+.05),'P02','mirror '+dr.toFixed(3)+' vs '+(-dl).toFixed(3));}
// P05: primary stars initially stable, small sparks/smoke follow the wind more
{const w=windInput({direction:270,speed:30});const c=single('willow',calm,{t:4.4}),r=single('willow',w,{t:4.4});
 const dStar=meanX(r)-meanX(c),dSmoke=meanX(r,KIND.SMOKE)-meanX(c,KIND.SMOKE);ok(dSmoke>dStar,'P05','smoke '+dSmoke.toFixed(1)+' > stars '+dStar.toFixed(1));
 const e=single('willow',w,{t:2.75}),e0=single('willow',calm,{t:2.75});ok(Math.abs(meanX(e)-meanX(e0))<1.2,'P05','stars stable right after break '+(meanX(e)-meanX(e0)).toFixed(2));}
// P08: determinism; quality level does not shift the show timeline or primary stars
{const a=new Sim({seed:11});a.programme('grand');a.advance(30);const b=new Sim({seed:11});b.programme('grand');b.advance(30);
 ok(a.fired.join()===b.fired.join()&&near(meanX(a),meanX(b),1e-6),'P08','same seed same show');
 const q=new Sim({seed:11,opts:{quality:0}});q.programme('grand');q.advance(30);ok(q.fired.join()===a.fired.join(),'P08','quality keeps timeline');
 const d=new Sim({seed:12});d.programme('grand');ok(JSON.stringify(d.events)!==JSON.stringify(a.events),'P08','different seed differs');}
// P06: 30/60/120 FPS through the accumulator → same events and same positions at the same sim time
{const run=fps=>{const s=new Sim({seed:5});s.programme('classic');let acc=0;const dt=1/fps;for(let f=0;f<fps*20;f++){acc+=dt;while(acc>=s.h-1e-12){s.stepOnce();acc-=s.h;}}return s;};
 const r30=run(30),r60=run(60),r120=run(120);ok(r30.fired.join()===r120.fired.join()&&r60.fired.join()===r120.fired.join(),'P06','events equal');
 ok(Math.abs(r30.t-r120.t)<1/60+1e-9&&near(meanX(r60,-1),meanX(r120,-1),1e-3),'P06','positions '+meanX(r60,-1).toFixed(3)+' / '+meanX(r120,-1).toFixed(3));}
// V07: crossette secondaries are created at the parent's current place exactly once
{const s=new Sim({seed:3});s.load([]);s.setWind(calm);s.single('crossette',0,0);s.advance(2.6);const before=s.P.counts[KIND.STAR];s.advance(1.6);
 const n=PROFILES.crossette.n;ok(s.fx.secCount===n,'V07','splits '+s.fx.secCount+' of '+n+' (before '+before+')');}
// S01/S02/S04: programmes plan; grand show keeps its 84–90 s quiet tail; ambient has long pauses
{for(const k of Object.keys(PROGRAMMES)){const ev=planProgramme(k,1);ok(ev.length>3,'S01',k+' '+ev.length);}
 const g=planProgramme('grand',1);ok(g.every(e=>e.t<84),'S02','no new figures after 84 s');ok(g.some(e=>e.t<10)&&g.some(e=>e.t>70),'S02','opening and finale');
 const a=planProgramme('ambient',1);let minGap=1e9;for(let i=1;i<a.length;i++)minGap=Math.min(minGap,a[i].t-a[i-1].t);ok(minGap>=7,'S04','ambient gap '+minGap.toFixed(1));
 const b=planProgramme('bombardment',1);ok(b.length>80,'S03','bombardment '+b.length);}
// every profile is launchable and produces light
{for(const k of FAMILY_ORDER){const s=new Sim({seed:9});s.load([]);s.setWind(calm);s.single(k,1,0);s.advance(3.6);ok(s.P.alive>0&&s.fired.length===1,'V03',k+' alive '+s.P.alive);}}
// S05: calendar dramaturgy (operator brief) and idempotent show key
{const I=s=>intensity(new Date(s)).value;
 ok(I('2026-12-31T10:15:00')<.1,'S05','day small');ok(I('2026-12-31T15:20:00')<I('2026-12-31T17:30:00'),'S05','afternoon rises towards darkness');
 ok(I('2026-12-31T21:30:00')>I('2026-12-31T17:30:00'),'S05','from 21:00 more');ok(I('2026-12-31T23:40:00')>I('2026-12-31T22:30:00')+.08,'S05','from 23:30 clearly more');
 ok(I('2026-12-31T23:58:00')>I('2026-12-31T23:55:30')&&I('2026-12-31T23:59:50')>I('2026-12-31T23:58:00'),'S05','last minutes ever more');
 ok(I('2027-01-01T00:00:10')===1,'S05','peak at midnight');ok(I('2027-01-01T02:00:00')<I('2027-01-01T00:30:00')&&I('2027-01-01T07:00:00')===0,'S05','ebbs away by morning');
 ok(I('2026-12-30T23:59:00')===0&&I('2027-06-01T00:00:00')===0,'S05','other days off');
 ok(intensity(new Date('2026-12-31T14:00:30')).value>intensity(new Date('2026-12-31T14:30:00')).value,'S05','full-hour swell');
 ok(showKey(new Date('2026-12-31T23:59:00'),'Europe/Berlin')===showKey(new Date('2027-01-01T00:30:00'),'Europe/Berlin'),'S05','same key across midnight');}
// L07: repeated shows keep the pool bounded and fully released
{const s=new Sim({seed:21});let peaks=[];for(let c=0;c<10;c++){s.reset();s.programme('ambient');s.events=s.events.filter(e=>e.t<30);s.advance(45);peaks.push(s.P.alive);}
 ok(s.P.alive+s.P.nfree===s.P.cap,'L07','pool consistent');ok(peaks.every(p=>p===peaks[0]),'L07','same state each cycle '+peaks.join(','));}
console.log(`fireworks engine tests: ${pass} pass, ${fail} fail`);process.exit(fail?1:0);
