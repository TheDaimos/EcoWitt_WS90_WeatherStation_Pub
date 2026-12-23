// DWD-005 S9 · PRO-Einstellungen aus der nativen Konfiguration (Standard 30 km / auto).
import test from 'node:test';
import assert from 'node:assert/strict';
import {proSettings,validateConfiguration} from '../configuration-model.js';
const h=pro=>({states:{'sensor.wetterstation_konfiguration':{state:'3',attributes:{config:pro===undefined?undefined:{schema:1,sources:{},parameters:{},helpers:{},lightning:{enabled:false,radius_km:10,timeout_minutes:30},pro}}}}});
test('defaults, stored values and invalid values',()=>{
assert.deepEqual(proSettings({}),{radius:30,lightningSource:'auto',roadStationMaxKm:30,gaugesEnabled:false});
assert.deepEqual(proSettings(h({observation_radius_km:50,lightning_source:'local'})),{radius:50,lightningSource:'local',roadStationMaxKm:30,gaugesEnabled:false});
assert.deepEqual(proSettings(h({observation_radius_km:500})),{radius:30,lightningSource:'auto',roadStationMaxKm:30,gaugesEnabled:false});
});
test('road station range: stored, bounds and validation',()=>{
 assert.equal(proSettings(h({road_station_max_km:15})).roadStationMaxKm,15);
 assert.equal(proSettings(h({road_station_max_km:200})).roadStationMaxKm,30);
});
test('gauges need explicit consent in the PRO options',()=>{
 assert.equal(proSettings(h({gauges_enabled:true})).gaugesEnabled,true);
 assert.equal(proSettings(h({gauges_enabled:'ja'})).gaugesEnabled,false);
});
