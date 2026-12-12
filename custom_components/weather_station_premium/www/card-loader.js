/* Native automatic card loading. The HA scoped custom-element registry may
 * replace the initial browser registry while the app bundle starts (#53890).
 * Wait for the HA root class in the CURRENT registry before importing WSP.
 * No storage edits, dashboard resources or sidebar visit required. */
const TAG='weather-station-premium';
const RESOURCE=new URL('./runtime/weather-station-premium.js?v=3.7.12',import.meta.url).href;
const start=performance.now();
while(!customElements.get('home-assistant') && performance.now()-start<30000){
  await new Promise(resolve=>setTimeout(resolve,20));
}
if(customElements.get('home-assistant')){
  try{
    if(!customElements.get(TAG))await import(RESOURCE);
    if(!customElements.get(TAG))throw new Error('card registration missing');
  }catch(error){console.error('[Weather Station Premium] Automatic card loading failed:',error);}
}else{
  console.warn('[Weather Station Premium] Home Assistant frontend not ready; reload the browser.');
}
