"""One native configuration contract, copied from the existing 2.4 data model."""
from __future__ import annotations
from copy import deepcopy
import json
import math
from pathlib import Path
import re

CATALOG = json.loads((Path(__file__).parent / 'catalog.json').read_text(encoding='utf-8'))
SOURCES = CATALOG['source_specs']
PARAMETERS = CATALOG['parameter_specs']
HELPERS = CATALOG['helper_specs']
ENTITIES = CATALOG['entities']
HIDES = ('sunrise_ice_possible thunderstorm fog_possible mist_possible dew_possible wet_unknown drizzle_possible light_rain moderate_rain heavy_rain precip_recent snow_possible sleet_possible freezing_rain_possible frost hoarfrost_possible ice cold heat extreme_heat severe_frost windy stormy storm storm_gust calm night twilight sunny_possible overcast_possible partly_cloudy_possible low_sun dark summer_day muggy gusty uv_high').split()
UNITS = {'temp':['°C','°F'],'wind':['km/h','m/s','mph','kn','kt','knots'],'pressure':['hPa','mbar','Pa'],'pct':['%'],'rain':['mm'],'rate':['mm/h'],'lux':['lx'],'uv':[None,'','UVI','UV index','UV-Index'],'angle':['°','deg'],'voltage':['V'],'rssi':['dBm'],'distance':['km','mi','m'],'co':['ppm'],'co2':['ppm'],'voc':['ppm','ppb'],'pm':['µg/m³','μg/m³']}

def number(value):
    return type(value) in (int,float) and math.isfinite(value)

def numeric(value):
    try:
        value = float(value) if type(value) is not bool else math.nan
        return value if math.isfinite(value) else None
    except (ValueError,TypeError):
        return None

ORIGINS = {'auto','manual','calculated','disabled','unassigned','legacy_unknown'}
SOURCE_METADATA = {'origin','method','profile_id','profile_version'}

def source_identity(source):
    return {k:source.get(k) for k in ('entity','mode')}

def with_origins(configuration, *, fresh=False):
    """Add native metadata without changing any source identity or mode."""
    value=expand_configuration(configuration)
    for source in value['sources'].values():
        if 'origin' not in source:
            source['origin']=('calculated' if source['mode']=='calculated' else 'unassigned') if fresh and not source['entity'] else 'legacy_unknown'
    return value

def reconcile_origins(candidate, previous):
    for role,source in candidate['sources'].items():
        old=previous['sources'].get(role,{})
        if source_identity(source)==source_identity(old):
            if 'origin' not in source:
                source.update({k:v for k,v in old.items() if k in SOURCE_METADATA})
            source.setdefault('origin','legacy_unknown')
        elif source.get('origin') not in {'auto','manual','disabled','calculated','unassigned'} or (source.get('origin')==old.get('origin') and all(source.get(k)==old.get(k) for k in SOURCE_METADATA)):
            for key in SOURCE_METADATA:source.pop(key,None)
            source['origin']='disabled' if source['mode']=='disabled' else 'calculated' if source['mode']=='calculated' else 'manual'
    return candidate

def defaults():
    sources = {k:{'entity':'','mode':'disabled'} for k in SOURCES}
    sources['sun'] = {'entity':'sun.sun','mode':'calculated'}
    sources['moon'] = {'entity':'','mode':'calculated'}
    sources['dew_point'] = {'entity':'','mode':'auto'}
    return {'schema':1,'sources':sources,'parameters':{},'helpers':{**{k:v['default'] for k,v in HELPERS.items()},**{'hide_'+k:False for k in HIDES}},'effects':{},'lightning':{'enabled':False,'radius_km':10,'timeout_minutes':30},'pro':dict(PRO_DEFAULT)}

# DWD-005/006 (PRO-Modus): Beobachtungsraum und Blitzquelle. Optionaler Abschnitt; ältere Stände ohne ihn bleiben gültig.
PRO_DEFAULT={'observation_radius_km':30,'lightning_source':'auto','road_station_max_km':30,'gauges_enabled':False}
ROAD_STATION_RANGE=(5,100)
LIGHTNING_SOURCES=('auto','local','router')

def expand_configuration(value):
    value=deepcopy(value)
    if isinstance(value,dict) and value.get('schema')==1 and isinstance(value.get('sources'),dict):
        # Retired source: preserve all other configuration and HA registry/history.
        value['sources'].pop('solar_radiation',None)
        if isinstance(value.get('helpers'),dict):value['helpers'].setdefault('hide_sunrise_ice_possible',False)
        for key,spec in SOURCES.items():
            if spec.get('optional_group'):value['sources'].setdefault(key,{'entity':'','mode':'disabled'})
    return value

def validate(value, own_entities=()):
    value=expand_configuration(value)
    if type(value) is not dict or type(value.get('schema')) is not int or value.get('schema') != 1 or any(type(value.get(k)) is not dict for k in ('sources','parameters','helpers','lightning')):
        raise ValueError('Konfigurationsformat schema 1 erforderlich.')
    try:
        size = len(json.dumps(value,ensure_ascii=False,allow_nan=False))
    except (ValueError,TypeError):
        raise ValueError('Ungültige Konfigurationsdaten.') from None
    if size>24000 or set(value)-{'schema','sources','parameters','helpers','lightning','effects','pro'}:
        raise ValueError('Unbekannter Abschnitt oder Konfiguration zu groß.')
    if set(value['sources'])!=set(SOURCES):
        raise ValueError('Alle definierten Quellrollen müssen vorhanden sein.')
    owned=set(ENTITIES)|set(own_entities)
    for role,source in value['sources'].items():
        modes={'entity','disabled','auto','calculated'} if SOURCES[role].get('computed') else {'entity','disabled'}
        if type(source) is not dict or set(source)-({'entity','mode'}|SOURCE_METADATA) or source.get('mode') not in modes or type(source.get('entity')) is not str:
            raise ValueError('Ungültiger Quellenmodus: '+role)
        if ('origin' in source and (type(source['origin']) is not str or source['origin'] not in ORIGINS)) or any(type(source[k]) is not str or len(source[k])>160 for k in SOURCE_METADATA-{'origin'} if k in source):
            raise ValueError('Ungültige Zuordnungsherkunft: '+role)
        eid=source['entity']
        if eid and (len(eid)>255 or not re.fullmatch(r'(sensor|binary_sensor|weather|sun)\.[a-z0-9_]+',eid)):
            raise ValueError('Ungültige Entity-ID: '+role)
        if source['mode'] in {'entity','auto'} and eid in owned and not (role=='rain_total' and eid=='sensor.wetterstation_regenzaehler'):
            raise ValueError('Abgeleitete WSP-Entität als Eingangsquelle: '+role)
    for group,specs in [('parameters',PARAMETERS),('helpers',HELPERS)]:
        for key,n in value[group].items():
            if group=='helpers' and key.startswith('hide_') and key[5:] in HIDES:
                valid=type(n) is bool
            elif key not in specs:valid=False
            elif 'min' in specs[key]:valid=number(n) and specs[key]['min']<=n<=specs[key]['max']
            elif key=='sensitivity':valid=n in ['Normal','Gering','Hoch']
            else:valid=type(n) is bool
            if not valid:raise ValueError('Ungültiger Parameter/Helfer: '+key)
    p=value['parameters'];h=value['helpers'];l=value['lightning']
    profile=h.get('sensitivity','Normal')
    lo=.2 if profile=='Gering' else .3 if profile=='Hoch' else .25
    hi=.8 if profile=='Gering' else .55 if profile=='Hoch' else .65
    if p.get('light_high',hi)<p.get('light_low',lo)+.1-1e-8 or p.get('rain_high',10)<p.get('rain_mod',2.5)+.5 or p.get('dark_exit',30)<p.get('dark_enter',10)+5 or h.get('heartbeat_offline',300)<h.get('heartbeat_warn',120)+10:
        raise ValueError('Schwellenabstand ungültig.')
    if set(l)-{'enabled','radius_km','timeout_minutes'} or type(l.get('enabled')) is not bool or not number(l.get('radius_km')) or not 0<l['radius_km']<=1000 or not number(l.get('timeout_minutes')) or not 1<=l['timeout_minutes']<=180:
        raise ValueError('Ungültige Gewitterparameter.')
    if l['enabled'] and any(value['sources'][k]['mode']!='entity' or not value['sources'][k]['entity'] for k in ('lightning_distance','lightning_counter')):
        raise ValueError('Gewitter benötigt Entfernung und Zähler.')
    pro=value.get('pro',PRO_DEFAULT)
    if type(pro) is not dict or set(pro)-set(PRO_DEFAULT) or ('observation_radius_km' in pro and (type(pro['observation_radius_km']) is not int or not 10<=pro['observation_radius_km']<=150)) or ('lightning_source' in pro and pro['lightning_source'] not in LIGHTNING_SOURCES) or ('road_station_max_km' in pro and (type(pro['road_station_max_km']) is not int or not ROAD_STATION_RANGE[0]<=pro['road_station_max_km']<=ROAD_STATION_RANGE[1])) or ('gauges_enabled' in pro and type(pro['gauges_enabled']) is not bool):
        raise ValueError('Ungültige PRO-Einstellungen.')
    effects=value.get('effects',{})
    if type(effects) is not dict or len(json.dumps(effects))>255 or any(k not in ['fog','dew','rain','snow','frost'] or n not in ['auto','clear','rain','snow','fog','dew','frost'] for k,n in effects.items()):
        raise ValueError('Ungültige Effektzuordnung.')
    return deepcopy(value)

def converted(state,spec):
    if state is None:return None
    raw=state.state;u=state.attributes.get('unit_of_measurement');kind=spec['kind']
    if kind=='binary':return (1 if raw=='on' else 0) if raw in ('on','off') else None
    n=numeric(raw)
    if n is None or (kind in UNITS and u not in UNITS[kind]):return None
    if kind=='temp' and u=='°F':n=(n-32)*5/9
    if kind=='wind':n*=3.6 if u=='m/s' else 1.609344 if u=='mph' else 1.852 if u in ['kn','kt','knots'] else 1
    if kind=='pressure' and u=='Pa':n/=100
    if kind=='distance':n*=1.609344 if u=='mi' else .001 if u=='m' else 1
    return n if spec.get('min',-math.inf)<=n<=spec.get('max',math.inf) and (kind!='counter' or n==int(n)) else None
