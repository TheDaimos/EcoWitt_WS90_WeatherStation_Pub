/* Vorbereitung (nicht eingebunden): Anzeige für WR `precipitation_motion` · Christian Köhler · Weather Station Premium.
   Erwartete Antwort (Entwurf, WR-Branch claude/wr-radar-motion):
   {status:'available', motion:{status:'ok',from_compass:'SW',speed_km_h:34,correlation:0.8},
    track:{status:'ok',series:[{distance_km,arrival_min,rate_mm_h}],begin_min,peak:{rate_mm_h,arrival_min},nearest_wet_km}} */
const de=v=>Number(v).toLocaleString('de-DE',{maximumFractionDigits:1});
const hm=t=>{const d=new Date(t);return String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0');};
const COMPASS_DE={N:'Norden',NNO:'Nordnordost',NO:'Nordost',ONO:'Ostnordost',O:'Osten',OSO:'Ostsüdost',SO:'Südost',SSO:'Südsüdost',S:'Süden',SSW:'Südsüdwest',SW:'Südwest',WSW:'Westsüdwest',W:'Westen',WNW:'Westnordwest',NW:'Nordwest',NNW:'Nordnordwest'};
const DIR_SHORT={NO:'nordöstlich',SO:'südöstlich',SW:'südwestlich',NW:'nordwestlich',N:'nördlich',O:'östlich',S:'südlich',W:'westlich'};
const near=c=>DIR_SHORT[c]||DIR_SHORT[c?.slice(-2)]||DIR_SHORT[c?.slice(-1)]||'';
/* Zuverlässigkeit nimmt mit der Vorlaufzeit ab (Zellen entstehen/zerfallen). */
export function reliability(arrivalMin,correlation=1){const c=Math.max(0,Math.min(1,correlation));const t=arrivalMin<=30?1:arrivalMin<=60?.8:arrivalMin<=120?.55:.3;const v=c*t;return v>=.7?'hoch':v>=.45?'mittel':'gering';}
export function motionSummary(res,now=Date.now()){
 const m=res?.motion,t=res?.track;
 if(res?.status!=='available'||m?.status!=='ok')return {direction:'nicht bewertbar',arrival:null,detail:null};
 const direction='aus '+(COMPASS_DE[m.from_compass]||m.from_compass)+' · '+de(m.speed_km_h)+' km/h';
 if(t?.status!=='ok'||t.begin_min==null)return {direction,arrival:'Kein Regen in Zugrichtung',detail:null};
 const at=now+t.begin_min*60000,rel=reliability(t.begin_min,m.correlation);
 const detail=t.begin_min<1?'Regen erreicht den Standort':'Regen '+de(t.nearest_wet_km)+' km '+near(m.from_compass)+' · Ankunft ca. '+hm(at);
 return {direction,arrival:t.begin_min<1?'jetzt':'ca. '+hm(at),detail,reliability:rel,peak:t.peak?{rate:t.peak.rate_mm_h,at:now+t.peak.arrival_min*60000}:null};
}
