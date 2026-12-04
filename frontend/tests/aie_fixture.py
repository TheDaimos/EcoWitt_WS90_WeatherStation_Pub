"""Execute the actual package Jinja in a small HA state facade.

This simulates template evaluation and binary delays, not HA Core, its entity
registry, recorder, event scheduler or restore-state persistence.
"""
import ast
import json
import math
from datetime import datetime, timezone
from pathlib import Path
from types import SimpleNamespace

import jinja2
import yaml


class States(dict):
    def __call__(self, entity):
        return self.get(entity, SimpleNamespace(state='unknown')).state

    def __getitem__(self, entity):
        return self.get(entity)


def number(value):
    try:
        return not isinstance(value, bool) and math.isfinite(float(value))
    except (ValueError, TypeError):
        return False


def as_float(value, default=0):
    try:
        return float(value)
    except (ValueError, TypeError):
        return default


def from_json(value, default=None):
    try:
        return json.loads(value)
    except (ValueError, TypeError):
        return default


def timestamp(value, default=0):
    if isinstance(value, datetime):
        return value.timestamp()
    if number(value):
        return float(value)
    try:
        return datetime.fromisoformat(value).timestamp()
    except (ValueError, TypeError):
        return default


class PackageFixture:
    def __init__(self):
        root = Path(__file__).resolve().parents[1]
        package = root / 'ecowitt_ws90_pkg.yaml'
        if not package.exists():
            package = root / 'ecowitt_ws90_pkg_v2_4_0.yaml'
        if not package.exists():
            package = root / 'ecowitt_ws90_pkg_v2_3_1.yaml'
        if not package.exists():
            package = root / 'ecowitt_ws90_pkg_v2_2_2.yaml'
        self.package = yaml.safe_load(package.read_text(encoding='utf-8'))
        self.entities = {e['default_entity_id']: e for b in self.package['template'] for kind in ('sensor', 'binary_sensor') for e in b.get(kind, []) if 'default_entity_id' in e}
        self.states = States()
        self.time = 1800000000
        self.delays = {}
        self.templates = {}
        self.env = jinja2.Environment(undefined=jinja2.StrictUndefined, trim_blocks=True, lstrip_blocks=True)
        self.env.filters.update(from_json=from_json, float=as_float, to_json=json.dumps,
            regex_match=lambda value,pattern: __import__('re').match(pattern,str(value)) is not None)
        self.env.globals.update(states=self.states, state_attr=self.attr, is_number=number,
            is_state=lambda eid, state: self.states(eid) == state,
            now=lambda: datetime.fromtimestamp(self.time, timezone.utc), as_timestamp=timestamp,
            as_datetime=lambda value: datetime.fromtimestamp(float(value), timezone.utc),
            atan=math.atan, sin=math.sin, sqrt=math.sqrt, log=math.log, pi=math.pi)
        for entity in self.entities.values():
            for value in [entity.get('state'), entity.get('availability'), *entity.get('attributes', {}).values()]:
                if isinstance(value, str) and ('{{' in value or '{%' in value):
                    self.env.parse(value)

    def put(self, entity, value, attrs=None, age=0):
        old = self.states[entity]
        instant = datetime.fromtimestamp(self.time - age, timezone.utc)
        self.states[entity] = SimpleNamespace(state=str(value), attributes=attrs or {},
            last_reported=instant, last_updated=instant,
            last_changed=old.last_changed if old and old.state == str(value) else instant)

    def attr(self, entity, key):
        return self.states[entity].attributes.get(key) if self.states[entity] else None

    def render(self, value, previous=None):
        if not isinstance(value, str) or not ('{{' in value or '{%' in value):
            return value
        if value not in self.templates:
            self.templates[value] = self.env.from_string(value)
        rendered = self.templates[value].render(this=previous).strip()
        try:
            return ast.literal_eval(rendered)
        except (ValueError, SyntaxError):
            return rendered

    def evaluate(self, eid):
        spec = self.entities[eid]
        old = self.states[eid]
        if not self.render(spec.get('availability', True), old):
            self.put(eid, 'unavailable')
            self.delays.pop(eid, None)
            return
        value = self.render(spec['state'], old)
        attrs = {key: self.render(value, old) for key, value in spec.get('attributes', {}).items()}
        if eid.startswith('binary_sensor.'):
            requested = 'on' if value else 'off'
            seconds = spec.get('delay_' + requested, {}).get('minutes', 0) * 60
            previous = old.state if old and old.state in ('on', 'off') else 'off'
            if requested != previous and seconds:
                target, since = self.delays.get(eid, (None, self.time))
                if target != requested:
                    since = self.time
                self.delays[eid] = (requested, since)
                value = requested if self.time - since >= seconds else previous
            else:
                value = requested
                self.delays.pop(eid, None)
        self.put(eid, value, attrs)

    def seed_real(self):
        for key in self.package.get('input_boolean', {}):
            self.put('input_boolean.' + key, 'off')
        self.put('input_select.wsp_aie_sensitivity', 'Normal')
        self.put('input_text.wsp_aie_parameters', '{}')
        self.put('input_number.wsp_heartbeat_warn', 120)
        self.put('input_number.wsp_heartbeat_offline', 300)
        values = {'temperatur': (4.6, '°C'), 'luftfeuchtigkeit': (97, '%'), 'taupunkt': (4.16, '°C'),
            'geschwindigkeit': (0, 'km/h'), 'geschwindigkeit_2': (0, 'km/h'),
            'niederschlagsmenge': (.8, 'mm'), 'beleuchtungsstarke': (0, 'lx'), 'uv_index': (0, ''), 'druck': (1034.4, 'hPa')}
        for key, (value, unit) in values.items():
            self.put('sensor.ws90_' + key, value, {'unit_of_measurement': unit}, age=3600)
        self.put('binary_sensor.ws90_feuchte', 'on', age=3600)
        self.put('sun.sun', 'below_horizon', {'elevation': -4.81})
        self.report()

    def report(self):
        self.put('sensor.ws90_signalstarke', -70, {'unit_of_measurement': 'dBm'})

    def tick(self, sample=False, pressure=False):
        if 'sensor.wetterstation_konfiguration_quellen' in self.entities:
            self.evaluate('sensor.wetterstation_konfiguration_quellen')
        for eid in ['sensor.wetterstation_ws90_heartbeat', 'sensor.wetterstation_aie_datenalter',
                    'sensor.wetterstation_ws90_kommunikation', 'binary_sensor.wetterstation_ws90_online',
                    'sensor.wetterstation_aie_eingangswerte', 'sensor.wetterstation_aie_parameter']:
            self.evaluate(eid)
        if sample:
            self.evaluate('sensor.wetterstation_aie_kurzfenster')
        if pressure:
            self.evaluate('sensor.wetterstation_aie_druckfenster')
        for eid in ['sensor.wetterstation_aie_merkmale', 'sensor.wetterstation_nebelpotenzial',
                    'sensor.wetterstation_kondensationspotenzial', 'sensor.wetterstation_datenqualitaet',
                    'binary_sensor.wetterstation_nebelverdacht', 'binary_sensor.wetterstation_glatteispotenzial',
                    'binary_sensor.wetterstation_lokale_dunkelheit', 'sensor.wetterstation_aie_bewertung',
                    'sensor.wetterstation_aie_bestaetigung', 'sensor.wetterstation_wetterzustand']:
            self.evaluate(eid)

    def advance(self, seconds, reports=True):
        for _ in range(seconds // 10):
            self.time += 10
            if reports:
                self.report()
            self.tick(sample=self.time % 60 == 0, pressure=self.time % 300 == 0)

