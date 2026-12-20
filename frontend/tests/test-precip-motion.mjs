import test from 'node:test';import assert from 'node:assert/strict';
import {motionSummary,reliability} from '../precip-motion.js';
test('motion summary for the fachkarte (prepared, not wired)',()=>{
 const now=Date.parse('2026-12-21T20:00:00Z');
 const r=motionSummary({status:'available',motion:{status:'ok',from_compass:'SW',speed_km_h:34,correlation:.9},track:{status:'ok',begin_min:21,nearest_wet_km:12,peak:{rate_mm_h:4,arrival_min:35}}},now);
 assert.equal(r.direction,'aus Südwest · 34 km/h');assert.match(r.detail,/^Regen 12 km südwestlich · Ankunft ca\. \d\d:21$/);assert.equal(r.reliability,'hoch');
 assert.equal(motionSummary({status:'available',motion:{status:'not_assessable'}}).direction,'nicht bewertbar');
 assert.equal(motionSummary({status:'available',motion:{status:'ok',from_compass:'W',speed_km_h:20},track:{status:'ok',begin_min:null}}).arrival,'Kein Regen in Zugrichtung');
 assert.equal(reliability(150,.9),'gering');assert.equal(reliability(45,.9),'hoch');assert.equal(reliability(90,.9),'mittel');
});
