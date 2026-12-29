/* Low precision local ephemeris: geocentric solar/lunar ecliptic positions,
   equatorial conversion and north-clockwise horizontal coordinates. No network. */
const R=Math.PI/180, sin=x=>Math.sin(x*R),cos=x=>Math.cos(x*R),wrap=x=>((x%360)+360)%360;
function equatorial(l,b){const e=23.4393;return {ra:Math.atan2(sin(l)*cos(e)-Math.tan(b*R)*sin(e),cos(l))/R,dec:Math.asin(sin(b)*cos(e)+cos(b)*sin(e)*sin(l))/R};}
export function celestial(t,lat,lon){const d=t/86400000-10957.5,ms=wrap(357.529+0.98560028*d),sl=wrap(280.459+0.98564736*d+1.915*sin(ms)+.020*sin(2*ms));const ml0=wrap(218.316+13.176396*d),mm=wrap(134.963+13.064993*d),f=wrap(93.272+13.229350*d),elong=wrap(297.850+12.190749*d);const ml=wrap(ml0+6.289*sin(mm)+1.274*sin(2*elong-mm)+.658*sin(2*elong)+.214*sin(2*mm)-.186*sin(ms)-.114*sin(2*f));const mb=5.128*sin(f)+.280*sin(mm+f)+.277*sin(mm-f)+.173*sin(2*elong-f);const sid=wrap(280.46061837+360.98564736629*d+lon);const horiz=({ra,dec})=>{const h=wrap(sid-ra);return {az:wrap(Math.atan2(sin(h),cos(h)*sin(lat)-Math.tan(dec*R)*cos(lat))/R+180),alt:Math.asin(Math.max(-1,Math.min(1,sin(lat)*sin(dec)+cos(lat)*cos(dec)*cos(h))))/R};};const phase=wrap(ml-sl)/360;return {sun:horiz(equatorial(sl,0)),moon:horiz(equatorial(ml,mb)),phase,fraction:(1-cos(ml-sl)*cos(mb))/2};}
// UI-only solar context: do not change the AIE thresholds or ephemeris.
export function solarLightPhase(alt,before,after){
 if(![alt,before,after].every(Number.isFinite))return {key:'unknown',label:'Nicht verfügbar',detail:'Sonnenstand nicht verfügbar',trend:'—'};
 const rising=after>before,trend=after===before?'Gleichbleibend':rising?'Ansteigend':'Absteigend';
 const key=alt>=-.833?'day':alt>=-6?(rising?'dawn':'dusk'):'night';
 const detail=alt>=0?'Sonne über dem Horizont':alt>=-6?'Bürgerliche Dämmerung':alt>=-12?'Nautische Dämmerung':alt>=-18?'Astronomische Dämmerung':'Astronomische Nacht';
 return {key,label:({day:'Tag',dawn:'Es wird hell',dusk:'Es wird dunkel',night:'Nacht'})[key],detail,trend};
}
export function azimuthDirection(az){
 if(!Number.isFinite(az))return '—';
 return ['Norden','Nordnordost','Nordost','Ostnordost','Osten','Ostsüdost','Südost','Südsüdost','Süden','Südsüdwest','Südwest','Westsüdwest','Westen','Westnordwest','Nordwest','Nordnordwest'][Math.round(wrap(az)/22.5)%16];
}
const solarCache=new WeakMap();
export function solarContext(card,now=Date.now()){
 const config=card?._hass?.config,lat=config?.latitude,lon=config?.longitude;
 if(!card||lat==null||lon==null||lat===''||lon===''||!Number.isFinite(+lat)||!Number.isFinite(+lon)||Math.abs(+lat)>90||Math.abs(+lon)>180||!Number.isFinite(now))return null;
 const t=Math.floor(now/60000)*60000,key=[t,+lat,+lon].join(':');
 const prev=solarCache.get(card);if(prev?.key===key)return prev.value;
 const c=celestial(t,+lat,+lon),before=celestial(t-60000,+lat,+lon),after=celestial(t+60000,+lat,+lon);
 const value={...solarLightPhase(c.sun.alt,before.sun.alt,after.sun.alt),alt:c.sun.alt,az:c.sun.az,direction:azimuthDirection(c.sun.az),time:t};
 solarCache.set(card,{key,value});return value;
}
export function solarContextText(card){
 const c=solarContext(card),f=n=>n.toLocaleString('de-DE',{maximumFractionDigits:1,minimumFractionDigits:1});
 return c?'Aktuell berechnet: Sonnenhöhe '+f(c.alt)+'° · Azimut '+f(c.az)+'° ('+c.direction+') · '+c.trend+' · '+c.detail:'Sonnenhöhe und Azimut nicht verfügbar (HA-Standort fehlt).';
}

export function phaseName(p){return ['Neumond','Zunehmende Sichel','Erstes Viertel','Zunehmender Mond','Vollmond','Abnehmender Mond','Letztes Viertel','Abnehmende Sichel'][Math.round(p*8)%8];}
export function dayEvents(start,end,lat,lon){
 const samples=[];for(let t=start;t<end;t+=300000)samples.push({t,...celestial(t,lat,lon)});samples.push({t:end,...celestial(end,lat,lon)});
 const crossing=(k,level,up)=>{for(let i=1;i<samples.length;i++){let a=samples[i-1],b=samples[i],v=a[k].alt-level,w=b[k].alt-level;if(up?v<0&&w>=0:v>=0&&w<0)return a.t+(b.t-a.t)*(-v)/(w-v);}return null;};
 let noon=samples.reduce((a,b)=>a.sun.alt>b.sun.alt?a:b).t;return {samples,dawn:crossing('sun',-6,true),rise:crossing('sun',-.833,true),noon,set:crossing('sun',-.833,false),dusk:crossing('sun',-6,false),moonrise:crossing('moon',.125,true),moonset:crossing('moon',.125,false)};
}
// Geometric altitude relative to the zero line of the existing chart.
// Event times retain their original rise/set thresholds.
export function horizonState(alt,before,after){
 if(![alt,before,after].every(Number.isFinite))return 'unknown';
 if(alt>.5)return 'above';
 if(alt<-.5)return 'below';
 return after>=before?'rising':'setting';
}
const HORIZON_LABELS={above:'Über dem Horizont',below:'Unter dem Horizont',rising:'Am Horizont · Aufgang',setting:'Am Horizont · Untergang',unknown:'Horizontstatus nicht verfügbar'};
export function horizonMarkup(body,status){
 const sun=body==='sun',label=sun?'Sonne':'Mond',key=sun?'sun':'moon',id='horizon-metal-'+key;
 const colors=sun?['#fff2c3','#e5bc66','#8e5c1e','#d1a04d','#fff0c1']:['#ffffff','#dce5ec','#687583','#a7b5c3','#f4faff'];
 const title=label+' · '+(HORIZON_LABELS[status]||HORIZON_LABELS.unknown);
 return `<span class="event-title horizon-title" data-horizon-body="${key}" data-horizon-state="${status}" role="img" title="${title}" aria-label="${title}"><span class="horizon-label" aria-hidden="true">${sun?'☉':'☾'} ${label}</span><svg class="horizon-indicator" viewBox="0 0 42 32" aria-hidden="true" focusable="false"><defs><linearGradient id="${id}" x1="0" y1="0" x2=".24" y2="1">${colors.map((c,i)=>`<stop offset="${i/4}" stop-color="${c}"/>`).join('')}</linearGradient></defs><g class="horizon-arrow"><path d="M8 23L21 10L34 23" fill="none" stroke="#111923" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/><path d="M8 22L21 9L34 22" fill="none" stroke="url(#${id})" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/><path d="M8 19.5L21 6.5L34 19.5" fill="none" stroke="${colors[0]}" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/></g><g class="horizon-line"><path d="M3 16H39" stroke="#101720" stroke-width="5.6" stroke-linecap="round"/><path d="M3 16H39" stroke="url(#${id})" stroke-width="3.6" stroke-linecap="round"/><path d="M4 15H38" stroke="${colors[0]}" stroke-width=".8" stroke-linecap="round"/></g></svg><span class="horizon-word" aria-hidden="true">Horizont</span><span class="horizon-unknown" aria-hidden="true">—</span></span>`;
}

export function skySVG(now,lat,lon,start,end,tz='UTC',width=640,moonAsset='',showMoon=true,showMoonMarker=true,onePager=false,routerMoon=null){
 const W=Math.max(300,Math.min(1800,Math.round(width))), L=25, R=W-25, span=R-L;
 const e=dayEvents(start,end,lat,lon),c=celestial(now,lat,lon),X=t=>L+span*(t-start)/(end-start),Y=a=>102-a*.98,nowx=X(now),sy=Y(c.sun.alt),my=Y(c.moon.alt);const time=t=>t==null?'—':new Intl.DateTimeFormat('de-DE',{timeZone:tz,hour:'2-digit',minute:'2-digit'}).format(t);
 const curve=k=>e.samples.map((p,i)=>`${i?'L':'M'}${X(p.t).toFixed(2)} ${Y(p[k].alt).toFixed(2)}`).join(' ');const sun=curve('sun'),moon=curve('moon');const path=sun+` L${R} 102 L${L} 102 Z`;
 // In the One-Pager crop only unused vertical whitespace, not the physical curve geometry.
 const ys=e.samples.flatMap(p=>showMoon?[Y(p.sun.alt),Y(p.moon.alt)]:[Y(p.sun.alt)]);
 const markerYs=showMoon&&showMoonMarker?[sy,my]:[sy];
 const plotTop=onePager?Math.floor(Math.min(102,...ys.map(y=>y-7),...markerYs.map(y=>y-23))):0;
 const plotBottom=onePager?Math.ceil(Math.max(102,...ys.map(y=>y+7),...markerYs.map(y=>y+23))):205;
 const tickY=onePager?plotBottom+13:215,viewHeight=onePager?tickY+5-plotTop:220;
 const moonR=10, phase=c.phase,frac=c.fraction;const moonShape=`<circle cx="${nowx}" cy="${my}" r="${moonR}" fill="#182636" stroke="#b9d1e8"/><path d="M${nowx} ${my-moonR} A10 10 0 0 ${phase<.5?1:0} ${nowx} ${my+moonR} A${Math.max(.01,Math.abs(1-2*frac)*10)} 10 0 0 ${frac>.5?(phase<.5?1:0):(phase<.5?0:1)} ${nowx} ${my-moonR}" fill="#e3edf6"/>`;
 const lunarMarker=moonAsset?`<image href="${moonAsset}" data-lunar="now" data-lunar-css="38" x="${nowx-19}" y="${my-19}" width="38" height="38"/>`:moonShape;
 const routerDay=routerMoon&&Date.parse(routerMoon.timestamp_utc)>=start&&Date.parse(routerMoon.timestamp_utc)<end;
 const moonTime=(value,local)=>{if(!routerDay)return local;if(value===null)return null;const t=Date.parse(value);return Number.isFinite(t)&&t>=start&&t<end?t:local;};
 const events=[['Es wird hell',e.dawn,'Beginn der bürgerlichen Morgendämmerung (−6°); astronomische Richtzeit'],['Sonnenaufgang',e.rise,'Sonnenhöhe −0,833° · ansteigend'],['Sonnenhöchststand',e.noon,'Höchster berechneter Sonnenstand (Sonnenmittag)'],['Sonnenuntergang',e.set,'Sonnenhöhe −0,833° · absteigend'],['Es wird dunkel',e.dusk,'Ende der bürgerlichen Abenddämmerung (−6°); astronomische Richtzeit'],['Mondaufgang',moonTime(routerMoon?.moonrise_utc,e.moonrise),routerDay?'WeatherRouter · astronomischer Mondaufgang':'Berechneter Mondaufgang'],['Monduntergang',moonTime(routerMoon?.moonset_utc,e.moonset),routerDay?'WeatherRouter · astronomischer Monduntergang':'Berechneter Monduntergang']];
 // Highlight only an event that actually occurred today; no fabricated timestamps.
 const last=arr=>arr.reduce((best,[,t],i)=>t!=null&&t<=now&&(best<0||t>=arr[best][1])?i:best,-1);
 const solar=events.slice(0,5),lunar=events.slice(5),sunIndex=last(solar),moonIndex=last(lunar);
 const before=celestial(now-60000,lat,lon),after=celestial(now+60000,lat,lon);
 const sunStatus=horizonState(c.sun.alt,before.sun.alt,after.sun.alt),moonStatus=horizonState(c.moon.alt,before.moon.alt,after.moon.alt);
 const eventList=(arr,active)=>`<div class="event-list">${arr.map(([l,t,detail],i)=>`<div class="event-item${i===active?' is-active':''}"${i===active?' aria-current="step"':''}><span data-full-label="${l}" title="${detail}${i===active?' · Zuletzt erreicht':''}">${l}</span><b>${time(t)}</b>${i<arr.length-1?'<i class="event-dot" aria-hidden="true">·</i>':''}</div>`).join('')}</div>`;
 return `<svg viewBox="0 ${plotTop} ${W} ${viewHeight}" role="img" aria-label="Sonnen- und Mondhöhe im Tagesverlauf"><defs><linearGradient id="skyfade"${onePager?` gradientUnits="userSpaceOnUse" x1="${L}" x2="${R}" y1="0" y2="0"`:""}>${onePager?'<stop offset="0" stop-color="white" stop-opacity="0"/><stop offset="0.025" stop-color="white" stop-opacity="0.074"/><stop offset="0.05" stop-color="white" stop-opacity="0.259"/><stop offset="0.075" stop-color="white" stop-opacity="0.5"/><stop offset="0.1" stop-color="white" stop-opacity="0.741"/><stop offset="0.125" stop-color="white" stop-opacity="0.926"/><stop offset="0.15" stop-color="white" stop-opacity="1"/><stop offset="0.85" stop-color="white" stop-opacity="1"/><stop offset="0.875" stop-color="white" stop-opacity="0.926"/><stop offset="0.9" stop-color="white" stop-opacity="0.741"/><stop offset="0.925" stop-color="white" stop-opacity="0.5"/><stop offset="0.95" stop-color="white" stop-opacity="0.259"/><stop offset="0.975" stop-color="white" stop-opacity="0.074"/><stop offset="1" stop-color="white" stop-opacity="0"/>':'<stop stop-color="white" stop-opacity=".08"/><stop offset=".09" stop-color="white"/><stop offset=".91" stop-color="white"/><stop offset="1" stop-color="white" stop-opacity=".08"/>'}</linearGradient><mask id="skyfade-mask" maskUnits="userSpaceOnUse" x="0" y="${plotTop}" width="${W}" height="${plotBottom-plotTop}"><rect y="${plotTop}" width="${W}" height="${plotBottom-plotTop}" fill="url(#skyfade)"/></mask><linearGradient id="skyfill" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#92d9ff"/><stop offset="1" stop-color="#0a437e"/></linearGradient><linearGradient id="nightfill" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#493477"/><stop offset="1" stop-color="#1c183c"/></linearGradient><radialGradient id="sundisc" cx="33%" cy="28%"><stop stop-color="#fffbe5"/><stop offset=".42" stop-color="#ffe299"/><stop offset="1" stop-color="#bd7619"/></radialGradient><clipPath id="dayclip"><rect x="${L}" y="0" width="${span}" height="102"/></clipPath><clipPath id="nightclip"><rect x="${L}" y="102" width="${span}" height="102"/></clipPath><filter id="sunhalo"><feGaussianBlur stdDeviation="5"/></filter></defs><g mask="url(#skyfade-mask)"><path d="${path}" fill="url(#skyfill)" clip-path="url(#dayclip)" opacity=".8"/><path d="${path}" fill="url(#nightfill)" clip-path="url(#nightclip)"/><path d="M${L} 102H${R}" stroke="#a1b3c9" stroke-width=".7" opacity=".7"/>${events.slice(0,5).filter(x=>x[1]!=null).map(x=>`<path d="M${X(x[1])} ${onePager?plotTop+5:24}V${onePager?plotBottom-3:180}" stroke="#8499b4" stroke-width=".5" opacity=".3"/>`).join('')}<path d="${sun}" fill="none" stroke="#ffd778" stroke-width="1.7"/>${showMoon?`<path d="${moon}" fill="none" stroke="#a6c8ea" stroke-width="1.3" stroke-dasharray="4 3"/>`:""}</g><path d="M${nowx} ${onePager?plotTop+2:12}V${onePager?plotBottom:188}" stroke="#d7e5f4" stroke-dasharray="2 4" opacity=".45"/><circle cx="${nowx}" cy="${sy}" r="13" fill="#ffb644" opacity=".6" filter="url(#sunhalo)"/><circle cx="${nowx}" cy="${sy}" r="8" fill="url(#sundisc)" stroke="#ffebba"/>${showMoon&&showMoonMarker?lunarMarker:""}${[0,.25,.5,.75,1].map(f=>`<text x="${L+span*f}" y="${tickY}" font-size="10" text-anchor="middle" fill="#a9bbcd">${time(start+f*(end-start))}</text>`).join('')}</svg><div class="sky-events sky-bottom">${`<div class="solar-events">${horizonMarkup('sun',sunStatus)}${eventList(solar,sunIndex)}</div><div class="lunar-events">${horizonMarkup('moon',moonStatus)}${eventList(lunar,moonIndex)}</div>`}</div>`;
}

// HA Moon uses the eight canonical enum states. Only phase selection is switched;
// the ephemeris remains the independent source of geometry and illumination.
export const MOON_STATES=['new_moon','waxing_crescent','first_quarter','waxing_gibbous','full_moon','waning_gibbous','last_quarter','waning_crescent'];
export function moonSelection(config,states,c){
 const a=config&&typeof config==='object'?config:{};
 const enabled=config!==false&&a.enabled!==false,calculated=a.calculated!==false,integration=a.moon_integration===true;
 const entity=typeof a.moon_entity==='string'?a.moon_entity:'sensor.moon_phase';
 const idx=MOON_STATES.indexOf(states?.[entity]?.state),fraction=Number.isFinite(c?.fraction)?Math.max(0,Math.min(1,c.fraction)):null;
 if(!enabled||(!calculated&&!integration))return {index:-1,source:'disabled',fraction:null};
 if(integration&&idx>=0)return {index:idx,source:'integration',fraction};
 if(calculated&&Number.isFinite(c?.phase))return {index:Math.round(c.phase*8)%8,source:integration?'fallback':'calculated',fraction};
 return {index:-1,source:'unavailable',fraction:null};
}
export function moonHalo(selection,config){
 const h=config?.moon_halo, intensity=Number.isFinite(h?.intensity)?Math.max(0,Math.min(1,h.intensity)):.7;
 if(h===false||h?.enabled===false||selection.index<=0)return 0;
 const fraction=selection.index===4?1:selection.fraction??[0,.15,.5,.85,1,.85,.5,.15][selection.index];
 return Math.max(0,Math.min(1,fraction))*intensity;
}
