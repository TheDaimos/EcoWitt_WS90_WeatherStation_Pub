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

export function assessRoad({obs=null,forecast=null,local=null}={}){
 const evidence=[];
 const o=obs&&n(obs.age_min)!==null&&obs.age_min<=OBS_MAX_AGE_MIN?obs:null;
 const oc=o?OBS_CODES[o.condition]??null:null,ot=o?n(o.temperature):null;
 const lt=n(local?.temperature),ld=n(local?.dew_point),lr=n(local?.rain_rate),lw=local?.wet===true||(lr!==null&&lr>0);
 if(obs&&!o)evidence.push('Straßenmessung zu alt');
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
 if(fkind&&!(possible&&possible[0]==='black_ice'))return result('forecast',fkind,{o,oc,ot,forecast,evidence:[...evidence,'Prognose: '+CONDITION_LABELS[fc]+' in '+fmtH(forecast.hours_ahead)]});
 if(possible)return result('possible',possible[0],{o,oc,ot,forecast,evidence:[...evidence,possible[1]]});
 return result('none',null,{o,oc,ot,evidence});
}
const fmt=v=>String(Math.round(v*10)/10).replace('.',',');
const fmtH=h=>h<1?'unter 1 h':Math.floor(h)+'–'+(Math.floor(h)+1)+' h';
function result(level,kind,{o,oc,ot,forecast=null,evidence}){
 const label=level==='none'?(oc?'Keine Glätte gemeldet':'Keine Glättehinweise'):level==='measured'?KIND_LABELS[kind]+' gemessen':level==='forecast'?KIND_LABELS[kind]+' vorhergesagt':KIND_LABELS[kind]+' möglich';
 return {level,kind,label,slippery_possible:level!=='none',road_condition:oc?CONDITION_LABELS[oc]:null,road_temperature:ot,station:o?.station||null,distance_km:n(o?.distance_km),observation_age_min:n(o?.age_min),forecast_hours:level==='forecast'?n(forecast?.hours_ahead):null,evidence};
}
