"""Reproduce the standalone demo from the tracked runtime source."""
from pathlib import Path
import base64, json, re
p = Path(__file__).resolve().parents[1] / "frontend"
mods = {"compass.js":"SpringCompass,compassSVG","history.js":"PERIODS,fetchHistory,num,rangeFor","weather-effects.js":"WeatherGlass,weatherMode","astronomy.js":"celestial,phaseName,skySVG","views.js":"VIEWS,viewCSS,selectPreset,initialPreset"}
chunks = []
for fn, names in mods.items():
    source = (p / fn).read_text(encoding="utf-8")
    source = re.sub(r"\bexport (?=(?:async )?(?:class|function|const)\b)", "", source)
    chunks.append("const {" + names + "}=(()=>{" + source + ";return {" + names + "};})();")
card = re.sub(r"^import .*?;\n", "", (p / "weather-station-premium.js").read_text(encoding="utf-8"), flags=re.M)
assets = {x.stem: "data:image/webp;base64," + base64.b64encode(x.read_bytes()).decode() for x in sorted((p / "assets").glob("*.webp"))}
card = card.replace('n=>new URL(`./assets/${n}.webp`,import.meta.url).href', "n=>(" + json.dumps(assets) + ")[n]")
html = (p / "demo.html").read_text(encoding="utf-8").replace("import './weather-station-premium.js';", "\n".join(chunks) + "\n" + card)
(p / "demo-standalone.html").write_text(html, encoding="utf-8")
print("Standalone demo generated")
