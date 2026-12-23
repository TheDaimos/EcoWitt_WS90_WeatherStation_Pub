// F2/F3/F5 · Fachkarten: reine Auswertungen (ohne Netz).
import test from 'node:test';
import assert from 'node:assert/strict';
import {seriesPoints,iceRiskSeries,iceSummary,precipSummary,chartSVG,fachkarteMarkup} from '../fachkarten.js';
const H=3600000,now=Date.parse('2026-12-19T18:00:00Z');
const res=vals=>({records:vals.map((v,h)=>({value:v,valid_at:new Date(now+h*H).toISOString()}))});
test('series points sorted, past dropped, null kept as gap',()=>{const p=seriesPoints({records:[{value:1,valid_at:new Date(now+H).toISOString()},{value:null,valid_at:new Date(now).toISOString()},{value:5,valid_at:new Date(now-3*H).toISOString()}]},now);assert.deepEqual(p.map(x=>x.v),[null,1]);});
test('ice risk from SWSMOS codes and temperature',()=>{
 const cond=seriesPoints(res([1,2,2,4,5,6,1]),now),temp=seriesPoints(res([2,1,0.3,-1,-1,-2,3]),now);
 const r=iceRiskSeries(cond,temp);assert.deepEqual(r.map(x=>x.v),[0,1,2,2,3,4,0]);
 const s=iceSummary(r,now);assert.equal(s.current,'Gering');assert.equal(s.trend,'Zunehmend');assert.equal(s.begin,now+2*H);assert.deepEqual(s.peak,[now+5*H,now+5*H]);assert.equal(s.max,'Akut');
 assert.ok(s.factors.includes('Glatteis'));
});
test('precip summary: begin, duration, sum, trend',()=>{
 const rr=seriesPoints(res([0,0,0.3,1.2,2.1,0.8,0,0,0,0,0,0]),now),pr=seriesPoints(res([10,20,55,80,85,70,40,20,10,10,10,10]),now);
 const s=precipSummary(rr,pr);assert.equal(s.begin,now+2*H);assert.equal(s.hours,4);assert.ok(Math.abs(s.sum-4.4)<1e-9);assert.equal(s.maxProb,85);assert.equal(s.probAtBegin,55);
 assert.equal(precipSummary(seriesPoints(res([0,0,0]),now),[]).trend,'Trocken');assert.equal(precipSummary([],[]),null);
});
test('markup escapes and renders empty chart notice',()=>{
 const html=fachkarteMarkup({title:'<x>',subtitle:'s',kpis:[{icon:'a',label:'L',value:'V'}],chart:{title:'C',svg:chartSVG([],{from:now,to:now+H})},rows:[],footer:'f'});
 assert.match(html,/&lt;x&gt;/);assert.match(html,/Keine Verlaufsdaten/);
});
import {precipClass,fogHint} from '../fachkarten.js';
test('region helpers: precipitation class and local fog hint',()=>{
 assert.equal(precipClass(0),'Trocken');assert.equal(precipClass(0.5),'Leicht');assert.equal(precipClass(2),'Mäßig');assert.equal(precipClass(6),'Stark');assert.equal(precipClass(NaN),null);
 assert.equal(fogHint(3,2.4,97),'Lokal möglich');assert.equal(fogHint(3,1,80),'Dunst möglich');assert.equal(fogHint(8,2,60),'Kein Hinweis');assert.equal(fogHint(null,1),null);
});
import {nowcastPoints,nowcastSummary,rateClass} from '../fachkarten.js';
test('radar nowcast summary: begin, duration window, peak, mm',()=>{
 const t0=Date.parse('2026-12-19T17:00:00Z'),M=60000;
 const res={series:Array.from({length:25},(_,i)=>({valid_at:new Date(t0+i*5*M).toISOString(),rate_mm_h:i<5?0:i<13?(i===8?6:1.2):0,kind:i?'forecast':'observation'}))};
 const s=nowcastSummary(nowcastPoints(res));
 assert.equal(s.raining,false);assert.equal(s.begin,t0+25*M);assert.equal(s.durationMin,40);assert.equal(s.peak.cls,'Mäßig');assert.equal(s.peak.v,6);
 assert.ok(Math.abs(s.mm-(7*1.2+6)*5/60)<1e-9);
 assert.equal(rateClass(0),'Trocken');assert.equal(rateClass(12),'Stark');
 const wet=nowcastSummary(nowcastPoints({series:[{valid_at:new Date(t0).toISOString(),rate_mm_h:2},{valid_at:new Date(t0+5*M).toISOString(),rate_mm_h:2}]}));
 assert.equal(wet.raining,true);assert.equal(wet.openEnd,true);
 assert.equal(nowcastSummary([]),null);
});
import {cached,FK_FRESH_MS,FK_MAX_AGE_MS} from '../fachkarten.js';
test('fachkarten buffer: instant answer from cache, background refresh after 5 min',async()=>{
 const c={};let n=0;const load=()=>Promise.resolve(++n);
 assert.equal(await cached(c,'k',load,0),1);
 assert.equal(await cached(c,'k',load,Date.now()+1000),1);assert.equal(n,1);
 const v=await cached(c,'k',load,Date.now()+FK_FRESH_MS+1);assert.equal(v,1);await new Promise(r=>setTimeout(r,5));assert.equal(n,2);
 assert.equal(await cached(c,'k',load,Date.now()+FK_MAX_AGE_MS+1),3);
});
import {ownRainRate} from '../fachkarten.js';
test('own station rain rate falls back to AIE measurements',()=>{
 const mk=(entities,attrs)=>({_config:{entities},_state:k=>undefined,_hass:{states:{'sensor.wetterstation_wetterzustand':{state:'x',attributes:{messwerte:attrs}}}}});
 assert.equal(ownRainRate(mk({},{rain_rate:null,rain5:0.3})),3.6);
 assert.equal(ownRainRate(mk({},{rain_rate:1.2,rain5:0.3})),1.2);
 assert.equal(ownRainRate(mk({},{})),null);
 assert.equal(ownRainRate({_state:()=>({state:'2.5'})}),2.5);
});
test('gaps and trace amounts cannot become a dry forecast',()=>{
 assert.equal(precipSummary(seriesPoints(res([null,null]),now),[]),null);
 assert.equal(precipSummary(seriesPoints(res([0,null,0]),now),[]).trend,null);
 assert.equal(precipSummary(seriesPoints(res([0,0.04,0]),now),[]).trend,'Niederschlagsspuren');
 const points=[{t:now,v:0,kind:'observation'},{t:now+300000,v:null,kind:'forecast'},{t:now+600000,v:0,kind:'forecast'}];
 assert.equal(nowcastSummary(points).trend,null);
 assert.doesNotMatch(chartSVG(points,{from:now,to:now+600000,step:300000}),/stroke-width="3.4"/);
 assert.match(chartSVG(points.map(p=>({...p,v:0})),{from:now,to:now+600000,step:300000}),/stroke-width="3.4"/);
});
import {withLocal} from '../fachkarten.js';
test('local drizzle overrides a dry radar headline; saturation adds a notice',()=>{
 const args={kpis:[{label:'Erwarteter Regenbeginn',value:'Kein Niederschlag bis 18:00'}],rows:[{label:'Prognostizierte Entwicklung',value:'Trocken'}],notice:''};
 const r=withLocal({rain:true,drizzle:true,saturated:true,humidity:99},args);
 assert.equal(r.kpis[0].value,'Nieselregen');assert.match(r.kpis[0].sub,/Radar ohne Echo/);assert.equal(r.rows[0].value,'Niesel/Regen am Standort');
 const s=withLocal({rain:false,saturated:true,humidity:99},args);
 assert.equal(s.kpis[0].value,'Kein Niederschlag bis 18:00');assert.match(s.notice,/99 %/);
 assert.equal(withLocal({rain:false,saturated:false},args),args);
});
import {warningStatusText} from '../fachkarten.js';
test('warning status text matches the real snapshot states',()=>{
 assert.equal(warningStatusText({status:'no_matching_warnings'}).value,'Keine');
 assert.equal(warningStatusText({status:'partial',reason:'missing_geometry'}).sub,'Gebiet nicht vollständig zuordenbar');
 assert.equal(warningStatusText({status:'warnings',count:2}).value,'2 Meldungen');
 assert.equal(warningStatusText({status:'not_checked'}).value,'Wird geprüft …');
 assert.equal(warningStatusText({status:'unsupported'}).value,'Nicht verfügbar');
});
