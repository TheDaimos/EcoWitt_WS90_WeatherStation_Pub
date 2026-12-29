"""V3.9.3 · Gelände auf der Premiumkarte in einem echten Home Assistant mit Weather Station Premium und PME.

Christian Köhler, ursprünglicher Schöpfer und Projektgründer.

Aufruf (Python 3.14-Umgebung aus <PME>/tests/ha/requirements.txt):
    python ha-terrain-v393.py --pme <Checkout premium-map-engine-dev, Paket in dist/> [--shots Ordner] [--keep]
Echt: Home Assistant, beide Integrationen aus ihren Paketen, Browser (Chromium/SwiftShader), Karten, Höhendaten aus <PME>/fixtures/dem.
Nachgestellt (aus dem PME-Prüfstand): WeatherRouter (router_stub, erfundene Werte), DWD-Radarbilder, bei fehlendem Netz die Grundkarte.
Kein Ersatz für die Prüfung auf Geräten; zur Leistung auf dem Telefon sagt dieser Lauf nichts.
"""
import argparse, json, pathlib, re, shutil, sys

ap = argparse.ArgumentParser(); ap.add_argument("--pme", required=True); ap.add_argument("--shots"); ap.add_argument("--keep", action="store_true"); ap.add_argument("--alt", help="Paket einer älteren PME ohne terrain.relief3d (z. B. premium_map_engine-0.11.6-dev.zip)")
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
PACKAGE = next((PME_ROOT / "dist").glob("premium_map_engine-*.zip")); stand.unpack(pathlib.Path(args.alt) if args.alt else PACKAGE)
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


try:
    stand.start(); stand.onboard(); wsp_entry = stand.add("weather_station_premium", {"show_sidebar_panel": True}); stand.add("premium_map_engine")
    with sync_playwright() as p:
        b = p.chromium.launch(args=ARGS)
        page = station(b, path="/weather-station-premium")
        ws(page, {"type": "lovelace/dashboards/create", "url_path": "wetter-karte", "title": "Wetter", "icon": "mdi:weather-cloudy", "show_in_sidebar": True, "require_admin": False, "mode": "storage"})
        ws(page, {"type": "lovelace/config/save", "url_path": "wetter-karte", "config": {"views": [{"title": "Wetter", "type": "panel", "cards": [{"type": "custom:weather-station-premium"}]}]}}); page.context.close()

        page = station(b)
        # T0 Einstellung erscheint nur bei gewählter PME, eigene Knöpfe, Vorgabe Schattierung
        page.evaluate("settings()"); t = page.evaluate("terrainSetting()")
        check(t and t["hidden"] and not t["select"] and t["chosen"] == "shade", f"T0 Interne Karte gewählt: Gelände verborgen, Vorgabe Schattierung, kein Auswahlfeld ({t})")
        snap(page, "t0-einstellung-intern"); page.evaluate("close_()"); page.wait_for_timeout(500)
        if args.alt:
            # T9 Ältere PME ohne die Funktion: Karte flach, PME zeichnet, Einstellung nennt die fehlende Freigabe
            r = open_pme(page); s = page.evaluate("scene()"); st = page.evaluate("state()")
            check(r["engine"] == "pme" and st["map"] == "ready" and (s is None or (not s.get("active") and not s.get("terrain"))), f"T9 {pathlib.Path(args.alt).name}: PME zeichnet, Karte flach ({s})")
            check(st["note"] == "", "T9 Kein Hinweis auf fehlende Höhendaten, wenn die Funktion gar nicht freigegeben ist")
            snap(page, "t9-alte-pme-karte"); page.evaluate("settings()"); t = page.evaluate("terrainSetting()")
            check(t and "nicht freigegeben" in (t["note"] or ""), f"T9 Einstellung nennt fehlende Freigabe: {t and t['note']}"); snap(page, "t9-alte-pme-einstellung"); errors(page, "T9"); page.context.close()
            stand.stop(); shutil.rmtree(stand.config / "custom_components/premium_map_engine"); stand.unpack(PACKAGE); stand.start(); page = station(b, init=PME)
            pr = profile(page); print("     Profil WSP-DEV nach Aktualisierung:", {k: pr.get(k) for k in ("active", "newest", "fallback", "updateAvailable")})
            if pr["updateAvailable"]:
                r = page.evaluate("region()"); page.wait_for_timeout(2500); page.evaluate("settings()"); t = page.evaluate("terrainSetting()")
                check("nicht freigegeben" in (t["note"] or ""), f"T9 Neue PME, Profilrevision noch nicht aktiviert: weiter flach mit Hinweis ({t['note']})")
                ws(page, {"type": "premium_map_engine/admin/activate", "profile": "WSP-DEV", "revision": pr["newest"]}); page.context.close(); page = station(b, init=PME)
                check(profile(page)["active"] == pr["newest"], f"T9 Profilrevision {pr['newest']} unter „Updates“ aktiviert")
        else:
            pr = profile(page); print("     Profil WSP-DEV:", {k: pr.get(k) for k in ("active", "newest", "fallback", "updateAvailable")} if pr else None)

        # T1 Ohne Höhendaten
        if args.alt: r = page.evaluate("region()"); page.wait_for_timeout(2500)
        else: r = open_pme(page)
        s = page.evaluate("scene()"); st = page.evaluate("state()")
        check(r["engine"] == "pme" and s and s["available"] is False, f"T1 Ohne Höhendaten: PME zeichnet, Höhenquelle fehlt ({s})")
        check("Höhendaten fehlen" in st["note"] and "Speicher" in st["note"], f"T1 Hinweis unter der Karte: {st['note']}")
        snap(page, "t1-ohne-hoehendaten-karte")
        page.evaluate("settings()"); t = page.evaluate("terrainSetting()"); check(t and not t["hidden"] and "Höhendaten fehlen" in (t["note"] or ""), f"T1 Hinweis in den Einstellungen: {t}")
        page.evaluate("pickTerrain('off')"); page.wait_for_timeout(500); t = page.evaluate("terrainSetting()"); check(t["note"] == "", "T1 Gelände aus: kein Hinweis")
        page.evaluate("pickTerrain('shade')"); snap(page, "t1-ohne-hoehendaten-einstellung"); errors(page, "T1"); page.context.close()

        # Höhendaten aus dem PME-Prüfstand bereitstellen (wie „Speicher → Höhendaten laden“), neu starten
        stand.stop(); target = stand.config / ".cache/premium_map_engine/terrain"; target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copytree(PME_ROOT / "fixtures/dem", target, dirs_exist_ok=True); stand.start()
        # Pegel einschalten wie in den PRO-Einstellungen (Optionsfluss der Integration), damit auch sie über dem Gelände geprüft werden
        f = stand.call("/api/config/config_entries/options/flow", {"handler": wsp_entry}); f = stand.call(f"/api/config/config_entries/options/flow/{f['flow_id']}", {"next_step_id": "pro"})
        f = stand.call(f"/api/config/config_entries/options/flow/{f['flow_id']}", {"observation_radius_km": 30, "road_station_max_km": 30, "gauges_enabled": True, "lightning_source": "auto"})
        f = stand.call(f"/api/config/config_entries/options/flow/{f['flow_id']}", {"confirm": True}); check(f.get("type") == "create_entry", f"Pegel eingeschaltet (PRO-Einstellungen): {f.get('type')}")

        # T2 Mit Höhendaten, alle drei Stellungen
        page = station(b, init=PME); r = page.evaluate("region()"); page.wait_for_timeout(3000); s = page.evaluate("scene()"); st = page.evaluate("state()")
        check(r["engine"] == "pme" and s and s["available"] and s["shading"] and not s["terrain"] and s["exaggeration"] == 1, f"T2 Schattierung (Vorgabe): {r['engine']} {s}")
        check(st["note"] == "", "T2 Kein Hinweis mit Höhendaten")
        cr = norm(page.evaluate("state()")["credits"]); check(LICENCE in cr, f"T2 Quellenvermerk vollständig: …{cr[-120:]}")
        page.evaluate("(async()=>{(await pm()).setCamera({center:[10.62,51.78],zoom:9.2,pitch:0,bearing:0},{animate:false})})()"); page.wait_for_timeout(4500); snap(page, "t2-schattierung-harz")
        expect = {"off": (False, False), "shade": (True, False), "3d": (True, True)}
        # a) bei offener Karte (wie aus einem künftigen Kartenmenü): setScene ohne Neuaufbau, dieselbe Zeichenfläche
        page.evaluate("window.canvas0=slotOf().querySelector('.dwd-map-canvas>div')")
        for mode in ("off", "3d", "shade"):
            page.evaluate(f"(async()=>(await M()).chooseTerrain(card(),'{mode}'))()"); page.wait_for_timeout(2500); s = page.evaluate("scene()")
            same = page.evaluate("slotOf().querySelector('.dwd-map-canvas>div')===canvas0")
            check(s and (s["shading"], s["terrain"]) == expect[mode] and s["active"] == (mode == "3d") and same, f"T2 {mode} bei offener Karte ohne Neuaufbau: shading {s and s['shading']}, terrain {s and s['terrain']}, aktiv {s and s['active']}, gleiche Karte {same}")
            if mode == "3d": page.evaluate("(async()=>{(await pm()).setCamera({center:[10.62,51.78],zoom:9.6,pitch:55,bearing:-30},{animate:false})})()"); page.wait_for_timeout(4500); snap(page, "t2-3d-harz")
        # b) über die Einstellungen (die Einstellungen schließen die Karte, beim Wiederöffnen gilt die Wahl)
        for mode in ("off", "3d", "shade", "3d"):
            page.evaluate("settings()"); page.evaluate(f"pickTerrain('{mode}')"); page.wait_for_timeout(400)
            check(page.evaluate("localStorage.getItem('wsp.dwd.map.terrain.v1')") == mode and page.evaluate("terrainSetting()")["chosen"] == mode, f"T2 Einstellung {mode} gewählt und gespeichert")
            if mode == "off": snap(page, "t2-einstellung-gelaende")
            page.evaluate("close_()"); page.wait_for_timeout(500); page.evaluate("region()"); page.wait_for_timeout(3000); s = page.evaluate("scene()")
            check(s and (s["shading"], s["terrain"]) == expect[mode] and s["active"] == (mode == "3d"), f"T2 {mode} nach dem Wiederöffnen: shading {s and s['shading']}, terrain {s and s['terrain']}, aktiv {s and s['active']}")
            if mode == "off": snap(page, "t2-aus-karte")
        page.evaluate("close_()"); page.wait_for_timeout(500); r = page.evaluate("region()"); page.wait_for_timeout(3000); s = page.evaluate("scene()")
        check(s["terrain"] and s["active"], f"T5 Ansicht verlassen und wiedergekommen: 3D bleibt ({s})")

        # T3 Stilwechsel bei 3D: Stärke folgt dem Stil, 3D bleibt
        for style, strength in (("positron", .8), ("mitternacht", 1.7), ("graphit", 1.7)):
            page.evaluate("settings()"); page.evaluate(f"pickStyle('{style}')"); page.wait_for_timeout(500); page.evaluate("close_()"); page.wait_for_timeout(400); page.evaluate("region()"); page.wait_for_timeout(4500); s = page.evaluate("scene()"); snap(page, f"t3-3d-{style}")
            check(s["terrain"] and s["active"] and abs(s["strength"] - strength) < 1e-9, f"T3 Stil {style}: 3D bleibt, Schattierungsstärke {s['strength']}")
        # Stilwechsel bei offener Karte: Kartenstil speichern und syncMapStyle aufrufen wie die Einstellung es tut
        page.evaluate("(async()=>{localStorage.setItem('wsp.dwd.map.style.v1','positron');(await M()).syncMapStyle(card())})()"); page.wait_for_timeout(4500); s = page.evaluate("scene()")
        check(s["terrain"] and s["active"] and abs(s["strength"] - .8) < 1e-9, f"T3 syncMapStyle bei offener 3D-Karte: hell → Stärke {s['strength']}, 3D bleibt")
        page.evaluate("(async()=>{localStorage.setItem('wsp.dwd.map.style.v1','mitternacht');(await M()).syncMapStyle(card())})()"); page.wait_for_timeout(4500); s = page.evaluate("scene()")
        check(s["terrain"] and s["active"] and abs(s["strength"] - 1.7) < 1e-9, f"T3 syncMapStyle bei offener 3D-Karte: dunkel → Stärke {s['strength']}, 3D bleibt"); snap(page, "t3-3d-mitternacht")
        # T4 Drehen und neigen: Ebenen bleiben über dem Gelände am Ort
        for name, cam in (("flach", "{center:[10.62,51.78],zoom:9.2,pitch:0,bearing:0}"), ("geneigt", "{center:[10.62,51.78],zoom:9.6,pitch:60,bearing:-35}"), ("gedreht", "{center:[10.62,51.78],zoom:9.6,pitch:45,bearing:120}")):
            page.evaluate(f"(async()=>{{(await pm()).setCamera({cam},{{animate:false}})}})()"); page.wait_for_timeout(5000); q = page.evaluate("placed()")
            rate = q["hit"] / q["tried"] if q["tried"] else 0; pn = sum(v[1] for v in q["points"].values()); ph = sum(v[0] for v in q["points"].values())
            check(q["gauges"] and pn >= 1 and ph >= .95 * pn, f"T4 {name}: Pegel und Messpunkte am über das Gelände projizierten Ort: {ph}/{pn} {q['points']}")
            check(q["terrain"] and q["radar"] and q["warnings"] and q["tried"] >= 5 and rate >= .95, f"T4 {name}: Gelände an, Radar und Warnflächen da; {q['hit']} von {q['tried']} inneren Punkten der Warnflächen liegen am über das Gelände projizierten Ort ({q['pitch']}°/{q['bearing']}°)")
            snap(page, f"t4-3d-{name}")
        cam_a = page.evaluate("(async()=>(await pm()).getCamera())()"); page.wait_for_timeout(3000); cam_b = page.evaluate("(async()=>(await pm()).getCamera())()")
        check(cam_a == cam_b, "T4 Kamera steht still (kein Nachlaufen durch das Gelände)")
        errors(page, "T2–T5"); page.context.close()

        # T6 Hochformat: Quellenvermerk vollständig, nicht abgeschnitten, kein Knopf verdeckt
        for name, w, h in (("android-hoch", 412, 915), ("iphone-hoch", 390, 844), ("schmal", 360, 740)):
            page = station(b, w, h, init=PME, has_touch=True, is_mobile=True, device_scale_factor=2); r = page.evaluate("region()"); page.wait_for_timeout(3500)
            box = page.evaluate("creditBox()"); txt = norm(box["text"] if box else "")
            check(r["engine"] == "pme" and box and LICENCE in txt and not box["clipped"] and not box["overflowX"] and not box["covered"], f"T6 {name}: Vermerk vollständig ({box and box['width']} px), nicht abgeschnitten, kein Knopf verdeckt ({box and box['covered']})")
            page.evaluate("slotOf()._credits.scrollIntoView({block:'end'})"); snap(page, f"t6-{name}-quellen")
            if name == "android-hoch":
                page.evaluate("settings()"); page.evaluate("card().shadowRoot.querySelector('[data-map-terrain-setting]').scrollIntoView({block:'center'})"); t = page.evaluate("terrainSetting()")
                wide = page.evaluate("(()=>{const b=card().shadowRoot.querySelector('[data-map-terrain-setting]');return [...b.querySelectorAll('button')].every(x=>{const r=x.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.height>=32})})()")
                check(t and not t["hidden"] and wide, f"T6 {name}: Einstellung Gelände sichtbar, Knöpfe vollständig im Bild, Höhe ≥ 32 px"); snap(page, f"t6-{name}-einstellung")
            errors(page, f"T6 {name}"); page.context.close()

        # T7 Aus: keine Schattierung, kein Höhenvermerk nötig, interne Karte unverändert
        page = station(b, init=PME); page.evaluate("settings()"); page.evaluate("pickTerrain('off')"); page.evaluate("close_()"); page.wait_for_timeout(500); page.evaluate("region()"); page.wait_for_timeout(3000)
        s = page.evaluate("scene()"); check(not s["shading"] and not s["terrain"] and not s["active"], f"T7 Aus: {s}"); snap(page, "t7-aus")
        page.evaluate("settings()"); page.locator("weather-station-premium").locator("[data-aie-map-engine=own]").click(); page.wait_for_timeout(800); t = page.evaluate("terrainSetting()")
        check(t["hidden"], "T8 Interne Karte gewählt: Einstellung Gelände verborgen"); page.evaluate("close_()"); page.wait_for_timeout(500); r = page.evaluate("region()")
        check(r["engine"] == "own" and r["map"] == "ready" and "GeoBasis" not in r["credits"], "T8 Ohne PME: interne Karte wie bisher, kein Höhenvermerk")
        page.evaluate("localStorage.setItem('wsp.dwd.map.terrain.v1','shade')"); errors(page, "T7/T8"); page.context.close()
        b.close()
    log = (stand.config / "lauf.log").read_text(); ours = [l for l in log.splitlines() if ("premium_map_engine" in l or "weather_station_premium" in l) and (" ERROR " in l or " WARNING " in l) and not re.search("has not been tested|blocking call|consumer_bridge", l)]
    check(not ours, f"Protokoll ohne eigene Warnungen: {ours[:3]}")
except Exception:
    print("Protokoll:", *[l[:260] for l in (stand.config / "lauf.log").read_text().splitlines() if "ERROR" in l or "Error" in l][-12:], sep="\n  "); raise
finally: stand.end(args.keep)
print(f"\n{len(stand.failures)} Fehler · Weather Station Premium {version} · {PACKAGE.name}"); sys.exit(1 if stand.failures else 0)
