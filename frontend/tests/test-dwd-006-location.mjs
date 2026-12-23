// DWD-006 S5 · location ID `home` (no visible change, WR request shape unchanged)
import test from 'node:test';
import assert from 'node:assert/strict';
import {locationContext,HOME_LOCATION} from '../pro-diagnostics.js?v=3.8.54';
test('home is the only location today; invalid or unknown IDs yield nothing',()=>{
 const h={config:{latitude:53,longitude:10,time_zone:'Europe/Berlin'}};
 assert.equal(HOME_LOCATION,'home');
 assert.deepEqual(locationContext(h),{id:'home',kind:'ha_home',origin:'ha_config',latitude:53,longitude:10,timezone:'Europe/Berlin'});
 assert.equal(locationContext(h,'phone'),null);assert.equal(locationContext({config:{latitude:99,longitude:10}}),null);assert.equal(locationContext({}),null);
});
