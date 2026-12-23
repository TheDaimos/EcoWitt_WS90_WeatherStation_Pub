// DWD-001 · targeted tests for the separate "DWD · Wetterübersicht" view (pilot).
import test from 'node:test';
import assert from 'node:assert/strict';
import {VIEWS,viewChoices,selectPreset,DWD_OVERVIEW} from '../views.js';
import {updateOptionalRouter as discover,updateDwdInstrumentReferences as update,dwdReferenceFields as fields} from '../pro-diagnostics.js?v=3.8.47'; // same module instance as the view module
import {dwdOverviewMarkup,dwdOverviewState} from '../dwd-overview.js';

const asset=n=>'asset:'+n;
function fixture({installed=true,minutes=12,advertised=fields.map(x=>x.id)}={}){
 const calls=[],stamp=new Date(Date.now()-minutes*60000).toISOString(),local={'sensor.temp':['5.0','°C']};
 const c={_dwdView:true,_preset:DWD_OVERVIEW,isConnected:true,_config:{entities:{temperature:'sensor.temp'},wind_unit:'km/h'},
  _state(k){const id=this._config.entities[k],v=local[id];return v?{state:v[0],attributes:{unit_of_measurement:v[1]}}:undefined;},
  _rawHass:{connection:{connected:true},config:{components:installed?['weather_router']:[],latitude:53,longitude:10},callWS:async q=>{
   calls.push(q);
   if(q.type.endsWith('/discovery'))return {schema:'weather_router.consumer.discovery.v1',contract:{supported_versions:[1]},router:{ready:true,enabled:true}};
   if(q.type.endsWith('/capabilities'))return {schema:'weather_router.consumer.capabilities.v1',contract_version:1,capabilities:advertised.map(id=>({id,enabled:true,available:true,resource_types:['value'],spatial_contexts:['point'],time_modes:['latest']}))};
   const f=fields.find(x=>x.id===q.capability);
   return {schema:'weather_router.consumer.resolution.v1',contract_version:1,capability:f.id,status:'ready',provenance:{provider_id:'dwd',source_class:'station'},resource:{type:'value',payload:{values:{[f.id]:{value:3.4,unit:f.units[0],data_time:stamp,distance_km:7.4}}}},freshness:{stale:false}};
  }}};
 return {c,calls};
}

test('the 16 existing view choices stay unchanged; the overview is a separate, reversible choice',()=>{
 const choices=viewChoices();assert.equal(choices.length,16);assert.ok(!choices.some(([id])=>id===DWD_OVERVIEW));assert.ok(!Object.hasOwn(VIEWS,DWD_OVERVIEW));
 const n={dataset:{},hidden:false,querySelectorAll:()=>[],querySelector:()=>n};const c={_config:{view:{remember:false}},shadowRoot:{querySelector:()=>n},_set(){}};
 selectPreset(c,DWD_OVERVIEW);assert.equal(c._preset,DWD_OVERVIEW);assert.equal(c._viewChoice,DWD_OVERVIEW);assert.equal(c._dwdView,true);
 selectPreset(c,'master');assert.equal(c._preset,'master');assert.equal(c._dwdView,false);
 selectPreset(c,'wind_dwd');assert.equal(c._preset,'wind');assert.equal(c._viewChoice,'wind_dwd');
});

test('without WeatherRouter: calm optional notice, local value, no requests and no warning row',async()=>{
 const {c,calls}=fixture({installed:false});await discover(c);await update(c);
 assert.equal(calls.length,0);const html=dwdOverviewMarkup(c,asset);
 assert.equal(dwdOverviewState(c).status,'optional');assert.match(html,/WeatherRouter nicht verfügbar · optional/);
 assert.doesNotMatch(html,/data-open-dwd-warnings/);assert.match(html,/Lokale Wetterstation/);assert.match(html,/5<small>°C/);
});

test('with WeatherRouter: all advertised station references, local value kept separate, no substitution',async()=>{
 const {c,calls}=fixture();const before=JSON.stringify(c._config);await discover(c);await update(c);
 assert.deepEqual(calls.slice(2).map(q=>q.capability),fields.map(f=>f.id));assert.equal(JSON.stringify(c._config),before);
 const html=dwdOverviewMarkup(c,asset);
 assert.match(html,/DWD · CDC Referenztemperatur/);assert.match(html,/3,4<small>°C/);assert.match(html,/5<small>°C/);assert.match(html,/7,4 km entfernt/);
 assert.match(html,/nicht auf Meeresniveau reduziert/);assert.match(html,/letzte 10 min/);assert.match(html,/Quelle: Deutscher Wetterdienst/);
 assert.doesNotMatch(html,/veraltet/);
});

test('missing capability stays a dash; old reference is marked stale, never fresh',async()=>{
 const partial=fixture({advertised:[fields[0].id]});await discover(partial.c);await update(partial.c);
 const html=dwdOverviewMarkup(partial.c,asset);assert.match(html,/nicht geliefert/);assert.equal(partial.calls.length,3);
 const old=fixture({minutes:140});await discover(old.c);await update(old.c);
 assert.match(dwdOverviewMarkup(old.c,asset),/vor 140 min · 7,4 km entfernt · veraltet/);
});
