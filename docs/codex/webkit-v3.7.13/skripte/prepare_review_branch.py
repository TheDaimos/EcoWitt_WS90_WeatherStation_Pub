"""Prepare documentation and inert split patches; never apply product patches or run QA."""
import ast, difflib, hashlib, json, re, shutil, subprocess, zipfile
from pathlib import Path

base = Path(__file__).resolve().parent
source = base / 'repo'
review = base / 'review-repo'
out = review / 'docs/codex/webkit-v3.7.13'
e = base / 'evidence'
base_commit = '66fd1b504633722d59afeba54b5a7fb0aec4b1b7'

def git(repo, *args):
    return subprocess.check_output(['git', '-c', 'core.autocrlf=false', *args], cwd=repo)
def sha(raw):
    return hashlib.sha256(raw).hexdigest()
def write(path, raw):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(raw if isinstance(raw, bytes) else raw.encode('utf-8'))
def js(raw):
    return (json.dumps(raw, indent=1, ensure_ascii=False) + '\n').encode('utf-8')
def patch(previous, current):
    result = []
    for path in sorted(current):
        before = previous[path]
        after = current[path]
        if before == after:
            continue
        result.append(f'diff --git a/{path} b/{path}\n')
        for line in difflib.unified_diff(before.decode('utf-8').splitlines(keepends=True), after.decode('utf-8').splitlines(keepends=True), fromfile='a/'+path, tofile='b/'+path):
            result.append(line if line.endswith('\n') else line+'\n\\ No newline at end of file\n')
    return ''.join(result).encode('utf-8')

assert git(review, 'rev-parse', 'HEAD').decode().strip() == base_commit
assert git(review, 'branch', '--show-current').decode().strip() == 'review/v3.7.13-webkit'
assert not git(review, 'diff', '--name-only').strip(), 'Existing tracked review files changed'
out.mkdir(parents=True, exist_ok=True)

# Derive A in memory from the preserved B worktree; never write product files.
paths = git(source, 'diff', '--name-only').decode().splitlines()
assert len(paths) == 42
previous = {p:git(review, 'show', base_commit+':'+p) for p in paths}
proposed_a = {p:(source/p).read_bytes() for p in paths}
proposed_a['frontend/aie.js'] = (base/'candidate-A/aie.js').read_bytes()
proposed_a['custom_components/weather_station_premium/www/runtime/aie.js'] = proposed_a['frontend/aie.js']
proposed_a['custom_components/weather_station_premium/www/runtime-manifest.json'] = (base/'candidate-A/runtime-manifest.json').read_bytes()

pairs = json.loads(proposed_a['tools/v351-exact-pairs.json'])
assert len(pairs['frontend/aie.js']) == 27
extra_pair = pairs['frontend/aie.js'].pop()
assert 'Math.min(.25,' in extra_pair[0] and 'Math.min(1,' in extra_pair[1]
assert proposed_a['frontend/aie.js'].count(extra_pair[0].encode()) == 1
assert proposed_a['frontend/aie.js'].replace(extra_pair[0].encode(),extra_pair[1].encode()) == (source/'frontend/aie.js').read_bytes()
proposed_a['tools/v351-exact-pairs.json'] = js(pairs)
assert len(pairs['frontend/aie.js']) == 26
for p in ['CHANGELOG.md', 'frontend/CHANGELOG.md']:
    lines = proposed_a[p].decode().splitlines(keepends=True)
    removed = [line for line in lines if line.startswith('- **Langsame Darstellung:**')]
    assert len(removed) == 1
    proposed_a[p] = ''.join(line for line in lines if line not in removed).encode()

# Pin the CI install command, not the protected frontend allowlist or test criteria.
workflow = '.github/workflows/wsp-dev-delivery.yml'
old = b'          python -m pip install aiohttp -r tests/integration/requirements.txt -r frontend/tests/requirements.txt\n'
new = b'          # Playwright 1.65.3 supplies WebKit 2388 and Chromium 1255; keep the QA engine baseline fixed.\n          python -m pip install aiohttp playwright==1.65.3 -r tests/integration/requirements.txt -r frontend/tests/requirements.txt\n'
assert proposed_a[workflow].count(old) == 1
proposed_a[workflow] = proposed_a[workflow].replace(old, new)

root_handoff = 'docs/HANDOFF-CLAUDE-CHATGPT.md'
anchor = '## 2026-12-12 · Claude → ChatGPT · V3.7.12 DEV'
handoff_entry = '''## 2026-12-12 · Codex → Claude · V3.7.13 DEV — Hauptpatch zur Prüfung

- Ausgang `66fd1b5`, Produktstand `de327b0`; vollständige Review-Unterlagen unter `docs/codex/webkit-v3.7.13/`. Diese Übergabe ist kein grüner Gesamtnachweis.
- Hauptpatch: One-Pager-Füllhöhe (`glass-window.js`), abgeschlossene FLIP-Animationen ausdrücklich entfernen (`aie.js`, ein zusätzliches exaktes Gate-Paar), Runtime-Parität/Manifest und Versionsmarker/Changelog 3.7.13.
- CI-Vorschlag: explizites `playwright==1.65.3` im vorhandenen Workflow-Installationsaufruf. Das liefert WebKit 2388 und Chromium 1255. Requirements und Testkriterien bleiben unverändert. Diese Kombination wurde nicht neu vollständig ausgeführt; bisherige Chromium-QA verwendete 1259.
- Zusätzliche lokale Feder-Zeitnachführung (`0,25 → 1 s`) gehört **nicht** zum Hauptpatch; separat als `feder-zeitnachfuehrung.NICHT-FREIGEGEBEN.diff`. Keine Freigabe zur Übernahme.
- Bisherige A-Layout-QA: WSL WebKit 2405 und Chromium 1259 je 271/271 mit gleicher zusätzlicher Date-Fixierung; nativ Chromium 1259 271/271, WebKit 2405 270/271 (1920 px, 3486 ms). WebKit 2388 nicht vollständig grün. Letzter B-Lauf: WSL WebKit 2388 262/271, neun Zeitfehler. Native B-Layoutläufe abgebrochen. Vollständige Tabellen einschließlich aller Abbrüche im Review-Bericht.
- Mondfenster-/Microtask-Verdacht nicht bestätigt; kein Solar-Fix. Alle abgeschlossenen Browser-Suiten 184/184 inklusive `solar-dawn`; Worttest 36/36. Quick-Gate 11/12, Remote-Bytevergleich unveröffentlichter 3.7.13 gegen 3.7.12 rot. Keine neue CI-/HA-/Geräteabnahme.
- Christian hat ausschließlich das Ablegen, Committen und Pushen der Review-Unterlagen auf `review/v3.7.13-webkit` freigegeben. Anwendung, Änderungen an `develop/v3.7` und CI-Abschluss übernimmt Claude nach Betreiberentscheidung.

'''
text = previous[root_handoff].decode('utf-8')
assert text.count(anchor) == 1
proposed_a[root_handoff] = text.replace(anchor, handoff_entry+anchor).encode('utf-8')

# B is a separate incremental diff, only applicable after A, with no CI unpin.
extra_paths = ['frontend/aie.js','custom_components/weather_station_premium/www/runtime/aie.js',
               'custom_components/weather_station_premium/www/runtime-manifest.json',
               'tools/v351-exact-pairs.json','CHANGELOG.md','frontend/CHANGELOG.md']
extra_before = {p:proposed_a[p] for p in extra_paths}
extra_after = {p:(source/p).read_bytes() for p in extra_paths}
main_diff = patch(previous, proposed_a)
extra_diff = patch(extra_before, extra_after)
write(out/'v3.7.13.diff',main_diff)
write(out/'feder-zeitnachfuehrung.NICHT-FREIGEGEBEN.diff',extra_diff)
assert b'Math.min(1,Math.max' not in main_diff
assert extra_pair[1].encode() not in main_diff
assert b'playwright==1.65.3' in main_diff

# Review the patch structure without applying it to any product files.
subprocess.run(['git','-c','core.autocrlf=false','apply','--check',str(out/'v3.7.13.diff')],cwd=review,check=True)
subprocess.run(['git','-c','core.autocrlf=false','apply','--reverse','--check',str(out/'feder-zeitnachfuehrung.NICHT-FREIGEGEBEN.diff')],cwd=source,check=True)
manifest = json.loads(proposed_a['custom_components/weather_station_premium/www/runtime-manifest.json'])
for path,meta in manifest['files'].items():
    front = proposed_a.get('frontend/'+path,(source/'frontend'/path).read_bytes())
    runtime_path = 'custom_components/weather_station_premium/www/runtime/'+path
    runtime = proposed_a.get(runtime_path,(source/runtime_path).read_bytes())
    assert front == runtime and meta == {'sha256':sha(front),'bytes':len(front)},path
snapshot_a = json.loads((e/'source-snapshot-candidate-A.json').read_bytes())
snapshot_b = json.loads((e/'source-snapshot.json').read_bytes())
for path,meta in snapshot_a['files'].items():
    raw=proposed_a.get(path,(source/path).read_bytes())
    assert meta == {'sha256':sha(raw),'bytes':len(raw)},path
for path,meta in snapshot_b['files'].items():
    raw=extra_after.get(path,proposed_a.get(path,(source/path).read_bytes()))
    assert meta == {'sha256':sha(raw),'bytes':len(raw)},path
test_paths=json.loads((e/'source-audit.json').read_bytes())['test_changes_only_version_markers']
for path in test_paths:
    assert proposed_a[path] == previous[path].replace(b'3.7.12',b'3.7.13'),path

annotation = '''> **Review-Ablage auf `review/v3.7.13-webkit`:** Christian hat am 12.12.2026 diesen Dokumentationsbranch, seinen Commit und genau dessen Push freigegeben. Der unten folgende Bericht beschreibt vollständig den historischen lokalen A/B-Stand beim Stopp. Aussagen „kein Commit/Push“ darin beziehen sich auf diesen Analysezeitpunkt und auf Produktcode. Auf dem Review-Branch wurde kein Produktpatch angewandt. `v3.7.13.diff` ist der Hauptvorschlag aus A plus neu vorbereitetem CI-Pin; die zusätzliche Federänderung liegt ausschließlich in `feder-zeitnachfuehrung.NICHT-FREIGEGEBEN.diff`. CI-Pin und Kombination wurden nicht neu ausgeführt. Aktuelle Einordnung: [STATUS.md](STATUS.md), Einstieg für Claude: [HANDOFF-CLAUDE.md](HANDOFF-CLAUDE.md).

'''
report=(source/'docs/V3.7.13-WEBKIT-TESTREPORT.md').read_text(encoding='utf-8')
marker='**Christian Köhler — ursprünglicher Schöpfer und Projektgründer.**\n\n'
assert report.count(marker)==1
write(out/'V3.7.13-WEBKIT-TESTREPORT.md',report.replace(marker,marker+annotation,1))

handoff='''# Weather Station Premium · Übergabe an Claude · WebKit V3.7.13

**Christian Köhler — ursprünglicher Schöpfer und Projektgründer.**

Dieser Branch ist ausschließlich eine Review-Ablage. Basis: `develop/v3.7` bei `66fd1b504633722d59afeba54b5a7fb0aec4b1b7`. Christian hat das Anlegen, Committen und Pushen genau von `review/v3.7.13-webkit` freigegeben. Produktcode, bestehende Tests, bestehender Workflow und `develop/v3.7` bleiben hier bytegleich zur Basis. Keine CI gestartet. Die frühere schmutzige B-Arbeitskopie bleibt separat erhalten; ihr Code wurde nicht in diesen Branch übernommen.

Bitte zuerst [STATUS.md](STATUS.md), dann den [vollständigen Bericht](V3.7.13-WEBKIT-TESTREPORT.md) lesen. Das [Dateiverzeichnis](FILELIST.md) und `FILES.sha256.json` identifizieren alle Unterlagen. `belege.zip` enthält Originalergebnisse, Abbrüche, A/B-Quellabdrücke und Bilder. Es ist kein Installationspaket. Alle HA-Browserdaten sind simuliert.

## Zwei strikt getrennte Patches

1. **`v3.7.13.diff` — Hauptvorschlag, technisch vorbereitet, von Claude zu prüfen.** Ausgang 66fd1b5. One-Pager-Füllhöhe, abgeschlossene Karussell-FLIP-Animation mit `cancel()`, ein zusätzliches exaktes AIE-Gate-Paar, Runtime-Spiegel und Manifest, Version/Cache 3.7.13, Changelogs, YAML-Kopf und vorgeschlagener Root-Handoff. Zusätzlich neu vorbereitet: explizites `playwright==1.65.3` im vorhandenen Workflow-Installationsaufruf. Requirements bleiben unverändert; so ist keine Erweiterung der geschützten Frontend-Erhaltungsprüfung nötig. Ein Eintrag „freigabefähig“ bedeutet hier zur Prüfung vorgelegt, nicht bereits grün oder zur Produktanwendung freigegeben.
2. **`feder-zeitnachfuehrung.NICHT-FREIGEGEBEN.diff` — zusätzlicher, nicht freigegebener lokaler Versuch.** Inkrementell **nach** dem Hauptpatch. Nur Karussell-Zeitkappung 0,25 → 1 s, zweites Gate-Paar, Runtime/Manifest und zugehörige Changelogzeilen. Nicht standardmäßig anwenden. Kein Teil davon befindet sich im Hauptpatch. Federkonstanten und 240-Hz-Integration bleiben gleich, das Verhalten langer Frames ändert sich jedoch. Der letzte B-Lauf ist nicht grün.

Es wurde ausschließlich `git apply --check` beziehungsweise `--reverse --check` ausgeführt, kein Patch angewandt. Die virtuellen A-/B-Payloads wurden in Speicher gegen die archivierten 296-Dateien-Snapshots und alle 258 Runtime-Manifest-Einträge geprüft. Das ist keine neue Browser-/Gate-QA. Ein Hauptpatch mit CI-Pin ist nicht byteidentisch mit dem früher getesteten Gesamtquellstand; dessen verwalteter Runtime-Payload entspricht A.

## Ursachen und Grenzen

- **One-Pager:** WebKit 2405 verliert nach `_returnOverview` → `_updateSky` → SVG-Austausch die automatische Grid-/Flex-Füllhöhe (413 → 313,0625 px), obwohl Fit-Flags und Zeilenhöhen gleich bleiben. Bereits V3.7.5 reproduziert den Fehler mit 2405, 2388 bleibt in gezielten Gegenproben stabil. Kein belegtes Fit-Pendeln oder Subpixelproblem. Betreiber-CSS fixiert die Höhe ausschließlich im positiv entschiedenen Fit-Grid. Kein identifizierter interner WebKit-Quellcommit.
- **Karussell:** atomar gemessen: beendete FLIP-Animation, `fill:none`, `progress:null`, trotzdem 50,464867 px Resttransform und 48,464844 px Überlappung. Nur diese abgeschlossene Animation wird abgemeldet. Wetterwörter und Textfitting bleiben unverändert. Die konkrete alte CI-1440-Geometrie fehlt; Zuordnung zum lokal belegten Fehlertyp bleibt eine gestützte Schlussfolgerung.
- **Mondfenster:** Original-Microtask-Stand und V3.7.10-rAF-Kontrolle jeweils 30/30, jeweils zwei Solar-Beobachter-Aufrufe bei weiterlaufenden Heartbeats/Updates. Keine bestätigte Schleife; `syncSolarPhase` unverändert. Der spätere Geminiden-Badge-Klicktimeout ist ein anderer Pfad und kein solcher Nachweis.
- **Feder-Zeit:** A nativ/WebKit 2405 bei 1920 px 3486 ms, bestehende Grenze 3000 ms. Nicht ausschließlich WSL. Lange Frame-Abstände bis 771/843 ms gemessen; zusätzliche B-Nachführung gezielt erfolgreich, insgesamt unbestätigt. Keine Testgrenze gelockert. Die ursprüngliche Kompassmechanik bleibt unverändert.

## Ausgeführte QA und ausstehende Entscheidung

Alle Plattform-/Engine-/Versuchszahlen und Einrichtungsfehler stehen im Bericht, insbesondere die korrigierten privaten Launcher-Exitcodes und die Windows-Langpfadumgebung. Letzter Durchgang B/WSL/WebKit 2388: 262/271, neun Feder-Zeitfehler; danach auf Betreiberwunsch gestoppt. Native B-Layouts: Abbrüche nach 114 (2388), 242 (2405) und 136 (Chromium) erfassten, jeweils grünen Kriterien; kein vollständiger 271er-Nachweis. Alle drei nativen B-Browserläufe 184/184 einschließlich `solar-dawn`, Worttest 36/36, Quick-Gate 11/12 wegen Remote-Bytevergleich des unveröffentlichten Payloads.

Playwright 1.65.3 bedeutet **WebKit 2388 und Chromium 1255**. Die bisherigen Chromium-Zahlen gelten für **1259 / Playwright 1.66.0**. Der jetzt nur im Diff vorbereitete CI-Pin wurde nicht ausgeführt. Es gibt keinen grünen Gesamtnachweis mit dieser neuen CI-Kombination. Die portable Demo wurde gebaut, ihre unabhängige portable Prüfung aber nicht gestartet. Kein verifiziertes 3.7.13-Installations-ZIP und keine echte HA-/Companion-/Geräteabnahme.

Claude übernimmt Prüfung, etwaige Anwendung und Abschluss. Keine automatische Matrixfortsetzung aus den Skripten. Hauptpatch und zusätzlicher Feder-Versuch zuerst getrennt bewerten. Änderungen an Produktcode/`develop/v3.7`, ein späterer Push dorthin oder CI-Start werden durch diesen Dokumentationspush nicht freigegeben. Bestehende Tests dürfen nicht abgeschwächt werden. Bei einer später genehmigten Produktänderung Root-Handoff und tatsächliche CI-/Artefaktnachweise konsistent nachführen.

## Aufbewahrter lokaler Stand

Vollständige lokale Rohbelege und B-Arbeitskopie: `C:/Git/Work/Temp/wsp-webkit-3713/`; Authoring-Repo `repo/`, diese Review-Arbeitskopie `review-repo/`, frühere Diagnose `../wsp-webkit-3712/evidence/`. Quellen-Hashes und Dateiverzeichnisse liegen im Beleg-ZIP. Skripte wurden als historische Reproduktionshilfen übernommen; absolute Pfade und Interpreter müssen bei Übernahme angepasst werden. Nicht ungeprüft starten. Auf Disk später ergänzte Diagnosehilfen waren nicht rückwirkend in früher gestarteten Prozessen geladen.
'''
write(out/'HANDOFF-CLAUDE.md',handoff)

status='''# Weather Station Premium · Review-Status V3.7.13

**Christian Köhler — ursprünglicher Schöpfer und Projektgründer.**

Dokumentationsbranch `review/v3.7.13-webkit`, Basis `66fd1b5`. **Keine Produktänderung angewandt, kein CI-Lauf gestartet, kein Zugriffsschreibvorgang auf `develop/v3.7`.** Nur das Committen/Pushen dieses Review-Branches ist freigegeben. Claude übernimmt Prüfung, Anwendung und Abschluss.

| Teil | Vorbereiteter Stand | Offen |
|---|---|---|
| One-Pager-Füllhöhe | Hauptdiff fertig, Betreiber-CSS, Runtime/Manifest | Produktprüfung und Freigabe |
| FLIP-`cancel()` | Hauptdiff fertig, ein zusätzliches exaktes Gate-Paar | Produktprüfung und Freigabe |
| Version/Cache/Changelog | Hauptdiff 3.7.13 DEV synchronisiert | kein Installationspaket |
| CI-WebKit-2388-Pin | nur im Hauptdiff: explizit `playwright==1.65.3` im Workflow; Requirements unverändert | nicht ausgeführt; Chromium 1255 statt bisher geprüftem 1259 |
| Mondfenster-Timeout | Verdacht nicht bestätigt, kein Solar-Fix | einmalige Ursache ungeklärt |
| Feder-Zeitnachführung | **NICHT freigegeben**, separat inkrementeller Diff | kein grüner B-Gesamtnachweis; nicht mit Hauptdiff vermischt |
| Tests | Kriterien/Timeouts unverändert; Diff enthält nur verlangte Versionsmarker | keine neue vollständige CI-/HA-/Geräteabnahme |

## Letzte Zahlen je Engine und Plattform

A = Füllhöhe + FLIP, ohne Feder-Zusatz und ohne neuen CI-Pin. B = A + lokaler Feder-Zusatz, ebenfalls ohne neuen CI-Pin. Layout erwartet 271, Browser 184. Ein Abbruch zählt nicht als bestanden. Keine neuen Suiten für diese Review-Ablage gestartet.

| Patchstand | Plattform | Engine (Playwright) | letzter Layoutstand | letzter Browserstand |
|---|---|---|---|---|
| A | Windows nativ | WebKit 2388 (1.65.3) | Abbruch nach 14 Kriterien; davor Unterbrechung Seite 50 ohne Ergebnis | 184/184 nach ergänzter QA-Abhängigkeit |
| A | Windows nativ | WebKit 2405 (1.66.0) | 270/271; 1920-px-Feder 3486 ms | 184/184 |
| A | Windows nativ | Chromium 1259 (1.66.0) | 271/271 | 184/184 |
| A | WSL Ubuntu 24.04 | WebKit 2388 (1.65.3) | 257/271 (originale Uhr); davor 270/271 mit zusätzlicher fixer Date | 184/184 |
| A | WSL Ubuntu 24.04 | WebKit 2405 (1.66.0) | 271/271 mit zusätzlicher fixer Date | 184/184 |
| A | WSL Ubuntu 24.04 | Chromium 1259 (1.66.0) | 271/271 mit zusätzlicher fixer Date | 184/184 |
| B | Windows nativ | WebKit 2388 (1.65.3) | `goto`-Abbruch nach 114/114 erfassten Kriterien | 184/184 |
| B | Windows nativ | WebKit 2405 (1.66.0) | Badge-Klick-Abbruch nach 242/242 erfassten Kriterien | 184/184 |
| B | Windows nativ | Chromium 1259 (1.66.0) | Bootstrap-Abbruch nach 136/136 erfassten Kriterien | 184/184 |
| B | WSL Ubuntu 24.04 | WebKit 2388 (1.65.3) | **262/271**, neun Feder-Zeitfehler, letzte beendete Runde | nicht gestartet |
| B | WSL Ubuntu 24.04 | WebKit 2405 (1.66.0) | nicht gestartet | nicht gestartet |
| B | WSL Ubuntu 24.04 | Chromium 1259 (1.66.0) | nicht gestartet | nicht gestartet |

Alle abgeschlossenen Browserläufe enthalten `solar-dawn`. Worttest A unter WSL/Windows und B unter Windows jeweils **36/36**. Vollständig erreichte Quick-Gates A/WSL, A/Windows und B/Windows jeweils **11/12 Gruppen**, ausschließlich `dra-remote` rot (lokaler unveröffentlichter 3.7.13 gegen veröffentlichten 3.7.12). Frühere Einrichtungs-/Pfadabbrüche sind im vollständigen Bericht erhalten. B-Matrix nach neun von 18 geplanten Fällen gestoppt; keine Fortsetzung und keine Zeitgrenzenänderung. B ist nicht vollständig grün.

Die neue Kombination Hauptpatch + CI-Pin wurde **nicht** ausgeführt; A-Ergebnisse sind keine QA-Bestätigung dieses CI-Installationsstands. Der Hauptpatch ist technisch zur Review vorbereitet, keine erteilte Anwendungs-/Veröffentlichungsfreigabe. Die zusätzliche Federänderung bleibt ausdrücklich nicht freigegeben.

## Dateien und Integrität

- [Vollständiger Bericht](V3.7.13-WEBKIT-TESTREPORT.md), [Handoff](HANDOFF-CLAUDE.md), [Dateiliste](FILELIST.md).
- `v3.7.13.diff`: eigenständig gegen 66fd1b5; nur mit `git apply --check` geprüft.
- `feder-zeitnachfuehrung.NICHT-FREIGEGEBEN.diff`: ausschließlich nach Hauptdiff; separat halten.
- `skripte/`: historische Diagnose-/Teststarter und Verpackung, mit README und den ursprünglichen Pfadabhängigkeiten.
- `belege.zip`: Original-JSONs, Logs, A/B-Snapshots und simulierte Browserbilder, unter 50 MB; kein Installations-ZIP. Enthält keine vermischten Produktpatches.
- `patch-pruefung.json`: Dateiliste beider Diffs, statische Quellen-/Manifestvergleiche und reine Anwendbarkeitsprüfungen. Kein Testlauf.
- `FILES.sha256.json`: SHA-256 und Bytes aller Review-Dateien außer dieser Hashliste selbst.
'''
write(out/'STATUS.md',status)

# Keep the full set of current private scripts, plus the first diagnosis helpers.
script_names=[]
for p in sorted(base.iterdir()):
    if p.is_file() and p.suffix in ['.py','.mjs','.sh']:
        if p.suffix=='.py':ast.parse(p.read_bytes(),filename=p.name)
        write(out/'skripte'/p.name,p.read_bytes());script_names.append(p.name)
prior=base.parent/'wsp-webkit-3712'
prior_names=[]
for p in sorted(prior.iterdir()):
    if p.is_file() and p.suffix in ['.py','.mjs','.js','.sh','.css']:
        if p.suffix=='.py':ast.parse(p.read_bytes(),filename=p.name)
        write(out/'skripte/vorherige-diagnose'/p.name,p.read_bytes());prior_names.append(p.name)
write(out/'skripte/README.md','''# Weather Station Premium · historische Diagnose- und Testskripte

Christian Köhler — ursprünglicher Schöpfer und Projektgründer.

Nur zur Prüfung und Reproduktion nach neuer Betreiberanweisung. Keine Matrix wurde für diese Review-Ablage ausgeführt. Absolute Windows-/WSL-Pfade, lokale SDK-Umgebungen, Git-Arbeitskopien und private Dateiabdrücke sind in den Skripten festgelegt und müssen vor einer Übernahme angepasst werden. Einige Hilfen laden Toolchains/Browser oder schreiben isolierte Testverzeichnisse; andere (z. B. `apply_frame_fix.py`, `bump_version.py`) dienten historisch zum lokalen Erstellen der Kandidaten. Nicht automatisch ausführen. Die nicht freigegebene Federänderung darf nicht über ein solches Hilfsskript unbeabsichtigt übernommen werden.

`run_suite.py` startet unveränderte Repository-Suiten mit den erlaubten Versionsmarkern und externer Protokollierung. `probe_old_timing.py`, `moon_probe.py` und `spring_model_probe.mjs` enthalten gezielte externe Diagnosen. `record_windows_toolchain.py`/`probe_windows_paths.py` sichern Umgebungsbefunde. `collect_review_results.py`, `audit_review.py` und `assemble_review.py` sammeln Originalbelege/Dateiabdrücke; sie ersetzen keine Produkt-QA. Der B-Controller enthält eine Startsperre nach dem Betreiberstopp. Später hinzugefügte Diagnosen waren nicht rückwirkend in früher gestarteten Prozessen geladen.

Die ursprüngliche Verzeichnisstruktur ist im Prüfbericht beschrieben. JSON-Snapshots und Ergebnisse liegen in `../belege.zip`; sie müssten für eine spätere ausdrücklich beauftragte Reproduktion passend entpackt werden. Der historische Windows-UTF-8-Starterfehler und seine korrigierten Exitcodes sind im Bericht dokumentiert. Die alten Skripte unter `vorherige-diagnose/` gehören zur ursprünglichen Eingrenzung von V3.7.5/V3.7.12 und enthalten zusätzliche relative Pfade.

`prepare_review_branch.py` erzeugt diese Dokumentationsablage aus den vorhandenen lokalen Dateien und prüft Patches nur mit `--check`; es wendet keinen Produktpatch an. Es ist ebenfalls eine lokale, pfadgebundene Hilfsdatei, kein universeller Installer.
''')

# Repack evidence, intentionally excluding the old combined B patch and old top-level summaries.
pack=base/'review'
members={}
for folder in ['evidence','previews','candidate-A']:
    for p in sorted((pack/folder).rglob('*')):
        if p.is_file():members[p.relative_to(pack).as_posix()]=p.read_bytes()
members['README.md']='''# Weather Station Premium · Originalbelege für Claude

Christian Köhler — ursprünglicher Schöpfer und Projektgründer.

Historischer A/B-Analysezustand, auf Betreiberwunsch nach B/WSL/WebKit 2388 mit 262/271 gestoppt. Keine neuen Suiten. Alle HA-Browserdaten und Bilder sind simuliert. A-Bilder sind keine B-Abnahme. Die vollständige Einordnung liegt außerhalb dieses ZIPs in STATUS.md, HANDOFF-CLAUDE.md und V3.7.13-WEBKIT-TESTREPORT.md.

Dieses ZIP enthält Ergebnisse, Logs, private Quellenabdrücke, Messungen und Bilder; keine vermischten Produktpatches und kein Installationspaket. Hauptdiff und nicht freigegebene Federänderung liegen getrennt neben diesem ZIP. Die alte Diagnose enthält ursprüngliche relative Links; deren zusätzliche Belege sind in der lokalen Originalablage aufbewahrt. Wichtigste Messungen sind hier beigefügt. Rohdatei native-matrix.json hat historische Launcher-Exitcodefehler; maßgeblich sind innere Metadaten plus native-matrix-reconciled.json. owner-stop-final.json dokumentiert den beabsichtigten Controllerstopp.
'''.encode('utf-8')
members['preview-index.html']=b'''<!doctype html><html lang="de"><meta charset="utf-8"><title>Weather Station Premium - Browserbelege</title><h1>Weather Station Premium</h1><p>Christian K\xc3\xb6hler - urspr\xc3\xbcnglicher Sch\xc3\xb6pfer und Projektgr\xc3\xbcnder.</p><p>Historische A/B-Belege. Alle HA-Daten simuliert. A-Bilder sind keine B-Abnahme.</p>'''+b''.join(('<p>'+p+'</p><img loading="lazy" style="max-width:100%" src="'+p+'" alt="Simulierte HA-Daten - '+p+'">').encode('utf-8') for p in sorted(members) if p.startswith('previews/') and p.endswith('.png'))+b'</html>\n'
members['FILES.sha256.json']=(json.dumps({p:{'sha256':sha(raw),'bytes':len(raw)} for p,raw in members.items()},indent=2)+'\n').encode()
with zipfile.ZipFile(out/'belege.zip','w',zipfile.ZIP_DEFLATED,compresslevel=6) as z:
    for p,raw in sorted(members.items()):z.writestr(p,raw)
assert (out/'belege.zip').stat().st_size < 50_000_000

audit={'base_commit':base_commit,'review_branch':'review/v3.7.13-webkit','product_patches_applied':False,
       'new_qa_runs':False,'main_patch_files':sorted(proposed_a),
       'not_approved_incremental_patch_files':extra_paths,
       'main_diff_sha256':sha(main_diff),'extra_diff_sha256':sha(extra_diff),
       'main_apply_check_against_base':True,'extra_reverse_check_against_existing_B':True,
       'main_managed_payload_equals_archived_A':snapshot_a['managed_tree_sha256'],
       'main_plus_extra_managed_payload_equals_archived_B':snapshot_b['managed_tree_sha256'],
       'managed_files_each':len(snapshot_a['files']),'runtime_manifest_entries_checked':len(manifest['files']),
       'test_edits_version_only':test_paths,'main_aie_added_pairs':1,'extra_aie_added_pairs':1,
       'ci_pin_only_in_patch':'workflow pip install: playwright==1.65.3',
       'ci_pin_webkit_revision':'2388','ci_pin_chromium_revision':'1255','previously_tested_chromium_revision':'1259',
       'scripts':script_names,'prior_scripts':prior_names,'evidence_zip_bytes':(out/'belege.zip').stat().st_size}
write(out/'patch-pruefung.json',json.dumps(audit,indent=2,ensure_ascii=False)+'\n')

# Confirm no new credential literals are packed, without printing matching text.
for p in out.rglob('*'):
    if p.is_file() and p.suffix!='.zip':
        assert not re.search(rb'(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{40,})',p.read_bytes()),p.name
assert not git(review,'diff','--name-only').strip(),'Product files were changed'
files=sorted([p.relative_to(out).as_posix() for p in out.rglob('*') if p.is_file()]+['FILELIST.md','FILES.sha256.json'])
assert len(files)==len(set(files))
filelist='# Weather Station Premium · vollständige Review-Dateiliste\n\nChristian Köhler — ursprünglicher Schöpfer und Projektgründer.\n\nAlle '+str(len(files))+' neuen Dateien liegen ausschließlich unter `docs/codex/webkit-v3.7.13/`. Produktcode bleibt bei 66fd1b5.\n\n```text\n'+'\n'.join(files)+'\n```\n'
write(out/'FILELIST.md',filelist)
hashes={p.relative_to(out).as_posix():{'sha256':sha(p.read_bytes()),'bytes':p.stat().st_size} for p in sorted(out.rglob('*')) if p.is_file() and p.name!='FILES.sha256.json'}
write(out/'FILES.sha256.json',json.dumps(hashes,indent=2,ensure_ascii=False)+'\n')
print(json.dumps({'folder':str(out),'files':len(files),'main_patch_files':len(proposed_a),'extra_patch_files':len(extra_paths),'belege_zip_bytes':audit['evidence_zip_bytes'],'runtime_manifest_entries_checked':len(manifest['files']),'product_files_changed':False},indent=2))
