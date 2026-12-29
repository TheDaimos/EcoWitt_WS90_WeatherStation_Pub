// WSP-LUNAR-ENGINE-001 · mathematics, geometry and pixel tests of the Dynamic Lunar Engine (node, no browser).
import test from 'node:test';
import assert from 'node:assert/strict';
import {sunVector,illuminatedFraction,phaseFromSynodic,phaseAngleFromFraction,lunarGeometry,canonicalPhase,lightingFromState,TAU} from '../lunar-engine/lunar-geometry.js';
import {shadeTile,DEFAULT_LOOK} from '../lunar-engine/lunar-renderer.js';
import {eclipseAt,shadowTerms,CONTACTS,UMBRA_R,PENUMBRA_R,ECLIPSE_SCENARIOS} from '../lunar-engine/lunar-eclipse.js';
import {LunarCache} from '../lunar-engine/lunar-cache.js';

const D=Math.PI/180,near=(a,b,t,m)=>assert.ok(Math.abs(a-b)<=t,`${m??''} ${a} vs ${b} (±${t})`);
const N=200,disc={cx:.5,cy:.5,r:.45};
function flat(v=200){const a=new Uint8ClampedArray(N*N*4);for(let k=0;k<a.length;k+=4){const x=(k/4)%N,y=Math.floor(k/4/N),u=(x+.5-N/2)/(disc.r*N),w=(y+.5-N/2)/(disc.r*N);if(u*u+w*w<1){a[k]=a[k+1]=a[k+2]=v;a[k+3]=255;}}return a;}
function noise(seed=7){let s=seed;const r=()=>((s=(s*1103515245+12345)&0x7fffffff)/0x7fffffff);const a=flat();for(let k=0;k<a.length;k+=4)if(a[k+3]){a[k]=60+r()*190|0;a[k+1]=60+r()*190|0;a[k+2]=60+r()*190|0;}return a;}
function render(state,tex=flat(),look,ecl=null,blood=null){const out=new Uint8ClampedArray(N*N*4);shadeTile(out,tex,blood,N,disc,lightingFromState(state),look,ecl);return out;}
function litStats(out,thr=100){let lit=0,all=0,sx=0;for(let k=0;k<out.length;k+=4)if(out[k+3]){all++;if(out[k]>thr){lit++;sx+=((k/4)%N)-N/2;}}return {fraction:lit/all,meanX:lit?sx/lit:0};}

test('A1 phase angle ↔ illuminated fraction: new, quarter, full',()=>{
 near(illuminatedFraction(0),1,1e-12);near(illuminatedFraction(Math.PI),0,1e-12);near(illuminatedFraction(Math.PI/2),.5,1e-12);
 for(const k of [0,.001,.1,.5,.9,1])near(illuminatedFraction(phaseAngleFromFraction(k)),k,1e-9,'roundtrip '+k);
});
test('A2 synodic phase: waxing/waning with identical fraction are distinguished by side, not by percent',()=>{
 const a=phaseFromSynodic(.2),b=phaseFromSynodic(.8);near(a.fraction,b.fraction,1e-12);assert.equal(a.waxing,true);assert.equal(b.waxing,false);
 const wax=litStats(render({phaseAngle:a.i,waxing:true})),wan=litStats(render({phaseAngle:b.i,waxing:false}));
 near(wax.fraction,wan.fraction,.01);assert.ok(wax.meanX>10&&wan.meanX<-10,'waxing lit right, waning lit left (northern view)');
});
test('A3 continuity at 0 %/100 % and 359°→0°',()=>{
 const p1=phaseFromSynodic(.99999),p2=phaseFromSynodic(0),p3=phaseFromSynodic(1.00001);
 near(p1.fraction,p2.fraction,1e-6);near(p2.fraction,p3.fraction,1e-6);
 const s1=sunVector(1,359.9*D),s2=sunVector(1,.1*D);near(Math.hypot(s1[0]-s2[0],s1[1]-s2[1],s1[2]-s2[2]),0,.005);
});
test('A4 rendered lit area matches (1+cos i)/2 within 1.5 % (orthographic disc)',()=>{
 for(const deg of [179,170,150,120,90,60,30,10,0]){
  const i=deg*D,st=litStats(render({phaseAngle:i,brightLimbPA:270*D},flat(),{surfaceLaw:0,earthshine:0,night:0,terminator:.002}));
  near(st.fraction,illuminatedFraction(i),.015,'i='+deg);
 }
});
test('A5 new moon, 0.1 % and full moon',()=>{
 const nm=render({phaseAngle:Math.PI},flat(),{earthshine:0,night:0});assert.equal(litStats(nm,5).fraction,0);
 const thin=litStats(render({fraction:.001,brightLimbPA:270*D},flat(),{surfaceLaw:0,earthshine:0,night:0,terminator:.002}),5);assert.ok(thin.fraction>0&&thin.fraction<.01,'thin sliver '+thin.fraction);
});
test('A6 full moon without eclipse reproduces the master byte for byte',()=>{
 const tex=noise(),out=render({phaseAngle:0},tex);assert.deepEqual(out,tex);
});
test('A7 bright limb position angle rotates the lit side (north up, east left)',()=>{
 const cases=[[270,'x',1],[90,'x',-1],[0,'y',-1],[180,'y',1]];
 for(const [pa,axis,sign] of cases){const out=render({phaseAngle:90*D,brightLimbPA:pa*D},flat(),{earthshine:0,night:0});
  let s=0,n=0;for(let k=0;k<out.length;k+=4)if(out[k]>100){const x=(k/4)%N-N/2,y=Math.floor(k/4/N)-N/2;s+=axis==='x'?x:y;n++;}
  assert.ok(Math.sign(s/n)===sign,`PA ${pa}° → ${axis} ${sign>0?'+':'-'} (screen y down)`);}
});
test('A8 extreme and missing inputs never throw and fall back documented',()=>{
 for(const st of [{},null,{phaseAngle:NaN},{fraction:2},{fraction:-1},{brightLimbPA:Infinity},{synodic:NaN}]){const L=lightingFromState(st);assert.ok(Number.isFinite(L.phaseAngle)&&L.sun.every(Number.isFinite));}
 assert.equal(lunarGeometry(NaN),null);const g=lunarGeometry(Date.UTC(2026,0,1),NaN,NaN);assert.equal(g.observer,null);assert.equal(g.orientation,'celestial-north-up');
});
// Reference phases (UTC), NASA/USNO: low precision ephemeris → tolerances.
const REF=[['2025-01-13T22:27Z','full'],['2025-01-29T12:36Z','new'],['2025-01-06T23:56Z','first'],['2025-01-21T20:31Z','last'],['2026-03-03T11:38Z','full'],['2026-08-28T04:18Z','full']];
test('A9 local ephemeris against published phase times',()=>{
 for(const [t,k] of REF){const g=lunarGeometry(Date.parse(t));
  if(k==='full')near(g.fraction,1,.005,t);if(k==='new')near(g.fraction,0,.005,t);
  if(k==='first'){near(g.fraction,.5,.03,t);assert.equal(g.waxing,true);near(((g.brightLimbPA/D-270)+540)%360-180,0,25,'χ west '+t);}
  if(k==='last'){near(g.fraction,.5,.03,t);assert.equal(g.waxing,false);near(((g.brightLimbPA/D-90)+540)%360-180,0,25,'χ east '+t);}
 }
});
test('A10 parallactic angle: equator/meridian ≈ 0°, southern culmination ≈ 180°, northern ≈ 0°',()=>{
 // find meridian transit for an observer and check q
 const t0=Date.parse('2026-03-03T00:00Z');
 for(const [lat,exp] of [[52,0],[-35,180]]){let best=null;for(let m=0;m<1800;m+=1){const g=lunarGeometry(t0+m*60000,lat,10),a=lunarGeometry(t0+(m-1)*60000,lat,10),b=lunarGeometry(t0+(m+1)*60000,lat,10);if(g.altitude>=a.altitude&&g.altitude>=b.altitude){best=g;break;}}
  const qd=((best.parallactic/D)+360)%360;near(Math.min(Math.abs(qd-exp),360-Math.abs(qd-exp)),0,6,'lat '+lat);}
});
test('A11 hemisphere: canonical legend flips by 180° in the south',()=>{
 assert.equal(canonicalPhase(2,'north').rotation,0);near(canonicalPhase(2,'south').rotation,Math.PI,1e-12);
 assert.equal(canonicalPhase(2).waxing,true);assert.equal(canonicalPhase(6).waxing,false);near(canonicalPhase(4).fraction,1,1e-12);near(canonicalPhase(0).fraction,0,1e-12);
});
test('A12 earthshine: strongest near new moon, absent at full moon, controllable',()=>{
 const dark=(i,e)=>{const o=render({phaseAngle:i,brightLimbPA:270*D},flat(200),{earthshine:e,night:0});return o[(100*N+60)*4];};
 assert.ok(dark(170*D,.1)>dark(100*D,.1),'stronger at thin crescent');assert.equal(dark(170*D,0),0);
 assert.ok(dark(170*D,.1)<90,'subtle, not a bright disc');
});
test('A13 eclipse: contacts, stages, total maximum covers the whole disc, penumbral never reaches the umbra',()=>{
 near(CONTACTS.U,UMBRA_R+1,1e-12);assert.ok(PENUMBRA_R>UMBRA_R+1.5);
 const mx=eclipseAt('total',.5);assert.ok(mx.distance+1<UMBRA_R,'whole disc in umbra');assert.equal(mx.synthetic,true);
 const pen=[...Array(101)].map((_,i)=>eclipseAt('penumbral',i/100));assert.ok(pen.every(e=>e.distance>=CONTACTS.U));
 const part=eclipseAt('partial',.5);assert.ok(part.distance<CONTACTS.U&&part.distance>CONTACTS.T);
 const st=[0,.1,.2,.3,.5].map(p=>eclipseAt('total',p).stage.key);assert.deepEqual(st.slice(0,1),['outside']);assert.ok(st.includes('penumbral')&&st.includes('partial'));
 assert.equal(eclipseAt('total',.5).stage.key,'maximum');
 for(const k of Object.keys(ECLIPSE_SCENARIOS))assert.match(ECLIPSE_SCENARIOS[k].label,/Simulation/);
});
test('A14 eclipse shading: outside the shadow pixel identical, totality uses the blood master, no NaN',()=>{
 const tex=noise(3),blood=noise(11),far={center:[20,0],umbra:UMBRA_R,penumbra:PENUMBRA_R};
 const o1=render({phaseAngle:0},tex,undefined,far,blood);
 let diff=0;for(let k=0;k<o1.length;k++)diff=Math.max(diff,Math.abs(o1[k]-tex[k]));assert.ok(diff<=1,'outside shadow ≤1 LSB (sRGB roundtrip) '+diff);
 const tot=eclipseAt('total',.5),o2=render({phaseAngle:0},tex,undefined,tot,blood);
 let corr=0,n=0,sb=0,so=0;for(let k=0;k<o2.length;k+=4)if(o2[k+3]){assert.ok(Number.isFinite(o2[k]));sb+=blood[k];so+=o2[k];n++;}
 assert.ok(so/n<sb/n,'totality darker than the blood master');assert.ok(so/n>10,'but not black');
});
test('A15 shadow terms monotonic and continuous across the umbra edge',()=>{
 const sh={center:[0,0],umbra:UMBRA_R,penumbra:PENUMBRA_R};let prevL=-1,prevU=2;
 for(let d=0;d<6;d+=.01){const [l,u]=shadowTerms(d,0,sh);assert.ok(l>=prevL-1e-12&&u<=prevU+1e-12);prevL=l;prevU=u;}
});
test('A16 bounded cache evicts, honours pins and disposes',()=>{
 const gone=[];const c=new LunarCache(100,3,(v,k)=>gone.push(k));c.set('a',1,40);c.set('b',2,40);c.pin('a');c.set('c',3,40);assert.ok(c.has('a')&&!c.has('b'));c.set('d',4,10);c.set('e',5,10);assert.ok(c.map.size<=3);assert.ok(gone.includes('b'));
});

test('A17 orientation rule: overview uniform, current/sky/WeatherRouter actual (owner decision 29.12.2026)',async()=>{
 const {lunarStateFor}=await import('../lunar-view.js');
 const card={_hass:{config:{latitude:53.6,longitude:10.0}}},t=Date.UTC(2026,2,26,16);
 const legend=[0,1,2,3,4,5,6,7].map(i=>lunarStateFor('canon:'+i,card,t));
 assert.ok(legend.every(s=>s.rotation===0),'legend uniform (north-up, northern hemisphere)');
 const now=lunarStateFor('now',card,t),sky=lunarStateFor('sky:60:w',card,t);
 assert.ok(Math.abs(now.rotation)>0.05,'current moon uses the parallactic angle');
 assert.equal(sky.rotation,now.rotation,'WeatherRouter view uses the same actual orientation');
 assert.ok(Math.abs(sky.fraction-.6)<1e-9&&sky.waxing===true,'WeatherRouter illumination is kept');
 const nowhere=lunarStateFor('sky:60:w',{},t);assert.equal(nowhere.rotation,0);assert.equal(nowhere.orientation,'celestial-north-up-fallback');
});
