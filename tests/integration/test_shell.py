"""Focused real HA Core native installation/lifecycle/security/migration tests."""
from copy import deepcopy
from pathlib import Path
from types import SimpleNamespace
import pytest
from homeassistant.components import frontend
from homeassistant.config_entries import SOURCE_USER,ConfigEntryState
from homeassistant.data_entry_flow import FlowResultType
from homeassistant.helpers import entity_registry as er,device_registry as dr
from custom_components.weather_station_premium.const import DOMAIN,PANEL_PATH
from custom_components.weather_station_premium.model import ENTITIES,defaults

async def create(hass,options=None):
    start=await hass.config_entries.flow.async_init(DOMAIN,context={'source':SOURCE_USER})
    result=await hass.config_entries.flow.async_configure(start['flow_id'],{'show_sidebar_panel':True,**(options or {})})
    await hass.async_block_till_done()
    assert result['type'] is FlowResultType.CREATE_ENTRY,result
    entry=result['result'];assert entry.state is ConfigEntryState.LOADED
    return entry

async def test_fresh_native_install_no_package_helpers_or_yaml(hass,hass_client):
    config=Path(hass.config.config_dir);old=(config/'configuration.yaml').read_bytes() if (config/'configuration.yaml').exists() else None
    entry=await create(hass);rt=entry.runtime_data
    assert rt.ready
    assert set(ENTITIES)<=set(hass.states.async_entity_ids())
    assert not any(e.startswith(('input_boolean.wsp_','input_number.wsp_','input_select.wsp_','input_text.wsp_')) for e in hass.states.async_entity_ids())
    assert not list(config.glob('**/*pkg*.yaml')) and not (config/'packages').exists()
    if old is not None:assert (config/'configuration.yaml').read_bytes()==old
    assert hass.states.get('sensor.wetterstation_konfiguration').attributes['backend']=='native'
    assert hass.states.get('sensor.wetterstation_wetterzustand').attributes['backend_version']=='3.0.3'
    assert hass.states.get('sensor.wetterstation_regenzaehler').attributes['state_class']=='total_increasing'
    assert not any(e.endswith('_2') for e in rt.registered)
    client=await hass_client()
    response=await client.get('/api/brands/integration/weather_station_premium/icon.png?placeholder=no')
    assert response.status==200 and (await response.read()).startswith(b'\x89PNG\r\n\x1a\n')
    again=await hass.config_entries.flow.async_init(DOMAIN,context={'source':SOURCE_USER});assert again['type'] is FlowResultType.ABORT

async def test_shared_writer_revision_backup_source_change_and_persistence(hass):
    entry=await create(hass);rt=entry.runtime_data;cfg=deepcopy(entry.options['configuration'])
    cfg['sources']['temperature']={'entity':'sensor.synthetic_temperature','mode':'entity'}
    er.async_get(hass).async_get_or_create('sensor','synthetic','temperature',suggested_object_id='synthetic_temperature',original_name='Temperature')
    hass.states.async_set('sensor.synthetic_temperature','68',{'unit_of_measurement':'°F','device_class':'temperature'})
    rt.apply(cfg,0,request='one');await hass.async_block_till_done()
    assert entry.options['revision']==1 and entry.data['setup_complete']
    assert rt.engine.output['sensor.wetterstation_aie_eingangswerte'][1]['werte']['t']==20
    from custom_components.weather_station_premium.model import with_origins
    assert entry.options['backup']==with_origins(defaults(),fresh=True)
    with pytest.raises(Exception):rt.apply(cfg,0)
    assert entry.options['revision']==1
    saved=deepcopy(dict(entry.options));rt.engine.memory['since']={'cold':100}
    assert await hass.config_entries.async_unload(entry.entry_id);await hass.async_block_till_done()
    assert rt.closed and not rt.listeners and not rt.source_unsubs and not rt.unsubs
    assert not frontend.async_panel_exists(hass,PANEL_PATH)
    assert await hass.config_entries.async_setup(entry.entry_id);await hass.async_block_till_done()
    assert dict(entry.options)==saved and entry.runtime_data.ready
    assert entry.runtime_data.engine.memory['since']!={'cold':100} # current raw candidates own confirmation keys
    assert entry.data['legacy_import_version']==1

async def test_native_options_manual_23_roles_without_sidebar_and_abort(hass):
    entry=await create(hass,{'show_sidebar_panel':False});assert not frontend.async_panel_exists(hass,PANEL_PATH)
    er.async_get(hass).async_get_or_create('sensor','synthetic','manual',suggested_object_id='manual_temperature',original_name='Temperature')
    hass.states.async_set('sensor.manual_temperature','12',{'unit_of_measurement':'°C','device_class':'temperature'})
    flow=await hass.config_entries.options.async_init(entry.entry_id)
    result=await hass.config_entries.options.async_configure(flow['flow_id'],{'next_step_id':'sources'})
    assert result['step_id']=='sources' and len(result['data_schema'].schema)==62
    result=await hass.config_entries.options.async_configure(result['flow_id'],{'temperature':'sensor.manual_temperature','temperature_mode':'entity'})
    assert result['step_id']=='summary' and entry.options['revision']==0
    result=await hass.config_entries.options.async_configure(result['flow_id'],{'confirm':True});await hass.async_block_till_done()
    assert result['type'] is FlowResultType.CREATE_ENTRY and entry.options['configuration']['sources']['temperature']['entity']=='sensor.manual_temperature'
    assert entry.options['revision']==1
    before=deepcopy(dict(entry.options));complete=entry.data['setup_complete']
    abandoned=await hass.config_entries.options.async_init(entry.entry_id)
    abandoned=await hass.config_entries.options.async_configure(abandoned['flow_id'],{'next_step_id':'reinitialize'})
    assert abandoned['step_id']=='wizard' and dict(entry.options)==before and entry.data['setup_complete']==complete
    hass.config_entries.options.async_abort(abandoned['flow_id'])
    flow=await hass.config_entries.options.async_init(entry.entry_id)
    restored=await hass.config_entries.options.async_configure(flow['flow_id'],{'next_step_id':'restore'})
    assert restored['step_id']=='summary' and dict(entry.options)==before
    hass.config_entries.options.async_abort(restored['flow_id'])
    flow=await hass.config_entries.options.async_init(entry.entry_id)
    result=await hass.config_entries.options.async_configure(flow['flow_id'],{'next_step_id':'display'})
    result=await hass.config_entries.options.async_configure(result['flow_id'],{'show_sidebar_panel':True,'card_config':{'title':'Preserved layout','view':{'preset':'one_pager'}}})
    await hass.async_block_till_done();assert frontend.async_panel_exists(hass,PANEL_PATH)
    assert entry.options['configuration']['sources']['temperature']['entity']=='sensor.manual_temperature'

async def test_registry_discovery_ambiguity_units_and_manual_precedence(hass,hass_ws_client):
    entry=await create(hass);registry=er.async_get(hass);devices=dr.async_get(hass)
    device=devices.async_get_or_create(config_entry_id=entry.entry_id,identifiers={('synthetic','station')},name='Synthetic device')
    def add(uid,name,value,unit,dc=None,sc=None):
        item=registry.async_get_or_create('sensor','synthetic',uid,device_id=device.id,original_name=name)
        hass.states.async_set(item.entity_id,value,{'unit_of_measurement':unit,'device_class':dc,'state_class':sc});return item.entity_id
    t=add('outdoor','Outdoor temperature','unavailable','°C','temperature')
    add('wind_a','Windgeschwindigkeit','2','m/s','wind_speed');add('wind_b','Windgeschwindigkeit','3','m/s','wind_speed')
    rain=add('counter','Niederschlag kumulativ','3','mm','precipitation','total_increasing')
    add('rate','Regenrate','2','mm/h','precipitation_intensity')
    add('battery_voltage','Battery voltage','3.1','V','voltage')
    capacitor=add('capacitor','Capacitor voltage','4.5','V','voltage')
    battery=add('battery_percent','Battery','80','%','battery')
    humidity=add('humidity_percent','Humidity','95','%','humidity')
    uv=add('uv','UV Index','1.2','UVI')
    lux=add('lux','Illuminance','6000','lx','illuminance')
    from custom_components.weather_station_premium.discovery import inspect
    report=inspect(hass,entry,device.id);s=report['suggestions']
    assert s['temperature']['source']['entity']==t and s['temperature']['status']=='unavailable'
    assert s['wind_speed']['confidence']=='ambiguous' and not s['wind_speed']['source']['entity']
    assert s['rain']['source']['entity']==rain and s['rain_rate']['source']['entity']!=rain
    assert s['voltage']['source']['entity']==capacitor and s['battery']['source']['entity']==battery
    assert s['humidity']['source']['entity']==humidity and s['uv_index']['source']['entity']==uv and s['illuminance']['source']['entity']==lux
    er.async_get(hass).async_get_or_create('sensor','synthetic','override',suggested_object_id='manual_override',original_name='Temperature')
    hass.states.async_set('sensor.manual_override','5',{'unit_of_measurement':'°C','device_class':'temperature'})
    # Missing BTHome state_class is a cautious alternative, not a rate or a guessed _2.
    raw_rain=add('bthome_rain','Rain counter F582','7','mm','precipitation')
    generic_wind=add('bthome_speed','Speed F582','1','m/s')
    pressure=add('barometer','Pressure','1013','hPa','atmospheric_pressure')
    dew=add('dew','Dew point','4','°C','temperature')
    wet=add('wet','Wet bulb temperature','4','°C','temperature')
    light_dist=add('lightning_distance','Lightning distance','4','km','distance')
    foreign_dist=add('distance','Car distance','4','km','distance')
    report=inspect(hass,entry,device.id)
    ids=lambda k:{x['id'] for x in report['candidates'][k]}
    assert pressure in ids('pressure') and t not in ids('pressure')
    assert humidity in ids('humidity') and battery not in ids('humidity')
    assert dew in ids('dew_point') and dew not in ids('temperature') and wet not in ids('temperature')
    assert raw_rain in ids('rain') and raw_rain not in ids('rain_rate')
    assert generic_wind in ids('wind_speed') and generic_wind in ids('wind_gust')
    assert light_dist in ids('lightning_distance') and foreign_dist not in ids('lightning_distance')
    assert not any(x['id'] in ENTITIES for hits in report['candidates'].values() for x in hits)
    # Other-device candidates are manually accessible, never limited to selected station.
    external=registry.async_get_or_create('sensor','synthetic','other_pressure',original_name='Barometer 2')
    hass.states.async_set(external.entity_id,'1000',{'unit_of_measurement':'hPa','device_class':'atmospheric_pressure'})
    assert external.entity_id in {x['id'] for x in inspect(hass,entry,device.id)['candidates']['pressure']}
    bad=deepcopy(entry.options['configuration']);bad['sources']['pressure']={'entity':t,'mode':'entity'}
    with pytest.raises(Exception):entry.runtime_data.apply(bad,0)
    assert entry.options['revision']==0
    cfg=deepcopy(entry.options['configuration']);cfg['sources']['temperature']={'entity':'sensor.manual_override','mode':'entity'};entry.runtime_data.apply(cfg,0,device_id=device.id)
    assert inspect(hass,entry,device.id)['suggestions']['temperature']['source']['entity']=='sensor.manual_override'
    client=await hass_ws_client(hass);await client.send_json({'id':1,'type':'weather_station_premium/setup'})
    response=await client.receive_json();assert response['success'] and response['result']['device_id']==device.id

async def test_legacy_producer_blocks_before_native_registration(hass):
    from pytest_homeassistant_custom_component.common import MockConfigEntry
    legacy=defaults();legacy['parameters']['heat']=31
    hass.states.async_set('sensor.wetterstation_konfiguration','7',{'config':legacy,'backup':defaults()})
    registry=er.async_get(hass);registry.async_get_or_create('sensor','template','wsp_aie_state',suggested_object_id='wetterstation_wetterzustand')
    entry=MockConfigEntry(domain=DOMAIN,data={},options={'show_sidebar_panel':False},version=1);entry.add_to_hass(hass)
    assert not await hass.config_entries.async_setup(entry.entry_id);await hass.async_block_till_done()
    assert entry.state is ConfigEntryState.SETUP_ERROR
    assert entry.options['configuration']==__import__('custom_components.weather_station_premium.model',fromlist=['with_origins']).with_origins(legacy) and entry.options['revision']==7
    assert hass.states.get('sensor.wetterstation_konfiguration').state=='7'
    assert not any(e.platform==DOMAIN for e in registry.entities.values())
    assert entry.data['migration_status']=='handover_required'

async def test_admin_websocket_revision_and_native_helper_security(hass,hass_ws_client,hass_read_only_user):
    entry=await create(hass);client=await hass_ws_client(hass)
    await client.send_json({'id':1,'type':'weather_station_premium/setup'});response=await client.receive_json();assert response['success'] and response['result']['ready']
    cfg=deepcopy(entry.options['configuration']);cfg['helpers']['heartbeat_warn']=130
    await client.send_json({'id':2,'type':'weather_station_premium/apply','configuration':cfg,'expected_revision':0,'request':'admin-test'});response=await client.receive_json();assert response['success']
    assert entry.options['revision']==1 and entry.options['configuration']['helpers']['heartbeat_warn']==130
    cfg['helpers']['heartbeat_warn']=140
    await hass.services.async_call(DOMAIN,'apply_configuration',{'configuration':cfg,'expected_revision':1},blocking=True)
    assert entry.options['revision']==2
    refresh=await hass.auth.async_create_refresh_token(hass_read_only_user,"https://wsp-test.invalid")
    readonly=await hass_ws_client(hass,access_token=hass.auth.async_create_access_token(refresh))
    await readonly.send_json({'id':1,'type':'weather_station_premium/apply','configuration':cfg,'expected_revision':2});response=await readonly.receive_json();assert not response['success']
    from homeassistant.core import Context
    with pytest.raises(Exception):await entry.runtime_data.set_helper('pause',True,Context(user_id=hass_read_only_user.id))
    with pytest.raises(Exception):await hass.services.async_call(DOMAIN,'apply_configuration',{'configuration':cfg,'expected_revision':2},blocking=True,context=Context(user_id=hass_read_only_user.id))
    assert entry.options['revision']==2

async def test_optional_roles_upgrade_and_shared_discovery(hass):
    from pytest_homeassistant_custom_component.common import MockConfigEntry
    from custom_components.weather_station_premium.model import SOURCES,validate
    from custom_components.weather_station_premium.discovery import inspect
    legacy=defaults()
    for k,spec in SOURCES.items():
        if spec.get('optional_group'):legacy['sources'].pop(k)
    assert len(legacy['sources'])==22 # solar_radiation retired (operator decision, V3.5.x)
    legacy['parameters']['heat']=31
    entry=MockConfigEntry(domain=DOMAIN,data={'legacy_import_version':1,'setup_complete':True},options={'configuration':deepcopy(legacy),'backup':deepcopy(legacy),'revision':8,'show_sidebar_panel':False,'compatible_extra':{'preserved':True}},version=1)
    entry.add_to_hass(hass);assert await hass.config_entries.async_setup(entry.entry_id);await hass.async_block_till_done()
    assert len(entry.options['configuration']['sources'])==len(entry.options['backup']['sources'])==31
    assert entry.options['revision']==8 and entry.data['source_model_version']==2 and entry.data['setup_complete']
    assert entry.options['compatible_extra']=={'preserved':True}
    assert all({f:entry.options['configuration']['sources'][k][f] for f in ('entity','mode')}=={f:v[f] for f in ('entity','mode')} and entry.options['configuration']['sources'][k]['origin']=='legacy_unknown' for k,v in legacy['sources'].items())
    assert len(set(ENTITIES)&entry.runtime_data.registered)==32
    assert len(entry.runtime_data.registered)==37 # 32 outputs plus five existing configuration entities
    registry=er.async_get(hass)
    def add(uid,name,value,unit,dc):
        item=registry.async_get_or_create('sensor','synthetic',uid,original_name=name)
        hass.states.async_set(item.entity_id,value,{'unit_of_measurement':unit,'device_class':dc});return item.entity_id
    co=add('co','Carbon monoxide','0','ppm','carbon_monoxide')
    co2=add('co2','Carbon dioxide','800','ppm','carbon_dioxide')
    voc=add('voc','VOC concentration','25','ppb','volatile_organic_compounds_parts')
    index=add('voc_index','VOC Index','90',None,None)
    mass=add('tvoc_mass','TVOC mass','30','µg/m³','volatile_organic_compounds')
    pm=add('pm25','PM2.5','3','µg/m³','pm25')
    indoor=add('inside','Indoor temperature','unavailable','°C','temperature')
    outdoor=add('outside','Outdoor temperature','5','°C','temperature')
    found=inspect(hass,entry);ids=lambda k:{x['id'] for x in found['candidates'][k]}
    assert co in ids('co') and co2 not in ids('co') and co2 in ids('co2') and co not in ids('co2')
    assert voc in ids('voc') and index not in ids('voc') and mass not in ids('voc')
    assert pm in ids('pm25') and pm not in ids('pm10')
    assert indoor in ids('indoor_temperature') and outdoor not in ids('indoor_temperature') and indoor not in ids('temperature')
    old=deepcopy(dict(entry.options));cfg=deepcopy(entry.options['configuration']);cfg['sources']['co2']={'entity':co2,'mode':'entity'}
    entry.runtime_data.apply(cfg,8,complete=True);await hass.async_block_till_done()
    assert entry.options['revision']==9 and entry.options['backup']==old['configuration']
    assert entry.runtime_data.engine.output['sensor.wetterstation_ws90_kommunikation'][0]=='deaktiviert'
    assert entry.runtime_data.engine.output['sensor.wetterstation_aie_merkmale'][1]['werte']['input_expected']==2 # existing sun/dew auto defaults only
    flow=await hass.config_entries.options.async_init(entry.entry_id)
    result=await hass.config_entries.options.async_configure(flow['flow_id'],{'next_step_id':'sources'})
    assert len(result['data_schema'].schema)==62
    for k in ['indoor_temperature','indoor_humidity','indoor_dew_point','co','co2','voc','pm25','pm10']:assert k in {str(x) for x in result['data_schema'].schema}
    hass.config_entries.options.async_abort(result['flow_id'])
    assert entry.options['revision']==9

async def test_native_dashboard_auto_module_without_sidebar(hass,hass_client):
    entry=await create(hass,{'show_sidebar_panel':False})
    # V3.5.1: loader is served below the content-derived build path (cache invalidation per build).
    from custom_components.weather_station_premium import build_id
    CARD_LOADER_URL=hass.data[DOMAIN]['card_loader_url']
    assert CARD_LOADER_URL==f'/weather_station_premium_build/{build_id()}/card-loader.js'
    assert not frontend.async_panel_exists(hass,PANEL_PATH)
    manager=hass.data[frontend.DATA_EXTRA_MODULE_URL]
    assert CARD_LOADER_URL in manager.urls
    assert sum(url==CARD_LOADER_URL for url in manager.urls)==1
    client=await hass_client()
    response=await client.get(CARD_LOADER_URL)
    assert response.status==200 and b"customElements.get('home-assistant')" in await response.read()
    assert await hass.config_entries.async_unload(entry.entry_id)
    await hass.async_block_till_done()
    assert CARD_LOADER_URL not in manager.urls
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    assert CARD_LOADER_URL in manager.urls
    assert not frontend.async_panel_exists(hass,PANEL_PATH)

async def test_runtime_memory_with_retired_solar_role_starts(hass):
    """V3.5.1: a runtime store written by an older build still names solar_radiation."""
    from homeassistant.helpers.storage import Store
    entry=await create(hass);rt=entry.runtime_data
    assert await hass.config_entries.async_unload(entry.entry_id);await hass.async_block_till_done()
    store=Store(hass,1,f'{DOMAIN}.{entry.entry_id}.runtime');saved=await store.async_load()
    signature=saved['engine'].setdefault('source_signature',{});signature['solar_radiation']={'entity':'sensor.old_solar','mode':'entity'}
    await store.async_save(saved)
    assert await hass.config_entries.async_setup(entry.entry_id);await hass.async_block_till_done()
    assert entry.state is ConfigEntryState.LOADED and entry.runtime_data.ready
    assert 'solar_radiation' not in entry.runtime_data.engine.memory['source_signature']
    assert frontend.async_panel_exists(hass,PANEL_PATH)

# ---- WSP-PROD (2026-12-09 PROD acceptance V3.5.6 FINAL; fixed in DEV V3.6.12) -------------------------------------
async def _blitzortung(hass,title,prefix,*,counter_unit='↯',counter_disabled=False,with_counter=True):
    """Anonymised fixture of real Blitzortung V1.9.0 metadata (two locations, UTF-8 unit unchanged)."""
    from pytest_homeassistant_custom_component.common import MockConfigEntry
    from homeassistant.helpers.entity_registry import RegistryEntryDisabler
    source=MockConfigEntry(domain='blitzortung',title=title,data={});source.add_to_hass(hass)
    registry=er.async_get(hass);devices=dr.async_get(hass)
    device=devices.async_get_or_create(config_entry_id=source.entry_id,identifiers={('blitzortung',source.entry_id)},name=title)
    ids={}
    for role,name,value,attrs in [('distance','Lightning distance','unknown',{'unit_of_measurement':'km','device_class':'distance'}),('azimuth','Lightning azimuth','unknown',{'unit_of_measurement':'°'}),('counter','Lightning counter','0',{'unit_of_measurement':counter_unit,'state_class':'total_increasing'})]:
        if role=='counter' and not with_counter:continue
        item=registry.async_get_or_create('sensor','blitzortung',source.entry_id+'-'+role,config_entry=source,device_id=device.id,suggested_object_id=prefix+'_'+role,original_name=name,disabled_by=RegistryEntryDisabler.USER if role=='counter' and counter_disabled else None)
        if not (role=='counter' and counter_disabled):hass.states.async_set(item.entity_id,value,attrs)
        ids[role]=item.entity_id
    return source,ids

async def test_prod_005_006_blitzortung_counter_unit_and_location_groups(hass):
    entry=await create(hass)
    from custom_components.weather_station_premium.discovery import inspect,validate_assignments,score
    home,h=await _blitzortung(hass,'Home','home_lightning')
    radar,g=await _blitzortung(hass,'Gewitterradar','zz_custom_renamed')  # individually renamed entity IDs
    report=inspect(hass,entry);ids=lambda k:{x['id'] for x in report['candidates'][k]}
    # PROD-005: the ↯ counter is a valid counter for both locations; unknown distance/azimuth stay selectable
    assert {h['counter'],g['counter']}<=ids('lightning_counter')
    assert {h['distance'],g['distance']}<=ids('lightning_distance') and {h['azimuth'],g['azimuth']}<=ids('lightning_azimuth')
    assert all(x['status']=='unavailable' for x in report['candidates']['lightning_distance'] if x['id'] in (h['distance'],g['distance']))
    # PROD-006: groups come from the real config entries (not from ID prefixes), both offered, none chosen arbitrarily
    groups={x['title']:x for x in report['lightning_groups']}
    assert set(groups)=={'Home','Gewitterradar'} and groups['Home']['id']==home.entry_id and groups['Gewitterradar']['id']==radar.entry_id
    assert groups['Home']['roles']=={'lightning_distance':h['distance'],'lightning_counter':h['counter'],'lightning_azimuth':h['azimuth']} and groups['Home']['complete']
    assert groups['Gewitterradar']['roles']['lightning_counter']==g['counter'] and not groups['Gewitterradar']['missing']
    assert not report['suggestions']['lightning_counter']['source']['entity'] # two equivalent locations: no arbitrary choice
    # validation accepts the ↯ counter exactly; an incompatible unit or a disabled entity is refused
    cfg=deepcopy(entry.options['configuration'])
    for r,k in [('lightning_distance','distance'),('lightning_counter','counter'),('lightning_azimuth','azimuth')]:cfg['sources'][r]={'entity':g[k],'mode':'entity'}
    cfg['lightning']['enabled']=True
    validate_assignments(hass,entry,cfg)
    entry.runtime_data.apply(cfg,0);await hass.async_block_till_done()
    assert entry.options['configuration']['sources']['lightning_counter']['entity']==g['counter']
    status=entry.runtime_data.engine.output['sensor.wetterstation_blitzaktivitaet'][1]['ereignis']['source_status']
    assert status=='no_event' # unknown distance is no lightning and no phantom event
    _,bad=await _blitzortung(hass,'Fremd','other_site',counter_unit='km')
    report=inspect(hass,entry);assert bad['counter'] not in {x['id'] for x in report['candidates']['lightning_counter']} # km is no counter
    _,off=await _blitzortung(hass,'Aus','disabled_site',counter_disabled=True)
    _,part=await _blitzortung(hass,'Teil','partial_site',with_counter=False)
    report=inspect(hass,entry)
    hit=[x for x in report['candidates']['lightning_counter'] if x['id']==off['counter']];assert hit and hit[0]['status']=='disabled'
    partial=[x for x in report['lightning_groups'] if x['title']=='Teil'][0]
    assert not partial['complete'] and partial['missing']==['lightning_counter'] and 'lightning_counter' not in partial['roles']
    bad_cfg=deepcopy(entry.options['configuration']);bad_cfg['sources']['lightning_counter']={'entity':bad['counter'],'mode':'entity'}
    with pytest.raises(Exception):entry.runtime_data.apply(bad_cfg,1)

async def test_prod_005_counter_runtime_reset_and_unknown(hass):
    from custom_components.weather_station_premium.engine import Engine
    from custom_components.weather_station_premium.model import defaults
    import time
    cfg=defaults();cfg['sources']['lightning_distance']={'entity':'sensor.d','mode':'entity'};cfg['sources']['lightning_counter']={'entity':'sensor.c','mode':'entity'};cfg['lightning']['enabled']=True
    e=Engine(cfg,None);now=time.time()
    S=lambda s,a,ts:SimpleNamespace(state=s,attributes=a,last_reported=SimpleNamespace(timestamp=lambda:ts),last_changed=SimpleNamespace(timestamp=lambda:ts),last_updated=SimpleNamespace(timestamp=lambda:ts))
    class L(dict):
        def get(self,k):return dict.get(self,k)
    states=L({'sensor.d':S('unknown',{'unit_of_measurement':'km'},now),'sensor.c':S('5',{'unit_of_measurement':'↯','state_class':'total_increasing'},now)})
    e.startup=False;r=e.lightning(states,now);assert r['counter']==5 and not r['active']
    states['sensor.c']=S('0',{'unit_of_measurement':'↯'},now+1);r=e.lightning(states,now+1);assert r['counter']==0 and not r['active'] and r['pending']==0 # reset is no lightning
    states['sensor.c']=S('unknown',{'unit_of_measurement':'↯'},now+2);r=e.lightning(states,now+2);assert r['source_status']=='no_event' and not r['active']

async def test_prod_009_indoor_dew_point_backend(hass):
    entry=await create(hass);registry=er.async_get(hass)
    def add(uid,name,value,unit,dc):
        item=registry.async_get_or_create('sensor','synthetic',uid,original_name=name)
        hass.states.async_set(item.entity_id,value,{'unit_of_measurement':unit,'device_class':dc});return item.entity_id
    t=add('room_t','Wohnzimmer Temperatur','21.76','°C','temperature');rh=add('room_rh','Wohnzimmer Luftfeuchtigkeit','50.69','%','humidity')
    from custom_components.weather_station_premium.discovery import inspect
    s=inspect(hass,entry)['suggestions']['indoor_dew_point']['source']
    assert s=={'entity':'','mode':'auto','origin':'calculated'} # calculated by default when nothing measures it
    legacy=deepcopy(entry.options['configuration']);legacy['sources']['indoor_dew_point']={'entity':'','mode':'disabled'} # pre-V3.6.12 default, no origin
    entry.runtime_data.apply(legacy,0);await hass.async_block_till_done()
    assert inspect(hass,entry)['suggestions']['indoor_dew_point']['source']['mode']=='auto' # empty legacy default is no deliberate choice
    cfg=deepcopy(entry.options['configuration'])
    cfg['sources']['indoor_temperature']={'entity':t,'mode':'entity'};cfg['sources']['indoor_humidity']={'entity':rh,'mode':'entity'};cfg['sources']['indoor_dew_point']={'entity':'','mode':'auto'}
    entry.runtime_data.apply(cfg,1);await hass.async_block_till_done();rt=entry.runtime_data
    import math
    a=math.log(.5069)+17.625*21.76/(243.04+21.76);expected=243.04*a/(17.625-a)
    room=lambda:rt.engine.output['sensor.wetterstation_aie_eingangswerte'][1]['innenraum']
    assert room()['taupunkt_quelle']=='berechnet' and abs(room()['taupunkt']-expected)<.01 and 10.9<room()['taupunkt']<11.2
    for value,origin in [('unavailable','grundlage_fehlt'),('0','grundlage_fehlt'),('101','grundlage_fehlt'),('unknown','grundlage_fehlt')]:
        hass.states.async_set(rh,value,{'unit_of_measurement':'%','device_class':'humidity'});rt.refresh()
        assert room()['taupunkt'] is None and room()['taupunkt_quelle']==origin,(value,room())
    hass.states.async_set(rh,'100',{'unit_of_measurement':'%','device_class':'humidity'});hass.states.async_set(t,'68',{'unit_of_measurement':'°F','device_class':'temperature'});rt.refresh()
    assert abs(room()['taupunkt']-20)<.01 # °F normalised; RH 100 % → dew point = temperature
    measured=add('room_dp','Wohnzimmer Taupunkt','9.5','°C','temperature')
    cfg=deepcopy(entry.options['configuration']);cfg['sources']['indoor_dew_point']={'entity':measured,'mode':'entity'};rt.apply(cfg,2);await hass.async_block_till_done()
    assert room()['taupunkt']==9.5 and room()['taupunkt_quelle']=='entität'
    cfg=deepcopy(entry.options['configuration']);cfg['sources']['indoor_dew_point']={'entity':'','mode':'disabled'};rt.apply(cfg,3);await hass.async_block_till_done()
    assert room()['taupunkt'] is None and room()['taupunkt_quelle']=='deaktiviert' and entry.options['configuration']['sources']['indoor_dew_point']['origin']=='disabled'
    assert inspect(hass,entry)['suggestions']['indoor_dew_point']['source']['mode']=='disabled' # a deliberate 'disabled' is never overridden

async def test_prod_002_008_device_categories_and_semantic_filter(hass):
    entry=await create(hass);registry=er.async_get(hass);devices=dr.async_get(hass)
    from pytest_homeassistant_custom_component.common import MockConfigEntry
    def dev(name,platform):
        source=MockConfigEntry(domain=platform,title=name,data={});source.add_to_hass(hass)
        return source,devices.async_get_or_create(config_entry_id=source.entry_id,identifiers={(platform,name)},name=name)
    def add(device,platform,source,uid,name,value,unit,dc=None,**kw):
        item=registry.async_get_or_create('sensor',platform,uid,config_entry=source,device_id=device.id,original_name=name,**kw)
        hass.states.async_set(item.entity_id,value,{'unit_of_measurement':unit,'device_class':dc});return item.entity_id
    s1,station=dev('SBWS-90CM F582','bthome')
    for uid,n,v,u,dc in [('t','Temperature','5','°C','temperature'),('h','Humidity','90','%','humidity'),('w','Wind speed','2','m/s','wind_speed'),('g','Wind gust','3','m/s','wind_speed'),('p','Pressure','1013','hPa','atmospheric_pressure'),('l','Illuminance','100','lx','illuminance')]:add(station,'bthome',s1,uid,n,v,u,dc)
    s2,aqara=dev('Aqara OG Wohnzimmer','zha');room=add(aqara,'zha',s2,'rt','Temperatur Wohnzimmer','21','°C','temperature');add(aqara,'zha',s2,'rh','Luftfeuchtigkeit Wohnzimmer','50','%','humidity')
    from homeassistant.const import EntityCategory
    s3,switch=dev('Aqara Taster Flur','zha');tech=add(switch,'zha',s3,'devt','Device temperature Wohnzimmer','24','°C','temperature',entity_category=EntityCategory.DIAGNOSTIC)
    s4,phone=dev('iPhone Christian','mobile_app');add(phone,'mobile_app',s4,'press','Pressure','1010','hPa','atmospheric_pressure');add(phone,'mobile_app',s4,'hum','Humidity','40','%','humidity')
    s5,stat=dev('Statistik','statistics');trend=add(stat,'statistics',s5,'tmin','Temperatur Wohnzimmer Minimum','18','°C','temperature')
    s6,tom=dev('Tomorrow.io','tomorrowio');co=add(tom,'tomorrowio',s6,'co','Carbon monoxide','0.2','ppm','carbon_monoxide')
    from custom_components.weather_station_premium.discovery import inspect
    report=inspect(hass,entry);cat={d['name']:d['category'] for d in report['devices']}
    assert cat['SBWS-90CM F582']=='station' and cat['Aqara OG Wohnzimmer']=='suitable' and cat['iPhone Christian']=='other'
    assert report['devices'][0]['name']=='SBWS-90CM F582' # stations first
    assert {d['name']:d['integration'] for d in report['devices']}['SBWS-90CM F582']=='bthome'
    c={x['id']:x for x in report['candidates']['indoor_temperature']}
    assert c[room]['rank']>=60 and not c[room]['technical']
    assert c[tech]['technical'] and c[tech]['rank']<40 and 'keine Raummessung' in c[tech]['reason']
    assert c[trend]['technical']
    assert room not in {x['id'] for x in report['candidates']['temperature']} # indoor never outdoor
    cos={x['id']:x for x in report['candidates']['co']};assert cos[co]['service'] and 'keine lokale Messung' in cos[co]['reason'] and co not in {x['id'] for x in report['candidates']['co2']}

# ---- V3.6.14: Blitzortung on real DEV – "Schritt 4 meldet deaktiviert" (cause: step-4 text only; backend stays armed) ----
def _lx(e,states,now):
    return e.lightning(states,now)
def _bo_engine(prefix='gewitterradar',enabled=True,radius=30,timeout=10):
    from custom_components.weather_station_premium.engine import Engine
    from custom_components.weather_station_premium.model import defaults
    cfg=defaults()
    for r in ('distance','counter','azimuth'):cfg['sources']['lightning_'+r]={'entity':f'sensor.{prefix}_lightning_{r}','mode':'entity'}
    cfg['lightning'].update(enabled=enabled,radius_km=radius,timeout_minutes=timeout)
    e=Engine(cfg,None);e.startup=False;return e
class _St:
    def __init__(self,state,unit,ts,**attrs):
        from datetime import datetime,timezone
        self.state=state;self.attributes={'unit_of_measurement':unit,**attrs};t=datetime.fromtimestamp(ts,timezone.utc)
        self.last_reported=self.last_changed=self.last_updated=t
def _bo_states(prefix,now,count,distance='unknown',azimuth='unknown',dist_ts=None,count_ts=None,**kw):
    return {f'sensor.{prefix}_lightning_counter':_St(str(count),'↯',count_ts or now,state_class='total_increasing'),
            f'sensor.{prefix}_lightning_distance':_St(str(distance),'km',dist_ts or now),
            f'sensor.{prefix}_lightning_azimuth':_St(str(azimuth),'°',dist_ts or now),**kw}

async def test_v3614_01_assigned_counter0_unknown_is_ready_waiting(hass):
    entry=await create(hass);_,ids=await _blitzortung(hass,'Gewitterradar','gewitterradar')
    cfg=deepcopy(entry.options['configuration'])
    for r in ('distance','counter','azimuth'):cfg['sources']['lightning_'+r]={'entity':ids[r],'mode':'entity'}
    cfg['lightning'].update(enabled=True,radius_km=25,timeout_minutes=20)
    entry.runtime_data.apply(cfg,0);await hass.async_block_till_done();rt=entry.runtime_data
    state,attrs=rt.engine.output['sensor.wetterstation_blitzaktivitaet']
    assert state=='idle' and attrs['ereignis']['configured'] and attrs['ereignis']['source_status']=='no_event' and not attrs['ereignis']['active']
    assert attrs['ereignis']['last_near_km'] is None # unknown is never 0 km
    assert not any('Gewitter' in m for m in rt.engine.output['sensor.wetterstation_aie_bewertung'][1].get('nicht_bewertbar',[]) or [])
    # 08: HA restart without lightning events – configuration, radius and delay survive, detection stays armed
    assert await hass.config_entries.async_reload(entry.entry_id);await hass.async_block_till_done()
    rt=entry.runtime_data;rt.refresh();state,attrs=rt.engine.output['sensor.wetterstation_blitzaktivitaet']
    assert state=='idle' and attrs['ereignis']['source_status']=='no_event' and not attrs['ereignis']['active']
    assert entry.options['configuration']['lightning']=={**entry.options['configuration']['lightning'],'enabled':True,'radius_km':25,'timeout_minutes':20}
    # 06 (entity level): unavailable vs. missing entity are reported separately
    hass.states.async_set(ids['counter'],'unavailable',{'unit_of_measurement':'↯'});rt.refresh()
    assert rt.engine.output['sensor.wetterstation_blitzaktivitaet'][1]['ereignis']['source_status']=='unavailable'
    hass.states.async_remove(ids['counter']);rt.refresh()
    assert rt.engine.output['sensor.wetterstation_blitzaktivitaet'][1]['ereignis']['source_status']=='missing'
    hass.states.async_set(ids['counter'],'0',{'unit_of_measurement':'↯','state_class':'total_increasing'});await hass.async_block_till_done()
    assert rt.engine.output['sensor.wetterstation_blitzaktivitaet'][1]['ereignis']['source_status']=='no_event' # recovers by itself (state listener)

async def test_v3614_02_to_05_first_strike_radius_and_expiry():
    import time
    e=_bo_engine(radius=30,timeout=10);P='gewitterradar';t=int(time.time())-3600 # whole seconds: datetime round-trip of fractional stamps can land a hair after 'now'
    r=e.lightning(_bo_states(P,t,0),t);assert r['source_status']=='no_event' and not r['active']
    # 02/03 first valid strike after the wizard, inside the radius
    r=e.lightning(_bo_states(P,t+10,1,12.4,215,dist_ts=t+10,count_ts=t+10),t+10)
    assert r['active'] and r['last_near_km']==12.4 and r['last_near_azimuth']==215 and r['source_status']=='ready',repr(r)
    # 04 strike outside the radius does not extend or create activity
    r=e.lightning(_bo_states(P,t+20,2,80,90,dist_ts=t+20,count_ts=t+20),t+20)
    assert r['active'] and r['last_near_km']==12.4 # still the earlier near strike within the delay
    e2=_bo_engine(radius=30,timeout=10);e2.lightning(_bo_states(P,t,0),t)
    r=e2.lightning(_bo_states(P,t+10,1,80,90,dist_ts=t+10,count_ts=t+10),t+10);assert not r['active'] and r['last_near_km'] is None and r['source_status']=='ready'
    # 05 after the delay activity ends; Blitzortung returns to unknown → ready/waiting again, nothing invented
    later=t+10+10*60+1
    r=e.lightning(_bo_states(P,later,2,dist_ts=later,count_ts=t+20),later)
    assert not r['active'] and r['source_status']=='no_event'

async def test_v3614_06_07_09_10_outage_disabled_other_site_invalid_distance():
    import time
    t=int(time.time())-3600
    # 06 communication outage and automatic recovery: a strike after recovery is detected without re-setup
    e=_bo_engine();P='gewitterradar'
    e.lightning(_bo_states(P,t,3),t)
    down=_bo_states(P,t+10,3);down[f'sensor.{P}_lightning_counter']=_St('unavailable','↯',t+10)
    r=e.lightning(down,t+10);assert r['source_status']=='unavailable' and not r['active']
    r=e.lightning(_bo_states(P,t+20,3),t+20);assert r['source_status']=='no_event'
    r=e.lightning(_bo_states(P,t+30,4,8,10,dist_ts=t+30,count_ts=t+30),t+30);assert r['active'] and r['last_near_km']==8
    # 07 detection disabled by the operator: never active, status disabled, entities stay assigned
    e=_bo_engine(enabled=False);e.lightning(_bo_states(P,t,0),t)
    r=e.lightning(_bo_states(P,t+10,1,5,10,dist_ts=t+10,count_ts=t+10),t+10)
    assert r['source_status']=='disabled' and not r['active'] and not r['configured'] and r['distance_entity']==f'sensor.{P}_lightning_distance'
    # 09 a differing Blitzortung location (renamed entity IDs) works the same way
    e=_bo_engine(prefix='zz_custom_renamed');Q='zz_custom_renamed';e.lightning(_bo_states(Q,t,7),t)
    r=e.lightning(_bo_states(Q,t+10,8,20,300,dist_ts=t+10,count_ts=t+10),t+10);assert r['active'] and r['last_near_km']==20
    # 10 counter rises but the distance is missing/invalid: no event and never 0 km
    for bad in ('unknown','unavailable','abc','-3'):
        e=_bo_engine();e.lightning(_bo_states(P,t,0),t)
        r=e.lightning(_bo_states(P,t+10,1,bad,dist_ts=t+10,count_ts=t+10),t+10)
        assert not r['active'] and r['last_near_km'] is None,(bad,r)
        assert r['source_status'] in ({'no_event'} if bad=='unknown' else {'unavailable'} if bad=='unavailable' else {'invalid_distance'}),(bad,r['source_status'])

async def test_v370_reset_menu_labels_and_restore_preserves_identity(hass):
    import json,pathlib
    base=pathlib.Path(__file__).parents[2]/'custom_components'/'weather_station_premium'
    for fn in ['strings.json','translations/de.json','translations/en.json']:
        init=json.loads((base/fn).read_text())['options']['step']['init']
        assert init['menu_options']['wizard']=='Einrichtung erneut durchlaufen'
        assert init['menu_options']['reinitialize']=='Sensorzuordnung zurücksetzen …'
        assert init['menu_options']['restore']=='Letzte Zuordnung wiederherstellen …'
        assert 'automatisch gesichert' in init['description'] and 'Entitäts-IDs' in init['description']
    entry=await create(hass,{'show_sidebar_panel':False,'card_config':{'title':'Keep me'}})
    reg=er.async_get(hass);reg.async_get_or_create('sensor','synthetic','manual',suggested_object_id='manual_temperature',original_name='Temperature')
    hass.states.async_set('sensor.manual_temperature','12',{'unit_of_measurement':'°C','device_class':'temperature'})
    owned=lambda:sorted((x.unique_id,x.entity_id) for x in reg.entities.values() if x.config_entry_id==entry.entry_id)
    identities=owned();assert identities
    flow=await hass.config_entries.options.async_init(entry.entry_id)
    assert flow['type'] is FlowResultType.MENU and flow['menu_options']==['wizard','station','sources','parameters','display','system','reinitialize','restore']
    first=deepcopy(entry.options['configuration'])
    r=await hass.config_entries.options.async_configure(flow['flow_id'],{'next_step_id':'sources'})
    r=await hass.config_entries.options.async_configure(r['flow_id'],{'temperature':'sensor.manual_temperature','temperature_mode':'entity'})
    r=await hass.config_entries.options.async_configure(r['flow_id'],{'confirm':True});await hass.async_block_till_done()
    assert entry.options['backup']==first and entry.options['revision']==1
    changed=deepcopy(entry.options['configuration'])
    flow=await hass.config_entries.options.async_init(entry.entry_id)
    r=await hass.config_entries.options.async_configure(flow['flow_id'],{'next_step_id':'restore'})
    assert r['step_id']=='summary' and entry.options['configuration']==changed
    r=await hass.config_entries.options.async_configure(r['flow_id'],{'confirm':True});await hass.async_block_till_done()
    assert r['type'] is FlowResultType.CREATE_ENTRY
    assert entry.options['configuration']['sources']['temperature']==first['sources']['temperature']
    assert entry.options['backup']==changed and entry.options['revision']==2
    assert entry.options['card_config']['title']=='Keep me' and owned()==identities

async def test_v372_additive_states_from_measurements_only():
    from custom_components.weather_station_premium.engine import extra_states
    from custom_components.weather_station_premium.model import HIDES,defaults
    assert extra_states(27,12,5,10,1,40)==['summer_day']
    assert extra_states(27,17,5,10,1,40)==['muggy']                      # muggy, therefore no "Sommertag"
    assert extra_states(31,21,5,10,1,40,heat=30)==['muggy']               # hot: "Hitze" takes over from "Sommertag"
    assert extra_states(10,5,12,34,None,None)==['gusty']
    assert extra_states(10,5,20,34,None,None)==[]                         # gusts only 14 km/h above the mean
    assert extra_states(10,5,40,80,None,None)==[]                         # storm gusts are a separate state
    assert extra_states(18,8,3,5,6.2,35)==['uv_high'] and extra_states(18,8,3,5,6.2,8)==[] and extra_states(18,8,3,5,2.9,35)==[]
    assert extra_states(None,None,None,None,None,None)==[]                # missing values: nothing invented
    assert {'summer_day','muggy','gusty','uv_high'}<=set(HIDES) and all(defaults()['helpers']['hide_'+k] is False for k in ('summer_day','muggy','gusty','uv_high'))
