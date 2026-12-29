/* Weather Station Premium · WSP-LUNAR-ENGINE-001 · Rendering prototypes (laboratory only)
   Christian Köhler, ursprünglicher Schöpfer und Projektgründer.

   Four ways to light the same two masters, measured against each other in RENDERING-VERGLEICH.md:
     cpu     – the shipped engine (lunar-renderer.js, analytic per-pixel, linear light)  ← reference
     canvas  – Canvas 2D paths: half-disc + terminator ellipse, blur filter, multiply blending
     mask    – cached analytic alpha masks per quantised phase angle, composited by the GPU
     webgl   – the same lighting model as a WebGL fragment shader (optional, never required)
   Only `cpu` ships in the card. The other three exist here so the decision stays reproducible.
   Every prototype reads exactly the same sampled textures (engine.assets.texture). */
import {sharedLunarEngine,lightingFromState,LUNAR_MASTERS,DEFAULT_LOOK} from '../../../frontend/lunar-engine/lunar-engine.js?v=3.9.2';
import {shadeTile} from '../../../frontend/lunar-engine/lunar-renderer.js?v=3.9.2';
import {shadowTerms} from '../../../frontend/lunar-engine/lunar-eclipse.js?v=3.9.2';

const SD=LUNAR_MASTERS.silverDisc;
const canvasOf=(N)=>{const c=document.createElement('canvas');c.width=c.height=N;return c;};
const toCanvas=(data,N)=>{const c=canvasOf(N);c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(data),N,N),0,0);return c;};
const s2l=c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4, l2s=c=>c<=.0031308?12.92*c:1.055*c**(1/2.4)-.055;

/** Shared inputs: sampled silver/blood textures as canvases (cached per tier/N). */
const inputs=new Map();
export async function prepare(tier,N){
 const key=tier+':'+N;if(inputs.has(key))return inputs.get(key);
 const eng=sharedLunarEngine();
 await Promise.all([eng.assets.whenImage(tier,'silver'),eng.assets.whenImage(tier,'blood')]);
 const silver=eng.assets.texture(tier,'silver',N),blood=eng.assets.texture(tier,'blood',N);
 const rec={tier,N,silver,blood,silverCanvas:toCanvas(silver,N),bloodCanvas:toCanvas(blood,N)};
 inputs.set(key,rec);return rec;
}

/* ---------- 1. reference: shipped CPU shader ---------- */
function renderCPU(inp,state,eclipse,look){
 const {N}=inp,c=canvasOf(N),ctx=c.getContext('2d'),img=ctx.createImageData(N,N);
 shadeTile(img.data,inp.silver,eclipse?inp.blood:null,N,SD,lightingFromState(state),look,eclipse);
 ctx.putImageData(img,0,0);return c;
}

/* ---------- 2. Canvas 2D paths ---------- */
function nightPath(ctx,r,cosI){
 ctx.beginPath();
 ctx.ellipse(0,0,r,r,0,Math.PI/2,3*Math.PI/2,false);              // anti-sun limb, bottom → left → top
 ctx.ellipse(0,0,Math.max(.01,r*Math.abs(cosI)),r,0,3*Math.PI/2,Math.PI/2,cosI>0); // terminator back to bottom
 ctx.closePath();
}
function renderCanvas(inp,state,eclipse,look){
 const lk={...DEFAULT_LOOK,...look},L=lightingFromState(state),{N}=inp,c=canvasOf(N),ctx=c.getContext('2d');
 const cx=SD.cx*N,cy=SD.cy*N,r=SD.r*N,cosI=Math.cos(L.phaseAngle);
 ctx.drawImage(inp.silverCanvas,0,0);
 // night side: multiply with the earthshine level (sRGB approximation of the linear factor)
 const e=lk.earthshine*(1-cosI)/2+lk.night,k=l2s(Math.min(1,e)),[tr,tg,tb]=lk.earthshineTint;
 const col=`rgb(${Math.round(255*Math.min(1,k*tr))},${Math.round(255*Math.min(1,k*tg))},${Math.round(255*Math.min(1,k*tb))})`;
 const theta=Math.atan2(-L.sun[1],L.sun[0]);
 const layer=canvasOf(N),lc=layer.getContext('2d');
 lc.translate(cx,cy);lc.rotate(theta);lc.filter=`blur(${Math.max(.4,lk.terminator*r*.5).toFixed(2)}px)`;
 lc.fillStyle=col;lc.fillRect(-N,-N,2*N,2*N);           // outside the disc: dimmed glow
 lc.globalCompositeOperation='destination-in';nightPath(lc,r,cosI);lc.fillStyle='#000';lc.fill();
 lc.filter='none';lc.globalCompositeOperation='destination-over';lc.setTransform(1,0,0,1,0,0);
 // everything that is not night is "white" (no change under multiply)
 const day=canvasOf(N),dc=day.getContext('2d');dc.fillStyle='#fff';dc.fillRect(0,0,N,N);dc.globalCompositeOperation='destination-out';dc.drawImage(layer,0,0);
 lc.drawImage(day,0,0);
 ctx.globalCompositeOperation='multiply';ctx.drawImage(layer,0,0);
 ctx.globalCompositeOperation='destination-in';ctx.drawImage(inp.silverCanvas,0,0);
 if(eclipse){
  const toPx=(u,v)=>[cx+u*r,cy-v*r],[ex,ey]=toPx(...eclipse.center);
  ctx.globalCompositeOperation='multiply';
  const g=ctx.createRadialGradient(ex,ey,eclipse.umbra*r,ex,ey,eclipse.penumbra*r);
  g.addColorStop(0,'rgb(40,40,40)');g.addColorStop(.5,'rgb(170,170,170)');g.addColorStop(1,'#fff');
  ctx.fillStyle=g;ctx.fillRect(0,0,N,N);
  ctx.globalCompositeOperation='source-atop';
  ctx.save();ctx.beginPath();ctx.arc(ex,ey,eclipse.umbra*r,0,2*Math.PI);ctx.clip();ctx.filter=`blur(${(lk.umbraEdge*r).toFixed(1)}px)`;
  ctx.fillStyle='#000';ctx.fillRect(0,0,N,N);ctx.filter='none';ctx.globalAlpha=.85;ctx.drawImage(inp.bloodCanvas,0,0);ctx.restore();
  ctx.globalCompositeOperation='destination-in';ctx.drawImage(inp.silverCanvas,0,0);
 }
 ctx.globalCompositeOperation='source-over';return c;
}

/* ---------- 3. cached analytic masks ---------- */
const masks=new Map();let maskBytes=0;
function phaseMask(N,r,i,lk){
 const qi=Math.round(i/(Math.PI/180))*(Math.PI/180),key=N+':'+qi.toFixed(4)+':'+lk.terminator+':'+lk.surfaceLaw;
 let m=masks.get(key);if(m)return m;
 // computed in a sun-aligned frame (sun towards +x), rotated at composite time
 const c=canvasOf(N),ctx=c.getContext('2d'),img=ctx.createImageData(N,N),d=img.data,sx=Math.sin(qi),sz=Math.cos(qi),w=lk.terminator,ls=lk.surfaceLaw;
 for(let py=0;py<N;py++)for(let px=0;px<N;px++){
  const u=(px+.5-N/2)/r,v=-(py+.5-N/2)/r,rho2=u*u+v*v,k=(py*N+px)*4;d[k]=d[k+1]=d[k+2]=255;
  if(rho2>=1){const rho=Math.sqrt(rho2);let t=(.96*u/rho*sx+.28*sz+.15)/.4;t=t<0?0:t>1?1:t;d[k+3]=Math.round(255*t*t*(3-2*t));continue;}
  const z=Math.sqrt(1-rho2),mu0=u*sx+z*sz;let t=(mu0/Math.max(z,1e-3)+w)/(2*w);t=t<0?0:t>1?1:t;
  const f=mu0>0?(1-ls)+ls*Math.min(1.25,2*mu0/(mu0+z)):1-ls;
  d[k+3]=Math.round(255*Math.min(1,l2s(Math.min(1,t*t*(3-2*t)*f))));
 }
 ctx.putImageData(img,0,0);m={canvas:c};masks.set(key,m);maskBytes+=N*N*4;
 if(masks.size>96){const first=masks.keys().next().value;masks.delete(first);maskBytes-=N*N*4;}
 return m;
}
const dimCache=new Map();
function dimmed(inp,level,tint){
 const key=inp.tier+':'+inp.N+':'+level.toFixed(4);let c=dimCache.get(key);if(c)return c;
 c=canvasOf(inp.N);const x=c.getContext('2d');x.drawImage(inp.silverCanvas,0,0);x.globalCompositeOperation='multiply';
 const k=l2s(level);x.fillStyle=`rgb(${Math.round(255*Math.min(1,k*tint[0]))},${Math.round(255*Math.min(1,k*tint[1]))},${Math.round(255*Math.min(1,k*tint[2]))})`;x.fillRect(0,0,inp.N,inp.N);
 x.globalCompositeOperation='destination-in';x.drawImage(inp.silverCanvas,0,0);
 dimCache.set(key,c);if(dimCache.size>24)dimCache.delete(dimCache.keys().next().value);return c;
}
function renderMask(inp,state,eclipse,look){
 const lk={...DEFAULT_LOOK,...look},L=lightingFromState(state),{N}=inp,c=canvasOf(N),ctx=c.getContext('2d');
 const r=SD.r*N,cx=SD.cx*N,cy=SD.cy*N,m=phaseMask(N,r,L.phaseAngle,lk);
 const e=lk.earthshine*(1-Math.cos(L.phaseAngle))/2+lk.night;
 ctx.drawImage(dimmed(inp,e,lk.earthshineTint),0,0);
 const lit=canvasOf(N),lc=lit.getContext('2d');lc.drawImage(inp.silverCanvas,0,0);lc.globalCompositeOperation='destination-in';
 lc.translate(cx,cy);lc.rotate(Math.atan2(-L.sun[1],L.sun[0]));lc.drawImage(m.canvas,-N/2,-N/2);
 ctx.drawImage(lit,0,0);
 if(eclipse){ // eclipse terms as a second cached mask per quantised shadow position
  const key='e:'+N+':'+eclipse.center.map(v=>v.toFixed(2)).join(',');let em=masks.get(key);
  if(!em){const a=canvasOf(N),b=canvasOf(N),ia=a.getContext('2d').createImageData(N,N),ib=b.getContext('2d').createImageData(N,N);
   for(let py=0;py<N;py++)for(let px=0;px<N;px++){const u=(px+.5-cx)/r,v=-(py+.5-cy)/r,k=(py*N+px)*4,t=shadowTerms(u,v,eclipse,lk.umbraEdge);
    const g=Math.round(255*l2s(t[0]*(1-t[1])));ia.data[k]=ia.data[k+1]=ia.data[k+2]=g;ia.data[k+3]=255;ib.data[k]=ib.data[k+1]=ib.data[k+2]=255;ib.data[k+3]=Math.round(255*t[1]*(1-lk.umbraDepth*(1-Math.min(1,t[2]*t[2]))));}
   a.getContext('2d').putImageData(ia,0,0);b.getContext('2d').putImageData(ib,0,0);em={sun:a,umbra:b};masks.set(key,em);maskBytes+=2*N*N*4;}
  ctx.globalCompositeOperation='multiply';ctx.drawImage(em.sun,0,0);
  const cu=canvasOf(N),uc=cu.getContext('2d');uc.drawImage(inp.bloodCanvas,0,0);uc.globalCompositeOperation='destination-in';uc.drawImage(em.umbra,0,0);
  ctx.globalCompositeOperation='lighter';ctx.drawImage(cu,0,0);
  ctx.globalCompositeOperation='destination-in';ctx.drawImage(inp.silverCanvas,0,0);ctx.globalCompositeOperation='source-over';
 }
 return c;
}

/* ---------- 4. WebGL fragment shader ---------- */
const FS=`precision highp float;
uniform sampler2D uS,uB;uniform vec3 uSun,uTint,uBloodMean;uniform vec2 uC,uEc;uniform float uR,uW,uLs,uEarth,uNight,uEcl,uUr,uPr,uEdge,uExp,uDepth,uGlowFrac;varying vec2 vUV;
vec3 s2l(vec3 c){return mix(c/12.92,pow((c+.055)/1.055,vec3(2.4)),step(.04045,c));}
vec3 l2s(vec3 c){c=clamp(c,0.,1.);return mix(12.92*c,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));}
vec3 shadow(vec2 p){float d=length(p-uEc);float lit=clamp((d-uUr)/(uPr-uUr),0.,1.);lit=lit*lit*(3.-2.*lit)*.85+lit*.15;float u=smoothstep(0.,1.,(uUr+uEdge-d)/(2.*uEdge));return vec3(lit,u,d/uUr);}
void main(){vec4 t=texture2D(uS,vUV);if(t.a==0.){gl_FragColor=vec4(0);return;}
 vec2 p=vec2(vUV.x-uC.x,-(vUV.y-uC.y))/uR;float rho2=dot(p,p);vec3 c0=s2l(t.rgb);
 if(rho2>=1.){vec2 d=p/sqrt(rho2);float g=smoothstep(-.15,.25,.96*dot(d,uSun.xy)+.28*uSun.z)*uGlowFrac;vec3 add=vec3(0);
  if(uEcl>.5){vec3 s=shadow(d);g*=s.x*(1.-s.y);add=uBloodMean*s.y*.6;}
  float al=min(1.,g+(add.r+add.g+add.b)*2.);if(al<=0.){gl_FragColor=vec4(0);return;}
  gl_FragColor=vec4(l2s((c0*g+add)/al),t.a*al);return;}
 float z=sqrt(1.-rho2),mu0=dot(vec3(p,z),uSun),tt=z>1e-3?mu0/z:sign(mu0)*1e3;float L=smoothstep(-uW,uW,tt);
 float f=mu0>0.?(1.-uLs)+uLs*min(1.25,2.*mu0/(mu0+z)):1.-uLs;float y=dot(c0,vec3(.2126,.7152,.0722)),dark=(1.-L)*(uEarth+uNight);
 vec3 col=c0*L*f+y*uTint*dark;
 if(uEcl>.5){vec3 s=shadow(p);col*=s.x;if(s.y>0.){vec4 b=texture2D(uB,vUV);vec3 bl=b.a>0.?s2l(b.rgb):vec3(y*.42*1.6,y*.42*.55,y*.42*.28);col=col*(1.-s.y)+bl*uExp*(1.-uDepth*(1.-min(1.,s.z*s.z)))*s.y;}}
 gl_FragColor=vec4(l2s(col),t.a);}`;
const VS='attribute vec2 a;varying vec2 vUV;void main(){vUV=vec2(a.x*.5+.5,.5-a.y*.5);gl_Position=vec4(a,0,1);}';
let GL=null;
function glSetup(){
 if(GL)return GL;
 const cv=document.createElement('canvas'),gl=cv.getContext('webgl',{premultipliedAlpha:false,preserveDrawingBuffer:true,antialias:false});
 if(!gl)return GL={error:'WebGL nicht verfügbar'};
 const sh=(t,s)=>{const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(o));return o;};
 const pr=gl.createProgram();gl.attachShader(pr,sh(gl.VERTEX_SHADER,VS));gl.attachShader(pr,sh(gl.FRAGMENT_SHADER,FS));gl.linkProgram(pr);gl.useProgram(pr);
 const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
 const a=gl.getAttribLocation(pr,'a');gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,2,gl.FLOAT,false,0,0);
 const U=n=>gl.getUniformLocation(pr,n);
 return GL={gl,cv,pr,U,tex:new Map()};
}
function glTex(g,unit,key,data,N){
 const {gl}=g;let t=g.tex.get(key);gl.activeTexture(gl.TEXTURE0+unit);
 if(!t){t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,N,N,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(data.buffer,data.byteOffset,data.byteLength));
  for(const p of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,p,gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  g.tex.set(key,t);if(g.tex.size>8){const [k0,t0]=g.tex.entries().next().value;gl.deleteTexture(t0);g.tex.delete(k0);}}
 else gl.bindTexture(gl.TEXTURE_2D,t);
}
function renderWebGL(inp,state,eclipse,look){
 const g=glSetup();if(g.error)return null;
 const lk={...DEFAULT_LOOK,...look},L=lightingFromState(state),{gl,U}=g,{N}=inp;
 if(g.cv.width!==N){g.cv.width=g.cv.height=N;}gl.viewport(0,0,N,N);
 glTex(g,0,'s'+inp.tier+N,inp.silver,N);glTex(g,1,'b'+inp.tier+N,inp.blood,N);
 gl.uniform1i(U('uS'),0);gl.uniform1i(U('uB'),1);
 gl.uniform3fv(U('uSun'),L.sun);gl.uniform3fv(U('uTint'),lk.earthshineTint);gl.uniform2f(U('uC'),SD.cx,SD.cy);gl.uniform1f(U('uR'),SD.r);
 gl.uniform1f(U('uW'),lk.terminator);gl.uniform1f(U('uLs'),lk.surfaceLaw);gl.uniform1f(U('uEarth'),lk.earthshine*(1-Math.cos(L.phaseAngle))/2);gl.uniform1f(U('uNight'),lk.night);
 gl.uniform1f(U('uGlowFrac'),(.25+.75*L.fraction)*lk.glow);
 let exposure=1,mean=[0,0,0];
 if(eclipse){let s=0,n=0;for(let a=-1;a<=1.0001;a+=.2)for(let b=-1;b<=1.0001;b+=.2)if(a*a+b*b<1){s+=shadowTerms(a,b,eclipse,lk.umbraEdge)[1];n++;}
  exposure=lk.umbraDim+(lk.umbraGain-lk.umbraDim)*(s/n)**3.5;
  let m=0;for(let k=0;k<inp.blood.length;k+=4*97)if(inp.blood[k+3]>200){mean[0]+=s2l(inp.blood[k]/255);mean[1]+=s2l(inp.blood[k+1]/255);mean[2]+=s2l(inp.blood[k+2]/255);m++;}
  if(m)mean=mean.map(v=>v/m);}
 gl.uniform1f(U('uEcl'),eclipse?1:0);gl.uniform2fv(U('uEc'),eclipse?eclipse.center:[9,9]);gl.uniform1f(U('uUr'),eclipse?eclipse.umbra:2.6);gl.uniform1f(U('uPr'),eclipse?eclipse.penumbra:4.6);
 gl.uniform1f(U('uEdge'),lk.umbraEdge);gl.uniform1f(U('uExp'),exposure);gl.uniform1f(U('uDepth'),lk.umbraDepth);gl.uniform3fv(U('uBloodMean'),mean);
 gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
 const c=canvasOf(N),px=new Uint8ClampedArray(N*N*4);gl.readPixels(0,0,N,N,gl.RGBA,gl.UNSIGNED_BYTE,px);
 // readPixels is bottom-up
 const img=new ImageData(N,N),row=N*4;for(let y=0;y<N;y++)img.data.set(px.subarray((N-1-y)*row,(N-y)*row),y*row);
 c.getContext('2d').putImageData(img,0,0);return c;
}

export const PROTOTYPES={
 cpu:{label:'CPU-Shader (ausgeliefert)',render:renderCPU,ships:true},
 canvas:{label:'Canvas 2D (Pfade + Blur)',render:renderCanvas},
 mask:{label:'Gecachte Masken',render:renderMask},
 webgl:{label:'WebGL-Shader (optional)',render:renderWebGL}
};
export const prototypeStats=()=>({masks:masks.size,maskBytes,dim:dimCache.size,webgl:GL?(GL.error||'aktiv'):'nicht initialisiert'});
export function resetPrototypes(){masks.clear();maskBytes=0;dimCache.clear();}

/** Visual difference against the reference: mean / p99 / max absolute sRGB channel error on alpha>0 pixels (premultiplied). */
export function compareCanvases(a,b){
 const N=a.width,da=a.getContext('2d').getImageData(0,0,N,N).data,db=b.getContext('2d').getImageData(0,0,N,N).data;
 const hist=new Uint32Array(256);let sum=0,n=0;
 for(let k=0;k<da.length;k+=4){if(!da[k+3]&&!db[k+3])continue;
  let m=0;for(let j=0;j<3;j++){const e=Math.abs(da[k+j]*da[k+3]-db[k+j]*db[k+3])/255;m=e>m?e:m;}
  const ea=Math.abs(da[k+3]-db[k+3]);m=Math.max(m,ea);const q=Math.min(255,Math.round(m));hist[q]++;sum+=m;n++;}
 let acc=0,p99=0;for(let i=0;i<256;i++){acc+=hist[i];if(acc>=.99*n){p99=i;break;}}
 let max=0;for(let i=255;i>=0;i--)if(hist[i]){max=i;break;}
 return {mean:+(sum/Math.max(1,n)).toFixed(2),p99,max,pixels:n};
}
