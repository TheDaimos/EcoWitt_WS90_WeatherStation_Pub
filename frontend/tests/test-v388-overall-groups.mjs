import test from 'node:test';
import assert from 'node:assert/strict';
import {overallResultMarkup,overallUpdate,bindServiceDisclosures,proDiagnosticProbe as probe,proDiagnosticReport as report,restoreProDiagnosticView} from '../pro-diagnostics.js';
const asset=n=>'asset/'+n+'.webp';
test('all nine sections, five capability groups, 25 capabilities and six DWD products start closed with separate info controls',()=>{
 const html=overallResultMarkup(asset);
 const ids=[...html.matchAll(/data-pd-service-node="([^"]+)"/g)].map(x=>x[1]);
 assert.equal(ids.length,45);assert.equal(new Set(ids).size,45);
 assert.equal(ids.filter(i=>/^overall-(system|sensors|aie|connection|profile|dwd|moon|history|performance)$/.test(i)).length,9);
 assert.equal(ids.filter(i=>i.startsWith('overall-group-')).length,5);
 assert.equal(ids.filter(i=>i.startsWith('overall-cap-')).length,25);
 assert.equal(ids.filter(i=>i.startsWith('overall-dwd-')).length,6);
 assert.equal((html.match(/data-pd-service-body hidden/g)||[]).length,45);
 assert.equal((html.match(/data-pd-service-note hidden/g)||[]).length,45);
 assert.equal((html.match(/aria-expanded="false"/g)||[]).length,90);
 assert.match(html,/overall-profile-body[^>]*>.*overall-group-observations-body[^>]*>.*overall-cap-observations-0-body/s);
});
function fixture(){
 const status={schema:'weather_router.dwd_category_health.v1',source:'weather_router',groups:[{products:[{id:'official_warnings',status:'ready',reason:'none',selected:true,supported:true},{id:'station_observations',status:'temporarily_unavailable',reason:'http_error',selected:true,supported:true}]}]};
 let calls=[];
 const c={frontendVersion:'3.8.36 DEV',_rawHass:{connection:{connected:true},config:{latitude:53,longitude:10},states:{},callWS:async q=>{
  calls.push(q);
  if(q.type.endsWith('/discovery'))return {schema:'weather_router.consumer.discovery.v1',contract:{supported_versions:[1]},router:{ready:true,enabled:true,integration_version:'1.0.5.5',status:'ready'}};
  if(q.type.endsWith('/capabilities'))return {schema:'weather_router.consumer.capabilities.v1',contract_version:1,capabilities:['weather.warning.official','weather.observation.temperature'].map(id=>({id,enabled:true,available:true,resource_types:['value'],spatial_contexts:['point'],time_modes:['latest']}))};
  if(q.type==='weather_router/dwd_category_status')return status;
  if(q.type.endsWith('/moon'))return {schema:'weather_router.moon.v1',status:'ready',timestamp_utc:q.timestamp_utc,phase:'new_moon',phase_angle_deg:0,illumination_percent:0};
  return {schema:'weather_router.consumer.resolution.v1',contract_version:1,capability:q.capability,status:'ready',provenance:{provider_id:'dwd'},freshness:{stale:false},resource:{type:'value',payload:{}}};
 }}};
 return {c,calls};
}
test('overall status is rendered into stable nodes, quick nonselected checks explicit, snapshot independent of later profile',async()=>{
 const {c,calls}=fixture();const nodes=new Map();
 const m={dataset:{aieDialog:'pro-diagnostics'},querySelectorAll:()=>[],querySelector(sel){if(!nodes.has(sel))nodes.set(sel,{dataset:{},innerHTML:'',textContent:''});return nodes.get(sel);}};
 await probe(c,'overall');const n=calls.length;overallUpdate(c,m);
 const state=key=>nodes.get('[data-pd-service-state="'+key+'"]');
 assert.equal(state('overall-group-observations').textContent,'1/1 bereit');assert.equal(state('overall-group-observations').dataset.pdTone,'good');
 assert.equal(state('overall-cap-observations-1').textContent,'Nicht Teil der Kurzprüfung');assert.equal(state('overall-cap-observations-1').dataset.pdTone,'neutral');
 assert.equal(state('overall-dwd-station_observations').dataset.state,'temporarily_unavailable');assert.equal(state('overall-dwd-station_observations').dataset.pdTone,'warning');
 assert.match(nodes.get('[data-pd-overall-detail="overall-dwd-station_observations"]').innerHTML,/http_error/);
 assert.equal(nodes.has('[data-pd-overall-steps]'),false);
 assert.equal(calls.length,n);
 const saved=report(c).overall_diagnosis.profile_checks;
 assert.equal(saved.length,6);await probe(c,'profile:observations');assert.equal(report(c).weather_router.weather_station_profile.checks.length,9);
 assert.deepEqual(report(c).overall_diagnosis.profile_checks,saved);
 overallUpdate(c,m);assert.equal(state('overall-group-observations').textContent,'1/1 bereit');
});
test('independent nested disclosure and info state survive updates and navigation restoration',()=>{
 const panels={},buttons=[];
 for(const id of ['overall-profile','overall-group-observations','overall-cap-observations-0']){
  const body={hidden:true},note={hidden:true},group={querySelector:s=>s==='[data-pd-service-body]'?body:note};panels[id]={body,note};
  for(const kind of ['body','note']){
   const attrs={'aria-controls':'pd-service-'+id+'-'+kind,'aria-expanded':'false'};
   const b={dataset:{pdServiceDisclosure:kind},closest:()=>group,getAttribute:k=>attrs[k],setAttribute:(k,v)=>attrs[k]=v,addEventListener:(_,f)=>b.click=()=>f({preventDefault(){},stopPropagation(){}})};buttons.push(b);
  }
 }
 const overall={open:false},box={scrollTop:0};
 const m={querySelectorAll:s=>s==='[data-pd-service-disclosure]'?buttons:[],querySelector:s=>s==='[data-pd-overall-results]'?overall:s==='.menubox'?box:null};
 bindServiceDisclosures(m);buttons[0].click();buttons[2].click();buttons[5].click();
 assert.equal(panels['overall-profile'].body.hidden,false);assert.equal(panels['overall-group-observations'].body.hidden,false);assert.equal(panels['overall-cap-observations-0'].body.hidden,true);assert.equal(panels['overall-cap-observations-0'].note.hidden,false);
 const serviceOpen=buttons.filter(b=>b.getAttribute('aria-expanded')==='true').map(b=>b.getAttribute('aria-controls'));
 for(const b of buttons)b.setAttribute('aria-expanded','false');
 restoreProDiagnosticView(m,{serviceOpen,overallOpen:true,scrollTop:123});
 assert.equal(overall.open,true);assert.equal(box.scrollTop,123);assert.equal(panels['overall-group-observations'].body.hidden,false);assert.equal(panels['overall-cap-observations-0'].note.hidden,false);
});
