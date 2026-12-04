"""Native derived sensors with original entity/statistics contracts."""
from datetime import datetime
from homeassistant.components.sensor import SensorEntity
from .entity import NativeEntity
from .model import ENTITIES

async def async_setup_entry(hass,entry,async_add_entities):
    async_add_entities(WspSensor(entry.runtime_data,eid,meta) for eid,meta in ENTITIES.items() if meta['domain']=='sensor')

class WspSensor(NativeEntity,SensorEntity):
    def __init__(self,runtime,eid,meta):
        super().__init__(runtime,eid,meta)
        self._attr_native_unit_of_measurement=meta.get('unit_of_measurement');self._attr_state_class=meta.get('state_class');self._attr_device_class=meta.get('device_class');self._attr_icon=meta.get('icon')
    @property
    def native_value(self):
        value=self.runtime.state(self.key)[0]
        return datetime.fromisoformat(value) if value is not None and self._attr_device_class=='timestamp' else value
