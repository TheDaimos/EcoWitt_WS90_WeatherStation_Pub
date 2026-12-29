/* Weather Station Premium · Lunar Engine Laboratory
   Christian Köhler, ursprünglicher Schöpfer und Projektgründer.

   Uses the shipped runtime engine (frontend/lunar-engine) unchanged. The comparison column shows the
   former V3.9.1 single images exactly the way V3.9.1 selected them (phase index round(8p) mod 8,
   eclipse key frames crossfaded). Prototypes from prototypes.js can replace the engine column.
   No timers run unless "Abspielen" is active; reduced motion stops autoplay. */
import {sharedLunarEngine,lunarGeometry,canonicalPhase,lightingFromState,eclipseAt,diskCoverage,DEFAULT_LOOK,DISC_FRACTION,LUNAR_ENGINE_VERSION,LUNAR_MASTERS}
 from '../../../frontend/lunar-engine/lunar-engine.js?v=3.9.2';
import {PROTOTYPES,prepare} from './prototypes.js';

const $=s=>document.querySelector(s),D=Math.PI/180,engine=sharedLunarEngine();
const asset=p=>globalThis.wspLabAsset?.(p)||new URL(p,import.meta.url).href;
const OLD='../../../artwork/originals/lunar-v3.9.1/legacy-runtime/high/';
const BLOOD=['blood-moon-01-partial-half','blood-moon-02-partial-crescent','blood-moon-03-total-early','blood-moon-04-total-bright','blood-moon-05-total-deep','blood-moon-06-total-late','blood-moon-07-egress-crescent','blood-moon-08-egress-half'];
const KEYS={total:[[0,'full'],[.07,'full'],[.17,1],[.25,2],[.33,3],[.42,4],[.5,5],[.58,4],[.66,6],[.74,7],[.82,8],[.92,'full'],[1,'full']],
 partial:[[0,'full'],[.12,'full'],[.3,1],[.44,2],[.56,2],[.7,1],[.88,'full'],[1,'full']],penumbral:[[0,'full'],[1,'full']]};
const PHASE_DISC=.803,BLOOD_DISC=.92;
const PHASE_NAMES=['Neumond','Zunehmende Sichel','Erstes Viertel','Zunehmender Mond','Vollmond','Abnehmender Mond','Letztes Viertel','Abnehmende Sichel'];

const state={mode:'phase',playing:false,look:{...DEFAULT_LOOK}};
let pending=false;
function draw(){if(pending)return;pending=true;requestAnimationFrame(()=>{pending=false;render().catch(e=>{$('#metrics').textContent='Fehler: '+e;});});}
const oldImages=new Map();
function oldImage(name){
 let r=oldImages.get(name);if(r)return r.ready?r.img:null;
 const img=new Image();r={img,ready:false};oldImages.set(name,r);img.onload=()=>{r.ready=true;draw();};img.src=asset(OLD+name+'.webp');return null;
}
$('#ver').textContent=`Engine ${LUNAR_ENGINE_VERSION} · Weather Station Premium 3.9.2 DEV`;

/* ---------- controls ---------- */
const lookKeys=['earthshine','night','terminator','surfaceLaw','glow','umbraEdge','umbraDim','umbraDepth'];
function syncLookInputs(){for(const k of lookKeys)$('#'+k).value=state.look[k];}
syncLookInputs();
const fmt={phase:v=>v+'°',chi:v=>v<0?'auto':v+'°',rot:v=>v+'°',eclP:v=>Math.round(v*100)+' %',dt:v=>(v>=0?'+':'')+v+' min',css:v=>v+' px',dist:v=>Math.round(v/1000)+'k km',speed:v=>v+'×'};
for(const el of document.querySelectorAll('aside input,aside select')){
 const out=el.parentElement.querySelector('output');
 const upd=()=>{if(out&&el.type==='range')out.textContent=(fmt[el.id]||(v=>(+v).toFixed(3)))(el.value);
  if(lookKeys.includes(el.id))state.look[el.id]=+el.value;draw();};
 el.addEventListener('input',upd);upd();
}
$('#resetLook').onclick=()=>{state.look={...DEFAULT_LOOK};syncLookInputs();document.querySelectorAll('aside input[type=range]').forEach(e=>e.dispatchEvent(new Event('input')));};
for(const b of document.querySelectorAll('[data-mode]'))b.onclick=()=>{state.mode=b.dataset.mode;document.querySelectorAll('[data-mode]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));draw();};
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
$('#motionNote').textContent=reduce.matches?'System wünscht reduzierte Bewegung: Animation startet nur auf ausdrücklichen Klick.':'Animation läuft nur, solange „Abspielen“ aktiv ist (kein Dauer-Loop).';
let raf=0,last=0;
$('#play').onclick=()=>{state.playing=!state.playing;$('#play').setAttribute('aria-pressed',String(state.playing));$('#play').textContent=state.playing?'❚❚ Pause':'▶ Abspielen';
 if(state.playing){last=performance.now();raf=requestAnimationFrame(tick);}else cancelAnimationFrame(raf);};
function tick(t){
 if(!state.playing)return;const dt=Math.min(.1,(t-last)/1000)*+$('#speed').value;last=t;
 if(state.mode==='eclipse'){const e=$('#eclP');e.value=(+e.value+dt*.06)%1;e.dispatchEvent(new Event('input'));}
 else if(state.mode==='now'){const e=$('#dt');let v=+e.value+dt*60;if(v>720)v=-720;e.value=v;e.dispatchEvent(new Event('input'));}
 else{const ph=$('#phase'),wx=$('#waxing');let v=+ph.value+(wx.checked?-1:1)*dt*24;if(v<0){v=0;wx.checked=false;}if(v>180){v=180;wx.checked=true;}ph.value=v;ph.dispatchEvent(new Event('input'));}
 raf=requestAnimationFrame(tick);
}
document.addEventListener('visibilitychange',()=>{if(document.hidden&&state.playing)$('#play').click();});

/* ---------- state ---------- */
function moonState(){
 const south=$('#hemi').value==='s';
 if(state.mode==='now'){
  const lat=parseFloat($('#lat').value),lon=parseFloat($('#lon').value),t=Date.now()+ +$('#dt').value*60000;
  const g=lunarGeometry(t,Number.isFinite(lat)?lat:undefined,Number.isFinite(lon)?lon:undefined);
  const s={...g,rotation:Number.isFinite(g.parallactic)?g.parallactic:(south?Math.PI:0)};
  return {s,label:`${new Date(t).toLocaleString('de-DE')} · ${(g.fraction*100).toFixed(1)} % · ${g.waxing?'zunehmend':'abnehmend'}`+(Number.isFinite(g.parallactic)?` · q ${(g.parallactic/D).toFixed(1)}° · Höhe ${g.altitude.toFixed(1)}°`:' · ohne Ort: Nord oben'),synodic:g.synodic};
 }
 if(state.mode==='eclipse'){
  const e=eclipseAt($('#eclType').value,+$('#eclP').value);
  return {s:{phaseAngle:0,rotation:south?Math.PI:0},eclipse:e,label:`${e.label} · ${e.stage.label} · Kernschatten-Größe ${Math.max(0,e.magnitude.umbral).toFixed(3)}`};
 }
 const i=+$('#phase').value*D,wax=$('#waxing').checked,chi=+$('#chi').value;
 const s={phaseAngle:i,waxing:wax,rotation:+$('#rot').value*D+(south?Math.PI:0)};if(chi>=0)s.brightLimbPA=chi*D;
 const L=lightingFromState(s),syn=wax?(Math.PI-i)/(2*Math.PI):.5+i/(2*Math.PI);
 return {s,synodic:syn,label:`Beleuchtet ${(L.fraction*100).toFixed(1)} % · χ ${(L.brightLimbPA/D).toFixed(0)}°`};
}

/* ---------- drawing ---------- */
const metrics={last:0};
function sizeCanvas(c,css){const dpr=+$('#dpr').value||devicePixelRatio||1,px=Math.round(css*dpr);if(c.width!==px){c.width=c.height=px;}c.style.width=css+'px';return dpr;}
async function render(){
 const {s,eclipse,label,synodic}=moonState();
 $('#cycle').hidden=state.mode!=='cycle';document.querySelector('.views').hidden=state.mode==='cycle';
 $('#sim').textContent=eclipse?'Synthetisches Szenario (Simulation) – keine realen Kontaktzeiten.':'';
 if(state.mode==='cycle')return renderCycle();
 const css=+$('#css').value,quality=$('#quality').value,scale=384400/+$('#dist').value;
 const nc=$('#newView'),dpr=sizeCanvas(nc,css),ctx=nc.getContext('2d');ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,css,css);
 const R=css*DISC_FRACTION/2*.92*scale,t0=performance.now(),proto=$('#proto').value;
 $('#protoLabel').textContent=proto==='engine'?'Engine':PROTOTYPES[proto].label;
 let ok=true;
 if(proto==='engine'){ok=engine.draw(ctx,css/2,css/2,R,s,{quality,dpr,look:state.look,eclipse:eclipse||null});if(!ok)engine.tileAsync(s,{css:2*R/DISC_FRACTION,quality,dpr,look:state.look,eclipse}).then(draw);}
 else{
  const N=Math.min(1254,Math.ceil(2*R/DISC_FRACTION*dpr)),tier=N<=768?'normal':N<=1024?'high':'extra';
  const inp=await prepare(tier,N),c=PROTOTYPES[proto].render(inp,s,eclipse||null,state.look);
  if(c){const L=lightingFromState(s),S=2*R/DISC_FRACTION,sd=LUNAR_MASTERS.silverDisc;ctx.save();ctx.translate(css/2,css/2);ctx.rotate(L.rotation||0);ctx.drawImage(c,-sd.cx*S,-sd.cy*S,S,S);ctx.restore();}
  else{ctx.fillStyle='#889';ctx.fillText('WebGL nicht verfügbar',10,20);}
 }
 metrics.last=performance.now()-t0;
 $('#newCap').textContent=label;
 // former artwork
 $('#oldFig').hidden=!$('#showOld').checked;
 if($('#showOld').checked){
  const oc=$('#oldView');sizeCanvas(oc,css);const o=oc.getContext('2d');o.setTransform(dpr,0,0,dpr,0,0);o.clearRect(0,0,css,css);
  if(eclipse){
   const K=KEYS[$('#eclType').value],p=+$('#eclP').value;let a=K[0],b=K.at(-1);for(let i=1;i<K.length;i++)if(p<=K[i][0]){a=K[i-1];b=K[i];break;}
   const t=Math.max(0,Math.min(1,(p-a[0])/Math.max(1e-6,b[0]-a[0])));
   for(const [f,al] of [[a[1],1-t],[b[1],t]]){if(al<=.003)continue;const im=oldImage(f==='full'?'moon-4':'blood-moon/'+BLOOD[f-1]);if(!im)continue;
    const S=2*R/(f==='full'?PHASE_DISC:BLOOD_DISC);o.globalAlpha=al;o.drawImage(im,css/2-S/2,css/2-S/2,S,S);}
   o.globalAlpha=1;$('#oldCap').textContent=`Schlüsselbilder ${a[1]} → ${b[1]} (Überblendung ${Math.round(t*100)} %)`;
  }else{
   const idx=((Math.round((synodic??.5)*8)%8)+8)%8,im=oldImage('moon-'+idx);
   if(im){const S=2*R/PHASE_DISC;o.drawImage(im,css/2-S/2,css/2-S/2,S,S);}
   $('#oldCap').textContent=`moon-${idx} · ${PHASE_NAMES[idx]} (feste Stufe, keine Drehung)`;
  }
 }
 showMetrics(eclipse);
}
function renderCycle(){
 const box=$('#cycle');const south=$('#hemi').value==='s';
 if(!box.childElementCount){for(let i=0;i<8;i++){const f=document.createElement('figure');f.innerHTML=`<canvas width="240" height="240"></canvas><figcaption>${PHASE_NAMES[i]}</figcaption>`;box.append(f);}}
 [...box.querySelectorAll('canvas')].forEach((c,i)=>{const dpr=sizeCanvas(c,120),x=c.getContext('2d');x.setTransform(dpr,0,0,dpr,0,0);x.clearRect(0,0,120,120);
  const s=canonicalPhase(i,south?'s':'n');if(!engine.draw(x,60,60,52,s,{quality:$('#quality').value,dpr,look:state.look}))engine.tileAsync(s,{css:104/DISC_FRACTION,dpr}).then(draw);});
 showMetrics();
}
function showMetrics(eclipse){
 const st=engine.stats(),cov=eclipse?diskCoverage(eclipse):null;
 $('#metrics').textContent=[
  `letzter Frame     ${metrics.last.toFixed(2)} ms (${$('#proto').value})`,
  `Render Median/P90 ${st.render_ms.median} / ${st.render_ms.p90} ms (${st.render_ms.samples} Kacheln)`,
  `Kachel-Cache      ${st.tiles.entries} · ${(st.tiles.bytes/1048576).toFixed(1)} MB`,
  `Master geladen    ${st.assets.masters.entries} · Dekodierung ${st.assets.decodeMs} ms`,
  `Texturen          ${st.assets.textures.entries} · ${(st.assets.textures.bytes/1048576).toFixed(1)} MB`,
  `Object-URLs       ${st.urls.entries}`,
  cov?`Kernschatten      ${(cov.umbral*100).toFixed(1)} % · Sonnenlicht ${(cov.sunlit*100).toFixed(1)} %`:'',
  `Masterquelle      Silber ${LUNAR_MASTERS.tiers.high.silver.px}px · Blut ${LUNAR_MASTERS.tiers.high.blood.px}px (Stufe Hoch)`
 ].filter(Boolean).join('\n');
}
engine.onReady(draw);
addEventListener('resize',draw);
draw();
window.lunarLab={engine,state,render};
