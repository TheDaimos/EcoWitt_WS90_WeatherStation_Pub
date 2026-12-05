import assert from 'node:assert/strict';
import {SOURCE_SPECS,normalizeConfiguration,validateConfiguration,sourceStatus} from '../frontend/configuration-model.js';
import {exportConfiguration,parseConfigurationYAML} from '../frontend/configuration-center.js';
const sources=Object.fromEntries(Object.entries(SOURCE_SPECS).filter(([,s])=>!s.optional_group).map(([k])=>[k,{entity:'',mode:'disabled'}]));
sources.temperature={entity:'sensor.synthetic_outdoor',mode:'entity'};
const old={schema:1,sources,parameters:{heat:31},helpers:{sensitivity:'Normal'},effects:{},lightning:{enabled:false,radius_km:10,timeout_minutes:30}};
const upgraded=normalizeConfiguration(old);
assert.equal(Object.keys(old.sources).length,23);assert.equal(Object.keys(upgraded.sources).length,31);
assert.deepEqual(upgraded.sources.temperature,old.sources.temperature);assert.deepEqual(validateConfiguration(upgraded),[]);
const imported=parseConfigurationYAML(exportConfiguration(old));assert.deepEqual(imported,upgraded);
for(const [id,kind,state,unit,expected] of [['lightning_distance','distance','unknown','km','no_event'],['lightning_distance','distance','unavailable','km','unavailable'],['lightning_counter','counter','0',null,'ready'],['co2','co2','800','ppm','ready'],['co2','co2','800','ppb','unit'],['voc','voc','20','µg/m³','unit']]){
 const entity='sensor.synthetic_'+id,h={states:{[entity]:{state,attributes:{unit_of_measurement:unit}}}};
 assert.equal(sourceStatus({entity,mode:'entity'},SOURCE_SPECS[id],h).status,expected);
}
console.log('PASS 23→31 non-destructive import/export, optional defaults and event-specific statuses');
