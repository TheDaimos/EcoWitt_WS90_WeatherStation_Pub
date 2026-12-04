"""Only established pause/effect controls need native switch entities."""
from homeassistant.components.switch import SwitchEntity
from homeassistant.const import EntityCategory
from .entity import NativeEntity
from .model import HELPERS

async def async_setup_entry(hass,entry,async_add_entities):async_add_entities(WspSwitch(entry.runtime_data,k) for k in ['pause','effects_off'])

class WspSwitch(NativeEntity,SwitchEntity):
    _attr_entity_category=EntityCategory.CONFIG
    def __init__(self,runtime,key):super().__init__(runtime,'switch.wsp_aie_'+key,{'unique_id':'native_'+key,'name':HELPERS[key]['label']});self.option=key
    @property
    def extra_state_attributes(self):return {}
    @property
    def is_on(self):return self.runtime.entry.options['configuration']['helpers'].get(self.option,False)
    async def async_turn_on(self,**kwargs):await self.runtime.set_helper(self.option,True,self._context)
    async def async_turn_off(self,**kwargs):await self.runtime.set_helper(self.option,False,self._context)
