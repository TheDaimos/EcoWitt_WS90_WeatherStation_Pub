"""Build and verify the actual integration install variant after focused QA."""
import hashlib,json,shutil,subprocess,sys,zipfile
from pathlib import Path
from delivery_support import canonical_bytes
R=Path(__file__).resolve().parents[1];O=R/'deliveries/V3.0.1';Q=O/'qa'
sha=lambda b:hashlib.sha256(b).hexdigest()

def archive(path,entries):
    with zipfile.ZipFile(path,'w',zipfile.ZIP_DEFLATED,compresslevel=9) as z:
        for name,raw in sorted(entries.items()):
            i=zipfile.ZipInfo(name,(2026,12,5,0,0,0));i.compress_type=zipfile.ZIP_DEFLATED;i.external_attr=0o100644<<16;z.writestr(i,raw,compresslevel=9)
    with zipfile.ZipFile(path) as z:
        assert z.testzip() is None and len(z.namelist())==len(set(z.namelist()))
        for name,raw in entries.items():assert z.read(name)==raw

def main():
    O.mkdir(parents=True,exist_ok=True)
    results=json.loads((Q/'results.json').read_text());required={'native-parity','ha-core','dra-consumer','panel-chromium','panel-webkit','wizard-new-manual','native-helper-adapter'}
    assert all(r['passed'] for r in results['tests']) and required<={r['test'] for r in results['tests'] if r['passed']},'Incomplete/failed focused QA'
    current={p.relative_to(R).as_posix():sha(canonical_bytes(p)) for p in (R/'custom_components/weather_station_premium').rglob('*') if p.is_file() and '__pycache__' not in p.parts}
    if 'integration_sha256' in results:
        assert results['integration_sha256']==current,'Integration changed since executed QA'
    proof=json.loads((Q/'preservation.json').read_text());assert proof['runtime_copy_files']==83
    commit=subprocess.check_output(['git','rev-parse','HEAD'],cwd=R,text=True).strip()
    assert not subprocess.check_output(['git','status','--porcelain'],cwd=R,text=True).strip(),'Commit before building deliverables'
    subprocess.run([sys.executable,'frontend/build-demo.py'],cwd=R,check=True)
    source={'source_commit':commit,'integration_version':'3.0.1 DEV','frontend_version':'3.0.1','backend_version':'3.0.1','meteorological_reference_version':'2.4.0','requires_pkg':False,'repository':'TheDaimos/EcoWitt_WS90_WeatherStation_Pub','branch':'feature/v1.3-premium-redesign','dra_mode':'repository_contents','dra_project_id':'ecowitt_ws90_weatherstation_pub','domain':'weather_station_premium','personal_configuration_included':False,'real_HA_installation':'not performed; VM109 owner approval required','real_device_acceptance':'open'}
    report='# V3.0.1 DEV · native Abnahme und Liefernachweis\n\nQuellcommit: `'+commit+'`. Datum: 2026-12-05. Backend/UI 3.0.1 DEV, meteorologische Referenz 2.4.0; keine erforderliche PKG.\n\n'
    report+='Lokal: sechs direkte repräsentative Vergleiche der nativen Python-AIE mit unveränderter echter PKG-Jinja über die vorhandene PackageFixture; gültige/fehlende Werte, Regen/Zählerreset/Fensterlücke, Nebel/Tau und Sturmpriorität. Zusätzlich unveränderte Reports, Ausfall/Wiederkehr, Bestätigung/Restart-/Blitzbaseline und die HA-Verfügbarkeitsgrenze der Dunkelheits-Hysterese. Kein erneuter historischer Renderer-Vollaudit.\n\n'
    report+='GitHub Actions/Linux mit HA Core 2026.9.0 und bestehendem Harness 0.13.362: sechs native HA-Core-Fälle über gezielte Läufe; Fresh Install ohne PKG/input-Helfer/Package-Includes, 32 interne Sensor-/Binary-Sensor-Verträge und fünf native Konfigurationsentitäten, echte Registrierung, Konfigurationsrevision/Backup, Reload/Unload, manuelle 23-Rollen-Optionen ohne Sidebar, Registry-Vorschläge/Mehrdeutigkeit/unavailable, Legacy-Kollisionssperre, Admin-WebSocket-/Service-Grenze. Lokale Brand-Dateien über die authentifizierte HA-Brand-Route abgerufen. Erfolgreiche Einzelfälle wurden bei Testfixture-Korrekturen nicht sämtlich erneut ausgeführt; Herkunft steht in VALIDATION.\n\n'
    report+='Lokale Chromium-/WebKit-Prozesse mit simuliertem HA: sechs Premium-Wizardschritte, Abbruch/erneute Bearbeitung/Bestätigung, 23 Rollen, zentrale Revisionen in Sidebar und Lovelace in beide Richtungen, Admin-UI, Disconnect/Reconnect und fehlende Verbindung, keine doppelten Module/Asset-404. Zwei Bilder insgesamt. Zusätzlicher gezielter Chromium-Fall neue/manuelle Einrichtung mit Abbruch; Node-Adapterfall bestätigt, dass schnelle Helferänderungen eine unbestätigte Einrichtung nicht versteckt bestätigen. Die Demo simuliert Speicherung/Registry, sie ist kein natives HA-Backend.\n\n'
    report+='DRA: unveränderte echte Engine acd3bab4d87411cbdec6f1e76ea4f132ea98465e. Tatsächlicher V3.0.0-Payload aus 5de4ebafe626ecdc56715fddc1eb786ce0b3a5e4 wird in isoliertem temporärem Config-Verzeichnis nach V3.0.1 aktualisiert, gesichert und vollständig wiederhergestellt; Quelltransport im Consumer-Test lokal. Keine erfundene Vorgängerversion. Persönliche PKG-Fixture und anderes Produkt unverändert. Tatsächlicher GitHub-DEV-Abruf und vollständiger Datei-/Hashvergleich separat im DRA-Remote-Nachweis.\n\n'
    report+='Bestandsschutz: drei Renderer, Original-/Runtime-Assets und Legacy-PKG byteidentisch zur Referenz. Bestehende eingebettete Instrumenten-/Layout-CSS unverändert. Nur native API-/Setup-/Versionsadapter in drei bisherigen JS-Modulen und die gekennzeichnete Demo/Builddokumentation geändert. 83 Runtime-Kopien stimmen mit der einen Frontend-Quelle überein. Brand-PNGs aus bestehendem Logo; keine Originalgrafik geändert. PDF: zwei native Ergänzungsseiten vor sechs unveränderten Referenzseiten, gerendert geprüft.\n\n'
    report+='Offen/gesperrt: tatsächliche VM109-Installation/Neustart/Recorder-/Smartphone-/iPad-/Companion-Abnahme nach Betreiberfreigabe. Plattformübergreifende automatische Legacy-Template-Registry-/Statistik-Übernahme nicht freigegeben; Fremd-/Produzentenkonflikte stoppen vor Registrierung. Keine _2-Duplikate oder ungeprüfte Datenbank-/Registry-Löschung. DRA-Dateirollback ersetzt kein HA-Backup. VM101, Main, GR/WR/DRA/Toolkit unverändert. Kein FINAL-/PROD-/HACS-Release.\n\n'
    report+='\n'.join('- PASS '+r['test'] for r in results['tests'])+'\n'
    report_bytes=report.encode();(O/'V3.0.1-TESTS.md').write_bytes(report_bytes)
    prefix='custom_components/weather_station_premium/'
    entries={p.relative_to(R).as_posix():canonical_bytes(p) for p in (R/prefix).rglob('*') if p.is_file() and '__pycache__' not in p.parts}
    assert all(not any(s in p for s in ['/tests/','fixture','personal','private']) for p in entries)
    managed={p:{'sha256':sha(b),'bytes':len(b)} for p,b in entries.items()}
    assert prefix+'brand/icon.png' in entries and prefix+'brand/icon@2x.png' in entries
    remote=json.loads((Q/'dra-remote.json').read_text())
    assert remote['source_commit']==commit and remote['payload']==managed,'Real DRA payload differs from install variant'
    pkg=canonical_bytes(R/'frontend/ecowitt_ws90_pkg.yaml');assert sha(pkg)=='9df5650fde3118f193efdd38468306b5bf77f19d12785415816d68b417113af2'
    extras={'deploy-relay.json':canonical_bytes(R/'deploy-relay.json'),'deploy-relay-channel.json':canonical_bytes(R/'deploy-relay-channel.json'),'INSTALLATION.md':canonical_bytes(R/'docs/V3.0.1-INSTALLATION.md'),'Configuration-Native-V3.0.1.pdf':(R/'docs/Configuration-Native-V3.0.1.pdf').read_bytes(),'legacy_reference/ecowitt_ws90_pkg_v2_4_0_legacy.yaml':pkg,'V3.0.1-MIGRATION.md':canonical_bytes(R/'docs/V3.0.1-MIGRATION.md'),'legacy_reference/V2.4.0-MIGRATION.md':canonical_bytes(R/'docs/V2.4.0-MIGRATION.md'),'legacy_reference/tools/migrate-v240.py':canonical_bytes(R/'tools/migrate-v240.py'),'beispiel.yaml':canonical_bytes(R/'frontend/beispiel.yaml'),'legacy_reference/CONFIGURATION.md':canonical_bytes(R/'frontend/CONFIGURATION.md'),'SOURCE.json':(json.dumps(source,indent=2)+'\n').encode(),'VALIDATION.json':(json.dumps(results,indent=2)+'\n').encode(),'TESTS.md':report_bytes}
    entries.update(extras);entries['SHA256SUMS.json']=(json.dumps({p:{'sha256':sha(b),'bytes':len(b)} for p,b in sorted(entries.items())},indent=2)+'\n').encode()
    install=O/'Weather-Station-Premium-V3.0.1-DEV.zip';archive(install,entries)
    demo=O/'Weather-Station-Premium-V3.0.1-DEV-Demo.html';demo.write_bytes((R/'frontend/demo-standalone.html').read_bytes())
    (O/'ecowitt_ws90_pkg_v2_4_0_legacy.yaml').write_bytes(pkg)
    for path in ['docs/Configuration-Native-V3.0.1.pdf','docs/V3.0.1-INSTALLATION.md','docs/V3.0.1-MIGRATION.md','tools/migrate-v240.py']:shutil.copyfile(R/path,O/Path(path).name)
    preview={p.name:p.read_bytes() for p in (Q/'chromium').glob('*.png')};assert len(preview)==2
    archive(O/'Weather-Station-Premium-V3.0.1-Previews.zip',preview)
    sums={p.name:{'sha256':sha(p.read_bytes()),'bytes':p.stat().st_size} for p in O.iterdir() if p.is_file() and (p.suffix in {'.zip','.html','.yaml','.pdf','.md'} or p.name=='migrate-v240.py')}
    delivery={**source,'artifacts':sums,'managed_files':len(managed),'managed_sha256':managed,'zip_validation':'all entries read back, hashes and paths verified','dra_transport':'repository_contents; ZIP is the separate manual installation variant'}
    (O/'SHA256SUMS.json').write_text(json.dumps(delivery,indent=2)+'\n')
    print(json.dumps({'source_commit':commit,'managed_files':len(managed),'install_zip':sums[install.name],'demo':'existing WSP with explicitly simulated native setup','all_artifacts':len(sums)},indent=2))

if __name__=='__main__':main()
