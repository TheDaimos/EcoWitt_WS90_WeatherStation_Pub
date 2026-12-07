"""Native WSP backend, platform lifecycle and the existing shared panel host."""
import hashlib
from pathlib import Path
from homeassistant.components import frontend
from homeassistant.components.http import StaticPathConfig
from homeassistant.exceptions import ConfigEntryError
from .bootstrap import normalize_options,panel_card
from .const import BUILD_PATH,CARD_LOADER_URL,CONF_SIDEBAR,DOMAIN,NAME,PANEL_ELEMENT,PANEL_PATH,STATIC_PATH,VERSION
from .migration import capture,conflicts
from .model import validate
from .runtime import RuntimeData
PLATFORMS=['sensor','binary_sensor','number','select','switch']

def build_id(root=Path(__file__).parent):
    """Short content hash of the shipped frontend (runtime manifest with all file hashes plus both hosts)."""
    digest=hashlib.sha256()
    for name in ('www/runtime-manifest.json','www/panel.js','www/card-loader.js'):digest.update((root/name).read_bytes())
    return digest.hexdigest()[:12]

def frontend_urls(state):
    base=f"{BUILD_PATH}/{state['build']}"
    return {'card_loader':f'{base}/card-loader.js','panel':f'{base}/panel.js'}

async def async_setup(hass,config):
    state=hass.data.setdefault(DOMAIN,{})
    if not state.get('static_registered'):
        www=str(Path(__file__).parent/'www');state['build']=await hass.async_add_executor_job(build_id)
        # Legacy path stays for existing manual resources; the loader and panel use the build path.
        await hass.http.async_register_static_paths([StaticPathConfig(STATIC_PATH,www,False),StaticPathConfig(f"{BUILD_PATH}/{state['build']}",www,False)])
        state['static_registered']=True
    if not state.get('api_registered'):
        from .api import register
        register(hass);state['api_registered']=True
    return True

async def async_migrate_entry(hass,entry):
    return entry.version==1

async def async_setup_entry(hass,entry):
    from homeassistant.helpers.storage import Store
    try:
        options,data=capture(hass,entry)
        options=normalize_options(options,hass)
        from homeassistant.helpers import entity_registry as er
        validate(options['configuration'],{x.entity_id for x in er.async_get(hass).entities.values() if x.config_entry_id==entry.entry_id})
    except (ValueError,TypeError) as err:raise ConfigEntryError('Ungültige native WSP-Konfiguration: '+str(err)) from err
    collision=conflicts(hass,entry)
    if collision:
        legacy=hass.states.get('sensor.wetterstation_konfiguration')
        snapshot={'legacy_state':{'state':legacy.state,'attributes':dict(legacy.attributes)} if legacy else None,'legacy_configuration':options.get('configuration'),'backup':options.get('backup'),'revision':options.get('revision',0),'registry_conflicts':collision,'entry_data':data}
        await Store(hass,1,f'{DOMAIN}.{entry.entry_id}.legacy_capture').async_save(snapshot)
        hass.config_entries.async_update_entry(entry,options=options,data={**data,'migration_status':'handover_required'})
        raise ConfigEntryError('Legacy-/Registry-Übergabe erforderlich. WSP-PKG gezielt deaktivieren, Original/HA-Backup behalten; Registry-/Statistik-Identitäten vor nativer Registrierung kontrollieren. Keine _2-Duplikate. Siehe V3.0.1-MIGRATION.md.')
    if data.get('migration_status')=='handover_required' and not data.get('legacy_handover_confirmed'):
        raise ConfigEntryError('Kontrollierte Legacy-Übergabe in den Integrationsoptionen ausdrücklich bestätigen.')
    if options!=dict(entry.options) or data!=dict(entry.data):hass.config_entries.async_update_entry(entry,options=options,data=data)
    state=hass.data.setdefault(DOMAIN,{})
    if options.get(CONF_SIDEBAR,True) and frontend.async_panel_exists(hass,PANEL_PATH):raise ConfigEntryError('Sidebar-Pfad ist bereits anderweitig belegt.')
    runtime=entry.runtime_data=RuntimeData(hass,entry)
    try:
        # V3.5.1: start inside the guard, so a failed start never leaves clock/state listeners running.
        await runtime.start()
        await hass.config_entries.async_forward_entry_setups(entry,PLATFORMS)
        runtime.loaded=True;runtime.refresh()
        if options.get(CONF_SIDEBAR,True):
            frontend.async_register_built_in_panel(hass,component_name='custom',sidebar_title=NAME,sidebar_icon='mdi:weather-partly-cloudy',frontend_url_path=PANEL_PATH,config={'card_config':panel_card(options),'integration_version':VERSION,'_panel_custom':{'name':PANEL_ELEMENT,'embed_iframe':False,'trust_external':False,'handle_safe_area':False,'module_url':frontend_urls(state)['panel']},'build':state.get('build')},require_admin=False)
            runtime.owns_panel=True;state['panel_entry']=entry.entry_id
        # Native card is available independently of the optional sidebar.
        if not state.get('card_loader_registered'):
            state['card_loader_url']=frontend_urls(state)['card_loader'] if state.get('build') else CARD_LOADER_URL
            frontend.add_extra_js_url(hass,state['card_loader_url'])
            state['card_loader_registered']=True
    except Exception:
        await runtime.stop();raise
    return True

async def async_unload_entry(hass,entry):
    runtime=entry.runtime_data
    if not await hass.config_entries.async_unload_platforms(entry,PLATFORMS):return False
    await runtime.stop()
    state=hass.data.get(DOMAIN,{})
    if state.pop('card_loader_registered',False):
        frontend.remove_extra_js_url(hass,state.get('card_loader_url',CARD_LOADER_URL))
    if runtime.owns_panel and hass.data.get(DOMAIN,{}).get('panel_entry')==entry.entry_id:
        if frontend.async_panel_exists(hass,PANEL_PATH):frontend.async_remove_panel(hass,PANEL_PATH,warn_if_unknown=False)
        hass.data[DOMAIN].pop('panel_entry',None);runtime.owns_panel=False
    return True
