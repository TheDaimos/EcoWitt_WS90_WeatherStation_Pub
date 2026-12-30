"""V3.9.6 · One-Pager auf iPad-Größen in einem echten Home Assistant (Dashboard-Ansicht und Seitenleisten-Panel).

Christian Köhler, ursprünglicher Schöpfer und Projektgründer.

Aufruf (Python 3.14-Umgebung aus <PME>/tests/ha/requirements.txt):
    python ha-onepager-v396.py --pme <Checkout premium-map-engine-dev, Paket in dist/> [--shots Ordner] [--keep]
Echt: Home Assistant, beide Integrationen aus ihren Paketen, Browser (Chromium/SwiftShader), Karten, Höhendaten aus <PME>/fixtures/dem.
Nachgestellt (aus dem PME-Prüfstand): WeatherRouter (router_stub, erfundene Werte), DWD-Radarbilder, bei fehlendem Netz die Grundkarte.
Kein Ersatz für die Prüfung auf Geräten; zur Leistung auf dem Telefon sagt dieser Lauf nichts.
"""
import argparse, json, pathlib, re, shutil, sys

ap = argparse.ArgumentParser(); ap.add_argument("--pme", required=True); ap.add_argument("--shots"); ap.add_argument("--keep", action="store_true")
args = ap.parse_args()
PME_ROOT = pathlib.Path(args.pme).resolve(); WSP = pathlib.Path(__file__).resolve().parents[2]
sys.path.insert(0, str(PME_ROOT / "tests/ha"))
import urllib.parse
from playwright.sync_api import sync_playwright
import ersatzkarte, router_stub
from stand import Stand, FIND, ARGS

shots = pathlib.Path(args.shots).resolve() if args.shots else None
online = ersatzkarte.reachable(); print("Grundkarte:", "OpenFreeMap" if online else "Ersatzkacheln aus Natural Earth"); print("WeatherRouter: nachgestellt, Werte erfunden")
# Prüfort ohne Bezug zu einem echten Haushalt: Harzrand (öffentlich bekanntes Mittelgebirge, im DGM200-Bereich)
stand = Stand("weather_router:\n", 51.80, 10.62); check = stand.check
stand.copy(WSP / "custom_components/weather_station_premium", "weather_station_premium"); stand.copy(PME_ROOT / "tests/ha/router_stub", "weather_router")
PACKAGE = next((PME_ROOT / "dist").glob("premium_map_engine-*.zip")); stand.unpack(PACKAGE)
version = (WSP / "VERSION").read_text().split()[0]


def dwd(route):
    q = dict(urllib.parse.parse_qsl(urllib.parse.urlparse(route.request.url).query)); w, s, e, n = map(float, q["bbox"].split(","))
    route.fulfill(status=200, headers={"Access-Control-Allow-Origin": "*"}, content_type="image/png", body=router_stub.tile(w, s, e, n, int(q["width"]), int(q["height"])))
def prepare(c):
    c.route("https://maps.dwd.de/**", dwd)
    if not online: ersatzkarte.install(c)


JS = "window.find=" + FIND + ";window.wait=ms=>new Promise(r=>setTimeout(r,ms));window.card=()=>find('weather-station-premium');window.slotOf=()=>card().shadowRoot.querySelector('[data-fk-map-slot]')||card().shadowRoot.querySelector('[data-dwd-map-slot]');" + """
window.press=(data)=>{const b=document.createElement('button');Object.assign(b.dataset,data);card().shadowRoot.querySelector('.menubox').append(b);b.click();b.remove()};
window.until=async(f,ms=60000)=>{const t=performance.now();while(performance.now()-t<ms){const v=await f();if(v)return v;await wait(150)}return null};
window.region=async()=>{press({fachkarte:'region'});await until(()=>slotOf()?.dataset.mapState==='ready'&&slotOf().dataset.mapEngine);await wait(1500);slotOf()?.scrollIntoView({block:'center'});return state()};
window.settings=async()=>{press({aieTab:'settings'});await until(()=>card().shadowRoot.querySelector('[data-map-engine-setting]'));await wait(1200);const x=card().shadowRoot.querySelector('[data-map-engine-setting]');x.scrollIntoView({block:'center'});return x.querySelector('.wsp-map-engine-state').innerText.trim()};
window.lage=()=>card().shadowRoot.querySelector('.wsp-map-engine-state')?.innerText.trim();
window.state=()=>{const s=slotOf();return {map:s?.dataset.mapState,engine:s?.dataset.mapEngine,foot:s?._foot?.innerText??'',credits:s?._credits?.innerText??'',note:s?._foot?.querySelector('[data-terrain-note]')?.hidden===false?s._foot.querySelector('[data-terrain-note]').textContent:''}};
window.close_=()=>{const m=card()?.shadowRoot?.querySelector('.menu');if(m?.open){m.querySelector('[data-close-menu]')?.click();if(m.open)m.close()}};
window.begin=async()=>{await until(()=>card()?.shadowRoot?.querySelector('.menubox'),60000);for(let i=0;i<6;i++){await wait(900);close_()}};
window.M=async()=>{const u=performance.getEntriesByType('resource').map(e=>e.name).find(n=>/\\/runtime\\/map-engine\\.js\\?v=/.test(n));return import(u)};
window.pm=async()=>(await M()).engineMap(card());
window.scene=async()=>{const m=await pm();const s=m?.getScene?.();return s?{shading:s.shading,terrain:s.terrain,strength:s.shadingStrength,exaggeration:s.exaggeration,available:s.terrainAvailable,active:s.terrainActive,relief:s.relief}:null};
window.terrainSetting=()=>{const b=card().shadowRoot.querySelector('[data-map-terrain-setting]');return b?{hidden:b.hidden,chosen:[...b.querySelectorAll('[data-aie-map-terrain]')].find(x=>x.getAttribute('aria-checked')==='true')?.dataset.aieMapTerrain,note:b.querySelector('[data-terrain-setting-note]')?.hidden?'':b.querySelector('[data-terrain-setting-note]')?.textContent,select:!!b.querySelector('select')}:null};
window.pickTerrain=v=>card().shadowRoot.querySelector('[data-aie-map-terrain="'+v+'"]').click();
window.pickStyle=v=>card().shadowRoot.querySelector('[data-aie-map-style="'+v+'"]').click();
// Liegen die Flächen der Wetterstation über dem Gelände am richtigen Ort? Innere Punkte der Warnflächen über das Gelände projizieren
// (gl.project berücksichtigt die Höhe) und dort in der Flächenebene abfragen. Ränder, Muster und Konturen bleiben außen vor.
window.placed=async()=>{const gl=(await pm()).map,ids=gl.getStyle().layers.map(l=>l.id),fill=gl.getStyle().layers.find(l=>/warn/i.test(l.id)&&l.type==='fill');let tried=0,hit=0;const hits=[],inside=(p,r)=>{let c=false;for(let a=0,b=r.length-1;a<r.length;b=a++){const [xi,yi]=r[a],[xj,yj]=r[b];if((yi>p[1])!==(yj>p[1])&&p[0]<(xj-xi)*(p[1]-yi)/(yj-yi)+xi)c=!c}return c};
 if(fill){const seen=new Set();for(const x of gl.querySourceFeatures(fill.source)){const g=x.geometry,rings=g.type==='Polygon'?[g.coordinates[0]]:g.type==='MultiPolygon'?g.coordinates.map(q=>q[0]):[];
  for(const r of rings){const xs=r.map(q=>q[0]),ys=r.map(q=>q[1]),[x0,x1,y0,y1]=[Math.min(...xs),Math.max(...xs),Math.min(...ys),Math.max(...ys)];
   for(let a=1;a<6;a++)for(let b=1;b<6;b++){const p=[x0+(x1-x0)*a/6,y0+(y1-y0)*b/6];if(!inside(p,r))continue;const key=p.map(v=>v.toFixed(4)).join(',');if(seen.has(key))continue;seen.add(key);
    const px=gl.project(p),c=gl.getCanvas();if(px.x<8||px.y<8||px.x>c.clientWidth-8||px.y>c.clientHeight-8)continue;tried++;if(gl.queryRenderedFeatures([px.x,px.y],{layers:[fill.id]}).length){hit++;hits.push(key);}}}}}
 const pts={};for(const l of gl.getStyle().layers.filter(l=>/^pme-(gauges|stations|nearest-rain)-dot$/.test(l.id))){let n=0,h=0;for(const x of gl.querySourceFeatures(l.source)){if(x.geometry.type!=='Point')continue;const px=gl.project(x.geometry.coordinates),c=gl.getCanvas();if(px.x<8||px.y<8||px.x>c.clientWidth-8||px.y>c.clientHeight-8)continue;n++;if(gl.queryRenderedFeatures([[px.x-3,px.y-3],[px.x+3,px.y+3]],{layers:[l.id]}).length)h++;}pts[l.id]=[h,n];}
 return {hits,points:pts,all:ids.filter(i=>/^pme-/.test(i)),markers:(await pm()).root?.querySelectorAll?.('.maplibregl-marker').length??null,gauges:ids.some(i=>/gauge|pegel/i.test(i)),layers:fill?[fill.id]:[],radar:ids.some(i=>/radar/i.test(i)),warnings:ids.some(i=>/warn|hazard/i.test(i)),tried,hit,terrain:!!gl.getTerrain(),pitch:+gl.getPitch().toFixed(1),bearing:+gl.getBearing().toFixed(1)}};
// Quellenzeile: vollständig sichtbar, nicht abgeschnitten, verdeckt keinen Knopf
window.creditBox=()=>{const s=slotOf(),c=s?._credits;if(!c)return null;const r=c.getBoundingClientRect(),btns=[...(s._foot?.querySelectorAll('button')||[]),...card().shadowRoot.querySelectorAll('.menubox button')].filter(b=>b.getClientRects().length&&!b.closest('[hidden]'));
 const covered=btns.filter(b=>{const q=b.getBoundingClientRect();if(q.width<2||q.height<2)return false;const e=card().shadowRoot.elementFromPoint(q.left+q.width/2,q.top+q.height/2);return e&&!b.contains(e)&&c.contains(e)});
 return {text:c.innerText,clipped:c.scrollWidth>c.clientWidth+1||c.scrollHeight>c.clientHeight+1,overflowX:document.documentElement.scrollWidth>innerWidth+1,width:Math.round(r.width),covered:covered.map(b=>b.innerText.trim()||b.className).slice(0,4),style:getComputedStyle(c).textOverflow+'/'+getComputedStyle(c).whiteSpace}};
window.sky=async()=>{const m=await pm(),k=m.getSky?.();return k?{active:k.active,reason:k.reason,sun:k.sun&&{alt:+k.sun.altitudeDeg.toFixed(1),az:+k.sun.azimuthDeg.toFixed(1),source:k.sun.source},moon:k.moon&&{alt:+k.moon.altitudeDeg.toFixed(1),az:+k.moon.azimuthDeg.toFixed(1),source:k.moon.source}}:null};
window.sizeOf=async()=>{const s=slotOf();if(!s)return {size:null};const r=s.getBoundingClientRect(),own=s.dataset.mapEngine==='own',m=own?null:await pm(),gl=own?s.querySelector('canvas'):m?.map?.getCanvas?.(),b=s.querySelector(':scope>.wsp-map-size');return {size:s.dataset.mapSize,w:Math.round(r.width),h:Math.round(r.height),top:Math.round(r.top),left:Math.round(r.left),vw:innerWidth,vh:innerHeight,canvas:gl?[gl.clientWidth,gl.clientHeight]:null,fs:!!(document.fullscreenElement),pseudo:s.classList.contains('wsp-map-pseudo-full'),buttons:b?[...b.querySelectorAll('button')].map(x=>{const q=x.getBoundingClientRect();return [x.dataset.mapSize,x.getAttribute('aria-pressed'),Math.round(q.height),Math.round(q.width)]}):null,dockCredits:!!s.querySelector('.wsp-map-dock .dwd-map-credits'),layer:!!s.closest('.wsp-map-layer'),corners:[[3,3],[innerWidth-3,3],[3,innerHeight-3],[innerWidth-3,innerHeight-3]].map(([x,y])=>{const e=card().shadowRoot.elementFromPoint(x,y);return !!e&&s.contains(e)}),credits:(s._credits?.innerText||'')}};
window.pickSize=v=>slotOf().querySelector(':scope>.wsp-map-size [data-map-size="'+v+'"]').click();
window.skyOpt=async()=>{const m=await pm(),sc=m.getScene(),k=m.getSky();return {celestial:sc.celestial,stars:sc.stars,twinkle:sc.twinkle,active:k.active,reason:k.reason,sun:!!k.sun,moon:!!k.moon,starsOn:!!k.stars,figures:(k.stars?.figures||[]).map(f=>f.name)}};
window.skySetting=()=>{const b=card().shadowRoot.querySelector('[data-map-sky-setting]');if(!b)return null;const g={};for(const x of b.querySelectorAll('[data-aie-map-sky]'))if(x.getAttribute('aria-checked')==='true')g[x.dataset.aieMapSky]=x.dataset.skyValue;return {hidden:b.hidden,chosen:g,groups:b.querySelectorAll('[role=radiogroup]').length,labels:[...b.querySelectorAll('.wsp-map-engine-row>span')].map(s=>s.innerText.trim())}};
window.pickSky=(k,v)=>card().shadowRoot.querySelector('[data-aie-map-sky="'+k+'"][data-sky-value="'+v+'"]').click();
window.liveSky=async(k,v)=>{(await M()).chooseSky(card(),k,v);await wait(1800);return 0};
0; // Ende: Playwright ruft einen Funktionswert sonst sofort auf
"""
START = "localStorage.setItem('wsp.welcome.v3.8.seen','1');"
PME = "localStorage.getItem('wsp.map.engine.v1')||localStorage.setItem('wsp.map.engine.v1','pme');"  # neuer Browserkontext: Wunsch PME wie beim Gerät, das sie gewählt hat
LICENCE = "© GeoBasis-DE / BKG (2026) dl-de/by-2-0 (Daten verändert)"


def station(browser, width=1280, height=1000, path="/wetter-karte/0", init="", **ctx):
    page = stand.page(browser, path, width, height, START + init, prepare, **ctx); stand.confirm_port(page); page.evaluate(JS)
    page.evaluate("begin()"); return page
def snap(page, name, full=False):
    if shots: shots.mkdir(parents=True, exist_ok=True); page.wait_for_timeout(900); page.screenshot(path=str(shots / f"{name}.png"), full_page=full)
def ws(page, message): return page.evaluate("(m)=>card()._rawHass.callWS(m)", message)
def overview(page): return ws(page, {"type": "premium_map_engine/admin/overview"})
def norm(t): return re.sub(r"\s+", " ", t.replace("\u00a0", " ")).strip()
def errors(page, label):
    ours = [e for e in page.errors if e.strip() != "Object" and "showModal" not in e]
    told = [l[:260] for l in page.log if "ABGELEHNT" in l and re.search("map-engine|premium_map_engine|pme-|terrain", l)]
    check(not ours and not told, f"{label}: keine Seitenfehler ({(ours + told)[:2]})")
def open_pme(page):
    page.evaluate("settings()"); page.locator("weather-station-premium").locator("[data-aie-map-engine=pme]").click()
    page.evaluate("until(()=>/betriebsbereit/.test(lage()),40000)"); page.evaluate("close_()"); page.wait_for_timeout(600)
    r = page.evaluate("region()"); page.wait_for_timeout(2500); return r
def profile(page):
    p = next((x for x in overview(page)["profiles"] if x["id"] == "WSP-DEV"), None); return p



def at(utc):  # Uhr der Seite auf eine feste UTC-Zeit stellen (läuft ab dort weiter)
    return f"(()=>{{const off={utc}-Date.now(),N=Date.now.bind(Date);Date.now=()=>N()+off;}})();"

try:
    stand.start(); stand.onboard(); stand.add("weather_station_premium", {"show_sidebar_panel": True}); stand.add("premium_map_engine")
    with sync_playwright() as p:
        b = p.chromium.launch(args=ARGS)
        page = station(b, path="/weather-station-premium")
        ws(page, {"type": "lovelace/dashboards/create", "url_path": "wetter-karte", "title": "Wetter", "icon": "mdi:weather-cloudy", "show_in_sidebar": True, "require_admin": False, "mode": "storage"})
        ws(page, {"type": "lovelace/config/save", "url_path": "wetter-karte", "config": {"views": [{"title": "Wetter", "type": "panel", "cards": [{"type": "custom:weather-station-premium"}]}]}}); page.context.close()
        # Höhendaten aus dem PME-Prüfstand bereitstellen, neu starten
        stand.stop(); target = stand.config / ".cache/premium_map_engine/terrain"; target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copytree(PME_ROOT / "fixtures/dem", target, dirs_exist_ok=True); stand.start()
        LOOK = "(async()=>{(await pm()).setCamera({center:[10.62,51.70],zoom:9.4,pitch:76,bearing:%d},{animate:false})})()"
        # T16 One-Pager in echter HA-Oberfläche auf iPad-Größen (Chromium; Safari prüft Christian)
        MEAS = """async()=>{const c=card();c._setPreset?.('one_pager');await wait(1800);const r=c.shadowRoot,ov=r.querySelector('.overview'),hc=r.querySelector('ha-card');
          let sc=null;for(let el=c.parentElement||c.getRootNode()?.host;el;el=el.parentElement||el.getRootNode()?.host){if(el===document.documentElement||el===document.body)continue;if(/auto|scroll/.test(getComputedStyle(el).overflowY)&&el.scrollHeight>el.clientHeight+1){sc=el;break}}
          const b=hc.getBoundingClientRect();return {zoom:+(ov.dataset.oneZoom||1),fit:ov.dataset.oneFit,bottom:Math.round(b.bottom),vh:innerHeight,scroll:sc?sc.scrollHeight-sc.clientHeight:0,doc:document.documentElement.scrollHeight-innerHeight}}"""
        for path in ("/wetter-karte/0", "/weather-station-premium"):
            for name, w, h in (("ipad-11-quer", 1180, 820), ("ipad-11-hoch", 820, 1180), ("ipad-mini-quer", 1133, 744)):
                page = station(b, w, h, path=path, has_touch=True); m = page.evaluate(MEAS)
                check(m["bottom"] <= m["vh"] + 1 and m["scroll"] <= 1 and m["doc"] <= 1 and m["zoom"] >= .78, f"T16 {path} {name}: Karte endet bei {m['bottom']} von {m['vh']} px, kein Scrollen ({m['scroll']}/{m['doc']}), zoom {m['zoom']}, eingepasst {m['fit']}")
                snap(page, f"t16{path.replace('/', '-')}-{name}"); errors(page, f"T16 {path} {name}"); page.context.close()
        b.close()
    log = (stand.config / "lauf.log").read_text(); ours = [l for l in log.splitlines() if ("premium_map_engine" in l or "weather_station_premium" in l) and (" ERROR " in l or " WARNING " in l) and not re.search("has not been tested|blocking call|consumer_bridge", l)]
    check(not ours, f"Protokoll ohne eigene Warnungen: {ours[:3]}")
except Exception:
    print("Protokoll:", *[l[:260] for l in (stand.config / "lauf.log").read_text().splitlines() if "ERROR" in l or "Error" in l][-12:], sep="\n  "); raise
finally: stand.end(args.keep)
print(f"\n{len(stand.failures)} Fehler · Weather Station Premium {version} · {PACKAGE.name}"); sys.exit(1 if stand.failures else 0)
