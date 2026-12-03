import assert from 'node:assert/strict';
import {solarEvidence} from '../diagnostics.js';
import {skySVG} from '../astronomy.js';
const t=Date.parse('2026-12-03T11:00:00Z'), step=(p,l,v,dt=0,explicit,config={},unit='lx')=>solarEvidence(config,p,l,unit,v,t+dt,explicit);
assert.equal(step(null,9999,3).mode,'hidden');
let s=step(null,10000,3);assert.equal(s.mode,'bright');
s=step(s,8000,3.01,60000);assert.equal(s.mode,'bright');
s=step(s,8000,3.025,300000);assert.equal(s.mode,'likely');
assert.equal(step(s,5000,3.03,320000).mode,'likely');
assert.equal(step(s,4999,3.04,330000).mode,'hidden');
assert.equal(step(null,9000,3.2).mode,'hidden');
assert.equal(step(null,NaN,3.2).mode,'hidden');
assert.equal(step(null,24000,NaN).mode,'bright');
assert.equal(step(null,24000,3.2,0,'on').mode,'confirmed');
assert.equal(step(s,24000,3.5,300000,'off').mode,'bright');
assert.equal(step(null,24000,3,0,'on',{solar_indicator:false}).mode,'hidden');
assert.equal(step(null,500,3,0,undefined,{},'W/m²').mode,'hidden');
assert.equal(step(null,200,3,0,undefined,{solar_lux_on:200,solar_lux_off:100}).mode,'bright');
assert.equal(step(s,NaN,3.1,310000).bright,false);
assert.equal(step(null,20000,3.2).rising,false);
for(const lat of [-90,-70,0,52.5,90])for(const date of ['2026-06-21T12:00:00Z','2026-12-03T12:00:00Z']){
 const n=Date.parse(date),args=[n,lat,10,n-43200000,n+43200000,'UTC',640,'',true,true];
 const master=skySVG(...args),one=skySVG(...args,true);
 assert(master.includes('viewBox="0 0 640 220"'));assert(master.includes('offset=".09"'));assert(one.includes('offset="0.15" stop-color="white" stop-opacity="1"'));assert(one.includes('offset="0.85" stop-color="white" stop-opacity="1"'));
 assert(!one.includes('NaN'));assert(one.indexOf('</g><path d="M')<one.indexOf('fill="url(#sundisc)"'));
 const [,top,w,h]=one.match(/viewBox="0 (-?[\d.]+) ([\d.]+) ([\d.]+)"/).map(Number);assert.equal(w,640);assert(h>0&&h<260);assert(top<102&&top+h>102);
}
console.log('Solar hysteresis, trend, explicit states, units, missing data and astronomy crop/fade (10 latitude/season pairs): PASS');
