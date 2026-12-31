// WSP 3.9.9: Radar-Planung mit Rand, antippbarer Fahrbahnzustand mit Messstellen, verschiebbare Kartenwerkzeuge.
import test from 'node:test';
import assert from 'node:assert/strict';
import {radarArea,radarAreaCovers,toolPlacement} from '../map-engine.js';
import {roadStationDetails} from '../fachkarten.js';
import {roadInputs} from '../dwd-messages.js';
import {assessRoad} from '../dwd-road.js';

test('radar area plans one viewport of margin and re-requests only when left or zoom changes',()=>{
 const b=[[9.5,53.5],[10.4,54.1]],a=radarArea(b,7.4);
 assert.deepEqual([a.west,a.south,a.east,a.north,a.z].map(v=>+v.toFixed(2)),[8.6,52.9,11.3,54.7,7]);
 assert.equal(radarAreaCovers(a,[[9.0,53.2],[9.9,53.8]],7.2),true);   // small pan: no new request
 assert.equal(radarAreaCovers(a,[[8.5,53],[9.4,53.6]],7.2),false);    // left the planned area
 assert.equal(radarAreaCovers(a,b,8.6),false);                         // other tile zoom
 assert.equal(radarAreaCovers(null,b,7),false);
 const w=radarArea([[-170,-60],[170,70]],2);assert.equal(w.world,true);assert.equal(radarAreaCovers(w,[[-10,0],[10,10]],2),true);
});

test('tool placement keeps the icon fully on the map',()=>{
 assert.deepEqual(toolPlacement({x:.9,y:.95},{w:44,h:44},{w:390,h:800}),{left:342,top:752});
 assert.deepEqual(toolPlacement({x:-1,y:2},{w:44,h:44},{w:390,h:800}),{left:4,top:752});
 assert.equal(toolPlacement(null,{w:44,h:44},{w:390,h:800}),null);
});

const T=new Date(Date.parse('2026-12-30T17:40:00Z')-20*60000).toISOString(),now=Date.parse('2026-12-30T17:40:00Z');
const sensor=[{id:'A1',name:'Nord L32',km:3.5,zustand:'Feucht',zustand_code:1,wasserfilm_mm:0.1,fahrbahntemperatur:6.6,gemessen:T},
 {id:'A2',name:'West B4',km:4.8,zustand:'Nass',zustand_code:2,wasserfilm_mm:2.7,fahrbahntemperatur:6.36,gemessen:T},
 {id:'A3',name:'Nord B206',km:8.0,zustand:'Trocken',zustand_code:0,wasserfilm_mm:0,fahrbahntemperatur:6.39,gemessen:T}];
const card=(attrs)=>({_state:k=>({rain_rate:{state:'1.2'},rain_detected:{state:'on'}})[k],_rawHass:{states:{'sensor.wetterstation_fahrbahnzustand':{state:'Nass',attributes:{messstellen:attrs}}}}});

test('without own WeatherRouter answer the card uses the stations of the WSP sensors',()=>{
 const i=roadInputs(card(sensor),null,now);
 assert.equal(i.obs.station,'3 Messstellen');assert.ok(i.obs.temperature>6.3&&i.obs.temperature<6.6);
 const a=assessRoad(i);assert.equal(a.road_condition,'Nass');assert.equal(a.stations.length,3);
 const old=roadInputs(card([{id:'A1',km:3,zustand:'Nass',wasserfilm_mm:1}]),null,now);assert.equal(old.obs,null);   // older attributes: no guess
});

test('tapping the road condition shows every station with its values and the own station',()=>{
 const i=roadInputs(card(sensor),null,now),a=assessRoad(i),d=roadStationDetails(a,i,now);
 assert.equal(d.hint,'3 Messstellen');assert.equal(d.rows.length,4);
 assert.deepEqual(d.rows.map(r=>r.value),['Feucht','Nass','Trocken','Niederschlag']);
 assert.match(d.rows[1].meta,/4,8 km · Wasserfilm 2,7 mm · Fahrbahn 6,4 °C · gemessen vor 20 min/);
 assert.match(d.rows[0].title,/Nord L32 \(A1\)/);assert.equal(d.rows[1].tone,'warn');
 assert.equal(roadStationDetails({stations:null},{obs:null,local:null},now),null);
});

test('3.9.9 Kachelvorrat: Abbruch durch neuen Plan verwirft keinen Download, Wiederholung, Grenze', async () => {
  const { makeTileStore } = await import('../map-engine.js?v=3.9.10');
  const calls = []; const pending = new Map();
  const get = (url) => { calls.push(url); return new Promise((res, rej) => pending.set(url, { res, rej })); };
  const store = makeTileStore({ get, parallel: 2, wait: async () => {} });
  const tick = () => new Promise((r) => setTimeout(r, 0)), quiet = (p) => (p.catch(() => {}), p);
  // Plan 1 fordert a an und bricht ab (neuer Plan), Plan 2 fordert a erneut an: nur ein Download.
  const c1 = new AbortController();
  const first = store.load('a', c1.signal); c1.abort();
  await assert.rejects(first, { name: 'AbortError' });
  const second = store.load('a', new AbortController().signal);
  await tick();
  assert.equal(calls.length, 1);
  pending.get('a').res('bild-a');
  assert.equal(await second, 'bild-a');
  assert.equal(await store.load('a'), 'bild-a'); assert.equal(calls.length, 1, 'Treffer im Vorrat lädt nicht neu');
  // Höchstens 2 gleichzeitig.
  quiet(store.load('b')); quiet(store.load('c')); quiet(store.load('d'));
  await tick();
  assert.deepEqual(calls.slice(1), ['b', 'c']); assert.equal(store.queued(), 1);
  // Serverfehler wird wiederholt, 404 nicht.
  pending.get('b').rej(new Error('tile_http_503')); await new Promise((r) => setTimeout(r, 0));
  pending.get('c').rej(new Error('tile_http_404')); await new Promise((r) => setTimeout(r, 0));
  assert.equal(calls.filter((u) => u === 'b').length, 2, '503 wird wiederholt');
  assert.equal(calls.filter((u) => u === 'c').length, 1, '404 nicht');
  // Niemand wartet mehr auf e: wird nicht gestartet.
  const c2 = new AbortController(); const e = store.load('e', c2.signal); c2.abort(); await assert.rejects(e);
  pending.get('d').res('d'); pending.get('b').res('b'); await tick(); await tick();
  assert.ok(!calls.includes('e'), 'verwaiste Kachel wird nicht geladen');
});

test('3.9.10 Kachelvorrat: neues Radarbild trotz gleicher Adresse, kein Bild älter als 5 min', async () => {
  const { makeTileStore } = await import('../map-engine.js?v=3.9.10');
  let now = 0; const calls = [];
  const store = makeTileStore({ get: async (u) => { calls.push(u); return 'bild' + calls.length; }, wait: async () => {}, clock: () => now, maxAge: 1000 });
  assert.equal(await store.load('https://dwd/x', undefined, '00:25'), 'bild1');
  assert.equal(await store.load('https://dwd/x', undefined, '00:25'), 'bild1', 'gleiches Radarbild aus dem Vorrat');
  assert.equal(await store.load('https://dwd/x', undefined, '00:30'), 'bild2', 'neues Radarbild, gleiche Adresse: neu laden');
  assert.deepEqual(calls, ['https://dwd/x', 'https://dwd/x'], 'geladen wird immer die Adresse');
  now = 1500; assert.equal(await store.load('https://dwd/x', undefined, '00:30'), 'bild3', 'nach maxAge neu laden');
});
