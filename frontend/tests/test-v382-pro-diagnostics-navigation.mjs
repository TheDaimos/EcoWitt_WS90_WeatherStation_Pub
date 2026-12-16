import test from 'node:test';
import assert from 'node:assert/strict';
import {openProDiagnostics,rememberProDiagnosticParent,restoreProDiagnosticParent,forgetProDiagnosticParent} from '../pro-diagnostics.js';
const asset=n=>'asset/'+n+'.webp';
function harness(){
  let groups={},controls=[],focused=null,html='',opens=0;
  const keys=['system','router','sensors','aie','performance','storage','events','export'];
  const build=()=>{
    groups={};controls=[];
    for(const key of keys){
      const body={hidden:true},note={hidden:true},group={querySelector:s=>s==='[data-wspdiag-body]'?body:s==='[data-wspdiag-note]'?note:null};
      for(const kind of ['body','note']){
        const attrs={'aria-controls':'wspdiag-'+key+'-'+kind,'aria-expanded':'false'};
        const b={dataset:{wspdiagDisclosure:kind},closest:()=>group,getAttribute:k=>attrs[k],setAttribute:(k,v)=>attrs[k]=v,addEventListener(){}};
        group[kind+'Button']=b;controls.push(b);
      }
      group.body=body;group.note=note;groups[key]=group;
    }
  };
  const box={scrollTop:0,set innerHTML(v){html=v;if(v.includes('wspdiag-main'))build();else{groups={};controls=[];}},get innerHTML(){return html}};
  const testView={open:false};
  const m={dataset:{},open:false,hidden:true,setAttribute(){},querySelector(s){if(s==='.menubox')return box;if(s==='.wspdiag-test')return testView;if(s.startsWith('.wspdiag-body [data-aie-tab='))return {focus(){focused=s;}};return null;},querySelectorAll(s){if(s==='[data-wspdiag-disclosure]')return controls;if(s==='[data-wspdiag-disclosure="note"]')return controls.filter(b=>b.dataset.wspdiagDisclosure==='note');return [];},showModal(){this.open=true;opens++;},focus(){}};
  const c={_config:{entities:{}},_rawHass:{config:{},callWS(){throw Error('navigation must not call WeatherRouter');}},shadowRoot:{querySelector:s=>s==='.menu'?m:null}};
  const open=(key,kind)=>{const g=groups[key];g[kind].hidden=false;g[kind+'Button'].setAttribute('aria-expanded','true');};
  const child=tab=>({dataset:{aieTab:tab},closest:s=>s==='.wspdiag-body'?{}:null});
  const depart=tab=>{m.dataset.aieDialog=tab;box.innerHTML='child view';box.scrollTop=0;testView.open=false;};
  return {c,m,box,testView,open,child,depart,get groups(){return groups},get focused(){return focused},get opens(){return opens}};
}
test('return from AIE restores diagnosis body, info, nested testview, focus and scroll using same dialog',()=>{
  const h=harness();openProDiagnostics(h.c,asset);
  h.open('aie','body');h.open('router','body');h.open('sensors','note');h.testView.open=true;h.box.scrollTop=237;
  assert.equal(rememberProDiagnosticParent(h.c,h.child('analysis')),true);
  assert.equal(h.m.dataset.proDiagnosticParent,'true');
  h.depart('analysis');
  assert.equal(restoreProDiagnosticParent(h.c,asset),true);
  assert.equal(h.m.dataset.aieDialog,'pro-diagnostics');assert.equal(h.m.dataset.proDiagnosticParent,undefined);
  assert.equal(h.groups.aie.body.hidden,false);assert.equal(h.groups.router.body.hidden,false);
  assert.equal(h.groups.sensors.note.hidden,false);assert.equal(h.groups.system.body.hidden,true);
  assert.equal(h.groups.aie.bodyButton.getAttribute('aria-expanded'),'true');
  assert.equal(h.testView.open,true);assert.equal(h.box.scrollTop,237);
  assert.match(h.focused,/analysis/);assert.equal(h.opens,1);
  assert.equal(restoreProDiagnosticParent(h.c,asset),false);
});
test('all five diagnostic child routes arm a parent, repeated returns do not accumulate a stack',()=>{
  const h=harness();openProDiagnostics(h.c,asset);
  for(const tab of ['system','sources','analysis','parameters','journal']){
    assert.equal(rememberProDiagnosticParent(h.c,h.child(tab)),true);h.depart(tab);
    assert.equal(restoreProDiagnosticParent(h.c,asset),true);
    assert.equal(restoreProDiagnosticParent(h.c,asset),false);
  }
  assert.equal(h.opens,1);
});
test('ordinary settings/back and external AIE navigation do not create a diagnosis parent',()=>{
  const h=harness();openProDiagnostics(h.c,asset);
  assert.equal(rememberProDiagnosticParent(h.c,h.child('settings')),false);
  assert.equal(rememberProDiagnosticParent(h.c,{dataset:{aieTab:'analysis'},closest:()=>null}),false);
  h.depart('analysis');assert.equal(rememberProDiagnosticParent(h.c,h.child('parameters')),false);
  assert.equal(restoreProDiagnosticParent(h.c,asset),false);
});
test('closed or rebuilt dialog and explicit cleanup discard stale navigation',()=>{
  const h=harness();openProDiagnostics(h.c,asset);rememberProDiagnosticParent(h.c,h.child('analysis'));h.depart('analysis');
  h.m.open=false;assert.equal(restoreProDiagnosticParent(h.c,asset),false);assert.equal(h.m.dataset.proDiagnosticParent,undefined);
  openProDiagnostics(h.c,asset);rememberProDiagnosticParent(h.c,h.child('analysis'));h.depart('analysis');
  const another=harness();h.c.shadowRoot=another.c.shadowRoot;
  assert.equal(restoreProDiagnosticParent(h.c,asset),false);assert.equal(h.m.dataset.proDiagnosticParent,undefined);
  openProDiagnostics(h.c,asset);forgetProDiagnosticParent(h.c);assert.equal(restoreProDiagnosticParent(h.c,asset),false);
});
test('card routes X, explicit back and Escape through scoped parent navigation; AIE adds return link',async()=>{
  const {readFile}=await import('node:fs/promises');
  const c=await readFile(new URL('../weather-station-premium.js',import.meta.url),'utf8');
  const a=await readFile(new URL('../aie.js',import.meta.url),'utf8');
  assert.match(c,/_closeMenu\(\)\{if\(configurationDismiss\(this\)\)return;if\(restoreProDiagnosticParent\(this,this\._asset\)\)return;/);
  assert.match(c,/if\(b\.dataset\.aieTab==='pro-diagnostics'\)\{[^}]*if\(!restoreProDiagnosticParent\(this,this\._asset\)\)openProDiagnostics\(this,this\._asset\)/);
  assert.match(c,/if\(e\.key==='Escape'\)\{e\.preventDefault\(\);this\._closeMenu\(\);return;\}/);
  assert.match(a,/menuBack\(asset,'pro-diagnostics','Zurück zur Diagnose'\)/);
  assert.match(a,/fromDiagnosis=m\.dataset\.proDiagnosticParent==='true'/);
});
