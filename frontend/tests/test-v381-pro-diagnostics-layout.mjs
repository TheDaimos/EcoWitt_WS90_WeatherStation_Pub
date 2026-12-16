import test from 'node:test';
import assert from 'node:assert/strict';
import {proDiagnosticReport as report,openProDiagnostics,bindProDiagnosticDisclosures,proDiagnosticCSS} from '../pro-diagnostics.js';
const discovery=(ready=true)=>({schema:'weather_router.consumer.discovery.v1',contract:{supported_versions:[1]},router:{ready,enabled:true,integration_version:'1.0.5.3',status:'ready'}});
const cat={schema:'weather_router.consumer.capabilities.v1',contract_version:1,capabilities:[{id:'weather.warning.official',name:'DWD-Warnungen',enabled:true,available:true,resource_types:['hazard_feed'],spatial_contexts:['point','global'],time_modes:['latest']},{id:'weather.radar',enabled:true,available:true,resource_types:['raster_tile'],spatial_contexts:['point'],time_modes:['latest']},{id:'weather.missing',enabled:false,available:false,resource_types:['value'],spatial_contexts:['point'],time_modes:['latest']}]};
const ready={schema:'weather_router.consumer.resolution.v1',contract_version:1,status:'ready',capability:'weather.warning.official',resource:{type:'hazard_feed',payload:{events:[{headline:'PRIVATE_RAW_DATA'}],event_count:1}},provenance:{provider_id:'dwd',source_class:'official_warning',secret:'PRIVATE_TOKEN'},freshness:{data_time:'2026-12-16T05:30:00Z',age_seconds:123,stale:false},routing:{reason_code:'preferred',candidate_count:2,degraded:false,fallback_available:true}};
const card=(res=[discovery(),cat,ready],extra={})=>{let calls=[];return {frontendVersion:'3.8.6 DEV',_config:{entities:{temp:'sensor.private_id'}},_rawHass:{config:{latitude:51.234567,longitude:10.123456,version:'2026.12.2'},states:{'sensor.private_id':{state:'unavailable'}},callWS:async q=>{calls.push(q);let x=res.shift();if(x instanceof Error)throw x;return x;},...extra},calls};};
test('premium diagnosis has eight independent headers, all bodies and information notes initially hidden',()=>{
  let html='',menuBox={scrollTop:0,set innerHTML(value){html=value},get innerHTML(){return html}};
  const m={dataset:{},open:false,hidden:true,setAttribute(){},querySelector(s){return s==='.menubox'?menuBox:null},querySelectorAll(){return []},showModal(){this.open=true},focus(){}};
  const c=card();c.shadowRoot={querySelector:s=>s==='.menu'?m:null};
  openProDiagnostics(c,n=>'asset/'+n+'.webp');
  assert.equal(m.open,true);
  assert.match(html,/Gesamtdiagnose starten · Kurzprüfung/);
  assert.match(html,/Vollprüfung · alle 26 Schnittstellen/);
  assert.ok(html.indexOf('Gesamtdiagnose starten')<html.indexOf('System &amp; Verfügbarkeit'));
  assert.match(html,/pd-header-version[^>]*>V3\.8\.6 · DEV<\/small>/);
  assert.equal((html.match(/class="wspdiag-head"/g)||[]).length,8);
  assert.equal((html.match(/data-wspdiag-disclosure="body" aria-expanded="false"/g)||[]).length,8);
  assert.equal((html.match(/data-wspdiag-disclosure="note" aria-expanded="false"/g)||[]).length,8);
  assert.equal((html.match(/data-wspdiag-body hidden/g)||[]).length,8);
  assert.equal((html.match(/data-wspdiag-note hidden/g)||[]).length,8);
  assert.equal((html.match(/asset\/info\.webp/g)||[]).length,17);
  assert.equal((html.match(/class="pd-service-node"/g)||[]).length,9);
  assert.equal((html.match(/data-pd-service-body hidden/g)||[]).length,9);
  assert.equal((html.match(/data-pd-service-note hidden/g)||[]).length,9);
  assert.ok(html.includes('AIE · Wettererkennung'));
  assert.ok(!html.includes('class="pd-info"'));
  assert.ok(html.includes('<details class="wspdiag-test"><summary>'));
  const ids=[...html.matchAll(/id="(wspdiag-[^"]+)"/g)].map(x=>x[1]);
  const controls=[...html.matchAll(/aria-controls="(wspdiag-[^"]+)"/g)].map(x=>x[1]);
  assert.equal(new Set(ids).size,16);assert.deepEqual([...controls].sort(),[...ids].sort());
  assert.equal(c.calls.length,0);
});
test('body and info controls toggle independently; another info closes only the old explanation',()=>{
  const makeGroup=()=>{
    const body={hidden:true},note={hidden:true};
    const group={querySelector:s=>s==='[data-wspdiag-body]'?body:s==='[data-wspdiag-note]'?note:null};
    const make=kind=>({dataset:{wspdiagDisclosure:kind},expanded:'false',closest:()=>group,addEventListener(_,fn){this.click=()=>fn({preventDefault(){},stopPropagation(){}})},setAttribute(k,v){if(k==='aria-expanded')this.expanded=v}});
    return {body,note,bodyButton:make('body'),noteButton:make('note')};
  };
  const a=makeGroup(),b=makeGroup(),all=[a.bodyButton,a.noteButton,b.bodyButton,b.noteButton];
  bindProDiagnosticDisclosures({querySelectorAll:s=>s.includes('="note"')?[a.noteButton,b.noteButton]:all});
  a.noteButton.click();assert.equal(a.note.hidden,false);assert.equal(a.body.hidden,true);assert.equal(a.noteButton.expanded,'true');
  a.bodyButton.click();assert.equal(a.body.hidden,false);assert.equal(a.note.hidden,false);assert.equal(a.bodyButton.expanded,'true');
  b.noteButton.click();assert.equal(a.note.hidden,true);assert.equal(a.body.hidden,false);assert.equal(b.note.hidden,false);assert.equal(b.body.hidden,true);
  b.noteButton.click();assert.equal(b.note.hidden,true);assert.equal(b.noteButton.expanded,'false');
  a.bodyButton.click();assert.equal(a.body.hidden,true);
});
test('scoped premium layout reserves a separate info column and explicitly suppresses button pseudo frames',()=>{
  assert.match(proDiagnosticCSS,/grid-template-columns:minmax\(0,1fr\) 44px/);
  assert.match(proDiagnosticCSS,/wspdiag-info[^{}]*\{[^}]*width:44px!important/);
  assert.match(proDiagnosticCSS,/wspdiag-head button:is\(\.wspdiag-toggle,\.wspdiag-info\)::after\{display:none!important\}/);
  assert.match(proDiagnosticCSS,/wspdiag-main \[hidden\]\{display:none!important\}/);
  assert.doesNotMatch(proDiagnosticCSS,/\.wspdiag-info[^{}]*\{[^}]*position:absolute/);
  assert.equal(report(card()).weather_station.version,'3.8.6');
});

test('export reports the actually loaded frontend, module identity and channel separately',()=>{
  const c=card();let w=report(c).weather_station;
  assert.deepEqual(w,{version:'3.8.6',channel:'DEV',frontend_version:'3.8.6 DEV',diagnostics_module_version:'3.8.6',diagnostics_module_channel:'DEV',version_match:true});
  c.frontendVersion='3.8.3 DEV';w=report(c).weather_station;
  assert.equal(w.version,'3.8.3');assert.equal(w.diagnostics_module_version,'3.8.6');assert.equal(w.version_match,false);
  c.frontendVersion='3.8.6 FINAL';assert.equal(report(c).weather_station.version_match,false);
  c.frontendVersion='3.8.6';assert.equal(report(c).weather_station.version_match,null);
  c.frontendVersion='PRIVATE_TOKEN';w=report(c).weather_station;
  assert.equal(w.version,null);assert.equal(w.frontend_version,null);assert.equal(w.version_match,null);assert.ok(!JSON.stringify(w).includes('PRIVATE_TOKEN'));
  assert.equal(c.calls.length,0);
});
