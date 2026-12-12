/* Weather Station Premium · V3.7.2 DEV (Claude) · human weather words.
   One place decides what the weather icons and the astronomy line say:
   - the wording follows how clear the measurement is ("Feuchte Luft" … "Taunass"). V3.7.11 (operator rule): no hedge words –
     never "wahrscheinlich", "vermutlich" or "Neigung"; "möglich" only for Nebel, Reif/Bodenfrost, Schnee, Schneeregen and Glätte, and at most ONE
     icon in the carousel says "möglich" (hazards first, then carousel order) – with more than three icons a second one on every
     other day; the others show their plain measured word,
   - one word per day, state and stage, rolled deterministically (same word on every view and device that day),
   - every stage has a short form; fitNames() shows the long word only where it fits without squeezing (with hysteresis),
   - warnings are marked (amber), playful sayings and occasions can be switched off ("Lockere Sprüche"),
   - the shared light phase (Abenddämmerung, Einbrechende Nacht …) comes from the computed sun and the measured light.
   The backend state ids stay unchanged; this module only changes what the card shows. Nothing here measures weather. */
import {solarContext} from './astronomy.js?v=3.0.11';

const fin=v=>typeof v==='number'&&Number.isFinite(v);
const num=v=>fin(v)?v:null;
const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{};
const FUN_KEY='wsp.fun.sayings';
// '~' marks a playful saying (shown only with "Lockere Sprüche"), w:true marks a warning stage (amber name).
const S=(s,words,w=false)=>({s,words,w});
const MAYBE=/möglich/;
const RAIN=['drizzle_possible','light_rain','moderate_rain','heavy_rain','precip_recent','freezing_rain_possible'];
const SNOW=['snow_possible','sleet_possible'];
const HAZARD=new Set(['sunrise_ice_possible','thunderstorm','freezing_rain_possible','ice','heavy_rain','storm','storm_gust','severe_frost','extreme_heat','stormy']);

export function funOn(){try{return localStorage.getItem(FUN_KEY)!=='off'}catch{return true}}
export function setFun(card,on){try{localStorage.setItem(FUN_KEY,on?'on':'off')}catch{}if(card)card._wspWordsKey='';}

// ---- deterministic daily dice ------------------------------------------------------------------------------------
function dayKey(now){const d=new Date(now);return d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate();}
function hash(s){let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619);}return h>>>0;}
const SHOUT=t=>/^(Achtung|Vorsicht|Raus)\b|Warnung|!$/.test(t.replace(/^~/,''));
// icon: plain terms only (no sayings, no shouted warnings) · motto: sayings (with the fun switch) and warnings
function pick(list,seed,mode='icon'){const fun=funOn();let use=mode==='icon'?list.filter(t=>!t.startsWith('~')&&!SHOUT(t)):mode==='warn'?list.filter(t=>SHOUT(t)&&!t.startsWith('~')):list.filter(t=>t.startsWith('~')&&fun);
 if(!use.length)return '';return use[hash(seed+'|'+mode)%use.length].replace(/^~/,'');}

// ---- light phase (shared by header and astronomy) ------------------------------------------------------------------
const PHASES={
 low_eve:S('Abendsonne',['Tief stehende Sonne','Abendsonne','Goldenes Licht']),
 low_morn:S('Morgensonne',['Tief stehende Sonne','Morgensonne']),
 sunset:S('Sonnenuntergang',['Sonnenuntergang','Die Sonne geht']),
 sunrise:S('Sonnenaufgang',['Sonnenaufgang','Die Sonne kommt']),
 dusk:S('Dämmerung',['Abenddämmerung','Es dämmert']),
 dawn:S('Dämmerung',['Morgendämmerung','Es wird hell','Morgengrauen']),
 late_eve:S('Später Abend',['Einbrechende Nacht','Später Abend','Blaue Stunde']),
 early_morn:S('Früher Morgen',['Erstes Morgenlicht','Früher Morgen','Der Tag erwacht']),
 night:S('Nacht',['Nacht']),
 deep_eve:S('Nacht',['Nacht','Tiefe Nacht','Sternenzeit']),
 deep_morn:S('Nacht',['Nacht','Tiefe Nacht']),
 early_dark:S('Früh dunkel',['Früh dunkel','Schon dunkel']),
 day:S('Tag',['Tag'])};
const TECH=alt=>alt>=0?'Sonne über dem Horizont':alt>=-6?'Bürgerliche Dämmerung':alt>=-12?'Nautische Dämmerung':alt>=-18?'Astronomische Dämmerung':'Astronomische Nacht';
export function phaseKey(alt,rising,{dark=false,clear=true}={}){
 if(!fin(alt))return null;
 if(Math.abs(alt+.833)<=1)return rising?'sunrise':'sunset';
 if(alt>10)return 'day';
 if(alt>0)return rising?'low_morn':'low_eve';
 if(alt>=-6)return dark&&!rising?'early_dark':rising?'dawn':'dusk';
 if(alt>=-12)return rising?'early_morn':'late_eve';
 if(alt>=-18)return 'night';
 return rising?'deep_morn':clear?'deep_eve':'night';}
export function lightPhase(card,now=Date.now()){
 const c=solarContext(card,now);if(!c)return null;const a=obj(stateOf(card)?.attributes),f=obj(a.messwerte);
 const rising=c.trend==='Ansteigend',lux=num(f.lux),rh=num(f.humidity);
 const dark=a.licht==='dark'||(lux!==null&&lux<=10&&c.alt<0);
 const clear=rh===null||rh<90;let key=phaseKey(c.alt,rising,{dark,clear});
 if(key==='deep_eve'&&!clear)key='night';
 const p=PHASES[key],text=pick(p.words,dayKey(now)+'|lp|'+key)||p.s;
 const fmt=n=>n.toLocaleString('de-DE',{maximumFractionDigits:1,minimumFractionDigits:1});
 let measured='';if(lux!==null&&c.alt<6){measured=dark&&c.alt>-6?'Gemessen: schon dunkler als für den Sonnenstand üblich':lux>50&&c.alt<-6?'Gemessen: heller als für den Sonnenstand üblich (Kunstlicht?)':'';}
 const summer=c.alt<-6&&key!=='deep_eve'&&key!=='deep_morn'&&Math.abs(card?._hass?.config?.latitude||0)>48&&isSummerNight(now)?' · im Sommer keine astronomische Nacht':'';
 return {key,text,short:p.s,tech:TECH(c.alt)+' · Sonne '+fmt(c.alt)+'°, '+(rising?'steigend':c.trend==='Absteigend'?'sinkend':'gleichbleibend')+summer,measured,alt:c.alt,rising};}
function isSummerNight(now){const m=new Date(now).getMonth();return m>=4&&m<=7;}

// ---- weather words ---------------------------------------------------------------------------------------------------
const W={
 dew_possible:[S('Feuchte Luft',['Feuchte Luft','Hohe Luftfeuchte']),S('Taubildung',['Tau bildet sich','Taubildung','Feucht vom Tau']),S('Taunass',['Taunass','Alles nass vom Tau','Nasses Gras'])],
 wet_unknown:[S('Feucht',['Es ist feucht','Nasse Oberflächen']),S('Noch nass',['Noch nass vom Regen'])],
 fog_possible:[S('Trübe Luft',['Nebel möglich','Trübe Luft','Feucht-kühl']),S('Neblig',['Nebel zieht auf','Neblig-trüb','Milchglas']),S('Nebel',['Nebel','Nebelsuppe','Waschküche','Nebelwand','~Blindflug','~Dicke Luft'])],
 mist_possible:[S('Diesig',['Etwas diesig','Leicht diesig']),S('Dunstig',['Diesig','Dunstig','Milchige Luft'])],
 hoarfrost_possible:[S('Bodenfrost',['Reif möglich','Bodenfrost möglich','Bodenfrost','Frostiger Boden']),S('Reifbildung',['Reif bildet sich','Reifbildung']),S('Reif',['Reif','Weiß bereift'])],
 drizzle_possible:[S('Niesel',['Es nieselt','Nieselregen','Feiner Regen'])],
 light_rain:[S('Tröpfeln',['Es tröpfelt','Ein paar Tropfen','~Das meiste fällt daneben']),S('Leichter Regen',['Leichter Regen','Es regnet leicht'])],
 moderate_rain:[S('Regen',['Es regnet','Regen','Ordentlicher Regen','~Schirmwetter','~Gummistiefelwetter','~Gut fürs Gras'])],
 heavy_rain:[S('Starkregen',['Starkregen','Es schüttet','Kräftiger Regen'],true),S('Wolkenbruch',['Wolkenbruch','Es gießt in Strömen','Es gießt aus Eimern','Achtung, Starkregen!'],true)],
 precip_recent:[S('Regen',['Es regnet','Regen gemessen'])],
 snow_possible:[S('Winterluft',['Schnee möglich','Winterluft','Kalt & feucht']),S('Schneeflocken',['Schnee liegt in der Luft','Schneeflocken unterwegs']),S('Schnee',['Es schneit','Schneefall','Flockenwirbel'])],
 sleet_possible:[S('Nasskalt',['Schneeregen möglich','Nasskalt','Kalt & nass']),S('Schneeregen',['Schneeregen im Anflug','Schneematsch von oben'])],
 cold:[S('Kühl',['Frisch','Kühl']),S('Kalt',['Kalt','Knapp über null'])],
 frost:[S('Frostig',['Leichter Frost','Frostig','~Handschuhwetter']),S('Frost',['Frost','Es friert','Knackig kalt','~Mütze auf!','~Scheibe kratzen einplanen'])],
 severe_frost:[S('Strenger Frost',['Strenger Frost','Klirrende Kälte'],true),S('Bitterkalt',['Eisige Kälte','Bitterkalt','Achtung, bitterkalt!'],true)],
 ice:[S('Rutschig',['Glätte möglich','Rutschige Stellen','Vorsicht, rutschig'],true),S('Glättegefahr',['Glättegefahr','Vorsicht, glatt','Vorsicht, Glätte!'],true),S('Glatteis',['Glatteisgefahr','Vorsicht, Glatteis','Spiegelglatt'],true)],
 sunrise_ice_possible:[S('Blitzeis',['Vorsicht, Blitzeis','Morgens Glättegefahr','Blitz- & Glatteis'],true)],
 freezing_rain_possible:[S('Eisregen',['Vorsicht, Eisregen','Gefrierende Nässe'],true),S('Eisregen',['Eisregen','Gefrierender Regen – Vorsicht'],true)],
 sunny_possible:[S('Sonnig',['Sonnig','Freundlich','Sonnenschein']),S('Sonne satt',['Strahlender Sonnenschein','Sonne satt','Wolkenlos wirkend'])],
 partly_cloudy_possible:[S('Wechselhaft',['Wechselhaft','Sonne und Wolken','Mal Sonne, mal Wolken']),S('Wolkig',['Heiter bis wolkig','Gedämpfte Sonne'])],
 overcast_possible:[S('Bedeckt',['Bedeckt','Grauer Himmel','Wolkenverhangen']),S('Trüb',['Düster','Trüber Tag','Grau in grau'])],
 calm:[S('Windstill',['Windstill','Kein Lüftchen','Flaute'])],
 windy:[S('Windig',['Windig','Frischer Wind','Frische Brise','~Drachenwetter!','~Frisur egal']),S('Kräftiger Wind',['Kräftiger Wind','Ordentlich Wind']),S('Starker Wind',['Starker Wind','Steifer Wind'])],
 stormy:[S('Stürmisch',['Stürmisch','Stürmischer Wind'],true)],
 storm:[S('Sturm',['Sturm','Achtung, Sturm!'],true),S('Schwerer Sturm',['Schwerer Sturm','Achtung, schwerer Sturm!'],true),S('Orkan',['Orkanartiger Sturm','Orkan','Orkan – drinnen bleiben!'],true),S('Orkan',['Orkan','Orkan – drinnen bleiben!'],true)],
 storm_gust:[S('Sturmböen',['Sturmböen','Vorsicht, Sturmböen!'],true),S('Schwere Böen',['Schwere Sturmböen','Vorsicht, schwere Böen!'],true),S('Orkanböen',['Orkanartige Böen'],true),S('Orkanböen',['Orkanböen'],true)],
 heat:[S('Heiß',['Heiß','Hitze','Sommerhitze','~Flip-Flop-Wetter!','~Freibad ruft','~Wassereis-Alarm','~Grillwetter deluxe'])],
 extreme_heat:[S('Starke Hitze',['Starke Hitze','Brütend heiß','Viel trinken!','~Siesta-Zeit','~Hitzefrei wäre schön'],true),S('Glutofen',['Extreme Hitze','~Glutofen','Hitzewarnung!','Viel trinken, Schatten suchen!'],true)],
 thunderstorm:[S('Fernes Gewitter',['Gewitter in der Ferne','Fernes Gewitter','~Auf Drachensteigen verzichten wir heute','~Golfrunde lieber verschieben']),S('Gewitter nah',['Gewitter in der Nähe','~Badesee? Heute lieber nicht','~Heute kein Gipfel-Selfie'],true),S('Gewitter!',['Gewitter ganz nah','Gewitter über uns','Achtung, Gewitter!','Raus aus dem Wasser!'],true)],
 summer_day:[S('Sommertag',['Sommertag','~Flip-Flop-Wetter!','~Kurze-Hosen-Wetter','~Biergartenwetter','~Eis geht immer','~Barfuß-Alarm'])],
 muggy:[S('Schwül',['Schwül','Feuchtwarm','Klebrige Luft']),S('Drückend',['Drückend schwül','Tropenluft','Wie im Gewächshaus','~Deo-Härtetest'])],
 gusty:[S('Böig',['Böig','Auffrischende Böen','~Hut festhalten'])],
 uv_high:[S('UV mittel',['~Cap nicht vergessen',"~Nimm 'ne Cappy mit",'~Sunglasses, Baby','Sonnenschutz empfohlen']),S('UV hoch',['Eincremen nicht vergessen!','LSF 30 empfehlenswert!','Heute lieber mit Sunblocker!']),S('UV sehr hoch',['Achtung, starke Sonne!','LSF 50 und Schatten!','Mittags lieber drinnen'],true),S('UV extrem',['UV-Warnung!','Extreme Sonne – Schatten suchen!'],true)],
 unavailable:[S('Offline',['Wetterstation offline'])],
 disabled:[S('Pausiert',['Wettererkennung pausiert'])],
 unknown:[S('Unklar',['Wetterlage unklar'])]};
const SPECIAL={
 morgentau:S('Morgentau',['Morgentau']),raureif:S('Raureif',['Raureif']),wetterleuchten:S('Wetterleuchten',['Wetterleuchten','Blitze am Horizont']),
 approach:S('Gewitter naht',['Gewitter zieht heran'],true),leave:S('Gewitter zieht ab',['Gewitter zieht ab']),
 sunglasses:S('Sonnenbrille',['Sonnenbrillenwetter','Zu hell für ohne','~Sonnenbrille auf, Coolness an','~Blinzeln ist kein Plan','~Sunglasses, Baby']),
 glare:S('Blendsonne',['Achtung, Blendsonne!','Sonne auf Augenhöhe','Sonnenbrille ins Auto!'],true)};
export const WORD_STATES=Object.keys(W);
// V3.7.2 additive states: kept out of the protected weather catalog (its ids/icons stay byte-identical); the card merges these.
export const EXTRA_STATES={
 labels:{summer_day:'Sommertag',muggy:'Schwül',gusty:'Böig',uv_high:'UV erhöht'},
 details:{summer_day:'Sommertag · Lufttemperatur 25 bis unter 30 °C, nicht schwül (meteorologischer Sommertag)',muggy:'Schwül · Taupunkt ab 16 °C, drückend ab 20 °C (übliche Wetterdienst-Schwelle)',gusty:'Böig · Böen ab 30 km/h und mindestens 18 km/h über dem 10-Minuten-Mittel, unterhalb von Sturmböen',uv_high:'UV erhöht · gemessener UV-Index ab 3 bei Sonnenhöhe über 10° (WHO-Stufen mittel, hoch, sehr hoch, extrem)'},
 icons:{summer_day:'aie-02-sonnenstrahlen-durch-wolken',muggy:'aie-01-waerme',gusty:'wind',uv_high:'aie-02-sonnenstrahlen-durch-wolken'}};

function stateOf(c){const h=c?._rawHass||c?._hass;return h?.states?.['sensor.wetterstation_wetterzustand'];}
function stage(k,f,a,ctx){
 const t=num(f.temperature),rh=num(f.humidity),dd=num(f.dew_delta),w=num(f.wind10)??num(f.wind_now),g=num(f.gust10)??num(f.gust_now),tw=num(f.wet_bulb),rate=num(f.rain_rate),lx=num(f.light15),dp=num(f.dew_point),uv=num(f.uv);
 const r15=num(f.rain15),ge=(v,x)=>v!==null&&v>=x,le=(v,x)=>v!==null&&v<=x,lt=(v,x)=>v!==null&&v<x;
 switch(k){
 case 'dew_possible':return ge(rh,98)&&le(dd,.5)?2:ge(rh,95)&&le(dd,1)?1:0;
 case 'wet_unknown':return ge(r15,.05)?1:0;
 case 'fog_possible':return a.nebel==='sehr hoch'?2:a.nebel==='hoch'||(ge(rh,98)&&le(dd,.5))?1:0; // V3.7.12: measured floor – 98 % / ≤0.5 K is never "Nebel möglich"
 case 'mist_possible':return ge(rh,95)?1:0;
 case 'hoarfrost_possible':return le(t,-2)&&ge(rh,97)&&le(dd,.5)?2:lt(t,0)&&ge(rh,95)?1:0;
 case 'light_rain':return rate!==null&&rate<.3?0:1;
 case 'heavy_rain':return ge(rate,30)?1:0;
 case 'snow_possible':return le(t,-1)&&le(tw,-1.5)?2:le(t,.5)&&le(tw,-.5)?1:0;
 case 'sleet_possible':return le(tw,1)&&le(t,2)?1:0;
 case 'cold':return lt(t,2)?1:0;
 case 'frost':return t!==null&&t<=-3?1:0;
 case 'severe_frost':return le(t,-15)?1:0;
 case 'ice':return le(t,-1)&&ge(r15,.05)?2:lt(t,0)?1:0;
 case 'freezing_rain_possible':return lt(t,0)?1:0;
 case 'sunny_possible':return ge(lx,.85)?1:0;
 case 'partly_cloudy_possible':return ge(num(f.light_range),.45)?0:1;
 case 'overcast_possible':return lt(lx,.1)?1:0;
 case 'windy':return w===null||w<39?0:w<50?1:2;
 case 'storm':return w===null||w<89?0:w<103?1:w<118?2:3;
 case 'storm_gust':return g===null||g<89?0:g<103?1:g<118?2:3;
 case 'extreme_heat':return ge(t,38)?1:0;
 case 'thunderstorm':{const d=ctx.dist;return d===null?1:d>20?0:d>=10?1:2;}
 case 'muggy':return ge(dp,20)?1:0;
 case 'uv_high':return uv===null||uv<6?0:uv<8?1:uv<11?2:3;
 default:return 0;}}
function special(k,f,a,ctx,st,candidates){
 const lp=ctx.lp,lx=num(f.lux);
 if(k==='dew_possible'&&st>=1&&lp&&lp.rising&&lp.alt>=-6&&lp.alt<=10)return 'morgentau';
 if(k==='hoarfrost_possible'&&candidates.includes('fog_possible')&&num(f.temperature)!==null&&f.temperature<0)return 'raureif';
 if(k==='thunderstorm'){if(lp&&lp.alt<-6&&ctx.dist!==null&&ctx.dist>15)return 'wetterleuchten';if(ctx.trend==='in')return 'approach';if(ctx.trend==='out')return 'leave';}
 if(k==='sunny_possible'&&st>=1&&lx!==null&&lx>=50000)return 'sunglasses';
 if(k==='low_sun'&&num(f.light15)!==null&&f.light15>=.65&&lp&&lp.alt<=15)return 'glare';
 return '';}
function stormTrend(c,dist){if(dist===null)return '';const list=(c._wspStormDist=c._wspStormDist||[]);if(list[list.length-1]!==dist){list.push(dist);if(list.length>4)list.shift();}if(list.length<3)return '';const l=list.slice(-3);return l[0]>l[1]&&l[1]>l[2]?'in':l[0]<l[1]&&l[1]<l[2]?'out':'';}

// ---- occasions (only with "Lockere Sprüche", never with a warning) -------------------------------------------------
function easter(y){const a=y%19,b=Math.floor(y/100),c=y%100,d=Math.floor(b/4),e=b%4,f=Math.floor((b+8)/25),g=Math.floor((b-f+1)/3),h=(19*a+b-d-g+15)%30,i=Math.floor(c/4),k=c%4,l=(32+2*e+2*i-h-k)%7,m=Math.floor((a+11*h+22*l)/451),month=Math.floor((h+l-7*m+114)/31),day=(h+l-7*m+114)%31+1;return new Date(y,month-1,day);}
export function holiday(now){const d=new Date(now),y=d.getFullYear(),key=(d.getMonth()+1)+'-'+d.getDate(),fixed={'1-1':'Neujahr','5-1':'Tag der Arbeit','10-3':'Tag der Deutschen Einheit','12-25':'1. Weihnachtstag','12-26':'2. Weihnachtstag'};
 if(fixed[key])return fixed[key];const e=easter(y),off=Math.round((new Date(y,d.getMonth(),d.getDate())-e)/86400000);
 return ({'-2':'Karfreitag','1':'Ostermontag','39':'Christi Himmelfahrt','50':'Pfingstmontag'})[off]||'';}
function bridgeDay(now){const d=new Date(now),e=easter(d.getFullYear());return Math.round((new Date(d.getFullYear(),d.getMonth(),d.getDate())-e)/86400000)===40;}
export function occasion(now,cands,f){
 const d=new Date(now),M=d.getMonth()+1,D=d.getDate(),h=d.getHours(),dow=d.getDay(),t=num(f.temperature),w=num(f.wind10);
 const rain=cands.some(k=>RAIN.includes(k)),snow=cands.some(k=>SNOW.includes(k)||k==='hoarfrost_possible'),dry=!rain&&!snow,sunny=cands.includes('sunny_possible'),fog=cands.includes('fog_possible')||cands.includes('mist_possible');
 const O=(id,words,festive=false)=>({id,words,festive});
 if(M===1&&D===1&&h<2)return O('ny',['HAPPY NEW YEAR!','Ein frohes neues Jahr!'],true);
 if(M===12&&D===31){if(h>=22&&fog)return O('nye-fog',['Feuerwerk im Nebel – viel Glück!'],true);return O('nye',['Guten Rutsch!','Rutscht gut rüber'],true);}
 if(M===1&&D===1)return O('nyd',['Frohes Neujahr!','Frohes neues Jahr','Prosit Neujahr'],true);
 const xmas=(M===12&&D===24&&h>=14)||(M===12&&(D===25||D===26));
 if(xmas){if(snow)return O('xmas-white',['Weiße Weihnachten!'],true);if(rain&&t!==null&&t>=5)return O('xmas-green',['Grüne Weihnachten','Frohes Fest – mit Schirm'],true);return O('xmas',D===24?['Besinnliche Weihnachten!','Frohe Weihnachten','Frohes Fest','Ho … Ho … Ho …']:['Frohe Weihnachten','Frohes Fest','Ho … Ho … Ho …'],true);}
 if(holiday(now)&&h<12)return O('holiday',['Feiertag – ausschlafen!'],true);
 if(bridgeDay(now)&&h<12)return O('bridge',['Brückentag!'],true);
 if(dow===5&&h>=15&&h<18&&dry)return O('fri',['Endlich Freitag!','Feierabend in Sicht']);
 if((dow===5||dow===6)&&h>=16&&h<18&&dry&&t!==null&&t>=18)return O('happy',['Noch ist Happy Hour!','Aperitif-Zeit']);
 if((dow===5||dow===6)&&h>=18&&dry&&t!==null&&t>=20)return O('cocktail',['Cocktail Time','Feierabend-Drink?']);
 if((dow===6||dow===0)&&h>=7&&h<11&&sunny)return O('weekend',['Wochenende – raus mit dir!','Frühstück draußen?']);
 if(dow===0&&rain)return O('sofa',['Sofa-Sonntag','Perfekter Serientag']);
 if(dow===1&&h>=6&&h<10&&rain)return O('monday-rain',['Montag halt','Typisch Montag']);
 if(dow===1&&h>=6&&h<10&&sunny)return O('monday-sun',['Montag, aber sonnig','Guter Start']);
 if(h>=19&&h<23&&t!==null&&t>=20&&(w===null||w<12)&&dry)return O('evening',['Lauer Sommerabend','Terrassenwetter']);
 if((h>=22||h<4)&&t!==null&&t>=15&&dry&&!fog&&cands.some(k=>k==='night'||k==='dark'))return O('stars',['Sterne gucken?']);
 return null;}

// ---- public: the word for one state ----------------------------------------------------------------------------------
const LIGHT=new Set(['twilight','night','low_sun','dark']);
export function stateWord(c,k,now=Date.now()){
 const a=obj(stateOf(c)?.attributes),f=obj(a.messwerte),cands=[a&&stateOf(c)?.state,...(Array.isArray(a.nebenzustaende)?a.nebenzustaende:[])].filter(Boolean);
 const lp=lightPhase(c,now),ev=obj(a.blitzaktivitaet),distRaw=num(ev.last_near_km),dist=distRaw!==null&&distRaw>=0?distRaw:null;
 const ctx={lp,dist,trend:k==='thunderstorm'?stormTrend(c,dist):''},day=dayKey(now);
 let st,entry,id;
 const sp=special(k,f,a,ctx,k in W?stage(k,f,a,ctx):0,cands);
 if(sp){entry=SPECIAL[sp];id=sp;}
 else if(LIGHT.has(k)){if(!lp)return null;entry=PHASES[lp.key];id='lp|'+lp.key;return {text:lp.text,short:entry.s,warn:false,fun:false,light:true};}
 else if(W[k]){st=stage(k,f,a,ctx);entry=W[k][Math.min(st,W[k].length-1)];id=k+'|'+st;}
 else return null;
 // V3.7.11 (operator): at most one "möglich" in the carousel (two with more than three icons, kept rare) – only the first state (hazards first, then carousel order) whose current stage
 // offers a "möglich" word may use it; every other state falls back to its plain words.
 let words=entry.words;
 if(!sp&&words.some(t=>MAYBE.test(t))){const order=[...cands.filter(x=>HAZARD.has(x)),...cands.filter(x=>!HAZARD.has(x))].filter(x=>W[x]&&W[x][Math.min(stage(x,f,a,ctx),W[x].length-1)].words.some(t=>MAYBE.test(t)));
  // more than three icons: a second "möglich" is tolerated, but only on every other day (kept rare on purpose)
  const i=order.indexOf(k),ok=i===0||(i===1&&cands.length>3&&hash(day+'|maybe2')%2===0);
  if(!ok)words=words.filter(t=>!MAYBE.test(t));}
 const text=pick(words,day+'|'+id)||entry.s;return {text,short:entry.s,warn:!!entry.w,fun:false,entry,id,day};}
// The main state may carry an occasion (festive days always, ordinary ones on every second time window).
export function occasionWord(c,mainKey,now=Date.now()){
 if(!funOn())return null;const a=obj(stateOf(c)?.attributes),f=obj(a.messwerte),cands=[stateOf(c)?.state,...(Array.isArray(a.nebenzustaende)?a.nebenzustaende:[])].filter(Boolean);
 if(['unavailable','disabled','unknown'].includes(mainKey)||cands.some(k=>HAZARD.has(k)))return null;
 const ow=stateWord(c,mainKey,now);if(ow?.warn)return null;
 const o=occasion(now,cands,f);if(!o)return null;const d=new Date(now),win=dayKey(now)+'|'+o.id+'|'+(o.festive?'':Math.floor(d.getHours()/3));
 if(!o.festive&&hash(win+'|show')%2)return null;
 return {text:o.words[hash(win)%o.words.length],short:o.words[0].length<=16?o.words[0]:o.words[0].split(/[ –!?]/)[0],warn:false,fun:true,occasion:o.id};}

// ---- the motto line ---------------------------------------------------------------------------------------------------
export function mottoWord(c,keys,now=Date.now()){
 const words=keys.map(k=>({k,w:(()=>{try{return stateWord(c,k,now)}catch{return null}})()})).filter(x=>x.w&&x.w.entry);
 for(const {k,w} of words)if(w.warn){const t=pick(w.entry.words,w.day+'|'+w.id,'warn')||('Achtung, '+w.short+'!');return {text:t,warn:true,key:k};}
 const occ=keys.length?occasionWord(c,keys[0],now):null;if(occ)return {text:occ.text,warn:false,key:keys[0],occasion:occ.occasion};
 for(const {k,w} of words.slice(0,1)){const t=pick(w.entry.words,w.day+'|'+w.id,'fun');if(t)return {text:t,warn:false,key:k};}
 return null;}

// ---- fit: long word only where it fits luftig, short form otherwise (hysteresis 24 px); ≥3 words may wrap to 2 lines
const PAD=6,HYST=24;
let measureCtx=null;
function textWidth(el,text){measureCtx=measureCtx||document.createElement('canvas').getContext('2d');const cs=getComputedStyle(el);measureCtx.font=`${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;const ls=parseFloat(cs.letterSpacing)||0;return (measureCtx.measureText(text).width+ls*text.length)*1.03+1;} // V3.7.12: 3 % + 1 px safety (WebKit lays text out slightly wider than the canvas measures)
function balancedLines(el,text){const words=text.split(' ');if(words.length<3)return null;let best=null;for(let i=1;i<words.length;i++){const l1=words.slice(0,i).join(' '),l2=words.slice(i).join(' ');if(words.slice(i).length<2&&i<words.length-1)continue;const m=Math.max(textWidth(el,l1),textWidth(el,l2));if(!best||m<best.m)best={m,l1,l2,single:words.slice(i).length===1};}return best&&!best.single?best:null;}
// Names may be wider than their icon column as long as neighbouring names keep a gap (adjacent half-widths + GAP ≤ pitch).
// Every name starts with its day word; on conflict the less important state (higher rank) gives way first:
// long → two balanced lines (≥3 words, not in the pair layout) → short form. Hysteresis: a name only grows back once
// HYST px more than needed are free, so nothing flips back and forth.
const GAP=14;
function options(n,pair,room){const long=n.dataset.wspLong,short=n.dataset.wspShort||long,o=[{mode:'long',w:textWidth(n,long)}];
 if(!pair){const bl=balancedLines(n,long);if(bl)o.push({mode:'two',w:bl.m,bl});}
 if(short!==long)o.push({mode:'short',w:textWidth(n,short)});else if(o.length===1)o.push({mode:'short',w:o[0].w});
 return o.sort((a,b)=>({long:0,two:1,short:2}[a.mode]-{long:0,two:1,short:2}[b.mode]));}
export function shortFits(n){const b=n.parentElement;return !b||textWidth(n,n.dataset.wspShort||n.textContent)<=b.clientWidth+1;}
export function fitNames(root){
 const center=root?.querySelector('[data-aie-center]');if(!center)return;
 const items=[...center.querySelectorAll(':scope>button[data-aie-open]')].filter(b=>getComputedStyle(b).display!=='none'&&b.getClientRects().length).map(b=>({b,n:b.querySelector(':scope>span.name[data-wsp-long]')})).filter(x=>x.n);
 if(!items.length)return;const head=center.closest('header')||center,room=it=>{const lh=parseFloat(getComputedStyle(it.n).lineHeight)||16;return it.b.getBoundingClientRect().top-head.getBoundingClientRect().top>=lh+4;};const pair=!!center.dataset.pair,cs=getComputedStyle(center),gapC=parseFloat(cs.columnGap)||0;
 for(const it of items){it.slot=parseFloat(it.b.style.getPropertyValue('--slot'))||0;it.rank=+it.b.dataset.aieRank||0;it.opts=options(it.n,pair,room(it));it.k=0;it.prev=it.n.dataset.wspFit||'long';it.cw=it.b.clientWidth;}
 items.sort((a,b)=>a.slot-b.slot);
 const pitch=items.length>1?(pair?center.clientWidth/2:Math.max(...items.map(x=>x.cw))+gapC):center.clientWidth;
 const wOf=it=>it.opts[it.k].w+2*PAD+(it.opts[it.k].mode===it.prev?0:(it.k<it.opts.findIndex(o=>o.mode===it.prev)?HYST:0));
 const limit=it=>Math.max(it.cw,pair?pitch-GAP:Math.min(center.clientWidth,pitch*1.9));
 for(const it of items)while(it.k<it.opts.length-1&&wOf(it)>limit(it))it.k++;
 for(let guard=0;guard<40;guard++){let bad=null;for(let i=0;i+1<items.length;i++){const a=items[i],c=items[i+1],dist=(c.slot-a.slot)*pitch;if(wOf(a)/2+wOf(c)/2+GAP>dist){bad=[a,c];break;}}
  if(!bad)break;const [a,c]=bad,lo=(a.rank>c.rank?a:c),hi=lo===a?c:a,step=x=>x.k<x.opts.length-1?(x.k++,true):false;if(!step(lo)&&!step(hi))break;}
 for(const it of items){const o=it.opts[it.k],n=it.n,html=o.mode==='two'?esc(o.bl.l1)+'<br>'+esc(o.bl.l2):esc(o.mode==='long'?n.dataset.wspLong:(n.dataset.wspShort||n.dataset.wspLong));
  if(n.dataset.wspFit!==o.mode||n._wspHtml!==html){n.dataset.wspFit=o.mode;n._wspHtml=html;n.innerHTML=html;}
  const need=Math.ceil(o.w+2*PAD),over=!pair&&need>it.cw;const w=over?need+'px':'',ml=over?Math.floor((it.cw-need)/2)+'px':'';
  if(n.style.width!==w)n.style.width=w;if(n.style.marginLeft!==ml){n.style.marginLeft=ml;n.style.marginRight=ml;}
  if(pair){const img=it.b.querySelector('img'),iw=img?Math.ceil(img.getBoundingClientRect().width):0,bw=Math.max(need,iw)+6+'px';if(it.b.style.width!==bw)it.b.style.width=bw;}}}
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const WORDS_CSS=`.shell>header{position:relative}
.shell>header .wsp-sky-badge[data-wsp-float]{position:absolute!important;margin:0!important;z-index:14}
.shell>header .wsp-sky-badge[data-wsp-float=phone]{width:40px!important}
.shell>header .wsp-sky-badge[data-wsp-float=gear]{width:52px!important}
@media(prefers-reduced-motion:no-preference){.shell>header .wsp-sky-badge[data-wsp-float]>svg{animation:wspBadgeFloat 5.5s ease-in-out infinite}}
@keyframes wspBadgeFloat{0%,100%{translate:0 0}50%{translate:0 -2px}}
.shell>header>[data-aie-center]:has(>.wsp-motto){position:relative;padding-top:calc(var(--wsp-motto-size,13.5px)*1.85 + 2px)}
.shell>header>[data-aie-center]>.wsp-motto{position:absolute;left:0;right:0;top:0;height:calc(var(--wsp-motto-size,13.5px)*1.85);display:flex;align-items:center;justify-content:center;pointer-events:none;z-index:2;overflow:visible}
.shell>header>[data-aie-center]>.wsp-motto>span{font-family:Georgia,'Times New Roman',serif;font-style:italic;font-weight:600;font-size:var(--wsp-motto-size,13.5px);line-height:1.2;letter-spacing:.03em;white-space:nowrap;padding:0 .2em;background:linear-gradient(180deg,#ffffff 0%,#e9eef4 45%,#b8c3cf 78%,#9aa6b4 100%);-webkit-background-clip:text;background-clip:text;color:transparent;-webkit-text-fill-color:transparent;filter:drop-shadow(0 1px 0 #10161ecc)}
.shell>header>[data-aie-center]>.wsp-motto[data-warn]>span{background:linear-gradient(180deg,#ffe2b0 0%,#f6b45a 50%,#d98a2c 100%);-webkit-background-clip:text;background-clip:text;filter:drop-shadow(0 1px 0 #3d1e06cc)}
@container station (min-width:760px){.shell>header>[data-aie-center]{--wsp-motto-size:15px}}
/* V3.7.10 (operator): every carousel name reserves two lines, so the header never changes height when a word switches between
   one and two lines; single-line names sit vertically centred in that space. */
.shell>header>[data-aie-center]>button>span.name{line-height:1.12!important;margin-top:.56em!important;margin-bottom:.56em!important}
.shell>header>[data-aie-center]>button>span.name[data-wsp-fit=two]{white-space:normal!important;line-height:1.12!important;text-wrap:balance;overflow:visible!important;margin-top:0!important;margin-bottom:0!important}
.shell>header>[data-aie-center]>button>span.name[data-wsp-long]{overflow:visible!important;text-overflow:clip!important;flex:none}
.shell>header>[data-aie-center]>button>span.name[data-wsp-warn]{color:#f2a54a!important;-webkit-text-fill-color:#f2a54a;text-shadow:0 1px 0 #4a2508,0 0 6px #f08a2440}`;
