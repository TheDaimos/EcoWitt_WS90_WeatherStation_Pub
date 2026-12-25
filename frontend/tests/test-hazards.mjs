import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {assessHazards,warningHazard,gustClass,hazardsMarkup} from '../hazards.js';
const cases=JSON.parse(readFileSync(new URL('../../tests/fixtures/hazard-cases.json',import.meta.url)));
for(const c of cases)test('hazards: '+c.name,()=>{const r=assessHazards(c.in);assert.deepEqual(r.map(h=>h.id),c.ids);assert.deepEqual(r.map(h=>h.source),c.sources);});
test('official DWD warnings map to hazards and win as source',()=>{
 assert.equal(warningHazard({event:'GLATTEIS'}),'black_ice');assert.equal(warningHazard({event:'ORKANARTIGE BÖEN'}),'orkanartig');
 assert.equal(warningHazard({event:'SCHWERE STURMBÖEN'}),'schwere_sturmboeen');assert.equal(warningHazard({event:'STURMBÖEN'}),'sturmboeen');
 assert.equal(warningHazard({event:'GLÄTTE'}),'ice');assert.equal(warningHazard({event:'LEICHTER SCHNEEFALL'}),'snow');assert.equal(warningHazard({event:'FROST'}),'frost');
 const r=assessHazards({road:{level:'possible',kind:'black_ice'},warnings:[{event:'GLATTEIS',headline:'Amtliche WARNUNG vor GLATTEIS',period:'active'},{event:'FROST',period:'expired'}]});
 assert.deepEqual(r.map(h=>[h.id,h.source]),[['black_ice','warning']]);
 assert.equal(gustClass(64.9),'windboeen');assert.equal(gustClass(65),'sturmboeen');assert.equal(gustClass(null),null);
 assert.equal(hazardsMarkup([]),'');assert.match(hazardsMarkup(r),/Blitzeis \/ Glatteis/);
});
import {updateHazardMessages} from '../dwd-messages.js';
test('hazard messages only when a relevant hazard newly appears',()=>{
 const c={};const l1=assessHazards({gust:70});
 assert.equal(updateHazardMessages(c,l1).length,0);                 // first look: baseline, no flood
 const l2=assessHazards({gust:70,road:{level:'possible',kind:'black_ice'}});
 const m=updateHazardMessages(c,l2);assert.equal(m.length,1);assert.equal(m[0].title,'Blitzeis / Glatteis · Möglich');
 assert.equal(updateHazardMessages(c,l2).length,0);
 assert.equal(updateHazardMessages(c,assessHazards({gust:55})).length,0); // Windböen below message rank
});
import {forecastHazards} from '../hazards.js';
const fcases=JSON.parse(readFileSync(new URL('../../tests/fixtures/forecast-hazard-cases.json',import.meta.url)));
for(const c of fcases)test('forecast hazards: '+c.name,()=>{const i=c.in;const r=forecastHazards({gusts:i.gusts||[],codes:i.codes||[],temps:i.temps||[],precip:i.precip||[],now:i.now});
 assert.deepEqual(r.map(h=>h.id),c.ids);assert.deepEqual(r.map(h=>h.t),c.t);});
test('forecast hazards enter the priority list as forecast',()=>{
 const r=assessHazards({gust:30,forecast:[{id:'sturmboeen',t:0,detail:'Sturmböen bis 76 km/h ab 21:00 (DWD MOSMIX)'}]});
 assert.deepEqual(r.map(h=>[h.id,h.source]),[['sturmboeen','forecast']]);
 assert.deepEqual(assessHazards({gust:70,forecast:[{id:'sturmboeen',t:0,detail:''}]}).map(h=>h.source),['measured']);
});
const wcases=JSON.parse(readFileSync(new URL('../../tests/fixtures/warning-hazard-cases.json',import.meta.url)));
for(const c of wcases)test('warning mapping: '+JSON.stringify(c.in),()=>assert.equal(warningHazard(c.in),c.id));
import {floodWarnings,uvHazard} from '../hazards.js';
test('flood feed (LHP/NINA) and UV maximum become hazards',()=>{
 const raw={status:'ready',resource:{type:'hazard_feed',payload:{spatial_filter:{mode:'point'},events:[{headline:'Hochwasserinformation Weser',hazard_type:'flood',onset:'2000-01-01T00:00:00Z',expires:'2999-01-01T00:00:00Z'},{headline:'alt',expires:'2000-01-01T00:00:00Z'}]}}};
 const w=floodWarnings(raw);assert.deepEqual(w.map(x=>x.period),['active','expired']);
 assert.deepEqual(floodWarnings({...raw,resource:{...raw.resource,payload:{...raw.resource.payload,spatial_filter:{mode:'bbox'}}}}),[]);
 assert.deepEqual(assessHazards({warnings:w}).map(h=>[h.id,h.source]),[['flood','warning']]);
 assert.equal(uvHazard(7.9),null);assert.match(uvHazard(11.2).detail,/extrem/);
});
import {pollenHazard} from '../hazards.js';
test('pollen thresholds same as integration',()=>{assert.equal(pollenHazard({'pollen.birch':49}),null);
 assert.equal(pollenHazard({'pollen.birch':120,'pollen.ragweed':25,'pollen.grass':null}).detail,'Birke 120 Körner/m³ · Ambrosia 25 Körner/m³ (CAMS-Modell)');});
