"""Read-only, once-only legacy capture. Never delete or re-key HA identities."""
from copy import deepcopy
import json
from homeassistant.helpers import entity_registry as er
from .model import ENTITIES,HELPERS,defaults,validate,numeric,with_origins

def conflicts(hass,entry):
    registry=er.async_get(hass);result=[]
    unique={v['unique_id'] for v in ENTITIES.values()}
    for item in registry.entities.values():
        if item.config_entry_id==entry.entry_id:continue
        if item.entity_id in ENTITIES or item.unique_id in unique:
            result.append({'entity_id':item.entity_id,'platform':item.platform,'unique_id':item.unique_id,'reason':'foreign_registry_identity','unit':getattr(item,'unit_of_measurement',None)})
    registered={x['entity_id'] for x in result}
    own_ids={x.entity_id for x in registry.entities.values() if x.config_entry_id==entry.entry_id}
    for eid in ENTITIES:
        if eid not in own_ids and eid not in registered and hass.states.get(eid) is not None:
            result.append({'entity_id':eid,'reason':'legacy_or_foreign_active_state'})
    return result

def capture(hass,entry):
    """Preserve native values; collect a validated legacy candidate only once."""
    if entry.data.get('legacy_import_version')==1:
        options=dict(entry.options);data={**entry.data,'source_model_version':2}
        if options.get('configuration') is not None:options['configuration']=with_origins(validate(options['configuration']))
        if options.get('backup',{}).get('schema')==1:options['backup']=with_origins(validate(options['backup']))
        return options,data
    options=dict(entry.options);data={**entry.data,'legacy_import_version':1};native=options.get('configuration')
    state=hass.states.get('sensor.wetterstation_konfiguration');legacy=deepcopy(dict(state.attributes)) if state else {}
    if native is None:
        candidate=legacy.get('config')
        if not isinstance(candidate,dict) or candidate.get('schema')!=1:
            candidate=defaults();sources=legacy.get('legacy',{}).get('sources',{})
            sources={**options.get('bootstrap_entities',{}),**sources}
            for role,eid in sources.items():
                if role in candidate['sources'] and isinstance(eid,str):candidate['sources'][role]={'entity':eid,'mode':'entity' if eid else 'disabled'}
            for key,spec in HELPERS.items():
                eid='input_select.wsp_aie_sensitivity' if key=='sensitivity' else 'input_number.wsp_'+key if 'min' in spec else 'input_boolean.wsp_aie_'+key
                obj=hass.states.get(eid)
                if obj is None or obj.state in ['unknown','unavailable']:continue
                if key=='sensitivity':
                    if obj.state in ['Normal','Gering','Hoch']:candidate['helpers'][key]=obj.state
                elif 'min' in spec:
                    n=numeric(obj.state)
                    if n is not None and spec['min']<=n<=spec['max']:candidate['helpers'][key]=n
                elif obj.state in ['on','off']:candidate['helpers'][key]=obj.state=='on'
            if candidate['helpers']['heartbeat_offline']<candidate['helpers']['heartbeat_warn']+10:
                candidate['helpers']['heartbeat_warn']=120;candidate['helpers']['heartbeat_offline']=300
                data['legacy_heartbeat_group']='invalid_skipped'
            from .model import HIDES
            for key in HIDES:
                obj=hass.states.get('input_boolean.wsp_aie_hide_'+key)
                if obj and obj.state in ['on','off']:candidate['helpers']['hide_'+key]=obj.state=='on'
            for key in ['parameters','effects']:
                obj=hass.states.get('input_text.wsp_aie_'+key)
                if obj:
                    try:candidate[key]=json.loads(obj.state)
                    except (ValueError,TypeError):pass
        try:
            options['configuration']=validate(candidate)
            options['revision']=int(state.state) if state and state.state.isdigit() else 0
            backup=legacy.get('backup',{})
            try:options['backup']=validate(backup) if isinstance(backup,dict) and backup.get('schema')==1 else {}
            except ValueError:options['backup']={};data['legacy_backup_invalid']=True
            data['setup_complete']=bool(legacy.get('config',{}).get('schema')==1)
            data['legacy_capture']='validated' if state else 'no_legacy_state'
        except ValueError:
            # Invalid coupled imports are not repaired, persisted or allowed to
            # overwrite a native model. A local operator can review the snapshot.
            options['configuration']=defaults();options.setdefault('revision',0);options.setdefault('backup',{})
            data.update(legacy_capture='invalid_requires_review',setup_complete=False)
    else:options['configuration']=validate(native)
    options['configuration']=with_origins(options['configuration'],fresh=native is None and not state)
    if options.get('backup',{}).get('schema')==1:options['backup']=with_origins(options['backup'])
    data['source_model_version']=2
    data.setdefault('setup_complete',False)
    return options,data
