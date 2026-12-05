"""On-demand HA registry inspection; recommendations never mutate configuration."""
from __future__ import annotations
import re
from homeassistant.helpers import device_registry as dr,entity_registry as er
from .model import SOURCES,ENTITIES,UNITS

EXTERNAL={'sun','moon','weather','lightning_distance','lightning_counter','lightning_azimuth'}

def score(role,entry,state):
    domain=entry.entity_id.split('.')[0];attrs=state.attributes if state else {}
    unit=attrs.get('unit_of_measurement');dc=attrs.get('device_class') or getattr(entry,'device_class',None) or getattr(entry,'original_device_class',None)
    sc=attrs.get('state_class');name=' '.join(str(x or '') for x in [entry.entity_id,getattr(entry,'name',None),getattr(entry,'original_name',None)]).lower()
    kind=SOURCES[role]['kind'];match=lambda pattern:bool(re.search(pattern,name))
    if domain not in {'sensor','binary_sensor','sun','weather'}:return 0,''
    if role=='sun':return (100,'HA-Sonnenentität') if domain=='sun' else (0,'')
    if role=='weather':return (80,'HA-Wetterentität') if domain=='weather' else (0,'')
    if role=='moon':return (90,'Mondphasen-Integration') if domain=='sensor' and match('moon.*phase|mond.*phase|moon_phase') else (0,'')
    if role=='rain_detected':return (90,'Binäres Regen-/Feuchtesignal') if domain=='binary_sensor' and match('rain|regen|wet|feuchte|moisture') else (0,'')
    if domain!='sensor' or kind in UNITS and unit not in UNITS[kind]:return 0,''
    if role in {'temperature','dew_point'}:
        dew=match('dew|taupunkt');return (100,'Taupunkt-Metadaten') if role=='dew_point' and dew else (90,'Temperaturklasse') if role=='temperature' and dc=='temperature' and not dew else (70,'Temperaturbezeichnung und Einheit') if role=='temperature' and match('temperat') and not dew else (0,'')
    if role=='humidity':return (90,'Feuchteklasse / Prozent') if dc=='humidity' or match('humidity|luftfeucht') else (0,'')
    if role=='battery':return (90,'Batterieklasse / Prozent') if dc=='battery' or match('battery|batterie') else (0,'')
    if role=='wind_speed':return (90,'Windgeschwindigkeit; keine Böe') if not match('gust|bö|boe') and (dc=='wind_speed' or match('wind|geschwindigkeit')) else (0,'')
    if role=='wind_gust':return (100,'Explizite Böenbezeichnung') if match('gust|bö|boe') else (0,'')
    if role=='wind_direction':return (95,'Windrichtungsklasse / Winkel') if dc=='wind_direction' else (90,'Windrichtung / Winkel') if match('direction|richtung|azimut|bearing') and match('wind') else (0,'')
    if role in {'rain','rain_total'}:return (95,'Kumulativer Niederschlag / total_increasing') if sc in {'total','total_increasing'} and (dc=='precipitation' or match('rain|regen|niederschlag')) and not match('rate|intens') else (0,'')
    if role=='rain_rate':return (90,'Niederschlagsintensität / mm pro Stunde')
    if role=='pressure':return (90,'Druckeinheit und Druckmetadaten') if dc in {'pressure','atmospheric_pressure'} or match('pressure|druck|barom') else (0,'')
    if role=='illuminance':return (95,'Beleuchtungsstärke in Lux')
    if role=='uv_index':return (95,'Expliziter UV-Index') if match('uv') else (0,'')
    if role=='solar_radiation':return (95,'Solarstrahlung in W/m²')
    if role=='voltage':
        if match('capacitor|kondens|condens'):return (100,'Explizite Kondensatorspannung')
        if match('battery|batterie|batt_'):return (0,'Batteriespannung ist kein Kondensatornachweis')
        return (80,'Allgemeine Spannung; Kondensatorzuordnung prüfen') if dc=='voltage' or match('voltage|spannung') else (0,'')
    if role=='signal_strength':return (95,'Signalstärke in dBm')
    if role.startswith('lightning_'):
        if not match('lightning|blitz'):return 0,''
        if role=='lightning_distance':return (95,'Blitzentfernung') if match('distance|entfern') else (0,'')
        if role=='lightning_azimuth':return (95,'Blitzazimut') if match('azimuth|azimut|richtung') else (0,'')
        return (95,'Expliziter Blitzzähler') if match('counter|count|z.hler') else (0,'')
    return 0,''

def inspect(hass,entry,device_id=None,*,replace=False):
    registry=er.async_get(hass);devices=dr.async_get(hass)
    if device_id and devices.async_get(device_id) is None:raise ValueError('Gerät ist nicht mehr vorhanden.')
    owned={x.entity_id for x in registry.entities.values() if x.config_entry_id==entry.entry_id}|set(ENTITIES)
    rows=[x for x in registry.entities.values() if x.entity_id not in owned and x.disabled_by is None]
    current=entry.options.get('configuration',{}).get('sources',{});suggestions={}
    for role in SOURCES:
        hits=[]
        for item in rows:
            if role not in EXTERNAL and (not device_id or item.device_id!=device_id):continue
            state=hass.states.get(item.entity_id);rank,reason=score(role,item,state)
            if rank:hits.append((rank,item.entity_id,reason,state))
        hits.sort(key=lambda x:(-x[0],x[1]));top=[x for x in hits if x[0]==hits[0][0]] if hits else []
        previous=current.get(role,{})
        selected=previous if previous.get('entity') and not replace else {'entity':top[0][1],'mode':'entity'} if len(top)==1 else {'entity':'','mode':'calculated' if role in {'sun','moon'} else 'auto' if role=='dew_point' else 'disabled'}
        value=top[0][3] if len(top)==1 else None
        suggestions[role]={'source':dict(selected),'confidence':'manual_preserved' if previous.get('entity') and not replace else 'unique' if len(top)==1 else 'ambiguous' if top else 'none','reason':'Bestehende Zuordnung bleibt vorrangig' if previous.get('entity') and not replace else top[0][2] if len(top)==1 else 'Mehrere gleichwertige Treffer; manuell auswählen' if top else 'Keine eindeutige Quelle; manuell oder berechnet/deaktiviert','candidates':[x[1] for x in hits],'value':value.state if value else None,'unit':value.attributes.get('unit_of_measurement') if value else None,'status':'unavailable' if value and value.state in ['unknown','unavailable'] else 'available' if value else 'unconfigured'}
    available_devices=[{'id':d.id,'name':d.name_by_user or d.name or 'HA-Gerät','manufacturer':d.manufacturer,'model':d.model} for d in devices.devices if any(x.device_id==d.id for x in rows)]
    return {'devices':available_devices,'device_id':device_id,'suggestions':suggestions}
