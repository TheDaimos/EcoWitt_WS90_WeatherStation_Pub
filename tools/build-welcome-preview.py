"""Version-matched real card host plus simulated platform state for WSP-WELCOME-001."""
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
s=(ROOT/'frontend/demo.html').read_text(encoding='utf-8')
hook='installNativeDemo(card,hass,entities,states,syncAie);'
assert s.count(hook)==1
s=s.replace(hook,"card._nativeSetupSeen=true;"+hook+"const welcomeModule=await import('./tests/welcome-scenarios.js');await welcomeModule.installWelcomeDemo(card,hass,states);")
s=s.replace('3.8.62 DEV','3.8.63 DEV')
(ROOT/'frontend/preview-welcome.html').write_text(s,encoding='utf-8',newline='\n')
