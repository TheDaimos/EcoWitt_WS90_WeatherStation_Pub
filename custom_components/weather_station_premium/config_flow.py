"""Native setup/options, all 23 roles; no package installer or HA reboot."""
from copy import deepcopy
import voluptuous as vol
from homeassistant import config_entries
from homeassistant.config_entries import OptionsFlowWithReload
from homeassistant.core import callback
from homeassistant.helpers import selector
from .const import DOMAIN,NAME,CONF_CARD,CONF_SIDEBAR
from .bootstrap import normalize_options
from .model import SOURCES,ENTITIES,validate,source_identity

class WeatherStationPremiumConfigFlow(config_entries.ConfigFlow,domain=DOMAIN):
    VERSION=1
    @staticmethod
    @callback
    def async_get_options_flow(config_entry):return WeatherStationPremiumOptionsFlow()
    async def async_step_user(self,user_input=None):
        await self.async_set_unique_id(DOMAIN);self._abort_if_unique_id_configured();errors={}
        if user_input is not None:
            try:options=normalize_options(user_input,self.hass)
            except ValueError as err:errors['base']='invalid_card'
            else:return self.async_create_entry(title=NAME,data={'setup_complete':False},options=options)
        return self.async_show_form(step_id='user',data_schema=vol.Schema({vol.Required(CONF_SIDEBAR,default=True):bool,vol.Optional(CONF_CARD):selector.ObjectSelector()}),errors=errors)

class WeatherStationPremiumOptionsFlow(OptionsFlowWithReload):
    _draft=None
    _revision=None
    _device=None
    _wizard=False
    _all_devices=False
    _fresh=False
    def draft(self):
        if self._draft is None:
            self._draft=deepcopy(dict(self.config_entry.options['configuration']));self._revision=self.config_entry.options.get('revision',0);self._device=self.config_entry.options.get('station_device')
        return self._draft
    async def async_step_init(self,user_input=None):
        if self.config_entry.data.get('migration_status')=='handover_required' and not self.config_entry.data.get('legacy_handover_confirmed'):
            return await self.async_step_migration()
        return self.async_show_menu(step_id='init',menu_options=['wizard','station','sources','parameters','pro','display','system','reinitialize','restore'])
    async def async_step_reinitialize(self,user_input=None):
        self.draft()
        from .model import defaults
        self._draft['sources']=defaults()['sources'];self._device=None;self._wizard=True;self._fresh=True
        return await self.async_step_wizard(user_input)
    async def async_step_restore(self,user_input=None):
        self.draft()
        backup=self.config_entry.options.get('backup')
        if not backup:return self.async_abort(reason='no_backup')
        self._draft=deepcopy(backup)
        return await self.async_step_summary()
    async def async_step_wizard(self,user_input=None):
        rt=self.config_entry.runtime_data
        if not rt.ready:return self.async_show_form(step_id='wizard',errors={'base':'not_ready'})
        self._wizard=True;self.draft()
        if user_input is not None:return await self.async_step_station()
        return self.async_show_form(step_id='wizard',data_schema=vol.Schema({}),description_placeholders={'registered':str(len(rt.registered)),'migration':self.config_entry.data.get('legacy_capture','native')})
    async def async_step_station(self,user_input=None):
        self.draft();errors={}
        if user_input is not None and bool(user_input.get('all_devices'))!=self._all_devices:
            self._all_devices=bool(user_input.get('all_devices'));user_input=None
        if user_input is not None:
            try:
                from .discovery import inspect
                self._device=user_input.get('station_device') or None
                found=inspect(self.hass,self.config_entry,self._device,replace=self._fresh or user_input.get('replace_assignments',False))
                self._draft['sources']={k:(x.get('correction_proposal',{}).get('source',x['source']) if self._fresh else x['source']) for k,x in found['suggestions'].items()}
            except ValueError:errors['base']='invalid_device'
            else:return await self.async_step_sources()
        from .discovery import inspect
        available=inspect(self.hass,self.config_entry)['devices']
        show_all=self._all_devices
        choices=[{'value':'','label':'Kein Gerät · vollständig manuell'}]+[{'value':d['id'],'label':' · '.join(str(x) for x in [d['name'],d['manufacturer'],d['model'],d['id'][:8]] if x)} for d in available if show_all or d['weather'] or d['id']==self._device]
        schema=vol.Schema({vol.Optional('station_device',default=self._device or ''):selector.SelectSelector(selector.SelectSelectorConfig(options=choices,mode=selector.SelectSelectorMode.DROPDOWN)),vol.Optional('all_devices',default=show_all):bool,vol.Optional('replace_assignments',default=False):bool})
        return self.async_show_form(step_id='station',data_schema=self.add_suggested_values_to_schema(schema,{'station_device':self._device} if self._device else {}),errors=errors)
    async def async_step_sources(self,user_input=None):
        cfg=self.draft();errors={}
        if user_input is not None:
            candidate=deepcopy(cfg)
            for k,source in candidate['sources'].items():
                if k in user_input:source['entity']=user_input[k]
                if k+'_mode' in user_input:source['mode']=user_input[k+'_mode']
                if source_identity(source)!=source_identity(cfg['sources'][k]):
                    for field in ('method','profile_id','profile_version'):source.pop(field,None)
                    source['origin']='disabled' if source['mode']=='disabled' else 'calculated' if source['mode']=='calculated' else 'manual'
            try:
                validate(candidate)
                from .discovery import validate_assignments
                validate_assignments(self.hass,self.config_entry,candidate)
            except ValueError as err:errors['base']='invalid_configuration'
            else:self._draft=candidate;return await self.async_step_summary()
        from .discovery import inspect
        report=inspect(self.hass,self.config_entry)
        fields={};suggested={}
        for k,spec in SOURCES.items():
            hits=[x for x in report['candidates'][k] if x['status']!='disabled']
            choices=[{'value':'','label':'Keine externe Quelle'}]+[{'value':x['id'],'label':x['name']+' · '+x['id']+(' · Weitere mögliche Quelle: '+x['reason'] if x['possible'] else '')+(' · temporär unavailable' if x['status']=='unavailable' else '')} for x in hits]
            existing=cfg['sources'][k]['entity']
            if existing and existing not in ENTITIES and not any(x['id']==existing for x in hits):choices.insert(1,{'value':existing,'label':'Aktuelle Quelle · Metadaten prüfen · '+existing})
            fields[vol.Optional(k)]=selector.SelectSelector(selector.SelectSelectorConfig(options=choices,mode=selector.SelectSelectorMode.DROPDOWN,custom_value=False))
            fields[vol.Required(k+'_mode',default=cfg['sources'][k]['mode'])]=selector.SelectSelector(selector.SelectSelectorConfig(options=['entity','disabled','auto','calculated'] if spec.get('computed') else ['entity','disabled'],mode=selector.SelectSelectorMode.DROPDOWN))
            if existing and existing not in ENTITIES:suggested[k]=existing
        return self.async_show_form(step_id='sources',data_schema=self.add_suggested_values_to_schema(vol.Schema(fields),suggested),errors=errors)
    async def async_step_parameters(self,user_input=None):
        cfg=self.draft();errors={}
        if user_input is not None:
            candidate={**cfg,**user_input}
            try:validate(candidate)
            except ValueError:errors['base']='invalid_configuration'
            else:self._draft=candidate;return await self.async_step_summary()
        return self.async_show_form(step_id='parameters',data_schema=vol.Schema({vol.Optional(k,default=cfg.get(k,{})):selector.ObjectSelector() for k in ['parameters','helpers','effects','lightning']}),errors=errors)
    async def async_step_pro(self,user_input=None):
        """PRO-Einstellungen (nur mit WeatherRouter wirksam): Umgebung (Beobachtungsraum, Reichweite der Straßenmessstellen) und Blitzquelle."""
        from .model import PRO_DEFAULT,LIGHTNING_SOURCES
        cfg=self.draft();errors={};cur={**PRO_DEFAULT,**(cfg.get('pro') or {})}
        if user_input is not None:
            candidate={**cfg,'pro':{'observation_radius_km':int(round(float(user_input['observation_radius_km']))),'lightning_source':user_input['lightning_source'],'road_station_max_km':int(round(float(user_input['road_station_max_km']))),'gauges_enabled':bool(user_input.get('gauges_enabled',False))}}
            try:validate(candidate)
            except ValueError:errors['base']='invalid_configuration'
            else:self._draft=candidate;return await self.async_step_summary()
        return self.async_show_form(step_id='pro',data_schema=vol.Schema({
            vol.Required('observation_radius_km',default=cur['observation_radius_km']):selector.NumberSelector(selector.NumberSelectorConfig(min=10,max=150,step=5,unit_of_measurement='km',mode=selector.NumberSelectorMode.SLIDER)),
            vol.Required('road_station_max_km',default=cur['road_station_max_km']):selector.NumberSelector(selector.NumberSelectorConfig(min=5,max=100,step=5,unit_of_measurement='km',mode=selector.NumberSelectorMode.SLIDER)),
            vol.Required('gauges_enabled',default=cur.get('gauges_enabled',False)):selector.BooleanSelector(),
            vol.Required('lightning_source',default=cur['lightning_source']):selector.SelectSelector(selector.SelectSelectorConfig(options=list(LIGHTNING_SOURCES),translation_key='lightning_source',mode=selector.SelectSelectorMode.DROPDOWN))}),errors=errors)
    async def async_step_summary(self,user_input=None):
        errors={}
        if user_input is not None:
            if user_input.get('confirm') is not True:errors['base']='confirmation_required'
            else:
                from homeassistant.exceptions import ServiceValidationError
                try:self.config_entry.runtime_data.apply(self.draft(),self._revision,device_id=self._device or '',complete=True)
                except ServiceValidationError:errors['base']='revision_conflict'
                else:return self.async_create_entry(data=dict(self.config_entry.options))
        configured=sum(bool(s['entity']) or s['mode'] in ['auto','calculated'] for s in self.draft()['sources'].values() if s['mode']!='disabled')
        return self.async_show_form(step_id='summary',data_schema=vol.Schema({vol.Required('confirm',default=False):bool}),errors=errors,description_placeholders={'roles':str(configured),'revision':str(self._revision)})
    async def async_step_system(self,user_input=None):
        rt=self.config_entry.runtime_data
        return self.async_abort(reason='diagnostics_ready',description_placeholders={'registered':str(len(rt.registered)),'ready':str(rt.ready),'revision':str(self.config_entry.options.get('revision',0))})
    async def async_step_display(self,user_input=None):
        errors={}
        if user_input is not None:
            try:options=normalize_options({**self.config_entry.options,**user_input},self.hass)
            except ValueError:errors['base']='invalid_card'
            else:return self.async_create_entry(data=options)
        return self.async_show_form(step_id='display',data_schema=vol.Schema({vol.Required(CONF_SIDEBAR,default=self.config_entry.options.get(CONF_SIDEBAR,True)):bool,vol.Optional(CONF_CARD,default=dict(self.config_entry.options.get(CONF_CARD,{}))):selector.ObjectSelector()}),errors=errors)
    async def async_step_migration(self,user_input=None):
        from .migration import conflicts
        errors={};collision=conflicts(self.hass,self.config_entry)
        if user_input is not None:
            if collision:errors['base']='legacy_conflict'
            elif user_input.get('legacy_disabled') is not True or user_input.get('registry_verified') is not True:errors['base']='confirmation_required'
            else:
                self.hass.config_entries.async_update_entry(self.config_entry,data={**self.config_entry.data,'legacy_handover_confirmed':True})
                return self.async_create_entry(data={**self.config_entry.options,'handover_confirmed':True})
        return self.async_show_form(step_id='migration',data_schema=vol.Schema({vol.Required('legacy_disabled',default=False):bool,vol.Required('registry_verified',default=False):bool}),errors=errors,description_placeholders={'conflicts':str(len(collision))})
