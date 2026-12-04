/* GewitterRadar original compass SVG needle, gradients and spring integrator;
 * extracted from TheDaimos/gewitterradar main: compass.js, skeleton.js, compass-scale.js.
 * Standalone adaptation for wind; purple added. */
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const norm=v=>((v%360)+360)%360;
export class SpringCompass {
  constructor(svg){this.svg=svg;this.needle=svg.querySelector('#compass-needle');this.target=svg.querySelector('#needle-target');this._compassAngularVelocity=0;}
  _buildCompassMotionProfile(intensity=0) { // original GR parameters, wind replaces lightning intensity
    intensity=clamp(intensity,0,1);
    return {intensity,stiffness:34+8*intensity,damping:7.2-1.4*intensity,maxVelocity:220+100*intensity,kick:5+12*intensity,settleAngle:.08,settleVelocity:.35};
  }
  _animateCompassAzimuth(targetAzimuth,onFrame,duration=920) {
    const target=((Number(targetAzimuth)%360)+360)%360;
    const profile=this._compassMotionProfile||this._buildCompassMotionProfile(0);
    this._compassFrameCallback=onFrame;
    if(!Number.isFinite(this._compassVisualAzimuth)){
      this._compassVisualAzimuth=target;this._compassTargetAzimuth=target;this._compassAngularVelocity=0;onFrame(target,1);return;
    }
    const oldTarget=Number.isFinite(this._compassTargetAzimuth)?this._compassTargetAzimuth:this._compassVisualAzimuth;
    const targetChange=((target-oldTarget+540)%360)-180;
    this._compassTargetAzimuth=target;
    if(Math.abs(targetChange)>=.05){
      const direction=Math.sign(norm(target-this._compassVisualAzimuth+180)-180)||1;
      this._compassAngularVelocity+=direction*profile.kick;
      this._compassAngularVelocity=clamp(this._compassAngularVelocity,-profile.maxVelocity,profile.maxVelocity);
    }else if(this._compassAnimationFrame){return;}else{onFrame(this._compassVisualAzimuth,1);return;}
    if(this._compassAnimationFrame)return;
    this._compassLastFrameAt=performance.now();let settledFrames=0;
    const tick=(ts)=>{
      const dt=clamp((ts-this._compassLastFrameAt)/1000,.001,.032);this._compassLastFrameAt=ts;
      const currentTarget=Number.isFinite(this._compassTargetAzimuth)?this._compassTargetAzimuth:target;
      let current=Number.isFinite(this._compassVisualAzimuth)?this._compassVisualAzimuth:currentTarget;
      // Equivalent shortest-angle error, normalized to handle arbitrarily many revolutions.
      const error=norm(currentTarget-current+180)-180;
      const acceleration=profile.stiffness*error-profile.damping*this._compassAngularVelocity;
      this._compassAngularVelocity+=acceleration*dt;this._compassAngularVelocity=clamp(this._compassAngularVelocity,-profile.maxVelocity,profile.maxVelocity);
      current+=this._compassAngularVelocity*dt;this._compassVisualAzimuth=current;
      const cb=this._compassFrameCallback||onFrame;cb(current,0);
      const remaining=Math.abs(norm(currentTarget-current+180)-180);
      if(remaining<profile.settleAngle&&Math.abs(this._compassAngularVelocity)<profile.settleVelocity)settledFrames++;else settledFrames=0;
      if(settledFrames>=5){this._compassVisualAzimuth=currentTarget;this._compassAngularVelocity=0;this._compassAnimationFrame=null;this._compassLastFrameAt=null;cb(currentTarget,1);return;}
      this._compassAnimationFrame=requestAnimationFrame(tick);
    };this._compassAnimationFrame=requestAnimationFrame(tick);
  }
  stop(){if(this._compassAnimationFrame)cancelAnimationFrame(this._compassAnimationFrame);this._compassAnimationFrame=null;this._compassAngularVelocity=0;}
  update(angle,speed,gust,cfg={}){
    const value=cfg.color_source==='wind_gust'?gust:speed;
    const t={blue:20,red:62,purple:118,...cfg.color_thresholds};
    const color=value>=t.purple?'Purple':value>=t.red?'Red':value>=t.blue?'Blue':'Neutral';
    this.target.setAttribute('fill',`url(#needle${color})`);
    if(!Number.isFinite(angle)||speed===0){
      // Do not discard the displayed angle when the station reports calm or a missing sample.
      // The next actual wind sample must animate from the last visible bearing.
      this.stop();this._compassTargetAzimuth=this._compassVisualAzimuth;
      if(!Number.isFinite(this._compassVisualAzimuth)&&Number.isFinite(angle)){
        this._compassVisualAzimuth=norm(angle);this._compassTargetAzimuth=norm(angle);
        this.needle.setAttribute('transform',`rotate(${norm(angle)} 140 140)`);
      }
      this.needle.setAttribute('opacity','.25');return;
    }
    this.needle.setAttribute('opacity','1');
    this._compassMotionProfile=this._buildCompassMotionProfile(cfg.dynamic_motion===false?0:Math.max(Number.isFinite(speed)?speed:0,Number.isFinite(gust)?gust:0)/118);
    const render=a=>this.needle.setAttribute('transform',`rotate(${a} 140 140)`);
    if(cfg.spring_needle===false||matchMedia('(prefers-reduced-motion: reduce)').matches){this.stop();this._compassVisualAzimuth=angle;this._compassTargetAzimuth=angle;render(angle);}else this._animateCompassAzimuth(angle,render);
  }
}
const gradient=(id,colors,offsets,xy='x1="0" y1="0" x2="1" y2="1"')=>`<linearGradient id="${id}" ${xy}>${colors.map((c,i)=>`<stop offset="${offsets[i]}%" stop-color="${c}"/>`).join('')}</linearGradient>`;
const radial=(id,colors,offsets,xy)=>`<radialGradient id="${id}" ${xy}>${colors.map((c,i)=>`<stop offset="${offsets[i]}%" stop-color="${c}"/>`).join('')}</radialGradient>`;
export function compassSVG(){
 const g=(id,c,o,xy)=>gradient(id,c.split(' '),o,xy),r=(id,c,o,xy)=>radial(id,c.split(' '),o,xy);
 const grad=[r('dialFace','#303844 #222934 #121720 #090c11 #030507',[0,20,50,77,100],'cx="39%" cy="31%" r="76%"'),r('dialSheen','rgba(255,255,255,.15) rgba(255,255,255,.035) rgba(255,255,255,0) rgba(0,0,0,.28)',[0,24,59,100],'cx="28%" cy="20%" r="72%"'),g('metalOuter','#f8fafb #777e86 #20252b #d9dde0 #4b525a #fcfcfd #747b83 #2d333a #e8ebed #555c63 #c7cbce',[0,5,12,21,32,44,55,68,80,91,100]),g('degreeMetal','#090b0f #272c31 #111419 #3a3f45 #101318 #292e34 #080a0e',[0,18,34,50,66,84,100],'x1="0" y1="1" x2="1" y2="0"'),g('needleMetal','#20252b #6a7179 #d9dde0 #ffffff #7c838b #f7f8f9 #747b83 #1d2126',[0,13,28,42,53,65,81,100],'x1="0" y1="0" x2="1" y2="0"'),g('needleNeutral','#6e757d #d4d8dc #767d85 #b6bbc1 #343a41',[0,33,55,78,100]),g('needleBlue','#eefaff #a9ddff #4FA3F7 #287acb #11436f #061b2f',[0,17,40,64,83,100]),g('needleRed','#fff0f2 #ffadb5 #FF5A67 #da2739 #7c101c #390409',[0,17,40,64,83,100]),g('needlePurple','#faf0ff #e5b6ff #af63f0 #8133ca #471078 #21042e',[0,17,40,64,83,100]),g('needleDarkFacet','rgba(0,0,0,.72) rgba(18,21,25,.34) rgba(255,255,255,.12)',[0,58,100],'x1="0" y1="0" x2="1" y2="0"'),r('screwRim','#fffbe4 #f8df8b #d39f2d #6e490d #c28c1b #f2c654 #271800',[0,14,34,53,70,86,100],'cx="33%" cy="27%" r="77%"'),r('screwGold','#fffde8 #ffe98e #efb832 #986109 #2e1a00',[0,18,43,68,100],'cx="30%" cy="24%" r="78%"')].join('');
 const xy=(d,r)=>[140+r*Math.cos((d-90)*Math.PI/180),140+r*Math.sin((d-90)*Math.PI/180)].map(v=>v.toFixed(2));
 const line=(d,r1,r2,s,w)=>{const [x1,y1]=xy(d,r1),[x2,y2]=xy(d,r2);return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${s}" stroke-width="${w}" stroke-linecap="round"/>`;};
 // Original design A scale geometry and tick logic (compass-scale.js).
 let ticks='',ring='',degrees='';for(let d=0;d<360;d+=2.5){let m=d%30===0,b=d%10===0,f=d%5===0;ticks+=line(d,116.6,m?104.8:b?107.9:f?110.5:113,m?'rgba(246,195,68,.92)':b?'rgba(241,244,247,.55)':f?'rgba(231,235,240,.34)':'rgba(220,225,232,.21)',m?1.42:b?.92:f?.58:.34);}
 for(let d=15;d<360;d+=30){const [x,y]=xy(d,121.2);ring+=line(d,130.2,121.9,'rgba(246,195,68,.88)',1.28)+`<circle cx="${x}" cy="${y}" r=".72" fill="rgba(246,195,68,.78)"/>`;}
 for(let d=0;d<360;d+=30){let [x,y]=xy(d,125.2);y=(+y+2.45).toFixed(2);degrees+=`<text x="${x}" y="${y}" text-anchor="middle" fill="rgba(240,242,245,.90)" font-size="7.2" font-weight="700" transform="rotate(${d>90&&d<270?d+180:d} ${x} ${y})">${d}</text>`;}
 return `<svg id="compass" viewBox="0 0 280 280" role="img" aria-label="Windkompass"><defs>${grad}
 <filter id="hammerSteel" x="-18%" y="-18%" width="136%" height="136%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".048 .070" numOctaves="2" seed="27" result="steelNoise"/><feGaussianBlur in="steelNoise" stdDeviation=".24" result="steelNoiseSoft"/><feDiffuseLighting in="steelNoiseSoft" surfaceScale="1.05" diffuseConstant=".22" lighting-color="#b8bec4" result="steelDiffuse"><feDistantLight azimuth="226" elevation="48"/></feDiffuseLighting><feSpecularLighting in="steelNoiseSoft" surfaceScale="1.45" specularConstant=".34" specularExponent="18" lighting-color="#ffffff" result="steelSpec"><feDistantLight azimuth="224" elevation="54"/></feSpecularLighting><feComposite in="steelDiffuse" in2="SourceAlpha" operator="in" result="steelDiffuseClip"/><feComposite in="steelSpec" in2="SourceAlpha" operator="in" result="steelSpecClip"/><feBlend in="SourceGraphic" in2="steelDiffuseClip" mode="soft-light" result="steelBase"/><feBlend in="steelBase" in2="steelSpecClip" mode="screen"/></filter>
 <filter id="hammerGold" x="-22%" y="-22%" width="144%" height="144%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".072 .100" numOctaves="2" seed="41" result="goldNoise"/><feGaussianBlur in="goldNoise" stdDeviation=".20" result="goldNoiseSoft"/><feDiffuseLighting in="goldNoiseSoft" surfaceScale=".48" diffuseConstant=".14" lighting-color="#b98a32" result="goldDiffuse"><feDistantLight azimuth="218" elevation="50"/></feDiffuseLighting><feSpecularLighting in="goldNoiseSoft" surfaceScale=".70" specularConstant=".22" specularExponent="20" lighting-color="#fff4bd" result="goldSpec"><feDistantLight azimuth="220" elevation="58"/></feSpecularLighting><feComposite in="goldDiffuse" in2="SourceAlpha" operator="in" result="goldDiffuseClip"/><feComposite in="goldSpec" in2="SourceAlpha" operator="in" result="goldSpecClip"/><feBlend in="SourceGraphic" in2="goldDiffuseClip" mode="soft-light" result="goldBase"/><feBlend in="goldBase" in2="goldSpecClip" mode="screen"/></filter>
 <pattern id="brushPattern" width="4" height="4" patternUnits="userSpaceOnUse"><path d="M0 1 H4 M0 3 H4" stroke="rgba(255,255,255,.15)" stroke-width=".32"/></pattern><filter id="ringBrushSoft" x="-8%" y="-8%" width="116%" height="116%"><feGaussianBlur stdDeviation=".08"/></filter><clipPath id="targetNeedleClip"><path d="M140 34 L154 124 Q156 132 146 140 L140 132 L134 140 Q124 132 126 124 Z"/></clipPath><clipPath id="tailNeedleClip"><path d="M140 246 L151 154 Q152 146 146 140 L140 149 L134 140 Q128 146 129 154 Z"/></clipPath><filter id="needleShadow" x="-50%" y="-50%" width="200%" height="200%"><feDropShadow dx="0" dy="3.1" stdDeviation="3" flood-color="#000" flood-opacity=".78"/></filter><filter id="capShadow" x="-60%" y="-60%" width="220%" height="220%"><feDropShadow dx="0" dy="2.4" stdDeviation="2.8" flood-color="#000" flood-opacity=".80"/></filter></defs>
 <g id="compass-outer-housing"><circle cx="140" cy="140" r="136" fill="#020305" stroke="rgba(0,0,0,.95)" stroke-width="2"/><circle cx="140" cy="140" r="132.9" fill="none" stroke="url(#metalOuter)" stroke-width="6.2" filter="url(#hammerSteel)"/><g fill="none" stroke-linecap="round" filter="url(#ringBrushSoft)" opacity=".82">${[135.48,134.88,134.30,133.72,133.13,132.55,131.98,131.40,130.82,130.22].map((r,i)=>`<circle cx="140" cy="140" r="${r}" stroke="${i%2?'rgba(10,13,17,.62)':'rgba(255,255,255,.23)'}" stroke-width=".17" stroke-dasharray="15 2.4 5 1.6"/>`).join('')}</g><circle cx="140" cy="140" r="135.95" fill="none" stroke="rgba(255,255,255,.34)" stroke-width=".48" opacity=".78"/><circle cx="140" cy="140" r="129.85" fill="none" stroke="rgba(10,12,16,.86)" stroke-width=".48"/><circle cx="140" cy="140" r="129.20" fill="none" stroke="rgba(255,255,255,.42)" stroke-width=".68"/></g>
 <circle cx="140" cy="140" r="125.5" fill="none" stroke="url(#degreeMetal)" stroke-width="10.8"/><circle cx="140" cy="140" r="130.3" fill="none" stroke="rgba(246,195,68,.22)" stroke-width=".55"/><circle cx="140" cy="140" r="120.2" fill="none" stroke="rgba(246,195,68,.43)" stroke-width=".9"/><circle cx="140" cy="140" r="117.1" fill="url(#dialFace)" stroke="rgba(255,255,255,.10)" stroke-width=".7"/><circle cx="140" cy="140" r="115.8" fill="url(#dialSheen)"/>${ring}${ticks}${degrees}
 <circle cx="140" cy="140" r="91" fill="none" stroke="rgba(255,255,255,.060)" stroke-width=".72"/><circle cx="140" cy="140" r="63" fill="none" stroke="rgba(255,255,255,.032)" stroke-width=".62"/><g stroke="rgba(225,230,236,.13)" fill="none"><path d="M140 54 L146 126 L140 140 L134 126 Z M226 140 L154 146 L140 140 L154 134 Z M140 226 L134 154 L140 140 L146 154 Z M54 140 L126 134 L140 140 L126 146 Z" stroke-width=".72"/><path d="M79 79 L130 130 M201 79 L150 130 M201 201 L150 150 M79 201 L130 150" stroke-width=".55" opacity=".72"/></g>
 ${[['N',140,82,20],['O',199,147,18],['S',140,211,18],['W',81,147,18],['NO',184,99,9],['SO',184,184,9],['SW',96,184,9],['NW',96,99,9]].map(([s,x,y,z])=>`<text x="${x}" y="${y}" text-anchor="middle" fill="${z>9?'#eef0f2':'#b1b7c0'}" font-size="${z}" font-weight="${z>9?770:400}">${s}</text>`).join('')}
 <g id="compass-needle" transform="rotate(0 140 140)" filter="url(#needleShadow)"><path id="needle-target" d="M140 34 L154 124 Q156 132 146 140 L140 132 L134 140 Q124 132 126 124 Z" fill="url(#needleNeutral)" stroke="rgba(255,255,255,.48)" stroke-width=".72"/><path d="M140 34 L140 132 L134 140 Q124 132 126 124 Z" fill="rgba(0,0,0,.24)"/><path d="M140 34 L154 124 Q156 132 146 140 L140 132 Z" fill="rgba(255,255,255,.20)"/><path d="M140 36 L145 123 L140 132 L135 123 Z" fill="rgba(255,255,255,.31)"/><g clip-path="url(#targetNeedleClip)" opacity=".14"><rect x="122" y="36" width="36" height="101" fill="url(#brushPattern)"/></g><line x1="140" y1="39" x2="140" y2="120" stroke="rgba(255,255,255,.70)" stroke-width=".52"/><path d="M140 246 L151 154 Q152 146 146 140 L140 149 L134 140 Q128 146 129 154 Z" fill="url(#needleMetal)" stroke="rgba(255,255,255,.34)" stroke-width=".68"/><path d="M140 246 L140 149 L134 140 Q128 146 129 154 Z" fill="url(#needleDarkFacet)" opacity=".88"/><path d="M140 242 L146 155 L143 151 L140 159 Z" fill="rgba(255,255,255,.27)"/><g clip-path="url(#tailNeedleClip)" opacity=".11"><rect x="126" y="143" width="28" height="99" fill="url(#brushPattern)"/></g></g>
 <g filter="url(#capShadow)"><circle cx="140" cy="140" r="19.2" fill="#07090c" stroke="rgba(255,255,255,.30)" stroke-width="1.15"/><circle cx="140" cy="140" r="16.5" fill="url(#screwRim)" stroke="#e0b34b" stroke-width="1.05"/><circle cx="140" cy="140" r="12.8" fill="url(#screwGold)" stroke="rgba(255,243,191,.70)" stroke-width=".9" filter="url(#hammerGold)"/><circle cx="140" cy="140" r="9.6" fill="none" stroke="rgba(255,255,255,.14)" stroke-width=".6"/><circle cx="135.7" cy="135.2" r="4.0" fill="rgba(255,255,255,.34)"/><ellipse cx="136.8" cy="133.8" rx="2.1" ry="1.25" fill="rgba(255,255,255,.43)" transform="rotate(-28 136.8 133.8)"/><path d="M131.6 146 A12.6 12.6 0 0 0 149 131.5" fill="none" stroke="rgba(0,0,0,.46)" stroke-width="1.2"/></g></svg>`;
}
