"""V2.3.0: Living+ tier, automatic tier, ice memory/dominance, thaw cycle, gradual transitions,
Classic physical frost rule and cross-fade, preview tier switch and Living+ wipe. Simulated HA demo only."""
import argparse, functools, http.server, io, json, threading
from PIL import Image, ImageChops
from pathlib import Path
from playwright.sync_api import sync_playwright
from browser_support import launch
p=argparse.ArgumentParser();p.add_argument('--browser',default='chromium');p.add_argument('--out',type=Path,required=True);args=p.parse_args()
F=Path(__file__).resolve().parents[1];OUT=args.out.resolve();OUT.mkdir(parents=True,exist_ok=True)
class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Handler,directory=str(F)))
threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}'
results={}
def check(name,cond,detail=None):
    results[name]=bool(cond)
    if detail is not None and not cond:print('DETAIL',name,detail)
    assert cond,(name,detail)
try:
 with sync_playwright() as pw:
    browser=launch(getattr(pw,args.browser))
    page=browser.new_page(viewport={'width':1280,'height':900},device_scale_factor=1)
    page.set_default_timeout(30000)
    errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(url+'/demo.html');page.wait_for_function('window.demoCard && demoCard._glass && demoCard._coverageMask')
    page.evaluate("document.querySelector('.note')&&(document.querySelector('.note').style.display='none');document.querySelector('main').style.cssText='width:100%;padding:0'")
    # 1. Engine choice: four options, persistence, automatic resolution and diagnostics label.
    page.locator('[data-diag-gear]').first.click();page.locator('[data-aie-tab=settings]').first.click()
    check('engine_options',page.locator('[data-aie-engine]').count()==4)
    page.locator('[data-aie-engine=livingplus]').click()
    check('livingplus_active',page.evaluate("demoCard._weatherEngine==='livingplus'&&demoCard._glass.tier==='livingplus'&&demoCard._weatherChoice==='livingplus'"))
    check('livingplus_label',page.evaluate("demoCard._systemSnapshot().renderer.startsWith('Living+')"))
    page.locator('[data-aie-engine=auto]').click()
    check('auto_resolves',page.evaluate("demoCard._weatherChoice==='auto'&&['living','livingplus'].includes(demoCard._weatherEngine)&&demoCard._systemSnapshot().renderer.includes('automatisch')"))
    # Simulated poor performance steps automatic mode down to Living, never up again on its own.
    page.evaluate("demoCard._setWeatherEngine('auto',false);if(demoCard._weatherEngine!=='livingplus'){demoCard._replaceGlass('livingplus');demoCard._updateEffects()}demoCard._autoPerf({fps:8,target:30,cost:20});demoCard._autoPerf({fps:9,target:30,cost:22})")
    check('auto_downgrade',page.evaluate("demoCard._weatherEngine==='living'&&demoCard._autoDowngraded===true"))
    page.locator('[data-aie-engine=livingplus]').click()
    page.locator('[data-close-menu]').first.click()
    page.reload();page.wait_for_function('window.demoCard && demoCard._glass')
    check('persisted',page.evaluate("demoCard._weatherChoice==='livingplus'&&demoCard._glass.tier==='livingplus'"))
    page.evaluate("document.querySelector('.note')&&(document.querySelector('.note').style.display='none');document.querySelector('main').style.cssText='width:100%;padding:0'")
    # 2. Living+ frost: hoar-frost band, fronds and flowers grow; pixels actually drawn.
    page.evaluate("changeWeather('frost')");page.evaluate("demoCard._glass.warm(25);demoCard._glass.render()")
    s=page.evaluate("(()=>{const g=demoCard._glass;let r=0;for(const v of g.rime)r+=v;return {mode:g.mode,flowers:g.flowers.length,frost:g.frostLen,rime:r}})()")
    check('plus_frost_grows',s['mode']=='frost' and s['frost']>500 and s['rime']>20 and s['flowers']>0,s)
    # Visible pixels via real screenshots (canvas read-back is unreliable in headless WebKit).
    page.evaluate("demoCard._glass.paused=true;demoCard._glass.render()")
    card=page.locator('ha-card')
    on=Image.open(io.BytesIO(card.screenshot())).convert('L')
    page.evaluate("demoCard._glass.canvas.style.visibility='hidden'")
    off=Image.open(io.BytesIO(card.screenshot())).convert('L')
    page.evaluate("demoCard._glass.canvas.style.visibility='';demoCard._glass.paused=false;demoCard._glass.schedule()")
    alpha=sum(ImageChops.subtract(on,off).point(lambda v:255 if v>24 else 0).histogram()[255:])
    results['plus_frost_pixel_count']=alpha
    check('plus_frost_pixels',alpha>5000,alpha)
    page.locator('ha-card').screenshot(path=str(OUT/'v230-livingplus-frost.png'))
    # 3. Ice memory and dominance: AIE switches to haze at -2.4 °C; the ice stays, haze adds on top.
    before=s['frost']
    page.evaluate("demoCard._glass.setMode('fog');demoCard._glass.update({temperature:-2.4,dewPoint:-3});demoCard._glass.warm(10)")
    d=page.evaluate("(()=>{const g=demoCard._glass;return {fz:g.D.freezing,hold:g.D.iceHold,frost:g.frostLen,thawing:!!g.thawing}})()")
    check('ice_memory_fog_below_zero',d['fz'] and d['hold'] and d['frost']>=before*.95 and not d['thawing'],d)
    page.evaluate("demoCard._glass.setMode('clear');demoCard._glass.update({temperature:-1});demoCard._glass.warm(8)")
    check('ice_holds_when_clear_below_zero',page.evaluate("demoCard._glass.frostLen")>=before*.95)
    # 4. Thaw cycle: above freezing the crystals turn into beads that coalesce and run.
    page.evaluate("demoCard._glass.setMode('dew');demoCard._glass.update({temperature:6,dewPoint:5.6});demoCard._glass.warm(12)")
    t=page.evaluate("(()=>{const g=demoCard._glass;let r=0;for(const v of g.rime)r+=v;return {frost:g.frostLen,drops:g.drops.length,rime:r,fronds:g.fronds.length}})()")
    check('thaw_to_beads',t['frost']==0 and t['drops']>0 and t['fronds']==0,t)
    # 5. Same ice memory in the shared Living core.
    page.evaluate("demoCard._setWeatherEngine('living',false)")
    page.evaluate("const g=demoCard._glass;g.setMode('frost');g.update({temperature:-4,dewPoint:-4.8});g.warm(20);window._lf=g.frostLen;g.setMode('fog');g.update({temperature:-2.4,dewPoint:-3});g.warm(10)")
    check('living_ice_memory',page.evaluate("demoCard._glass.frostLen>=window._lf*.95&&demoCard._glass.D.freezing"))
    # 6. Rain behind the pane retires gradually instead of vanishing in one frame.
    page.evaluate("const g=demoCard._glass;g.setMode('rain');g.update({temperature:9,dewPoint:6,rainRate:6});g.warm(2);window._st=g.streaks.length;g.setMode('clear');g.update({rainRate:0});g.warm(.1)")
    r=page.evaluate("({start:window._st,after:demoCard._glass.streaks.length})")
    check('rain_retires_gradually',r['start']>20 and r['after']>0,r)
    page.evaluate("demoCard._glass.warm(4)")
    check('rain_retired',page.evaluate("demoCard._glass.streaks.length")==0)
    # 7. Classic: condensation below 0 °C is rendered as ice; AIE request unchanged; scene changes cross-fade.
    page.evaluate("demoCard._setWeatherEngine('classic',false)")
    page.evaluate("const g=demoCard._glass;g.update({temperature:-2.4,dewPoint:-3});g.setMode('dew')")
    check('classic_physical_frost',page.evaluate("demoCard._glass.mode==='frost'&&demoCard._glass.requested==='dew'"))
    # Capture the synchronous 1.1s-lived overlay in the same browser call.
    # A busy WebKit runner can consume the entire interval between RPCs.
    transition=page.evaluate("()=>{const g=demoCard._glass;g.update({temperature:6,dewPoint:5});return {mode:g.mode,fade:!!demoCard.shadowRoot.querySelector('.weather-glass-fade')}}")
    check('classic_back_to_dew',transition['mode']=='dew')
    check('classic_crossfade',transition['fade'])
    page.wait_for_timeout(1300)
    check('classic_crossfade_removed',page.evaluate("!demoCard.shadowRoot.querySelector('.weather-glass-fade')"))
    # 8. Preview: tier switch without touching the live choice; new presets.
    page.evaluate("demoCard._setWeatherEngine('livingplus',false)")
    page.locator('[data-diag-gear]').first.click();page.locator('[data-aie-tab=preview]').first.click()
    check('preview_tiers',page.locator('[data-wgp-tier]').count()==3 and page.evaluate("demoCard._effectsPreview.glass.previewTier==='livingplus'&&demoCard._glass.paused===true"))
    page.locator('[data-wgp-tier=classic]').click()
    check('preview_classic',page.evaluate("demoCard._effectsPreview.glass.previewTier==='classic'&&demoCard._weatherEngine==='livingplus'"))
    page.locator('[data-wgp-tier=livingplus]').click()
    names=[n.lower() for n in page.locator('[data-wgp-preset]').all_text_contents()]
    check('preview_presets',all(n.lower() in [x.strip() for x in names] for n in ['Leichter Frost','Starker Frost','Reifnacht','Dunst bei Frost','Starker Beschlag']),names)
    page.locator('[data-wgp-preset]',has_text='Dunst bei Frost').click();page.evaluate("demoCard._effectsPreview.glass.warm(15)")
    check('preview_frost_haze',page.evaluate("demoCard._effectsPreview.glass.mode==='frost'&&demoCard._effectsPreview.glass.frostLen>0"))
    page.locator('.wgp-stage').screenshot(path=str(OUT/'v230-preview-dunst-frost.png'))
    page.locator('[data-close-menu]').first.click()
    check('preview_closed_resumes',page.evaluate("demoCard._effectsPreview===null&&demoCard._glass.paused===false"))
    # 9. Living+ wipe on condensation: cleared path, smears and a bead rim.
    page.evaluate("const g=demoCard._glass;g.clearAll(true);g.setMode('dew');g.update({temperature:7,dewPoint:6.8});g.warm(15);window._sd=g.drops.length")
    page.locator('[data-system-toggle]').first.click();page.locator('[data-wipe]').first.click()
    box=page.evaluate("(()=>{const r=demoCard._glass.canvas.getBoundingClientRect();return {x:r.x,y:r.y}})()")
    page.mouse.move(box['x']+200,box['y']+560);page.mouse.down();page.mouse.move(box['x']+620,box['y']+600,steps=12);page.mouse.up()
    w=page.evaluate("(()=>{const g=demoCard._glass,C=g.CELL,i=Math.floor(600/C)*g.GW+Math.floor(400/C);return {wiped:g.wiped,fog:g.fog[i],dry:g.dry[i]>g.clock}})()")
    check('plus_wipe',w['wiped'] and w['dry'],w)
    page.locator('[data-wipe]').first.click()
    # 10. Real animation loop runs on Living+ and reports performance; no runtime errors.
    page.evaluate("changeWeather('rain')");page.wait_for_timeout(2500)
    check('plus_animates',page.evaluate("demoCard._glass.perf.steps>5||demoCard._glass.raf>0"))
    page.locator('ha-card').screenshot(path=str(OUT/'v230-livingplus-rain.png'))
    for width in [360,390,768,1440]:
        page.set_viewport_size({'width':width,'height':900});page.wait_for_timeout(250)
        check(f'no_overflow_{width}',page.evaluate('document.documentElement.scrollWidth<=innerWidth+1'))
    check('no_errors',not errors,errors)
    browser.close()
finally:
    server.shutdown();server.server_close()
(OUT/'v230-results.json').write_text(json.dumps(results,indent=2)+'\n',encoding='utf-8')
print('PASS V2.3.0 weather effects:',sum(1 for v in results.values() if isinstance(v,bool)),'checks')
