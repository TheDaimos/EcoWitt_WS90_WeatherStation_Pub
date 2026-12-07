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
