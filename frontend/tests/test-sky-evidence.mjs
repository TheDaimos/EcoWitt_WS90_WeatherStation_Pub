import assert from 'node:assert/strict';
import {skyInterpretation} from '../sky-evidence.js';
for(const state of ['unknown','unavailable','disabled']){
 const sky=skyInterpretation({state,communication:'offline',hasAstronomy:true,atmosphere:'night'});
 assert.equal(sky.source,'astronomy');assert.equal(sky.assessed,false);
 assert.match(sky.note,/astronomisch.*Bewölkung unbekannt/);assert.match(sky.reason,/Lebenszeichen/);
}
const online=skyInterpretation({state:'fog_possible',communication:'online',hasAstronomy:true,atmosphere:'fog'});
assert.equal(online.assessed,true);assert.equal(online.note,'');assert.match(online.reason,/keine Bewölkung/);
assert.equal(skyInterpretation({state:'dew_possible',communication:'eingeschraenkt'}).assessed,true);
assert.equal(skyInterpretation({state:'unknown',communication:'online',hasAstronomy:true,atmosphere:'twilight'}).assessed,false);
assert.equal(skyInterpretation({hasAstronomy:false}).source,'unavailable');
assert.equal(skyInterpretation({state:'unknown',communication:'offline',hasAstronomy:true,atmosphere:'daylight'}).note,'');
console.log('PASS: astronomical night illustration is never a clear-weather confirmation; missing AIE/heartbeat separated from saved values and valid meteorological indications.');
