/* Rain setup: inspect actual entities; never silently confirm a counter. */
export function rainSetup(config,states={}){
 const rawId=config.entities?.rain, totalId=config.entities?.rain_total;
 const inspect=id=>{const s=id&&states[id],a=s?.attributes||{},v=s?.state;return {id:id||'',exists:!!s,available:!!s&&v!==null&&v!==undefined&&String(v).trim()!==''&&Number.isFinite(Number(v))&&Number(v)>=0,unit:a.unit_of_measurement||'',stateClass:a.state_class||'',value:v};};
 const raw=inspect(rawId),total=inspect(totalId),valid=s=>s.exists&&s.unit==='mm',counter=s=>valid(s)&&s.stateClass==='total_increasing';
 const rawConfirmed=valid(raw)&&(counter(raw)||config.rain_mode==='cumulative');
 const totalReady=counter(total),native=counter(raw),longSource=totalReady?total:native?raw:null;
 const source=rawConfirmed?raw:totalReady?total:null;
 return {raw,total,rawConfirmed,totalReady,native,longSource,source,shortReady:!!source,canGenerate:valid(raw)&&!native};
}
export function rainPackage(id){
 if(!/^sensor\.\w+$/.test(id||''))return '';
 return `# Nur fuer einen bestaetigten kumulativen Niederschlagszaehler (mm).\ntemplate:\n  - sensor:\n      - name: Wetterstation Regenzaehler\n        unique_id: weather_station_premium_rain_total\n        device_class: precipitation\n        state_class: total_increasing\n        unit_of_measurement: "mm"\n        icon: mdi:weather-pouring\n        availability: >-\n          {% set entity = '${id}' %}\n          {{ is_number(states(entity))\n             and state_attr(entity, 'unit_of_measurement') == 'mm'\n             and states(entity) | float(0) >= 0 }}\n        state: >-\n          {{ states('${id}') | float(none) }}\n`;
}
export async function rainStatistics(hass,id,now=Date.now()){
 if(!id)return {status:'not_configured'};
 try{const response=await hass.callWS({type:'recorder/statistics_during_period',statistic_ids:[id],start_time:new Date(now-7*86400000).toISOString(),end_time:new Date(now).toISOString(),period:'hour',types:['change']});const rows=response?.[id];if(!Array.isArray(rows))return {status:'empty'};const n=rows.filter(r=>r.change!==null&&r.change!==undefined&&r.change!==''&&Number.isFinite(Number(r.change))).length;return {status:n?'available':'empty',count:n};}catch{return {status:'error'};}
}
