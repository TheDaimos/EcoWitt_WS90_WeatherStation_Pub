import test from 'node:test';
import assert from 'node:assert/strict';
import {diagnosticStatusTone as tone,diagnosticStatusColors as colors,diagnosticProcessView as view,proDiagnosticCSS as css} from '../pro-diagnostics.js';
test('all semantic status classes have distinct colors; not checked never green',()=>{
 for(const s of ['ready','ok','no_active_warning','completed'])assert.equal(tone(s),'good');
 for(const s of ['partial','unavailable','temporarily_unavailable','stale','no_data','not_covered','completed_with_notes','incomplete','cancelled'])assert.equal(tone(s),'warning');
 for(const s of ['error','source_error','timeout'])assert.equal(tone(s),'error');
 for(const s of ['observed','pending','loading','running'])assert.equal(tone(s),'info');
 for(const s of ['not_run','not_checked','not_reported','disabled','not_supported','skipped','paused',null])assert.equal(tone(s),'neutral');
 assert.equal(new Set(Object.values(colors)).size,5);
 for(const [k,v] of Object.entries(colors))assert.ok(css.includes('[data-pd-tone="'+k+'"]{--pd-status-color:'+v+'}'));
});
test('finished with notes never green, error never concealed by completed progress',()=>{
 const p={label:'Vollprüfung',completed:34,total:34,started_at:'2026-12-16T15:00:00Z',finished_at:'2026-12-16T15:00:07Z',running:false,errors:0,notes:5,outcome:'completed_with_notes'};
 assert.equal(tone(view(p).status),'warning');assert.equal(view(p).completed,34);
 assert.equal(tone(view({...p,errors:1}).status),'error');
 assert.equal(tone(view({...p,outcome:'completed',notes:0}).status),'good');
 assert.equal(tone(view({...p,running:true}).status),'info');
 assert.equal(tone(view(null).status),'neutral');
});
test('diagnosis-specific cascade explicitly paints both color and webkit fill; status dot and native progress have same palette',()=>{
 assert.match(css,/\.menubox :is\(\.pd-service-state\[data-pd-tone\][^\{]+\{\s*color:var\(--pd-status-color\)!important;-webkit-text-fill-color:var\(--pd-status-color\)!important/);
 assert.match(css,/span\.pd-service-state\[data-pd-tone\]::before\{[^}]*background:var\(--pd-status-color\)/s);
 assert.match(css,/progress\[data-pd-tone\]::-webkit-progress-value\{background:var\(--pd-status-color\)!important/);
 assert.match(css,/progress\[data-pd-tone\]::-moz-progress-bar\{background:var\(--pd-status-color\)!important/);
});
