"""Selbstkorrektur der Temperaturprognose."""
import importlib.util
from pathlib import Path
spec = importlib.util.spec_from_file_location("fb", Path(__file__).parents[2] / "custom_components/weather_station_premium/forecast_bias.py")
fb = importlib.util.module_from_spec(spec); spec.loader.exec_module(fb)


def test_learns_after_min_count_and_clamps():
    b = fb.ForecastBias()
    for _ in range(fb.MIN_COUNT - 1):
        assert b.update(-1.0, 0.5)
    assert b.value() is None and b.state()[1]["lernt_noch"] is True
    b.update(-1.0, 0.5)
    assert b.value() == -1.5 and b.state()[0] == -1.5
    assert not b.update(30, 0) and not b.update(None, 1)          # implausible / missing ignored
    big = fb.ForecastBias({"mean": -9, "count": 50})
    assert big.value() == -fb.MAX_ABS
    assert fb.ForecastBias(b.to_dict()).value() == b.value()       # survives a restart


def test_forecast_now_and_correction():
    pts = [{"t": 0, "v": 1.0}, {"t": 3600000, "v": 2.0}]
    assert fb.forecast_now(pts, 600000) == 1.0 and fb.forecast_now(pts, 2 * 3600000) is None
    assert [p["v"] for p in fb.corrected(pts, -1.5)] == [-0.5, 0.5] and fb.corrected(pts, None) == pts
