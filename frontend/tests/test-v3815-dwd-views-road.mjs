import test from 'node:test';
import assert from 'node:assert/strict';
import {VIEWS,viewChoices,selectPreset} from '../views.js';
import {normalizeRoadValue,roadWeatherSnapshot,roadWeatherMarkup,refreshRoadWeather} from '../pro-diagnostics.js';
test('each original view has a distinct DWD choice but preserves original composition',()=>{
 const choices=viewChoices();assert.equal(choices.length,16);
 for(const [id,v] of Object.entries(VIEWS)){assert.equal(choices.find(x=>x[0]===id)[1],v);const clone=choices.find(x=>x[0]===id+'_dwd')[1];assert.equal(clone.name,v.name+' · DWD');assert.equal(clone.keys,v.keys);}
 const n={dataset:{},hidden:false,querySelectorAll:()=>[],querySelector:()=>n};const c={_config:{view:{remember:false}},shadowRoot:{querySelector:()=>n},_set(){}};
 selectPreset(c,'wind_dwd');assert.equal(c._preset,'wind');assert.equal(c._viewChoice,'wind_dwd');assert.equal(c._dwdView,true);
 selectPreset(c,'wind');assert.equal(c._preset,'wind');assert.equal(c._dwdView,false);
});
const stamp=new Date().toISOString(),valid=new Date(Date.now()+3600000).toISOString();
const response=(id,kind,unit,value,over={})=>({schema:'weather_router.consumer.resolution.v1',contract_version:1,capability:id,status:'ready',provenance:{provider_id:'dwd',source_class:kind},resource:{type:'value',payload:{values:{[id]:{value,unit,data_time:stamp,valid_at:valid,...over}}}},freshness:{stale:false}});
test('official DWD measurement and SWSMOS codes are distinct; forecast requires valid time',()=>{
 const obs={id:'weather.observation.road_surface_condition',kind:'station',type:'condition'},pred={id:'weather.point.road_surface_condition',kind:'model',type:'condition'};
 assert.equal(normalizeRoadValue(response(obs.id,'station','dwd_020241',1),obs).display_value,'Feucht');
 assert.equal(normalizeRoadValue(response(pred.id,'model','dwd_swsmos_RC',1),pred).display_value,'Trocken');
 assert.throws(()=>normalizeRoadValue(response(pred.id,'station','dwd_swsmos_RC',1),pred),e=>e.code==='dwd_source_type_mismatch');
 assert.throws(()=>normalizeRoadValue(response(pred.id,'model','dwd_swsmos_RC',0),pred),e=>e.code==='unknown_condition_code');
 assert.throws(()=>normalizeRoadValue(response(pred.id,'model','dwd_swsmos_RC',1,{valid_at:null}),pred),e=>e.code==='time_evidence_missing');
});
test('road view only requests advertised real data; unavailable or absent stays neutral',async()=>{
 const calls=[],cap='weather.point.road_surface_condition',c={_config:{entities:{}},isConnected:true,_rawHass:{config:{latitude:53,longitude:10,components:['weather_router']},connection:{connected:true},callWS:async q=>{calls.push(q);if(q.type.endsWith('/discovery'))return {schema:'weather_router.consumer.discovery.v1',contract:{supported_versions:[1]},router:{ready:true,enabled:true}};if(q.type.endsWith('/capabilities'))return {schema:'weather_router.consumer.capabilities.v1',contract_version:1,capabilities:[{id:cap,enabled:true,available:true,resource_types:['value'],spatial_contexts:['point'],time_modes:['latest']}]};return response(cap,'model','dwd_swsmos_RC',6);}}};
 assert.equal(await refreshRoadWeather(c),true);assert.equal(calls.length,3);let w=roadWeatherSnapshot(c);assert.equal(w.rows.filter(x=>x.status==='ready').length,1);assert.match(roadWeatherMarkup(w),/Glatteis/);assert.match(roadWeatherMarkup(w),/SWSMOS/);assert.match(roadWeatherMarkup(w),/GMA\/BUFR/);
 c._rawHass.config.latitude=54;assert.equal(roadWeatherSnapshot(c).rows.filter(r=>r.status==='ready').length,0);
 c._rawHass.config.components=[];assert.equal(await refreshRoadWeather(c),false);assert.equal(calls.length,3);
});
