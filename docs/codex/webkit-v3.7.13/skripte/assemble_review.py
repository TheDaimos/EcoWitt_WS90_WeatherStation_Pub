"""Assemble truthful pre-commit evidence for every platform and attempt."""
import hashlib,html,json,runpy,shutil,zipfile
from pathlib import Path
base=Path(__file__).resolve().parent;repo=base/'repo';e=base/'evidence';pack=base/'review'
runpy.run_path(str(base/'collect_review_results.py'),run_name='__main__')
summary=json.loads((e/'qa-summary.json').read_bytes())
native=summary['native_matrix'];assert native and native['current'] is None and len(native['completed'])==8
verification=summary['verification_matrix_B'];assert verification and verification['current'] is None
owner_stop=json.loads((e/'owner-stop-final.json').read_bytes())
assert owner_stop['completed_cases']==len(verification['completed'])==9
assert owner_stop['last_finished']==verification['completed'][-1]['label']=='b-wsl-webkit2388-layout'
assert len(owner_stop['remaining_not_run'])==9 and owner_stop['snapshot_restored']
summary['owner_stop']=owner_stop
pack.mkdir(exist_ok=True)
def copy(src,dest):
    dst=pack/dest;dst.parent.mkdir(parents=True,exist_ok=True);shutil.copy2(src,dst)
def optional(src,dest):
    if src.exists():copy(src,dest)
def logs(label):
    folder=e/label
    for name in ['invocation.json','console.log','outer-console.log','logged-run.json','termination.txt','results-captured.json','cases-captured.json','errors-captured.json','network-diagnostics.json']:
        optional(folder/name,Path('evidence')/label/name)
    for path in folder.glob('failure-snapshot-*.json'):copy(path,Path('evidence')/label/path.name)
for row in summary['browser_runs']:
    label=row['label'];logs(label)
    filename='layout-v351.json' if row['suite']=='layout' else 'terminology.json'
    if row['status'] in ['passed','failed']:
        copy(e/label/'suite-artifacts'/filename,Path('evidence')/label/filename)
    if row['status']=='passed':
        pictures=['carousel-1440.png','header-390.png']+(['about-1024.png'] if row['suite']=='browser' else [])
        for name in pictures:optional(e/label/'suite-artifacts'/name,Path('previews')/label/name)
for name in ['matrix.json','native-matrix.json','native-matrix-reconciled.json','verification-matrix-B.json','stop-after-current.json','owner-stop-final.json','qa-summary.json','qa-table.md','source-audit.json','source-snapshot.json','source-snapshot-candidate-A.json','frame-source-change.json','spring-model-comparison.json','final-source-audit.json','moon-comparison.json','timing-comparison.json','engine166.json','toolchain.json','windows-toolchain.json','windows-long-path-probe.json','remote-status.json']:
    optional(e/name,Path('evidence')/name)
for label in ['v3712-height-moon','v3710-height-moon']:
    copy(e/label/'moon.json',Path('evidence')/label/'moon.json')
for label in ['webkit2388-600-current','webkit2388-600-baseline','webkit2388-600-native-current','webkit2388-600-native-baseline','webkit2388-600-windows']:
    copy(e/label/'timing.json',Path('evidence')/label/'timing.json')
for folder in sorted(e.glob('webkit2405-1920-*')):
    optional(folder/'timing.json',Path('evidence')/folder.name/'timing.json');logs(folder.name)
for label in ['quick-gate']+[p.name for p in sorted(e.glob('native-quick-gate*')) if p.is_dir()]+[p.name for p in sorted(e.glob('b-*-quick-gate')) if p.is_dir()]:
    logs(label)
    for name in ['results.json','dra-consumer.json']:
        optional(e/label/'suite-artifacts'/name,Path('evidence')/label/name)
logs('native-words')
for label in ['b-windows-words','b-wsl-words']:logs(label)
copy(e/'launcher-exit-selfcheck/result.json','evidence/launcher-exit-selfcheck/result.json')
demo=[];label='portable-demo';logs(label)
if (e/label/'suite-artifacts/standalone.json').exists():
    demo=json.loads((e/label/'suite-artifacts/standalone.json').read_bytes())
    copy(e/label/'suite-artifacts/standalone.json','evidence/portable-demo/standalone.json')
    for p in (e/label/'suite-artifacts').glob('standalone*.png'):copy(p,Path('previews/portable-demo')/p.name)
if (e/'return-previews').exists():
    for p in (e/'return-previews').iterdir():
        if p.suffix=='.png':copy(p,Path('previews/return')/p.name)
        elif p.suffix=='.json':copy(p,Path('evidence/return')/p.name)
for name in ['run_suite.py','run_logged.py','matrix.py','native_matrix.py','verify_candidate_b.py','moon_probe.py','capture_return_previews.py','audit_review.py','probe_old_timing.py','spring_model_probe.mjs','collect_review_results.py','assemble_review.py','record_windows_toolchain.py','probe_windows_paths.py','apply_frame_fix.py','prepare_candidate_b.py','finalise_report.py']:
    copy(base/name,Path('reproduction')/name)
for name in ['aie.js','runtime-manifest.json']:copy(base/'candidate-A'/name,Path('candidate-A')/name)
copy(repo/'docs/CODEX-AUFTRAG-WEBKIT-V3.7.12.md','CODEX-AUFTRAG-WEBKIT-V3.7.12.md')
old=base.parent/'wsp-webkit-3712/evidence'
for rel in ['controlled-comparisons.json','source-path-comparison.json','linux-lf-original-traced/carousel-eval-00-1920.json','original-full-summary.json']:
    copy(old/rel,Path('evidence/prior-diagnosis')/rel)
copy(old/'V3.7.12-WEBKIT-DIAGNOSE.md','evidence/prior-diagnosis/V3.7.12-WEBKIT-DIAGNOSE.md')
copy(base/'WSP-V3.7.13-DEV-REVIEW.patch','WSP-V3.7.13-DEV-REVIEW.patch')
copy(repo/'docs/V3.7.13-WEBKIT-TESTREPORT.md','V3.7.13-WEBKIT-TESTREPORT.md')
copy(repo/'docs/HANDOFF-CLAUDE-CHATGPT.md','HANDOFF-CLAUDE-CHATGPT.md')
summary['portable_demo']=demo
(pack/'evidence/summary.json').write_bytes((json.dumps(summary,indent=2,ensure_ascii=False)+'\n').encode())
figures=[]
for p in sorted((pack/'previews').rglob('*.png')):
    rel=p.relative_to(pack).as_posix();label=html.escape(p.relative_to(pack/'previews').as_posix())
    figures.append(f'<figure><figcaption>{label} · simulierte HA-Daten</figcaption><a href="{rel}"><img loading="lazy" src="{rel}" alt="{label}"></a></figure>')
page='''<!doctype html><html lang="de"><meta charset="utf-8"><title>Weather Station Premium · V3.7.13 DEV · Browsernachweise</title>
<style>body{font:16px system-ui;margin:2rem;color:#172131;background:#f4f6f9}figure{margin:2rem 0}img{max-width:100%;height:auto;border:1px solid #8090a0}figcaption{margin-bottom:.5rem}p{max-width:80ch}</style>
<h1>Weather Station Premium · V3.7.13 DEV</h1><p>Christian Köhler — ursprünglicher Schöpfer und Projektgründer.</p>
<p>Auf Betreiberwunsch gestoppter, unvollständig geprüfter Arbeitsstand auf Basis 66fd1b5. Kandidat B enthält eine nicht freigegebene Änderung der Zeitnachführung. Lokale Browsernachweise mit ausdrücklich simulierten HA-Daten und getrennter A/B-Kennung; A-Bilder sind keine B-Abnahme.</p>
<p><a href="V3.7.13-WEBKIT-TESTREPORT.md">Prüfbericht</a> · <a href="evidence/summary.json">Alle Zahlen und Abbrüche</a> · <a href="WSP-V3.7.13-DEV-REVIEW.patch">Vollständiger Review-Diff</a></p>'''+''.join(figures)+'</html>\n'
(pack/'previews.html').write_bytes(page.encode())
assert not demo,'Portable verification was stopped; do not silently reuse older output.'
demo_text='Die portable Demo ist gebaut; ihre unabhängige portable Browserprüfung wurde auf Betreiberwunsch nicht gestartet.'
readme='''# Weather Station Premium · V3.7.13 DEV · Review

Christian Köhler — ursprünglicher Schöpfer und Projektgründer.

Review-Archiv, kein Installations-ZIP. Ausgang 66fd1b5, uncommitteter Arbeitsstand. Kein Commit, Push, Branch, Tag oder CI-Lauf wurde ausgeführt.

**Auf Betreiberwunsch gestoppt, nicht vollständig grün und nicht freigegeben.** Letzte Runde B/WSL/WebKit 2388: 262/271, neun Feder-Zeitgrenzen rot. Neun von 18 geplanten B-Fällen beendet; Rest nicht gestartet. Aktueller Kandidat B enthält zusätzlich eine nicht freigegebene Änderung der Karussell-Zeitnachführung von 0,25 auf 1 s. Kandidat A und seine Ergebnisse bleiben getrennt erhalten. Kein weiterer Runtime-Umbau oder CI-Pin nach der Stoppanweisung; Requirements weiterhin `playwright>=1.50,<2`.

Prüfbericht, vollständiger Diff, Originalergebnisse und tatsächliche Browserbilder liegen bei. Öffne `previews.html` für die Bildergalerie. Alle HA-Daten sind simuliert. `evidence/summary.json` enthält jeden Plattform- und Engine-Lauf einschließlich roter Ergebnisse und Abbrüche. Eine unvollständige Suite gilt nicht als bestanden. Die ursprüngliche Windows-2388-Unterbrechung hat kein Endergebnis; ihre Konsole bleibt erhalten.

Das Quick-Gate bleibt wegen des Remote-Bytevergleichs rot; sein Ergebnis wurde nicht geändert. Die vollständige CI und das offizielle Installationspaket folgen erst nach Christians ausdrücklicher Freigabe und erfolgreicher CI.

Die portable Einzeldatei-Demo liegt separat unter `repo/frontend/demo-standalone.html`; ihr Hash steht in den äußeren SHA256SUMS.json.

Die Reproduktionsskripte sind externe lokale Launcher und werden nur als Beleg mitgegeben. Nicht automatisch ausführen oder die gestoppte Matrix fortsetzen. Sie verändern keine Testkriterien; spätere Diagnoseergänzungen waren nicht rückwirkend in früher gestarteten Prozessen geladen. Ihre absoluten Arbeits- und Interpreterpfade müssen beim Übertragen angepasst werden. Die ersten A-WSL-Layoutvergleiche fixieren zusätzlich Date auf 2026-12-12T12:00Z bei weiterlaufenden Timern. A-Wiederholung und alle B-/Windows-Läufe verwenden die originale Uhrkonfiguration: nur die originalen Rückkehrtests frieren Date selbst ein. Die alte Diagnose enthält ursprüngliche relative Links, deren weiterführende Belege vollständig im ursprünglichen lokalen Diagnoseverzeichnis liegen; die wichtigsten Messungen sind hier separat beigefügt.
'''+ '\n'+demo_text+'\n'
(pack/'README.md').write_bytes(readme.encode())
files={p.relative_to(pack).as_posix():{'sha256':hashlib.sha256(p.read_bytes()).hexdigest(),'bytes':p.stat().st_size} for p in sorted(pack.rglob('*')) if p.is_file() and p.name!='FILES.sha256.json'}
(pack/'FILES.sha256.json').write_bytes((json.dumps(files,indent=2)+'\n').encode())
archive=base/'Weather-Station-Premium-V3.7.13-DEV-Review.zip'
with zipfile.ZipFile(archive,'w',zipfile.ZIP_DEFLATED,compresslevel=6) as z:
    for p in sorted(pack.rglob('*')):
        if p.is_file():z.write(p,p.relative_to(pack))
outputs=[archive,base/'WSP-V3.7.13-DEV-REVIEW.patch',repo/'frontend/demo-standalone.html',repo/'docs/V3.7.13-WEBKIT-TESTREPORT.md']
sums={p.relative_to(base).as_posix():{'sha256':hashlib.sha256(p.read_bytes()).hexdigest(),'bytes':p.stat().st_size} for p in outputs}
(base/'SHA256SUMS.json').write_bytes((json.dumps(sums,indent=2)+'\n').encode())
print(json.dumps({'archive':str(archive),'files':len(files),'sha256':sums[archive.name]['sha256']},indent=2))
