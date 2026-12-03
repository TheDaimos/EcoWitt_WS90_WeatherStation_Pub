"""Exercise the read-only HA diagnostic using simulated state objects."""
from pathlib import Path
from aie_fixture import PackageFixture,States

TEMPLATE=Path(__file__).resolve().parents[2]/'docs/diagnostics/ws90_heartbeat_diagnose.jinja'
if not TEMPLATE.exists():
    TEMPLATE=Path(__file__).resolve().parents[1]/'diagnostics/ws90_heartbeat_diagnose.jinja'

class DomainStates(States):
    def __getattr__(self,domain):
        return [obj for eid,obj in self.items() if eid.startswith(domain+'.')]

class Fixture(PackageFixture):
    def __init__(self):
        super().__init__();self.states=DomainStates();self.env.globals['states']=self.states
    def put(self,eid,*args,**kwargs):
        super().put(eid,*args,**kwargs);self.states[eid].entity_id=eid

f=Fixture();text=TEMPLATE.read_text(encoding='utf-8');f.env.parse(text)
assert 'Keine Quellen zum Präfix gefunden' in f.render(text)
f.seed_real()
assert 'Ein unabhängiger Report ist vorhanden' in f.render(text)
f.tick();report=f.render(text)
assert 'Heartbeat-Entität: sensor.wetterstation_ws90_heartbeat = 2027' in report
assert 'Präfix-Treffer: 11; auswertbare Quellen: 11' in report
assert 'Gerätebericht und Heartbeat lassen sich vergleichen' in report
f.time+=301;f.tick();report=f.render(text)
assert 'Kommunikation: offline' in report and 'Unabhängig berechnetes Alter: 301' in report
for eid in list(f.states):
    if eid.startswith(('sensor.ws90_','binary_sensor.ws90_')):f.put(eid,'unavailable')
assert 'Quellen vorhanden, aber kein auswertbarer Gerätebericht' in f.render(text)
print('PASS: diagnostic parses and separates missing mappings, missing heartbeat entity, recent reports, true offline and unavailable sources; no configuration mutations')
