"""Native Python translation of V2.4.0's AIE. No YAML/template runtime dependency."""
from __future__ import annotations
from copy import deepcopy
from datetime import datetime,timezone
import math
from .sunrise_ice import assess
from .model import SOURCES,ENTITIES,PARAMETERS,UNITS,converted,numeric,number,source_identity

MAP={'t':'temperature','rh':'humidity','d':'dew_point','w':'wind_speed','g':'wind_gust','r':'rain','lx':'illuminance','p':'pressure','uv':'uv_index','wet':'rain_detected'}
IMMEDIATE=set('sunrise_ice_possible unavailable unknown disabled thunderstorm freezing_rain_possible heavy_rain storm storm_gust stormy ice severe_frost extreme_heat light_rain moderate_rain drizzle_possible precip_recent snow_possible sleet_possible fog_possible dark'.split())
PROFILES={'rh':[97,95,93],'td':[.7,1,1.5],'wind':[3,5,8],'hold':[20,10,5],'light_low':[.2,.25,.3],'light_high':[.8,.65,.55],'ice':[1,2,3]}

def stamp(state,field,default=0):
    if state is None:return default
    v=getattr(state,field,None)
    return v.timestamp() if isinstance(v,datetime) else numeric(v) or default


def extra_states(t,dp,w,g,uvi,sun,heat=30):
    """V3.7.2 additive AIE states from measured values only (None = not evaluable, never invented)."""
    out=[]
    if t is not None and 25<=t<heat and (dp is None or dp<16):out.append('summer_day')
    if dp is not None and dp>=16 and t is not None and t>=20:out.append('muggy')
    if g is not None and w is not None and 30<=g<75 and g-w>=18:out.append('gusty')
    if uvi is not None and uvi>=3 and sun is not None and sun>10:out.append('uv_high')
    return out

class Engine:
    def __init__(self,configuration,saved=None):
        self.config=deepcopy(configuration);self.memory=deepcopy(saved or {})
        self.output={};self.next_due=None;self.startup=True

    # V3.5.1: roles retired since the memory was saved (solar_radiation) are ignored, not fatal.
    def weather_sources(self,sources):return {k:source_identity(v) for k,v in sources.items() if k in SOURCES and not SOURCES[k].get('optional_group')}

    def reconfigure(self,configuration):
        if self.weather_sources(self.config['sources'])!=self.weather_sources(configuration['sources']):
            self.memory.pop('short',None);self.memory.pop('pressure',None);self.memory.pop('sunrise_context',None);self.memory.pop('sunrise_hold',None)
        if any(source_identity(self.config['sources'].get(k,{}))!=source_identity(configuration['sources'].get(k,{})) for k in ['surface_temperature','surface_moisture']):
            self.memory.pop('sunrise_context',None);self.memory.pop('sunrise_hold',None)
        self.config=deepcopy(configuration)

    def persist(self):return deepcopy(self.memory)

    def hold(self,key,raw,now,delay_on=0,delay_off=0):
        item=self.memory.setdefault(key,{'value':False})
        if item['value']==raw:item.pop('target',None);item.pop('due',None)
        elif item.get('target')!=raw:
            item.update(target=raw,due=now+(delay_on if raw else delay_off))
        if 'due' in item:
            if now>=item['due']:item['value']=raw;item.pop('due');item.pop('target',None)
            else:self.next_due=min(self.next_due or item['due'],item['due'])
        return item['value']

    def lightning(self,states,now):
        cfg=self.config['lightning'];src=self.config['sources'];old=self.memory.get('lightning',{})
        de=src['lightning_distance']['entity'] if src['lightning_distance']['mode']!='disabled' else ''
        ce=src['lightning_counter']['entity'] if src['lightning_counter']['mode']!='disabled' else ''
        ae=src['lightning_azimuth']['entity'] if src['lightning_azimuth']['mode']!='disabled' else ''
        ds=states.get(de);cs=states.get(ce);radius=cfg['radius_km'];timeout=cfg['timeout_minutes']
        configured=cfg['enabled'] and bool(de and ce) and 0<radius<=1000 and 1<=timeout<=180
        d=converted(ds,SOURCES['lightning_distance']);count=numeric(cs.state) if cs else None
        dt=stamp(ds,'last_reported');ct=stamp(cs,'last_changed');valid=count is not None and count>=0 and count==int(count)
        same=old.get('configured',False) and configured and all(old.get(k)==v for k,v in [('distance_entity',de),('counter_entity',ce),('radius_km',radius),('timeout_minutes',timeout)])
        previous=old.get('counter') if same and not self.startup else None
        last=old.get('last_near',0) if same else 0;last_km=old.get('last_near_km') if same else None;last_az=old.get('last_near_azimuth') if same else None
        used=old.get('used_distance',0) if same else 0;pending=old.get('pending',0) if same and not self.startup else 0
        if not configured or not valid or previous is None or count<previous:pending=0;used=dt
        elif count>previous and 0<=now-ct<=15:pending=ct
        if pending>0 and now-pending>15:pending=0
        if configured and valid and count>0 and pending>0 and d is not None and dt>used and 0<=now-dt<=15 and abs(dt-pending)<=2:
            used=dt;pending=0
            if d<=radius:
                last=dt;last_km=d;az=states.get(ae);az=numeric(az.state) if az else None;last_az=az if az is not None and 0<=az<=360 else None
        active=configured and last>0 and 0<=now-last<timeout*60
        # V3.6.14: 'missing' (entity absent/not loaded) is reported apart from 'unavailable' (temporarily unreachable);
        # unknown distance/azimuth is 'no_event' = ready and waiting, never 0 km and never a deactivation.
        status='disabled' if not cfg['enabled'] else 'invalid_config' if not configured else 'missing' if ds is None or cs is None or ds.attributes.get('restored') or cs.attributes.get('restored') else 'unavailable' if ds.state=='unavailable' or cs.state=='unavailable' else 'no_event' if cs.state=='unknown' or ds.state=='unknown' else 'invalid_counter' if not valid else 'ready' if d is not None else 'invalid_distance'
        result=dict(configured=configured,active=active,distance_entity=de,counter_entity=ce,radius_km=radius,timeout_minutes=timeout,counter=count if valid else None,pending=pending,used_distance=used,last_near=last,last_near_km=last_km,last_near_azimuth=last_az,source_status=status)
        self.memory['lightning']=result;return result

    def indoor(self,states):
        """WSP-PROD-009: indoor dew point, one backend authority. Measured entity first (auto/entity), otherwise the
        same Magnus approximation as outdoors from indoor temperature and humidity; never an invented value."""
        src=self.config['sources'];get=lambda k:converted(states.get(src[k]['entity']),SOURCES[k]) if src[k]['mode'] in ['entity','auto'] and src[k]['entity'] else None
        t=get('indoor_temperature');rh=get('indoor_humidity');ds=src['indoor_dew_point'];d=None;origin='deaktiviert'
        if ds['mode']!='disabled':
            d=get('indoor_dew_point');origin='entität' if d is not None else 'grundlage_fehlt'
            if d is None and ds['mode'] in ['auto','calculated']:
                if t is not None and rh is not None and -45<=t<=60 and 0<rh<=100:
                    a=math.log(rh/100)+17.625*t/(243.04+t);d=round(243.04*a/(17.625-a),2);origin='berechnet'
                elif ds['mode']=='entity':origin='entität_nicht_verfügbar'
            elif d is None:origin='entität_nicht_verfügbar'
            if d is not None and t is not None and d>t+.5:d=None;origin='unplausibel'
        return {'temperatur':t,'feuchte':rh,'taupunkt':d,'taupunkt_quelle':origin}

    def features(self,v,p,now,age,communication):
        rows=self.memory.get('short',[]);pr=self.memory.get('pressure',[])
        f=dict(zip(['temperature','humidity','dew_point','wind_now','gust_now','rain_counter','lux','wet','sun_elevation','pressure','uv'],[v[k] for k in ['t','rh','d','w','g','r','lx','wet','sun','p','uv']]))
        t=v['t'];rh=v['rh'];d=v['d'];delta=round(max(t-d,0),2) if t is not None and d is not None and d<=t+.5 else None;tw=None
        if t is not None and rh is not None and -20<=t<=50 and 5<=rh<=99:
            tw=round(t*math.atan(.151977*math.sqrt(rh+8.313659))+math.atan(t+rh)-math.atan(rh-1.676331)+.00391838*rh**1.5*math.atan(.023101*rh)-4.686035,1)
        elif t is not None and rh==100:tw=t
        f.update(dew_delta=delta,wet_bulb=tw)
        for key,idx,span,kind in [('rain5',6,300,'rain'),('rain15',6,900,'rain'),('wind10',4,600,'mean'),('gust10',5,600,'max'),('temp60',1,3600,'diff'),('light15',7,900,'light'),('pressure180',1,10800,'pressure')]:
            source=pr if kind=='pressure' else rows;gap=420 if kind=='pressure' else 100;end=source[-1][0] if source else 0;data=[];prev=None;prev_t=None;ok=True
            for row in source:
                if not end-span-10<=row[0]<=end:continue
                val=row[idx]
                if kind=='light':val=val/(120000*math.sin(row[9]*math.pi/180)) if val is not None and row[9] is not None and row[9]>10 else None
                if val is None or (prev_t is not None and row[0]-prev_t>gap) or (kind=='rain' and prev is not None and val is not None and val<prev-.00001):ok=False
                if val is not None:data.append([row[0],val])
                prev=val;prev_t=row[0]
            result=None
            if ok and len(data)>=2 and 0<=now-end<=gap and data[-1][0]-data[0][0]>=span-gap:
                values=[row[1] for row in data]
                result=round(values[-1]-values[0],4) if kind in ['rain','diff','pressure'] else max(values) if kind=='max' else round(sum(values)/len(values),3)
                if key=='rain15':f['rain_rate']=round(result*3600/(data[-1][0]-data[0][0]),2)
                if key=='light15':f['light_range']=round(max(values)-min(values),3)
            f[key]=result
        hold=p['hold']*60;data=[row for row in rows if now-hold-10<=row[0]<=now]
        fog=all(all(row[i] is not None for i in [1,2,3,4]) and row[2]>=p['rh'] and row[3]<=row[1]+.5 and row[1]-row[3]<=p['td'] and row[4]<=p['wind'] for row in data)
        fog=fog and all(b[0]-a[0]<=100 for a,b in zip(data,data[1:])) and len(data)>=2 and now-data[0][0]>=hold-60 and 0<=now-data[-1][0]<=100
        expected=sum(s['mode'] in ['calculated','auto'] or s['mode']=='entity' and bool(s['entity']) for k,s in self.config['sources'].items() if k in [*MAP.values(),'sun'])
        f.update(fog_persistent=fog,rain_rate=f.get('rain_rate'),light_range=f.get('light_range'),sample_age=now-rows[-1][0] if rows else None,communication_age=age,communication=communication,input_valid=sum(n is not None for n in v.values()),input_expected=expected)
        previous=None;at=None;seen=False
        for row in rows:
            if not now-360<=row[0]<=now:continue
            value=row[6]
            if value is None or (at is not None and row[0]-at>100) or (previous is not None and value is not None and value<previous):seen=False;previous=None
            elif previous is not None and value-previous>=.05:seen=True
            previous=value;at=row[0]
        f['rain_observed']=seen and at is not None and 0<=now-at<=100
        return f

    def step(self,states,now,*,sample=False,pressure=False,sunrise=None):
        self.next_due=None;c=self.config;src=c['sources'];h=c['helpers'];p={};profile=h.get('sensitivity','Normal');index=0 if profile=='Gering' else 2 if profile=='Hoch' else 1
        for k,spec in PARAMETERS.items():p[k]=c['parameters'].get(k,PROFILES[k][index] if k in PROFILES else spec['default'])
        p.update(light_high=max(p['light_high'],p['light_low']+.1),rain_high=max(p['rain_high'],p['rain_mod']+.5),dark_exit=max(p['dark_exit'],p['dark_enter']+5))
        lightning_ids={src[k]['entity'] for k in ['lightning_distance','lightning_counter','lightning_azimuth']}
        ids={s['entity'] for k,s in src.items() if SOURCES[k].get('physical') and s['mode'] in ['entity','auto'] and s['entity'] and s['entity'] not in ENTITIES and s['entity'] not in lightning_ids}
        reported=0;report_source=''
        for eid in sorted(ids):
            state=states.get(eid)
            if state is None or state.state in ['unknown','unavailable','none','None',''] or state.attributes.get('restored'):continue
            ts=stamp(state,'last_reported',stamp(state,'last_updated'))
            if 0<ts<=now+1 and ts>reported:reported=ts;report_source=eid
        age=round(max(0,now-reported)) if reported else None;warn=h.get('heartbeat_warn',120);offline=h.get('heartbeat_offline',300)
        active=sum(s['mode'] in ['entity','auto'] and bool(s['entity']) for k,s in src.items() if SOURCES[k].get('physical'))
        communication='deaktiviert' if active==0 else 'offline' if age is None or age>offline else 'eingeschraenkt' if age>warn else 'online';online=communication in ['online','eingeschraenkt']
        v={k:round(value,4) if value is not None else None for k,role in MAP.items() for value in [converted(states.get(src[role]['entity']),SOURCES[role]) if online and src[role]['mode'] in ['entity','auto'] else None]}
        sun=src['sun'];se=sun['entity'] if sun['mode']!='disabled' else '';obj=states.get(se)
        if sun['mode']=='calculated' or sun['mode']=='auto' and numeric(obj.attributes.get('elevation') if obj else None) is None:se='sun.sun';obj=states.get(se)
        elev=numeric(obj.attributes.get('elevation')) if obj else None
        v['sun']=elev if online and obj is not None and obj.state not in ['unknown','unavailable','none','None',''] and elev is not None and -90<=elev<=90 else None
        ds=src['dew_point']
        if ds['mode']=='calculated' or ds['mode']=='auto' and v['d'] is None:
            if v['t'] is not None and v['rh'] is not None and -45<=v['t']<=60 and 0<v['rh']<=100:
                a=math.log(v['rh']/100)+17.625*v['t']/(243.04+v['t']);v['d']=round(243.04*a/(17.625-a),4)
        if v['t'] is not None and v['d'] is not None and v['d']>v['t']+.5:v['d']=None
        if self.weather_sources(self.memory.get('source_signature',src))!=self.weather_sources(src):self.memory['short']=[];self.memory['pressure']=[]
        self.memory['source_signature']=deepcopy(self.weather_sources(src))
        for take,key,length,retention,maximum in [(sample,'short',12,3660,62),(pressure,'pressure',2,11100,38)]:
            if not take:continue
            old=self.memory.get(key,[]);live=online and age is not None and 0<=age<=90 and reported>0 and (not old or reported>old[-1][0])
            old=[row for row in old if isinstance(row,list) and len(row)==length and number(row[0]) and now-retention<=row[0]<now-30]
            row=[int(now),*([v[k] if live else None for k in ['t','rh','d','w','g','r','lx','wet','sun','p','uv']] if key=='short' else [v['p'] if live else None])]
            self.memory[key]=(old+[row])[-maximum:]
        f=self.features(v,p,int(now),age,communication);lightning=self.lightning(states,now)
        t=f['temperature'];rh=f['humidity'];d=f['dew_delta'];w=f['wind10'];g=f['gust10'];tw=f['wet_bulb'];rain=f['rain5'];rate=f['rain_rate'];light=f['light15'];lrange=f['light_range'];sun=f['sun_elevation'];wet=f['wet']
        # Additive explanation only. Never veto an authentic correlated strike.
        evidence=[]
        if sun is not None and sun>10 and light is not None and light<=p['light_low']:evidence.append('bedeckte lokale Lichtlage')
        if rain is not None and rain>=.05:evidence.append('gemessener Niederschlag')
        if rh is not None and rh>=p['rh']:evidence.append('hohe lokale Feuchte')
        if f['pressure180'] is not None and f['pressure180']<0:evidence.append('fallender gemessener Drucktrend')
        if w is not None and w>=29 or g is not None and g>=75:evidence.append('Wind-/Böenindikator')
        sunny=sun is not None and sun>10 and light is not None and light>=p['light_high']
        lightning['context']={'status':'inactive' if not lightning['active'] else 'contradictory' if sunny else 'supporting' if evidence else 'undetermined','indicators':evidence,'sunny_local':sunny,'reason':'Bestätigter Blitz im Radius bei sonnigen lokalen Indikatoren; Umfeld ist nicht Messpunkt' if lightning['active'] and sunny else 'Lokale Indikatoren stützen die externe Meldung' if lightning['active'] and evidence else 'Lokaler Kontext fehlt oder ist uneindeutig; externe Meldung bleibt gültig' if lightning['active'] else 'Keine bestätigte Aktivität; normale lokale Auswertung'}
        fog_valid=rh is not None and d is not None and w is not None;was_fog=self.memory.get('fog',{}).get('value',False)
        fog_raw=fog_valid and (f['fog_persistent'] or was_fog and rh>=p['rh']-3 and d<=p['td']+.5 and w<=p['wind']+2)
        if fog_valid:fog=self.hold('fog',bool(fog_raw),now,delay_off=300)
        else:self.memory['fog']={'value':False};fog=False
        dark_before=self.memory.get('dark',{}).get('value',False)
        dark_raw=sun is not None and f['lux'] is not None and f['uv'] is not None and sun<0 and f['uv']<=.1 and (f['lux']<p['dark_exit'] if dark_before else f['lux']<=p['dark_enter'])
        if online:dark=self.hold('dark',bool(dark_raw),now,120,120)
        else:self.memory['dark']={'value':False};dark=False
        ice_valid=t is not None and (wet is not None or rain is not None or d is not None and rh is not None)
        ice=t is not None and t<=p['ice'] and (wet==1 or rain is not None and rain>=.05 or d is not None and rh is not None and rh>=95 and d<=1)
        raining=rain is not None and rain>=.05 or f['rain_observed'];dry=rain is not None and rain<.05;cs=[]
        def add(k,condition):
            if condition:cs.append(k)
        add('thunderstorm',lightning['active']);add('freezing_rain_possible',raining and t is not None and -2<=t<=1 and wet==1)
        add('heavy_rain',rate is not None and raining and rate>=p['rain_high']);add('storm',w is not None and w>=75)
        add('storm_gust',g is not None and g>=75 or f['gust_now'] is not None and f['gust_now']>=75);add('ice',ice_valid and ice)
        sunrise_context=assess(c,states,f,now,sunrise,self.memory.setdefault('sunrise_context',{}),online)
        if sunrise_context['hard_clear']:self.memory['sunrise_hold']={'value':False};sunrise_risk=False
        else:sunrise_risk=self.hold('sunrise_hold',sunrise_context['raw'],now,180,300)
        sunrise_context['active']=sunrise_risk;f['sunrise_ice']=sunrise_context
        add('sunrise_ice_possible',sunrise_risk)
        if raining:
            add('snow_possible',tw is not None and t is not None and tw<=0 and t<=2)
            add('sleet_possible',tw is not None and t is not None and 0<tw<=2 and t<=4)
            if rate is None:cs.append('precip_recent')
            elif p['rain_mod']<=rate<p['rain_high']:cs.append('moderate_rain')
            elif rate<p['rain_mod']:
                if wet==1 and rate<=.5:cs.append('drizzle_possible')
                cs.append('light_rain')
        if fog and fog_valid:cs.append('fog_possible')
        elif rh is not None and d is not None and w is not None and rh>=90 and d<=2 and w<=10:cs.append('mist_possible')
        add('hoarfrost_possible',t is not None and d is not None and rh is not None and w is not None and t<=2 and f['dew_point'] is not None and f['dew_point']<=0 and rh>=90 and w<=5 and dry)
        if t is not None and t<=-10:cs.append('severe_frost')
        elif t is not None and t<0:cs.append('frost')
        if wet==1 and not raining:
            was_dew='dew_possible' in self.memory.get('candidates',[])
            cs.append('dew_possible' if rh is not None and d is not None and (rh>=95 and d<=1 or was_dew and rh>=93 and d<=1.5) else 'wet_unknown')
        if w is not None and 62<=w<75:cs.append('stormy')
        elif w is not None and 29<=w<62:cs.append('windy')
        if t is not None and t>=p['heat']+5:cs.append('extreme_heat')
        elif t is not None and t>=p['heat']:cs.append('heat')
        if dark and online:cs.append('dark')
        elif sun is not None and sun<-6:cs.append('night')
        elif sun is not None and -6<=sun<0:cs.append('twilight')
        elif sun is not None and 0<=sun<=10:cs.append('low_sun')
        elif light is not None and sun is not None and sun>10:
            cs.append('partly_cloudy_possible' if lrange is not None and lrange>=.45 else 'sunny_possible' if light>=p['light_high'] else 'overcast_possible' if light<=p['light_low'] else 'partly_cloudy_possible')
        add('calm',w is not None and w<1);add('cold',t is not None and 0<=t<=5)
        # V3.7.2: additive states (existing ids unchanged). Sommertag 25–<30 °C and not muggy; Schwül from dew point 16 °C;
        # Böig = gust peaks ≥30 km/h and ≥18 km/h above the 10-min mean, below storm gusts; UV from a measured index ≥3 (WHO).
        cs.extend(extra_states(t,f['dew_point'],w,g,f['uv'],sun,p['heat']))
        cs=list(dict.fromkeys(k for k in cs if not h.get('hide_'+k,False)))
        cs=['unavailable'] if not online else ['disabled'] if h.get('pause',False) else cs or ['unknown'];self.memory['candidates']=cs
        old=self.memory.get('since',{});since={};confirmed=[]
        for k in cs:
            at=old.get(k,now);at=at if number(at) and 0<=at<=now else now;since[k]=at
            wait=0 if k in IMMEDIATE else p['condense_hold'] if k=='dew_possible' else 120 if k in ['night','twilight','low_sun'] else p['stable']
            if now-at>=wait:confirmed.append(k)
        self.memory['since']=since
        fog_level='unbekannt' if not fog_valid else 'sehr hoch' if f['fog_persistent'] and rh>=97 and d<=.5 and w<=3 else 'hoch' if rh>=p['rh'] and d<=p['td'] and w<=p['wind'] else 'mittel' if rh>=90 and d<=2 and w<=10 else 'gering'
        dew_level='unbekannt' if rh is None or d is None else 'hoch' if rh>=95 and d<=1 else 'mittel' if rh>=90 and d<=2 else 'gering'
        count=sum(n is not None for n in v.values());quality='nicht_eingerichtet' if communication=='deaktiviert' else 'offline' if not online else 'ausreichend' if count>0 and count>=f['input_expected'] else 'eingeschraenkt' if count>0 else 'unzureichend'
        status={}
        for key,role in [*MAP.items(),('sun','sun')]:
            s=src[role];obj=states.get(s['entity']);raw=obj.state if obj else 'unknown';mode=s['mode'];val=v[key]
            status[role]='disabled' if mode=='disabled' else 'computed' if mode in ['auto','calculated'] and val is not None and (mode=='calculated' or raw in ['unknown','unavailable','none','None','']) else 'unconfigured' if not s['entity'] else 'unavailable' if raw in ['unknown','unavailable','none','None',''] else 'unit' if SOURCES[role]['kind'] in ['temp','pct','wind','rain','lux','pressure','uv'] and obj.attributes.get('unit_of_measurement') not in UNITS[SOURCES[role]['kind']] else 'ready' if val is not None else 'invalid'
        missing=[label for label,keys in {'Temperatur / Frost / Hitze':['temperature'],'Nebel / Dunst':['humidity','dew_delta','wind10'],'Niederschlagsfenster':['rain5'],'Windmittel':['wind10'],'Lichtindex':['light15','sun_elevation'],'Lokale Dunkelheit':['lux','sun_elevation','uv']}.items() if any(f.get(k) is None for k in keys)]
        if not sunrise_context['usable']:missing.append('Blitzeis bei Sonnenaufgang (Zeit-/Temperatur-/Windgrundlage fehlt)')
        if not c['lightning']['enabled']:missing.append('Gewitter (deaktiviert oder nicht eingerichtet)')
        heartbeat=datetime.fromtimestamp(reported,timezone.utc).isoformat() if reported else None
        out={}
        def put(name,value,attributes=None):out[('binary_sensor.' if name in ['ws90_online','nebelverdacht','niederschlag_aktiv','frostpotenzial','glatteispotenzial','lokale_dunkelheit'] else 'sensor.')+'wetterstation_'+name]=(value,attributes or {})
        put('konfiguration_quellen',0,{'sources':deepcopy(src)})
        raw_r=states.get(src['rain']['entity']);rr=numeric(raw_r.state) if raw_r and src['rain']['mode']!='disabled' and raw_r.attributes.get('unit_of_measurement')=='mm' else None
        put('regenzaehler',rr if rr is not None and rr>=0 else None)
        put('blitzkonfiguration',str(c['lightning']['enabled']),{**c['lightning'],'distance_entity':src['lightning_distance']['entity'],'counter_entity':src['lightning_counter']['entity'],'azimuth_entity':src['lightning_azimuth']['entity']})
        put('blitzaktivitaet','active' if lightning['active'] else 'idle' if lightning['configured'] else 'disabled',{'ereignis':lightning})
        put('ws90_heartbeat',heartbeat,{'timestamp':reported or None,'quelle':report_source,'hinweis':'Letzter tatsächlich gemeldeter WS90-Zustand; unveränderte Reports zählen. Keine Sonnen-/Helfer-Updates.'})
        put('aie_datenalter',age);put('ws90_kommunikation',communication,{'warn_seconds':warn,'offline_seconds':offline});put('ws90_online',online)
        put('aie_eingangswerte',communication,{'werte':v,'quellenstatus':status,'innenraum':self.indoor(states)});put('aie_parameter',profile,{'werte':p})
        for key,name in [('short','aie_kurzfenster'),('pressure','aie_druckfenster')]:
            rows=self.memory.get(key,[]);put(name,rows[-1][0] if rows else None,{'samples':rows,'source_signature':deepcopy(src),**({'quelle':'WS90 · 1-Minuten-Stichprobe'} if key=='short' else {})})
        rows=self.memory.get('short',[]);put('aie_merkmale','aktuell' if rows and 0<=now-rows[-1][0]<=120 else 'wartet',{'werte':f})
        for name,key in [('taupunktabstand','dew_delta'),('feuchttemperatur','wet_bulb'),('niederschlagsintensitaet','rain_rate'),('lichtindex','light15'),('luftdrucktrend','pressure180'),('temperaturtrend','temp60'),('windmittel_10min','wind10')]:put(name,f.get(key))
        put('nebelpotenzial',fog_level);put('kondensationspotenzial',dew_level);put('datenqualitaet',quality)
        put('nebelverdacht',fog if fog_valid else None);put('niederschlag_aktiv',bool(raining) if rain is not None or f['rain_observed'] else None)
        put('frostpotenzial',t<=3 if t is not None else None);put('glatteispotenzial',bool(ice) if ice_valid else None);put('lokale_dunkelheit',dark if online else None)
        put('aie_bewertung','pausiert' if h.get('pause') else 'aktiv',{'zustaende':cs});put('aie_bestaetigung',confirmed[0] if confirmed else 'unknown',{'seit':since,'zustaende':confirmed})
        put('wetterzustand',confirmed[0] if confirmed else 'unknown',{'nebenzustaende':confirmed[1:],'datenqualitaet':quality,'nebel':fog_level,'kondensation':dew_level,'messwerte':f,'parameter':p,'blitzaktivitaet':lightning,'quellenstatus':status,'nicht_bewertbar':missing,'version':'2.4.0','backend':'native','backend_version':'3.0.8','sunrise_context_version':'3.0.8','kommunikation':communication,'heartbeat':heartbeat or 'unknown','kommunikationsalter':age,'licht':'dark' if dark and online else 'night' if sun is not None and sun<-6 else 'twilight' if sun is not None and sun<0 else 'daylight','fenster':{k:f.get(k) is not None for k in ['rain5','rain15','wind10','light15','temp60','pressure180']}})
        self.output=out;self.startup=False;return out
