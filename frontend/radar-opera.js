/* OPERA-Radar (EUMETNET) aus dem WeatherRouter-Ringpuffer, ausgeliefert von Home Assistant
   (/api/weather_router/opera_tile/RATE/<Zeit>/{z}/{x}/{y}.png, nur mit Anmeldung).
   Zweite Quelle hinter DWD: OPERA ist deutlich älter (typisch ~25–30 min), DWD alle 5 min.
   Liegt eine DWD-Ebene vor, wird OPERA im DWD-Abdeckungsrechteck ausgeblendet, damit nie altes
   OPERA-Wetter unter aktuellem DWD-„trocken“ durchscheint. Das Anmeldezeichen steht nie in einer Adresse. */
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
const fin=v=>Number.isFinite(v);
export function operaProtocolUrl(template,clip=null){
 if(typeof template!=='string'||!ROUTE.test(template))return null;
 const c=clip&&['west','south','east','north'].every(k=>fin(clip[k]))?[clip.west,clip.south,clip.east,clip.north].map(n=>+n.toFixed(4)).join(','):'-';
 return `${PROTOCOL}://${c}|${template}`;
}
export function parseOperaProtocolUrl(url){
 const rest=String(url).slice(PROTOCOL.length+3),i=rest.indexOf('|');if(i<0)return null;
 const clip=rest.slice(0,i)==='-'?null:rest.slice(0,i).split(',').map(Number);
 const path=rest.slice(i+1),m=TILE.exec(path);if(!m)return null;
 if(clip&&(clip.length!==4||!clip.every(fin)))return null;
 return {path,z:+m[1],x:+m[2],y:+m[3],clip};
}
const lonToX=(lon,z)=>(lon+180)/360*2**z;
const latToY=(lat,z)=>{const r=Math.max(-85.0511,Math.min(85.0511,lat))*Math.PI/180;return (1-Math.log(Math.tan(r)+1/Math.cos(r))/Math.PI)/2*2**z;};
/* Pixelrechteck des DWD-Abdeckungsgebiets innerhalb einer Kachel (oder null). */
export function clipRect({z,x,y,clip},size){
 if(!clip)return null;
 const [w,s,e,n]=clip;
 const x0=(lonToX(w,z)-x)*size,x1=(lonToX(e,z)-x)*size,y0=(latToY(n,z)-y)*size,y1=(latToY(s,z)-y)*size;
 const L=Math.max(0,Math.floor(x0)),R=Math.min(size,Math.ceil(x1)),T=Math.max(0,Math.floor(y0)),B=Math.min(size,Math.ceil(y1));
 return R>L&&B>T?[L,T,R-L,B-T]:null;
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
  if(!t.clip)return {data:await blob.arrayBuffer()};
  const image=await createImageBitmap(blob);
  try{
   const rect=clipRect(t,image.width);
   if(!rect)return {data:await blob.arrayBuffer()};
   const tile=document.createElement('canvas');tile.width=image.width;tile.height=image.height;
   const ctx=tile.getContext('2d');ctx.drawImage(image,0,0);ctx.clearRect(...rect);
   return {data:await (await new Promise(resolve=>tile.toBlob(resolve,'image/png'))).arrayBuffer()};
  }finally{image.close();}
 });
 registered.add(maplibre);
}
