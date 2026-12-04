"""Native sensitivity selector; no input_select YAML required."""
from homeassistant.components.select import SelectEntity
from homeassistant.const import EntityCategory
from .entity import NativeEntity

async def async_setup_entry(hass,entry,async_add_entities):async_add_entities([WspSelect(entry.runtime_data)])

class WspSelect(NativeEntity,SelectEntity):
    _attr_entity_category=EntityCategory.CONFIG
    _attr_options=['Normal','Gering','Hoch']
    def __init__(self,runtime):super().__init__(runtime,'select.wsp_aie_sensitivity',{'unique_id':'native_sensitivity','name':'WSP AIE Empfindlichkeit'})
    @property
    def extra_state_attributes(self):return {}
    @property
    def current_option(self):return self.runtime.entry.options['configuration']['helpers'].get('sensitivity','Normal')
    async def async_select_option(self,option):await self.runtime.set_helper('sensitivity',option,self._context)
