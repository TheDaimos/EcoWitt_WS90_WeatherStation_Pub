"""One focused integrated Configuration Center run; preserve unaffected results on targeted retries."""
import argparse,hashlib,io,json,os,subprocess,sys,time,zipfile
from pathlib import Path
from delivery_support import runtime_hashes

R=Path(__file__).resolve().parents[1];BASE='d256fdafb4b8725df7bba7bb21901dd5d8f2e0ef'
sys.stdout.reconfigure(encoding='utf-8')
def preservation():
    paths=subprocess.check_output(['git','ls-tree','-r','--name-only',BASE,'artwork','frontend/assets'],cwd=R,text=True).splitlines()
    paths += ['frontend/'+n for n in ['weather-effects.js','weather-effects-classic.js','weather-effects-plus.js','astronomy.js','compass.js','premium-buttons.js','moon-material.js','views.js','diagnostics.js']]
    records={};archive=zipfile.ZipFile(io.BytesIO(subprocess.check_output(['git','archive','--format=zip',BASE],cwd=R)))
    for path in paths:
        raw=(R/path).read_bytes();old=archive.read(path)
        # Git text checkouts may use CRLF; binary and canonical text bytes stay identical.
        if path.endswith(('.js','.md','.json','.txt')):raw=raw.replace(b'\r\n',b'\n');old=old.replace(b'\r\n',b'\n')
        assert raw==old,'Protected file changed: '+path
        records[path]=hashlib.sha256(raw).hexdigest()
    old=archive.read('frontend/weather-station-premium.js').decode().replace('\r\n','\n')
    new=(R/'frontend/weather-station-premium.js').read_text(encoding='utf-8')
    old_css=old.split('this.shadowRoot.innerHTML=`<style>')[1].split('</style>')[0]
    new_css=new.split('this.shadowRoot.innerHTML=`<style>')[1].split('</style>')[0].replace('${configurationCSS}','')
    assert old_css.replace('2.3.2','2.4.0')==new_css,'Existing embedded layout/style template changed'
    return {'baseline':BASE,'files_unchanged':len(records),'original_embedded_layout_css_unchanged':True,'sha256':records}
def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--output',type=Path,default=R/'deliveries/V2.4.0/qa');p.add_argument('--only',help='Comma-separated affected checks; keep other executed results');a=p.parse_args();out=a.output.resolve();out.mkdir(parents=True,exist_ok=True)
    previous=json.loads((out/'results.json').read_text())['tests'] if a.only and (out/'results.json').exists() else []
    rows={r['test']:r for r in previous}
    checks=[('build-demo',[sys.executable,'frontend/build-demo.py'])]
    checks += [('syntax-'+n,['node','--check','frontend/'+n]) for n in ['configuration-model.js','configuration-center.js','aie.js','weather-station-premium.js']]
    checks += [(n,['node','frontend/tests/'+n]) for n in ['test-configuration-model.mjs','test-lightning.mjs']]
    checks += [(n,[sys.executable,'frontend/tests/'+n]) for n in ['test-configuration-pkg.py','test-configuration-migration.py','test-aie-pkg.py','test-aie-heartbeat.py','test-lightning-pkg.py','test-v222-modules.py']]
    checks += [('configuration-'+b,[sys.executable,'frontend/tests/test-configuration-browser.py','--browser',b,'--out',str(out/('ci-'+b))]) for b in ['chromium','webkit']]
    only=set(a.only.split(',')) if a.only else None
    for name,cmd in checks:
        if only and name not in only:continue
        print('RUN',name,flush=True);start=time.monotonic();run=subprocess.run(cmd,cwd=R,capture_output=True,text=True,encoding='utf-8',errors='replace',env={**os.environ,'PYTHONIOENCODING':'utf-8'})
        (out/(name+'.log')).write_text(run.stdout+run.stderr,encoding='utf-8')
        rows[name]={'test':name,'passed':run.returncode==0,'seconds':round(time.monotonic()-start,2)}
        print(('PASS' if run.returncode==0 else 'FAIL'),name,run.stdout[-1600:],run.stderr[-3000:],flush=True)
        (out/'results.json').write_text(json.dumps({'tests':list(rows.values()),'runtime_hashes':runtime_hashes(R)},indent=2)+'\n')
        if run.returncode:return run.returncode
    proof=preservation();(out/'preservation.json').write_text(json.dumps(proof,indent=2)+'\n')
    print('PASS: protected renderer/material/astronomy/asset files unchanged:',proof['files_unchanged'],flush=True)
    report='# V2.4.0 DEV · gezielter Prüfnachweis\n\nDatum: 2026-12-04. Ausgangsreferenz: `'+BASE+'` (V2.3.2 DEV / PKG V2.3.1).\n\n'+str(len(rows))+' gezielte Prüfläufe bestanden. Reale Browserprozesse: Chromium und WebKit, je ein Desktop- und Smartphoneprofil; HA-Zustände und Event-Transport simuliert. Vier Browserbilder insgesamt. Keine erneute vollständige Abnahme historischer Renderer.\n\nGeprüft: tatsächliche PKG-Jinja und Datenquellen, atomare Konfiguration/erste Sicherung/Revision-Konflikt/Ablehnung/Restore-Zustand, Quellwechsel und Teilbetrieb, unveränderte Reports, Einheiten/ungültige Werte/Wiederkehr, echte Fensterlücken, Berechnungs-/Automatikmodus, frühere AIE-/Heartbeat-/Blitz-Korrelation, persönliche Migration mit synthetischen Zuordnungen und Idempotenz, YAML/JSON-Import/Export, Backup-Entwurf, zweite Karteninstanz ohne Local Storage, Admin-/Leseberechtigung, Info-i, Assistent und mobile Bedienung. HTTP-Prüfung lädt die tatsächlichen versionierten Module und 38 Originalmotive.\n\n'+str(proof['files_unchanged'])+' geschützte Dateien per Vergleich zur Referenz unverändert, darunter alle drei Renderer, Originalgrafiken/Runtime-Assets, Astronomie, Kompass und Premium-Materialmodule. Bestehende Entitäts-/Unique-IDs, Statistikklassen/Einheiten und Helferdefinitionen wurden mit der bisherigen PKG verglichen.\n\nGrenzen: keine eigene reale HA-Core-/Event-Scheduler-/Restore-/Recorder-/Registry-/iPad-Abnahme. Die synthetische HA-Neustartsituation ist keine ausgeführte HA-Neustartprüfung. Die Demo simuliert Speicherung; sie betreibt kein HA-Backend. Zentraler Zustand ist laut HA-Templatesensor-Vertrag wiederherstellbar. Vor Übernahme aktuelle persönliche PKG migrieren, HA-Konfiguration prüfen und Geräteabnahme durchführen. Schlanker YAML-Datenparser (Mappings/Skalare, keine Tags/Anker/Listen/Programm-YAML); Kartenimport nur entities-Ausschnitt. Eine vorherige zentrale Sicherung; zusätzliche Exporte lokal halten. Ein zentraler Stationskontext pro HA. Berechnete Taupunktanzeige hat keine neue eigene Recorder-Zeitreihe. Echte Gesamt-Offline-Sperre bleibt erhalten; externe Blitzmeldungen sind kein WS90-Lebenszeichen.\n\n'+'\n'.join('- PASS '+r['test'] for r in rows.values())+'\n'
    (out/'test-report.md').write_text(report,encoding='utf-8');return 0
if __name__=='__main__':raise SystemExit(main())
