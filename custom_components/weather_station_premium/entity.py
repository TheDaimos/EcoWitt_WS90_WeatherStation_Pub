"""Shared non-polling native entity lifecycle; no placeholder HA states."""
from homeassistant.helpers.entity import Entity

class NativeEntity(Entity):
    _attr_should_poll=False
    def __init__(self,runtime,eid,meta):
        self.runtime=runtime;self.entity_id=eid;self.key=eid
        self._attr_unique_id=meta['unique_id'];self._attr_name=meta['name']
        self._attr_device_info={'identifiers':{('weather_station_premium',runtime.entry.entry_id)},'name':'Weather Station Premium','manufacturer':'Weather Station Premium','model':'Native AIE','sw_version':'3.0.1 DEV'}
        self._meta=meta
    async def async_added_to_hass(self):
        self.runtime.listeners.add(self.async_write_ha_state);self.runtime.registered.add(self.key)
        self.async_on_remove(lambda:self.runtime.listeners.discard(self.async_write_ha_state))
        self.async_on_remove(lambda:self.runtime.registered.discard(self.key))
        if self.runtime.loaded:self.runtime.refresh()
    @property
    def available(self):return self.runtime.state(self.key)[0] is not None if self._meta.get('has_availability') else True
    @property
    def extra_state_attributes(self):return self.runtime.state(self.key)[1]
