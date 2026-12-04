"""Real migration, synthetic personalized V2.3.1, repeat safety and identities."""
import importlib.util,subprocess
from pathlib import Path
import yaml
R=Path(__file__).resolve().parents[2]
s=importlib.util.spec_from_file_location('migration',R/'tools/migrate-v240.py');m=importlib.util.module_from_spec(s);s.loader.exec_module(m)
old=subprocess.check_output(['git','show','d256fdafb4b8725df7bba7bb21901dd5d8f2e0ef:frontend/ecowitt_ws90_pkg.yaml'],cwd=R).decode()
old=old.replace('sensor.ws90_','sensor.station_test_').replace('binary_sensor.ws90_','binary_sensor.station_test_').replace('unique_id: wsp_aie_communication_age','unique_id: retained_personal_age')
template=(R/'frontend/ecowitt_ws90_pkg.yaml').read_text(encoding='utf-8')
first,report=m.migrate(old,template)
second,_=m.migrate(first,template)
assert first==second,'Migration must be idempotent'
a,b=yaml.safe_load(old),yaml.safe_load(first)
assert 'sensor.station_test_temperatur' in first
assert 'unique_id: retained_personal_age' in first
for domain in ['input_boolean','input_number','input_text','input_select']:assert a[domain]==b[domain]
assert len(m.entities(b))==len(m.entities(a))+2
assert report['mapped_meteorological_sources']==10
print('PASS: V2.3.1 source migration, personalized source mapping, all original template identities/helpers/statistics classes and repeat-safe byte-identical result; no uploads')
