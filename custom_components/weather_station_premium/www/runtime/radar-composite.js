/* DWD vor OPERA – Ausführung der räumlichen Vorgaben von WeatherRouter (resolve_mosaic, raster_contract 2).
   Übernommen aus GewitterRadar (Christian Köhler), src/p7-010/raster-tile-clip.js, dwd-frame-mask.js,
   radar-mask.js (protectedRasterRects, DWD-Teil), Stand 5798b534. Keine eigene Abdeckungslogik, keine Pixelfarben-Deutung:
   - OPERA wird im DWD-Gebiet (draw_exclusions) ausgeblendet,
   - außer dort, wo die DWD-NoData-Maske des exakt gleichen DWD-Laufs „kein DWD-Messwert“ belegt (z. B. jenseits der Grenze).
   Gemischte Maskenzellen bleiben geschützt (DWD hat Vorrang). */
const MAX_LAT=85.05112878;
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
const finite=v=>typeof v==='number'&&Number.isFinite(v);
const mercY=lat=>{const p=clamp(lat,-MAX_LAT,MAX_LAT)*Math.PI/180;return (1-Math.log(Math.tan(Math.PI/4+p/2))/Math.PI)/2;};
const valid=b=>b&&['west','east','south','north'].every(k=>finite(b[k]))&&b.west>=-180&&b.west<=180&&b.east>=-180&&b.east<=180&&b.south>=-90&&b.north<=90&&b.north>b.south&&b.west!==b.east;
const segments=b=>b.west<b.east?[[b.west,b.east]]:[[b.west,180],[-180,b.east]];
function cropRectangle(left,top,right,bottom){const x=clamp(left,0,1),y=clamp(top,0,1),x2=clamp(right,0,1),y2=clamp(bottom,0,1);if(x2-x<1e-9||y2-y<1e-9)return null;return {left:x,top:y,width:x2-x,height:y2-y};}
export function rasterTileCropRectangles(tile,coverage){
 if(!tile||!Number.isInteger(tile.x)||!Number.isInteger(tile.y)||!Number.isInteger(tile.z)||tile.z<0||tile.z>18)return [];
 const n=2**tile.z;if(tile.y<0||tile.y>=n)return [];
 if(!coverage||typeof coverage!=='object')return [];
 if(coverage.scope==='global'&&coverage.verified===true)return [{left:0,top:0,width:1,height:1}];
 if(coverage.scope!=='bbox'||coverage.verified!==true||!valid(coverage.bbox))return [];
 const b=coverage.bbox,tileWest=-180+360*tile.x/n,tileEast=-180+360*(tile.x+1)/n,top=mercY(b.north)*n-tile.y,bottom=mercY(b.south)*n-tile.y;
 if(bottom<=0||top>=1||bottom<=top)return [];
 const out=[];
 for(const [west,east] of segments(b)){
  const first=Math.floor((tileWest-east)/360),last=Math.ceil((tileEast-west)/360);
  for(let shift=first;shift<=last;shift++){const left=Math.max(tileWest,west+360*shift),right=Math.min(tileEast,east+360*shift);if(right<=left)continue;const r=cropRectangle((left-tileWest)/(tileEast-tileWest),top,(right-tileWest)/(tileEast-tileWest),bottom);if(r)out.push(r);}
 }
 return out;
}
export function rasterTilePixelCrops(tile,coverage,size=256){return rasterTileCropRectangles(tile,coverage).map(r=>({sx:r.left*size,sy:r.top*size,sw:r.width*size,sh:r.height*size}));}

const cache=new WeakMap();
function decodedMask(mask){
 let state=cache.get(mask);if(state)return state;
 const {width,height}=mask,bytes=atob(mask.bits),stride=width+1,sums=new Uint32Array(stride*(height+1));
 for(let y=0;y<height;y++){let row=0;for(let x=0;x<width;x++){const bit=y*width+x;row+=(bytes.charCodeAt(bit>>3)>>(bit&7))&1;sums[(y+1)*stride+x+1]=row+sums[y*stride+x+1];}}
 state={sums,stride,tiles:new Map()};cache.set(mask,state);return state;
}
const latitude=y=>Math.atan(Math.sinh(Math.PI*(1-2*y)))*180/Math.PI;
const interval=(start,end,limit)=>{const first=Math.floor(start+1e-9),last=Math.ceil(end-1e-9);return first>=0&&last<=limit&&last>first?[first,last]:null;};
export function validDwdMask(mask){
 if(!mask||mask.kind!=='dwd_wcs_nodata_v1'||![mask.width,mask.height].every(n=>Number.isInteger(n)&&n>=1&&n<=4096)||mask.width*mask.height>2_000_000||!Array.isArray(mask.bounds)||mask.bounds.length!==4||!mask.bounds.every(Number.isFinite)||typeof mask.bits!=='string')return false;
 try{return atob(mask.bits).length===Math.ceil(mask.width*mask.height/8);}catch{return false;}
}
/** Pixelzeilen einer Kachel, in denen der DWD nachweislich keine Messung hat (nur vollständig leere Maskenzellen). */
export function dwdNoDataRows(mask,tile,size){
 const world=2**tile.z,x=((tile.x%world)+world)%world,[west,south,east,north]=mask.bounds;
 const lonEdge=i=>(x+i/size)/world*360-180,latEdge=i=>latitude((tile.y+i/size)/world);
 if(lonEdge(size)<=west||lonEdge(0)>=east||latEdge(0)<=south||latEdge(size)>=north)return [];
 const state=decodedMask(mask),key=tile.z+'/'+x+'/'+tile.y+'/'+size;
 if(state.tiles.has(key))return state.tiles.get(key);
 const {sums,stride}=state,nativeX=i=>(lonEdge(i)-west)*mask.width/(east-west),nativeY=i=>(north-latEdge(i))*mask.height/(north-south);
 const columns=Array.from({length:size},(_,i)=>interval(nativeX(i),nativeX(i+1),mask.width)),rows=Array.from({length:size},()=>[]);
 for(let y=0;y<size;y++){
  const vertical=interval(nativeY(y),nativeY(y+1),mask.height);if(!vertical)continue;const [top,bottom]=vertical;let start=null;
  for(let i=0;i<=size;i++){const pair=columns[i];let empty=false;if(pair){const [left,right]=pair;const count=sums[bottom*stride+right]-sums[bottom*stride+left]-sums[top*stride+right]+sums[top*stride+left];empty=count===(bottom-top)*(right-left);}
   if(empty&&start===null)start=i;if(!empty&&start!==null){rows[y].push([start,i]);start=null;}}
 }
 if(state.tiles.size>=96)state.tiles.delete(state.tiles.keys().next().value);
 state.tiles.set(key,rows);return rows;
}
/** Zu leerende OPERA-Pixel (DWD hat Vorrang) – entspricht protectedRasterRects für draw_exclusions. */
export function operaProtectedRects(policy,tile,size=256){
 const rects=[];
 for(const exclusion of policy?.draw_exclusions||[])for(const r of rasterTilePixelCrops(tile,{...exclusion,verified:true},size)){
  const left=Math.floor(r.sx),top=Math.floor(r.sy),right=Math.ceil(r.sx+r.sw),bottom=Math.ceil(r.sy+r.sh);
  const release=exclusion.dwd_mask_source==='dwd/radar_precipitation'&&policy.dwd_nodata_mask;
  const rows=release?dwdNoDataRows(release,tile,size):[];
  if(!rows.length){rects.push({sx:left,sy:top,sw:right-left,sh:bottom-top});continue;}
  for(let sy=top;sy<bottom;sy++){let next=left;
   for(const [start,end] of rows[sy]||[]){if(end<=next||start>=right)continue;if(start>next)rects.push({sx:next,sy,sw:start-next,sh:1});next=Math.min(right,end);}
   if(next<right)rects.push({sx:next,sy,sw:right-next,sh:1});}
 }
 return rects;
}
const validExclusions=items=>Array.isArray(items)&&items.length<=12&&items.every(b=>b?.scope==='global'||(b?.scope==='bbox'&&valid(b.bbox)));
/** OPERA-Vorgabe aus der Mosaik-Antwort: Ausschlüsse am OPERA-Layer, Maske vom DWD-Layer (gleicher Lauf). */
export function operaPolicyFromMosaic(r){
 const layers=Array.isArray(r?.layers)?r.layers:[];
 const opera=layers.find(l=>l?.source_id==='opera/opera_rate_raster'),dwd=layers.find(l=>l?.source_id==='dwd/radar_precipitation');
 if(!opera)return null;
 const ex=opera.draw_exclusions===undefined?[]:opera.draw_exclusions;
 if(!validExclusions(ex))return {unknown:true};
 const mask=dwd?.dwd_nodata_mask&&validDwdMask(dwd.dwd_nodata_mask)&&Date.parse(dwd.dwd_nodata_mask.valid_at)===Date.parse(dwd.times?.valid_at)?dwd.dwd_nodata_mask:null;
 return {draw_exclusions:ex,dwd_nodata_mask:mask,key:JSON.stringify(ex)+'|'+(mask?mask.valid_at+':'+mask.bits.length+':'+mask.bits.slice(0,32):'-')};
}
