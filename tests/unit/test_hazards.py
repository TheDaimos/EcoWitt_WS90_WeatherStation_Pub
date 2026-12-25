"""Priorisierte Gefahren: gleiche Fälle wie frontend/tests/test-hazards.mjs."""
import importlib.util, json, sys, types
from pathlib import Path
import pytest
ROOT = Path(__file__).parents[2]
pkg=types.ModuleType("wsp_hazard_test");pkg.__path__=[str(ROOT/"custom_components/weather_station_premium")];sys.modules[pkg.__name__]=pkg
spec = importlib.util.spec_from_file_location("wsp_hazard_test.hazards", ROOT / "custom_components/weather_station_premium/hazards.py")
hz = importlib.util.module_from_spec(spec); spec.loader.exec_module(hz)
CASES = json.loads((ROOT / "tests/fixtures/hazard-cases.json").read_text(encoding="utf-8"))


@pytest.mark.parametrize("case", CASES, ids=[c["name"] for c in CASES])
def test_same_cases_as_frontend(case):
    i = case["in"]; road = i.get("road") or {}
    r = hz.assess_hazards(road.get("level"), road.get("kind"), i.get("flags"), i.get("gust"), stations=i.get("stations"), gauges=i.get("gauges"))
    assert [h["id"] for h in r] == case["ids"] and [h["source"] for h in r] == case["sources"]


def test_sensor_state():
    assert hz.hazard_state([])[0] == "keine"
    v, a = hz.hazard_state(hz.assess_hazards("possible", "black_ice", [], 70))
    assert v == "Blitzeis / Glatteis" and a["anzahl"] == 2 and a["gefahren"][1]["titel"] == "Sturmböen"


FCASES = json.loads((ROOT / "tests/fixtures/forecast-hazard-cases.json").read_text(encoding="utf-8"))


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


WCASES = json.loads((ROOT / "tests/fixtures/warning-hazard-cases.json").read_text(encoding="utf-8"))


@pytest.mark.parametrize("case", WCASES, ids=[str(c["in"]) for c in WCASES])
def test_warning_mapping_same_as_frontend(case):
    assert hz.warning_hazard(case["in"]) == case["id"]


def test_official_warnings_into_sensor():
    res = {"schema":"weather_router.consumer.resolution.v1","contract_version":1,"capability":"weather.warning.official","provenance":{"provider_id":"dwd","source_class":"warning"},"status": "ready", "resource": {"type": "hazard_feed", "payload": {"spatial_filter":{"mode":"point","event_relevance_evidence":"runtime_event_geometry"},"events": [
        {"event": "GLATTEIS", "headline": "Amtliche WARNUNG vor GLATTEIS", "status": "Actual", "message_type": "Alert", "source_semantics":"warning_authority","onset":"2000-01-01T00:00:00Z", "expires": "2999-01-01T00:00:00Z", "provenance": {"provider_id": "dwd"}},
        {"event": "FROST", "headline": "x", "status": "Actual", "message_type": "Alert", "source_semantics":"warning_authority","onset":"2000-01-01T00:00:00Z", "expires": "2000-01-01T00:00:00Z"},
        {"event": "STURMBÖEN", "headline": "Test", "status": "Test", "message_type": "Alert"}]}}}
    w = hz.official_warnings(res, 1766500000000)
    assert [x["period"] for x in w] == ["active", "expired"]
    r = hz.assess_hazards(None, None, [], None, None, w)
    assert [(h["id"], h["source"]) for h in r] == [("black_ice", "warning")]
    assert hz.official_warnings({"status": "unavailable"}, 0) == []


def test_flood_and_uv_same_as_frontend():
    raw = {"status": "ready", "resource": {"type": "hazard_feed", "payload": {"spatial_filter": {"mode": "point"}, "events": [
        {"headline": "Hochwasserinformation Weser", "hazard_type": "flood", "onset":"2000-01-01T00:00:00Z", "expires": "2999-01-01T00:00:00Z"}, {"headline": "alt", "expires": "2000-01-01T00:00:00Z"}]}}}
    w = hz.flood_warnings(raw, 1766500000000)
    assert [x["period"] for x in w] == ["active", "expired"]
    assert [(h["id"], h["source"]) for h in hz.assess_hazards(warnings=w)] == [("flood", "warning")]
    assert hz.flood_warnings({**raw, "resource": {**raw["resource"], "payload": {"spatial_filter": {"mode": "bbox"}, "events": raw["resource"]["payload"]["events"]}}}, 0) == []
    assert hz.uv_hazard(7.9) is None and "extrem" in hz.uv_hazard(11.2)["detail"]
    assert hz.first_number({"resource": {"payload": {"values": {"uv": {"value": 8.5}}}}}) == 8.5


def test_pollen_same_thresholds_as_frontend():
    assert hz.pollen_hazard({"pollen.birch": 49}) is None
    h = hz.pollen_hazard({"pollen.birch": 120, "pollen.ragweed": 25, "pollen.grass": None})
    assert h["id"] == "pollen" and h["detail"] == "Birke 120 Körner/m³ · Ambrosia 25 Körner/m³ (CAMS-Modell)"
