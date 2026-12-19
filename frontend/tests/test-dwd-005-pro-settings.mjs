// DWD-005 S9 · PRO-Einstellungen aus der nativen Konfiguration (Standard 30 km / auto).
import test from 'node:test';
import assert from 'node:assert/strict';
import {proSettings,validateConfiguration} from '../configuration-model.js';
const h=pro=>({states:{'sensor.wetterstation_konfiguration':{state:'3',attributes:{config:pro===undefined?undefined:{schema:1,sources:{},parameters:{},helpers:{},lightning:{enabled:false,radius_km:10,timeout_minutes:30},pro}}}}});
test('defaults, stored values and invalid values',()=>{
assert.deepEqual(proSettings({}),{radius:30,lightningSource:'auto'});
assert.deepEqual(proSettings(h({observation_radius_km:50,lightning_source:'local'})),{radius:50,lightningSource:'local'});
assert.deepEqual(proSettings(h({observation_radius_km:500})),{radius:30,lightningSource:'auto'});
});
