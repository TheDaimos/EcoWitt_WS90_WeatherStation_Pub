// DWD-005 Stufe 2 · Kartengeometrie und Stilwahl (ohne Netz, ohne WebGL).
import test from 'node:test';
import assert from 'node:assert/strict';
import {destination,circle,mapFeatures,normalizeMapStyle,MAP_STYLES,MAP_STYLE_DEFAULT} from '../dwd-map.js';
test('destination and circle radius are geodesically consistent',()=>{
 const [lon,lat]=destination(53.8,9.97,30,90);assert.ok(Math.abs(lat-53.796)<0.01);assert.ok(lon>10.4&&lon<10.5);
 const ring=circle(53.8,9.97,30,8);assert.equal(ring.length,9);assert.deepEqual(ring[0],ring[8].map((v,i)=>ring[0][i]));
});
test('features: three stage rings, home, strike only with distance and azimuth',()=>{
 const f=mapFeatures({lat:53.8,lon:9.97,radius:30,lightning:{present:true,km:12,azimuth:225}});
 assert.equal(f.rings.features.length,3);assert.equal(f.strike.features.length,1);assert.equal(f.strike.features[0].properties.km,12);
 assert.equal(mapFeatures({lat:53.8,lon:9.97,lightning:{present:true,km:12,azimuth:null}}).strike.features.length,0);
 assert.ok(f.bounds[0][1]<53.8&&f.bounds[1][1]>53.8);
});
test('five styles incl. dark ones, positron default, unknown falls back',()=>{
 assert.deepEqual(Object.keys(MAP_STYLES),['positron','liberty','bright','dark','fiord']);assert.equal(MAP_STYLE_DEFAULT,'positron');
 assert.equal(normalizeMapStyle('fiord'),'fiord');assert.equal(normalizeMapStyle('osm'),'positron');
 assert.ok(Object.values(MAP_STYLES).every(s=>s.url.startsWith('https://tiles.openfreemap.org/styles/')));
});
import {radarFromResolution} from '../dwd-map.js';
test('radar layer only from a ready raster_tile with https tile URL',()=>{
 const ok={status:'ready',resource:{type:'raster_tile',payload:{tile_url:'https://maps.example/{z}/{x}/{y}.png',tile_size:512,attribution:'DWD'}},freshness:{data_time:'2026-12-19T17:00:00Z'}};
 assert.deepEqual(radarFromResolution(ok),{tile_url:'https://maps.example/{z}/{x}/{y}.png',tile_size:512,max_zoom:18,attribution:'DWD',data_time:'2026-12-19T17:00:00Z'});
 assert.equal(radarFromResolution({...ok,status:'unavailable'}),null);
 assert.equal(radarFromResolution({...ok,resource:{type:'raster_tile',payload:{tile_url:'http://x/{z}'}}}),null);
 assert.equal(radarFromResolution({...ok,resource:{type:'value',payload:{}}}),null);
});
