/* GewitterRadar original compass SVG needle, gradients and spring integrator;
 * extracted from TheDaimos/gewitterradar main: compass.js, skeleton.js, compass-scale.js.
 * Standalone adaptation for wind; purple added.
 * V3.6.1 (Claude, for Christian Köhler): fixed-step spring integration (real time on slow devices), gust flutter,
 * ice-blue source tip for light wind, amber stage (39–62 km/h) and the GewitterRadar bearing arcs and ring marker
 * reused as a 10-minute direction-spread arc with a 30-minute afterglow after the last gust. */
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const norm=v=>((v%360)+360)%360;
const SPEED_FACTOR={'m/s':3.6,'km/h':1,mph:1.609344,kn:1.852,kt:1.852,knots:1.852,'ft/s':1.09728};
// Arc colours per needle stage (the light-wind stage uses ice blue); Neutral never paints an arc.
const ARC_COLOR={Ice:'#a9dcff',Blue:'#4FA3F7',Amber:'#F0A23A',Red:'#FF5A67',Purple:'#af63f0'};
const TRAIL_WINDOW=600000,AFTERGLOW=1800000,TRAIL_KEEP=2700000,TRAIL_REFETCH=300000;
const reduceMotion=()=>{try{return matchMedia('(prefers-reduced-motion: reduce)').matches;}catch{return false;}};
// GewitterRadar _arcPath (clusters-recent.js): continuous arc between two bearings, 0° = north, clockwise.
function arcPath(cx,cy,r,startDeg,endDeg){
  const start=norm(startDeg);let delta=norm(endDeg)-start;if(delta<0)delta+=360;if(delta===0)delta=.01;
  const p=d=>{const rad=(d-90)*Math.PI/180;return [cx+r*Math.cos(rad),cy+r*Math.sin(rad)];};
  const [x1,y1]=p(start),[x2,y2]=p(start+delta);
  return `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${r} ${r} 0 ${delta>180?1:0} 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
}
/* Recorder-backed wind trail: direction spread of the last 10 minutes and the time of the last gust. Live samples
   are added on every update; the recorder fills the trail after a reload or on another device. */
export class WindTrail {
  constructor(){this.dir=[];this.spd=[];this.gust=[];this.fetched=0;this.busy=false;}
  _push(list,t,v){if(!Number.isFinite(t)||!Number.isFinite(v))return;const last=list[list.length-1];if(last&&last[0]===t)return;if(last&&last[0]>t){list.push([t,v]);list.sort((a,b)=>a[0]-b[0]);}else list.push([t,v]);}
  /* Der zuletzt gültige Wert vor dem Schnitt bleibt erhalten: ein Sensor meldet bei gleichbleibendem Wert keinen neuen Zeitpunkt. */
  _prune(now){for(const l of [this.dir,this.spd,this.gust]){let i=0;while(i<l.length&&l[i][0]<now-TRAIL_KEEP)i++;if(l===this.dir||l===this.spd)i=Math.max(0,i-1);if(i)l.splice(0,i);}}
  live(card,now=Date.now()){
    if(!card?._state)return;
    const stamp=k=>{const st=card._state(k);return st?Date.parse(st.last_updated||st.last_changed||'')||now:NaN;};
    this._push(this.dir,stamp('wind_direction'),card._n('wind_direction'));
    this._push(this.spd,stamp('wind_speed'),card._wind('wind_speed'));
    this._push(this.gust,stamp('wind_gust'),card._wind('wind_gust'));
    this._prune(now);
    if(!this.busy&&now-this.fetched>TRAIL_REFETCH)this.fetch(card,now);
  }
  async fetch(card,now=Date.now()){
    const hass=card?._rawHass||card?._hass;if(typeof hass?.callApi!=='function')return;
    const ids={wind_direction:card._id('wind_direction'),wind_speed:card._id('wind_speed'),wind_gust:card._id('wind_gust')};
    const list=Object.values(ids).filter(Boolean);if(!list.length)return;
    this.busy=true;this.fetched=now;
    try{
      const res=await hass.callApi('GET',`history/period/${new Date(now-TRAIL_KEEP).toISOString()}?filter_entity_id=${encodeURIComponent(list.join(','))}&end_time=${new Date(now).toISOString()}&minimal_response&no_attributes`);
      for(const series of res||[]){
        const id=series?.[0]?.entity_id,key=Object.keys(ids).find(k=>ids[k]===id);if(!key)continue;
        const f=key==='wind_direction'?1:SPEED_FACTOR[String(card._u(key)||'').toLowerCase()];if(!Number.isFinite(f))continue;
        const target=key==='wind_direction'?this.dir:key==='wind_speed'?this.spd:this.gust;
        for(const st of series){const v=Number(st?.state),t=Date.parse(st?.last_changed||st?.last_updated||'');if(Number.isFinite(v))this._push(target,t,v*f);}
      }
      this._prune(Date.now());
    }catch{}finally{this.busy=false;}
  }
  _speedAt(t){let v=NaN;for(const [ts,x] of this.spd){if(ts>t)break;v=x;}return v;}
  /* Streuung der Windrichtung in den letzten 10 Minuten, zeitgewichtet (central 80 %, Flaute ignoriert).
     Jeder Wert gilt bis zur nächsten Meldung – auch der Wert, der schon vor dem Fenster gemeldet wurde und seither
     unverändert ist. Vorher zählten nur Meldungen innerhalb des Fensters: eine seit Minuten gleichbleibende Richtung
     fiel heraus und der Bogen blieb auf alten Richtungen stehen. */
  spread(now=Date.now()){
    const ws=now-TRAIL_WINDOW,dir=this.dir.filter(([t])=>t<=now);
    let k=0;for(let i=0;i<dir.length;i++)if(dir[i][0]<=ws)k=i;
    const seg=[];
    for(let i=k;i<dir.length;i++){
      const start=Math.max(dir[i][0],ws),end=i+1<dir.length?Math.min(dir[i+1][0],now):now,w=end-start;
      if(!(w>0)||!Number.isFinite(dir[i][1]))continue;
      const v=this._speedAt(start);if(Number.isFinite(v)&&v<1)continue;
      seg.push([dir[i][1],w]);
    }
    const total=seg.reduce((a,[,w])=>a+w,0);
    if(!seg.length||total<60000)return null;
    let sx=0,sy=0;for(const [v,w] of seg){sx+=w*Math.sin(v*Math.PI/180);sy+=w*Math.cos(v*Math.PI/180);}
    const mean=norm(Math.atan2(sx,sy)*180/Math.PI),dev=seg.map(([v,w])=>[norm(v-mean+180)-180,w]).sort((a,b)=>a[0]-b[0]);
    const pct=p=>{let c=0;for(const [d,w] of dev){c+=w;if(c>=p*total)return d;}return dev[dev.length-1][0];};
    const lo=pct(.1),hi=pct(.9);
    return {center:norm(mean+(lo+hi)/2),half:(hi-lo)/2,samples:seg.length};
  }
  lastAbove(threshold,now=Date.now()){let last=NaN;for(const l of [this.gust,this.spd])for(const [t,v] of l)if(v>=threshold&&t<=now&&!(t<=last))last=t;return last;}
}
export class SpringCompass {
  constructor(svg){this.svg=svg;this.needle=svg.querySelector('#compass-needle');this.target=svg.querySelector('#needle-target');this._compassAngularVelocity=0;
    this.tip=svg.querySelector('#needle-ice-tip');this.trail=new WindTrail();this._flutterX=0;this._flutterAmp=0;this._flutterFrame=null;this._glowTimer=null;}
  // The needle shows the spring position plus the (small) gust flutter offset.
  _render(a){const v=Number.isFinite(a)?a:this._compassVisualAzimuth;if(!Number.isFinite(v))return;this.needle.setAttribute('transform',`rotate(${v+(this._flutterX||0)} 140 140)`);this._marker(v);}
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
      // V3.6.1: integrate the real elapsed time in fixed sub-steps (≤ 1/120 s). Slow frames on weak or busy devices
      // then show fewer intermediate positions, but the needle swings at the same speed and overshoot everywhere.
      const elapsed=clamp((ts-this._compassLastFrameAt)/1000,.001,.25);this._compassLastFrameAt=ts;
      const steps=Math.max(1,Math.ceil(elapsed*120)),dt=elapsed/steps;
      const currentTarget=Number.isFinite(this._compassTargetAzimuth)?this._compassTargetAzimuth:target;
      let current=Number.isFinite(this._compassVisualAzimuth)?this._compassVisualAzimuth:currentTarget;
      for(let i=0;i<steps;i++){
        // Equivalent shortest-angle error, normalized to handle arbitrarily many revolutions.
        const error=norm(currentTarget-current+180)-180;
        const acceleration=profile.stiffness*error-profile.damping*this._compassAngularVelocity;
        this._compassAngularVelocity+=acceleration*dt;this._compassAngularVelocity=clamp(this._compassAngularVelocity,-profile.maxVelocity,profile.maxVelocity);
        current+=this._compassAngularVelocity*dt;
      }
      this._compassVisualAzimuth=current;
      const cb=this._compassFrameCallback||onFrame;cb(current,0);
      const remaining=Math.abs(norm(currentTarget-current+180)-180);
      if(remaining<profile.settleAngle&&Math.abs(this._compassAngularVelocity)<profile.settleVelocity)settledFrames++;else settledFrames=0;
      if(settledFrames>=5){this._compassVisualAzimuth=currentTarget;this._compassAngularVelocity=0;this._compassAnimationFrame=null;this._compassLastFrameAt=null;cb(currentTarget,1);return;}
      this._compassAnimationFrame=requestAnimationFrame(tick);
    };this._compassAnimationFrame=requestAnimationFrame(tick);
  }
  stop(){if(this._compassAnimationFrame)cancelAnimationFrame(this._compassAnimationFrame);this._compassAnimationFrame=null;this._compassAngularVelocity=0;this._stopFlutter();clearInterval(this._glowTimer);this._glowTimer=null;}
  /* Gust flutter: an Ornstein-Uhlenbeck wobble of a few degrees around the spring position. Its size follows the
     gap between gust and mean wind and the wind strength; off for calm, spring_needle:false or reduced motion. */
  _flutter(amp){
    this._flutterAmp=amp;
    if(amp<=.05){if(Math.abs(this._flutterX)<.02){this._stopFlutter();this._flutterX=0;this._render();return;}}
    if(this._flutterFrame)return;
    let last=null;
    const step=ts=>{
      if(!this.svg.isConnected){this._flutterFrame=null;return;}
      if(last!==null&&ts-last<30){this._flutterFrame=requestAnimationFrame(step);return;}
      const dt=last===null?.033:Math.min(.25,(ts-last)/1000);last=ts;
      const tau=.42,sigma=this._flutterAmp*Math.sqrt(2/tau),n=(Math.random()+Math.random()+Math.random()-1.5)*2;
      this._flutterX+=-this._flutterX/tau*dt+sigma*Math.sqrt(dt)*n;this._flutterX=clamp(this._flutterX,-2.2*this._flutterAmp-.01,2.2*this._flutterAmp+.01);
      if(this._flutterAmp<=.05&&Math.abs(this._flutterX)<.02){this._flutterX=0;this._flutterFrame=null;this._render();return;}
      if(!this._compassAnimationFrame)this._render();
      this._flutterFrame=requestAnimationFrame(step);
    };
    this._flutterFrame=requestAnimationFrame(step);
  }
  _stopFlutter(){if(this._flutterFrame)cancelAnimationFrame(this._flutterFrame);this._flutterFrame=null;}
  // Ice-blue source tip below the blue stage: starts at the tip, grows towards the centre with the wind, runs out softly.
  _tint(speed,show){
    if(!this.tip)return;
    if(!show){this.tip.setAttribute('opacity','0');return;}
    const f=clamp((Number.isFinite(speed)?speed:0)/20,0,1),len=.55+.20*f,svg=this.svg;
    const set=(id,o,op)=>{const e=svg.querySelector('#'+id);e?.setAttribute('offset',o.toFixed(3));e?.setAttribute('stop-opacity',op.toFixed(3));};
    set('ice-tip-0',0,1);set('ice-tip-1',len*.6,.9);set('ice-tip-2',len,0);
    this.tip.setAttribute('opacity',(Number.isFinite(speed)&&speed>=1?1:.75).toFixed(3));
  }
  // GewitterRadar ring marker on the needle bearing; follows the swinging needle like in GR.
  _marker(a){const m=this.svg.querySelector('#bearing-target');if(!m||!Number.isFinite(a))return;m.setAttribute('transform',`rotate(${a} 140 140)`);}
  /* GewitterRadar bearing arcs (outer + inner, gradient fading to both ends) as the direction-spread arc. */
  _arcs(now=Date.now()){
    const cfg=this._cfg||{},svg=this.svg,q=id=>svg.querySelector('#'+id);
    const outer=q('outer-bearing-arc-group'),inner=q('inner-bearing-arc-group'),marker=q('bearing-target');if(!outer||!inner)return;
    const act=Number.isFinite(Number(cfg.arc_threshold))?Number(cfg.arc_threshold):6;
    const value=Math.max(Number.isFinite(this._speed)?this._speed:0,Number.isFinite(this._gust)?this._gust:0);
    let strength=0,stage=this._stage;
    if(cfg.spread_arc!==false&&value>=act&&Number.isFinite(this._compassTargetAzimuth)){strength=1;this._glowStage=stage;}
    else if(cfg.spread_arc!==false){const last=this.trail.lastAbove(act,now),age=now-last;if(Number.isFinite(age)&&age>=0&&age<AFTERGLOW){strength=.18*Math.pow(1-age/AFTERGLOW,1.4);stage=this._glowStage||stage;}}
    const color=stage==='Neutral'?'Ice':stage;
    if(!strength||!ARC_COLOR[color]){for(const g of [outer,inner,marker])g?.setAttribute('opacity','0');clearInterval(this._glowTimer);this._glowTimer=null;return;}
    const sp=this.trail.spread(now),center=sp?sp.center:this._compassTargetAzimuth,half=clamp(sp?sp.half:18,12,90);
    const grad=`url(#arc${color}Fade)`;
    const paint=(g,r,h,o)=>{g.setAttribute('transform',`rotate(${center.toFixed(2)} 140 140)`);const d=arcPath(140,140,r,-h,h);g.querySelectorAll('path').forEach((el,i)=>{el.setAttribute('d',d);el.setAttribute('stroke',grad);el.setAttribute('opacity',String(o[i]*Math.min(1,strength)));});g.setAttribute('opacity','1');};
    paint(outer,115.6,half,[.20,1,.64]);paint(inner,96,half*.72,[.14,.90,.50]);
    if(marker){const c=ARC_COLOR[color];marker.querySelectorAll('[data-arc-color]').forEach(e=>e.setAttribute(e.dataset.arcColor,c));marker.setAttribute('opacity',String(Math.min(1,strength*(strength<1?1.4:1))));}
    svg.dataset.spread=sp?String(Math.round(half*2)):'';svg.dataset.arc=strength>=1?'active':'afterglow';svg.dataset.arcColor=color;
    /* Auch bei aktivem Bogen regelmäßig neu zeichnen: das 10-Minuten-Fenster wandert mit der Zeit, nicht nur mit neuen Messwerten. */
    if(!this._glowTimer)this._glowTimer=setInterval(()=>{if(!this.svg.isConnected){clearInterval(this._glowTimer);this._glowTimer=null;return;}if(this._card)this.trail.live(this._card);this._arcs();},20000);
  }
  update(angle,speed,gust,cfg={},card=null){
    const value=cfg.color_source==='wind_gust'?gust:speed;
    const t={blue:20,amber:39,red:62,purple:118,...cfg.color_thresholds};
    // V3.6.1: amber between blue and red (Beaufort 6–7); skipped if a configured red threshold lies below it.
    const color=value>=t.purple?'Purple':value>=t.red?'Red':(value>=t.amber&&t.amber<t.red)?'Amber':value>=t.blue?'Blue':'Neutral';
    this.target.setAttribute('fill',`url(#needle${color})`);
    this.svg.dataset.stage=color;this._stage=color;this._speed=speed;this._gust=gust;this._cfg=cfg;this._card=card;
    this._tint(speed,color==='Neutral'&&cfg.light_wind_tip!==false&&(Number.isFinite(angle)||Number.isFinite(this._compassVisualAzimuth)));
    this.trail.live(card);
    if(!Number.isFinite(angle)||speed===0){
      // Do not discard the displayed angle when the station reports calm or a missing sample.
      // The next actual wind sample must animate from the last visible bearing.
      this.stop();this._compassTargetAzimuth=this._compassVisualAzimuth;
      if(!Number.isFinite(this._compassVisualAzimuth)&&Number.isFinite(angle)){
        this._compassVisualAzimuth=norm(angle);this._compassTargetAzimuth=norm(angle);
        this._render(norm(angle));
      }
      this._flutter(0);this._arcs();
      this.needle.setAttribute('opacity','.25');return;
    }
    this.needle.setAttribute('opacity','1');
    this._compassMotionProfile=this._buildCompassMotionProfile(cfg.dynamic_motion===false?0:Math.max(Number.isFinite(speed)?speed:0,Number.isFinite(gust)?gust:0)/118);
    const render=a=>this._render(a),still=cfg.spring_needle===false||reduceMotion();
    if(still){this.stop();this._flutterX=0;this._compassVisualAzimuth=angle;this._compassTargetAzimuth=angle;render(angle);}else this._animateCompassAzimuth(angle,render);
    const s=Number.isFinite(speed)?speed:0,g=Number.isFinite(gust)?gust:s;
    this._flutter(still||cfg.gust_flutter===false||s<1?0:clamp((g-s)*.06,0,2)*clamp(s/8,.25,1));
    this._arcs();
  }
}
const gradient=(id,colors,offsets,xy='x1="0" y1="0" x2="1" y2="1"')=>`<linearGradient id="${id}" ${xy}>${colors.map((c,i)=>`<stop offset="${offsets[i]}%" stop-color="${c}"/>`).join('')}</linearGradient>`;
const radial=(id,colors,offsets,xy)=>`<radialGradient id="${id}" ${xy}>${colors.map((c,i)=>`<stop offset="${offsets[i]}%" stop-color="${c}"/>`).join('')}</radialGradient>`;
export function compassSVG(){
 const g=(id,c,o,xy)=>gradient(id,c.split(' '),o,xy),r=(id,c,o,xy)=>radial(id,c.split(' '),o,xy);
 const grad=[r('dialFace','#303844 #222934 #121720 #090c11 #030507',[0,20,50,77,100],'cx="39%" cy="31%" r="76%"'),r('dialSheen','rgba(255,255,255,.15) rgba(255,255,255,.035) rgba(255,255,255,0) rgba(0,0,0,.28)',[0,24,59,100],'cx="28%" cy="20%" r="72%"'),g('metalOuter','#f8fafb #777e86 #20252b #d9dde0 #4b525a #fcfcfd #747b83 #2d333a #e8ebed #555c63 #c7cbce',[0,5,12,21,32,44,55,68,80,91,100]),g('degreeMetal','#090b0f #272c31 #111419 #3a3f45 #101318 #292e34 #080a0e',[0,18,34,50,66,84,100],'x1="0" y1="1" x2="1" y2="0"'),g('needleMetal','#20252b #6a7179 #d9dde0 #ffffff #7c838b #f7f8f9 #747b83 #1d2126',[0,13,28,42,53,65,81,100],'x1="0" y1="0" x2="1" y2="0"'),g('needleNeutral','#6e757d #d4d8dc #767d85 #b6bbc1 #343a41',[0,33,55,78,100]),g('needleBlue','#eefaff #a9ddff #4FA3F7 #287acb #11436f #061b2f',[0,17,40,64,83,100]),g('needleRed','#fff0f2 #ffadb5 #FF5A67 #da2739 #7c101c #390409',[0,17,40,64,83,100]),g('needlePurple','#faf0ff #e5b6ff #af63f0 #8133ca #471078 #21042e',[0,17,40,64,83,100]),g('needleAmber','#fff5e3 #ffd496 #F0A23A #c8771a #6f3d07 #2f1902',[0,17,40,64,83,100]),g('needleDarkFacet','rgba(0,0,0,.72) rgba(18,21,25,.34) rgba(255,255,255,.12)',[0,58,100],'x1="0" y1="0" x2="1" y2="0"'),r('screwRim','#fffbe4 #f8df8b #d39f2d #6e490d #c28c1b #f2c654 #271800',[0,14,34,53,70,86,100],'cx="33%" cy="27%" r="77%"'),r('screwGold','#fffde8 #ffe98e #efb832 #986109 #2e1a00',[0,18,43,68,100],'cx="30%" cy="24%" r="78%"')].join('');
 // V3.6.1: GewitterRadar arc gradients (continuous, centre bright, both ends fully transparent), its glow filters and
 // the ice-blue tip gradient (tip y=34 → centre y=140 of the target half).
 const fade=(id,c)=>`<linearGradient id="${id}" x1="0%" y1="50%" x2="100%" y2="50%">${[[0,0],[10,.07],[22,.22],[36,.58],[46,.90],[50,1],[54,.90],[64,.58],[78,.22],[90,.07],[100,0]].map(([o,a])=>`<stop offset="${o}%" stop-color="${c}" stop-opacity="${a}"/>`).join('')}</linearGradient>`;
 const arcDefs=Object.entries(ARC_COLOR).map(([k,c])=>fade(`arc${k}Fade`,c)).join('')
  +'<linearGradient id="needleIceTip" gradientUnits="userSpaceOnUse" x1="140" y1="34" x2="140" y2="140"><stop id="ice-tip-0" offset="0" stop-color="#6cc4ff" stop-opacity="1"/><stop id="ice-tip-1" offset=".33" stop-color="#2f8fe8" stop-opacity=".9"/><stop id="ice-tip-2" offset=".55" stop-color="#2a86e0" stop-opacity="0"/></linearGradient>'
  +'<filter id="softGlow" x="-70%" y="-70%" width="240%" height="240%"><feGaussianBlur stdDeviation="2.4" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>'
  +'<filter id="arcGlow" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="3.8" result="blur"/><feComponentTransfer in="blur" result="soft"><feFuncA type="linear" slope=".82"/></feComponentTransfer><feMerge><feMergeNode in="soft"/><feMergeNode in="SourceGraphic"/></feMerge></filter>'
  +'<filter id="targetGlow" x="-120%" y="-120%" width="340%" height="340%"><feGaussianBlur stdDeviation="3.1" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>';
 // GewitterRadar outer/inner bearing arc groups and the ring marker (skeleton.js), drawn below the scale like in GR.
 const arcs='<g id="outer-bearing-arc-group" opacity="0" transform="rotate(0 140 140)" pointer-events="none"><path fill="none" stroke-width="11.0" stroke-linecap="round" filter="url(#arcGlow)"/><path fill="none" stroke-width="5.55" stroke-linecap="round"/><path fill="none" stroke-width="1.15" stroke-linecap="round"/></g>'
  +'<g id="inner-bearing-arc-group" opacity="0" transform="rotate(0 140 140)" pointer-events="none"><path fill="none" stroke-width="6.8" stroke-linecap="round" filter="url(#softGlow)"/><path fill="none" stroke-width="3.15" stroke-linecap="round"/><path fill="none" stroke-width=".72" stroke-linecap="round"/></g>'
  +'<g id="bearing-target" transform="rotate(0 140 140)" opacity="0" filter="url(#targetGlow)" pointer-events="none"><line x1="140" y1="18.5" x2="140" y2="32.5" stroke="#a9dcff" data-arc-color="stroke" stroke-width="1.75" stroke-linecap="round"/><circle cx="140" cy="25.0" r="7.4" fill="none" stroke="#a9dcff" data-arc-color="stroke" stroke-width="1.25" opacity=".56"/><circle cx="140" cy="25.0" r="3.25" fill="#a9dcff" data-arc-color="fill" stroke="rgba(255,255,255,.94)" stroke-width=".72"/><circle cx="139.0" cy="23.9" r="1.15" fill="rgba(255,255,255,.92)"/></g>';
 const xy=(d,r)=>[140+r*Math.cos((d-90)*Math.PI/180),140+r*Math.sin((d-90)*Math.PI/180)].map(v=>v.toFixed(2));
 const line=(d,r1,r2,s,w)=>{const [x1,y1]=xy(d,r1),[x2,y2]=xy(d,r2);return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${s}" stroke-width="${w}" stroke-linecap="round"/>`;};
 // Original design A scale geometry and tick logic (compass-scale.js).
 let ticks='',ring='',degrees='';for(let d=0;d<360;d+=2.5){let m=d%30===0,b=d%10===0,f=d%5===0;ticks+=line(d,116.6,m?104.8:b?107.9:f?110.5:113,m?'rgba(246,195,68,.92)':b?'rgba(241,244,247,.55)':f?'rgba(231,235,240,.34)':'rgba(220,225,232,.21)',m?1.42:b?.92:f?.58:.34);}
 for(let d=15;d<360;d+=30){const [x,y]=xy(d,121.2);ring+=line(d,130.2,121.9,'rgba(246,195,68,.88)',1.28)+`<circle cx="${x}" cy="${y}" r=".72" fill="rgba(246,195,68,.78)"/>`;}
 for(let d=0;d<360;d+=30){let [x,y]=xy(d,125.2);y=(+y+2.45).toFixed(2);degrees+=`<text x="${x}" y="${y}" text-anchor="middle" fill="rgba(240,242,245,.90)" font-size="7.2" font-weight="700" transform="rotate(${d>90&&d<270?d+180:d} ${x} ${y})">${d}</text>`;}
 return `<svg id="compass" viewBox="0 0 280 280" role="img" aria-label="Windkompass"><defs>${grad}${arcDefs}
 <filter id="hammerSteel" x="-18%" y="-18%" width="136%" height="136%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".048 .070" numOctaves="2" seed="27" result="steelNoise"/><feGaussianBlur in="steelNoise" stdDeviation=".24" result="steelNoiseSoft"/><feDiffuseLighting in="steelNoiseSoft" surfaceScale="1.05" diffuseConstant=".22" lighting-color="#b8bec4" result="steelDiffuse"><feDistantLight azimuth="226" elevation="48"/></feDiffuseLighting><feSpecularLighting in="steelNoiseSoft" surfaceScale="1.45" specularConstant=".34" specularExponent="18" lighting-color="#ffffff" result="steelSpec"><feDistantLight azimuth="224" elevation="54"/></feSpecularLighting><feComposite in="steelDiffuse" in2="SourceAlpha" operator="in" result="steelDiffuseClip"/><feComposite in="steelSpec" in2="SourceAlpha" operator="in" result="steelSpecClip"/><feBlend in="SourceGraphic" in2="steelDiffuseClip" mode="soft-light" result="steelBase"/><feBlend in="steelBase" in2="steelSpecClip" mode="screen"/></filter>
 <filter id="hammerGold" x="-22%" y="-22%" width="144%" height="144%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".072 .100" numOctaves="2" seed="41" result="goldNoise"/><feGaussianBlur in="goldNoise" stdDeviation=".20" result="goldNoiseSoft"/><feDiffuseLighting in="goldNoiseSoft" surfaceScale=".48" diffuseConstant=".14" lighting-color="#b98a32" result="goldDiffuse"><feDistantLight azimuth="218" elevation="50"/></feDiffuseLighting><feSpecularLighting in="goldNoiseSoft" surfaceScale=".70" specularConstant=".22" specularExponent="20" lighting-color="#fff4bd" result="goldSpec"><feDistantLight azimuth="220" elevation="58"/></feSpecularLighting><feComposite in="goldDiffuse" in2="SourceAlpha" operator="in" result="goldDiffuseClip"/><feComposite in="goldSpec" in2="SourceAlpha" operator="in" result="goldSpecClip"/><feBlend in="SourceGraphic" in2="goldDiffuseClip" mode="soft-light" result="goldBase"/><feBlend in="goldBase" in2="goldSpecClip" mode="screen"/></filter>
 <pattern id="brushPattern" width="4" height="4" patternUnits="userSpaceOnUse"><path d="M0 1 H4 M0 3 H4" stroke="rgba(255,255,255,.15)" stroke-width=".32"/></pattern><filter id="ringBrushSoft" x="-8%" y="-8%" width="116%" height="116%"><feGaussianBlur stdDeviation=".08"/></filter><clipPath id="targetNeedleClip"><path d="M140 34 L154 124 Q156 132 146 140 L140 132 L134 140 Q124 132 126 124 Z"/></clipPath><clipPath id="tailNeedleClip"><path d="M140 246 L151 154 Q152 146 146 140 L140 149 L134 140 Q128 146 129 154 Z"/></clipPath><filter id="needleShadow" x="-50%" y="-50%" width="200%" height="200%"><feDropShadow dx="0" dy="3.1" stdDeviation="3" flood-color="#000" flood-opacity=".78"/></filter><filter id="capShadow" x="-60%" y="-60%" width="220%" height="220%"><feDropShadow dx="0" dy="2.4" stdDeviation="2.8" flood-color="#000" flood-opacity=".80"/></filter></defs>
 <g id="compass-outer-housing"><circle cx="140" cy="140" r="136" fill="#020305" stroke="rgba(0,0,0,.95)" stroke-width="2"/><circle cx="140" cy="140" r="132.9" fill="none" stroke="url(#metalOuter)" stroke-width="6.2" filter="url(#hammerSteel)"/><g fill="none" stroke-linecap="round" filter="url(#ringBrushSoft)" opacity=".82">${[135.48,134.88,134.30,133.72,133.13,132.55,131.98,131.40,130.82,130.22].map((r,i)=>`<circle cx="140" cy="140" r="${r}" stroke="${i%2?'rgba(10,13,17,.62)':'rgba(255,255,255,.23)'}" stroke-width=".17" stroke-dasharray="15 2.4 5 1.6"/>`).join('')}</g><circle cx="140" cy="140" r="135.95" fill="none" stroke="rgba(255,255,255,.34)" stroke-width=".48" opacity=".78"/><circle cx="140" cy="140" r="129.85" fill="none" stroke="rgba(10,12,16,.86)" stroke-width=".48"/><circle cx="140" cy="140" r="129.20" fill="none" stroke="rgba(255,255,255,.42)" stroke-width=".68"/></g>
 <circle cx="140" cy="140" r="125.5" fill="none" stroke="url(#degreeMetal)" stroke-width="10.8"/><circle cx="140" cy="140" r="130.3" fill="none" stroke="rgba(246,195,68,.22)" stroke-width=".55"/><circle cx="140" cy="140" r="120.2" fill="none" stroke="rgba(246,195,68,.43)" stroke-width=".9"/><circle cx="140" cy="140" r="117.1" fill="url(#dialFace)" stroke="rgba(255,255,255,.10)" stroke-width=".7"/><circle cx="140" cy="140" r="115.8" fill="url(#dialSheen)"/>${arcs}${ring}${ticks}${degrees}
 <circle cx="140" cy="140" r="91" fill="none" stroke="rgba(255,255,255,.060)" stroke-width=".72"/><circle cx="140" cy="140" r="63" fill="none" stroke="rgba(255,255,255,.032)" stroke-width=".62"/><g stroke="rgba(225,230,236,.13)" fill="none"><path d="M140 54 L146 126 L140 140 L134 126 Z M226 140 L154 146 L140 140 L154 134 Z M140 226 L134 154 L140 140 L146 154 Z M54 140 L126 134 L140 140 L126 146 Z" stroke-width=".72"/><path d="M79 79 L130 130 M201 79 L150 130 M201 201 L150 150 M79 201 L130 150" stroke-width=".55" opacity=".72"/></g>
 ${[['N',140,82,20],['O',199,147,18],['S',140,211,18],['W',81,147,18],['NO',184,99,9],['SO',184,184,9],['SW',96,184,9],['NW',96,99,9]].map(([s,x,y,z])=>`<text x="${x}" y="${y}" text-anchor="middle" fill="${z>9?'#eef0f2':'#b1b7c0'}" font-size="${z}" font-weight="${z>9?770:400}">${s}</text>`).join('')}
 <g id="compass-needle" transform="rotate(0 140 140)" filter="url(#needleShadow)"><path id="needle-target" d="M140 34 L154 124 Q156 132 146 140 L140 132 L134 140 Q124 132 126 124 Z" fill="url(#needleNeutral)" stroke="rgba(255,255,255,.48)" stroke-width=".72"/><path d="M140 34 L140 132 L134 140 Q124 132 126 124 Z" fill="rgba(0,0,0,.24)"/><path d="M140 34 L154 124 Q156 132 146 140 L140 132 Z" fill="rgba(255,255,255,.20)"/><path d="M140 36 L145 123 L140 132 L135 123 Z" fill="rgba(255,255,255,.31)"/><path id="needle-ice-tip" d="M140 34 L154 124 Q156 132 146 140 L140 132 L134 140 Q124 132 126 124 Z" fill="url(#needleIceTip)" opacity="0" pointer-events="none"/><g clip-path="url(#targetNeedleClip)" opacity=".14"><rect x="122" y="36" width="36" height="101" fill="url(#brushPattern)"/></g><line x1="140" y1="39" x2="140" y2="120" stroke="rgba(255,255,255,.70)" stroke-width=".52"/><path d="M140 246 L151 154 Q152 146 146 140 L140 149 L134 140 Q128 146 129 154 Z" fill="url(#needleMetal)" stroke="rgba(255,255,255,.34)" stroke-width=".68"/><path d="M140 246 L140 149 L134 140 Q128 146 129 154 Z" fill="url(#needleDarkFacet)" opacity=".88"/><path d="M140 242 L146 155 L143 151 L140 159 Z" fill="rgba(255,255,255,.27)"/><g clip-path="url(#tailNeedleClip)" opacity=".11"><rect x="126" y="143" width="28" height="99" fill="url(#brushPattern)"/></g></g>
 <g filter="url(#capShadow)"><circle cx="140" cy="140" r="19.2" fill="#07090c" stroke="rgba(255,255,255,.30)" stroke-width="1.15"/><circle cx="140" cy="140" r="16.5" fill="url(#screwRim)" stroke="#e0b34b" stroke-width="1.05"/><circle cx="140" cy="140" r="12.8" fill="url(#screwGold)" stroke="rgba(255,243,191,.70)" stroke-width=".9" filter="url(#hammerGold)"/><circle cx="140" cy="140" r="9.6" fill="none" stroke="rgba(255,255,255,.14)" stroke-width=".6"/><circle cx="135.7" cy="135.2" r="4.0" fill="rgba(255,255,255,.34)"/><ellipse cx="136.8" cy="133.8" rx="2.1" ry="1.25" fill="rgba(255,255,255,.43)" transform="rotate(-28 136.8 133.8)"/><path d="M131.6 146 A12.6 12.6 0 0 0 149 131.5" fill="none" stroke="rgba(0,0,0,.46)" stroke-width="1.2"/></g></svg>`;
}
