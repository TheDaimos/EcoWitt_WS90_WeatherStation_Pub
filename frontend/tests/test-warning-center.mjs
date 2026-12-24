import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {assessSpatial,warningPeriod} from '../warning-assessment.js';
import {normalizeCenter,centerItems,detailMarkup} from '../warning-center.js';
const cases=JSON.parse(readFileSync(new URL('../../tests/fixtures/warning-assessment.json',import.meta.url)));
for(const c of cases)test(c.name,()=>assert.equal(assessSpatial(c.s).complete,c.complete));
test('upcoming / active / expired / cancelled are distinct',()=>{
 const now=Date.parse('2026-12-24T12:00Z');assert.equal(warningPeriod({onset:'2026-12-24T13:00Z'},now),'upcoming');
 assert.equal(warningPeriod({onset:'2026-12-24T11:00Z',expires:'2026-12-24T14:00Z'},now),'active');
 assert.equal(warningPeriod({expires:'2026-12-24T10:00Z'},now),'expired');assert.equal(warningPeriod({period:'cancelled'},now),'cancelled');
});
test('actual original text, explicit official level, nonoverlapping scope and history',()=>{
 const ev={id:'dwd:a',status:'actual',message_type:'alert',source_semantics:'warning_authority',headline:'<script>original</script>',event:'GLÄTTE',onset:'2026-12-24T11:00Z',expires:'2026-12-24T14:00Z',relevance:'local',description:'Original\n'+('lang '.repeat(4000)),instruction:'Originalempfehlung',severity:'extreme'};
 const raw={schema:'weather_router.consumer.warning_center.v1',contract_version:1,provider_id:'dwd',status:'available',events:[ev,{...ev,id:'dwd:b',relevance:'regional',official_warning_level:2,official_level_basis:'CAP-DWD-2.1.14/AREA_COLOR'}],history:[{...ev,id:'dwd:old',period:'cancelled'}]};
 const n=normalizeCenter(raw,Date.parse('2026-12-24T12:00Z'));assert.equal(n.items[0].level,null);assert.equal(n.items[1].level,2);assert.equal(n.items[0].description,ev.description);
 const f={scope:'local',period:'current',level:'all',event:'all'};assert.equal(centerItems(n,{},f,Date.parse('2026-12-24T12:00Z')).length,1);
 const detail=detailMarkup(n.items[0],x=>x);assert.ok(detail.includes('&lt;script&gt;original&lt;/script&gt;'));assert.ok(!detail.includes('<script>'));assert.ok(detail.includes('Warnstufe nicht angegeben'));assert.ok(detail.includes('Originalempfehlung'));
 assert.equal(n.history[0].period,'cancelled');
});
