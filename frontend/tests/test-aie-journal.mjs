import assert from 'node:assert/strict';
import {journalSegments} from '../aie.js';
const base=Date.parse('2026-12-03T00:00:00Z'),row=(state,h)=>({state,last_changed:new Date(base+h*3600000).toISOString()});
const s=journalSegments([row('night',-2),row('night',1),row('fog_possible',2),row('fog_possible',3),row('unavailable',4),row('dew_possible',5)],base,base+6*3600000);
assert.equal(s.length,4);assert.equal(s[0].t,base);assert.equal(s[0].end,base+2*3600000);assert.equal(s[2].k,'unavailable');assert.equal(s[3].end,base+6*3600000);
assert.equal(journalSegments([row('night',2)],base,base+6*3600000)[0].t,base+2*3600000);
assert.deepEqual(journalSegments([],base,base+3600000),[]);console.log('AIE journal: coalescing, boundary clipping and missing initial data passed');
