"""Execute the actual RuntimeData.apply method with a minimal HA registry/entry shim.
Not HA Core, Recorder or a real installation. Native validation stays real.
"""
import ast,copy,importlib,json,sys,types
from pathlib import Path
R=Path(__file__).resolve().parents[1];package=types.ModuleType('_wsp306');package.__path__=[str(R/'custom_components/weather_station_premium')];sys.modules[package.__name__]=package
model=importlib.import_module('_wsp306.model')
for name in ['homeassistant','homeassistant.helpers','homeassistant.helpers.entity_registry','homeassistant.helpers.device_registry','homeassistant.helpers.area_registry']:sys.modules[name]=types.ModuleType(name)
registry=types.SimpleNamespace(entities={},async_get=lambda eid:None);sys.modules['homeassistant.helpers.entity_registry'].async_get=lambda hass:registry
importlib.import_module('_wsp306.discovery') # real changed-assignment validator
tree=ast.parse((R/'custom_components/weather_station_premium/runtime.py').read_text(encoding='utf-8'));method=next(n for n in next(n for n in tree.body if isinstance(n,ast.ClassDef) and n.name=='RuntimeData').body if isinstance(n,ast.FunctionDef) and n.name=='apply');method.decorator_list=[]
class Rejected(Exception):pass
scope={'__name__':'_wsp306.runtime_contract','__package__':'_wsp306','deepcopy':copy.deepcopy,'validate':model.validate,'ServiceValidationError':Rejected}
exec(compile(ast.Module(body=[method],type_ignores=[]),'actual RuntimeData.apply','exec'),scope)
entry=types.SimpleNamespace(entry_id='fixture',options={'configuration':model.defaults(),'revision':4,'station_device':'existing-device'},data={'setup_complete':False})
def update(item,**fields):
 for key,value in fields.items():setattr(item,key,value)
state=types.SimpleNamespace(entry=entry,hass=types.SimpleNamespace(config_entries=types.SimpleNamespace(async_update_entry=update),states=types.SimpleNamespace(get=lambda _:None)),engine=types.SimpleNamespace(reconfigure=lambda _:None),subscribe=lambda:None,refresh=lambda:None,status=lambda:{'revision':entry.options['revision'],'configuration':copy.deepcopy(entry.options['configuration'])})
old=copy.deepcopy(entry.options['configuration']);candidate=copy.deepcopy(old);candidate['sources']['temperature']={'entity':'','mode':'disabled'}
# Use a genuinely changed but valid calculated source, requiring no external registry.
candidate['sources']['dew_point']={'entity':'','mode':'calculated'}
result=scope['apply'](state,candidate,4,request='one-role',device_id='existing-device',complete=False)
assert result['revision']==5 and entry.options['backup']==old and entry.options['station_device']=='existing-device' and entry.data['setup_complete'] is False
snapshot=copy.deepcopy(entry.options)
try:scope['apply'](state,candidate,4,request='duplicate',device_id='wrong',complete=True);raise AssertionError('stale revision accepted')
except Rejected:pass
assert entry.options==snapshot
bad=copy.deepcopy(candidate);bad['sources']['temperature']={'entity':'sensor.nonexistent','mode':'entity'}
try:scope['apply'](state,bad,5,request='invalid');raise AssertionError('bad external role accepted')
except Rejected:pass
assert entry.options==snapshot
out=R/'deliveries/V3.0.6/qa/writer.json';out.parent.mkdir(parents=True,exist_ok=True);out.write_text(json.dumps({'passed':True,'execution':'actual unchanged RuntimeData.apply + actual model/discovery, synthetic HA registry/entry shim','cases':['single revision and real prior backup','station_device and setup_complete retained','stale revision cannot duplicate or overwrite','invalid external mapping rejected atomically'],'real_HA_Core':False},indent=2)+'\n');print('PASS actual native writer contract (HA shim)')
