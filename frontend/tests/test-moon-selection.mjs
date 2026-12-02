import assert from 'node:assert/strict';
import {MOON_STATES,moonSelection,moonHalo} from '../astronomy.js';
const id='sensor.custom_phase', calc={phase:.25,fraction:.5};
const config={enabled:true,calculated:true,moon_integration:true,moon_entity:id};
for(const [i,state] of MOON_STATES.entries()){
 const s=moonSelection(config,{[id]:{state}},calc);
 assert.equal(s.index,i);assert.equal(s.source,'integration');assert.equal(s.fraction,.5);
}
for(const state of ['unavailable','unknown','not_a_phase',undefined]){
 assert.equal(moonSelection(config,{[id]:{state}},calc).source,'fallback');
 assert.equal(moonSelection({...config,calculated:false},{[id]:{state}},calc).index,-1);
}
assert.equal(moonSelection({...config,moon_integration:false},{[id]:{state:'full_moon'}},calc).index,2);
assert.equal(moonSelection({...config,calculated:false,moon_integration:false},{[id]:{state:'full_moon'}},calc).source,'disabled');
assert.equal(moonSelection({...config,enabled:false},{[id]:{state:'full_moon'}},calc).source,'disabled');
assert.equal(moonSelection(false,{},calc).source,'disabled');
assert.equal(moonSelection(true,{},calc).source,'calculated');
assert.equal(moonSelection(undefined,{},calc).index,2);
assert.equal(moonSelection(config,{[id]:{state:'full_moon'}},null).index,4);
assert.equal(moonSelection(config,{[id]:{state:'full_moon'}},null).fraction,null);
assert.equal(moonSelection(config,{},null).source,'unavailable');
const h=(index,fraction,opts)=>moonHalo({index,fraction},opts);
assert.equal(h(0,.1,config),0);assert.equal(h(4,.98,config),.7);
assert.equal(h(2,.5,config),.35);assert(h(1,.1,config)<h(2,.5,config));assert(h(3,.8,config)>h(2,.5,config));
assert.equal(h(4,1,{moon_halo:{enabled:false}}),0);assert.equal(h(4,1,{moon_halo:{intensity:3}}),1);
assert.equal(h(4,1,{moon_halo:{intensity:-1}}),0);assert.equal(h(2,null,config),.35);assert.equal(h(-1,null,config),0);
console.log('Moon source selection: all canonical states, fallbacks, disabled states, legacy configs, absent location and continuous halo bounds passed');
