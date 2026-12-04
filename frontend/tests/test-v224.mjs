import assert from 'node:assert/strict';
import {aieEffect,weatherWeight,journalSegments} from '../aie.js';
const c=(main,others,fields,over={})=>({_config:{},_hass:{states:{'sensor.wetterstation_wetterzustand':{state:main,attributes:{nebenzustaende:others,messwerte:fields}},'input_text.wsp_aie_effects':{state:JSON.stringify(over)}}}});
const f={temperature:-2.4,humidity:97,dew_delta:.4,wind10:0};
for(const [card,expected] of [[c('ice',['mist_possible','hoarfrost_possible'],f),'frost'],[c('fog_possible',[],{temperature:5,humidity:99,dew_delta:.1,wind10:0}),'fog'],[c('ice',['mist_possible'],f,{frost:'clear'}),'clear'],[c('unknown',[],{}),null],[c('heavy_rain',['ice'],f),'rain'],[c('snow_possible',['ice'],f),'snow'],[c('freezing_rain_possible',['snow_possible'],f),'frost']])assert.equal(aieEffect(card),expected);
assert(weatherWeight('fog_possible',{humidity:99,dew_delta:.1,wind10:0})>weatherWeight('fog_possible',{humidity:90,dew_delta:2,wind10:8}));
assert(weatherWeight('ice',f)>weatherWeight('mist_possible',f));
console.log('PASS: seven effect assignments and two weight comparisons');
