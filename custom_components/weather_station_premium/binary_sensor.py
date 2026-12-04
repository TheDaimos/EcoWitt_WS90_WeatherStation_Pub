"""Native connectivity and derived meteorological evidence."""
from homeassistant.components.binary_sensor import BinarySensorEntity
from .entity import NativeEntity
from .model import ENTITIES

async def async_setup_entry(hass,entry,async_add_entities):
    async_add_entities(WspBinarySensor(entry.runtime_data,eid,meta) for eid,meta in ENTITIES.items() if meta['domain']=='binary_sensor')

class WspBinarySensor(NativeEntity,BinarySensorEntity):
    def __init__(self,runtime,eid,meta):super().__init__(runtime,eid,meta);self._attr_device_class=meta.get('device_class')
    @property
    def is_on(self):return self.runtime.state(self.key)[0]
