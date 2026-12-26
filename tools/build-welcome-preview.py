"""Version-matched real card host plus simulated platform state for WSP-WELCOME-001."""
from pathlib import Path
import re
ROOT=Path(__file__).resolve().parents[1]
s=(ROOT/'frontend/demo.html').read_text(encoding='utf-8')
hook='installNativeDemo(card,hass,entities,states,syncAie);'
assert s.count(hook)==1
s=s.replace(hook,"card._nativeSetupSeen=true;"+hook+"const welcomeModule=await import('./tests/welcome-scenarios.js');await welcomeModule.installWelcomeDemo(card,hass,states);")
s=re.sub(r'\b3\.8\.\d+ DEV\b',(ROOT/'VERSION').read_text(encoding='utf-8').strip(),s)
(ROOT/'frontend/preview-welcome.html').write_text(s,encoding='utf-8',newline='\n')
