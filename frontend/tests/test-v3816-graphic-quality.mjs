import test from 'node:test';
import assert from 'node:assert/strict';
import {GRAPHIC_MASTERS,graphicAsset,graphicPath,graphicQualityMarkup,graphicQualityKey,readGraphicQuality,saveGraphicQuality,paintGraphicQuality} from '../graphic-quality.js';
test('exact master tiers, alpha-cutout chevron, no fabricated versions',()=>{
 assert.equal(GRAPHIC_MASTERS.size,19);
 for(const n of GRAPHIC_MASTERS){assert.match(graphicPath(n,'normal'),n==='wsp-brand-lockup'?/^quality\/high\//:/^quality\/normal\//);assert.match(graphicPath(n,'high'),/^quality\/high\//);assert.match(graphicPath(n,'extra'),/\.png\?/);}
 assert.match(graphicPath('system-chevron-silver','high'),/system-chevron-left.webp/);assert.equal(graphicPath('temperature','extra'),null);
 assert.equal(graphicPath('https://example.test/assets/quality/normal/moon-1.webp?v=3.8.17','extra'),graphicPath('moon-1','extra'));
 for(const tier of ['normal','high','extra'])for(const state of ['open','closed'])assert.match(graphicAsset('sensor-eye-'+state,tier),new RegExp('/assets/sensor-eye-'+state+'\\.png$'));
});
test('per-card persisted setting, default High, independent of weather size',()=>{
 const map=new Map();globalThis.localStorage={getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v)};
 const a={_config:{storage_key:'a'},_weatherIconSize:'small'},b={_config:{storage_key:'b'}};
 assert.equal(readGraphicQuality(a),'high');assert.notEqual(graphicQualityKey(a),graphicQualityKey(b));
 a._graphicQuality=saveGraphicQuality(a,'extra');assert.equal(readGraphicQuality(a),'extra');assert.equal(readGraphicQuality(b),'high');assert.equal(a._weatherIconSize,'small');
 assert.match(graphicQualityMarkup(a),/data-aie-graphic-quality="extra" aria-pressed="true"/);delete globalThis.localStorage;
});
test('only known image assets update in place, no card rebuild',()=>{
 const image={src:'http://example.test/assets/moon-2.png',getAttribute(){return this.src}},other={src:'http://example.test/assets/temperature.webp',getAttribute(){return this.src}};
 paintGraphicQuality({querySelectorAll:()=>[image,other]},'normal');assert.match(image.src,/quality\/normal\/moon-2.webp/);assert.match(other.src,/temperature.webp$/);
});
