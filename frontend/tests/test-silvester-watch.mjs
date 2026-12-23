import test from 'node:test';
import assert from 'node:assert/strict';
import {SILVESTER_LIVE_URL,silvesterWatchMarkup,silvesterWatchCSS,openSilvesterWatch,closeSilvesterWatch} from '../silvester-watch.js';
import {silvesterWatchSeason} from '../silvester-watch-season.js';

test('season begins three days before first Advent, fireworks on December 27, ends after January 6',()=>{
 const state=(year,month,day,hour=12)=>silvesterWatchSeason(new Date(year,month-1,day,hour));
 assert.equal(state(2026,11,25).visible,false);
 assert.equal(state(2026,11,26,0).visible,true);
 assert.equal(state(2026,12,26).fireworks,false);
 assert.equal(state(2026,12,27,0).fireworks,true);
 assert.equal(state(2027,1,6,23).visible,true);
 assert.equal(state(2027,1,6,23).fireworks,true);
 assert.equal(state(2027,1,7,0).visible,false);
 assert.equal(state(2027,6,1).visible,false);
 assert.equal(state(2027,11,24).visible,false);
 assert.equal(state(2027,11,25,0).visible,true);
 assert.equal(state(2033,11,23).visible,false);
 assert.equal(state(2033,11,24,0).visible,true);
});

test('clock opens the live personal edition with an exclusive parent greeting',()=>{
 const url=new URL(SILVESTER_LIVE_URL);
 assert.equal(url.origin,'https://thedaimos.github.io');
 assert.equal(url.pathname,'/Silvester-countdown-pub/ac/');
 assert.equal(url.searchParams.has('demo'),false);
 assert.equal(url.searchParams.get('sig'),'off');
});

test('miniature keeps the original layers, an independent button and reduced motion',()=>{
 const requested=[];
 const html=silvesterWatchMarkup(name=>{requested.push(name);return '/assets/'+name+'.webp';});
 assert.deepEqual([...new Set(requested)].sort(),['balance','case','hour','lid','minute','second'].map(name=>'silvester-watch-'+name).sort());
 assert.match(html,/data-silvester-watch aria-label="Silvester-Taschenuhr öffnen"/);
 assert.doesNotMatch(html,/<iframe|https:\/\//);
 assert.match(silvesterWatchCSS,/prefers-reduced-motion:reduce/);
 assert.match(silvesterWatchCSS,/transform-origin:50% 125px/);
 assert.match(silvesterWatchCSS,/rotateX\(-360deg\)/);
 assert.match(silvesterWatchMarkup(name=>name,new Date(2027,5,1)),/data-silvester-ornament hidden/);
 assert.doesNotMatch(silvesterWatchMarkup(name=>name,new Date(2026,11,27)),/data-silvester-ornament hidden/);
});

test('opening is deduplicated and closing removes the remote iframe',()=>{
 const elements=[],events=new Map(),iframe={},button={focus(){this.focused=true;}};
 const dialog={open:false,querySelector(selector){return selector==='iframe'?iframe:button;},setAttribute(){},prepend(){},
  addEventListener(name,fn){events.set(name,fn);},showModal(){this.open=true;},
  close(){this.open=false;events.get('close')?.();},remove(){const i=elements.indexOf(this);if(i>=0)elements.splice(i,1);}};
 const document={head:{append(){}},querySelector(){return null;},createElement(name){return name==='dialog'?dialog:{setAttribute(){}};}};
 const root={ownerDocument:document,querySelector(selector){return selector==='[data-silvester-watch]'?button:elements[0]||null;},append(el){elements.push(el);}};
 const card={shadowRoot:root};
 openSilvesterWatch(card,name=>name+'.webp');
 assert.equal(elements.length,1);assert.equal(dialog.open,true);assert.equal(iframe.src,SILVESTER_LIVE_URL);
 assert.match(dialog.innerHTML,/wünschen/);assert.match(dialog.innerHTML,/Alkje &amp; Christian/);
 assert.match(dialog.innerHTML,/referrerpolicy="no-referrer"/);
 openSilvesterWatch(card,name=>name+'.webp');assert.equal(elements.length,1);
 closeSilvesterWatch(card);assert.equal(elements.length,0);assert.equal(button.focused,true);
});
