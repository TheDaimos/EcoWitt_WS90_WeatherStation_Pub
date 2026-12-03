"""Validate anonymized migration snapshots and actual Jinja; simulated HA only."""
import ast
import hashlib
import json
import re
import runpy
import sys
from pathlib import Path
from types import SimpleNamespace

import yaml

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'docs/analysis/v2_2_2'
sys.path.insert(0, str(ROOT / 'frontend/tests'))
import aie_fixture

BaseFixture = aie_fixture.PackageFixture
package = yaml.safe_load((OUT / 'ecowitt_ws90_pkg_v2_2_2_anonymisiert.yaml').read_text(encoding='utf-8'))
entities = {e['default_entity_id']: e for b in package['template'] for kind in ('sensor','binary_sensor') for e in b.get(kind,[]) if 'default_entity_id' in e}
specs = ast.literal_eval(re.search(r'{%\s*set specs\s*=\s*(\{.*?\})\s*%}', entities['sensor.wetterstation_aie_eingangswerte']['attributes']['werte']).group(1))
generic = BaseFixture()
generic_specs = ast.literal_eval(re.search(r'{%\s*set specs\s*=\s*(\{.*?\})\s*%}', generic.entities['sensor.wetterstation_aie_eingangswerte']['attributes']['werte']).group(1))
mapping = {generic_specs[key][0]: specs[key][0] for key in specs}
prefixes = re.findall(r"entity_id\.startswith\('([^']+)'\)", entities['sensor.wetterstation_ws90_heartbeat']['state'])
assert len(prefixes) == 2
# Only the test facade generates this synthetic RSSI source; it is not in the PKG.
mapping['sensor.ws90_signalstarke'] = prefixes[0] + 'validation_rssi'


class AnalysisStates(aie_fixture.States):
    def __getitem__(self, entity):
        return dict.get(self, mapping.get(entity, entity))

    def __setitem__(self, entity, value):
        entity = mapping.get(entity, entity)
        value.entity_id = entity
        dict.__setitem__(self, entity, value)

    def __call__(self, entity):
        obj = self[entity]
        return obj.state if obj else 'unknown'

    def __getattr__(self, domain):
        return [obj for eid, obj in dict.items(self) if eid.startswith(domain + '.')]


class AnalysisFixture(BaseFixture):
    def __init__(self):
        super().__init__()
        self.package = package
        self.entities = entities
        self.states = AnalysisStates()
        self.env.globals['states'] = self.states
        self.templates.clear()


checks = []


def passed(name):
    checks.append({'test': name, 'passed': True})
    print('PASS: ' + name)


f = AnalysisFixture()
def parse_all(value):
    if isinstance(value, dict):
        for item in value.values(): parse_all(item)
    elif isinstance(value, list):
        for item in value: parse_all(item)
    elif isinstance(value, str) and ('{{' in value or '{%' in value):
        f.env.parse(value)
parse_all(package)
old = yaml.safe_load((OUT / 'ecowitt_ws90_pkg_v2_1_1_anonymisiert.yaml').read_text(encoding='utf-8'))
parse_all(old)
old_entities = {e['default_entity_id']: e for b in old['template'] for kind in ('sensor','binary_sensor') for e in b.get(kind,[]) if 'default_entity_id' in e}
assert len(old_entities) == 24
assert all(entities[eid]['unique_id'] == entry['unique_id'] for eid,entry in old_entities.items())
assert package['template'][0]['sensor'][0] == old['template'][0]['sensor'][0]
assert len(specs) == 10
for domain in ('input_boolean','input_number','input_text','input_select'):
    assert old[domain].keys() <= package[domain].keys()
assert sum(len(old[domain]) for domain in ('input_boolean','input_number','input_text','input_select')) == 36
passed('Anonymized old/new YAML/Jinja; 24 template identities, 10 raw mappings, 36 helper keys and original rain counter')

aie_fixture.PackageFixture = AnalysisFixture
for name in ['test-aie-heartbeat.py', 'test-aie-pkg.py']:
    runpy.run_path(str(ROOT / 'frontend/tests' / name), run_name='__main__')
    passed('Anonymized mappings execute complete ' + name)
aie_fixture.PackageFixture = BaseFixture

# Only matching real-device reports can keep the station online.
f = AnalysisFixture(); f.seed_real(); f.tick()
f.time += 400
f.put('sensor.unrelated_device_rssi', -50)
f.put('sun.sun', 'below_horizon', {'elevation': -4.81})
f.put('input_number.wsp_heartbeat_warn', 120)
f.tick()
assert f.states('sensor.wetterstation_ws90_kommunikation') == 'offline'
f.put(prefixes[0] + 'validation_extra', 0)
f.tick()
assert f.states('sensor.wetterstation_ws90_kommunikation') == 'online'
assert f.attr('sensor.wetterstation_ws90_heartbeat', 'quelle') == prefixes[0] + 'validation_extra'
f.time += 400
f.put(prefixes[0] + 'validation_restored', 1, {'restored': True})
f.put(prefixes[0] + 'validation_unavailable', 'unavailable')
f.put(prefixes[0] + 'validation_future', 1, age=-3600)
f.tick()
assert f.states('sensor.wetterstation_ws90_kommunikation') == 'offline'
f.put(prefixes[1] + 'validation_binary', 'off')
f.tick()
assert f.states('sensor.wetterstation_ws90_kommunikation') == 'online'
assert f.attr('sensor.wetterstation_ws90_heartbeat', 'quelle') == prefixes[1] + 'validation_binary'
f.time += 50
f.put(prefixes[1] + 'validation_binary', 'off')
f.tick()
assert f.attr('sensor.wetterstation_ws90_heartbeat', 'timestamp') == f.time
passed('Original device-prefix scan: RSSI/additional sensors, unchanged binary reports, unrelated/restored/unavailable/future rejection')

# Evaluate the actual initialization expressions for an upgrade whose marker
# is new but whose two helper states already exist. HA Restore State itself
# is deliberately not simulated here.
f = AnalysisFixture(); f.seed_real()
f.put('input_number.wsp_heartbeat_warn', 90)
f.put('input_number.wsp_heartbeat_offline', 450)
f.tick(); f.time += 100; f.tick()
assert f.states('sensor.wetterstation_ws90_kommunikation') == 'eingeschraenkt'
assert f.attr('sensor.wetterstation_ws90_kommunikation', 'warn_seconds') == 90
assert f.attr('sensor.wetterstation_ws90_kommunikation', 'offline_seconds') == 450
auto = package['automation'][-1]
assert f.render(auto['conditions'][0]['value_template']) is True
assert f.render(auto['actions'][0]['wait_template']) is True
assert auto['actions'][0]['timeout'] == '00:00:30'
for action in auto['actions']:
    if action.get('action') == 'input_number.set_value':
        eid = action['target']['entity_id']
        assert f.render(action['data']['value']) == (90 if eid.endswith('_warn') else 450)
        f.put(eid, f.render(action['data']['value']))
f.put('input_boolean.wsp_heartbeat_initialized', 'on')
assert f.render(auto['conditions'][0]['value_template']) is False
assert all('initial' not in cfg for cfg in package['input_number'].values())
for action in auto['actions']:
    if action.get('action') == 'input_number.set_value':
        eid = action['target']['entity_id']; f.put(eid, 'unavailable')
        assert f.render(action['data']['value']) == (120 if eid.endswith('_warn') else 300)
passed('Upgrade initialization retains restored 90/450 thresholds before marker exists; unavailable fallback 120/300; no restart reset')

for actual, target in zip(['ws90_kommunikation', 'ws90_heartbeat', 'ws90_datenalter'], ['sensor.wetterstation_ws90_kommunikation','sensor.wetterstation_ws90_heartbeat','sensor.wetterstation_aie_datenalter']):
    f.evaluate('sensor.wetterstation_wetterzustand')
    assert str(f.attr('sensor.wetterstation_wetterzustand', actual)) == f.states(target)
passed('Three legacy dashboard diagnostic attribute names remain available')

# Compare all template entities not intentionally specialized for the migration.
def normalized(value):
    if isinstance(value, str):
        for generic_id, personal_id in sorted(mapping.items(), key=lambda item: -len(item[1])):
            value = value.replace("'" + personal_id + "'", "'" + generic_id + "'")
        return value
    if isinstance(value, dict): return {key: normalized(item) for key,item in value.items()}
    if isinstance(value, list): return [normalized(item) for item in value]
    return value

for eid, spec in entities.items():
    if eid in ('sensor.wetterstation_ws90_heartbeat', 'sensor.wetterstation_ws90_kommunikation'):
        continue
    left = normalized(spec)
    right = generic.entities[eid].copy()
    left.pop('unique_id', None); right.pop('unique_id', None)
    if eid == 'sensor.wetterstation_wetterzustand':
        for key in ('ws90_kommunikation','ws90_heartbeat','ws90_datenalter'):
            left['attributes'].pop(key)
    assert left == right, eid
passed('All other V2.2.2 template logic identical after source mapping and retained identities')

report = {'version': '2.2.2 DEV', 'scope': 'Anonymized migration snapshots plus actual Jinja; simulated HA state facade',
          'tests': checks, 'real_HA_iPad_acceptance': 'pending',
          'snapshot_sha256': {path.name: hashlib.sha256(path.read_text(encoding='utf-8').encode('utf-8')).hexdigest() for path in sorted(OUT.glob('*.yaml'))}}
(OUT / 'VALIDATION.json').write_text(json.dumps(report, indent=2) + '\n', encoding='utf-8')
print(json.dumps({'checks_passed': len(checks), 'real_HA_iPad_acceptance': 'pending'}, indent=2))
