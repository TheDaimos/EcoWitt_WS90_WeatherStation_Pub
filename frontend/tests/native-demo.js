/* Standalone-only simulation. Never included in the installed integration. */
import {SOURCE_SPECS,initialConfiguration} from '../configuration-model.js?v=3.0.11';
export function installNativeDemo(card,hass,entities,states,sync=()=>{}){
 const id='sensor.wetterstation_konfiguration',old=hass.callWS;
 const version=card.frontendVersion.split(' ')[0];
 const configuration=initialConfiguration(card);
 states[id]={...states[id],attributes:{...states[id].attributes,config:configuration,backend:'native',backend_version:version,setup:{ready:true,complete:false}}};
 const status=()=>({backend:'native',backend_version:version,ready:true,registered:32,expected:32,setup_complete:states[id].attributes.setup.complete,revision:Number(states[id].state),configuration:structuredClone(states[id].attributes.config),device_id:null});
 hass.callWS=async q=>{
  if(q.type==='weather_station_premium/setup'){
   if(!hass.user.is_admin)throw Error('unauthorized');
   const sources=states[id].attributes.config.sources;
   return {...status(),device_id:q.device_id||null,devices:[{id:'demo_station',name:'WS-90 · Simulierte Wetterstation',manufacturer:'Demo',model:'F582',integration:'simulation',category:'station',weather:true},{id:'station_2',name:'Station 2',manufacturer:'Demo',integration:'simulation',category:'suitable',weather:true},{id:'pc',name:'Arbeitsplatz PC',manufacturer:'Demo',integration:'simulation',category:'other',weather:false}],lightning_groups:[],candidates:Object.fromEntries(Object.keys(SOURCE_SPECS).map(k=>[k, sources[k].entity&&sources[k].entity!== 'sensor.wetterstation_regenzaehler'?[{id:sources[k].entity,name:SOURCE_SPECS[k].label+' · Demo',device:'WS-90',manufacturer:'Demo',model:'F582',integration:'simulation',value:states[sources[k].entity]?.state,unit:states[sources[k].entity]?.attributes?.unit_of_measurement,status:'available',reason:'Simulierte passende Metadaten',possible:false}]:[]])),suggestions:Object.fromEntries(Object.keys(SOURCE_SPECS).map(k=>[k,{source:structuredClone(q.replace&&!q.device_id?{entity:'',mode:k==='sun'||k==='moon'?'calculated':k==='dew_point'||k==='indoor_dew_point'?'auto':'disabled'}:sources[k]),confidence:sources[k].entity?'unique':'none',reason:sources[k].entity?'Simulierte Metadaten; keine echte Registry-Erkennung':'Optional / manuell oder berechnet',candidates:sources[k].entity?[sources[k].entity]:[],value:states[sources[k].entity]?.state,unit:states[sources[k].entity]?.attributes?.unit_of_measurement}]))};
  }
  if(q.type==='weather_station_premium/apply'){
   if(!hass.user.is_admin)throw Error('unauthorized');
   if(q.expected_revision!==Number(states[id].state))throw Error('Konflikt: Neu laden.');
   await old({type:'fire_event',event_type:'wsp_configuration_apply',event_data:{configuration:q.configuration,expected_revision:q.expected_revision,previous:states[id].attributes.config,request:q.request}});
   for(const [k,value] of Object.entries(q.configuration.helpers)){const eid=k==='sensitivity'?'input_select.wsp_aie_sensitivity':k.startsWith('heartbeat_')?'input_number.wsp_'+k:'input_boolean.wsp_aie_'+k;if(states[eid])states[eid].state=typeof value==='boolean'?(value?'on':'off'):String(value);}sync();states[id].attributes.setup={ready:true,complete:q.complete!==false};card.hass={...hass,states:{...states}};return status();
  }
  return old(q);
 };
 card.hass={...hass,states:{...states}};
 window.nativeDemo={simulated:true,status};
}
