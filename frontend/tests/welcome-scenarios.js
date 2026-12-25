/* DEMO ONLY: existing HA/WR consumer seams, no real provider or install actions. */
import {CONFIG_ENTITY} from '../configuration-model.js?v=3.0.11';
import {stopOptionalRouter,updateOptionalRouter} from '../pro-diagnostics.js?v=3.8.62';
import {openWelcome,welcomeMaybe,welcomePaint} from '../welcome.js?v=3.8.63';
import {aieDialog} from '../aie.js?v=3.8.62';

export async function installWelcomeDemo(card,hass,states){
 const originalConfig=structuredClone(card._config),originalWS=hass.callWS.bind(hass);
 let mode=new URL(location.href).searchParams.get('welcome')||'absent',pending=[],calls=0;
 const config=structuredClone(states[CONFIG_ENTITY]);config.attributes.setup={ready:true,complete:new URL(location.href).searchParams.get('setup')!=='pending'};states[CONFIG_ENTITY]=config;
 hass.callWS=async q=>{
  if(q.type==='weather_router/consumer/discovery'){
   calls++;
   if(mode==='checking')return new Promise(resolve=>pending.push(resolve));
   if(mode==='unavailable')throw {code:'temporarily_unavailable'};
   return {schema:'weather_router.consumer.discovery.v1',contract:{supported_versions:[1]},router:{ready:true,enabled:true}};
  }
  if(q.type==='weather_router/consumer/capabilities'){calls++;return {schema:'weather_router.consumer.capabilities.v1',contract_version:1,capabilities:[{id:'weather.warning.official',enabled:true,available:true,resource_types:['hazard_feed'],spatial_contexts:['point'],time_modes:['latest']}]};}
  if(q.type.startsWith('weather_router/'))throw {code:'demo_no_provider_data'};
  return originalWS(q);
 };
 function input(){hass.config={...hass.config,components:['weather_station_premium',...(mode==='absent'?[]:['weather_router'])]};hass.states=states;card._proWas=mode==='active';card.hass={...hass};}
 const select=async next=>{
  const previous=mode;mode=next;bar.querySelector('select').value=mode;for(const resolve of pending.splice(0))resolve({schema:'weather_router.consumer.discovery.v1',contract:{supported_versions:[1]},router:{ready:mode==='active',enabled:true}});
  if(previous!=='checking'||mode!=='active')stopOptionalRouter(card);input();const task=updateOptionalRouter(card);if(mode!=='checking'){await task;await updateOptionalRouter(card);}welcomePaint(card);
 };
 const bar=document.createElement('section');bar.id='welcome-demo-controls';bar.style.cssText='max-width:1000px;margin:12px auto;padding:12px;box-sizing:border-box;background:#172b3b;color:#edce8f;border:1px solid #bca16c;font:14px system-ui';
 bar.innerHTML='<strong>SIMULATION · Begrüßung 3.8 · keine Live-WeatherRouter-Verfügbarkeit</strong><p><label>WeatherRouter <select><option value="absent">Nicht installiert</option><option value="checking">Wird geprüft</option><option value="active">PRO aktiv</option><option value="unavailable">Vorübergehend nicht verfügbar</option></select></label> <button>Begrüßung erneut öffnen</button></p>';
 document.body.style.display='block';const style=document.createElement('style');style.textContent='body>main{margin-inline:auto}.note{flex-wrap:wrap}#welcome-demo-controls{width:calc(100% - 24px)}#welcome-demo-controls select,#welcome-demo-controls button{min-height:44px;max-width:100%}';document.head.append(style);document.body.prepend(bar);bar.querySelector('select').value=mode;
 const settings=()=>aieDialog(card,card._asset,'settings');
 bar.querySelector('select').onchange=e=>void select(e.target.value);
 bar.querySelector('button').onclick=()=>openWelcome(card,card._asset,settings);
 window.welcomeDemo={card,select,open:()=>openWelcome(card,card._asset,settings),calls:()=>calls,
  settings,completeSetup(){states[CONFIG_ENTITY].attributes.setup.complete=true;card._ccNativeWizard=null;card.hass={...hass};card._closeMenu();welcomeMaybe(card,card._asset,settings);},
  clone(){const c=document.createElement('weather-station-premium');c._nativeSetupSeen=true;c.setConfig(originalConfig);card.after(c);c.hass={...hass};return c;},
  updates(){card.hass={...hass,states:{...states}};}};
 stopOptionalRouter(card);input();const task=updateOptionalRouter(card);if(mode!=='checking')await task;
 welcomeMaybe(card,card._asset,settings);
}
