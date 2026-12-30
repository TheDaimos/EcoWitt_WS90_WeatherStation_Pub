// V3.9.5 · Himmel der Premium Map Engine: Sonne und Mond, Sterne/Sternbilder und Funkeln einzeln schaltbar. Ohne Netz, ohne WebGL.
// Christian Köhler, ursprünglicher Schöpfer und Projektgründer.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const store=new Map();globalThis.localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)};
const M=await import('../map-engine.js');

test('Vorgaben entsprechen der PME: automatisch, Sternbilder, Funkeln an',()=>{
 store.clear();
 assert.deepEqual(M.readSky(),{celestial:'auto',stars:'figures',twinkle:'on'});
 assert.deepEqual(M.skyScene(),{celestial:'auto',stars:'figures',twinkle:true});
});
test('Jede Option einzeln, je Browser gespeichert, andere bleiben unberührt',()=>{
 store.clear();
 M.saveSky('stars','stars');assert.deepEqual(M.readSky(),{celestial:'auto',stars:'stars',twinkle:'on'});
 M.saveSky('twinkle','off');M.saveSky('celestial','on');
 assert.deepEqual(JSON.parse(store.get('wsp.dwd.map.sky.v1')),{celestial:'on',stars:'stars',twinkle:'off'});
 assert.deepEqual(M.skyScene(),{celestial:'on',stars:'stars',twinkle:false});
 M.saveSky('stars','off');assert.equal(M.readSky().stars,'off');
});
test('Ungültige oder kaputte Werte fallen auf die Vorgabe zurück',()=>{
 store.clear();store.set('wsp.dwd.map.sky.v1','{kaputt');assert.deepEqual(M.readSky(),{celestial:'auto',stars:'figures',twinkle:'on'});
 store.set('wsp.dwd.map.sky.v1',JSON.stringify({celestial:'immer',stars:'figures',twinkle:'off'}));
 assert.deepEqual(M.readSky(),{celestial:'auto',stars:'figures',twinkle:'off'});
 assert.equal(M.saveSky('stars','planeten').stars,'figures');
});
test('Himmel wird nach dem Aufbau an die PME gegeben, Gelände bleibt unberührt',()=>{
 store.clear();M.saveSky('stars','off');
 const got=[],s={engine:'pme',card:{map:{setScene:p=>got.push(p)}}};
 assert.equal(M.applySky(s),true);assert.deepEqual(got,[{celestial:'auto',stars:'off',twinkle:true}]);
 assert.equal(M.applySky({engine:'own'}),false);
 assert.equal(M.applySky({engine:'pme',card:{map:{setScene:()=>{throw new RangeError('x');}}}}),false);
 assert.match(readFileSync(new URL('../map-engine.js',import.meta.url),'utf8'),/terrainNote\(c,s\);skyLight\(s\);applySky\(s\);/);
});
test('Einstellungen zeigen drei Gruppen mit je einer gewählten Option, Klick schaltet um',()=>{
 store.clear();localStorage.setItem('wsp.dwd.map.engine.v1','pme');
 const html=M.mapEngineSetting({});
 for(const k of ['celestial','stars','twinkle'])assert.match(html,new RegExp('aria-labelledby="wsp-sky-'+k+'"'));
 assert.match(html,/data-aie-map-sky="stars" data-sky-value="figures" aria-checked="true"/);
 assert.match(html,/>Sternbilder</);assert.match(html,/>Sonne und Mond</);assert.match(html,/>Funkeln</);
 const said=[],sibs=[],btn={dataset:{aieMapSky:'stars',skyValue:'stars'},parentElement:{querySelectorAll:()=>sibs}};
 for(const v of ['figures','stars','off']){const a={};sibs.push({dataset:{skyValue:v},setAttribute:(k,x)=>{a[k]=x;},a});}
 assert.equal(M.mapEngineClick({},btn,(c,t)=>said.push(t)),true);
 assert.equal(M.readSky().stars,'stars');assert.deepEqual(said,['Sterne: Nur Sterne.']);
 assert.deepEqual(sibs.map(x=>x.a['aria-checked']),['false','true','false']);
});
