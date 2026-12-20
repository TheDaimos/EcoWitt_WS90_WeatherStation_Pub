// DWD-005 Stufe 1 · Wetter-Meldungen: Stufen, Hysterese, Meldungen nur bei echter Änderung.
import test from 'node:test';
import assert from 'node:assert/strict';
import {stageFor,stageThresholds,direction,clampRadius,lightningObservation,updateLightning,messageSnapshot,markRead,LIGHTNING_DISTANCE as D,LIGHTNING_AZIMUTH as A,MESSAGE_TTL_MS} from '../dwd-messages.js';
const res=(id,value,unit)=>({status:'ready',capability:id,provenance:{provider_id:'fmi'},resource:{type:'value',payload:{values:{[id]:{value,unit,data_time:'2026-12-19T12:00:00Z'}}}}});
const obs=(km,az)=>lightningObservation(res(D,km,'km'),res(A,az,'°'));

test('radius 10–150 km (3.8.39, approved), thirds 30/20/10, hysteresis keeps a stage at the border',()=>{
 assert.equal(clampRadius(5),10);assert.equal(clampRadius(150),150);assert.equal(clampRadius(200),150);assert.equal(clampRadius('x'),30);
 assert.deepEqual(stageThresholds(30),[30,20,10]);
 assert.equal(stageFor(31,30),0);assert.equal(stageFor(25,30),1);assert.equal(stageFor(15,30),2);assert.equal(stageFor(8,30),3);
 assert.equal(stageFor(21,30,2),2);assert.equal(stageFor(22,30,2),1);
 assert.equal(direction(225),'Südwest');assert.equal(direction(359),'Nord');assert.equal(direction(null),null);
});

test('null distance is "no lightning in window"; invalid results yield no observation',()=>{
 assert.deepEqual(lightningObservation(res(D,null,'km'),null),{present:false,at:'2026-12-19T12:00:00Z',provider:'fmi'});
 assert.equal(lightningObservation({status:'unavailable',capability:D},null),null);
 assert.equal(lightningObservation(res(A,10,'°'),null),null);
});

test('messages only on start, closer, farther, direction change and end',()=>{
 const c={};let t=0;const step=(km,az)=>updateLightning(c,km===null?lightningObservation(res(D,null,'km'),null):obs(km,az),{now:t+=60000});
 assert.equal(step(45,225),null);
 assert.equal(step(24,225).title,'Gewitter 24 km Südwest');
 assert.equal(step(23,225),null);
 assert.equal(step(18,225).event,'closer');
 assert.equal(step(21,225),null);
 assert.equal(step(19,270).event,'direction');
 assert.equal(step(26,270).event,'farther');
 assert.equal(step(null).title,'Keine Blitze mehr im Umkreis von 30 km');
 assert.equal(step(null),null);
 const s=messageSnapshot(c,t);assert.equal(s.messages.length,5);assert.equal(s.unread,5);assert.equal(s.messages[0].event,'end');
 assert.ok(s.messages.every(m=>m.kind==='observation'&&m.locationId==='home'));
 markRead(c);assert.equal(messageSnapshot(c,t).unread,0);
 assert.equal(messageSnapshot(c,t+MESSAGE_TTL_MS+1).messages.length,0);
});

// Lokale Blitzquelle (z. B. Blitzortung) wird bevorzugt, WeatherRouter ist Rückfall.
import {localLightningObservation,chooseLightning} from '../dwd-messages.js';
test('local lightning roles win in auto mode; stale local value means no lightning; router fallback',()=>{
 const now=Date.parse('2026-12-19T12:10:00Z'),st={lightning_distance:{state:'12.4',attributes:{unit_of_measurement:'km'},last_updated:'2026-12-19T12:05:00Z'},lightning_azimuth:{state:'250'}};
 const c={_state:k=>st[k]};
 assert.deepEqual(localLightningObservation(c,now),{present:true,km:12.4,azimuth:250,at:'2026-12-19T12:05:00.000Z',provider:'blitzortung_local'});
 const wr={present:true,km:40,azimuth:10,provider:'fmi'};
 assert.equal(chooseLightning(c,wr,{now}).source,'local');
 assert.equal(chooseLightning(c,wr,{now,pref:'router'}).source,'router');
 assert.equal(localLightningObservation(c,now+30*60000).present,false);
 const none={_state:()=>undefined};
 assert.equal(chooseLightning(none,wr,{now}).source,'router');assert.equal(chooseLightning(none,wr,{now,pref:'local'}).source,'none');
 st.lightning_distance.attributes.unit_of_measurement='mi';assert.ok(Math.abs(localLightningObservation(c,now).km-19.956)<0.01);
});

// Einbindung: nur DWD-Ansicht + PRO; WR nur als Rückfall, höchstens alle 2 min, lokal ohne WR-Abruf.
import {updateDwdMessages,ROUTER_INTERVAL_MS} from '../dwd-messages.js';
test('router fallback is throttled and skipped when a local source exists; hidden without PRO',async()=>{
 const host={hidden:true,querySelector:()=>null,set innerHTML(v){this.html=v;}};
 const mk=st=>({_dwdView:true,_state:k=>st[k],shadowRoot:{querySelector:s=>s==='[data-dwd-messages-host]'?host:null}});
 let calls=0;const resolve=async()=>{calls++;return {status:'unavailable'};};
 const c=mk({});
 assert.equal(updateDwdMessages(c,{now:0,pro:false,resolve}),null);assert.equal(host.hidden,true);assert.equal(calls,0);
 updateDwdMessages(c,{now:ROUTER_INTERVAL_MS,pro:true,resolve});assert.equal(host.hidden,false);assert.equal(calls,2);
 await new Promise(r=>setTimeout(r,0));
 updateDwdMessages(c,{now:ROUTER_INTERVAL_MS+1000,pro:true,resolve});assert.equal(calls,2);
 updateDwdMessages(c,{now:2*ROUTER_INTERVAL_MS+1,pro:true,resolve});assert.equal(calls,4);
 const l=mk({lightning_distance:{state:'12',attributes:{unit_of_measurement:'km'},last_updated:new Date(5e6).toISOString()}});
 assert.equal(updateDwdMessages(l,{now:5e6+1000,pro:true,resolve}),'local');assert.equal(calls,4);
});
import {updateRainApproach} from '../dwd-messages.js';
test('rain approach message on transition only',()=>{
 const c={};const mv={direction:'aus Südwest · 34 km/h',arrival:'ca. 21:40',detail:'Regen 12 km südwestlich · Ankunft ca. 21:40',reliability:'hoch'};
 const m=updateRainApproach(c,mv,{now:1});assert.equal(m.title,'Regen nähert sich aus Südwest');assert.equal(m.kind,'forecast');
 assert.equal(updateRainApproach(c,mv,{now:2}),null);
 assert.equal(updateRainApproach(c,{...mv,reliability:'gering'},{now:3}),null);
 assert.ok(updateRainApproach(c,mv,{now:4}));
});
