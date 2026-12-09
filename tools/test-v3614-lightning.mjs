// V3.6.14: step-4 thunderstorm status of the setup wizard (Blitzortung V1.9.0, real DEV case: counter 0, distance/azimuth unknown).
import assert from 'node:assert/strict';
const storage=new Map();globalThis.localStorage={getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)};
const {SOURCE_SPECS}=await import('../frontend/configuration-model.js');
const {lightningCapability,capabilities}=await import('../frontend/configuration-center.js');
const P='sensor.gewitterradar_lightning_';
const sources=Object.fromEntries(Object.keys(SOURCE_SPECS).map(k=>[k,{mode:'disabled',entity:''}]));
for(const r of ['distance','counter','azimuth'])sources['lightning_'+r]={mode:'entity',entity:P+r};
const v={schema:1,sources,helpers:{},parameters:{},lightning:{enabled:true,radius_km:25,timeout_minutes:20}};
const states={[P+'counter']:{state:'0',attributes:{unit_of_measurement:'↯',state_class:'total_increasing'}},[P+'distance']:{state:'unknown',attributes:{unit_of_measurement:'km'}},[P+'azimuth']:{state:'unknown',attributes:{unit_of_measurement:'°'}}};
const c={_rawHass:{states},_hass:{states}};
const cap=()=>lightningCapability(c,v);
// 1 full assignment, counter 0, distance/azimuth unknown -> ready and waiting (was: "Keine bestätigbaren Ereignisdaten / deaktiviert")
assert.deepEqual([cap().state,cap().available,cap().text],['waiting',true,'Bereit – wartet auf Blitzdaten']);
assert.equal(capabilities(c,v).find(x=>x.label==='Gewitter').text,'Bereit – wartet auf Blitzdaten');
// 2 first strike arrives: re-evaluated from the live states, no new setup
states[P+'counter'].state='1';states[P+'distance'].state='12.4';states[P+'azimuth'].state='215';
assert.deepEqual([cap().state,cap().text],['ready','Bereit · Blitzdaten vorhanden']);
// 5 back to unknown after the event
states[P+'distance'].state='unknown';assert.equal(cap().state,'waiting');
// 6 outage and recovery; missing entity reported apart
states[P+'counter'].state='unavailable';assert.equal(cap().state,'unavailable');assert.match(cap().text,/vorübergehend nicht verfügbar: Blitzzähler/);
states[P+'counter'].state='1';assert.equal(cap().state,'waiting');
const keep=states[P+'distance'];delete states[P+'distance'];assert.equal(cap().state,'missing');assert.match(cap().text,/Entität fehlt in HA: Blitzentfernung/);states[P+'distance']=keep;
// 7 operator disabled: assignment kept, clearly "not activated", not "no data"
v.lightning.enabled=false;assert.deepEqual([cap().state,cap().text],['disabled','Zugeordnet · Gewittererkennung nicht aktiviert']);v.lightning.enabled=true;
// unassigned role
v.sources.lightning_counter={mode:'disabled',entity:''};assert.equal(cap().state,'unassigned');v.sources.lightning_counter={mode:'entity',entity:P+'counter'};
// 10 invalid distance while the counter rises: invalid data, never treated as 0 km / ready
states[P+'distance'].state='abc';assert.equal(cap().state,'invalid');states[P+'distance'].state='unknown';
// 9 a differing location (renamed IDs) behaves the same
for(const r of ['distance','counter','azimuth']){v.sources['lightning_'+r]={mode:'entity',entity:'sensor.zz_site_'+r};states['sensor.zz_site_'+r]={...states[P+r]};}
assert.equal(cap().state,'waiting');
// radius / delay untouched by the evaluation
assert.deepEqual(v.lightning,{enabled:true,radius_km:25,timeout_minutes:20});
console.log('PASS V3.6.14 lightning step-4 status: 14 checks');
