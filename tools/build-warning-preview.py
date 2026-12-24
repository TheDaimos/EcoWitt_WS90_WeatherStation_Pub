"""Use the real demo host with the warning-only synthetic provider adapter."""
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
source=(ROOT/'frontend/demo.html').read_text(encoding='utf-8')
hook='installNativeDemo(card,hass,entities,states,syncAie);'
assert source.count(hook)==1
source=source.replace(hook,"card._nativeSetupSeen=true;"+hook+"window.changeWeather('clear');const warningDemoModule=await import('./tests/warning-scenarios.js');await warningDemoModule.installWarningDemo(card,hass);")
(ROOT/'frontend/preview-warnings.html').write_text(source,encoding='utf-8',newline='\n')
