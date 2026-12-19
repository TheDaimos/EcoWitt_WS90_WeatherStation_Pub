// DWD-006 S1 · PRO mode state (pure logic, not wired into the card yet).
import test from 'node:test';
import assert from 'node:assert/strict';
import {updateOptionalRouter as discover} from '../pro-diagnostics.js?v=3.8.18';
import {proState,PRO_HOLD_MS} from '../pro-mode.js';

function card({installed=true,caps=['weather.warning.official']}={}){
 const h={connection:{connected:true},config:{components:installed?['weather_router']:[],latitude:53,longitude:10},callWS:async q=>{
  if(h.fail)throw {code:'unavailable'};
  return q.type.endsWith('/discovery')?{schema:'weather_router.consumer.discovery.v1',contract:{supported_versions:[1]},router:{ready:true,enabled:true}}:
   {schema:'weather_router.consumer.capabilities.v1',contract_version:1,capabilities:caps.map(id=>({id,enabled:true,available:true,resource_types:['value'],spatial_contexts:['point'],time_modes:['latest']}))};}};
 return {_config:{entities:{}},isConnected:true,_rawHass:h};
}

test('no WeatherRouter: no PRO, no request',async()=>{const c=card({installed:false});await discover(c);const p=proState(c);assert.equal(p.active,false);assert.equal(p.reason,'not_installed');});

test('ready router with a usable DWD capability (also an empty warning feed) activates PRO',async()=>{
 const c=card();await discover(c);const p=proState(c,1000);assert.equal(p.active,true);assert.equal(p.reason,'ready');assert.equal(p.usable_count,1);assert.equal(p.since,1000);
});

test('ready router without a usable capability stays normal; installed integration alone is no PRO',async()=>{
 const c=card({caps:['weather.point.temperature']});await discover(c);const p=proState(c);assert.equal(p.active,false);assert.equal(p.reason,'no_usable_capability');
});

test('short loss is held, then PRO ends; absent router ends PRO at once',async()=>{
 const c=card();await discover(c);proState(c,0);
 c._rawHass.fail=true;await discover(c,{now:Date.now()+600000});
 assert.notEqual(proState(c,10).reason,'ready');
 assert.equal(proState(c,10+PRO_HOLD_MS-1).active,true);
 assert.equal(proState(c,10+PRO_HOLD_MS).active,false);
 const d=card();await discover(d);proState(d,0);d._rawHass.config.components=[];await discover(d,{now:Date.now()+600000});
 const p=proState(d,5);assert.equal(p.active,false);assert.equal(p.reason,'not_installed');
});
