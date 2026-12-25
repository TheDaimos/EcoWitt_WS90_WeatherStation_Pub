import test from 'node:test';
import assert from 'node:assert/strict';
import {activeMessageRows,activeMessageSummary,messagesDropdown,messagesPanel,updateHazardMessages,paintDwdMessages,dwdMessagesClick} from '../dwd-messages.js';
import {assessHazards} from '../hazards.js';
const now=Date.parse('2026-12-25T12:00Z');
const w=(id,headline,over={})=>({id,headline,event:headline,from:'2026-12-25T11:00Z',until:'2026-12-25T13:00Z',relevance:'local',level:2,...over});
test('fog indication and forecast are not active warnings',()=>{
 const hazards=assessHazards({flags:['fog_possible'],forecast:[{id:'fog'}]});
 assert.deepEqual(activeMessageRows({hazards,now}),[]);
 assert.match(messagesDropdown(0,[],{}),/keine neuen/);
});
test('official distinct IDs, unknown hazard, regional scope, stale and expiry; no same-type measurement duplicate',()=>{
 const snapshot={status:'stale',items:[w('a','NEBEL'),w('b','NEBEL',{level:3}),w('unknown','ANDERE WARNUNG'),w('a','NEBEL'),w('expired','GLÄTTE',{until:'2026-12-25T11:30Z'})]};
 const regional=[w('r','STURMBÖEN',{relevance:'regional',status:'actual',message_type:'alert',source_semantics:'warning_authority',level:4}),w('x','STURMBÖEN',{relevance:'outside'})];
 const rows=activeMessageRows({snapshot,regional,now,hazards:[{id:'fog',source:'measured'},{id:'flood',source:'measured',title:'Hochwasser',detail:'Pegel hoch'}]});
 assert.deepEqual(rows.map(x=>x.id),['r','b','a','unknown','measurement:flood']);
 assert.equal(rows.at(-1).title,'Erhöhter Pegel');assert.equal(activeMessageSummary(rows).tone,'extreme');
 assert.equal(activeMessageSummary(rows).label,'4 Warnungen · 1 Messhinweis · zuletzt bekannt');
 const html=messagesPanel([{type:'hazard',event:'hazard_fog',kind:'warning',title:'Nebel-Duplikat',at:now}],{rows,status:'stale'});
 assert.match(html,/data-warning-id="b"/);assert.match(html,/Umgebung/);assert.doesNotMatch(html,/Nebel-Duplikat/);
});
test('unknown level never invents DWD level, and link remains with no active warnings',()=>{
 const rows=activeMessageRows({snapshot:{items:[w('a','<img onerror=x>',{level:null})]},now});
 assert.equal(activeMessageSummary(rows).level,null);
 assert.doesNotMatch(messagesPanel([],{rows}),/<img onerror/);
 assert.match(messagesPanel([],{status:'partial'}),/Quellenstatus/);
 assert.match(messagesDropdown(0,[],{rows,open:true}),/1 Warnung/);
});
test('possible hazard does not enter new weather messages',()=>{
 const c={};updateHazardMessages(c,[]);
 assert.deepEqual(updateHazardMessages(c,assessHazards({road:{level:'possible',kind:'black_ice'}})),[]);
});
test('read/collapse and refresh retain active warning count independently of unread journal',()=>{
 const rows=activeMessageRows({snapshot:{items:[w('a','NEBEL')]},now});
 const strong={innerHTML:''},panel={outerHTML:''},pop={hidden:true};
 const attrs={'aria-expanded':'false'};
 const btn={dataset:{warningTone:'normal'},getAttribute:k=>attrs[k],setAttribute:(k,v)=>attrs[k]=v,querySelector:()=>strong,parentElement:{querySelector:()=>pop}};
 const host={hidden:false,_messageMapSlot:true,querySelector:q=>q==='[data-dwd-messages]'?btn:q==='[data-dwd-messages-panel]'?panel:null};
 const c={_dwdView:true,_activeWeatherMessages:rows,_activeWarningStatus:'warnings',shadowRoot:{querySelector:()=>host}};
 paintDwdMessages(c,{now});assert.equal(strong.innerHTML,'1 Warnung');
 dwdMessagesClick(c,{target:{closest:q=>q==='[data-dwd-messages]'?btn:null}});
 assert.equal(attrs['aria-expanded'],'true');assert.equal(strong.innerHTML,'1 Warnung');
 paintDwdMessages(c,{now});assert.equal(attrs['aria-expanded'],'true');assert.match(panel.outerHTML,/data-warning-id="a"/);
 dwdMessagesClick(c,{target:{closest:q=>q==='[data-dwd-messages]'?btn:null}});
 assert.equal(attrs['aria-expanded'],'false');assert.equal(strong.innerHTML,'1 Warnung');
 c._activeWeatherMessages=[];paintDwdMessages(c,{now});assert.equal(strong.innerHTML,'keine neuen');
});
