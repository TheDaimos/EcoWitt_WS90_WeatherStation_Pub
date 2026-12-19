// DWD-003 R1 · Glättebewertung mit den gemeinsamen Fällen (auch für die Python-Sensoren).
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {assessRoad} from '../dwd-road.js';
const cases=JSON.parse(readFileSync(new URL('../../tests/fixtures/dwd-road-cases.json',import.meta.url)));
for(const c of cases)test(c.name,()=>{const r=assessRoad(c.in);assert.equal(r.level,c.level);assert.equal(r.kind,c.kind);if(c.road_condition)assert.equal(r.road_condition,c.road_condition);assert.equal(r.slippery_possible,c.level!=='none');assert.ok(r.label);});
