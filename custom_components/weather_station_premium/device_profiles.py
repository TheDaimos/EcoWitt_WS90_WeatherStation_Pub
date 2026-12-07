"""Data-driven, read-only identification of weather station registry entries."""
import json
import re
from pathlib import Path
from .model import SOURCES, UNITS

PROFILES = json.loads((Path(__file__).parent / 'device_profiles.json').read_text(encoding='utf-8'))['profiles']

def suffix(profile, item):
    if getattr(item, 'platform', None) != profile['identify']['integration']:
        return None
    pattern = profile['identify']['fingerprint']['unique_id_pattern']
    match = re.fullmatch(pattern, getattr(item, 'unique_id', '') or '', re.IGNORECASE)
    return match.group('suffix').lower() if match else None

def identify(device, entries):
    if device is None:
        return None
    matches = []
    for profile in PROFILES:
        rules = profile['identify']
        if not all(re.search(rule['device_name_regex'], getattr(device, 'name', '') or '') for rule in rules['all_of']):
            continue
        identifiers = {suffix(profile, item) for item in entries if item.device_id == device.id}
        if set(rules['fingerprint']['required_unique_id_suffixes']) <= identifiers:
            matches.append(profile)
    return matches[0] if len(matches) == 1 else None

def profile_score(profile, role, item, state):
    if profile is None:
        return None
    ident = suffix(profile, item)
    if ident is None:
        return None
    spec = profile['roles'].get(role)
    # A recognized profile must never cross-wire two of its known sensor roles.
    if not spec or ident != spec['suffix']:
        return (0, '') if any(ident == x['suffix'] for x in profile['roles'].values()) and role in profile['roles'] else None
    if item.entity_id.split('.')[0] != spec.get('domain', 'sensor'):
        return 0, ''
    attrs = state.attributes if state else {}
    expected = spec.get('expect', {})
    dc = attrs.get('device_class') or getattr(item, 'device_class', None) or getattr(item, 'original_device_class', None)
    classes = expected.get('device_class')
    if isinstance(classes, str):
        classes = [classes]
    if classes and dc and dc not in classes:
        return 0, ''
    unit = attrs.get('unit_of_measurement', getattr(item, 'unit_of_measurement', None))
    units = UNITS.get(SOURCES[role]['kind'])
    if units is not None and unit not in units:
        # Keep a registry-only candidate visible, but do not auto-select an unknown unit.
        return (60, 'Geräteprofil; Einheit prüfen') if unit is None else (0, '')
    return 110, 'Geräteprofil: ' + profile['id'] + ' · ' + ident
