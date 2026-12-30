// DWD-003 R1 · Glättebewertung mit den gemeinsamen Fällen (auch für die Python-Sensoren).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {assessRoad} from '../dwd-road.js';
const cases=JSON.parse(readFileSync(new URL('../../tests/fixtures/dwd-road-cases.json',import.meta.url)));
for(const c of cases)test(c.name,()=>{const r=assessRoad(c.in);assert.equal(r.level,c.level);assert.equal(r.kind,c.kind);if(c.road_condition)assert.equal(r.road_condition,c.road_condition);if(c.road_condition_source)assert.equal(r.road_condition_source,c.road_condition_source);assert.equal(r.slippery_possible,c.level!=='none');assert.ok(r.label);});

// R2 · Straßenmeldungen: Eingänge aus dem Straßenwetter-Abruf, Meldung nur bei Wechsel.
import {roadInputs,updateRoad,messageSnapshot,currentRoad} from '../dwd-messages.js';
test('road inputs from snapshot rows and local station',()=>{
 const now=Date.parse('2026-12-19T06:00:00Z');
 const snap={rows:[{id:'weather.observation.road_surface_condition',status:'ready',value:2,data_time:'2026-12-19T05:50:00Z',station:'10147',distance_km:7.6},
  {id:'weather.observation.road_surface_temperature',status:'ready',value:0.3,data_time:'2026-12-19T05:50:00Z'},
  {id:'weather.point.road_surface_condition',status:'ready',value:6,valid_at:'2026-12-19T08:00:00Z',data_time:'2026-12-19T03:00:00Z'},
  {id:'weather.point.road_surface_temperature',status:'error'}]};
 const st={temperature:{state:'1.2'},dew_point:{state:'0.8'},rain_rate:{state:'0'},rain_detected:{state:'off'}};
 const i=roadInputs({_state:k=>st[k]},snap,now);
 assert.deepEqual(i.obs,{condition:2,temperature:0.3,age_min:10,station:'10147',distance_km:7.6});
 assert.equal(i.forecast.condition,6);assert.equal(i.forecast.hours_ahead,2);assert.equal(i.forecast.temperature,null);
 assert.deepEqual(i.local,{temperature:1.2,dew_point:0.8,rain_rate:0,wet:false,rain:false,wet_sensor:false,flags:[],note:null}); // 3.9.8: rain/wet_sensor ergänztassert.equal(i.max_station_km,30);
});
test('road messages only on level/kind change; first "none" is silent',()=>{
 const c={};const a=(level,kind,label)=>({level,kind,label,evidence:['x'],station:'10147',distance_km:7.6});
 assert.equal(updateRoad(c,a('none',null,'Keine'),{now:1}),null);
 assert.equal(updateRoad(c,a('possible','freezing_wet','Überfrierende Nässe möglich'),{now:2}).kind,'assessment');
 assert.equal(updateRoad(c,a('possible','freezing_wet','Überfrierende Nässe möglich'),{now:3}),null);
 const m=updateRoad(c,a('measured','ice','Eisglätte gemessen'),{now:4});assert.equal(m.kind,'observation');assert.equal(m.type,'road');assert.match(m.detail,/Messstelle 10147 \(8 km\)/);
 assert.equal(updateRoad(c,a('none',null,'Keine'),{now:5}).event,'road_clear');
 assert.equal(messageSnapshot(c,6).messages.length,3);assert.equal(currentRoad(c).level,'none');
});
import {roadAssessment} from '../dwd-messages.js';
test('without road observation and forecast "none" is no statement',()=>{
 const road={snapshot:()=>({rows:[]}),assess:assessRoad};
 assert.equal(roadAssessment({_state:()=>undefined},road),null);
 const st={temperature:{state:'-0.5'},dew_point:{state:'-1'},rain_rate:{state:'0.6'}};
 assert.equal(roadAssessment({_state:k=>st[k]},road).kind,'black_ice');
});
import {localEvidence} from '../dwd-road.js';
const evCases=JSON.parse(readFileSync(new URL('../../tests/fixtures/local-evidence-cases.json',import.meta.url)));
for(const c of evCases)test('local evidence: '+c.name,()=>{const i=c.in;const r=localEvidence({flags:i.flags,messwerte:i.messwerte,sensorWet:i.sensor_wet,rainRate:i.rain_rate});for(const k of ['wet','rain','drizzle','saturated','note'])assert.equal(r[k],c[k],k);});
for(const c of cases.filter(x=>x.label))test('label '+c.name,()=>assert.equal(assessRoad(c.in).label,c.label));
test('road inputs: drizzle and 99 % humidity from the AIE are never dry',()=>{
 const hass={states:{'sensor.wetterstation_wetterzustand':{state:'cloudy',attributes:{nebenzustaende:[],messwerte:{humidity:99,dew_delta:0.3}}},'sensor.wetterstation_aie_bewertung':{state:'aktiv',attributes:{zustaende:['drizzle_possible','light_rain']}}}};
 const i=roadInputs({_state:()=>null,_hass:hass},{rows:[{id:'weather.observation.road_surface_condition',status:'ready',value:0,data_time:new Date(Date.now()-600000).toISOString(),station:'X',distance_km:5}]});
 assert.equal(i.local.wet,true);assert.equal(i.local.note,'am Standort Nieselregen');
 const a=assessRoad(i);assert.equal(a.road_condition,'Nass');assert.equal(a.road_condition_source,'local');assert.equal(a.label,'Keine Glätte · am Standort Nieselregen'); // 3.9.8 (Freigabe 30.12.): bestätigter Regen am Standort → Nass, vorher 'Trocken'
 const p=roadInputs({_state:()=>null,_hass:{states:{'sensor.wetterstation_aie_bewertung':{state:'aktiv',attributes:{zustaende:['drizzle_possible']}}}}},{rows:[{id:'weather.observation.road_surface_condition',status:'ready',value:0,data_time:new Date(Date.now()-600000).toISOString(),station:'X',distance_km:5}]});
 assert.equal(assessRoad(p).road_condition,'Trocken'); // nur „möglich“ setzt nicht auf nass
});

// 3.9.8 · mehrere Straßenmessstellen (gleiche Fälle wie Python)
import {combineRoadStations} from '../dwd-road.js';
const ring=JSON.parse(readFileSync(new URL('../../tests/fixtures/dwd-road-ring-cases.json',import.meta.url)));
for(const c of ring.cases)test('3.9.8 ring: '+c.name,()=>{const r=combineRoadStations(c.stations,{max_km:c.max_km,now:Date.parse(ring.now)});
 if(c.condition===null){assert.equal(r,null);return;}
 assert.equal(r.condition,c.condition);assert.equal(r.stations.length,c.count);assert.equal(r.station,c.station);
 if('score' in c)assert.equal(r.score,c.score);if('temperature' in c)assert.equal(r.temperature,c.temperature);});
test('3.9.8 roadInputs prefers the station ring and keeps the single station otherwise',()=>{
 const now=Date.parse('2026-12-30T13:30:00Z'),T='2026-12-30T13:00:00Z';
 const snap={rows:[{id:'weather.observation.road_surface_condition',status:'ready',value:0,data_time:T,station:'A1',distance_km:3.5},{id:'weather.observation.road_surface_temperature',status:'ready',value:7.9,data_time:T}],
  ring:{status:'ready',stations:[{station_id:'A1',distance_km:3.5,condition_code:0,observed_at:T},{station_id:'A3',distance_km:8.9,condition_code:2,observed_at:T}]}};
 const st={rain_rate:{state:'1.2'},rain_detected:{state:'on'}};
 const i=roadInputs({_state:k=>st[k]},snap,now);
 assert.equal(i.obs.station,'2 Messstellen');assert.equal(i.obs.temperature,7.9);assert.equal(i.local.rain,true);
 const a=assessRoad(i);assert.equal(a.road_condition,'Nass');assert.equal(a.road_condition_source,'local');assert.equal(a.stations.length,2);
 const j=roadInputs({_state:k=>st[k]},{...snap,ring:{status:'unavailable',stations:[]}},now);assert.equal(j.obs.station,'A1');
});
