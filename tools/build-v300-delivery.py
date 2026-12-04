"""Build and verify the actual integration install variant after focused QA."""
import hashlib,json,shutil,subprocess,sys,zipfile
from pathlib import Path
from delivery_support import canonical_bytes
R=Path(__file__).resolve().parents[1];O=R/'deliveries/V3.0.0';Q=O/'qa'
sha=lambda b:hashlib.sha256(b).hexdigest()

def archive(path,entries):
    with zipfile.ZipFile(path,'w',zipfile.ZIP_DEFLATED,compresslevel=9) as z:
        for name,raw in sorted(entries.items()):
            i=zipfile.ZipInfo(name,(2026,12,4,0,0,0));i.compress_type=zipfile.ZIP_DEFLATED;i.external_attr=0o100644<<16;z.writestr(i,raw,compresslevel=9)
    with zipfile.ZipFile(path) as z:
        assert z.testzip() is None and len(z.namelist())==len(set(z.namelist()))
        for name,raw in entries.items():assert z.read(name)==raw

def main():
    O.mkdir(parents=True,exist_ok=True)
    results=json.loads((Q/'results.json').read_text());required={'host-syntax','ha-core','dra-consumer','panel-chromium','panel-webkit'}
    assert {r['test'] for r in results['tests'] if r['passed']}==required,'Incomplete/failed focused QA'
    current={p.relative_to(R).as_posix():sha(canonical_bytes(p)) for p in (R/'custom_components/weather_station_premium').rglob('*') if p.is_file() and '__pycache__' not in p.parts}
    if 'integration_sha256' in results:
        assert results['integration_sha256']==current,'Integration changed since executed QA'
    proof=json.loads((Q/'preservation.json').read_text());assert proof['served_files_byte_identical']==83
    commit=subprocess.check_output(['git','rev-parse','HEAD'],cwd=R,text=True).strip()
    assert not subprocess.check_output(['git','status','--porcelain'],cwd=R,text=True).strip(),'Commit before building deliverables'
    subprocess.run([sys.executable,'frontend/build-demo.py'],cwd=R,check=True)
    source={'source_commit':commit,'integration_version':'3.0.0 DEV','frontend_version':'2.4.0','pkg_version':'2.4.0','repository':'TheDaimos/EcoWitt_WS90_WeatherStation_Pub','branch':'feature/v1.3-premium-redesign','dra_mode':'repository_contents','dra_project_id':'ecowitt_ws90_weatherstation_pub','domain':'weather_station_premium','personal_configuration_included':False,'real_HA_installation':'not performed; VM109 owner approval required','real_device_acceptance':'open'}
    report='# V3.0.0 DEV · gezielter Prüfnachweis\n\nQuellcommit: `'+commit+'`. Datum: 2026-12-04. Integrationshülle 3.0.0, Frontend/PKG unverändert 2.4.0.\n\n'
    report+='GitHub Actions / Linux: fünf native HA-Core-Tests mit HA 2026.9.0 und pytest-homeassistant-custom-component 0.13.362; Setup/Einzigkeit, Options-Reload, Unload/erneutes Setup, fehlende PKG, Bootstrap-Freigabe, fremde Panelroute. Lokal / Windows: Chromium und WebKit mit simuliertem HA; Sidebar und Lovelace laden dieselbe Laufzeit; zentrales Schreiben/Lesen in beide Richtungen, Revisionen, Admin-UI/Transportabwehr, Sensorupdate ohne Neuinstanziierung, Disconnect/Reconnect, fehlende Verbindung/PKG, Desktop/Mobile und keine Modul-/Assetfehler. Zwei Bilder insgesamt.\n\n'
    report+='DRA: unveränderte echte Engine aus Commit acd3bab4d87411cbdec6f1e76ea4f132ea98465e, reales Manifest und Katalogvorschlag, Versionsmarker; Staging/Installieren/Sicherung/Restore in temporärem synthetischem Config-Verzeichnis mit lokalem Byte-Transport. Andere Produkte und persönliche PKG-Fixture unverändert. Kein erfundener Vorgängerrelease. Vorversuch lokal unter Windows: Installation erreicht, Restore durch Windows-Pfadlänge blockiert; entscheidender Nachweis auf Linux. GitHub-Quellabruf nach Veröffentlichung separat dokumentiert.\n\n'
    report+='Bestandsschutz: 87 Referenz-Laufzeitdateien geprüft, 83 ausgelieferte Runtime-Dateien byteidentisch mit V2.4.0-Verteilbytes. Gesamter ursprünglicher frontend/- und artwork/-Baum ohne Diff zum Golden Master. Renderer, CSS, Grafiken, PKG und AIE unverändert. Konfigurations-PDF: sechs bestehende Seiten erhalten, zwei Integrationsseiten ergänzt und gerendert geprüft.\n\n'
    report+='Offen: Betreiberfreigabe und echte Katalogregistrierung/Installation/Neustart auf VM109; reale Geräte, Companion/iPad, Recorder, Historien/Heartbeat nach Migration und nächstes echtes Update/Restore. Isolierte HA-Core-Tests sind kein laufendes HA-System; Browsertransport und Demo sind Simulation. Keine PROD-/FINAL-Freigabe; VM101, GR und WR unverändert. Keine vollständige historische Renderer-Testwiederholung.\n\n'
    report+='Prüfhistorie: erster CI-Versuch wegen fehlender HA-Frontend-Testabhängigkeit gescheitert; gezielt ergänzt. Danach native HA- und DRA-Tests bestanden. Browser-Fixture benötigte eindeutige Selektoren und das Schließen modaler Dialoge beim Kartenwechsel. Nur betroffene Browserprüfungen lokal fortgesetzt; keine Änderung an der Anwendung. Veröffentlichungsjob übernimmt diese dokumentierten Ergebnisse und bindet sie vor dem Paketbau an sämtliche Integrationsdatei-Hashes. Keine Behauptung, alle Tests seien in einem grünen CI-Gesamtlauf erneut ausgeführt worden.\n\n'
    report+='\n'.join('- PASS '+r['test'] for r in results['tests'])+'\n'
    report_bytes=report.encode();(O/'V3.0.0-TESTS.md').write_bytes(report_bytes)
    prefix='custom_components/weather_station_premium/'
    entries={p.relative_to(R).as_posix():canonical_bytes(p) for p in (R/prefix).rglob('*') if p.is_file() and '__pycache__' not in p.parts}
    assert all(not any(s in p for s in ['/tests/','fixture','personal','private']) for p in entries)
    managed={p:{'sha256':sha(b),'bytes':len(b)} for p,b in entries.items()}
    pkg=canonical_bytes(R/'frontend/ecowitt_ws90_pkg.yaml');assert sha(pkg)=='9df5650fde3118f193efdd38468306b5bf77f19d12785415816d68b417113af2'
    extras={'deploy-relay.json':canonical_bytes(R/'deploy-relay.json'),'deploy-relay-channel.json':canonical_bytes(R/'deploy-relay-channel.json'),'INSTALLATION.md':canonical_bytes(R/'docs/V3.0.0-INSTALLATION.md'),'Configuration-Integration-V3.0.0.pdf':(R/'docs/Configuration-Integration-V3.0.0.pdf').read_bytes(),'manual_pkg/ecowitt_ws90_pkg_v2_4_0.yaml':pkg,'manual_pkg/V2.4.0-MIGRATION.md':canonical_bytes(R/'docs/V2.4.0-MIGRATION.md'),'manual_pkg/tools/migrate-v240.py':canonical_bytes(R/'tools/migrate-v240.py'),'manual_pkg/beispiel.yaml':canonical_bytes(R/'frontend/beispiel.yaml'),'manual_pkg/CONFIGURATION.md':canonical_bytes(R/'frontend/CONFIGURATION.md'),'SOURCE.json':(json.dumps(source,indent=2)+'\n').encode(),'VALIDATION.json':(json.dumps(results,indent=2)+'\n').encode(),'TESTS.md':report_bytes}
    entries.update(extras);entries['SHA256SUMS.json']=(json.dumps({p:{'sha256':sha(b),'bytes':len(b)} for p,b in sorted(entries.items())},indent=2)+'\n').encode()
    install=O/'Weather-Station-Premium-V3.0.0-DEV.zip';archive(install,entries)
    demo=O/'Weather-Station-Premium-V3.0.0-DEV-Demo.html';demo.write_bytes((R/'frontend/demo-standalone.html').read_bytes())
    (O/'ecowitt_ws90_pkg_v2_4_0.yaml').write_bytes(pkg)
    for path in ['docs/Configuration-Integration-V3.0.0.pdf','docs/V3.0.0-INSTALLATION.md','docs/V2.4.0-MIGRATION.md','tools/migrate-v240.py']:shutil.copyfile(R/path,O/Path(path).name)
    preview={p.name:p.read_bytes() for p in (Q/'chromium').glob('*.png')};assert len(preview)==2
    archive(O/'Weather-Station-Premium-V3.0.0-Previews.zip',preview)
    sums={p.name:{'sha256':sha(p.read_bytes()),'bytes':p.stat().st_size} for p in O.iterdir() if p.is_file() and (p.suffix in {'.zip','.html','.yaml','.pdf','.md'} or p.name=='migrate-v240.py')}
    delivery={**source,'artifacts':sums,'managed_files':len(managed),'managed_sha256':managed,'zip_validation':'all entries read back, hashes and paths verified','dra_transport':'repository_contents; ZIP is the separate manual installation variant'}
    (O/'SHA256SUMS.json').write_text(json.dumps(delivery,indent=2)+'\n')
    print(json.dumps({'source_commit':commit,'managed_files':len(managed),'install_zip':sums[install.name],'demo':'simulated unchanged V2.4 frontend','all_artifacts':len(sums)},indent=2))

if __name__=='__main__':main()
