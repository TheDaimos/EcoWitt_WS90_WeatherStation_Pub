// Compare the actual carousel integrator with the proposed elapsed-time cap.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import crypto from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const base=path.dirname(fileURLToPath(import.meta.url)),repo=path.join(base,'repo');
const head=execFileSync('git',['show','HEAD:frontend/aie.js'],{cwd:repo,encoding:'utf8'});
const extract=s=>s.slice(s.indexOf('function carouselSpring('),s.indexOf('function rotateWeather('));
const previous=extract(head),disk=extract(fs.readFileSync(path.join(repo,'frontend/aie.js'),'utf8'));
const old='Math.min(.25,Math.max(.001,(ts-last)/1000))',next='Math.min(1,Math.max(.001,(ts-last)/1000))';
if(!previous.includes(old))throw Error('Missing original cap');
const proposed=disk.includes(old)?disk.replace(old,next):disk;
if(!proposed.includes(next))throw Error('Missing proposed cap');
function simulate(source,fps,reduce,target){
 const queue=[],trace=[];let id=0;
 const el={_spring:null,_free:true,_dragging:false,_target:target,_phi:0,_vel:0,_geo:{R0:0}},c={_aieRotation:0};
 const context=vm.createContext({carReduce:()=>reduce,requestAnimationFrame:fn=>{queue.push(fn);return ++id},carouselPaint:()=>{},carouselExit:(_c,e)=>{e._free=false;e._geo=null},el,c});
 vm.runInContext(source+'\ncarouselSpring(c,el);',context);
 for(let frame=0;frame<fps*10&&queue.length;frame++){
  const ts=frame*1000/fps;queue.shift()(ts);trace.push({ts,phi:el._phi,velocity:el._vel,free:el._free,rotation:c._aieRotation});
 }
 return {trace,settled:!el._free,settled_ms:trace.at(-1)?.ts};
}
const normal=[];
for(const fps of [4,15,30,60,120,240])for(const reduce of [false,true])for(const target of [-2,-1,1,2]){
 const a=simulate(previous,fps,reduce,target),b=simulate(proposed,fps,reduce,target);
 const equal=JSON.stringify(a)===JSON.stringify(b);if(!equal||!a.settled)throw Error('Normal-frame mismatch '+JSON.stringify({fps,reduce,target}));
 normal.push({fps,reduce,target,bit_identical:true,settled_ms:b.settled_ms});
}
const slow=[];
for(const fps of [2,1.5,1])for(const reduce of [false,true])for(const target of [-1,1]){
 const a=simulate(previous,fps,reduce,target),b=simulate(proposed,fps,reduce,target);
 if(!a.settled||!b.settled||b.settled_ms>a.settled_ms||b.trace.some(x=>!Number.isFinite(x.phi)||!Number.isFinite(x.velocity)))throw Error('Slow-frame mismatch');
 slow.push({fps,reduce,target,previous_ms:a.settled_ms,proposed_ms:b.settled_ms});
}
const hash=s=>crypto.createHash('sha256').update(s).digest('hex');
const result={source:'actual carouselSpring from HEAD and candidate file',proposal_applied_to_disk:disk.includes(next),previous_function_sha256:hash(previous),proposed_function_sha256:hash(proposed),normal_cases:normal.length,normal_bit_identical:true,normal,slow};
fs.writeFileSync(path.join(base,'evidence/spring-model-comparison.json'),JSON.stringify(result,null,2)+'\n');
console.log('PASS',normal.length,'normal-frame cases bit-identical;',slow.length,'slow-frame cases stable');
