import test from 'node:test';
import assert from 'node:assert/strict';
import {GRAPHIC_MASTERS,graphicAsset,graphicPath,graphicQualityMarkup,graphicQualityKey,readGraphicQuality,saveGraphicQuality,paintGraphicQuality} from '../graphic-quality.js';
test('exact master tiers, alpha-cutout chevron, no fabricated versions',()=>{
 // V3.9.2: the 16 moon/blood-moon images are no quality masters any more (Dynamic Lunar Engine, two masters).
 assert.equal(GRAPHIC_MASTERS.size,3);
 for(const n of ['moon-0','moon-4','astronomy/blood-moon/blood-moon-04-total-bright'])assert.equal(graphicPath(n,'high'),null);
 // V3.9.2 adopts the 3.8.67 FINAL hybrid: Extra High as lossless WebP, no PNG in the installation.
 for(const n of GRAPHIC_MASTERS){assert.match(graphicPath(n,'normal'),n==='wsp-brand-lockup'?/^quality\/high\//:/^quality\/normal\//);assert.match(graphicPath(n,'high'),/^quality\/high\//);assert.match(graphicPath(n,'extra'),/^quality\/extra\/.+\.webp\?/);}
 assert.match(graphicPath('system-chevron-silver','high'),/system-chevron-left.webp/);assert.equal(graphicPath('temperature','extra'),null);
 assert.equal(graphicPath('https://example.test/assets/quality/normal/system-chevron-left.webp?v=3.8.17','extra'),graphicPath('system-chevron-left','extra'));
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
 const image={src:'http://example.test/assets/quality/high/system-chevron-left.webp',getAttribute(){return this.src}},other={src:'http://example.test/assets/temperature.webp',getAttribute(){return this.src}};
 paintGraphicQuality({querySelectorAll:()=>[image,other]},'normal');assert.match(image.src,/quality\/normal\/system-chevron-left.webp/);assert.match(other.src,/temperature.webp$/);
});
