// V3.9.3 · Gelände auf der Premiumkarte (Premium Map Engine, Funktion terrain.relief3d). Ohne Netz, ohne WebGL.
// Christian Köhler, ursprünglicher Schöpfer und Projektgründer.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const store=new Map();globalThis.localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)};
const M=await import('../map-engine.js'),{MAP_STYLES}=await import('../dwd-map.js');
const read=f=>readFileSync(new URL(f,import.meta.url),'utf8');

test('Vorgabe Schattierung; unbekannte Werte fallen auf die Vorgabe zurück; je Browser gespeichert',()=>{
 store.clear();assert.equal(M.readTerrain(),'shade');assert.equal(M.TERRAIN_DEFAULT,'shade');
 assert.deepEqual(M.TERRAIN_MODES.map(([id])=>id),['off','shade','3d']);
 for(const v of ['off','shade','3d']){assert.equal(M.saveTerrain(v),v);assert.equal(M.readTerrain(),v);assert.equal(store.get('wsp.dwd.map.terrain.v1'),v);}
 store.set('wsp.dwd.map.terrain.v1','relief');assert.equal(M.readTerrain(),'shade');
});
test('Szene nennt shading und terrain immer, auch bei Aus; keine Überhöhung',()=>{
 for(const t of ['off','shade','3d'])for(const style of Object.keys(MAP_STYLES)){
  const s=M.terrainScene(t,style);
  assert.deepEqual(Object.keys(s).sort(),['exaggeration','shading','shadingStrength','terrain']);
  assert.equal(typeof s.shading,'boolean');assert.equal(typeof s.terrain,'boolean');assert.equal(s.exaggeration,1);
  assert.equal(s.shading,t!=='off');assert.equal(s.terrain,t==='3d');
  assert.equal(s.shadingStrength,MAP_STYLES[style].dark?1.7:.8,style);
 }
});
test('Gelände wird optional angefragt, nie verlangt',async()=>{
 let req=null;M.setPmeClientLoader(async()=>({CLIENT_VERSION:'0.11.7-dev',hassHost:h=>h,connectPme:async(h,r)=>{req=r;return {status:'ready',reasons:[],answer:{integration:'0.11.7-dev'},profile:{id:'WSP-DEV',revision:2},dispose:async()=>{},has:()=>true};}}));
 const c={_hass:{config:{components:['premium_map_engine']},connection:{connected:true}}};
 await M.chooseEngine(c,true);assert.ok(req,'angemeldet');
 assert.ok(req.optional.includes('terrain.relief3d'));assert.ok(!req.required.includes('terrain.relief3d'));
 await M.chooseEngine(c,false);
});
test('Einstellung: eigene Knöpfe im Stil der Wetterstation, nur bei gewählter PME sichtbar',async()=>{
 const c={_hass:{config:{components:[]},connection:{connected:true}}};M.setPmeClientLoader(()=>Promise.reject(new Error('fehlt')));
 store.set('wsp.map.engine.v1','own');let html=M.mapEngineSetting(c);
 assert.match(html,/data-map-terrain-setting hidden/);assert.ok(!/<select/.test(html),'kein Auswahlfeld des Betriebssystems');
 store.set('wsp.map.engine.v1','pme');M.saveTerrain('3d');html=M.mapEngineSetting(c);
 assert.match(html,/data-map-terrain-setting>/);
 for(const [v,l] of M.TERRAIN_MODES)assert.match(html,new RegExp('data-aie-map-terrain="'+v+'" aria-checked="'+(v==='3d')+'"[^>]*>'+l+'<'));
 store.set('wsp.map.engine.v1','own');
});
test('Umschalten ohne Karte speichert nur; Klick wird erkannt und gemeldet',()=>{
 const c={_hass:{config:{components:[]}}};let told='';
 assert.equal(M.mapEngineClick(c,{dataset:{aieMapTerrain:'off'}},(_,t)=>told=t),true);assert.equal(M.readTerrain(),'off');assert.match(told,/Gelände: Aus/);
 assert.equal(M.chooseTerrain(c,'3d'),'3d');assert.equal(M.terrainState(c),null,'ohne PME-Karte kein Befund');
});
test('Quelltext: Aufbau übergibt die Szene, Stilwechsel setzt die Stärke neu, Hinweistext wie vereinbart',()=>{
 const src=read('../map-engine.js');
 assert.match(src,/link\.mount\(canvas,\{[^}]*scene:terrainScene\(readTerrain\(\),s\.style\)\}\)/);
 assert.match(src,/export function syncMapStyle\(c\)\{[^\n]*applyTerrain\(c,s\)/);
 assert.equal(M.TERRAIN_MISSING,'Höhendaten fehlen. In der Premium Map Engine unter ‚Speicher‘ laden, dann diese Ansicht neu öffnen.');
 assert.ok(!/terrain/i.test(read('../dwd-map.js')),'interne Karte kennt kein Gelände (unverändert)');
});
