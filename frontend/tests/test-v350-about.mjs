import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {LICENSE_TEXT,PRODUCT_NAME,displayStationTitle,aboutContent,projectHubContent,aboutNavigation,licenseContent} from '../about.js';
const root=new URL('../../',import.meta.url),read=p=>readFileSync(new URL(p,root));
assert.equal(PRODUCT_NAME,'Weather Station Premium');
for(const v of [undefined,'','Wetter Station Premium','Wetterstation Premium','Weather Station Premium'])assert.equal(displayStationTitle(v),PRODUCT_NAME);
for(const v of ['Wetterstation','Garten','Ecowitt WS90','Individuelle Station'])assert.equal(displayStationTitle(v),v);
assert.equal(LICENSE_TEXT,read('LICENSE').toString('utf8'));
assert.equal(createHash('sha256').update(LICENSE_TEXT).digest('hex'),'b4ff50b4b8e34b3d4438873aeb35f32d64fa0c4c9ffc75bdd0869da85d2996c2');
assert.deepEqual(read('LICENSE'),read('LICENSE.md'));
for(const p of ['LICENSE','LICENSE.md','AUTHORS.md','COPYRIGHT.md','BRANDING.md','THIRD_PARTY_NOTICES.md'])assert.deepEqual(read(p),read('custom_components/weather_station_premium/'+p),p);
assert.match(read('README.md').toString('utf8').slice(0,200),/Originalentwicklung und ursprünglicher Urheber: Christian Köhler/);
assert.match(LICENSE_TEXT,/ausnahmslos an erster Stelle/);
assert.match(LICENSE_TEXT,/keine OSI-anerkannte/);
const logo=read('frontend/assets/ck-logo.webp');assert.equal(logo.length,44912);assert.equal(createHash('sha256').update(logo).digest('hex'),'06494891eab4ee0a56971dd7f505da083a2c4b004d87a8c780afae3ae69c3e51');assert.deepEqual(logo,read('custom_components/weather_station_premium/www/runtime/assets/ck-logo.webp'));
const c={frontendVersion:'3.6.12 DEV',_hass:{states:{sensor:{}}}},asset=x=>'local/'+x+'.webp';
const output=aboutContent(c,asset),nav=aboutNavigation(asset),legal=licenseContent(c);
assert.equal(output,projectHubContent(asset,c.frontendVersion));assert.equal((output.match(/data-project=&quot;/g)||[]).length,6);
assert(output.includes('project-hub-wsp.png'));assert(output.includes('weather-router-pub'));assert(output.includes('aurora-borealis-pub'));assert(output.includes('deploy-relay-agent-pub'));assert(output.includes('GitHub · privat'));assert(!output.includes('gps-cat-and-dog-tracker-dev'));assert(!output.includes('&lt;script'));assert(output.includes('sandbox="allow-same-origin allow-scripts allow-popups allow-popups-to-escape-sandbox"'));assert(output.includes('Content-Security-Policy'));assert(output.includes("script-src &#39;none&#39;")||output.includes("script-src 'none'")||output.includes("script-src &#x27;none&#x27;"));assert(output.includes('object-src'));
assert(output.includes('Mit &lt;strong&gt;Weather Station Premium&lt;/strong&gt; werden lokale Wetterdaten verständlich erlebbar.'));assert(output.includes('Konzept und Entwicklung: Christian Köhler'));assert(!output.includes('Vollständige Lizenzbedingungen'));assert(nav.includes('data-aie-tab="license"'));assert(nav.includes('info.webp'));assert(nav.includes('close-premium.webp'));
assert.match(legal,/data-wsp-author/);assert.match(legal,/Der ursprüngliche Urheber muss in allen projektbezogenen Urheber- und Mitwirkendenlisten an erster Stelle genannt werden\./);assert.match(legal,/3.6.12 DEV/);assert.equal((legal.match(/<h4>/g)||[]).length,7);assert(!legal.includes('data-aie-save'));assert(!legal.includes('data-aie-toggle'));
for(const [name,digest] of [['project-hub-icons.webp','28c1f3e5d6d8ee1d335fff677361dc4b9cbad9abb19dc06e7d469d5066d63271'],['project-hub-wsp.png','a0e9ebe11536b31232f5a116e1de2762e565ea94c65fa4e76ecee53d6214b48c']]){const raw=read('frontend/assets/'+name);assert.equal(createHash('sha256').update(raw).digest('hex'),digest);assert.deepEqual(raw,read('custom_components/weather_station_premium/www/runtime/assets/'+name));}
console.log('PASS license/author/brand parity, 7 license sections, exact original logo and custom title preservation');

assert(output.includes('Home Assistant · Dashboard-Tipps'));assert(!output.includes('Dashboard-Ressource'));assert(!output.includes('JavaScript-Modul'));assert(!output.includes('resource_mode:'));assert(output.includes('Die native Integration stellt die Karte automatisch bereit.'));assert(output.includes('menu-copy-scroll.webp'));assert.equal((output.match(/data-wsp-copy=&quot;/g)||[]).length,3);
assert.equal(createHash('sha256').update(read('frontend/assets/menu-copy-scroll.webp')).digest('hex'),'d269784528e9da0aa2fdfee8252300e709c7415a76a57291071085342cf192c4');assert.deepEqual(read('frontend/assets/menu-copy-scroll.webp'),read('custom_components/weather_station_premium/www/runtime/assets/menu-copy-scroll.webp'));
console.log('PASS offline dashboard guide, three exact-copy controls and original gold scroll asset');

assert.equal(createHash('sha256').update(read('frontend/assets/wsp-header-emblem.webp')).digest('hex'),'c84ed7f40c05eae2ec7ce20c90487f962581689e6054b587d250443672de287f');assert.deepEqual(read('frontend/assets/wsp-header-emblem.webp'),read('custom_components/weather_station_premium/www/runtime/assets/wsp-header-emblem.webp'));
