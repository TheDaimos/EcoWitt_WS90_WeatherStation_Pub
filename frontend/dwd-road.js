/* DWD-003 · Glättebewertung (Weather Station Premium by Christian Köhler).
   Reine Logik ohne Abruf. Dieselben Regeln und Testfälle gelten für die Python-Sensoren (R4).
   Eingänge:
   - obs:      DWD-Straßenmessstelle (GMA/BUFR) {condition: Code 0–7, temperature: °C, age_min, station, distance_km}
   - forecast: DWD-Fahrbahnprognose (SWSMOS) {condition: Code 1–6, temperature: °C, hours_ahead}
   - local:    eigene Station {temperature, dew_point, rain_rate (mm/h), wet: true/false/null}
   Ergebnis: Stufe measured > forecast > possible > none, Art ice/snow/frost/freezing_wet/black_ice.
   Regeln: Gemessenes wird nie aus Prognose oder lokalen Werten abgeleitet; „möglich“ ist nie eine Bestätigung. */

export const OBS_CODES=Object.freeze({0:'dry',1:'moist',2:'wet',3:'rime',4:'snow',5:'ice',6:'glaze',7:'not_dry'});
export const FORECAST_CODES=Object.freeze({1:'dry',2:'moist',3:'snow',4:'rime',5:'freezing_wet',6:'glaze'});
export const CONDITION_LABELS=Object.freeze({dry:'Trocken',moist:'Feucht',wet:'Nass',rime:'Reif',snow:'Schnee',ice:'Eis',glaze:'Glatteis',not_dry:'Nicht trocken',freezing_wet:'Gefrierende Nässe'});
export const KIND_LABELS=Object.freeze({ice:'Eisglätte',snow:'Schneeglätte',frost:'Reifglätte',freezing_wet:'Überfrierende Nässe',black_ice:'Blitzeis'});
export const LEVELS=Object.freeze(['none','possible','forecast','measured']);
export const OBS_MAX_AGE_MIN=60,FORECAST_HOURS=6,FREEZE_C=0.5;

const n=v=>typeof v==='number'&&Number.isFinite(v)?v:null;
const wetCond=c=>['moist','wet','not_dry'].includes(c);

/* Ortsbefund der eigenen Station (AIE + Sensoren): nie „trocken“, wenn es am Standort nieselt,
   regnet, der Nässesensor anspricht oder die Luft gesättigt ist (≥ 97 % bei Taupunktabstand ≤ 1 K). */
export const SATURATION_RH=97,SATURATION_SPREAD=1;
const RAIN_FLAGS=['drizzle_possible','light_rain','moderate_rain','heavy_rain','freezing_rain_possible','sleet_possible','snow_possible','precip_recent'];
export function localEvidence({flags=[],messwerte=null,sensorWet=false,rainRate=null}={}){
 const fl=new Set(Array.isArray(flags)?flags:[]),f=messwerte&&typeof messwerte==='object'?messwerte:{};
 const rh=n(f.humidity),spread=n(f.dew_delta),rate=n(rainRate)??n(f.rain_rate);
 const drizzle=fl.has('drizzle_possible');
 const rain=drizzle||RAIN_FLAGS.some(k=>fl.has(k))||f.rain_observed===true||(rate!==null&&rate>0);
 const wetSensor=sensorWet===true||f.wet===1||f.wet===true;
 const saturated=rh!==null&&rh>=SATURATION_RH&&(spread===null||spread<=SATURATION_SPREAD);
 const fog=fl.has('fog_possible')||fl.has('mist_possible');
 const wet=rain||wetSensor||saturated;
 const note=drizzle?'am Standort Nieselregen':rain?'am Standort Niederschlag':wetSensor?'am Standort nass (Sensor)':saturated?'am Standort feucht (Luftfeuchte '+Math.round(rh)+' %)':null;
 // 3.9.8: bestätigter Niederschlag (gemessen oder von der AIE erkannt, nicht nur „möglich“) – setzt die Fahrbahn auf nass.
 const rainConfirmed=f.rain_observed===true||(rate!==null&&rate>0)||['light_rain','moderate_rain','heavy_rain','precip_recent'].some(k=>fl.has(k));
 return {wet,rain,rainConfirmed,drizzle,saturated,fog,wetSensor,humidity:rh,note,flags:[...fl]};
}

/* 3.9.8 · Fahrbahnzustand aus mehreren DWD-Straßenmessstellen (WeatherRouter road_ring, ab WR 1.0.7.5).
   Nur frische Messstellen in Reichweite. Glätte (Reif/Schnee/Eis/Glatteis) einer Messstelle zählt immer.
   Sonst entfernungsgewichtetes Mittel (1/d², d mindestens 1 km) von trocken 0 · feucht/nicht trocken 1 · nass 2:
   unter 0,5 Trocken, unter 1,5 Feucht, sonst Nass. Fahrbahntemperatur ebenso gewichtet. */
export const RING_SCORE=Object.freeze({0:0,1:1,7:1,2:2}),SLIPPERY_RANK=Object.freeze({3:1,4:2,5:3,6:4});
const r2=v=>Math.round(v*100)/100;
export function combineRoadStations(stations,{max_km=30,now=Date.now()}={}){
 const age=s=>{const t=Date.parse(s?.observed_at);return Number.isFinite(t)?(now-t)/60000:null;};
 const use=(Array.isArray(stations)?stations:[]).filter(s=>s&&Number.isInteger(s.condition_code)&&OBS_CODES[s.condition_code]&&n(s.distance_km)!==null&&s.distance_km<=max_km&&age(s)!==null&&age(s)>=-5&&age(s)<=OBS_MAX_AGE_MIN);
 if(!use.length)return null;
 const w=s=>1/Math.max(1,s.distance_km)**2,sum=(a,f)=>a.reduce((t,s)=>t+f(s),0);
 const slip=use.filter(s=>SLIPPERY_RANK[s.condition_code]).sort((a,b)=>SLIPPERY_RANK[b.condition_code]-SLIPPERY_RANK[a.condition_code]||a.distance_km-b.distance_km)[0]||null;
 let condition,score=null;
 if(slip)condition=slip.condition_code;
 else{score=r2(sum(use,s=>w(s)*RING_SCORE[s.condition_code])/sum(use,w));condition=score<0.5?0:score<1.5?1:2;}
 const temps=use.filter(s=>n(s.surface_temperature_c)!==null);
 return {condition,temperature:temps.length?r2(sum(temps,s=>w(s)*s.surface_temperature_c)/sum(temps,w)):null,
  age_min:Math.max(...use.map(age)),station:slip?slip.station_id:use.length===1?use[0].station_id:use.length+' Messstellen',
  distance_km:slip?slip.distance_km:Math.min(...use.map(s=>s.distance_km)),combined:use.length>1&&!slip,score,
  stations:use.map(s=>({station_id:s.station_id,name:s.name||null,distance_km:s.distance_km,condition_code:s.condition_code,label:CONDITION_LABELS[OBS_CODES[s.condition_code]],water_film_mm:n(s.water_film_mm),temperature:n(s.surface_temperature_c),observed_at:s.observed_at||null}))};
}
/* Fahrbahnzustand mit eigener Station: meldet sie Regen oder spricht der Nässesensor an, ist die Fahrbahn am
   Standort nass – auch wenn die Messstellen trocken melden. Glätte einer Messstelle bleibt unberührt. */
export function assessRoad(args={}){
 const a=assessRoadCore(args),local=args.local||null,o=a.station?args.obs:null;
 const localWet=local?.rain===true||local?.wet_sensor===true;
 let road_condition=a.road_condition,road_condition_source=road_condition?(o?.combined?'stations':'station'):null;
 if(localWet&&(road_condition===null||['Trocken','Feucht','Nicht trocken'].includes(road_condition))){
  road_condition='Nass';road_condition_source='local';
  const why=local.rain===true?'eigene Station: Niederschlag':'eigene Station: Nässesensor';
  if(a.road_condition&&a.road_condition!=='Nass')a.evidence=[...a.evidence.filter(x=>!/^Messstelle trocken, /.test(x)),(o?.combined?'Messstellen im Mittel':'Messstelle')+' '+a.road_condition.toLowerCase()+', '+why];
 }
 return {...a,road_condition,road_condition_source,stations:o?.stations||null};
}
function assessRoadCore({obs=null,forecast=null,local=null,max_station_km=null}={}){
 const evidence=[];
 const far=obs&&n(max_station_km)!==null&&n(obs.distance_km)!==null&&obs.distance_km>max_station_km;
 if(far)evidence.push('Messstelle '+fmt(obs.distance_km)+' km entfernt – außerhalb der eingestellten Reichweite ('+fmt(max_station_km)+' km)');
 const o=!far&&obs&&n(obs.age_min)!==null&&obs.age_min<=OBS_MAX_AGE_MIN?obs:null;
 const oc=o?OBS_CODES[o.condition]??null:null,ot=o?n(o.temperature):null;
 const lt=n(local?.temperature),ld=n(local?.dew_point),lr=n(local?.rain_rate),lw=local?.wet===true||(lr!==null&&lr>0);
 if(obs&&!o&&!far)evidence.push('Straßenmessung zu alt');
 // 1. Gemessen (nur DWD-Straßenmessstelle)
 if(oc==='ice'||oc==='glaze')return result('measured','ice',{o,oc,ot,evidence:[...evidence,'Messstelle meldet '+CONDITION_LABELS[oc]]});
 if(oc==='snow')return result('measured','snow',{o,oc,ot,evidence:[...evidence,'Messstelle meldet Schnee']});
 if(oc==='rime')return result('measured','frost',{o,oc,ot,evidence:[...evidence,'Messstelle meldet Reif']});
 // 2. Prognose (SWSMOS) innerhalb des Vorhersagefensters
 const fc=forecast&&n(forecast.hours_ahead)!==null&&forecast.hours_ahead>=0&&forecast.hours_ahead<=FORECAST_HOURS?FORECAST_CODES[forecast.condition]??null:null;
 const fkind={glaze:'ice',freezing_wet:'freezing_wet',snow:'snow',rime:'frost'}[fc]||null;
 // 3. Möglich: Nässe auf gefrierender Fahrbahn bzw. Regen bei Frost (lokal)
 let possible=null;
 if(wetCond(oc)&&ot!==null&&ot<=FREEZE_C)possible=['freezing_wet','Nasse Fahrbahn bei '+fmt(ot)+' °C'];
 else if(lw&&((lt!==null&&lt<=FREEZE_C)||(ot!==null&&ot<=0)))possible=['black_ice','Niederschlag/Nässe bei Frost'+(lt!==null?' (lokal '+fmt(lt)+' °C)':'')];
 else if(ot!==null&&ot<=0&&lt!==null&&ld!==null&&lt-ld<=1)possible=['frost','Fahrbahn unter 0 °C bei feuchter Luft'];
 // 3b. Eigene Station (AIE-Zustände): gefrierender Regen, Eis, Schnee/Schneeregen, Reif.
 const fl=new Set(Array.isArray(local?.flags)?local.flags:[]);
 if(!possible){
  if(fl.has('freezing_rain_possible'))possible=['black_ice','Eigene Station: gefrierender Regen möglich'];
  else if(fl.has('ice'))possible=['ice','Eigene Station: Glätte erkannt'];
  else if((fl.has('snow_possible')||fl.has('sleet_possible'))&&(lt===null||lt<=1.5))possible=['snow','Eigene Station: '+(fl.has('snow_possible')?'Schneefall':'Schneeregen')+' möglich'];
  else if(fl.has('hoarfrost_possible')||fl.has('sunrise_ice_possible'))possible=['frost','Eigene Station: Reif/Eisansatz möglich'];
 }
 const note=lw&&typeof local?.note==='string'?local.note:null;
 if(fkind&&!(possible&&possible[0]==='black_ice'))return result('forecast',fkind,{o,oc,ot,forecast,note,evidence:[...evidence,'Prognose: '+CONDITION_LABELS[fc]+' in '+fmtH(forecast.hours_ahead)]});
 if(possible)return result('possible',possible[0],{o,oc,ot,forecast,note,evidence:[...evidence,possible[1]]});
 return result('none',null,{o,oc,ot,note,evidence:note&&oc==='dry'?[...evidence,'Messstelle trocken, '+note]:evidence});
}
const fmt=v=>String(Math.round(v*10)/10).replace('.',',');
const fmtH=h=>h<1?'unter 1 h':Math.floor(h)+'–'+(Math.floor(h)+1)+' h';
function result(level,kind,{o,oc,ot,forecast=null,note=null,evidence}){
 const label=level==='none'?(note?'Keine Glätte · '+note:oc?'Keine Glätte gemeldet':'Keine Glättehinweise'):level==='measured'?KIND_LABELS[kind]+' gemessen':level==='forecast'?KIND_LABELS[kind]+' vorhergesagt':KIND_LABELS[kind]+' möglich';
 return {level,kind,label,slippery_possible:level!=='none',road_condition:oc?CONDITION_LABELS[oc]:null,road_temperature:ot,station:o?.station||null,distance_km:n(o?.distance_km),observation_age_min:n(o?.age_min),forecast_hours:level==='forecast'?n(forecast?.hours_ahead):null,local_note:note,evidence};
}
