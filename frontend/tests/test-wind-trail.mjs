import test from 'node:test';import assert from 'node:assert/strict';
import {WindTrail} from '../compass.js';
const M=60000;
test('arc spans the central 80 % of the last 10 minutes, time-weighted',()=>{
 const t=new WindTrail(),now=100*M;
 t.dir=[[now-14*M,260],[now-9*M,330],[now-8*M,250],[now-7*M,315]];t.spd=[[now-20*M,8]];
 const sp=t.spread(now);assert.ok(sp);
 const lo=sp.center-sp.half,hi=sp.center+sp.half;assert.ok(lo<=250.5&&hi>=314.5,JSON.stringify(sp));assert.ok(hi<330,JSON.stringify(sp));/* 330° nur 1 min → außerhalb der 80 % */
});
test('steady direction for a long time gives a narrow arc around it, not an old one',()=>{
 const t=new WindTrail(),now=100*M;
 t.dir=[[now-40*M,260],[now-30*M,315]];t.spd=[[now-60*M,9]];
 const sp=t.spread(now);assert.equal(Math.round(sp.center),315);assert.equal(sp.half,0);
});
test('calm periods are ignored and pruning keeps the value still in effect',()=>{
 const t=new WindTrail(),now=100*M;
 t.dir=[[now-70*M,90],[now-10*M,180]];t.spd=[[now-70*M,0.5],[now-10*M,5]];
 t._prune(now);assert.equal(t.dir[0][1],90);
 assert.equal(Math.round(t.spread(now).center),180);
});
