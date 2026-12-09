"""On-demand HA registry inspection; recommendations never mutate configuration."""
from __future__ import annotations
import re
import unicodedata
from types import SimpleNamespace
from homeassistant.helpers import device_registry as dr,entity_registry as er,area_registry as ar
from .model import SOURCES,ENTITIES,UNITS,source_identity
from .device_profiles import identify,profile_score

EXTERNAL={'sun','moon','weather','lightning_distance','lightning_counter','lightning_azimuth'}
TECHNICAL_ROLES={'temperature','humidity','indoor_temperature','indoor_humidity','indoor_dew_point'}
COUNTER_UNITS={None,'','count','strikes','\u21af'}
LIGHTNING_ROLES=('lightning_distance','lightning_counter','lightning_azimuth')
STATION_ROLES={'temperature','humidity','wind_speed','wind_gust','wind_direction','rain','pressure','illuminance','uv_index'}
# WSP-PROD-008: technical or statistical temperature/humidity readings are no room/outdoor measurement.
TECHNICAL_PLATFORMS={'statistics','derivative','min_max','trend','filter','integration','utility_meter','history_stats','threshold','compensation'}
TECHNICAL_WORDS=r'device.?temperat|ger(ä|ae)tetemperat|chip|cpu|soc\b|board|intern(e|al).?temperat|core.?temp|trend|delta|(ä|ae)nderung|change|minimum|maximum|\bmin\b|\bmax\b|mittelwert|average|\bmean\b|statisti|gradient|rate.of'
# Weather/air-quality services deliver regional data, never a local indoor measurement.
SERVICE_PLATFORMS={'tomorrowio','openweathermap','waqi','airvisual','airvisual_pro','met','met_eireann','accuweather','google_air_quality','open_meteo','pirate_weather','weatherbit','dwd_weather_warnings','nws','buienradar','smhi','ipma','aemet','environment_canada','airly','airnow','gios','luftdaten','sensor_community','nam','nina','iqvia'}

def technical(entry,state):
    attrs=state.attributes if state else {}
    name=' '.join(str(x or '') for x in [entry.entity_id,getattr(entry,'name',None),getattr(entry,'original_name',None),attrs.get('friendly_name')]).lower().replace('_',' ')
    category=str(getattr(entry,'entity_category',None) or '').split('.')[-1].lower()
    return category=='diagnostic' or getattr(entry,'translation_key',None) in {'device_temperature','internal_temperature','cpu_temperature'} or getattr(entry,'platform',None) in TECHNICAL_PLATFORMS or bool(re.search(TECHNICAL_WORDS,name))

def score(role,entry,state,*,inside=False):
    attrs=state.attributes if state else {}
    name=' '.join(str(x or '') for x in [entry.entity_id,getattr(entry,'name',None),getattr(entry,'original_name',None),attrs.get('friendly_name')]).lower()
    indoor=bool(re.search(r'indoor|innen|wohn|zimmer|bedroom|living.room|office',name))
    outdoor=bool(re.search(r'outdoor|außen|aussen|outside|exterior',name))
    if role in {'surface_temperature','surface_moisture'}:
        if not re.search(r'surface|oberfl|road|strasse|straße|pavement',name):return 0,''
        if role=='surface_temperature':return score('temperature',entry,state,inside=True)
        return (90,'Explizite binäre Oberflächennässe') if entry.entity_id.startswith('binary_sensor.') and attrs.get('device_class')=='moisture' else (0,'')
    if role.startswith('indoor_'):
        if outdoor:return 0,''
        rank,reason=score(role.removeprefix('indoor_'),entry,state,inside=True)
        if rank and technical(entry,state):return 25,'Technische oder statistische Messung (z. B. Gerätetemperatur, Trend, Min/Max) · keine Raummessung; nur bewusst manuell'
        return (rank,reason+' · Innenraumindiz') if indoor and rank else (min(rank,60),reason+' · Innenraumzugehörigkeit manuell prüfen') if rank else (0,'')
    if not inside and role in {'temperature','humidity','dew_point'} and indoor:return 0,''
    if not inside and role in {'temperature','humidity'} and technical(entry,state):
        rank,reason=_score(role,entry,state)
        return (25,'Technische oder statistische Messung · keine Außenmessung; nur bewusst manuell') if rank else (0,'')
    if SOURCES[role].get('optional_group')=='air':
        dc=attrs.get('device_class') or getattr(entry,'device_class',None) or getattr(entry,'original_device_class',None)
        unit=attrs.get('unit_of_measurement',getattr(entry,'unit_of_measurement',None))
        expected={'co':'carbon_monoxide','co2':'carbon_dioxide','voc':'volatile_organic_compounds_parts','pm25':'pm25','pm10':'pm10'}[role]
        if entry.entity_id.split('.')[0]!='sensor' or unit not in UNITS[SOURCES[role]['kind']] or dc and dc!=expected:return 0,''
        words={'co':r'\bco\b|carbon.monoxide|kohlenmonoxid','co2':r'co2|co₂|carbon.dioxide|kohlendioxid','voc':r'voc|volatile|flüchtig','pm25':r'pm.?2[.,_]?5','pm10':r'pm.?10'}[role]
        if role=='co' and re.search(r'co2|co₂|dioxide|dioxid',name):return 0,''
        if role=='voc' and re.search(r'index|iaq|mass',name):return 0,''
        rank,reason=(95,'Eindeutige Geräteklasse und Konzentrationseinheit') if dc==expected else (60,'Konzentrationseinheit und Bezeichnung; Messgröße prüfen') if re.search(words,name.replace('_',' ')) else (0,'')
        # WSP-PROD-008: regional service data is never a local measurement
        if rank and getattr(entry,'platform',None) in SERVICE_PLATFORMS:return 50,'Externer Wetter-/Luftdienst · regionale Daten, keine lokale Messung'
        return rank,reason
    attrs=state.attributes if state else {}
    dc=attrs.get('device_class') or getattr(entry,'device_class',None) or getattr(entry,'original_device_class',None)
    classes={'temperature':{'temperature'},'dew_point':{'temperature'},'humidity':{'humidity'},'battery':{'battery'},'wind_speed':{'wind_speed','speed'},'wind_gust':{'wind_speed','speed'},'wind_direction':{'wind_direction'},'rain':{'precipitation'},'rain_total':{'precipitation'},'rain_rate':{'precipitation_intensity'},'pressure':{'pressure','atmospheric_pressure'},'illuminance':{'illuminance'},'voltage':{'voltage'},'signal_strength':{'signal_strength'},'lightning_distance':{'distance'},'rain_detected':{'moisture'}}
    if dc and role in classes and dc not in classes[role]:return 0,''
    inferred=attrs.get('unit_of_measurement',getattr(entry,'unit_of_measurement',None)) is None and dc and role in classes and SOURCES[role]['kind'] in UNITS
    if inferred:
        state=SimpleNamespace(attributes={**attrs,'unit_of_measurement':UNITS[SOURCES[role]['kind']][0]},state=state.state if state else 'unavailable')
    rank,reason=_score(role,entry,state)
    return (min(rank,60),reason+'; Einheit derzeit nicht verfügbar, prüfen') if rank and inferred else (rank,reason)

def _score(role,entry,state):
    domain=entry.entity_id.split('.')[0];attrs=state.attributes if state else {}
    unit=attrs.get('unit_of_measurement',getattr(entry,'unit_of_measurement',None));dc=attrs.get('device_class') or getattr(entry,'device_class',None) or getattr(entry,'original_device_class',None)
    sc=attrs.get('state_class') or (getattr(entry,'capabilities',None) or {}).get('state_class');name=' '.join(str(x or '') for x in [entry.entity_id,getattr(entry,'name',None),getattr(entry,'original_name',None),attrs.get('friendly_name')]).lower()
    kind=SOURCES[role]['kind'];match=lambda pattern:bool(re.search(pattern,name))
    tokens=set(re.findall(r'[^\W_]+',name,re.UNICODE));translation=getattr(entry,'translation_key',None)
    wind=bool(tokens & {'wind','windgeschwindigkeit','windrichtung','windböen','windböe','windboeen','windboen','windboe','windspeed','windgust'})
    gust=bool(tokens & {'gust','gusts','böe','böen','boe','boen','boeen','windböe','windböen','windboe','windboen','windboeen','windgust'})
    if domain not in {'sensor','binary_sensor','sun','weather'}:return 0,''
    if role=='sun':return (100,'HA-Sonnenentität') if domain=='sun' else (0,'')
    if role=='weather':return (80,'HA-Wetterentität') if domain=='weather' else (0,'')
    if role=='moon':return (90,'Mondphasen-Integration') if domain=='sensor' and match('moon.*phase|mond.*phase|moon_phase') else (0,'')
    if role=='rain_detected':return (90,'Binäres Regen-/Feuchtesignal') if domain=='binary_sensor' and match('rain|regen|wet|feuchte|moisture') else (0,'')
    if domain!='sensor' or kind in UNITS and unit not in UNITS[kind]:return 0,''
    if role in {'temperature','dew_point'}:
        dew=match('dew|taupunkt');wet=match('wet.?bulb|feucht.?temperatur');return (100,'Taupunkt-Metadaten') if role=='dew_point' and dew and not wet else (90,'Temperaturklasse') if role=='temperature' and dc=='temperature' and not dew and not wet else (70,'Temperaturbezeichnung und Einheit') if role=='temperature' and match('temperat') and not dew and not wet else (0,'')
    if role=='humidity':return (90,'Feuchteklasse / Prozent') if dc not in {'battery','moisture'} and not match('battery|batterie|soil|boden') and (dc=='humidity' or match('humidity|luftfeucht')) else (0,'')
    if role=='battery':return (90,'Batterieklasse / Prozent') if dc!='humidity' and (dc=='battery' or match('battery|batterie')) else (0,'')
    if role=='wind_speed':return (90,'Windgeschwindigkeit; keine Böe') if not gust and (dc=='wind_speed' or wind) and not tokens & {'solar','download','upload'} else (60,'Generischer Geschwindigkeitssensor; Windzuordnung prüfen') if not gust and (dc=='speed' or bool(tokens & {'speed','geschwindigkeit'})) and not tokens & {'solar','download','upload'} else (0,'')
    if role=='wind_gust':return (0,'') if tokens & {'solar','download','upload'} else (100,'Explizite Böenbezeichnung') if gust else (60,'Generischer Geschwindigkeitssensor; Böenzuordnung prüfen') if dc in {'wind_speed','speed'} or wind or bool(tokens & {'speed','geschwindigkeit'}) else (0,'')
    if role=='wind_direction':return (95,'Windrichtungsklasse / Winkel') if dc=='wind_direction' else (90,'Windrichtung / Winkel') if wind and match('direction|richtung|azimut|bearing') else (60,'Richtung / Winkel; Windbezug bestätigen') if translation=='direction' else (0,'')
    if role in {'rain','rain_total'}:
        if match('rate|intens') or not (dc=='precipitation' or match('rain|regen|niederschlag')):return 0,''
        if role=='rain_total' and sc!='total_increasing':return 0,''
        return (95,'Kumulativer Niederschlag / total_increasing') if sc in {'total','total_increasing'} else (60,'Niederschlag in mm ohne Zählerklasse; kumulativen Gerätewert prüfen') if sc in {None,'measurement'} and role=='rain' else (0,'')
    if role=='rain_rate':return (90,'Niederschlagsintensität / mm pro Stunde') if dc=='precipitation_intensity' or match('rain|regen|precip|niederschlag') else (0,'')
    if role=='pressure':return (90,'Druckeinheit und Druckmetadaten') if dc in {'pressure','atmospheric_pressure'} or match('pressure|druck|barom') else (0,'')
    if role=='illuminance':return (95,'Beleuchtungsstärke in Lux') if dc=='illuminance' or match('illumin|lux|hellig|beleucht') else (60,'Lux-Einheit; Beleuchtungsquelle prüfen')
    if role=='uv_index':return (95,'Expliziter UV-Index') if match('uv') else (0,'')
    if role=='voltage':
        if match('capacitor|kondens|condens'):return (100,'Explizite Kondensatorspannung')
        if match('battery|batterie|batt_'):return (0,'Batteriespannung ist kein Kondensatornachweis')
        return (80,'Allgemeine Spannung; Kondensatorzuordnung prüfen') if dc=='voltage' or match('voltage|spannung') else (0,'')
    if role=='signal_strength':return (95,'Signalstärke in dBm; Zugehörigkeit zur Station prüfen') if dc=='signal_strength' or match('rssi|signal|empfang') else (0,'')
    if role.startswith('lightning_'):
        if not match('lightning|blitz'):return 0,''
        if role=='lightning_distance':return (95,'Blitzentfernung') if match('distance|entfern') else (0,'')
        if role=='lightning_azimuth':return (95,'Blitzazimut') if match('azimuth|azimut|richtung') else (0,'')
        # WSP-PROD-005: Blitzortung (V1.9.0) reports its counter with the unit "↯" (U+21AF) and state_class
        # total_increasing. Accept exactly the known counter units; any other unit stays incompatible.
        return (95,'Expliziter Blitzzähler') if unit in COUNTER_UNITS and match('counter|count|z.hler') and sc in {None,'total','total_increasing','measurement'} else (0,'')
    return 0,''

def sort_key(name,identity=''):
    text=unicodedata.normalize('NFKD',name.casefold()).replace('ß','ss')
    text=''.join(c for c in text if not unicodedata.combining(c))
    return tuple((1,int(p)) if p.isdigit() else (0,p) for p in re.split(r'(\d+)',text)),identity

def inspect(hass,entry,device_id=None,*,replace=False):
    registry=er.async_get(hass);devices=dr.async_get(hass);areas=ar.async_get(hass)
    if device_id and devices.async_get(device_id) is None:raise ValueError('Gerät ist nicht mehr vorhanden.')
    own_unique={x['unique_id'] for x in ENTITIES.values()}
    owned={x.entity_id for x in registry.entities.values() if x.config_entry_id==entry.entry_id or getattr(x,'unique_id',None) in own_unique}|set(ENTITIES)
    rows=[x for x in registry.entities.values() if x.entity_id not in owned]
    all_rows=list(registry.entities.values())
    profiles={i:identify(devices.async_get(i),all_rows) for i in {x.device_id for x in rows if x.device_id}}
    station_devices=set()
    def ranked(role,item,state):
        result=profile_score(profiles.get(item.device_id),role,item,state)
        return result if result is not None else score(role,item,state)
    current=entry.options.get('configuration',{}).get('sources',{});suggestions={};candidates={};weather_devices=set();station_roles={}
    def metadata(item,state,rank,reason):
        device=devices.async_get(item.device_id) if item.device_id else None
        attrs=state.attributes if state else {}
        return {'id':item.entity_id,'name':item.name or attrs.get('friendly_name') or item.original_name or item.entity_id,'device_id':item.device_id,'config_entry_id':item.config_entry_id,'technical':rank<40 and role in TECHNICAL_ROLES,'service':item.platform in SERVICE_PLATFORMS,'device':(device.name_by_user or device.name) if device else '', 'manufacturer':device.manufacturer if device else '', 'model':device.model if device else '', 'integration':item.platform,'value':state.state if state else None,'unit':attrs.get('unit_of_measurement',getattr(item,'unit_of_measurement',None)),'status':'disabled' if item.disabled_by is not None else 'unavailable' if state is None or state.state in {'unknown','unavailable'} else 'available','rank':rank,'reason':reason,'possible':rank<80}
    for role in SOURCES:
        hits=[];all_hits=[]
        for item in rows:
            state=hass.states.get(item.entity_id);rank,reason=ranked(role,item,state)
            if rank:
                all_hits.append(metadata(item,state,rank,reason))
                if item.device_id and (rank>=80 and role in {'humidity','wind_speed','rain','pressure'} or rank>=60 and item.platform not in SERVICE_PLATFORMS):weather_devices.add(item.device_id)
                if rank>=80 and role in STATION_ROLES and item.device_id:station_roles.setdefault(item.device_id,set()).add(role)
                if item.disabled_by is None and rank>=80 and (role in EXTERNAL or device_id and item.device_id==device_id):hits.append((rank,item.entity_id,reason,state))
        candidates[role]=sorted(all_hits,key=lambda x:sort_key(x['name'],x['id']))
        hits.sort(key=lambda x:(-x[0],x[1]));top=[x for x in hits if x[0]==hits[0][0]] if hits else []
        previous=current.get(role,{})
        origin=previous.get('origin','legacy_unknown') if previous else 'unassigned'
        protected=bool(previous) and (origin in {'manual','legacy_unknown','disabled','calculated'} or (origin=='auto' and not replace and bool(previous.get('entity'))))
        # WSP-PROD-009: before V3.6.12 the indoor dew point could only be measured, so an empty default (not a deliberate
        # 'disabled' choice) is no reason to withhold the new calculation proposal. The draft still needs confirmation.
        if role=='indoor_dew_point' and not previous.get('entity') and previous.get('mode','disabled')=='disabled' and origin in {'unassigned','legacy_unknown'}:protected=False
        # WSP-PROD-009: the indoor dew point is calculated by WSP (backend) by default when nothing measures it
        proposal={'entity':'','mode':'calculated' if role in {'sun','moon'} else 'auto' if role in {'dew_point','indoor_dew_point'} else 'disabled','origin':'calculated' if role in {'sun','moon','dew_point','indoor_dew_point'} else 'unassigned'}
        if len(top)==1:
            proposal={'entity':top[0][1],'mode':'entity','origin':'auto','method':'profile' if top[0][0]==110 else 'metadata'}
            if top[0][0]==110:
                profile=profiles.get(registry.async_get(top[0][1]).device_id)
                proposal.update(profile_id=profile['id'],profile_version=str(profile['version']))
        selected=dict(previous) if protected else proposal
        reason='Bestehende Zuordnung bleibt vorrangig' if protected else top[0][2] if len(top)==1 else 'Mehrere gleichwertige Treffer; manuell auswählen' if top else 'Keine eindeutige Quelle; manuell oder berechnet/deaktiviert'
        correction=proposal if protected and len(top)==1 and source_identity(previous)!=source_identity(proposal) else None
        value=top[0][3] if len(top)==1 else None
        suggestions[role]={'source':selected,'confidence':'manual_preserved' if protected else 'unique' if len(top)==1 else 'ambiguous' if top else 'none','reason':reason,'candidates':[x[1] for x in hits],'value':value.state if value else None,'unit':value.attributes.get('unit_of_measurement') if value else None,'status':'unavailable' if value and value.state in ['unknown','unavailable'] else 'available' if value else 'unconfigured'}
        if role in {'rain_total','rain_rate'} and not selected.get('entity') and not top:
            suggestions[role]['derived_from']='rain'
            suggestions[role]['reason']='Internes WSP-Ergebnis aus kumulativem Niederschlag; keine externe Quelle erforderlich.'
        if correction:
            suggestions[role]['correction_proposal']={'source':correction,'reason':top[0][2],'requires_confirmation':True}

    station_devices.update(d for d,r in station_roles.items() if len(r)>=4 and r&{'wind_speed','wind_gust','wind_direction','rain'})
    # WSP-PROD-002: recognised weather stations first, then other suitable devices (single sensors); everything else
    # only on the explicit "all HA devices" choice. Phones (mobile_app) are never treated as a weather source by default.
    platforms={}
    for x in rows:
        if x.device_id:platforms.setdefault(x.device_id,{}).setdefault(x.platform,0);platforms.setdefault(x.device_id,{})[x.platform]+=1
    def category(d):
        if d.id in station_devices or profiles.get(d.id):return 'station'
        if d.id in weather_devices and 'mobile_app' not in platforms.get(d.id,{}):return 'suitable'
        return 'other'
    available_devices=[{'id':d.id,'name':d.name_by_user or d.name or 'HA-Gerät','manufacturer':d.manufacturer,'model':d.model,'area':d.area_id or '','integration':max(platforms.get(d.id,{'':1}).items(),key=lambda x:x[1])[0],'category':category(d),'weather':category(d)!='other'} for d in devices.devices if any(x.device_id==d.id for x in rows)]
    for d in available_devices:
        area=areas.async_get_area(d['area']) if d['area'] else None
        d['area']=area.name if area else ''
    available_devices.sort(key=lambda d:({'station':0,'suitable':1}.get(d['category'],2),sort_key(d['name'],d['id'])))
    return {'devices':available_devices,'device_id':device_id,'suggestions':suggestions,'candidates':candidates,'lightning_groups':lightning_groups(hass,candidates)}

def lightning_groups(hass,candidates):
    """WSP-PROD-006: group the three lightning roles by their real HA config entry (fallback: device), never by name."""
    groups={}
    for role in LIGHTNING_ROLES:
        for item in candidates.get(role,[]):
            key=item.get('config_entry_id') or item.get('device_id')
            if not key or item['rank']<80:continue
            group=groups.setdefault(key,{'id':key,'roles':{},'status':{},'ambiguous':[]})
            if role in group['roles'] and group['roles'][role]!=item['id']:group['ambiguous'].append(role);continue
            group['roles'][role]=item['id'];group['status'][role]=item['status']
            if not group.get('device'):group['device']=item.get('device') or ''
    out=[]
    for key,group in groups.items():
        entry=hass.config_entries.async_get_entry(key) if group['roles'] else None
        group['title']=(entry.title if entry else '') or group.get('device') or 'Blitzquelle'
        group['integration']=entry.domain if entry else ''
        for role in set(group['ambiguous']):group['roles'].pop(role,None)
        group['complete']=all(r in group['roles'] for r in ('lightning_distance','lightning_counter'))
        group['missing']=[r for r in LIGHTNING_ROLES if r not in group['roles']]
        if len(group['roles'])>=1:out.append(group)
    return sorted(out,key=lambda g:(not g['complete'],sort_key(g['title'],g['id'])))

def validate_assignments(hass,entry,candidate):
    """Validate changed inputs only. Preserve existing mappings if metadata disappears."""
    registry=er.async_get(hass);previous=entry.options['configuration']['sources']
    for role,source in candidate['sources'].items():
        if source_identity(source)==source_identity(previous[role]) or source['mode'] not in {'entity','auto'} or not source['entity']:continue
        item=registry.async_get(source['entity'])
        rank=0
        if item is not None and item.disabled_by is None:
            state=hass.states.get(source['entity'])
            profile=identify(dr.async_get(hass).async_get(item.device_id),list(registry.entities.values())) if item.device_id else None
            ranked=profile_score(profile,role,item,state)
            rank=(ranked if ranked is not None else score(role,item,state))[0]
        if item is None or item.config_entry_id==entry.entry_id or source['entity'] in ENTITIES or getattr(item,'unique_id',None) in {x['unique_id'] for x in ENTITIES.values()} or not rank:
            raise ValueError('Keine kompatible externe Quelle für '+SOURCES[role]['label']+'. Bestehende Zuordnung bleibt unverändert.')
