// DWD-006 S1 · PRO mode state (pure logic, not wired into the card yet).
import test from 'node:test';
import assert from 'node:assert/strict';
import {updateOptionalRouter as discover} from '../pro-diagnostics.js?v=3.8.38';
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

// S4 · view swap on transitions only
import {autoSwap,modePref,setModePref} from '../pro-mode.js';
const store={};globalThis.localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v);}};
const viewCard=choice=>{const c={_viewChoice:choice,sets:[],_setPreset(id){this.sets.push(id);this._viewChoice=id;}};return c;};

test('PRO start swaps a standard view to its DWD counterpart once; unresolved states do nothing',()=>{
 const c=viewCard('master');assert.equal(autoSwap(c,{active:false,reason:'not_checked'}),null);
 assert.equal(autoSwap(c,{active:true,reason:'ready'}),'master_dwd');assert.equal(autoSwap(c,{active:true,reason:'ready'}),null);
 assert.deepEqual(c.sets,['master_dwd']);
});

test('"Standard" chosen for a view is kept per view; other views still swap',()=>{
 setModePref('wind','standard');assert.equal(modePref('wind'),'standard');assert.equal(modePref('master'),'dwd');
 const w=viewCard('wind');assert.equal(autoSwap(w,{active:true,reason:'ready'}),null);
 const m=viewCard('master');assert.equal(autoSwap(m,{active:true,reason:'ready'}),'master_dwd');
 setModePref('wind','dwd');assert.equal(modePref('wind'),'dwd');
});

test('router gone: DWD view falls back to standard; holding keeps it; overview has no counterpart',()=>{
 const c=viewCard('wind_dwd');c._proWas=true;
 assert.equal(autoSwap(c,{active:true,reason:'holding'}),null);
 assert.equal(autoSwap(c,{active:false,reason:'lost'}),'wind');
 const d=viewCard('master_dwd');assert.equal(autoSwap(d,{active:false,reason:'not_installed'}),'master');
 const o=viewCard('dwd_overview');assert.equal(autoSwap(o,{active:false,reason:'not_installed'}),null);
});

// Menüfilterung §6.3
import {menuViewChoices} from '../pro-mode.js';
import {viewChoices} from '../views.js';
test('menu: PRO shows only DWD views plus extras, otherwise only standard views; current view always kept',()=>{
 const all=viewChoices();assert.equal(all.length,16);
 const pro=menuViewChoices(all,true,'master_dwd');assert.equal(pro.choices.length,8);assert.ok(pro.choices.every(([id])=>id.endsWith('_dwd')));assert.equal(pro.dwdExtras,true);assert.equal(pro.family,'Weather Station · DWD');
 const std=menuViewChoices(all,false,'master');assert.equal(std.choices.length,8);assert.ok(std.choices.every(([id])=>!id.endsWith('_dwd')));assert.equal(std.dwdExtras,false);
 assert.equal(menuViewChoices(all,false,'wind_dwd').choices.length,9);
});
