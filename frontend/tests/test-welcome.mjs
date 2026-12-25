import test from 'node:test';import assert from 'node:assert/strict';
import {createWelcomeCoordinator,welcomeStatus,welcomeSetupReady,WELCOME_KEY} from '../welcome.js';
import {CONFIG_ENTITY} from '../configuration-model.js?v=3.0.11';
const memory=()=>{const map=new Map();return {getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v),map};};
test('one acknowledgement covers reload, patch versions and all cards, no other keys',()=>{
 const storage=memory(),first=createWelcomeCoordinator(()=>storage),a={isConnected:true},b={isConnected:true};
 assert.ok(first.claim(a));assert.equal(storage.map.size,0);assert.equal(first.claim(b),false);
 first.acknowledge();first.release(a);assert.deepEqual([...storage.map],[[WELCOME_KEY,'1']]);
 assert.equal(createWelcomeCoordinator(()=>storage).claim(b),false);
});
test('storage failure keeps running session usable and never retries automatically',()=>{
 const c=createWelcomeCoordinator(()=>{throw Error('denied');}),a={isConnected:true};assert.ok(c.claim(a));c.release(a);assert.equal(c.claim(a),false);c.acknowledge();assert.ok(c.seen());
});
test('programmatic removal is not a permanent acknowledgement',()=>{
 const storage=memory(),c=createWelcomeCoordinator(()=>storage),a={isConnected:true};c.claim(a);c.release(a);assert.equal(storage.map.size,0);assert.ok(createWelcomeCoordinator(()=>storage).pending());
});
test('four source states use existing PRO evidence, never turn pending/lost into absence or active',()=>{
 assert.equal(welcomeStatus({status:'ready'},{active:true,reason:'ready'},['weather_router']),'active');
 assert.equal(welcomeStatus({status:'not_installed'},{active:false},[]),'absent');
 for(const status of ['checking','not_checked'])assert.equal(welcomeStatus({status},{active:false},[]),'checking');
 for(const status of ['unavailable','disabled','incompatible'])assert.equal(welcomeStatus({status},{active:true,reason:'holding'},['weather_router']),'unavailable');
});
test('native first setup has priority even for a nonadmin and after wizard launch',()=>{
 const c={isConnected:true,_config:{},_rawHass:{states:{[CONFIG_ENTITY]:{attributes:{backend:'native',setup:{ready:true,complete:false}}}}}};
 assert.equal(welcomeSetupReady(c),false);c._rawHass.states[CONFIG_ENTITY].attributes.setup.complete=true;assert.ok(welcomeSetupReady(c));c._ccNativeWizard='station';assert.equal(welcomeSetupReady(c),false);
});
