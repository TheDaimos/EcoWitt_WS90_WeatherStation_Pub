"""Typed shared native runtime, filtered reports, HA Store and one write path."""
from __future__ import annotations
from copy import deepcopy
from dataclasses import dataclass,field
from datetime import datetime
from homeassistant.core import HomeAssistant,callback
from homeassistant.config_entries import ConfigEntry
from homeassistant.exceptions import ServiceValidationError
from homeassistant.helpers.event import async_track_state_change_event,async_track_state_report_event,async_track_time_change,async_call_later
from homeassistant.helpers.storage import Store
from .const import DOMAIN,VERSION
from .engine import Engine
from .model import ENTITIES,SOURCES,validate,reconcile_origins
from .road import RoadMonitor,ROAD_ENTITIES,INTERVAL_S
from .rain_approach import RainMonitor,RAIN_ENTITIES,INTERVAL_S as RAIN_INTERVAL_S
from .hazards import HAZARD_ENTITIES,assess_hazards,hazard_state
from .forecast_bias import BIAS_ENTITIES,ForecastBias,STORE_KEY as BIAS_STORE_KEY,STORE_VERSION as BIAS_STORE_VERSION
from .road import ENTITY_POSSIBLE,aie_flags,aie_messwerte

class StateLookup:
    def __init__(self,hass):self.hass=hass
    def get(self,eid):return self.hass.states.get(eid) if eid else None

@dataclass
class RuntimeData:
    hass: HomeAssistant
    entry: ConfigEntry[RuntimeData]
    engine: Engine | None=None
    store: object=None
    listeners: set=field(default_factory=set)
    registered: set=field(default_factory=set)
    unsubs: list=field(default_factory=list)
    source_unsubs: list=field(default_factory=list)
    pending: object=None
    owns_panel: bool=False
    request: str=''
    error: str=''
    loaded: bool=False
    closed: bool=False
    _clock: tuple | None=None
    road: object=None
    rain: object=None

    @property
    def ready(self):return self.loaded and set(ENTITIES)<=self.registered

    async def start(self):
        self.store=Store(self.hass,1,f'{DOMAIN}.{self.entry.entry_id}.runtime')
        saved=await self.store.async_load() or {}
        # Native stored configuration is validated before any entity is forwarded.
        self.engine=Engine(self.entry.options['configuration'],saved.get('engine'))
        self.subscribe();self.unsubs.append(async_track_time_change(self.hass,self.clock,second=list(range(0,60,10))))
        self.refresh()
        # DWD-003 R4: Glätte-/Straßensensoren über WeatherRouter (optional), alle 15 min, erster Lauf nach 60 s.
        from datetime import timedelta
        from homeassistant.helpers.event import async_track_time_interval
        self.road=RoadMonitor(self.hass,lambda:self.entry.options['configuration'],self._road_changed)
        self.unsubs.append(async_track_time_interval(self.hass,self._road_tick,timedelta(seconds=INTERVAL_S)))
        # Selbstkorrektur der Temperaturprognose (drei Zahlen in .storage, keine Wetterdaten).
        self._bias_store=Store(self.hass,BIAS_STORE_VERSION,BIAS_STORE_KEY)
        self.road.bias=ForecastBias()
        self.road.save_bias=lambda:self._bias_store.async_delay_save(self.road.bias.to_dict,60)
        self.hass.async_create_task(self._load_bias())
        self.unsubs.append(async_call_later(self.hass,60,self._road_tick))
        # Regenannäherung über WeatherRouter precipitation_motion (optional), alle 5 min, erster Lauf nach 90 s.
        self.rain=RainMonitor(self.hass,self._road_changed,lambda:self.entry.options['configuration'])
        self.unsubs.append(async_track_time_interval(self.hass,self._rain_tick,timedelta(seconds=RAIN_INTERVAL_S)))
        self.unsubs.append(async_call_later(self.hass,90,self._rain_tick))

    async def _load_bias(self):
        try:
            data=await self._bias_store.async_load()
        except Exception:
            data=None
        if data and self.road:self.road.bias=ForecastBias(data)

    @callback
    def _rain_tick(self,*_):
        if not self.closed and self.rain:self.hass.async_create_task(self.rain.async_update())

    @callback
    def _road_tick(self,*_):
        if not self.closed and self.road:self.hass.async_create_task(self.road.async_update())

    @callback
    def _road_changed(self):
        if self.closed:return
        for listener in tuple(self.listeners):listener()

    @callback
    def subscribe(self):
        for remove in self.source_unsubs:remove()
        self.source_unsubs=[];sources=self.entry.options['configuration']['sources']
        ids={s['entity'] for k,s in sources.items() if (not SOURCES[k].get('optional_group') or SOURCES[k].get('optional_group')=='surface') and s['entity'] and s['mode'] in ['entity','auto']}
        if sources['sun']['mode'] in ['calculated','auto']:ids.add('sun.sun')
        ids-=set(ENTITIES)
        if ids:
            self.source_unsubs=[async_track_state_change_event(self.hass,ids,self.report),async_track_state_report_event(self.hass,ids,self.report)]

    @callback
    def report(self,event):self.refresh()

    @callback
    def clock(self,now):
        bucket=(now.year,now.month,now.day,now.hour,now.minute)
        sample=now.second==0 and self._clock!=bucket
        if sample:self._clock=bucket
        self.refresh(now=now.timestamp(),sample=sample,pressure=sample and now.minute%5==0)

    @callback
    def refresh(self,*_,now=None,sample=False,pressure=False):
        if self.closed or self.engine is None:return
        from homeassistant.util import dt as dt_util
        instant=dt_util.utcnow() if now is None else datetime.fromtimestamp(now,dt_util.UTC)
        # HA's existing astronomy helper handles local date, DST and polar no-event.
        day=dt_util.as_local(instant).date()
        if getattr(self,'_sunrise_day',None)!=day:
            from homeassistant.helpers.sun import get_astral_event_date
            event=get_astral_event_date(self.hass,'sunrise',day)
            self._sunrise_day=day;self._sunrise_timestamp=event.timestamp() if event else None
        self.engine.step(StateLookup(self.hass),instant.timestamp(),sample=sample,pressure=pressure,sunrise=self._sunrise_timestamp)
        if self.pending:self.pending();self.pending=None
        if self.engine.next_due is not None:
            delay=max(.01,self.engine.next_due-dt_util.utcnow().timestamp())
            self.pending=async_call_later(self.hass,delay,self.refresh)
        for listener in tuple(self.listeners):listener()
        if self.store:self.store.async_delay_save(lambda:{'engine':self.engine.persist()},5)

    def status(self):
        return {'backend':'native','backend_version':VERSION,'ready':self.ready,'registered':len(set(ENTITIES)&self.registered),'expected':len(ENTITIES),'setup_complete':bool(self.entry.data.get('setup_complete')),'device_id':self.entry.options.get('station_device'),'revision':self.entry.options.get('revision',0),'configuration':deepcopy(self.entry.options['configuration']),'migration':self.entry.data.get('legacy_capture','native')}

    def state(self,eid):
        if eid=='sensor.wetterstation_konfiguration':
            return self.entry.options.get('revision',0),{'config':deepcopy(self.entry.options['configuration']),'backup':deepcopy(self.entry.options.get('backup',{})),'revision':self.entry.options.get('revision',0),'request':self.request,'error':self.error,'backend':'native','backend_version':VERSION,'setup':{'ready':self.ready,'complete':bool(self.entry.data.get('setup_complete'))},'legacy':{}}
        if eid in ROAD_ENTITIES:return self.road.state(eid) if self.road else (None,{})
        if eid in RAIN_ENTITIES:return self.rain.state(eid) if self.rain else (None,{})
        if eid in BIAS_ENTITIES:return self.road.bias.state() if self.road and getattr(self.road,'bias',None) else (None,{})
        if eid in HAZARD_ENTITIES:
            ra=self.road.state(ENTITY_POSSIBLE)[1] if self.road else {}
            value,attrs=hazard_state(assess_hazards(ra.get('stufe'),ra.get('art'),aie_flags(self.hass),aie_messwerte(self.hass).get('gust_now'),getattr(self.road,'forecast_hazards',None) if self.road else None,getattr(self.road,'warnings',None) if self.road else None,getattr(self.road,'stations',None) if self.road else None,getattr(self.road,'gauges',None) if self.road else None))
            return value,{**attrs,'warnungspruefung':getattr(self.road,'warning_assessment',{'complete':False,'reason':'not_checked'})}
        value,attrs=self.engine.output.get(eid,(None,{}))
        if eid=='sensor.wetterstation_wetterzustand':attrs={**attrs,'backend_version':VERSION}
        if eid=='sensor.wetterstation_konfiguration_quellen':value=self.entry.options.get('revision',0)
        return value,attrs

    @callback
    def apply(self,configuration,expected,*,request='',device_id=None,complete=True):
        if type(expected) is not int or expected!=self.entry.options.get('revision',0):raise ServiceValidationError('Konflikt: Konfiguration wurde geändert. Neu laden.')
        from homeassistant.helpers import entity_registry as er
        owned={x.entity_id for x in er.async_get(self.hass).entities.values() if x.config_entry_id==self.entry.entry_id}
        try:
            candidate=validate(configuration,owned)
            candidate=reconcile_origins(candidate,self.entry.options['configuration'])
            candidate=validate(candidate,owned)
            from .discovery import validate_assignments
            validate_assignments(self.hass,self.entry,candidate)
        except ValueError as err:raise ServiceValidationError(str(err)) from err
        old=self.entry.options['configuration'];options={**self.entry.options,'configuration':candidate,'revision':expected+1,'backup':deepcopy(old)}
        if device_id is not None:options['station_device']=device_id or None
        data={**self.entry.data,'setup_complete':bool(complete)}
        self.hass.config_entries.async_update_entry(self.entry,options=options,data=data)
        self.request=str(request)[:100];self.error='';self.engine.reconfigure(candidate);self.subscribe();self.refresh()
        return self.status()

    async def set_helper(self,key,value,context):
        if context and context.user_id:
            user=await self.hass.auth.async_get_user(context.user_id)
            if user is None or not user.is_admin:raise ServiceValidationError('Nur HA-Administratoren können konfigurieren.')
        candidate=deepcopy(self.entry.options['configuration']);candidate['helpers'][key]=value
        self.apply(candidate,self.entry.options.get('revision',0),complete=self.entry.data.get('setup_complete',False))

    async def stop(self):
        self.closed=True
        for remove in self.source_unsubs+self.unsubs:remove()
        self.source_unsubs=[];self.unsubs=[]
        if self.pending:self.pending();self.pending=None
        if self.store and self.engine:await self.store.async_save({'engine':self.engine.persist()})
        self.listeners.clear()
