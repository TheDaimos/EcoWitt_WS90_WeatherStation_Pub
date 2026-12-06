"""One final V309 metadata/runtime build after all 13 category checkpoints."""
from pathlib import Path
import json,subprocess,sys
R=Path(__file__).resolve().parents[1]
def main():
 s=json.loads((R/'docs/V3.0.9-WORK-STATUS.json').read_text(encoding='utf-8'));assert len(s['categories'])==13 and all(c['complete'] for c in s['categories'].values())
 for p in (R/'frontend').glob('*.js'):
  text=p.read_text(encoding='utf-8');out=text.replace('?v=3.0.8','?v=3.0.9')
  if p.name=='weather-station-premium.js':out=out.replace('3.0.8','3.0.9')
  if out!=text:p.write_text(out,encoding='utf-8')
 for name in ['frontend/demo.html','frontend/tests/native-demo.js','custom_components/weather_station_premium/const.py','custom_components/weather_station_premium/build_info.py','custom_components/weather_station_premium/manifest.json','custom_components/weather_station_premium/www/panel.js']:
  p=R/name;p.write_text(p.read_text(encoding='utf-8').replace('3.0.8','3.0.9'),encoding='utf-8')
 (R/'VERSION').write_text('3.0.9 DEV\n')
 p=R/'frontend/beispiel.yaml';p.write_text('# V3.0.9 DEV: vollständige Wetterbibliothek; bestehende Iconpräferenzen/PKG unverändert.\n'+p.read_text(encoding='utf-8').replace('?v=3.0.8','?v=3.0.9'),encoding='utf-8')
 p=R/'README.md';p.write_text('V3.0.9 DEV integriert die vollständige Betreiberbibliothek mit unveränderten Originalthemen und verfeinert die drei Premium-Formulare. [Übergabe](docs/V3.0.9-DEV-HANDOFF.md), [Prüfbericht](docs/V3.0.9-TESTS.md), [Grafiknachweis](artwork/weather-states/import-report.json).\n\n'+p.read_text(encoding='utf-8'),encoding='utf-8')
 p=R/'CHANGELOG.md';p.write_text('# V3.0.9 DEV\n\n- Alle 126 Eingänge/124 eindeutigen Grafikquellen nachvollzogen; Rahmenvarianten und bestehende IDs erhalten. Drei dokumentierte Zuordnungskonflikte bleiben archiviert.\n- Eigener Sonnenaufgang-Blitzeis-Systemstandard; vollständige manuelle und stabile rubrikbezogene Automatik-Auswahl.\n- Drei gezielt harmonisierte Premium-Formulare; bestehende Writer und AIE-Regeln unverändert.\n- Vollständige native DEV-Installations-/DRA-Lieferung, keine neue PKG und keine Live-Installation.\n\n'+p.read_text(encoding='utf-8'),encoding='utf-8')
 p=R/'deploy-relay.json';d=json.loads(p.read_text());d['policy'].update(max_files=512,max_uncompressed_bytes=128*1024*1024);p.write_text(json.dumps(d,indent=2)+'\n')
 p=R/'tools/build-v301-runtime.py';p.write_text(p.read_text(encoding='utf-8').replace("'frontend_version':'3.0.8'","'frontend_version':'3.0.9'"),encoding='utf-8')
 p=R/'.github/workflows/wsp-dev-delivery.yml';p.write_text(p.read_text().replace('V3.0.8','V3.0.9').replace('v3_0_8','v3_0_9').replace('v308','v309'),encoding='utf-8')
 subprocess.run([sys.executable,'tools/build-v301-runtime.py'],cwd=R,check=True)
 files=[p for p in (R/'custom_components/weather_station_premium').rglob('*') if p.is_file() and '__pycache__' not in p.parts]
 total=sum(p.stat().st_size for p in files);assert len(files)<512 and total<128*1024*1024
 print('Managed payload',len(files),'files',total,'bytes')
if __name__=='__main__':main()
