/* OPERA-Radar (EUMETNET) aus dem WeatherRouter-Ringpuffer, ausgeliefert von Home Assistant
   (/api/weather_router/opera_tile/RATE/<Zeit>/{z}/{x}/{y}.png, nur mit Anmeldung).
   Zweite Quelle hinter DWD: OPERA ist deutlich älter (typisch ~25–30 min), DWD alle 5 min.
   DWD hat Vorrang: OPERA wird nach den Vorgaben von WeatherRouter im DWD-Gebiet ausgeblendet und nur dort
   gezeigt, wo der DWD nachweislich keine Messung hat (radar-composite.js, wie GewitterRadar). Das Anmeldezeichen steht nie in einer Adresse. */
import {operaProtectedRects} from './radar-composite.js?v=3.8.62';
const PROTOCOL='wsp-radar-opera';
const ROUTE=/^\/api\/weather_router\/opera_tile\/RATE\/20\d{6}T\d{6}Z\/\{z\}\/\{x\}\/\{y\}\.png$/;
const TILE=/^\/api\/weather_router\/opera_tile\/RATE\/20\d{6}T\d{6}Z\/(\d+)\/(\d+)\/(\d+)\.png$/;
const registered=new WeakSet();
let tokenGetter=null;
export function setOperaAuth(getter){tokenGetter=typeof getter==='function'?getter:null;}
export async function haAccessToken(hass){
 const a=hass?.auth;if(!a)return null;
 try{if(a.expired&&typeof a.refreshAccessToken==='function')await a.refreshAccessToken();}catch{}
 return a.accessToken||a.data?.access_token||null;
}
export function operaLayerFromMosaic(r){
 if(!r||!Array.isArray(r.layers))return null;
 const l=r.layers.find(x=>x?.source_id==='opera/opera_rate_raster'&&typeof x.tile_url==='string'&&ROUTE.test(x.tile_url));
 if(!l)return null;
 return {tile_url:l.tile_url,tile_size:Number(l.render?.tile_size)||256,max_zoom:Number(l.render?.max_zoom)||8,
  data_time:l.times?.valid_at||null,stale:l.times?.stale===true,attribution:typeof l.attribution==='string'?l.attribution:'OPERA (EUMETNET) über WeatherRouter'};
}
/* Vorgaben je Mosaik-Antwort (Ausschlüsse + DWD-NoData-Maske); in der Kachel-Adresse steht nur die Kennung. */
const policies=new Map();let seq=0;
export function registerOperaPolicy(policy){
 if(!policy)return '-';
 for(const [id,p] of policies)if(p.key===policy.key)return id;
 const id='p'+(++seq).toString(36);policies.set(id,policy);
 while(policies.size>8)policies.delete(policies.keys().next().value);
 return id;
}
export function operaProtocolUrl(template,policyId='-'){
 if(typeof template!=='string'||!ROUTE.test(template)||!/^(?:-|p[0-9a-z]+)$/.test(policyId))return null;
 return `${PROTOCOL}://${policyId}|${template}`;
}
export function parseOperaProtocolUrl(url){
 const rest=String(url).slice(PROTOCOL.length+3),i=rest.indexOf('|');if(i<0)return null;
 const id=rest.slice(0,i),path=rest.slice(i+1),m=TILE.exec(path);if(!m||!/^(?:-|p[0-9a-z]+)$/.test(id))return null;
 return {path,z:+m[1],x:+m[2],y:+m[3],policyId:id};
}
export function registerRadarOpera(maplibre){
 if(registered.has(maplibre))return;
 maplibre.addProtocol(PROTOCOL,async (request,controller)=>{
  const t=parseOperaProtocolUrl(request.url);if(!t)throw new Error('untrusted_opera_tile_url');
  const token=tokenGetter?await tokenGetter():null;if(!token)throw new Error('missing_opera_tile_authorization');
  const response=await fetch(t.path,{method:'GET',credentials:'omit',redirect:'error',signal:controller.signal,headers:{Authorization:'Bearer '+token,Accept:'image/png'}});
  if(!response.ok)throw new Error('opera_tile_http_'+response.status);
  if(!String(response.headers.get('content-type')||'').toLowerCase().includes('image/png'))throw new Error('opera_tile_invalid_content_type');
  const blob=await response.blob();
  if(t.policyId==='-')return {data:await blob.arrayBuffer()};
  const policy=policies.get(t.policyId);if(!policy)throw new Error('opera_policy_expired');
  const image=await createImageBitmap(blob);
  try{
   controller.signal.throwIfAborted();
   const rects=operaProtectedRects(policy,{z:t.z,x:t.x,y:t.y},image.width);
   if(!rects.length)return {data:await blob.arrayBuffer()};
   const tile=document.createElement('canvas');tile.width=image.width;tile.height=image.height;
   const ctx=tile.getContext('2d');ctx.drawImage(image,0,0);for(const r of rects)ctx.clearRect(r.sx,r.sy,r.sw,r.sh);
   return {data:await (await new Promise(resolve=>tile.toBlob(resolve,'image/png'))).arrayBuffer()};
  }finally{image.close();}
 });
 registered.add(maplibre);
}
