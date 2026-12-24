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
test('five OpenFreeMap styles plus four premium styles (3.8.45, approved), positron default, unknown falls back',()=>{
 assert.deepEqual(Object.keys(MAP_STYLES),['positron','liberty','bright','dark','fiord','platin','bronze','graphit','mitternacht']);assert.equal(MAP_STYLE_DEFAULT,'positron');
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
import {radarFromMosaic} from '../dwd-map.js';
import {radarMosaicRequest} from '../pro-diagnostics.js';
import {radarHaloUrl,radarHaloWmsRequest} from '../radar-halo.js';
test('radar via resolve_mosaic (same path as GewitterRadar)',()=>{
 const q=radarMosaicRequest(53.8,9.9);
 assert.equal(q.type,'weather_router/consumer/resolve_mosaic');assert.equal(q.contract_version,2);assert.equal(q.context.type,'bbox');assert.ok(q.context.west<9.9&&q.context.east>9.9&&q.context.south<53.8&&q.context.north>53.8);
 const r={status:'ready',layers:[{source_id:'x',tile_url:'/api/weather_router/opera_tile/RATE/x/{z}/{x}/{y}.png'},{source_id:'dwd',tile_url:'https://maps.dwd.de/geoserver/dwd/wms?bbox={bbox-epsg-3857}',times:{valid_at:'2026-12-20T22:30:00Z'}}]};
 const m=radarFromMosaic(r);assert.equal(m.tile_url,r.layers[1].tile_url);assert.equal(m.data_time,'2026-12-20T22:30:00Z');
 assert.equal(radarFromMosaic({status:'unavailable',layers:[]}),null);
 assert.equal(radarFromMosaic({status:'ready',layers:[{tile_url:'https://a/{z}',raster_plan:{plan_complete:false}}]}),null);
});
test('mosaic follows viewport, and halo preserves WMS pixel scale across tile borders',()=>{
 const viewport={west:7,south:49,east:12,north:53};
 assert.deepEqual(radarMosaicRequest(51,9,viewport).context,{type:'bbox',...viewport,focus:{latitude:51,longitude:9}});
 const base='https://maps.dwd.de/geoserver/dwd/wms?request=GetMap&format=image%2Fpng&srs=EPSG%3A3857&transparent=true&width=256&height=256&bbox=';
 assert.match(radarHaloUrl(base+'{bbox-epsg-3857}'),/^wsp-radar-halo:\/\//);
 const grown=radarHaloWmsRequest(base+'0,0,256,256'),url=new URL(grown.url);
 assert.equal(url.searchParams.get('bbox'),'-12,-12,268,268');assert.equal(url.searchParams.get('width'),'280');
 assert.equal(radarHaloUrl('https://tiles.example/{z}/{x}/{y}.png'),null);
});
import {recolorStyle,MAP_STYLES as MS} from '../dwd-map.js';
test('premium styles recolor an OpenFreeMap style without touching sources',()=>{
 const base={version:8,sources:{openmaptiles:{type:'vector',url:'https://x'}},layers:[{id:'background',type:'background',paint:{'background-color':'#fff'}},{id:'water',type:'fill','source-layer':'water',paint:{'fill-color':'#00f'}},{id:'highway_major_casing',type:'line','source-layer':'transportation',paint:{'line-color':'#000'}},{id:'place_city',type:'symbol',layout:{'text-field':'{name}'},paint:{}}]};
 const pal=MS.mitternacht.palette,st=recolorStyle(base,pal);
 assert.equal(st.layers[0].paint['background-color'],pal.land);assert.equal(st.layers[1].paint['fill-color'],pal.water);
 assert.equal(st.layers[2].paint['line-color'],pal.roadCase);assert.equal(st.layers[3].paint['text-color'],pal.text);
 assert.deepEqual(st.sources,base.sources);assert.equal(base.layers[0].paint['background-color'],'#fff');
 for(const k of ['platin','bronze','graphit','mitternacht'])assert.ok(MS[k].palette&&/^https:\/\/tiles\.openfreemap\.org\//.test(MS[k].url));
});
import {mapFeatures as mf} from '../dwd-map.js';
test('motion arrow points from upstream to home, rain dot at nearest wet distance',()=>{
 const f=mf({lat:53.8,lon:9.9,radius:100,motion:{motion:{status:'ok',from_deg:225},track:{nearest_wet_km:40}}});
 const shaft=f.motion.features.find(x=>x.properties.part==='shaft').geometry.coordinates;
 assert.ok(shaft[0][0]<9.9&&shaft[0][1]<53.8);           // starts south-west
 const rain=f.motion.features.find(x=>x.properties.part==='rain');assert.equal(rain.properties.km,40);
 assert.equal(mf({lat:53.8,lon:9.9}).motion.features.length,0);
 assert.equal(mf({lat:53.8,lon:9.9,motion:{motion:{status:'not_assessable'}}}).motion.features.length,0);
});
import {stationLabel,mapFeatures as mf2} from '../dwd-map.js';
test('station ring on the map: labels and points',()=>{
 const st=[{station_id:'1',name:'Quickborn',latitude:53.73,longitude:9.9,distance_km:12,temperature_c:1.46,wind_gust_kmh:72.4,precipitation_10min_mm:0.1},{station_id:'2',latitude:null,longitude:1}];
 assert.equal(stationLabel(st[0]),'1,5 °C · Böe 72 · 0,6 mm/h');
 const f=mf2({lat:53.8,lon:9.9,stations:st});assert.equal(f.stations.features.length,1);assert.equal(f.stations.features[0].properties.gust,72.4);
 assert.equal(mf2({lat:53.8,lon:9.9}).stations.features.length,0);
});
test('river gauges on the map, red when above mean high water',()=>{
 const f=mf2({lat:53.1,lon:8.5,gauges:[{name:'BREMEN',water:'WESER',latitude:53.08,longitude:8.81,water_level_cm:712,trend:'steigend',state_mnw_mhw:'high'}]});
 assert.equal(f.gauges.features[0].properties.label,'WESER 712 cm ↑');assert.equal(f.gauges.features[0].properties.high,1);
});
import {radarTileTemplate,radarCoreUrl} from '../radar-halo.js';
test('radar tiles are requested at 512 px and radar plus halo share one WMS image',()=>{
 const base='https://maps.dwd.de/geoserver/dwd/wms?service=WMS&request=GetMap&format=image%2Fpng&srs=EPSG%3A3857&transparent=true&width=256&height=256&bbox={bbox-epsg-3857}&time=2026-12-24T01:45:00Z';
 const t=radarTileTemplate(base);assert.equal(t.size,512);assert.match(t.url,/width=512&height=512/);assert.match(t.url,/\{bbox-epsg-3857\}/);
 assert.equal(radarTileTemplate('https://tiles.example/{z}/{x}/{y}.png').size,256);
 assert.match(radarCoreUrl(t.url),/^wsp-radar-core:\/\//);
 const a=radarHaloWmsRequest(radarCoreUrl(t.url).slice(17).replace('{bbox-epsg-3857}','0,0,512,512')),b=radarHaloWmsRequest(radarHaloUrl(t.url).slice(17).replace('{bbox-epsg-3857}','0,0,512,512'));
 assert.equal(a.url,b.url);assert.equal(new URL(a.url).searchParams.get('width'),'536');
});
import {operaLayerFromMosaic,operaProtocolUrl,parseOperaProtocolUrl} from '../radar-opera.js';
import {operaPlan,radarFromMosaic as rfm} from '../dwd-map.js';
import {operaPolicyFromMosaic,operaProtectedRects} from '../radar-composite.js';
const DWD={source_id:'dwd/radar_precipitation',tile_url:'https://maps.dwd.de/geoserver/dwd/wms?request=GetMap&format=image%2Fpng&srs=EPSG%3A3857&transparent=true&width=256&height=256&bbox={bbox-epsg-3857}',coverage:{west:1.4,south:45.6,east:17.0,north:56.2},times:{valid_at:'2026-12-24T01:45:00Z'}};
const OPERA={source_id:'opera/opera_rate_raster',tile_url:'/api/weather_router/opera_tile/RATE/20261224T011500Z/{z}/{x}/{y}.png',render:{tile_size:256,max_zoom:8},times:{valid_at:'2026-12-24T01:15:00Z'}};
/* NoData-Maske 2×1 über das DWD-Gebiet: links (westlich 9,2°) misst DWD, rechts (östlich) nicht. */
const MASK={kind:'dwd_wcs_nodata_v1',valid_at:'2026-12-24T01:45:00Z',reference_at:'2026-12-24T01:45:00Z',width:2,height:1,bounds:[1.4,45.6,17.0,56.2],bits:btoa(String.fromCharCode(0b10))};
test('DWD is primary; WR-buffered OPERA only where WR says DWD has no measurement, or as fallback',()=>{
 const mosaic={status:'ready',layers:[{...OPERA,draw_exclusions:[{scope:'bbox',bbox:DWD.coverage,dwd_mask_source:'dwd/radar_precipitation'}]},{...DWD,dwd_nodata_mask:MASK}]};
 const r=rfm(mosaic),o=operaLayerFromMosaic(mosaic);o.policy=operaPolicyFromMosaic(mosaic);
 assert.equal(o.data_time,'2026-12-24T01:15:00Z');assert.ok(o.policy.dwd_nodata_mask);
 const plan=operaPlan(r,o);assert.equal(plan.role,'outside');assert.equal(plan.released,true);assert.match(plan.url,/^wsp-radar-opera:\/\/p[0-9a-z]+\|\/api\//);
 assert.equal(operaPlan(null,o).role,'fallback');assert.match(operaPlan(null,o).url,/^wsp-radar-opera:\/\/-\|/);
 assert.equal(operaLayerFromMosaic({layers:[{...OPERA,tile_url:'https://evil/x/{z}/{x}/{y}.png'}]}),null);
 assert.equal(operaProtocolUrl('/api/other/{z}/{x}/{y}.png'),null);
 const t=parseOperaProtocolUrl(plan.url.replace('{z}/{x}/{y}','5/16/10'));assert.deepEqual([t.z,t.x,t.y],[5,16,10]);assert.equal(t.path.includes('token'),false);
 /* Kachel z5/16/10 (0–11,25°O, 48,9–55,8°N): westlicher Teil bleibt DWD (OPERA geleert), östlich von 9,2° darf OPERA zeigen. */
 const rows=operaProtectedRects(o.policy,{z:5,x:16,y:10},256);
 const covered=new Set();for(const q of rows)if(q.sy===128)for(let x=q.sx;x<q.sx+q.sw;x++)covered.add(x);
 assert.ok(covered.has(100));assert.ok(!covered.has(240));
 /* Ohne Maske (älterer WR): ganzes DWD-Rechteck geschützt. */
 const noMask=operaPlan(r,{...o,policy:operaPolicyFromMosaic({layers:[{...OPERA,draw_exclusions:[{scope:'bbox',bbox:DWD.coverage}]},DWD]})});
 assert.equal(noMask.released,false);
 /* Weit östlich außerhalb DWD: nichts geleert. */
 assert.equal(operaProtectedRects(o.policy,{z:5,x:19,y:10},256).length,0);
});
test('mosaic request asks WR for the spatial contract (tile_zoom, raster_contract 2)',()=>{
 const q=radarMosaicRequest(53.6,9.9,{west:5,south:47,east:15,north:55},6);
 assert.equal(q.context.tile_zoom,6);assert.equal(q.context.raster_contract,2);assert.equal(q.limits.max_tile_requests,128);
});
