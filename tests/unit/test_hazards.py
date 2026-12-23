"""Priorisierte Gefahren: gleiche Fälle wie frontend/tests/test-hazards.mjs."""
import importlib.util, json
from pathlib import Path
import pytest
ROOT = Path(__file__).parents[2]
spec = importlib.util.spec_from_file_location("hz", ROOT / "custom_components/weather_station_premium/hazards.py")
hz = importlib.util.module_from_spec(spec); spec.loader.exec_module(hz)
CASES = json.loads((ROOT / "tests/fixtures/hazard-cases.json").read_text())


@pytest.mark.parametrize("case", CASES, ids=[c["name"] for c in CASES])
def test_same_cases_as_frontend(case):
    i = case["in"]; road = i.get("road") or {}
    r = hz.assess_hazards(road.get("level"), road.get("kind"), i.get("flags"), i.get("gust"))
    assert [h["id"] for h in r] == case["ids"] and [h["source"] for h in r] == case["sources"]


def test_sensor_state():
    assert hz.hazard_state([])[0] == "keine"
    v, a = hz.hazard_state(hz.assess_hazards("possible", "black_ice", [], 70))
    assert v == "Blitzeis / Glatteis" and a["anzahl"] == 2 and a["gefahren"][1]["titel"] == "Sturmböen"


FCASES = json.loads((ROOT / "tests/fixtures/forecast-hazard-cases.json").read_text())


@pytest.mark.parametrize("case", FCASES, ids=[c["name"] for c in FCASES])
def test_forecast_same_as_frontend(case):
    i = case["in"]
    r = hz.forecast_hazards(i.get("gusts", []), i.get("codes", []), i.get("temps", []), i.get("precip", []), now_ms=i["now"])
    assert [h["id"] for h in r] == case["ids"] and [h["t"] for h in r] == case["t"]


def test_forecast_feeds_priority_and_points_parse():
    r = hz.assess_hazards(None, None, [], 30, [{"id": "sturmboeen", "detail": "x"}])
    assert [(h["id"], h["source"]) for h in r] == [("sturmboeen", "forecast")]
    pts = hz.series_points({"records": [{"valid_at": "2026-12-23T18:00:00Z", "value": 20.0}, {"valid_at": "bad"}]}, 0)
    assert len(pts) == 1 and pts[0]["v"] == 20.0
