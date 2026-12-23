/* Shared, data-only contract. Package templates use the same schema; no renderer code. */
export const CONFIG_ENTITY='sensor.wetterstation_konfiguration';
export const CONFIG_EVENT='wsp_configuration_apply';
export const SOURCE_SPECS={
  "temperature": {
    "label": "Temperatur",
    "kind": "temp",
    "min": -60,
    "max": 70,
    "unit": "°C / °F",
    "uses": "Frost, Hitze, Kondensation, Feuchttemperatur und Temperaturtrend",
    "physical": true
  },
  "humidity": {
    "label": "Luftfeuchtigkeit",
    "kind": "pct",
    "min": 0,
    "max": 100,
    "unit": "%",
    "uses": "Nebel, Dunst, Kondensation und berechneter Taupunkt",
    "physical": true
  },
  "dew_point": {
    "label": "Taupunkt",
    "kind": "temp",
    "min": -90,
    "max": 70,
    "unit": "°C / °F",
    "uses": "Taupunktabstand, Nebel, Dunst und Kondensation",
    "physical": true,
    "computed": true
  },
  "wind_speed": {
    "label": "Windgeschwindigkeit",
    "kind": "wind",
    "min": 0,
    "max": 300,
    "unit": "km/h, m/s, mph, kn, kt, knots",
    "uses": "Windmittel, Sturm und Nebelbewertungen",
    "physical": true
  },
  "wind_gust": {
    "label": "Windböen",
    "kind": "wind",
    "min": 0,
    "max": 350,
    "unit": "km/h, m/s, mph, kn, kt, knots",
    "uses": "Böen und Sturmspitzen",
    "physical": true
  },
  "wind_direction": {
    "label": "Windrichtung",
    "kind": "angle",
    "min": 0,
    "max": 360,
    "unit": "° / deg",
    "uses": "Kompass; keine Voraussetzung für die Wettererkennung",
    "physical": true
  },
  "rain": {
    "label": "Niederschlag · kumulativer Zähler",
    "kind": "rain",
    "min": 0,
    "max": 10000000,
    "unit": "mm",
    "uses": "Zählerzunahme, Niederschlagsintensität und trockene Bewertungsfenster",
    "physical": true
  },
  "rain_total": {
    "label": "Bestehender Statistik-Regenzähler",
    "kind": "rain",
    "min": 0,
    "max": 10000000,
    "unit": "mm · total_increasing",
    "uses": "Recorder und Langzeitstatistik; ursprüngliche Identität beibehalten"
  },
  "rain_rate": {
    "label": "Regenintensität · Anzeige",
    "kind": "rate",
    "min": 0,
    "max": 10000,
    "unit": "mm/h",
    "uses": "Zusätzliche Anzeige; AIE berechnet ihre Intensität weiterhin aus dem kumulativen Zähler"
  },
  "rain_detected": {
    "label": "Feuchtesignal",
    "kind": "binary",
    "unit": "on / off",
    "uses": "Feuchteindiz; allein kein Nachweis für Regen oder Gewitter",
    "physical": true
  },
  "pressure": {
    "label": "Luftdruck",
    "kind": "pressure",
    "min": 300,
    "max": 1200,
    "unit": "hPa, mbar, Pa",
    "uses": "Drucktrend über drei Stunden",
    "physical": true
  },
  "illuminance": {
    "label": "Beleuchtungsstärke",
    "kind": "lux",
    "min": 0,
    "max": 400000,
    "unit": "lx",
    "uses": "Lichtindex und lokale Dunkelheit",
    "physical": true
  },
  "uv_index": {
    "label": "UV-Index",
    "kind": "uv",
    "min": 0,
    "max": 30,
    "unit": "UVI, UV index, UV-Index oder ohne Einheit",
    "uses": "UV-Anzeige und zusätzliche Bestätigung lokaler Dunkelheit",
    "physical": true
  },
  "battery": {
    "label": "Batterie",
    "kind": "pct",
    "min": 0,
    "max": 100,
    "unit": "%",
    "uses": "Systemdiagnose; kein Ausfall meteorologischer Funktionen bei Fehlen",
    "physical": true
  },
  "voltage": {
    "label": "Kondensator",
    "kind": "voltage",
    "min": 0,
    "max": 30,
    "unit": "V",
    "uses": "Spannungsanzeige und Trend; kein bestätigter Ladestatus",
    "physical": true
  },
  "signal_strength": {
    "label": "Empfang",
    "kind": "rssi",
    "min": -200,
    "max": 0,
    "unit": "dBm",
    "uses": "Kommunikationsnachweis der eigenen Station; kein fremdes Gateway wählen",
    "physical": true
  },
  "weather": {
    "label": "Wetterentität · Darstellungsalternative",
    "kind": "weather",
    "unit": "HA-Wetterzustand",
    "uses": "Bisherige alternative Darstellungsquelle; kein WS90-Lebenszeichen"
  },
  "sun": {
    "label": "Sonne",
    "kind": "sun",
    "unit": "elevation in °",
    "uses": "Sonnenhöhe, Dämmerung und Lichtindex; berechnet mit vorhandenem HA-Standort und Astronomiemodul",
    "computed": true
  },
  "moon": {
    "label": "Mondphase",
    "kind": "moon",
    "unit": "HA-Mondphasenkategorie",
    "uses": "Phasenalternative; Position und Beleuchtung aus vorhandener Astronomie",
    "computed": true
  },
  "lightning_distance": {
    "label": "Blitzentfernung",
    "kind": "distance",
    "min": 0,
    "max": 20000,
    "unit": "km, mi, m",
    "uses": "Entfernung zur zeitlich korrelierten Blitzmeldung; kein WS90-Lebenszeichen"
  },
  "lightning_counter": {
    "label": "Blitzzähler",
    "kind": "counter",
    "min": 0,
    "max": 1000000000000,
    "unit": "Ganzzahliger Ereigniszähler",
    "uses": "Anstieg löst zusammen mit frischer Entfernung eine Prüfung aus; Resets sind keine Blitze"
  },
  "lightning_azimuth": {
    "label": "Blitzazimut",
    "kind": "angle",
    "min": 0,
    "max": 360,
    "unit": "° / deg",
    "uses": "Optionale Richtungsinformation; Entfernung und Zähler bleiben erforderlich"
  },
  "indoor_temperature": {
    "label": "Innentemperatur",
    "kind": "temp",
    "min": -60,
    "max": 70,
    "unit": "°C / °F",
    "uses": "Optionale Innenraumquelle; keine Außenwetter- oder Lüftungsbewertung",
    "optional_group": "indoor"
  },
  "indoor_humidity": {
    "label": "Luftfeuchtigkeit innen",
    "kind": "pct",
    "min": 0,
    "max": 100,
    "unit": "%",
    "uses": "Optionale Innenraumfeuchte; keine Außenstationsquelle",
    "optional_group": "indoor"
  },
  "indoor_dew_point": {
    "label": "Taupunkt innen",
    "kind": "temp",
    "min": -90,
    "max": 70,
    "unit": "°C / °F",
    "uses": "Automatisch von WSP aus Innentemperatur und Innenluftfeuchtigkeit berechnet (Magnus-Näherung wie außen); eine gemessene Entität ist optional und hat Vorrang",
    "optional_group": "indoor",
    "computed": true
  },
  "co2": {
    "label": "Kohlendioxid (CO₂)",
    "kind": "co2",
    "min": 0,
    "max": 1000000,
    "unit": "ppm",
    "uses": "Zusätzliche Rohwertinformation, keine Gesundheitsbewertung",
    "optional_group": "air"
  },
  "co": {
    "label": "Kohlenmonoxid (CO)",
    "kind": "co",
    "min": 0,
    "max": 1000000,
    "unit": "ppm",
    "uses": "Nur Zusatzinformation; niemals Entwarnung oder Ersatz eines zertifizierten CO-Warnmelders",
    "optional_group": "air"
  },
  "voc": {
    "label": "VOC-Konzentration",
    "kind": "voc",
    "min": 0,
    "max": 1000000000,
    "unit": "ppm / ppb",
    "uses": "Nur Volumenkonzentration; kein VOC-Index, keine TVOC-Massenkonzentration und keine pauschale Umrechnung",
    "optional_group": "air"
  },
  "pm25": {
    "label": "Feinstaub PM2,5",
    "kind": "pm",
    "min": 0,
    "max": 1000000000,
    "unit": "µg/m³ / μg/m³",
    "uses": "Optionale PM2,5-Massenkonzentration; keine Warnlogik",
    "optional_group": "air"
  },
  "pm10": {
    "label": "Feinstaub PM10",
    "kind": "pm",
    "min": 0,
    "max": 1000000000,
    "unit": "µg/m³ / μg/m³",
    "uses": "Optionale PM10-Massenkonzentration; keine Warnlogik",
    "optional_group": "air"
  },
  "surface_temperature": {
    "label": "Oberflächentemperatur (optional)",
    "kind": "temp",
    "min": -60,
    "max": 80,
    "unit": "°C / °F",
    "uses": "Zusätzlicher Risikokontext Blitzeis bei Sonnenaufgang, keine Pflichtquelle",
    "physical": false,
    "optional_group": "surface"
  },
  "surface_moisture": {
    "label": "Oberflächen-/Straßennässe (optional)",
    "kind": "binary",
    "unit": "on / off",
    "uses": "Tatsächlich gemessene Oberflächennässe, keine geschätzte Bodenfeuchte",
    "physical": false,
    "optional_group": "surface"
  }
};
export const PARAMETER_SPECS={
"rh":{"label":"Nebel Mindestfeuchte (%)","default":95,"min":85,"max":100,"step":1,"help":"Mindestfeuchte für möglichen Nebel; zusätzlich Taupunktabstand, Wind und anhaltende Bedingungen erforderlich."},
"td":{"label":"Nebel Taupunktabstand (K)","default":1,"min":0.1,"max":4,"step":0.1,"help":"Maximaler Abstand zwischen Temperatur und Taupunkt für möglichen Nebel."},
"wind":{"label":"Nebel Windmaximum (km/h)","default":5,"min":1,"max":15,"step":1,"help":"Oberes Windmittel für möglichen Nebel; ohne Windquelle nicht bewertbar."},
"hold":{"label":"Nebel Mindestdauer (min)","default":10,"min":5,"max":30,"step":1,"help":"Zusammenhängende gültige Messreihe für möglichen Nebel, ohne Auffüllen von Lücken."},
"light_low":{"label":"Lichtindex bedeckt","default":0.25,"min":0.05,"max":0.6,"step":0.05,"help":"Unterer relativer Lichtindex als lokales Bewölkungsindiz; keine gemessene Wolkenbedeckung."},
"light_high":{"label":"Lichtindex sonnig","default":0.65,"min":0.4,"max":1.2,"step":0.05,"help":"Oberer relativer Lichtindex; mindestens 0,1 über der unteren Schwelle."},
"ice":{"label":"Glätterisiko · Lufttemperatur (°C)","default":2,"min":0,"max":5,"step":0.5,"help":"Lufttemperaturgrenze für Glätteindizien; misst keine Bodentemperatur."},
"rain_mod":{"label":"Mäßiger Niederschlag ab (mm/h)","default":2.5,"min":0.5,"max":8,"step":0.5,"help":"Untere Grenze für mäßigen aus Zählerdifferenzen abgeleiteten Niederschlag."},
"rain_high":{"label":"Starker Niederschlag ab (mm/h)","default":10,"min":3,"max":30,"step":1,"help":"Grenze für starken Niederschlag; mindestens 0,5 über mäßigem Niederschlag."},
"heat":{"label":"Hitze ab (°C)","default":30,"min":25,"max":40,"step":1,"help":"Hitzeindiz ab dieser Lufttemperatur, extreme Hitze ab weiteren 5 °C."},
"dark_enter":{"label":"Eintritt Dunkelheit (lx)","default":10,"min":0,"max":100,"step":1,"help":"Dunkelheit nach bestehender Bestätigung bei Sonne unter Horizont und UV ≤0,1."},
"dark_exit":{"label":"Austritt Dunkelheit (lx)","default":30,"min":10,"max":300,"step":1,"help":"Hysterese zum Verlassen der Dunkelheit; mindestens 5 lx über Eintritt."},
"stable":{"label":"Zustandsbestätigung (s)","default":180,"min":30,"max":600,"step":10,"help":"Bestätigung gewöhnlicher Zustände; bestehende sofortige Gefahrenprioritäten bleiben erhalten."},
"condense_hold":{"label":"Kondensation bestätigen (s)","default":180,"min":30,"max":600,"step":10,"help":"Bestätigungsdauer des Tau-Indizes; keine gemessene Oberflächenfeuchte."}
};
export const HELPER_SPECS={
"heartbeat_warn":{"label":"Heartbeat-Warnung (s)","default":120,"min":30,"max":1800,"step":10,"help":"Ab diesem Kommunikationsalter eingeschränkt; echte unveränderte Reports zählen."},
"heartbeat_offline":{"label":"Heartbeat Offline (s)","default":300,"min":60,"max":3600,"step":10,"help":"Vollständiger Kommunikationsausfall nach dieser Zeit; mindestens 10 s über Warnung."},
"pause":{"label":"AIE pausieren","default":false,"help":"Pausiert die Wetterinterpretation; Rohwerte und Historien werden nicht gelöscht."},
"effects_off":{"label":"AIE-Effektzuordnung aus","default":false,"help":"Stoppt nur die AIE-Effektzuordnung; der globale Effekt-Schalter bleibt maßgeblich."},
"sensitivity":{"label":"Empfindlichkeit","default":"Normal","help":"Gering, Normal oder Hoch: bestehende Profilwerte, individuelle Overrides bleiben erhalten."}
};
export const SOURCE_STATES={no_event:'Zugeordnet · derzeit keine Blitzdaten',ready:'Aktiv und verfügbar',disabled:'Bewusst deaktiviert',unconfigured:'Nicht eingerichtet',unavailable:'Vorübergehend nicht verfügbar',invalid:'Ungültiger Messwert',unit:'Nicht unterstützte Einheit',computed:'Berechnet'};
const OWN_SOURCES=["sensor.wetterstation_regenzaehler", "sensor.wetterstation_konfiguration", "sensor.wetterstation_konfiguration_quellen", "sensor.wetterstation_blitzkonfiguration", "sensor.wetterstation_blitzaktivitaet", "sensor.wetterstation_ws90_heartbeat", "sensor.wetterstation_aie_datenalter", "sensor.wetterstation_ws90_kommunikation", "sensor.wetterstation_aie_eingangswerte", "sensor.wetterstation_aie_parameter", "sensor.wetterstation_aie_kurzfenster", "sensor.wetterstation_aie_druckfenster", "sensor.wetterstation_aie_merkmale", "sensor.wetterstation_taupunktabstand", "sensor.wetterstation_feuchttemperatur", "sensor.wetterstation_niederschlagsintensitaet", "sensor.wetterstation_lichtindex", "sensor.wetterstation_luftdrucktrend", "sensor.wetterstation_temperaturtrend", "sensor.wetterstation_windmittel_10min", "sensor.wetterstation_nebelpotenzial", "sensor.wetterstation_kondensationspotenzial", "sensor.wetterstation_datenqualitaet", "sensor.wetterstation_aie_bewertung", "sensor.wetterstation_wetterzustand", "sensor.wetterstation_aie_bestaetigung", "binary_sensor.wetterstation_glaette_moeglich", "sensor.wetterstation_fahrbahnzustand", "sensor.wetterstation_fahrbahntemperatur", "sensor.wetterstation_glaette_prognose"];
const plain=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
export const entityId=v=>typeof v==='string'&&v.length<=255&&/^(sensor|binary_sensor|weather|sun)\.[a-z0-9_]+$/.test(v)&&!/^sensor\.wetterstation_(konfiguration|aie_|ws90_)/.test(v);
export function sourceStatus(source,spec,hass){
 if(source&&spec.physical&&OWN_SOURCES.includes(source.entity)&&['entity','auto'].includes(source.mode))return {status:'invalid'};
 if(!source||source.mode==='disabled')return {status:source?'disabled':'unconfigured'};
 const obj=hass?.states?.[source.entity],raw=obj?.state,u=obj?.attributes?.unit_of_measurement;
 if(source.mode==='calculated'||source.mode==='auto'&&(!obj||['unknown','unavailable',''].includes(raw)))return {status:'computed'};
 if(!source.entity)return {status:'unconfigured'};
 if(obj&&raw==='unknown'&&['distance','counter','angle'].includes(spec.kind)&&String(spec.label).startsWith('Blitz'))return {status:'no_event',raw,unit:u};
 if(!obj||['unknown','unavailable','none','None',''].includes(raw)||obj.attributes?.restored)return {status:'unavailable',raw,unit:u};
 const kind=spec.kind;let n=Number(raw),units={temp:['°C','°F'],wind:['km/h','m/s','mph','kn','kt','knots'],pressure:['hPa','mbar','Pa'],pct:['%'],rain:['mm'],rate:['mm/h'],lux:['lx'],uv:[undefined,null,'','UVI','UV index','UV-Index'],angle:['°','deg'],voltage:['V'],rssi:['dBm'],distance:['km','mi','m'],co:['ppm'],co2:['ppm'],voc:['ppm','ppb'],pm:['µg/m³','μg/m³']};
 if(kind==='binary')return {status:['on','off'].includes(raw)?'ready':'invalid',raw,unit:u};
 if(kind==='weather')return {status:obj.entity_id?.startsWith('weather.')||source.entity.startsWith('weather.')?'ready':'invalid',raw};
 if(kind==='moon')return {status:['new_moon','waxing_crescent','first_quarter','waxing_gibbous','full_moon','waning_gibbous','last_quarter','waning_crescent'].includes(raw)?'ready':'invalid',raw};
 if(kind==='sun'){n=Number(obj.attributes?.elevation);return {status:obj.attributes?.elevation!=null&&Number.isFinite(n)&&Math.abs(n)<=90?'ready':'invalid',raw,unit:'°'};}
 if(units[kind]&&!units[kind].includes(u))return {status:source.mode==='auto'&&spec.computed?'computed':'unit',raw,unit:u};
 if(kind==='temp'&&u==='°F')n=(n-32)*5/9;if(kind==='wind')n*=u==='m/s'?3.6:u==='mph'?1.609344:['kn','kt','knots'].includes(u)?1.852:1;if(kind==='pressure'&&u==='Pa')n/=100;if(kind==='distance')n*=u==='mi'?1.609344:u==='m'?0.001:1;
 return {status:Number.isFinite(n)&&raw.trim()!==''&&n>=spec.min&&n<=spec.max&&(kind!=='counter'||Number.isInteger(n))?'ready':'invalid',raw,unit:u,value:n};
}
export function normalizeConfiguration(value){
 if(!value||value.schema!==1||!value.sources)return value;
 const next=structuredClone(value);delete next.sources.solar_radiation;if(next.helpers)next.helpers.hide_sunrise_ice_possible??=false;for(const [k,s] of Object.entries(SOURCE_SPECS))if(s.optional_group&&!Object.hasOwn(next.sources,k))next.sources[k]={entity:'',mode:'disabled'};return next;
}
export function validateConfiguration(v){
 v=normalizeConfiguration(v);
 const errors=[];const err=t=>errors.push(t);
 if(!plain(v)||v.schema!==1||!plain(v.sources)||!plain(v.parameters)||!plain(v.helpers)||!plain(v.lightning))return ['Unbekanntes Konfigurationsformat (schema: 1 erforderlich).'];
 if(JSON.stringify(v).length>24000)err('Konfiguration größer als 24.000 Zeichen.');
 if(Object.keys(v).some(k=>!['schema','sources','parameters','helpers','lightning','effects','pro'].includes(k)))err('Unbekannter Konfigurationsabschnitt.');
 if(v.pro!==undefined&&(!plain(v.pro)||Object.keys(v.pro).some(k=>!['observation_radius_km','lightning_source','road_station_max_km','gauges_enabled'].includes(k))||v.pro.observation_radius_km!==undefined&&!(Number.isInteger(v.pro.observation_radius_km)&&v.pro.observation_radius_km>=10&&v.pro.observation_radius_km<=150)||v.pro.lightning_source!==undefined&&!['auto','local','router'].includes(v.pro.lightning_source)||v.pro.road_station_max_km!==undefined&&!(Number.isInteger(v.pro.road_station_max_km)&&v.pro.road_station_max_km>=5&&v.pro.road_station_max_km<=100)||v.pro.gauges_enabled!==undefined&&typeof v.pro.gauges_enabled!=='boolean'))err('Ungültige PRO-Einstellungen.');
 for(const [k,s] of Object.entries(v.sources)){const spec=SOURCE_SPECS[k];if(!spec||!plain(s)||Object.keys(s).some(k=>!['entity','mode','origin','method','profile_id','profile_version'].includes(k))||!['entity','disabled',...(spec.computed?['auto','calculated']:[])].includes(s.mode)||typeof s.entity!=='string'||s.entity!==''&&!entityId(s.entity))err('Ungültige Datenquelle: '+k);}
 for(const [k,s] of Object.entries(v.sources))if(s?.origin!==undefined&&!['auto','manual','calculated','disabled','unassigned','legacy_unknown'].includes(s.origin)||['method','profile_id','profile_version'].some(f=>s?.[f]!==undefined&&(typeof s[f]!=='string'||s[f].length>160)))err('Ungültige Zuordnungsherkunft: '+k);
 for(const [k,s] of Object.entries(v.sources))if(SOURCE_SPECS[k]?.physical&&['entity','auto'].includes(s?.mode)&&OWN_SOURCES.includes(s?.entity))err('Abgeleiteter WSP-Sensor ist keine physische Quelle: '+k);
 for(const k of Object.keys(SOURCE_SPECS))if(!v.sources[k])err('Datenquelle fehlt: '+k);
 for(const [k,n] of Object.entries(v.parameters)){const s=PARAMETER_SPECS[k];if(!s||typeof n!=='number'||!Number.isFinite(n)||n<s.min||n>s.max)err('Parameter außerhalb des Bereichs: '+k);}
 for(const [k,n] of Object.entries(v.helpers)){const s=HELPER_SPECS[k];if(k.startsWith('hide_')){if(!/^hide_[a-z_]+$/.test(k)||typeof n!=='boolean')err('Ungültiger Zustandsschalter.');}else if(!s)err('Unbekannter Helfer: '+k);else if(s.min!=null){if(typeof n!=='number'||!Number.isFinite(n)||n<s.min||n>s.max)err('Ungültiger Helfer: '+k);}else if(k==='sensitivity'?!['Gering','Normal','Hoch'].includes(n):typeof n!=='boolean')err('Ungültiger Helfer: '+k);}
 const profile=['Gering','Normal','Hoch'].indexOf(v.helpers.sensitivity||'Normal');
 const p=k=>v.parameters[k]??(k==='light_low'?[.2,.25,.3][profile]:k==='light_high'?[.8,.65,.55][profile]:PARAMETER_SPECS[k].default),h=k=>v.helpers[k]??HELPER_SPECS[k].default;
 if(p('light_high')<p('light_low')+.1-1e-8||p('rain_high')<p('rain_mod')+.5||p('dark_exit')<p('dark_enter')+5||h('heartbeat_offline')<h('heartbeat_warn')+10)err('Obere Schwellen müssen den erforderlichen Abstand zur unteren Schwelle einhalten.');
 const l=v.lightning;if(Object.keys(l).some(k=>!['enabled','radius_km','timeout_minutes'].includes(k))||typeof l.enabled!=='boolean'||typeof l.radius_km!=='number'||!(l.radius_km>0&&l.radius_km<=1000)||typeof l.timeout_minutes!=='number'||!(l.timeout_minutes>=1&&l.timeout_minutes<=180))err('Ungültige Gewitterparameter.');
 if(l.enabled&&['lightning_distance','lightning_counter'].some(k=>!v.sources[k]?.entity||v.sources[k]?.mode!=='entity'))err('Gewittererkennung benötigt aktive Entfernung und Zähler.');
 if(v.effects!==undefined&&(!plain(v.effects)||JSON.stringify(v.effects).length>255||Object.entries(v.effects).some(([k,x])=>!['fog','dew','rain','snow','frost'].includes(k)||!['auto','clear','rain','snow','fog','dew','frost'].includes(x))))err('Ungültige Effektzuordnung.');
 return errors;
}
export function configurationState(hass){const s=hass?.states?.[CONFIG_ENTITY];return {available:!!s&&s.state!=='unavailable',revision:Number(s?.state)||0,config:normalizeConfiguration(s?.attributes?.config),backup:normalizeConfiguration(s?.attributes?.backup),legacy:s?.attributes?.legacy||{},error:s?.attributes?.error,request:s?.attributes?.request};}
/* DWD-005: PRO-Einstellungen aus den nativen Optionen; Standard 30 km / automatisch. */
export function proSettings(hass){const p=configurationState(hass).config?.pro;const r=Number.isInteger(p?.observation_radius_km)&&p.observation_radius_km>=10&&p.observation_radius_km<=150?p.observation_radius_km:30;const rs=Number.isInteger(p?.road_station_max_km)&&p.road_station_max_km>=5&&p.road_station_max_km<=100?p.road_station_max_km:30;return {radius:r,lightningSource:['auto','local','router'].includes(p?.lightning_source)?p.lightning_source:'auto',roadStationMaxKm:rs,gaugesEnabled:p?.gauges_enabled===true};}
export function dewSourceEntity(hass,fallback){const s=configurationState(hass).config?.sources?.dew_point;if(!s||s.mode==='disabled')return fallback;if(s.mode==='calculated')return 'sensor.wsp_configuration_dew_point';if(s.mode==='auto'&&sourceStatus({...s,mode:'entity'},SOURCE_SPECS.dew_point,hass).status!=='ready')return 'sensor.wsp_configuration_dew_point';return s.entity;}
export function initialConfiguration(card){
 const s=configurationState(card._rawHass||card._hass);if(s.config?.schema===1)return normalizeConfiguration(s.config);
 const legacy=s.legacy,cardIds=(card._yamlConfig||card._config)?.entities||{},ids={...cardIds,...legacy.sources};
 for(const [k,id] of Object.entries(cardIds))if(!(card._rawHass||card._hass)?.states?.[ids[k]]&&(card._rawHass||card._hass)?.states?.[id])ids[k]=id;
 const val=(id,f)=>{const x=(card._rawHass||card._hass)?.states?.[id]?.state;return x&&x!=='unknown'&&x!=='unavailable'?x:f;};
 const sources=Object.fromEntries(Object.keys(SOURCE_SPECS).map(k=>[k,{entity:ids[k]||(k==='sun'?'sun.sun':k==='moon'?'sensor.moon_phase':''),mode:ids[k]||k==='sun'?'entity':k==='moon'?'auto':'disabled'}]));
 const helpers=Object.fromEntries(Object.entries(HELPER_SPECS).map(([k,s])=>[k,k==='sensitivity'?val('input_select.wsp_aie_sensitivity',s.default):s.min!=null?Number(val('input_number.wsp_'+k,s.default)):val('input_boolean.wsp_aie_'+k,'off')==='on']));
 for(const [id,obj] of Object.entries((card._rawHass||card._hass)?.states||{}))if(id.startsWith('input_boolean.wsp_aie_hide_'))helpers[id.slice('input_boolean.wsp_aie_'.length)]=obj.state==='on';
 const parameters=(()=>{try{return JSON.parse(val('input_text.wsp_aie_parameters','{}'));}catch{return {};}})();
 const effects=(()=>{try{const x=JSON.parse(val('input_text.wsp_aie_effects','{}'));return plain(x)?x:{};}catch{return {};}})();
 return {schema:1,sources,helpers,parameters,effects,lightning:{enabled:legacy.lightning?.enabled===true,radius_km:legacy.lightning?.radius_km||10,timeout_minutes:legacy.lightning?.timeout_minutes||30}};
}
export function effectiveCardConfig(base,hass){const v=configurationState(hass).config;const entities={...base.entities};delete entities.solar_radiation;if(v?.schema!==1)return {...base,entities};for(const [k,s] of Object.entries(v.sources)){if(SOURCE_SPECS[k]?.optional_group||['sun','moon','lightning_distance','lightning_counter','lightning_azimuth'].includes(k))continue;entities[k]=s.mode==='disabled'?'':s.entity;if(k==='dew_point'&&(s.mode==='calculated'||s.mode==='auto'&&sourceStatus(s,SOURCE_SPECS[k],hass).status!=='ready'))entities[k]='sensor.wsp_configuration_dew_point';}if(hass?.states?.[CONFIG_ENTITY]?.attributes?.backend==='native'&&v.sources.rain.mode!=='disabled'&&(!entities.rain_total||entities.rain_total==='sensor.wetterstation_regenzaehler'))entities.rain_total='sensor.wetterstation_regenzaehler';const moon=v.sources.moon;const astro={...(typeof base.astronomy==='object'?base.astronomy:{}),moon_entity:moon?.entity,calculated:moon?.mode==='auto'||moon?.mode==='calculated',moon_integration:moon?.mode==='auto'||moon?.mode==='entity'};/* V3.5.1: the native role 'rain' is by definition the cumulative counter (WS90/BTHome reports it as measurement);
   short-period rain history is drawn from that physical sensor, not from WSP's own counter, which has gaps while
   the integration is not running. An explicit YAML rain_mode still wins. */
const rainMode=base.rain_mode||(hass?.states?.[CONFIG_ENTITY]?.attributes?.backend==='native'&&v.sources.rain?.mode==='entity'&&v.sources.rain.entity?'cumulative':undefined);
return {...base,entities,...(rainMode?{rain_mode:rainMode}:{}),astronomy:base.astronomy===false?false:astro};}
export function helperOverlay(hass){const v=configurationState(hass).config;if(v?.schema!==1)return hass;const states={...hass.states};for(const [k,n] of Object.entries(v.helpers)){const id=k==='sensitivity'?'input_select.wsp_aie_sensitivity':['heartbeat_warn','heartbeat_offline'].includes(k)?'input_number.wsp_'+k:'input_boolean.wsp_aie_'+k;states[id]={...states[id],state:typeof n==='boolean'?n?'on':'off':String(n)};}for(const [key,value] of [['parameters',v.parameters],['effects',v.effects]])if(value)states['input_text.wsp_aie_'+key]={...states['input_text.wsp_aie_'+key],state:JSON.stringify(value)};const value=hass.states?.['sensor.wetterstation_aie_eingangswerte']?.attributes?.werte?.d;states['sensor.wsp_configuration_dew_point']={state:typeof value==='number'?String(value):'unknown',attributes:{unit_of_measurement:'°C',friendly_name:'Taupunkt (berechnet)'},last_updated:hass.states?.['sensor.wetterstation_aie_eingangswerte']?.last_updated};return {...hass,states};}
