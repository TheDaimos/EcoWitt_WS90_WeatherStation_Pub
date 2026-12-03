"""V2.2.2 actual package Jinja regression; simulated HA, not a live installation."""
from aie_fixture import PackageFixture

f = PackageFixture()
f.seed_real()
f.tick(sample=True, pressure=True)
assert f.states('sensor.wetterstation_ws90_kommunikation') == 'online'
raw = f.attr('sensor.wetterstation_aie_eingangswerte', 'werte')
assert len(raw) == 11 and all(value is not None for value in raw.values()), raw
metrics = f.attr('sensor.wetterstation_aie_merkmale', 'werte')
assert metrics['dew_delta'] == .44 and metrics['wet_bulb'] == 4.2, metrics
assert metrics['wind_now'] == metrics['gust_now'] == metrics['lux'] == metrics['uv'] == 0
assert metrics['input_valid'] == 11 and metrics['rain5'] is None and metrics['wind10'] is None
assert f.states('sensor.wetterstation_datenqualitaet') == 'ausreichend'
assert f.states('sensor.wetterstation_kondensationspotenzial') == 'hoch'
assert 'dew_possible' in f.attr('sensor.wetterstation_aie_bewertung', 'zustaende')
assert f.states('sensor.wetterstation_wetterzustand') == 'unknown'
f.advance(120)
assert f.states('binary_sensor.wetterstation_lokale_dunkelheit') == 'on'
assert f.attr('sensor.wetterstation_wetterzustand', 'licht') == 'dark'
assert f.attr('sensor.wetterstation_aie_merkmale', 'werte')['sun_elevation'] == -4.81
f.advance(60)
assert f.states('sensor.wetterstation_wetterzustand') == 'dew_possible'
assert f.attr('sensor.wetterstation_aie_merkmale', 'werte')['wind10'] is None
f.advance(480)
assert f.states('sensor.wetterstation_wetterzustand') == 'fog_possible'
assert f.attr('sensor.wetterstation_aie_merkmale', 'werte')['wind10'] == 0
print('PASS: 11 real inputs, old unchanged values, valid zeros, dew independent of windows, darkness at twilight, single fog persistence')

# No WS90 report: exact threshold boundaries, then explicit historical gaps.
last = f.time
f.time = last + 120
f.tick()
assert f.states('sensor.wetterstation_ws90_kommunikation') == 'online'
f.time = last + 121
f.tick()
assert f.states('sensor.wetterstation_ws90_kommunikation') == 'eingeschraenkt'
assert f.attr('sensor.wetterstation_aie_eingangswerte', 'werte')['w'] == 0
f.time = last + 300
f.tick()
assert f.states('sensor.wetterstation_ws90_kommunikation') == 'eingeschraenkt'
f.time = last + 301
f.tick(sample=True, pressure=True)
assert f.states('sensor.wetterstation_ws90_kommunikation') == 'offline'
assert f.states('binary_sensor.wetterstation_ws90_online') == 'off'
assert f.states('sensor.wetterstation_wetterzustand') == 'unavailable'
assert all(value is None for value in f.attr('sensor.wetterstation_aie_eingangswerte', 'werte').values())
assert all(value is None for value in f.attr('sensor.wetterstation_aie_kurzfenster', 'samples')[-1][1:])
f.time += 9
f.report()
f.tick(sample=True)
assert f.states('sensor.wetterstation_ws90_kommunikation') == 'online'
assert f.attr('sensor.wetterstation_aie_merkmale', 'werte')['wind10'] is None
assert f.attr('sensor.wetterstation_aie_merkmale', 'werte')['rain5'] is None
f.advance(660)
assert f.attr('sensor.wetterstation_aie_merkmale', 'werte')['wind10'] == 0
assert f.attr('sensor.wetterstation_aie_merkmale', 'werte')['rain5'] == 0
print('PASS: 120/300-second boundaries, degraded live values, offline suspension, explicit gaps and genuine window recovery')

# Source validation stays independent from the communication check.
f.put('sensor.ws90_temperatur', 0, {'unit_of_measurement': 'bananas'})
f.put('sensor.ws90_druck', 3000, {'unit_of_measurement': 'hPa'})
f.put('sensor.ws90_uv_index', 0, {'unit_of_measurement': 'bananas'})
f.tick()
raw = f.attr('sensor.wetterstation_aie_eingangswerte', 'werte')
assert raw['t'] is None and raw['p'] is None and raw['uv'] is None
assert f.states('sensor.wetterstation_ws90_kommunikation') == 'online'
assert f.states('sensor.wetterstation_datenqualitaet') == 'eingeschraenkt'
f.put('input_boolean.wsp_heartbeat_initialized', 'on')
f.put('input_number.wsp_heartbeat_warn', 60)
f.put('input_number.wsp_heartbeat_offline', 180)
f.tick()
assert f.attr('sensor.wetterstation_ws90_kommunikation', 'warn_seconds') == 60
assert f.attr('sensor.wetterstation_ws90_kommunikation', 'offline_seconds') == 180
assert all('initial' not in spec for spec in f.package['input_number'].values())
assert 'initialized' in f.package['automation'][-1]['conditions'][0]['value_template']
print('PASS: units, ranges, quality vs communication and persistent helper configuration (YAML contract; actual HA restore not simulated)')

# Broken mapping JSON and profile overrides cannot erase the defaults.
for value in ['unknown', 'unavailable', '', '[]', 'null', '{broken']:
    f.put('input_text.wsp_aie_parameters', value)
    f.evaluate('sensor.wetterstation_aie_parameter')
    assert f.attr('sensor.wetterstation_aie_parameter', 'werte')['rh'] == 95
print('PASS: malformed/unknown parameter configuration retains defaults')

g=PackageFixture();g.seed_real();g.tick(sample=True)
g.time+=60;g.tick(sample=True)
assert g.states('sensor.wetterstation_ws90_kommunikation')=='online'
assert g.attr('sensor.wetterstation_aie_eingangswerte','werte')['w']==0
assert all(value is None for value in g.attr('sensor.wetterstation_aie_kurzfenster','samples')[-1][1:])
print('PASS: no new report in a sampling interval records a gap even during the communication grace period')

h=PackageFixture();h.seed_real();h.tick(sample=True)
h.time+=60;h.report();h.put('sensor.ws90_niederschlagsmenge',.9,{'unit_of_measurement':'mm'});h.tick(sample=True)
assert h.attr('sensor.wetterstation_aie_merkmale','werte')['rain5'] is None
assert h.attr('sensor.wetterstation_aie_merkmale','werte')['rain_observed'] is True
assert h.states('sensor.wetterstation_wetterzustand')=='precip_recent'
h.put('sun.sun','unavailable',{'elevation':-4.81});h.evaluate('sensor.wetterstation_aie_eingangswerte')
assert h.attr('sensor.wetterstation_aie_eingangswerte','werte')['sun'] is None
h.put('sensor.ws90_taupunkt',10,{'unit_of_measurement':'°C'});h.evaluate('sensor.wetterstation_aie_eingangswerte')
assert h.attr('sensor.wetterstation_aie_eingangswerte','werte')['d'] is None
print('PASS: measured precipitation begins immediately without fabricating a full window; availability and physical dewpoint consistency checked')
