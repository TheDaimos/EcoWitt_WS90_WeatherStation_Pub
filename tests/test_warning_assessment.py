import importlib.util
import json
from pathlib import Path
ROOT=Path(__file__).parents[1]
spec=importlib.util.spec_from_file_location('warning_assessment',ROOT/'custom_components/weather_station_premium/warning_assessment.py')
m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)

def test_shared_js_python_evidence():
    for case in json.loads((ROOT/'tests/fixtures/warning-assessment.json').read_text()):
        assert m.assess_spatial(case['s'])['complete'] is case['complete'],case['name']

def test_upcoming_never_active():
    assert m.warning_period({'onset':'2026-12-24T13:00Z'},1798113600000)=='upcoming'
    assert m.warning_period({'period':'cancelled'},1798113600000)=='cancelled'
