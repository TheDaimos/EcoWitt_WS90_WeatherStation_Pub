/* Weather Station Premium · Dynamic Lunar Engine · Lunar eclipse geometry
   Christian Köhler, ursprünglicher Schöpfer und Projektgründer.

   Earth's shadow at the Moon's distance, in units of the lunar radius:
   umbra ≈ 2.65 R☾, penumbra ≈ 4.65 R☾ (mean values; NASA lunar eclipse essentials,
   Espenak: umbral radius ≈ 4,600 km, penumbral radius ≈ 8,100 km, R☾ = 1,737 km).
   The Moon moves west→east through the shadow, so its EAST limb (left in the
   texture frame) enters first: the shadow centre travels from left to right.

   Real events: only with validated contact times and shadow geometry. The bundled
   eclipse catalogue has dates and maximum times but no contacts (contacts:null), so
   real eclipses are announced but never animated as if exact. All animated states
   here are SYNTHETIC demo scenarios and are labelled as such. */
import {clamp} from './lunar-geometry.js?v=3.9.2';

export const UMBRA_R=4600/1737.4, PENUMBRA_R=8100/1737.4;
/** Synthetic demo scenarios: offset = minimum distance of the shadow centre from the Moon centre (R☾). */
export const ECLIPSE_SCENARIOS={
 total:{offset:.35,label:'Totale Mondfinsternis (Simulation)'},
 partial:{offset:2.25,label:'Partielle Mondfinsternis (Simulation)'},
 penumbral:{offset:3.95,label:'Halbschattenfinsternis (Simulation)'}
};
/** Contact distances (shadow centre ↔ Moon centre, R☾). */
export const CONTACTS={P:PENUMBRA_R+1,U:UMBRA_R+1,T:UMBRA_R-1};
/**
 * Shadow position for a synthetic scenario at progress p ∈ [0,1].
 * Returns the shadow centre in texture-frame disc units (x right, y up).
 */
export function eclipseAt(type,p,{offset}={}){
 const sc=ECLIPSE_SCENARIOS[type]||ECLIPSE_SCENARIOS.total;
 const g=Number.isFinite(offset)?offset:sc.offset;
 const half=Math.sqrt(Math.max(0,(CONTACTS.P+.6)**2-g*g));
 p=clamp(Number.isFinite(p)?p:.5,0,1);
 const x=-half+2*half*p,y=-g,d=Math.hypot(x,y);
 return {type,synthetic:true,label:sc.label,center:[x,y],distance:d,umbra:UMBRA_R,penumbra:PENUMBRA_R,stage:eclipseStage(d,g),
  magnitude:{umbral:(UMBRA_R+1-d)/2,penumbral:(PENUMBRA_R+1-d)/2}};
}
/** Human readable stage, derived only from the geometry (no invented times). */
export function eclipseStage(d,minDistance){
 if(!Number.isFinite(d))return {key:'none',label:'Keine Finsternis'};
 if(d>=CONTACTS.P)return {key:'outside',label:'Außerhalb des Erdschattens'};
 if(d>=CONTACTS.U)return {key:'penumbral',label:'Halbschatten'};
 if(d>=CONTACTS.T)return {key:'partial',label:'Partielle Phase (Kernschatten)'};
 return {key:Math.abs(d-(minDistance??d))<.02?'maximum':'total',label:Math.abs(d-(minDistance??d))<.02?'Totalität – Maximum':'Totalität'};
}
/* Per-pixel shadow terms. (x,y) on the disc in R☾, shadow {center,umbra,penumbra}.
   Returns [sunlit, umbral] in 0..1:
   sunlit – fraction of direct sunlight reaching the point (penumbra gradient);
   umbral – weight of the copper umbral light (soft edge from atmospheric refraction). */
export function shadowTerms(x,y,sh,edge=.09){
 const dx=x-sh.center[0],dy=y-sh.center[1],d=Math.sqrt(dx*dx+dy*dy);
 const ur=sh.umbra,pr=sh.penumbra;
 // penumbra: visible solar area grows from 0 at the umbra edge to 1 at the outer edge (approx. linear in d)
 let lit=(d-ur)/(pr-ur);lit=lit<0?0:lit>1?1:lit;lit=lit*lit*(3-2*lit)*.85+lit*.15;
 let u=(ur+edge-d)/(2*edge);u=u<0?0:u>1?1:u;u=u*u*(3-2*u);
 return [lit,u,d/ur];
}
/** Mean umbral coverage and mean direct sunlight over the disc (for glass/sky tint and labels). */
export function diskCoverage(sh,edge=.09){
 if(!sh)return {umbral:0,sunlit:1};
 let u=0,l=0,n=0;for(let a=-1;a<=1.0001;a+=.125)for(let b=-1;b<=1.0001;b+=.125)if(a*a+b*b<1){const t=shadowTerms(a,b,sh,edge);u+=t[1];l+=t[0]*(1-t[1]);n++;}
 return {umbral:u/n,sunlit:l/n};
}
