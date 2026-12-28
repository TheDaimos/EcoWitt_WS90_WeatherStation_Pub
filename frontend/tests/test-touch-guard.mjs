/* Schutz vor Phantomfingern: Datei stammt unverändert aus der Premium Map Engine und arbeitet ohne sie. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createPhantomTracker} from '../touch-guard.js';
const read=f=>readFileSync(new URL(f,import.meta.url),'utf8');
test('gewöhnliche Ein- und Zweifingergesten kennen keine Phantome',()=>{const g=createPhantomTracker();g.pointer('pointerdown',1,true);assert.deepEqual([...g.touch('touchstart',[0],[0])],[]);g.pointer('pointerdown',2);assert.deepEqual([...g.touch('touchstart',[0,1],[1])],[]);assert.deepEqual([...g.touch('touchmove',[0,1],[1])],[]);g.pointer('pointerup',2);assert.deepEqual([...g.touch('touchend',[0],[1])],[]);});
test('Drei-Finger-Screenshot wie auf dem Gerät gemessen: Abbruch nennt nur einen Finger, nur der echte zählt weiter',()=>{const g=createPhantomTracker();for(const i of [0,1,2]){g.pointer('pointerdown',24+i,i===0);g.touch('touchstart',[0,1,2].slice(0,i+1),[i]);}g.touch('touchcancel',[1,2],[0]);
 for(let n=30;n<36;n++){g.pointer('pointerdown',n);assert.deepEqual([...g.touch('touchstart',[0,1,2],[0])],[1,2]);g.pointer('pointerup',n);g.touch('touchend',[1,2],[0]);}});
test('interne Karte benutzt den Schutz, gibt ihn frei und braucht dafür keine PME',()=>{const s=read('../dwd-map.js');assert.ok(/entry\.touchGuard=guardTouches\(map\)/.test(s)&&/touchGuard\?\.stop\(\)/.test(s));assert.ok(!/import .*from/.test(read('../touch-guard.js')),'eigenständige Datei');
 assert.equal((s.match(/new ml\.Map\(/g)||[]).length,2);assert.ok(/interactive:false/.test(s),'die zweite Karte ist nur ein Vorschaubild');});
