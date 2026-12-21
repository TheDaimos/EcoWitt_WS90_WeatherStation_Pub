"""Regenannäherung als HA-Sensoren (über WeatherRouter precipitation_motion)."""
import asyncio, importlib.util, sys, types
from pathlib import Path

ROOT = Path(__file__).parents[2] / "custom_components/weather_station_premium"


def load():
    pkg = types.ModuleType("wsp_ra"); pkg.__path__ = [str(ROOT)]; sys.modules["wsp_ra"] = pkg
    road = types.ModuleType("wsp_ra.road")
    road._n = lambda v: float(v) if isinstance(v, (int, float)) else None
    road.bridge = lambda: None
    sys.modules["wsp_ra.road"] = road
    spec = importlib.util.spec_from_file_location("wsp_ra.rain_approach", ROOT / "rain_approach.py")
    mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)
    return mod, road


def test_states_from_motion_result():
    m, _ = load()
    res = {"status": "available", "observed_at": "2026-12-21T00:00:00Z", "method": "geotiff",
           "motion": {"status": "ok", "from_compass": "SW", "speed_km_h": 34, "correlation": 0.9},
           "track": {"status": "ok", "begin_min": 21.4, "nearest_wet_km": 12, "peak": {"rate_mm_h": 4.2}}}
    s = m.rain_states(res, {})
    assert s[m.ENTITY_APPROACH][0] is True and s[m.ENTITY_ARRIVAL][0] == 21
    assert s[m.ENTITY_ARRIVAL][1]["zugrichtung"] == "aus Südwest" and s[m.ENTITY_ARRIVAL][1]["zuverlaessigkeit"] == "hoch"
    far = {**res, "track": {**res["track"], "begin_min": 150}}
    assert m.rain_states(far, {})[m.ENTITY_APPROACH][0] is False
    dry = {**res, "track": {"status": "ok", "begin_min": None}}
    assert m.rain_states(dry, {})[m.ENTITY_APPROACH][0] is False and m.rain_states(dry, {})[m.ENTITY_ARRIVAL][0] is None
    assert m.rain_states({"status": "unavailable", "reason": "raster_format_unsupported"}, {})[m.ENTITY_APPROACH] == (None, {"quelle": "Deutscher Wetterdienst (Radar) über WeatherRouter", "grund": "raster_format_unsupported"})


def test_monitor_without_weatherrouter_stays_unavailable():
    m, road = load()
    hass = types.SimpleNamespace(config=types.SimpleNamespace(components=set(), latitude=53.8, longitude=9.9))
    calls = []
    mon = m.RainMonitor(hass, lambda: calls.append(1))
    asyncio.run(mon.async_update())
    assert mon.state(m.ENTITY_APPROACH)[0] is None and mon.state(m.ENTITY_APPROACH)[1]["grund"] == "weatherrouter_nicht_installiert" and calls
    hass.config.components = {"weather_router"}
    asyncio.run(mon.async_update())
    assert mon.state(m.ENTITY_ARRIVAL)[1]["grund"] == "weatherrouter_zu_alt"
