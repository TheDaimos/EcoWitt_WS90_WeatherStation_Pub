/* DWD-006 · PRO mode state (Weather Station Premium).
   PRO is a status mark, no edition: active only while a compatible, ready WeatherRouter
   offers at least one capability WSP actually uses for DWD. Derived from the existing
   router session only (no request, no timer). Switching off is debounced against short
   transport losses; an absent, disabled or incompatible router ends PRO at once. */
import {routerCapabilityState,dwdReferenceFields} from './pro-diagnostics.js?v=3.8.18';

export const PRO_HOLD_MS=90000;
export const PRO_CAPABILITIES=Object.freeze([...dwdReferenceFields.map(f=>f.id),'weather.warning.official',
 'weather.observation.road_surface_condition','weather.observation.road_surface_temperature','weather.road_observation.temperature']);
const ABSENT=new Set(['not_installed','not_detected','disabled','incompatible']);
const states=new WeakMap();

export function proState(c,now=Date.now()){
 const r=routerCapabilityState(c),usable=r.ids.filter(id=>PRO_CAPABILITIES.includes(id));
 const s=states.get(c)||{active:false,since:null,lostAt:null};
 let reason;
 if(r.status==='ready'&&usable.length){s.active=true;s.since??=now;s.lostAt=null;reason='ready';}
 else if(ABSENT.has(r.status)){s.active=false;s.since=null;s.lostAt=null;reason=r.status;}
 else if(s.active){s.lostAt??=now;if(now-s.lostAt>=PRO_HOLD_MS){s.active=false;s.since=null;s.lostAt=null;reason='lost';}else reason='holding';}
 else reason=r.status==='ready'?'no_usable_capability':r.status;
 states.set(c,s);
 return {active:s.active,reason,usable_count:s.active||reason==='holding'?usable.length:0,since:s.since};
}
