// Fireworks Simulation Engine · CPU cost per 60-Hz frame (2 physics steps + draw-list build), node, no GPU. Run: node labs/fireworks/tests/perf.mjs
import {Sim} from '../engine/engine.js';
import {camera,build,DrawList} from '../engine/render-common.js';
for(const q of [3,1]){const s=new Sim({seed:42,opts:{quality:q}});s.programme(process.argv[2]||'grand');const L=new DrawList(),cam=camera(1920,1080);
for(const [a,b] of (process.argv[2]==='mega'?[[0,24],[24,39],[39,55]]:[[0,30],[30,70],[70,86]])){s.advance(a-s.t);const st=[],bt=[];let peak=0,segs=0;
 while(s.t<b){let t0=performance.now();s.stepOnce();s.stepOnce();const t1=performance.now();build(s.P,s.t,cam,s.opts,s.fx.lights,L);const t2=performance.now();st.push(t1-t0);bt.push(t2-t1);peak=Math.max(peak,s.P.alive);segs=Math.max(segs,L.ns);}
 const p=(x,f)=>{x.sort((m,n)=>m-n);return x[Math.floor(x.length*f)].toFixed(2)};
 console.log(`Q${q} ${a}-${b}s  physics/frame p50 ${p(st,.5)} p95 ${p(st,.95)} ms | build p50 ${p(bt,.5)} p95 ${p(bt,.95)} ms | peak ${peak} segs ${segs}`);}}
