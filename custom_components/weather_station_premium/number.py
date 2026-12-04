"""Two existing heartbeat controls, backed by central native configuration."""
from homeassistant.components.number import NumberEntity,NumberMode
from homeassistant.const import EntityCategory
from .model import HELPERS
from .entity import NativeEntity

async def async_setup_entry(hass,entry,async_add_entities):async_add_entities(WspNumber(entry.runtime_data,k) for k in ['heartbeat_warn','heartbeat_offline'])

class WspNumber(NativeEntity,NumberEntity):
    _attr_entity_category=EntityCategory.CONFIG
    _attr_mode=NumberMode.BOX
    _attr_native_unit_of_measurement='s'
    def __init__(self,runtime,key):
        super().__init__(runtime,'number.wsp_'+key,{'unique_id':'native_'+key,'name':HELPERS[key]['label']});self.option=key
        self._attr_native_min_value=HELPERS[key]['min'];self._attr_native_max_value=HELPERS[key]['max'];self._attr_native_step=HELPERS[key]['step']
    @property
    def extra_state_attributes(self):return {}
    @property
    def native_value(self):return self.runtime.entry.options['configuration']['helpers'].get(self.option,HELPERS[self.option]['default'])
    async def async_set_native_value(self,value):await self.runtime.set_helper(self.option,value,self._context)
