/* Rendering only. Keep the provider's source grid and sample colors intact. */
const PROTOCOL='wsp-radar-halo';
const PAD=12;
const registered=new WeakSet();

export function radarHaloUrl(template){
 if(!template.includes('{bbox-epsg-3857}'))return null;
 let url;
 try{url=new URL(template.replace('{bbox-epsg-3857}','0,0,1,1'));}catch{return null;}
 const p=new URLSearchParams([...url.searchParams].map(([key,value])=>[key.toLowerCase(),value]));
 return p.get('request')?.toLowerCase()==='getmap'&&
  p.get('format')?.toLowerCase()==='image/png'&&p.get('transparent')?.toLowerCase()==='true'&&
  (p.get('srs')||p.get('crs'))?.toUpperCase()==='EPSG:3857'?`${PROTOCOL}://${template}`:null;
}

export function radarHaloWmsRequest(url){
 const image=new URL(url);
 const keys=Object.fromEntries([...image.searchParams.keys()].map(k=>[k.toLowerCase(),k]));
 const bbox=image.searchParams.get(keys.bbox)?.split(',').map(Number);
 const width=Number(image.searchParams.get(keys.width)),height=Number(image.searchParams.get(keys.height));
 if(bbox?.length!==4||!bbox.every(Number.isFinite)||![256,512].includes(width)||height!==width)throw new Error('Invalid radar image geometry');
 const [west,south,east,north]=bbox,dx=(east-west)*PAD/width,dy=(north-south)*PAD/height;
 image.searchParams.set(keys.bbox,[west-dx,south-dy,east+dx,north+dy].join(','));
 image.searchParams.set(keys.width,String(width+2*PAD));
 image.searchParams.set(keys.height,String(height+2*PAD));
 return {url:image.href,width,height};
}

export function registerRadarHalo(maplibre){
 if(registered.has(maplibre))return;
 maplibre.addProtocol(PROTOCOL,async (request,controller)=>{
  const {url,width,height}=radarHaloWmsRequest(request.url.slice(PROTOCOL.length+3));
  const response=await fetch(url,{signal:controller.signal});
  if(!response.ok)throw new Error(`Radar HTTP ${response.status}`);
  const image=await createImageBitmap(await response.blob());
  try{
   controller.signal.throwIfAborted();
   if(image.width!==width+2*PAD||image.height!==height+2*PAD)throw new Error('Unexpected radar tile size');
   const padded=document.createElement('canvas');padded.width=image.width;padded.height=image.height;
   const context=padded.getContext('2d');
   context.filter='blur(4px)';
   if(context.filter!=='blur(4px)')throw new Error('Radar glow unavailable');
   context.drawImage(image,0,0);
   const tile=document.createElement('canvas');tile.width=width;tile.height=height;
   const out=tile.getContext('2d',{willReadFrequently:true});
   out.drawImage(image,PAD,PAD,width,height,0,0,width,height);
   const core=out.getImageData(0,0,width,height).data;
   out.clearRect(0,0,width,height);
   out.drawImage(padded,PAD,PAD,width,height,0,0,width,height);
   const halo=out.getImageData(0,0,width,height);
   for(let i=3;i<halo.data.length;i+=4){if(core[i])halo.data[i]=0;}
   out.putImageData(halo,0,0);
   return {data:await (await new Promise(resolve=>tile.toBlob(resolve,'image/png'))).arrayBuffer()};
  }finally{image.close();}
 });
 registered.add(maplibre);
}
