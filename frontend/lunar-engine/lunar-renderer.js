/* Weather Station Premium · Dynamic Lunar Engine · CPU shading core
   Christian Köhler, ursprünglicher Schöpfer und Projektgründer.

   One per-pixel pass over size-matched texture buffers (silver master, optional registered
   blood master). Lighting is computed analytically on the sphere – no raster shadow masks.

   Model (linear light, sRGB in/out):
     inside the disc   n = (u, v, √(1−u²−v²)),  μ₀ = n·s (sun), μ = n_z (observer)
       terminator      L = smoothstep(−w, w, μ₀/μ)  (screen-consistent softness; at full moon μ₀/μ = 1)
       surface law     f = mix(1, 2μ₀/(μ₀+μ), ls)   (Lommel–Seeliger relative to full moon; = 1 at full moon)
       earthshine      E = e·(1−cos i)/2 · desaturated, slightly blue texture on the night side
       eclipse         sunlit·(1−U)·silver + U·B(d)·blood  (penumbra gradient, soft umbra, copper light)
     outside the disc the master's own glow is kept and weighted by the light of the nearest limb.
   Full moon without eclipse reproduces the master pixel-for-pixel (byte copy fast path). */
import {shadowTerms} from './lunar-eclipse.js?v=3.9.2';

const S2L=new Float32Array(256);for(let i=0;i<256;i++){const c=i/255;S2L[i]=c<=.04045?c/12.92:((c+.055)/1.055)**2.4;}
const L2S=new Uint8ClampedArray(4097);for(let i=0;i<=4096;i++){const c=i/4096;L2S[i]=Math.round(255*(c<=.0031308?12.92*c:1.055*c**(1/2.4)-.055));}
const enc=x=>L2S[x<=0?0:x>=1?4096:(x*4096+.5)|0];
const sstep=(a,b,x)=>{let t=(x-a)/(b-a);t=t<0?0:t>1?1:t;return t*t*(3-2*t);};

export const DEFAULT_LOOK=Object.freeze({
 terminator:.06,      // softness of the shadow line (in μ₀/μ units)
 surfaceLaw:.55,      // 0 = flat mask, 1 = full Lommel–Seeliger falloff towards the terminator
 earthshine:.022,     // maximum earthshine (linear, relative to the full moon) at new moon – calibrated to the former artwork (≈2 %)
 earthshineTint:[.78,.9,1.25],
 night:.006,          // residual night-side floor so the disc never turns into a flat hole
 glow:1,              // weight of the master's original glow
 umbraEdge:.09,       // soft umbra edge (R☾)
 umbraGain:1.0,       // brightness of the copper umbral light in totality (1 = master brightness at the umbra limb)
 umbraDim:.16,        // umbral brightness while much of the disc is still sunlit (exposure: the eye adapts in totality)
 umbraDepth:.55       // relative darkening towards the umbra centre
});

/**
 * Shade one tile in place.
 * @param {Uint8ClampedArray} out  RGBA N×N
 * @param {Uint8ClampedArray} silver RGBA N×N (silver master sampled to the tile)
 * @param {Uint8ClampedArray|null} blood RGBA N×N aligned to the silver disc, or null
 * @param {number} N tile size
 * @param {{cx:number,cy:number,r:number}} disc normalised disc geometry of the tile
 * @param {{sun:number[],phaseAngle:number,fraction:number}} light from lightingFromState()
 * @param {object} look DEFAULT_LOOK overrides
 * @param {object|null} eclipse {center:[x,y],umbra,penumbra}
 */
export function shadeTile(out,silver,blood,N,disc,light,look=DEFAULT_LOOK,eclipse=null){
 const lk={...DEFAULT_LOOK,...look};
 const [sx,sy,sz]=light.sun,cx=disc.cx*N,cy=disc.cy*N,r=disc.r*N,ir=1/r;
 const w=Math.max(1e-4,lk.terminator),ls=Math.max(0,Math.min(1,lk.surfaceLaw));
 const earth=Math.max(0,lk.earthshine)*(1-Math.cos(light.phaseAngle))/2,[er,eg,eb]=lk.earthshineTint,night=lk.night;
 const full=!eclipse&&sz>=.99999&&lk.glow===1;
 const sxy=Math.hypot(sx,sy);
 // limb sample for the glow: point at 96 % radius
 const lr=.96,lz=Math.sqrt(1-lr*lr),glowFrac=.25+.75*light.fraction;
 const useBlood=!!(eclipse&&blood);
 // exposure adaptation by umbral coverage: the copper umbra is faint next to the bright penumbral part and fully visible in totality
 let exposure=1;
 if(eclipse){let sum=0,n=0;for(let a=-1;a<=1.0001;a+=.2)for(let b=-1;b<=1.0001;b+=.2)if(a*a+b*b<1){const t=shadowTerms(a,b,eclipse,lk.umbraEdge);sum+=t[1];n++;}
  const covered=n?sum/n:0;exposure=lk.umbraDim+(lk.umbraGain-lk.umbraDim)*covered**3.5;}
 let bR=0,bG=0,bB=0;
 if(useBlood){ // mean copper colour for the umbral glow outside the disc
  let n=0;for(let k=0;k<blood.length;k+=4*97){if(blood[k+3]>200){bR+=S2L[blood[k]];bG+=S2L[blood[k+1]];bB+=S2L[blood[k+2]];n++;}}
  if(n){bR/=n;bG/=n;bB/=n;}
 }
 for(let py=0;py<N;py++){
  const v=-(py+.5-cy)*ir;
  for(let px=0;px<N;px++){
   const k=(py*N+px)*4,a=silver[k+3];
   if(a===0){out[k]=out[k+1]=out[k+2]=out[k+3]=0;continue;}
   const u=(px+.5-cx)*ir,rho2=u*u+v*v;
   if(full){out[k]=silver[k];out[k+1]=silver[k+1];out[k+2]=silver[k+2];out[k+3]=a;continue;}
   if(rho2>=1){
    // glow outside the disc: light of the nearest limb point
    const rho=Math.sqrt(rho2),du=u/rho,dv=v/rho;
    let g=sstep(-.15,.25,lr*(du*sx+dv*sy)+lz*sz)*glowFrac*lk.glow,cr=0,cg=0,cb=0;
    if(eclipse){const t=shadowTerms(du,dv,eclipse,lk.umbraEdge);const sun=t[0]*(1-t[1]);
     if(useBlood){cr=bR*t[1]*.6;cg=bG*t[1]*.6;cb=bB*t[1]*.6;}g*=sun;}
    const lr0=S2L[silver[k]],lg0=S2L[silver[k+1]],lb0=S2L[silver[k+2]];
    const al=Math.min(1,g+(cr+cg+cb)*2);
    if(al<=0){out[k]=out[k+1]=out[k+2]=out[k+3]=0;continue;}
    const m=1/al;
    out[k]=enc((lr0*g+cr)*m);out[k+1]=enc((lg0*g+cg)*m);out[k+2]=enc((lb0*g+cb)*m);out[k+3]=Math.round(a*al);
    continue;
   }
   const z=Math.sqrt(1-rho2),mu0=u*sx+v*sy+z*sz;
   const t=z>1e-3?mu0/z:(mu0>0?1e3:-1e3);
   const L=sstep(-w,w,t);
   const f=mu0>0?(1-ls)+ls*Math.min(1.25,2*mu0/(mu0+z)):1-ls;
   const I=L*f;
   const r0=S2L[silver[k]],g0=S2L[silver[k+1]],b0=S2L[silver[k+2]];
   if(!eclipse&&I>=.99999&&L>=.99999){out[k]=silver[k];out[k+1]=silver[k+1];out[k+2]=silver[k+2];out[k+3]=a;continue;}
   const y=.2126*r0+.7152*g0+.0722*b0,dark=(1-L)*(earth+night);
   let R=r0*I+y*er*dark,G=g0*I+y*eg*dark,B=b0*I+y*eb*dark;
   if(eclipse){
    const tt=shadowTerms(u,v,eclipse,lk.umbraEdge),sun=tt[0],U=tt[1];
    R*=sun;G*=sun;B*=sun;
    if(U>0){
     const depth=1-lk.umbraDepth*(1-Math.min(1,tt[2]*tt[2])),gain=exposure*depth*U;
     let br,bg,bb;
     if(useBlood&&blood[k+3]>0){br=S2L[blood[k]];bg=S2L[blood[k+1]];bb=S2L[blood[k+2]];}
     else {const yy=y*.42;br=yy*1.6;bg=yy*.55;bb=yy*.28;} // copper transfer when no blood master is available
     R=R*(1-U)+br*gain;G=G*(1-U)+bg*gain;B=B*(1-U)+bb*gain;
    }
   }
   out[k]=enc(R);out[k+1]=enc(G);out[k+2]=enc(B);out[k+3]=a;
  }
 }
 return out;
}
