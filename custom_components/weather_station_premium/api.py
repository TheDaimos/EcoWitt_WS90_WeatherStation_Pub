"""Authenticated admin-only setup/configuration commands; no file API."""
import voluptuous as vol
from homeassistant.components import websocket_api
from .const import DOMAIN

def runtime(hass):
    from homeassistant.config_entries import ConfigEntryState
    entries=hass.config_entries.async_entries(DOMAIN)
    if not entries or entries[0].state is not ConfigEntryState.LOADED:raise ValueError('Native Integration wird initialisiert oder benötigt eine kontrollierte Migration.')
    return entries[0].runtime_data

@websocket_api.websocket_command({vol.Required('type'):'weather_station_premium/setup',vol.Optional('device_id'):vol.Any(str,None),vol.Optional('replace',default=False):bool})
@websocket_api.require_admin
@websocket_api.async_response
async def ws_setup(hass,connection,msg):
    try:
        from .discovery import inspect
        rt=runtime(hass)
        selected=msg.get('device_id',rt.entry.options.get('station_device'))
        if 'device_id' not in msg and selected:
            from homeassistant.helpers import device_registry as dr
            if dr.async_get(hass).async_get(selected) is None:selected=None
        result={**rt.status(),**inspect(hass,rt.entry,selected,replace=msg.get('replace',False))}
    except ValueError as err:connection.send_error(msg['id'],'not_ready',str(err));return
    connection.send_result(msg['id'],result)

@websocket_api.websocket_command({vol.Required('type'):'weather_station_premium/apply',vol.Required('configuration'):dict,vol.Required('expected_revision'):vol.All(int,vol.Range(min=0)),vol.Optional('request',default=''):str,vol.Optional('device_id'):vol.Any(str,None),vol.Optional('complete',default=True):bool})
@websocket_api.require_admin
@websocket_api.async_response
async def ws_apply(hass,connection,msg):
    from homeassistant.exceptions import ServiceValidationError
    try:
        rt=runtime(hass)
        if msg.get('device_id'):
            from homeassistant.helpers import device_registry as dr
            if dr.async_get(hass).async_get(msg['device_id']) is None:raise ValueError('Gerät ist nicht mehr vorhanden.')
        result=rt.apply(msg['configuration'],msg['expected_revision'],request=msg['request'],device_id=msg.get('device_id'),complete=msg['complete'])
    except (ValueError,ServiceValidationError) as err:connection.send_error(msg['id'],'invalid_configuration',str(err));return
    connection.send_result(msg['id'],result)

def register(hass):
    websocket_api.async_register_command(hass,ws_setup);websocket_api.async_register_command(hass,ws_apply)
    async def apply_service(call):
        from homeassistant.exceptions import ServiceValidationError
        if call.context.user_id:
            user=await hass.auth.async_get_user(call.context.user_id)
            if user is None or not user.is_admin:raise ServiceValidationError('Nur HA-Administratoren können konfigurieren.')
        rt=runtime(hass)
        rt.apply(call.data['configuration'],call.data['expected_revision'],request=call.data.get('request','automation'),complete=rt.entry.data.get('setup_complete',False))
    hass.services.async_register(DOMAIN,'apply_configuration',apply_service,schema=vol.Schema({vol.Required('configuration'):dict,vol.Required('expected_revision'):vol.All(int,vol.Range(min=0)),vol.Optional('request',default='automation'):str}))
