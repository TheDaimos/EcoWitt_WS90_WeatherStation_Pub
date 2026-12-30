"""3.9.9: Die WeatherRouter-Brücke wird nie im Event-Loop importiert (HA meldete einen blockierenden Aufruf)."""
import asyncio, importlib.util, pathlib, sys, types

PKG = pathlib.Path(__file__).parents[2] / "custom_components/weather_station_premium"


def _road():
    pkg = types.ModuleType("wsp_bridge_pkg"); pkg.__path__ = [str(PKG)]; sys.modules["wsp_bridge_pkg"] = pkg
    for name in ("model", "road"):
        spec = importlib.util.spec_from_file_location("wsp_bridge_pkg." + name, PKG / (name + ".py"))
        m = importlib.util.module_from_spec(spec); sys.modules[spec.name] = m; spec.loader.exec_module(m)
    return m


def test_bridge_only_returns_loaded_module_and_import_runs_in_executor():
    road = _road()
    sys.modules.pop(road.BRIDGE_MODULE, None)
    assert road.bridge() is None, "bridge() importiert nicht selbst"
    calls = []

    class Hass:
        async def async_add_import_executor_job(self, fn, name):
            calls.append(name); return types.SimpleNamespace(loaded=name)

    mod = asyncio.run(road.async_bridge(Hass()))
    assert calls == [road.BRIDGE_MODULE] and mod.loaded == road.BRIDGE_MODULE
    sys.modules[road.BRIDGE_MODULE] = loaded = types.SimpleNamespace()
    try:
        assert asyncio.run(road.async_bridge(Hass())) is loaded and len(calls) == 1, "geladene Brücke ohne zweiten Import"
    finally:
        sys.modules.pop(road.BRIDGE_MODULE, None)
