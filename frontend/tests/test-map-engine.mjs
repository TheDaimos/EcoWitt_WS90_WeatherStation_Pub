// PME-01 · Kartenengine-Schnittstelle: Zustände, Rückfallregeln und Inhalte (ohne Netz, ohne WebGL).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const store=new Map();globalThis.localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)};
const M=await import('../map-engine.js'),{MAP_STYLES}=await import('../dwd-map.js');
const read=f=>readFileSync(new URL(f,import.meta.url),'utf8'),card=(components=[])=>({_hass:{config:{components},connection:{connected:true}}});
const client=(link,version='0.10.1-dev')=>()=>Promise.resolve({CLIENT_VERSION:version,hassHost:h=>h,connectPme:async(h,request)=>({request,dispose:async()=>{},reasons:[],answer:{integration:version},profile:{id:'WSP-DEV',revision:1},...link})});
test('Vorgabe ist aus; ohne Installation wird nichts geladen und nichts angemeldet',async()=>{
 let loads=0;M.setPmeClientLoader(()=>{loads++;return Promise.reject(new Error('fehlt'));});const c=card();
 assert.equal(M.pmeWanted(),false);await M.checkEngine(c);assert.equal(M.engineStatus(c).state,'not_installed');assert.equal(loads,0);
 await M.chooseEngine(c,true);assert.equal(M.pmeWanted(),true);assert.equal(M.engineStatus(c).state,'not_installed');assert.equal(loads,0);await M.chooseEngine(c,false);
});
test('ausgeschaltet: Version lesen, aber keine Anmeldung',async()=>{
 let connects=0;M.setPmeClientLoader(async()=>({CLIENT_VERSION:'0.10.1-dev',hassHost:h=>h,connectPme:async()=>{connects++;}}));const c=card(['premium_map_engine']);
 await M.checkEngine(c);const e=M.engineStatus(c);assert.equal(e.state,'installed_off');assert.equal(e.version,'0.10.1-dev');assert.equal(connects,0);
});
test('gewünschter und tatsächlicher Zustand sind getrennt; jeder Befund bekommt genau einen Zustand',async()=>{
 const c=card(['premium_map_engine']);
 const cases=[[client({status:'ready'}),'ready'],[client({status:'degraded',reasons:[{code:'feature.missing',detail:'hydrology.gauges'}]}),'partial'],[client({status:'fallback',fallback:{reason:'consumer.version_incompatible'}}),'incompatible'],
  [client({status:'fallback',fallback:{reason:'pme.api_incompatible'}}),'incompatible'],[client({status:'fallback',fallback:{reason:'module.damaged'}}),'error'],[()=>Promise.reject(new Error('404')),'unreachable'],[client({status:'fallback',fallback:{reason:'pme.unavailable'}}),'unreachable']];
 for(const [loader,state] of cases){M.setPmeClientLoader(loader);await M.chooseEngine(c,true);const e=M.engineStatus(c);assert.equal(e.state,state);assert.equal(e.wanted,true);assert.equal(e.effective,null);assert.equal(M.pmeWanted(),true,'Wunsch bleibt gespeichert');}
 await M.chooseEngine(c,false);assert.equal(M.engineStatus(c).state,'installed_off');
});
test('neun unterscheidbare Zustände mit eigenem Text',()=>{const labels=Object.values(M.ENGINE_STATES).map(x=>x.label);assert.equal(labels.length,9);assert.equal(new Set(labels).size,9);});
test('nur vorübergehende Fehler werden selbsttätig wiederholt, höchstens dreimal',()=>{
 for(const code of ['pme.unavailable','module.load_failed','browser.context_lost'])assert.equal(M.isTemporary(code),true);
 for(const code of ['pme.api_incompatible','consumer.version_incompatible','profile.damaged','browser.webgl_unavailable'])assert.equal(M.isTemporary(code),false);
 assert.equal(M.RETRY_DELAYS.length,3);assert.ok(M.RETRY_DELAYS.every((v,i,a)=>v>=15000&&(!i||v>a[i-1])));
});
test('Warnungen: Stufe, Zeitraum und Fläche unverändert; fehlende Stufe wird nie geschätzt',()=>{
 const now=Date.parse('2026-12-28T10:00:00Z'),g={type:'Polygon',coordinates:[[[9,53],[10,53],[10,54],[9,53]]]},w=(x)=>({id:'a',event:'STURMBÖEN',period:'active',level:2,from:'2026-12-28T08:00:00Z',until:'2026-12-28T18:00:00Z',geometry:g,...x});
 const f=M.warningsForPme([w({}),w({id:'b',level:null}),w({id:'c',period:'cancelled'}),w({id:'d',geometry:null}),w({id:'e',period:'unknown'})],now).features;
 assert.deepEqual(f.map(x=>x.properties.id),['a','b','c']);assert.equal(f[0].geometry,g);assert.equal(f[0].properties.level,2);assert.equal(f[0].properties.phenomenon,'wind');assert.equal(f[1].properties.level,null);assert.ok(Date.parse(f[2].properties.expires)<now,'aufgehoben ist nicht aktiv');
});
test('PME bekommt dieselben Angaben wie die interne Karte und keine erfundenen',()=>{
 const base={lat:53.8,lon:9.97,radius:30},empty=M.pmeInput(base);assert.deepEqual(empty.answers,{});assert.deepEqual(empty.layers,[]);assert.equal(empty.radiusKm,30);
 const full=M.pmeInput({...base,lightning:{present:true,km:12,azimuth:225,at:'2026-12-28T10:00:00Z'},motion:{status:'available',motion:{status:'ok',from_deg:225,speed_km_h:30},track:{nearest_wet_km:14}},stations:[{station_id:'1',latitude:53.9,longitude:10}],gauges:[{station_id:'2',latitude:53.7,longitude:9.8}]});
 assert.deepEqual(Object.keys(full.answers).sort(),['gauges','motion','stations']);assert.deepEqual(full.layers.map(l=>l.id),['nearest-rain','nearest-strike']);
 assert.equal(M.pmeInput({...base,lightning:{present:true,km:12,azimuth:null}}).layers.length,0,'ohne Richtung kein Ort');assert.equal(M.pmeInput({...base,motion:{motion:{status:'uncertain',from_deg:200}}}).answers.motion,undefined);
});
test('jeder Kartenstil hat einen PME-Partner, Premiumstile denselben Namen',()=>{for(const id of Object.keys(MAP_STYLES))assert.ok(M.PME_THEMES[id],id);for(const id of ['platin','bronze','graphit','mitternacht'])assert.equal(M.PME_THEMES[id],id);});
test('Ansichten sprechen nur mit der Schnittstelle; Warnungscenter bleibt intern',()=>{
 for(const f of ['../weather-station-premium.js','../fachkarten.js','../warning-center.js'])assert.ok(!/(mount|update|destroy)DwdMap\(/.test(read(f)),f);
 assert.deepEqual(Object.keys(M.PME_VIEWS),['dwd']);assert.ok(/mountMap\(s\.c,slot,state\)/.test(read('../warning-center.js')),'ohne view: intern');
 assert.ok(!/https?:\/\/(?:192|10|127)\.|localhost/.test(read('../map-engine.js')),'keine festen lokalen Adressen');
});
test('Version der Anmeldung entspricht der Produktversion; Datei ist Teil des Pakets',()=>{
 assert.equal(M.APP_VERSION,read('../../VERSION').split(' ')[0].trim());assert.ok(JSON.parse(read('../../custom_components/weather_station_premium/www/runtime-manifest.json')).files['map-engine.js']);
});
