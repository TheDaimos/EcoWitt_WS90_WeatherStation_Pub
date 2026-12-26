"""Use the real demo host with the warning-only synthetic provider adapter."""
from pathlib import Path
import re
ROOT=Path(__file__).resolve().parents[1]
source=(ROOT/'frontend/demo.html').read_text(encoding='utf-8')
hook='installNativeDemo(card,hass,entities,states,syncAie);'
assert source.count(hook)==1
source=source.replace(hook,"card._nativeSetupSeen=true;"+hook+"window.changeWeather('clear');const warningDemoModule=await import('./tests/warning-scenarios.js');await warningDemoModule.installWarningDemo(card,hass);")
source=re.sub(r'\b3\.8\.\d+ DEV\b',(ROOT/'VERSION').read_text(encoding='utf-8').strip(),source)
(ROOT/'frontend/preview-warnings.html').write_text(source,encoding='utf-8',newline='\n')
