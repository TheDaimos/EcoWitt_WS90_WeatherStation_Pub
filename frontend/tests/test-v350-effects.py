"""V3.5.0 weather effects (Claude): world, glass, sky and seasonal extensions in Living and Living+.
Simulated HA demo only; checks actual engine state, rules, visible pixels via screenshots and the preview scenes."""
import argparse, functools, http.server, io, json, threading
from pathlib import Path
from PIL import Image, ImageChops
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
    if not cond:print('DETAIL',name,detail)
    assert cond,(name,detail)
def visible(page,locator,canvas_js):
    """Pixels that differ with and without the glass canvas (canvas read-back is unreliable in headless WebKit)."""
    on=Image.open(io.BytesIO(locator.screenshot())).convert('L')
    page.evaluate(canvas_js+".style.visibility='hidden'")
    off=Image.open(io.BytesIO(locator.screenshot())).convert('L')
    page.evaluate(canvas_js+".style.visibility=''")
    return sum(ImageChops.difference(on,off).point(lambda v:255 if v>24 else 0).histogram()[255:])
G="demoCard._glass"
def reset(page,js):
    page.evaluate("(()=>{const g=demoCard._glass,X=g.extras;g.pause(true);g.clearAll(true);X.reset();X.refreshAnchors(true);"+js+"})()")
try:
 with sync_playwright() as pw:
    browser=launch(getattr(pw,args.browser))
    page=browser.new_page(viewport={'width':1280,'height':950},device_scale_factor=1)
    page.set_default_timeout(30000)
    errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(url+'/demo.html');page.wait_for_function('window.demoCard && demoCard._glass',timeout=60000);page.wait_for_timeout(600)
    card=page.locator('weather-station-premium')
    welcome=card.locator('.menu[data-aie-dialog=configuration]')
    if welcome.count() and welcome.is_visible():welcome.locator('[data-close-menu]').first.click();welcome.wait_for(state='hidden')
    page.evaluate("document.querySelector('.note')&&(document.querySelector('.note').style.display='none')")
    # Season rules (local calendar).
    s=page.evaluate("""(async()=>{const m=await import('/weather-effects-extras.js?v=3.7.13');const a=m.adventStart(2026),b=m.adventStart(2027);
      return {a:[a.getMonth(),a.getDate()],b:[b.getMonth(),b.getDate()],eve:m.seasonOf(new Date(2026,11,24,22).getTime()),jan:m.seasonOf(new Date(2027,0,6,22).getTime()),late:m.seasonOf(new Date(2027,0,7,22).getTime()),jul:m.seasonOf(new Date(2026,6,1).getTime())}})()""")
    check('season_advent_start',s['a']==[10,29] and s['b']==[10,28],s)
    check('season_sleigh_window',s['eve']['sleigh'] and s['eve']['eve'] and s['eve']['advent'] and s['jan']['sleigh'] and not s['late']['sleigh'] and not s['jul']['sleigh'] and not s['jul']['advent'],s)
    off=page.evaluate("""(async()=>{const m=await import('/weather-effects.js?v=3.7.13');const c=document.createElement('canvas');document.body.append(c);const g=new m.WeatherGlass(c,{extended_effects:false,seasonal:false});const r={enabled:g.extras.enabled,seasonal:g.extras.seasonal,lights:g.extras.lights};g.destroy();c.remove();return r})()""")
    check('config_switches',off=={'enabled':False,'seasonal':False,'lights':False},off)
    # Classic stays untouched by the extensions.
    page.evaluate("demoCard._setWeatherEngine('classic',false)")
    check('classic_without_extras',page.evaluate("!demoCard._glass.extras"))
    for tier in ['living','livingplus']:
        page.evaluate(f"demoCard._setWeatherEngine('{tier}',false)")
        T=tier+'_'
        check(T+'extras_on',page.evaluate(G+".extras&&"+G+".extras.enabled&&"+G+".extras.plus==="+('true' if tier=='livingplus' else 'false')))
        a=page.evaluate(G+".extras.refreshAnchors(true),({t:"+G+".extras.anchors.tiles.length,i:"+G+".extras.anchors.icons.length})")
        check(T+'anchors_from_card',a['t']>=4 and a['i']>=1,a)
        # Live AIE context reaches the engine (main + secondary states).
        check(T+'aie_states_env',page.evaluate("typeof demoCard._effectEnv().aieStates==='string'&&demoCard._effectEnv().aieStates.length>0"))
        # Snow cover grows with snowfall at or below 1 °C and melts above, feeding melt water.
        reset(page,"g.setMode('snow');g.update({temperature:-2,dewPoint:-3,rainRate:2,windSpeed:20,windDirection:270,aieStates:'snow_possible'});g.warm(60)")
        sn=page.evaluate(G+".extras.snow");check(T+'snow_cover_grows',sn>.15,sn)
        reset(page,"X.snow=.8;g.setMode('clear');g.update({temperature:6,dewPoint:2,rainRate:0,aieStates:''});g.warm(60)")
        m=page.evaluate("({s:"+G+".extras.snow,w:"+G+".extras.wet})");check(T+'snow_melts_to_water',m['s']<.8 and m['w']>0,m)
        # Icicles never appear from nothing; they need melt water that refreezes.
        reset(page,"g.setMode('frost');g.update({temperature:-3,dewPoint:-4,sunAltitude:-20,aieStates:'frost'});g.warm(40)")
        n=page.evaluate("[..."+G+".extras.icicles.values()].flat().filter(i=>i.len>0).length");check(T+'no_icicles_without_water',n==0,n)
        reset(page,"X.wet=.9;g.setMode('frost');g.update({temperature:-1,dewPoint:-2,aieStates:'frost'});g.warm(240)")
        ic=page.evaluate("[..."+G+".extras.icicles.values()].flat().map(i=>i.len)");check(T+'icicles_from_refreezing_water',sum(1 for v in ic if v>1)>=5,max(ic))
        lower=page.evaluate("(()=>{const X="+G+".extras,t=X.anchors.tiles,keys=[...X.icicles.keys()].filter(k=>k[0]==='t');const top=Math.min(...t.map(a=>a.y)),bot=Math.max(...t.map(a=>a.y));const mx=y=>Math.max(...keys.filter(k=>Math.abs(X.anchorOf(k).y-y)<2).flatMap(k=>X.icicles.get(k).map(i=>i.max)));return [mx(top),mx(bot)]})()")
        check(T+'icicles_longest_low',lower[1]>lower[0],lower)
        before=page.evaluate("[..."+G+".extras.icicles.values()].flat().reduce((s,i)=>s+i.len,0)")
        page.evaluate(G+".update({temperature:6,dewPoint:3});"+G+".warm(120)")
        after=page.evaluate("[..."+G+".extras.icicles.values()].flat().reduce((s,i)=>s+i.len,0)");check(T+'icicles_melt_and_drip',after<before,(before,after))
        # Glaze from freezing rain; scraping removes it in the stroke and throws ice shavings.
        reset(page,"g.setMode('frost');g.update({temperature:-1.2,dewPoint:-1.8,rainRate:1.5,aieStates:'freezing_rain_possible'});g.warm(40)")
        gl=page.evaluate(G+".extras.glaze");check(T+'glaze_from_freezing_rain',gl>.3,gl)
        sh=page.evaluate("(()=>{const g="+G+";g.erase([200,300],[500,320]);return g.extras.shave.length})()");check(T+'glaze_scraper_shavings',sh>0,sh)
        reset(page,"g.setMode('frost');g.update({temperature:-3,dewPoint:-4,rainRate:0,aieStates:'frost'});g.warm(40)")
        check(T+'no_glaze_without_freezing_rain',page.evaluate(G+".extras.glaze")<.01)
        # Ground frost at lower tile edges (AIE hoarfrost / sunrise ice or calm clear near freezing).
        reset(page,"g.setMode('dew');g.update({temperature:1.5,dewPoint:.2,windSpeed:1,sunAltitude:-3,cloud:0,aieStates:'hoarfrost_possible,sunrise_ice_possible'});g.warm(40)")
        fr=page.evaluate("({f:"+G+".extras.frostG,si:"+G+".extras.E.sunriseIce})");check(T+'ground_frost',fr['f']>.3 and fr['si'],fr)
        # Hail / graupel only from the AIE states (or preview), never guessed from rain intensity alone.
        reset(page,"g.setMode('rain');g.update({temperature:14,dewPoint:11,rainRate:40,windSpeed:45,aieStates:'heavy_rain'});g.warm(3)")
        check(T+'no_hail_without_state',page.evaluate("!"+G+".extras.E.hail&&"+G+".extras.hail.length===0"))
        reset(page,"g.setMode('rain');g.update({temperature:14,dewPoint:11,rainRate:18,aieStates:'heavy_rain,hail_possible'});g.warm(4)")
        h=page.evaluate("({e:"+G+".extras.E.hail,n:"+G+".extras.hail.length,c:"+G+".extras.hailCover})");check(T+'hail_from_state',h['e'] and h['n']>20 and h['c']>0,h)
        reset(page,"g.setMode('rain');g.update({temperature:1.5,dewPoint:.5,rainRate:4,aieStates:'graupel_possible'});g.warm(4)")
        check(T+'graupel_from_state',page.evaluate(G+".extras.E.graupel&&!"+G+".extras.E.hail&&"+G+".extras.graupelCover>0"))
        # Light and optics.
        reset(page,"g.setMode('fog');g.update({temperature:4,dewPoint:3.4,windSpeed:2,sunAltitude:-30,cloud:.4,atmosphere:'night',rainRate:0,aieStates:'fog_possible'})")
        check(T+'corona_in_fog_at_night',page.evaluate(G+".extras.E.corona"))
        reset(page,"g.setMode('dew');g.update({temperature:6.4,dewPoint:5.4,windSpeed:1,sunAltitude:-30,cloud:0,atmosphere:'stars',aieStates:'dew_possible'})")
        check(T+'night_glints_enabled',page.evaluate(G+".extras.E.glints"))
        plus=tier=='livingplus'
        reset(page,"g.setMode('frost');g.update({temperature:-14,dewPoint:-16,windSpeed:2,sunAltitude:8,cloud:0,atmosphere:'sunny',aieStates:'severe_frost'});g.warm(2)")
        check(T+'diamond_dust_tier',page.evaluate(G+".extras.E.diamond")==plus)
        reset(page,"g.setMode('clear');g.update({temperature:8,dewPoint:2,windSpeed:10,sunAltitude:6,cloud:.55,atmosphere:'daylight',aieStates:''})")
        check(T+'sun_rays_tier',page.evaluate(G+".extras.E.rays")==plus)
        reset(page,"g.setMode('clear');g.update({temperature:33,dewPoint:12,windSpeed:6,sunAltitude:55,cloud:.05,atmosphere:'sunny',aieStates:''})")
        check(T+'heat_shimmer_tier',page.evaluate(G+".extras.E.shimmer")==plus)
        # Heat shimmer touches only the sky canvas behind the tiles, never the card content.
        check(T+'shimmer_sky_only',page.evaluate("(()=>{const sky=demoCard.shadowRoot.querySelector('canvas.weather-sky'),gl=demoCard.shadowRoot.querySelector('canvas.weather-glass');return sky!==gl&&(+getComputedStyle(sky).zIndex||0)<(+getComputedStyle(gl).zIndex||0)&&demoCard._glass.sky===sky&&demoCard._glass.canvas===gl})()"))
        # Snowman: stands on the upper-left tile edge in free space; melts, tips over in one motion, head detaches.
        reset(page,"X.snow=.9;X.spawnMan(true);g.setMode('clear');g.update({temperature:-2,dewPoint:-5,aieStates:''})")
        sp=page.evaluate("(()=>{const X="+G+".extras,m=X.man,t=[...X.anchors.tiles].sort((a,b)=>a.y-b.y||a.x-b.x)[0];return {g:m.ground,ty:t.y,x:m.x,tx:t.x,tw:t.w,R:m.R}})()")
        check(T+'snowman_on_tile_edge',abs(sp['g']-sp['ty'])<3 and sp['tx']<sp['x']<sp['tx']+sp['tw'] and sp['R']>=14,sp)
        seq=page.evaluate("(()=>{const g="+G+",X=g.extras,m=X.man;m.melt=.54;g.update({temperature:6});const log=[];for(let i=0;i<400;i++){g.stepGlass(.05);if(!X.man)break;log.push([X.man.fall,!!X.man.head])}return {fell:log.some(l=>l[0]>=1),head:log.some(l=>l[1]),mid:log.some(l=>l[0]>0&&l[0]<1)}})()")
        check(T+'snowman_falls_in_one_motion_head_detaches',seq['fell'] and seq['head'] and seq['mid'],seq)
        # Seasonal sleigh: only 1 Dec – 6 Jan on clear dark nights.
        reset(page,"g.setMode('clear');g.update({temperature:-3,dewPoint:-6,sunAltitude:-30,cloud:0,atmosphere:'stars',aieStates:'',now:new Date(2026,6,10,23).getTime()});X.nextSleigh=.01;g.stepSky(.05)")
        check(T+'no_sleigh_in_summer',page.evaluate("!"+G+".extras.sleigh"))
        reset(page,"g.setMode('clear');g.update({temperature:-3,dewPoint:-6,sunAltitude:-30,cloud:0,atmosphere:'stars',aieStates:'',now:new Date(2026,11,20,23).getTime()});X.nextSleigh=.01;g.stepSky(.05)")
        check(T+'sleigh_on_advent_night',page.evaluate("!!"+G+".extras.sleigh"))
        page.evaluate(G+".update({now:NaN})")
        # Visible pixels: winter world behind the glass (caps, icicles, snowman) on the real card.
        reset(page,"g.setMode('clear');g.update({temperature:-2,dewPoint:-5,aieStates:''});X.snow=.9;X.preIcicles(.9);X.spawnMan(true);X.man.advent=true;g.render()")
        px=visible(page,card,"demoCard._glass.canvas");results[T+'winter_pixel_count']=px
        check(T+'winter_visible',px>3000,px)
        card.screenshot(path=str(OUT/f'v350-{tier}-winter.png'))
        page.evaluate("(()=>{const g=demoCard._glass;g.extras.reset();g.pause(false);g.update({aieStates:demoCard._effectEnv().aieStates});demoCard._updateEffects()})()")
    # Live moon from the card's lunar artwork, placed in the free sky above the tiles; corona on fogged glass, cleared by wiping.
    page.evaluate("demoCard._setWeatherEngine('living',false)")
    env=page.evaluate("(()=>{const e=demoCard._effectEnv();return {img:e.moonImage,alt:typeof e.moonAltitude,frac:typeof e.moonFraction}})()")
    # V3.9.2 (WSP-LUNAR-ENGINE-001): the live moon is rendered by the Dynamic Lunar Engine; the card hands the
    # engine's object URL of the current legend item to the effects. Same intent, stricter check: the URL must be
    # exactly the one the card shows for the current phase (no fixed moon-N.png any more).
    env['card']=page.evaluate("demoCard.shadowRoot.querySelector('.moon-cycle-item.is-current .moon-cycle-img')?.dataset.lunarUrl||''")
    check('moon_env_from_card',env['img'].startswith('blob:') and env['img']==env['card'],env)
    mo=page.evaluate("""(async()=>{const g=demoCard._glass,X=g.extras;g.pause(true);g.clearAll(true);X.reset();X.refreshAnchors(true);const url=demoCard._effectEnv().moonImage;
      g.setMode('dew');g.update({temperature:6.4,dewPoint:5.9,windSpeed:1,sunAltitude:-30,cloud:0,atmosphere:'stars',aieStates:'dew_possible',moonImage:url,moonAltitude:30,moonAzimuth:230,moonFraction:.97});
      for(let i=0;i<40&&!X.moonImg;i++)await new Promise(r=>setTimeout(r,50));g.warm(40);g.renderSky();g.render();const p=X.moonPos(),top=Math.min(...X.anchors.tiles.map(t=>t.y)),C=g.CELL,i=Math.floor(p.y/C)*g.GW+Math.floor(p.x/C),before=g.fog[i],corona=!!X.coronaC;
      g.erase([p.x-60,p.y],[p.x+60,p.y]);const after=g.fog[i];return {vis:X.E.moonVis,y:p.y,R:p.R,top,before,after,corona}})()""")
    check('moon_visible_in_free_sky',mo['vis']>.9 and mo['y']+mo['R']<=mo['top'],mo)
    check('corona_on_fogged_glass',mo['corona'] and mo['before']>.3,mo)
    check('wipe_clears_corona_area',mo['after']<mo['before']*.5,mo)
    # V3.7.3 (operator-approved): read the state right after the moon is set below the horizon; returning to the live demo
    # environment afterwards must not decide the check (the real moon may stand above the horizon at test time).
    hid=page.evaluate("(()=>{const g=demoCard._glass;g.extras.reset();g.update({moonAltitude:-20});const v=g.extras.E.moonVis;g.pause(false);demoCard._updateEffects();return v})()")
    check('moon_hidden_below_horizon',hid==0,hid)
    # Glass window of the lunar phases (chevron): material, rim ring, glints, layout untouched.
    tg=card.locator('[data-lunar-toggle]').first;tg.scroll_into_view_if_needed();tg.click();page.wait_for_timeout(400)
    gw=page.evaluate("""(()=>{const m=demoCard.shadowRoot.querySelector('.lunar-dock>.moon-cycle'),cs=getComputedStyle(m),b=getComputedStyle(m,'::before'),a=getComputedStyle(m,'::after'),cur=m.querySelector('.moon-cycle-item.is-current');
      return {r:cs.borderTopLeftRadius,blur:(cs.backdropFilter||cs.webkitBackdropFilter||'')+'',rim:b.content!=='none'&&(b.maskImage||b.webkitMaskImage||'').includes('gradient'),glint:a.content!=='none'&&a.backgroundImage.includes('radial-gradient'),grid:getComputedStyle(m.querySelector('.moon-cycle-grid')).display,cur:!!cur&&getComputedStyle(cur,'::before').content!=='none',items:m.querySelectorAll('.moon-cycle-item').length}})()""")
    check('glass_window_material',gw['r']=='22px' and 'blur' in gw['blur'] and gw['rim'] and gw['glint'],gw)
    check('glass_window_layout_untouched',gw['grid']=='grid' and gw['items']==8 and gw['cur'],gw)
    card.locator('.lunar-dock>.moon-cycle').first.screenshot(path=str(OUT/'v350-glass-moon-window.png'))
    tg.click();page.wait_for_timeout(200)
    # Frame cost sanity in Living+ with the heaviest winter scene (software rendering in CI, generous bound).
    cost=page.evaluate("(()=>{const g=demoCard._glass,X=g.extras;g.pause(true);X.reset();g.setMode('snow');g.update({temperature:-2,dewPoint:-3,rainRate:2,aieStates:'snow_possible'});X.snow=.9;X.preIcicles(.9);X.spawnMan(true);g.warm(2);const t0=performance.now();for(let i=0;i<60;i++){g.stepSky(1/30);g.stepGlass(1/30);g.renderSky();g.render()}const r=(performance.now()-t0)/60;X.reset();g.pause(false);return r})()")
    # Headless WebKit on Linux paints canvases in software (no GPU); its bound only catches runaway costs.
    results['livingplus_winter_ms_per_frame']=round(cost,2);check('frame_cost_bound',cost<(60 if args.browser=='chromium' else 250),cost)
    # Astronomy engine: catalog, calendar maths and the live gate (preview kept separate).
    am=page.evaluate("""(async()=>{const C=await import('./astro-catalog.js?v=3.7.13'),A=await import('./weather-astro.js?v=3.7.13'),D=(y,m,d,h=0)=>Date.UTC(y,m-1,d,h);
      const per=C.METEOR_SHOWERS.find(s=>s.iau==='PER'),qua=C.METEOR_SHOWERS.find(s=>s.iau==='QUA'),st=A.skyStatus(D(2026,12,14,1),52.5,13.4),km=[A.moonDistanceKm(D(2026,12,24)),A.moonDistanceKm(D(2027,1,7))];
      const ids=C.SKY_PREVIEW_GROUPS.flatMap(g=>g[1].map(x=>x[0]));
      return {met:C.METEOR_SHOWERS.length,lun:C.LUNAR_ECLIPSES.length,sol:C.SOLAR_ECLIPSES.length,noContacts:C.LUNAR_ECLIPSES.every(e=>!e.contacts),
        perPeak:A.showerProfile(per,D(2027,8,12,22)),perOff:A.showerProfile(per,D(2027,3,1)),quaPeak:A.showerProfile(qua,D(2028,1,3,4)),quaWrap:A.showerProfile(qua,D(2027,12,29)),
        gem:(st.showers.find(x=>x.id==='meteor.GEM')||{}).state,below:st.showers.some(x=>x.state==='below_horizon'),nextLunar:!!st.nextLunar,km,ids,uniq:new Set(ids).size}})()""")
    check('astro_catalog_counts',am['met']==31 and am['lun']==23 and am['sol']==23 and am['noContacts'],am)
    check('astro_shower_profile',am['perPeak']>.9 and am['perOff']==0 and am['quaPeak']>.9 and am['quaWrap']>0,am)
    check('astro_sky_status',am['gem']=='active_possible' and am['below'] and am['nextLunar'],am)
    check('astro_moon_distance',all(356000<k<407500 for k in am['km']) and am['km'][0]!=am['km'][1],am['km'])
    acc=page.evaluate("""(async()=>{const C=await import('./astro-catalog.js?v=3.7.13'),A=await import('./weather-astro.js?v=3.7.13'),qua=C.METEOR_SHOWERS.find(s=>s.iau==='QUA');
      const leap=A.skyStatus(new Date(2028,1,29,23).getTime(),52.5,13.4),dst=[A.skyStatus(new Date(2027,2,28,1,30).getTime(),52.5,13.4),A.skyStatus(new Date(2027,2,28,3,30).getTime(),52.5,13.4)],
        q=[A.showerProfile(qua,new Date(2027,11,31,23).getTime()),A.showerProfile(qua,new Date(2028,0,1,1).getTime())],tt=C.LUNAR_ECLIPSES.concat(C.SOLAR_ECLIPSES).every(e=>/TT|TD/.test(JSON.stringify(e))),
        win=C.LUNAR_ECLIPSES.concat(C.SOLAR_ECLIPSES).every(e=>{const d=JSON.stringify(e).match(/20(2[7-9]|3[0-6])-\\d\\d-\\d\\d/);return !!d});
      return {leap:Array.isArray(leap.showers),dst:dst.every(x=>Array.isArray(x.showers)),q,tt,win}})()""")
    check('astro_leap_dst_newyear',acc['leap'] and acc['dst'] and acc['q'][0]>0 and acc['q'][1]>0,acc)
    check('astro_eclipses_tt_in_window',acc['tt'] and acc['win'],acc)
    check('astro_preview_ids_unique',len(am['ids'])>=30 and am['uniq']==len(am['ids']),len(am['ids']))
    lv=page.evaluate("""(()=>{const g=demoCard._glass,X=g.extras,A=X.astro,out={};g.pause(true);const lat=g.env.latitude,lon=g.env.longitude;
      const run=(prefs,sun,mode,loc=true)=>{localStorage.setItem('wsp.sky.prefs',JSON.stringify(prefs));A.prefsT=0;X.reset();g.setMode(mode);g.update({temperature:-2,dewPoint:-8,sunAltitude:sun,cloud:0,atmosphere:'stars',aieStates:'',skyPreview:'',now:Date.UTC(2026,11,14,0),latitude:loc?52.5:NaN,longitude:loc?13.4:NaN});A.liveT=99;A.meteors=[];A.ufos=[];let n=0;for(let i=0;i<900;i++){g.stepSky(.05);n+=A.meteors.length?1:0}return {reason:A.live.reason,rate:A.live.rate,n}};
      out.dark=run({astro:true,fun:false},-30,'clear');out.day=run({astro:true,fun:false},20,'clear');out.rain=run({astro:true,fun:false},-30,'rain');out.off=run({astro:false,fun:false},-30,'clear');out.noloc=run({astro:true,fun:false},-30,'clear',false);
      {const r0=run({astro:true,fun:false},-30,'clear');g.D.stars=.1;A.liveT=99;A.meteors=[];let n=0;for(let i=0;i<200;i++){g.D.stars=.1;g.stepSky(.05);n+=A.meteors.length?1:0}out.cloud={reason:A.live.reason,n}}
      {run({astro:true,fun:false},-30,'clear');const on=X.E.on;X.E.on=false;A.liveT=99;A.updateLive();out.fxoff=A.live.reason;X.E.on=on}
      {run({astro:true,fun:true},-30,'clear');const rd=g.reduced;g.reduced=true;A.nextUfo=.01;for(let i=0;i<5;i++)g.stepSky(.05);out.ufoReduced=A.ufos.length;g.reduced=rd}
      run({astro:true,fun:false},-30,'clear');A.nextUfo=.01;for(let i=0;i<5;i++)g.stepSky(.05);out.ufoOff=A.ufos.length;run({astro:true,fun:true},-30,'clear');A.nextUfo=.01;for(let i=0;i<5;i++)g.stepSky(.05);out.ufoOn=A.ufos.length;
      localStorage.removeItem('wsp.sky.prefs');A.prefsT=0;X.reset();g.update({latitude:lat,longitude:lon,now:Date.now()});g.setMode('clear');g.pause(false);return out})()""")
    check('astro_live_meteors_dark_clear',lv['dark']['reason']=='' and lv['dark']['rate']>0 and lv['dark']['n']>0,lv['dark'])
    check('astro_live_off_daylight',lv['day']['reason']=='nicht dunkel' and lv['day']['n']==0,lv['day'])
    check('astro_live_off_weather',lv['rain']['reason']=='Wetter' and lv['rain']['n']==0,lv['rain'])
    check('astro_live_off_pref',lv['off']['reason']=='aus' and lv['off']['n']==0,lv['off'])
    check('astro_live_needs_location',lv['noloc']['reason']=='Standort fehlt' and lv['noloc']['n']==0,lv['noloc'])
    check('astro_live_off_clouds',lv['cloud']['reason']=='Himmel nicht klar' and lv['cloud']['n']==0,lv['cloud'])
    check('astro_live_off_when_effects_off',lv['fxoff']=='Wetter',lv['fxoff'])
    check('fun_ufo_not_with_reduced_motion',lv['ufoReduced']==0,lv['ufoReduced'])
    check('fun_ufo_only_when_enabled',lv['ufoOff']==0 and lv['ufoOn']==1,lv)
    # Preview: every new scene, the sleigh button and distant lights; live choice untouched.
    card.locator('[data-diag-gear]').first.click() if card.locator('[data-diag-gear]').first.is_visible() else (card.locator('[data-system-toggle]').first.click(),card.locator('[data-diag-gear]').first.click())
    card.locator('[data-aie-tab=preview]').first.click();page.wait_for_function('demoCard._effectsPreview')
    # V3.7.3 DEV: fixed preview + collapsible categories. First visit: only 'Wetter' is open; the stage stays in view while the
    # controls scroll; the user opens the categories by their chevron headers (all checks below stay unchanged).
    acc=page.evaluate("[...demoCard.shadowRoot.querySelectorAll('[data-wgp-acc-toggle]')].map(b=>[b.dataset.wgpAccToggle,b.getAttribute('aria-expanded')])")
    check('preview_sections_default',dict(acc).get('wetter')=='true' and all(v=='false' for k,v in acc if k!='wetter') and {'wetter','himmel','gimmicks','darstellung'}<=set(dict(acc)),acc)
    for _ in range(3):
        for i in range(card.locator('[data-wgp-acc-toggle][aria-expanded=false]').count()):
            t=card.locator('[data-wgp-acc-toggle][aria-expanded=false]').first
            if t.is_visible():t.click()
    check('preview_sections_all_open',card.locator('[data-wgp-acc-toggle][aria-expanded=false]').count()==0)
    pin=page.evaluate("(()=>{const sr=demoCard.shadowRoot,mb=sr.querySelector('.menubox');mb.scrollTop=mb.scrollHeight;const st=sr.querySelector('.wgp-stage').getBoundingClientRect(),b=mb.getBoundingClientRect();const r={top:st.top-b.top,bottom:b.bottom-st.bottom,scrolled:mb.scrollTop>200};mb.scrollTop=0;return r})()")
    check('preview_stage_stays_in_view',pin['scrolled'] and pin['top']>=0 and pin['bottom']>=0,pin)
    # V3.7.3 DEV: Silvester category – the fireworks engine loads on first use, draws in the fixed stage below the labels,
    # never takes clicks, and is released with the preview
    card.locator('[data-wgp-fw=grand]').first.click()
    page.wait_for_function("!!demoCard.shadowRoot.querySelector('.wgp-stage .wgp-fw-canvas')",timeout=20000)
    fwc=page.evaluate("(()=>{const st=demoCard.shadowRoot.querySelector('.wgp-stage'),c=st.querySelector('.wgp-fw-canvas');return {pe:getComputedStyle(c).pointerEvents,below:c.nextElementSibling===st.querySelector('.wgp-ui'),on:!!demoCard.shadowRoot.querySelector('[data-wgp-fw=grand].on')}})()")
    check('preview_fireworks_mounted',fwc['pe']=='none' and fwc['below'] and fwc['on'],fwc)
    card.locator('[data-wgp-fw-cmd=stop]').first.click()
    check('preview_sections_remembered',page.evaluate("(()=>{const v=JSON.parse(localStorage.getItem('wsp.preview.sections')||'{}');return v.himmel===true&&v.darstellung===true})()"))
    expect={'Glatteis':['Glatteis'],'Eiszapfen':['Eiszapfen'],'Neuschnee':['Schneedecke','Schnee'],'Nassschnee':['Nassschnee'],'Tauwetter':['Schneemann','Eiszapfen'],'Bodenfrost':['Bodenfrost'],'Hagelschauer':['Hagel'],'Graupel':['Graupel'],'Nachtglanz':['Nacht'],'Mondkorona':['Korona'],'Halo & Nebensonnen':['Halo'],'Diamantstaub':['Diamantstaub'],'Sonnenstrahlen':['Strahlen'],'Hitzeflimmern':['Flimmern'],'Adventsnacht':['Schneemann','Schlitten']}
    page.locator('weather-station-premium [data-wgp-tier=livingplus]').click()
    for name,tags in expect.items():
        card.locator('[data-wgp-preset]',has_text=name).first.click()
        page.evaluate("demoCard._effectsPreview.glass.warm(2)");page.wait_for_timeout(150)
        on=page.evaluate("[...demoCard.shadowRoot.querySelectorAll('[data-wgp-tags] span.on')].map(x=>x.textContent)")
        check('preview_'+name,all(t in on for t in tags),on)
        card.locator('.wgp-stage').screenshot(path=str(OUT/('v350-preview-'+name.replace(' & ','-').replace(' ','-')+'.png')))
    check('preview_new_scenes',card.locator('[data-wgp-preset]').count()>=30)
    card.locator('[data-wgp-preset]',has_text='Sternklare Nacht').first.click()
    card.locator('[data-wgp-sleigh]').click()
    check('preview_sleigh_button',page.evaluate("!!demoCard._effectsPreview.glass.extras.sleigh"))
    card.locator('[data-wgp-lights]').click()
    check('preview_distant_lights',page.evaluate("demoCard._effectsPreview.glass.extras.lights===true")and card.locator('[data-wgp-lights]').get_attribute('aria-pressed')=='true')
    # Astronomy and fun gimmicks: every id selectable in the preview, prefs toggles, safety hint, live env untouched.
    sky=card.locator('[data-wgp-sky-id]');ids=[sky.nth(i).get_attribute('data-wgp-sky-id') for i in range(sky.count())];off=ids.count('');ids=[i for i in ids if i];bad=[]
    for i in ids:
        card.locator(f'[data-wgp-sky-id="{i}"]').click()
        r=page.evaluate("id=>{const g=demoCard._effectsPreview.glass;for(let k=0;k<40;k++){g.stepSky(.05);g.stepGlass(.05)}g.renderSky();g.render();return g.extras.astro.preview===id}",i)
        if not r:bad.append(i)
    check('astro_preview_all_ids',off==1 and len(ids)==len(am['ids']) and set(ids)==set(am['ids']) and not bad,{'missing':sorted(set(am['ids'])^set(ids)),'bad':bad})
    # Moon artwork: phase images in the preview sky, the operator's blood-moon series for lunar eclipses, corona follows the eclipse.
    # V3.9.2 (WSP-LUNAR-ENGINE-001, documented test change): the eight phase images and eight blood-moon key frames are replaced
    # by the Dynamic Lunar Engine (silver master + registered blood master, derived from the operator's originals
    # moon-4 / blood-moon-04). Same intent, checked on the engine: the blood master is decoded and actually used, totality is
    # red and dim, the eclipse starts with the uneclipsed moon, the free sky still shows a lit phase moon.
    card.locator('[data-wgp-sky-id="lunar.total"]').click()
    page.wait_for_function("(()=>{const g=demoCard._effectsPreview.glass,A=g.extras.astro;A.pt=15;g.renderSky();const s=A.lunar().stats();return s.assets.masters.entries>=2&&s.renders>0})()",timeout=20000)
    bm=page.evaluate("""(()=>{const g=demoCard._effectsPreview.glass,A=g.extras.astro,r={};for(const t of [1,15,18,33]){A.pt=t;g.renderSky();r[t]={stage:A.ecl.stage.key,synthetic:A.ecl.shadow.synthetic,red:+A.ecl.red.toFixed(2),tint:A.moonTint(),own:A.ownsMoon()}}
      const e=A.lunar(),m=[...e.assets.images.map.values()].map(v=>v.value).find(v=>v.kind==='blood');r.src=m?.url||'';r.w=m?.w||0;r.disc=m?Math.round(2*m.disc.r*m.w):0;return r})()""")
    check('blood_moon_artwork_loaded',bm['disc']>=250 and 'assets/lunar/blood-' in bm['src'],{k:bm[k] for k in ('src','w','disc')})
    check('blood_moon_totality_frames',bm['15']['stage'] in ('total','maximum') and bm['15']['synthetic'] and bm['15']['red']>.8 and bm['15']['tint']['r']>.8 and bm['15']['tint']['l']<.3 and bm['15']['own'],bm)
    check('blood_moon_starts_with_phase_image',bm['1']['stage']=='outside' and bm['1']['tint']['l']>.9 and bm['1']['tint']['r']==0,bm['1'])
    card.locator('.wgp-stage').screenshot(path=str(OUT/'v350-preview-blutmond.png'))
    card.locator('[data-wgp-sky-id="aurora.high"]').click()
    ph=page.evaluate("""(()=>{const g=demoCard._effectsPreview.glass,A=g.extras.astro,c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d');
      return new Promise(res=>{const go=()=>{const ok=A.phaseMoon(x,32,32,24,g.D.moon);if(!ok)return setTimeout(go,100);const d=x.getImageData(0,0,64,64).data;let lit=0;for(let k=3;k<d.length;k+=4)if(d[k]>200&&d[k-3]>120)lit++;g.renderSky();res({own:A.ownsMoon(),ok,lit})};go()})})()""")
    check('preview_sky_uses_phase_artwork',not ph['own'] and ph['ok'] and ph['lit']>20,ph)
    sol={}
    for typ in ['partial','annular','total']:
        card.locator(f'[data-wgp-sky-id="solar.{typ}"]').click()
        sol[typ]=page.evaluate("(()=>{const g=demoCard._effectsPreview.glass,A=g.extras.astro;let any=false;for(let t=0;t<30;t+=.5){A.pt=t;g.renderSky();any=any||!!A.solarState?.corona}return any})()")
    check('solar_corona_only_in_totality',sol=={'partial':False,'annular':False,'total':True},sol)
    card.locator('[data-wgp-sky-id="comet.dual_tail"]').click()
    cm=page.evaluate("(()=>{const A=demoCard._effectsPreview.glass.extras.astro;A.pt=0;const a=A.cometPose();A.pt=90;const b=A.cometPose();const away=p=>{const vx=Math.cos(p.ang),vy=Math.sin(p.ang);return vx*(p.x-p.sx)+vy*(p.y-p.sy)>0};return {move:Math.hypot(b.x-a.x,b.y-a.y),away:away(a)&&away(b),fast:Math.hypot(b.x-a.x,b.y-a.y)/90}})()")
    check('comet_slow_drift_tail_away_from_sun',cm['move']>2 and cm['fast']<3 and cm['away'],cm)
    card.locator('[data-wgp-sky-id="solar.total"]').click()
    tags=page.evaluate("demoCard.shadowRoot.querySelector('[data-wgp-v=state]').textContent")
    check('astro_solar_safety_hint','Sonnenfilter' in tags,tags)
    card.locator('.wgp-stage').screenshot(path=str(OUT/'v350-preview-sonnenfinsternis.png'))
    opts=page.evaluate("demoCard.shadowRoot.querySelectorAll('[data-wgp-meteor] option[value^=\"meteor.\"]').length")
    page.evaluate("(()=>{const s=demoCard.shadowRoot.querySelector('[data-wgp-meteor]');s.value='meteor.GEM';s.dispatchEvent(new Event('change',{bubbles:true}))})()")
    check('astro_meteor_select',opts==31 and page.evaluate("demoCard._effectsPreview.glass.extras.astro.preview==='meteor.GEM'"),opts)
    check('astro_preview_separate_from_live',page.evaluate("(demoCard._glass.env.skyPreview||'')===''"))
    for pref in ['fun','astro']:
        b=card.locator(f'[data-wgp-pref="{pref}"]');before=b.get_attribute('aria-pressed');b.click()
        st=page.evaluate("JSON.parse(localStorage.getItem('wsp.sky.prefs')||'{}')")
        check(f'astro_pref_toggle_{pref}',b.get_attribute('aria-pressed')!=before and str(st.get(pref)).lower()==b.get_attribute('aria-pressed'),st)
        b.click()
    page.evaluate("localStorage.removeItem('wsp.sky.prefs')")
    check('preview_keeps_live_choice',page.evaluate("demoCard._weatherEngine==='living'||demoCard._weatherEngine==='livingplus'"))
    card.locator('[data-close-menu]').first.click()
    check('preview_closed_resumes',page.evaluate("demoCard._effectsPreview===null&&demoCard._glass.paused===false"))
    # V3.7.4 DEV: Silvester-Feuerwerk live (simulated wall clock) – only on New Year's Eve, directly below the live weather glass
    # with the same coverage mask/clip, never takes clicks, switch "Feuerwerk live" turns it off
    live=lambda at:page.evaluate("async at=>{localStorage.setItem('wsp.fireworks.at',JSON.stringify({at,set:Date.now()}));const m=await import('./fireworks/live.js?v=3.7.13');m.syncLive(demoCard);await new Promise(r=>setTimeout(r,1500));return !!demoCard._wspFireworks}",at)
    check('fireworks_live_off_other_days',live(page.evaluate("new Date(2026,11,10,12,0).getTime()"))==False)
    check('fireworks_live_on_new_years_eve',live(page.evaluate("new Date(2026,11,31,23,58).getTime()")))
    page.wait_for_function("demoCard._wspFireworks&&demoCard._wspFireworks.engine",timeout=30000)
    lv=page.evaluate("""(()=>{const L=demoCard._wspFireworks,g=L.surface,w=L.wrap,cs=getComputedStyle(g),ws=getComputedStyle(w);const same=p=>g.style.getPropertyValue(p)===w.style.getPropertyValue(p);
      return {pe:ws.pointerEvents,below:w.nextElementSibling===g,z:ws.zIndex===cs.zIndex,mask:['mask-image','-webkit-mask-image','clip-path','-webkit-clip-path'].every(same),outside:!g.closest('.wgp-stage')}})()""")
    check('fireworks_live_layer_like_weather',all(lv.values()),lv)
    page.evaluate("localStorage.setItem('wsp.fireworks.live','0')")
    check('fireworks_live_switch_off',live(page.evaluate("new Date(2026,11,31,23,58).getTime()"))==False and page.evaluate("!demoCard.shadowRoot.querySelector('.wsp-fw-live')"))
    page.evaluate("localStorage.removeItem('wsp.fireworks.live');localStorage.removeItem('wsp.fireworks.at')")
    for width in [320,390,768,1024,1440]:
        page.set_viewport_size({'width':width,'height':900});page.wait_for_timeout(250)
        check(f'no_overflow_{width}',page.evaluate('document.documentElement.scrollWidth<=innerWidth+1'))
    check('no_errors',not errors,errors)
    browser.close()
finally:
    server.shutdown();server.server_close()
(OUT/'v350-effects-results.json').write_text(json.dumps(results,indent=2)+'\n',encoding='utf-8')
print('PASS V3.5.0 weather effects:',sum(1 for v in results.values() if isinstance(v,bool)),'checks')
