// V3.9.4 · Himmelslicht der Premium Map Engine und Kartengröße Normal · Groß · Vollbild. Ohne Netz, ohne WebGL.
// Christian Köhler, ursprünglicher Schöpfer und Projektgründer.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const store=new Map();globalThis.localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)};
const M=await import('../map-engine.js');
const src=readFileSync(new URL('../map-engine.js',import.meta.url),'utf8');

test('Himmelslicht: echte Zeit und Kartenmitte an setLighting, nur mit Ephemeride der Engine',()=>{
 const calls=[],center=[10.3,54.1];
 const s={engine:'pme',card:{engine:{sunAt:(t,at)=>({altitudeDeg:-40,azimuthDeg:10,t,at}),moonAt:(t,at)=>({altitudeDeg:30,azimuthDeg:200,illuminated:.5,t,at})},map:{getCamera:()=>({center}),setLighting:(...a)=>calls.push(a)}}};
 const r=M.skyLight(s,Date.UTC(2026,11,30,1,14));
 assert.equal(calls.length,1);const [profile,sun,moon,place]=calls[0];
 assert.equal(profile,'auto');assert.equal(sun.t,Date.UTC(2026,11,30,1,14));assert.deepEqual(sun.at,center);assert.equal(moon.altitudeDeg,30);
 assert.deepEqual(place,{time:Date.UTC(2026,11,30,1,14),lngLat:center});assert.ok(r.sun&&r.moon);
 // ältere Engine ohne sunAt: nichts setzen, Profil der Engine bleibt
 const old={engine:'pme',card:{engine:{},map:{getCamera:()=>({center}),setLighting:()=>{throw new Error('darf nicht')}}}};
 assert.equal(M.skyLight(old),null);
 assert.equal(M.skyLight({engine:'own'}),null);
});
test('Himmelslicht wird beim Aufbau, minütlich und nach Kartenbewegung erneuert und beim Abbau beendet',()=>{
 assert.match(src,/creditsBelow\(s,card\);watch\(c,s\);terrainNote\(c,s\);skyLight\(s\);/);
 assert.match(src,/s\.skyTimer=setInterval\(\(\)=>\{if\(sessions\.get\(c\)===s&&s\.engine==='pme'\)skyLight\(s\);\},SKY_MS\)/);
 assert.match(src,/refreshPmeRadar\(c,s\);skyLight\(s\);/);
 assert.match(src,/clearInterval\(s\.skyTimer\)/);
 assert.ok(/const SKY_MS=60000/.test(src));
});
test('Kartengröße: Normal/Groß je Browser gespeichert, Vollbild nie gespeichert',()=>{
 store.clear();assert.equal(M.readMapSize(),'normal');
 assert.deepEqual(M.MAP_SIZES.map(([v])=>v),['normal','large','full']);
 const c={};assert.equal(M.chooseMapSize(c,'large'),'large');assert.equal(M.readMapSize(),'large');assert.equal(store.get('wsp.dwd.map.size.v1'),'large');
 M.chooseMapSize(c,'full');assert.equal(M.readMapSize(),'large','Vollbild ändert die gespeicherte Größe nicht');
 store.set('wsp.dwd.map.size.v1','riesig');assert.equal(M.readMapSize(),'normal');
});
test('Vollbild: Fußzeile und Quellenvermerk wandern in die Kartenfläche; Escape und Browser-Ende führen zurück',()=>{
 assert.match(src,/dock\.append\(slot\._foot\);if\(slot\._credits\)dock\.append\(slot\._credits\)/);
 assert.match(src,/requestFullscreen\(\{navigationUI:'hide'\}\)/);
 assert.match(src,/wsp-map-pseudo-full/);
 assert.match(src,/e\.key==='Escape'/);
 assert.match(src,/fullscreenchange/);
 assert.match(src,/if\(s\.full\)leaveFull\(s\)/,'Abbau beendet das Vollbild');
});
test('Gewünschte PME-Funktionen bleiben optional',async()=>{
 let req=null;M.setPmeClientLoader(async()=>({CLIENT_VERSION:'0.11.7-dev',hassHost:h=>h,connectPme:async(h,r)=>{req=r;return {status:'ready',reasons:[],answer:{integration:'0.11.7-dev'},profile:{id:'WSP-DEV',revision:2},dispose:async()=>{},has:()=>true};}}));
 const c={_hass:{config:{components:['premium_map_engine']},connection:{connected:true}}};
 await M.chooseEngine(c,true);
 for(const f of ['core.lighting','celestial.sun_moon','celestial.stars','terrain.relief3d'])assert.ok(req.optional.includes(f)&&!req.required.includes(f),f);
 await M.chooseEngine(c,false);
});
