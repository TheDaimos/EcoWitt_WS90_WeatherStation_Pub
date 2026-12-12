// V3.7.2 DEV (Claude): human weather words – logic regression without a browser.
import {phaseKey,holiday,occasion,stateWord,occasionWord,mottoWord,WORD_STATES} from '../frontend/weather-words.js';
// the reference site is Hamburg: wall-clock times below are local times there, independent of the runner's zone (CI = UTC)
process.env.TZ='Europe/Berlin';
let n=0,bad=[];const check=(name,ok,info)=>{n++;if(!ok){bad.push(name);console.log('FAIL',name,JSON.stringify(info));}};
// a card with a fixed site (Hamburg area, public city coordinates) and a given AIE state
const card=(main,others=[],mw={},extra={})=>({_hass:{config:{latitude:53.55,longitude:10.0},states:{'sensor.wetterstation_wetterzustand':{state:main,attributes:{nebenzustaende:others,messwerte:mw,...extra}}}}});
const at=(y,m,d,h,mi=0)=>new Date(y,m-1,d,h,mi).getTime();

// light phase: the agreed bands (0/-6/-12/-18 °, sunrise/sunset band around -0.833 °)
check('phase-bands',phaseKey(5,false)==='low_eve'&&phaseKey(-0.8,false)==='sunset'&&phaseKey(-0.8,true)==='sunrise'&&phaseKey(-3,false)==='dusk'&&phaseKey(-3,true)==='dawn'
 &&phaseKey(-9,false)==='late_eve'&&phaseKey(-9,true)==='early_morn'&&phaseKey(-15,false)==='night'&&phaseKey(-20,false)==='deep_eve'&&phaseKey(-20,true)==='deep_morn'&&phaseKey(-20,false,{clear:false})==='night',null);
check('phase-early-dark',phaseKey(-3,false,{dark:true})==='early_dark'&&phaseKey(-3,true,{dark:true})==='dawn',null);
check('phase-unknown',phaseKey(NaN,false)===null,null);
// the operator's own example: 10.12.2026 at 16:45 near Hamburg is "Einbrechende Nacht" territory (sun about -6.4 °), not night
{const w=stateWord(card('night'),'night',at(2026,12,10,16,45));check('phase-1645-not-night',w&&['Einbrechende Nacht','Später Abend','Blaue Stunde','Abenddämmerung','Es dämmert'].includes(w.text),w);}
{const w=stateWord(card('night'),'night',at(2026,12,10,18,40));check('phase-1840-night',w&&['Nacht','Tiefe Nacht','Sternenzeit'].includes(w.text),w);}

// nationwide holidays (Gauss Easter) and occasions
check('holidays-2026',holiday(at(2026,4,3,9))==='Karfreitag'&&holiday(at(2026,4,6,9))==='Ostermontag'&&holiday(at(2026,5,14,9))==='Christi Himmelfahrt'&&holiday(at(2026,5,25,9))==='Pfingstmontag'&&holiday(at(2026,10,3,9))==='Tag der Deutschen Einheit'&&holiday(at(2026,12,26,9))==='2. Weihnachtstag'&&holiday(at(2026,12,10,9))==='',null);
check('holidays-2027',holiday(at(2027,3,26,9))==='Karfreitag'&&holiday(at(2027,5,6,9))==='Christi Himmelfahrt',null);
check('newyear-midnight',occasion(at(2027,1,1,0,10),['dew_possible'],{}).id==='ny',null);
check('newyear-day',occasion(at(2027,1,1,9),['dew_possible'],{}).id==='nyd',null);
check('nye',occasion(at(2026,12,31,15),['cold'],{}).id==='nye'&&occasion(at(2026,12,31,22,30),['fog_possible'],{}).id==='nye-fog',null);
check('xmas-white',occasion(at(2026,12,24,17),['snow_possible'],{temperature:-1}).id==='xmas-white',null);
check('xmas-green',occasion(at(2026,12,25,12),['moderate_rain'],{temperature:8}).id==='xmas-green',null);
check('xmas-before-14',occasion(at(2026,12,24,11),['cold'],{temperature:3})===null,null);
check('friday',occasion(at(2026,12,11,16),['overcast_possible'],{temperature:5}).id==='fri',null);
check('cocktail-needs-warm-dry',occasion(at(2027,7,2,19),['sunny_possible'],{temperature:24}).id==='cocktail'&&occasion(at(2027,7,2,19),['light_rain'],{temperature:24})===null,null);
check('sofa-sunday',occasion(at(2026,12,13,14),['moderate_rain'],{temperature:6}).id==='sofa',null);

// wording follows how clear the measurement is
const W=(k,mw,others=[],extra={})=>stateWord(card(k,others,mw,extra),k,at(2026,12,10,12));
check('dew-stages',['Feuchte Luft','Hohe Luftfeuchte'].includes(W('dew_possible',{humidity:93,dew_delta:1.4}).text)&&['Taunass','Alles nass vom Tau','Nasses Gras'].includes(W('dew_possible',{humidity:99,dew_delta:.3}).text),null);
check('fog-floor-measured',!/möglich/.test(W('fog_possible',{humidity:99,dew_delta:.3}).text)&&W('fog_possible',{humidity:99,dew_delta:.3}).short==='Neblig',W('fog_possible',{humidity:99,dew_delta:.3}));
check('rain-never-moeglich',['light_rain','moderate_rain','heavy_rain','precip_recent','drizzle_possible'].every(k=>!/möglich/.test(W(k,{rain_rate:5}).text)),null);
check('storm-warn',W('storm',{wind10:80}).warn===true&&W('storm',{wind10:120}).short==='Orkan',null);
check('ice-warn-all-stages',[{temperature:1.5},{temperature:-.5},{temperature:-2,rain15:.2}].every(mw=>W('ice',mw).warn),null);
check('uv-stages',W('uv_high',{uv:4}).short==='UV mittel'&&W('uv_high',{uv:9}).warn&&W('uv_high',{uv:12}).short==='UV extrem',null);
check('thunder-distance',W('thunderstorm',{},[],{blitzaktivitaet:{last_near_km:25}}).short==='Fernes Gewitter'&&W('thunderstorm',{},[],{blitzaktivitaet:{last_near_km:5}}).warn,null);
check('raureif',W('hoarfrost_possible',{temperature:-3,humidity:96},['fog_possible']).text==='Raureif',null);
check('system-states',W('unavailable',{}).text==='Wetterstation offline'&&W('disabled',{}).text==='Wettererkennung pausiert',null);
check('every-state-has-short',WORD_STATES.every(k=>{const w=W(k,{});return w&&w.text&&w.short;}),null);
// one word per day: same input, same day → same word; the fun switch removes playful sayings
const a1=W('moderate_rain',{rain_rate:5}).text,a2=W('moderate_rain',{rain_rate:5}).text;check('daily-dice-stable',a1===a2,[a1,a2]);
// warnings suppress occasions
check('no-occasion-with-warning',occasionWord(card('dew_possible',['storm'],{wind10:80}),'dew_possible',at(2026,12,24,18))===null,null);
check('occasion-on-harmless',occasionWord(card('cold',[],{temperature:3}),'cold',at(2026,12,24,18))?.occasion==='xmas',null);

// motto line: warning first, then occasion, then a saying of the main state; icons keep plain terms
{const c=card('dew_possible',['storm'],{wind10:80});const m=mottoWord(c,['storm','dew_possible'],at(2026,12,24,18));check('motto-warning-first',m&&m.warn&&/Sturm/.test(m.text),m);}
{const m=mottoWord(card('cold',[],{temperature:3}),['cold'],at(2026,12,24,18));check('motto-occasion',m&&m.occasion==='xmas'&&!m.warn,m);}
{const m=mottoWord(card('summer_day',[],{temperature:27,dew_point:12}),['summer_day'],at(2026,7,7,11));check('motto-saying',m&&!m.warn&&m.text&&m.text!=='Sommertag',m);}
check('icons-plain-terms',['storm','heat','summer_day','uv_high','thunderstorm','extreme_heat'].every(k=>{const t=W(k,{wind10:80,temperature:39,uv:7}).text;return !/!$/.test(t)&&!/^(Achtung|Vorsicht)/.test(t);}),null);
// V3.7.11 (operator rule): the word catalogue never hedges – no "wahrscheinlich", "vermutlich", "Neigung"; "möglich" only in the
// six approved phrases, and at most one icon of the carousel says "möglich"
{const fs=await import('node:fs');const src=fs.readFileSync(new URL('../frontend/weather-words.js',import.meta.url),'utf8').replace(/\/\*[\s\S]*?\*\//g,'').replace(/\/\/.*$/gm,'');
 const OK=new Set(['Nebel möglich','Reif möglich','Bodenfrost möglich','Schnee möglich','Schneeregen möglich','Glätte möglich']);
 const lits=[...src.matchAll(/'([^'\n]*)'/g)].map(m=>m[1]);const hedge=lits.filter(t=>/möglich|mögl\.|wahrscheinlich|vermutlich|eigung\b/i.test(t)&&!OK.has(t));
 check('no-hedge-words',lits.length>200&&hedge.length===0,hedge);
 const ks=['fog_possible','hoarfrost_possible','snow_possible','sleet_possible','ice'],seen=[];let worst=0;
 for(const mw of [{},{temperature:.5,humidity:96},{temperature:1.5,humidity:92,dew_delta:1},{temperature:-.5,humidity:97,dew_delta:.4}])for(const main of ks){
  const others=ks.filter(x=>x!==main);for(let d=1;d<=28;d++){const now=at(2026,12,d,8);const n=ks.map(k=>stateWord(card(main,others,mw),k,now)?.text||'').filter(t=>/möglich/.test(t));seen.push(...n);worst=Math.max(worst,n.length);}}
 check('max-two-moeglich-over-three-icons',worst>=1&&worst<=2,{worst,used:[...new Set(seen)]});
 const k3=['fog_possible','snow_possible','ice'];let worst3=0;
 for(const main of k3)for(let d=1;d<=28;d++){const now=at(2026,12,d,8),o=k3.filter(x=>x!==main);worst3=Math.max(worst3,k3.map(k=>stateWord(card(main,o,{}),k,now)?.text||'').filter(t=>/möglich/.test(t)).length);}
 check('max-one-moeglich-up-to-three-icons',worst3===1,worst3);}
const tag=bad.length?'FAIL':'PASS';console.log(tag,'V3.7.2 word checks',n,bad);process.exit(bad.length?1:0);
