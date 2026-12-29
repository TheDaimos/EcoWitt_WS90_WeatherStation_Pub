/* Weather Station Premium · Dynamic Lunar Engine (WSP-LUNAR-ENGINE-001)
   Christian Köhler, ursprünglicher Schöpfer und Projektgründer.

   Geometry: sun direction on the visible lunar disc, bright-limb position angle,
   parallactic angle and the resulting on-screen rotation. Pure functions, no DOM.

   Conventions (tested in tests/test-lunar-engine.mjs):
   - Texture frame = the original artwork: celestial north up, celestial east LEFT
     (naked-eye view from the northern hemisphere). x → right, y → up, z → observer.
   - Phase angle i (Sun–Moon–Earth): 0 = full moon, π = new moon.
     Illuminated fraction k = (1 + cos i) / 2.
   - Bright-limb position angle χ: measured from celestial north through east
     (Meeus, Astronomical Algorithms, eq. 48.5). Waxing ≈ 270° (west limb, right).
   - Parallactic angle q: position angle of the zenith (Meeus eq. 14.1).
     Screen rotation (zenith up) = q, applied clockwise on the canvas. */
export const TAU=Math.PI*2, D2R=Math.PI/180;
const fin=Number.isFinite;
export const clamp=(v,a,b)=>v<a?a:v>b?b:v;
export const wrap360=x=>((x%360)+360)%360;

/** Unit sun vector on the visible hemisphere (texture frame) for phase angle i and limb PA χ (radians). */
export function sunVector(i,chi){
 if(!fin(i))i=0;if(!fin(chi))chi=1.5*Math.PI;
 const s=Math.sin(i);
 return [-Math.sin(chi)*s,Math.cos(chi)*s,Math.cos(i)];
}
export const illuminatedFraction=i=>(1+Math.cos(i))/2;
/** Phase angle from illuminated fraction (0..1). Waxing/waning is NOT encoded here – use χ. */
export const phaseAngleFromFraction=k=>Math.acos(clamp(2*clamp(fin(k)?k:1,0,1)-1,-1,1));
/** Synodic phase p (0 new, .25 first quarter, .5 full, .75 last quarter) → phase angle and waxing flag. */
export function phaseFromSynodic(p){
 if(!fin(p))return null;p=((p%1)+1)%1;
 // elongation e = 360°·p; phase angle i ≈ 180° − e (small-angle approximation of the Sun–Moon distance ratio)
 const e=p*TAU,i=Math.PI-(e<=Math.PI?e:TAU-e);
 return {i,waxing:p<.5,fraction:illuminatedFraction(i)};
}

/* ---------------- low-precision ephemeris (same series as frontend/astronomy.js) --------------- */
const R=D2R,sn=x=>Math.sin(x*R),cs=x=>Math.cos(x*R);
function equatorial(l,b){const e=23.4393;return {ra:wrap360(Math.atan2(sn(l)*cs(e)-Math.tan(b*R)*sn(e),cs(l))/R),dec:Math.asin(sn(b)*cs(e)+cs(b)*sn(e)*sn(l))/R};}
/** Geocentric sun/moon ecliptic + equatorial coordinates (degrees), t in ms (UTC). */
export function lunarEphemeris(t){
 if(!fin(t))return null;
 const d=t/86400000-10957.5,ms=wrap360(357.529+0.98560028*d),sl=wrap360(280.459+0.98564736*d+1.915*sn(ms)+.020*sn(2*ms));
 const ml0=wrap360(218.316+13.176396*d),mm=wrap360(134.963+13.064993*d),f=wrap360(93.272+13.229350*d),el=wrap360(297.850+12.190749*d);
 const ml=wrap360(ml0+6.289*sn(mm)+1.274*sn(2*el-mm)+.658*sn(2*el)+.214*sn(2*mm)-.186*sn(ms)-.114*sn(2*f));
 const mb=5.128*sn(f)+.280*sn(mm+f)+.277*sn(mm-f)+.173*sn(2*el-f);
 // Distance (km): main terms, Meeus ch. 47 – the same terms weather-astro.js uses for super/micro moon.
 const dist=385000.56-20905.355*cs(mm)-3699.111*cs(2*el-mm)-2955.968*cs(2*el)-569.925*cs(2*mm);
 return {d,sunLon:sl,moonLon:ml,moonLat:mb,sun:equatorial(sl,0),moon:equatorial(ml,mb),distanceKm:dist};
}
/** Full lunar geometry for time t (ms UTC) and optional observer (degrees).
 *  Units: phaseAngle, brightLimbPA, parallactic, brightLimbZenith in radians; altitude and azimuth (from north over east) in degrees; ra/dec as returned by the series (degrees). */
export function lunarGeometry(t,lat,lon){
 const e=lunarEphemeris(t);if(!e)return null;
 const elong=Math.acos(clamp(cs(e.moonLon-e.sunLon)*cs(e.moonLat),-1,1));            // geocentric elongation (rad)
 // phase angle (Meeus 48.3) with sun distance 1 AU ≈ 149.6e6 km
 const Rs=149597870.7,i=Math.atan2(Rs*Math.sin(elong),e.distanceKm-Rs*Math.cos(elong));
 const a0=e.sun.ra*R,d0=e.sun.dec*R,a=e.moon.ra*R,dd=e.moon.dec*R;
 const chi=Math.atan2(Math.cos(d0)*Math.sin(a0-a),Math.sin(d0)*Math.cos(dd)-Math.cos(d0)*Math.sin(dd)*Math.cos(a0-a));   // Meeus 48.5
 const synodic=wrap360(e.moonLon-e.sunLon)/360;
 const out={time:t,phaseAngle:i,fraction:illuminatedFraction(i),waxing:synodic<.5,synodic,brightLimbPA:(chi+TAU)%TAU,
  distanceKm:e.distanceKm,ra:e.moon.ra,dec:e.moon.dec,observer:null,parallactic:null,altitude:null,azimuth:null,orientation:'celestial-north-up'};
 if(fin(lat)&&fin(lon)&&Math.abs(lat)<=90&&Math.abs(lon)<=180){
  const lst=wrap360(280.46061837+360.98564736629*e.d+lon),H=(lst-e.moon.ra)*R,ph=lat*R;
  const q=Math.atan2(Math.sin(H),Math.tan(ph)*Math.cos(dd)-Math.sin(dd)*Math.cos(H));         // Meeus 14.1
  const alt=Math.asin(clamp(Math.sin(ph)*Math.sin(dd)+Math.cos(ph)*Math.cos(dd)*Math.cos(H),-1,1))/R;
  const az=wrap360(Math.atan2(Math.sin(H),Math.cos(H)*Math.sin(ph)-Math.tan(dd)*Math.cos(ph))/R+180);
  Object.assign(out,{observer:{lat,lon},parallactic:q,altitude:alt,azimuth:az,orientation:'zenith-up',
   // position angle of the bright limb relative to the zenith (Meeus: χ − q)
   brightLimbZenith:((out.brightLimbPA-q)%TAU+TAU)%TAU});
 }
 return out;
}
/** Canonical display state for the 8-phase legend: no real orientation, documented convention. */
export function canonicalPhase(index,hemisphere='north'){
 const p=((index%8)+8)%8/8,ph=phaseFromSynodic(p);
 return {phaseAngle:ph.i,fraction:ph.fraction,waxing:ph.waxing,brightLimbPA:ph.waxing?1.5*Math.PI:.5*Math.PI,rotation:hemisphere==='south'?Math.PI:0,orientation:'canonical-'+hemisphere};
}
/** Normalise any caller input into renderer lighting parameters. */
export function lightingFromState(s){
 const o=s||{};let i=o.phaseAngle;
 if(!fin(i)&&fin(o.fraction))i=phaseAngleFromFraction(o.fraction);
 let waxing=o.waxing;
 if(!fin(i)&&fin(o.synodic)){const ph=phaseFromSynodic(o.synodic);i=ph.i;if(typeof waxing!=='boolean')waxing=ph.waxing;}
 if(!fin(i))i=0;
 i=clamp(i,0,Math.PI);
 let chi=o.brightLimbPA;
 if(!fin(chi))chi=waxing===false?.5*Math.PI:1.5*Math.PI;
 const rotation=fin(o.rotation)?o.rotation:fin(o.parallactic)?o.parallactic:0;
 return {phaseAngle:i,brightLimbPA:((chi%TAU)+TAU)%TAU,rotation,sun:sunVector(i,chi),fraction:illuminatedFraction(i)};
}
