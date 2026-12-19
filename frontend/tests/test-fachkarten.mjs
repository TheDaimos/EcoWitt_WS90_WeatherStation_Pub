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
