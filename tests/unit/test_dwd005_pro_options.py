"""DWD-005 S9 · PRO-Optionen (Beobachtungsraum, Blitzquelle) im nativen Konfigurationsmodell."""
import importlib.util,pathlib,pytest
spec=importlib.util.spec_from_file_location('wsp_model',pathlib.Path(__file__).resolve().parents[2]/'custom_components/weather_station_premium/model.py')
model=importlib.util.module_from_spec(spec);spec.loader.exec_module(model)
fn=model.defaults

def test_default_contains_pro_and_validates():
    cfg=fn() if fn.__code__.co_argcount==0 else fn({})
    assert cfg['pro']=={'observation_radius_km':30,'lightning_source':'auto','road_station_max_km':30,'gauges_enabled':False}
    assert model.validate(cfg)['pro']['observation_radius_km']==30

def test_old_configuration_without_pro_stays_valid():
    cfg=fn() if fn.__code__.co_argcount==0 else fn({});cfg.pop('pro')
    assert 'pro' not in model.validate(cfg)

@pytest.mark.parametrize('pro',[{'observation_radius_km':9},{'observation_radius_km':151},{'observation_radius_km':30.5},{'lightning_source':'blitz'},{'other':1},{'road_station_max_km':4},{'road_station_max_km':101},{'road_station_max_km':12.5},{'gauges_enabled':'yes'}])
def test_invalid_pro_rejected(pro):
    cfg=fn() if fn.__code__.co_argcount==0 else fn({});cfg['pro']=pro
    with pytest.raises(ValueError):model.validate(cfg)
