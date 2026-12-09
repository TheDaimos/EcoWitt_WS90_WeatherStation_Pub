"""V3.6.12 DEV setup-wizard regression (Claude) for the PROD acceptance findings WSP-PROD-001…009
(docs/handoffs/2026-12-09-PROD-SETUP-WIZARD-CLAUDE.md). Runs against the native demo with mocked, anonymised
setup metadata; no private registry data. Real HA/iPad acceptance stays with the operator."""
import argparse,functools,http.server,json,sys,threading
from pathlib import Path
R=Path(__file__).resolve().parents[1];F=R/'frontend'
sys.path.insert(0,str(F/'tests'))
from playwright.sync_api import sync_playwright
from browser_support import launch
ap=argparse.ArgumentParser();ap.add_argument('--browser',default='chromium');a=ap.parse_args()
VERSION=(R/'VERSION').read_text().split()[0]
out=R/('deliveries/V'+VERSION+'/qa')/a.browser;out.mkdir(parents=True,exist_ok=True)
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*x):pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(H,directory=str(F)));threading.Thread(target=srv.serve_forever,daemon=True).start()
results={};errors=[]
def check(name,ok,info=None):
    results[name]=bool(ok)
    if not ok:print('FAIL',name,json.dumps(info,ensure_ascii=False)[:700],flush=True)
# Anonymised setup metadata: N room sensors (one disabled, some "possible"), technical device temperatures,
# two Blitzortung locations with the real ↯ counter unit, a partial third location.
MOCK="""(n)=>{const h=demoCard._hass,old=h.callWS.bind(h);window.__wsCalls=[];h.callWS=async q=>{window.__wsCalls.push(q.type);const r=await old(q);if(q.type==='weather_station_premium/setup'){
 r.candidates.indoor_temperature=Array.from({length:n},(_,i)=>({id:'sensor.aqara_og_temperatur_wohnzimmer_luftfeuchtigkeit_temperature_'+i,name:'Aqara OG Temperatur Wohnzimmer Luftfeuchtigkeit '+i,device:'Aqara Temperatur- und Feuchtesensor OG Wohnzimmer',manufacturer:'Aqara',model:'WSDCGQ11LM',integration:'zha',area:'Wohnzimmer',value:'21.'+(i%10),unit:'°C',status:i===3?'disabled':'available',reason:'Temperaturklasse · Innenraumindiz',rank:90,possible:i%5===4,technical:false}))
  .concat([{id:'sensor.taster_flur_device_temperature',name:'Taster Flur Gerätetemperatur',device:'Taster Flur',integration:'zha',value:'24',unit:'°C',status:'available',reason:'Technische oder statistische Messung · keine Raummessung',rank:25,possible:true,technical:true},{id:'sensor.wohnzimmer_temperatur_minimum',name:'Wohnzimmer Temperatur Minimum',integration:'statistics',value:'18',unit:'°C',status:'available',reason:'Technische oder statistische Messung · keine Raummessung',rank:25,possible:true,technical:true}]);
 const L=(p,t)=>({lightning_distance:{id:'sensor.'+p+'_lightning_distance',name:t+' Lightning distance',unit:'km',value:'unknown',status:'unavailable'},lightning_counter:{id:'sensor.'+p+'_lightning_counter',name:t+' Lightning counter',unit:'\\u21af',value:'0',status:'available'},lightning_azimuth:{id:'sensor.'+p+'_lightning_azimuth',name:t+' Lightning azimuth',unit:'°',value:'unknown',status:'unavailable'}});
 const home=L('home','Home'),radar=L('zz_renamed','Gewitterradar');
 for(const k of ['lightning_distance','lightning_counter','lightning_azimuth'])r.candidates[k]=[home[k],radar[k]].map(x=>({...x,integration:'blitzortung',reason:'Blitzortung',rank:90,possible:false,technical:false}));
 r.lightning_groups=[{id:'entry_home',title:'Home',integration:'blitzortung',roles:Object.fromEntries(Object.entries(home).map(([k,x])=>[k,x.id])),complete:true,missing:[]},{id:'entry_radar',title:'Gewitterradar',integration:'blitzortung',roles:Object.fromEntries(Object.entries(radar).map(([k,x])=>[k,x.id])),complete:true,missing:[]},{id:'entry_part',title:'Teil',integration:'blitzortung',roles:{lightning_distance:'sensor.part_distance'},complete:false,missing:['lightning_counter','lightning_azimuth']}];}
 if(!r.configuration.sources.indoor_dew_point?.entity)r.suggestions.indoor_dew_point={...r.suggestions.indoor_dew_point,source:{entity:'',mode:'auto',origin:'calculated'},reason:'Aus Innentemperatur und Innenluftfeuchtigkeit'};
 return r;};}"""
Q="demoCard.shadowRoot"
GEOM="""()=>{const bs=[...demoCard.shadowRoot.querySelectorAll('[data-cc-results]>*')];const bad=[];for(let i=0;i<bs.length;i++){const r=bs[i].getBoundingClientRect();
 for(const ch of bs[i].querySelectorAll('*')){const q=ch.getBoundingClientRect();if(q.height&&(q.bottom>r.bottom+1||q.top<r.top-1))bad.push([i,ch.tagName,Math.round(q.bottom-r.bottom)])}
 if(i&&r.top<bs[i-1].getBoundingClientRect().bottom-1)bad.push([i,'row-overlap',Math.round(bs[i-1].getBoundingClientRect().bottom-r.top)]);}return {rows:bs.length,bad:bad.slice(0,6)}}"""
def page(b,w,h,n=20):
    p=b.new_page(viewport={'width':w,'height':h});p.on('pageerror',lambda e:errors.append(str(e)))
    p.goto(f'http://127.0.0.1:{srv.server_port}/demo.html');p.wait_for_function('window.demoCard&&demoCard.shadowRoot.querySelector(".overview")',timeout=60000)
    p.evaluate(MOCK,n);p.wait_for_function(f"()=>{Q}.querySelector('.cc-wizard [data-cc-action=native-next]')",timeout=30000);p.wait_for_timeout(400);return p
def click(p,sel):p.evaluate(f"s=>{Q}.querySelector(s).click()",sel);p.wait_for_timeout(450)
def text(p,sel):return p.evaluate(f"s=>{Q}.querySelector(s)?.textContent||''",sel)
def to_sources(p):
    click(p,'[data-cc-action=native-next]');click(p,'[data-cc-action=native-next]')
    p.wait_for_function(f"()=>{Q}.querySelector('[data-cc-source=indoor_temperature]')",timeout=20000)
def open_picker(p,role):
    p.evaluate(f"r=>{{for(const d of {Q}.querySelectorAll('details.cc-group'))if(d.querySelector('[data-cc-source='+r+']'))d.open=true;{Q}.querySelector('[data-cc-source='+r+'] .cc-source-button').click()}}",role)
    p.wait_for_function(f"()=>{Q}.querySelector('[data-cc-results]')",timeout=20000);p.wait_for_timeout(300)
with sync_playwright() as pw:
    b=launch(getattr(pw,a.browser))
    # --- PROD-001: technical diagnosis inside the wizard, draft preserved ------------------------------------
    p=page(b,1180,900)
    step=text(p,'.cc-wizard .cc-step')
    click(p,'[data-cc-action=native-system]');p.wait_for_function(f"()=>{Q}.querySelector('#cc-diagnosis')",timeout=20000)
    d=p.evaluate(f"""()=>{{const x={Q}.querySelector('#cc-diagnosis'),r=x.getBoundingClientRect(),w={Q}.querySelector('.cc-wizard .cc-content').getBoundingClientRect();
     return {{text:x.textContent,visible:r.height>20&&r.bottom>w.top&&r.top<w.bottom,focus:{Q}.activeElement===x,step:{Q}.querySelector('.cc-wizard .cc-step').textContent,wizard:demoCard._ccNativeWizard}}}}""")
    check('prod001-diagnosis-visible',d['visible'] and 'Backend' in d['text'] and 'Frontend' in d['text'] and VERSION in d['text'],d)
    check('prod001-diagnosis-in-wizard',d['step']==step and d['wizard']==1 and d['focus'],d)
    check('prod001-diagnosis-reads-setup',p.evaluate("()=>window.__wsCalls.filter(x=>x==='weather_station_premium/setup').length>=1"))
    click(p,'[data-cc-action=native-system-close]')
    check('prod001-diagnosis-closes',not p.evaluate(f"()=>!!{Q}.querySelector('#cc-diagnosis')") and p.evaluate("()=>demoCard._ccNativeWizard")==1)
    # --- PROD-002/003: device categories and live device label ------------------------------------------------
    click(p,'[data-cc-action=native-next]')
    click(p,'[data-cc-picker=device]');p.wait_for_function(f"()=>{Q}.querySelector('[data-cc-results]')",timeout=20000)
    dev=p.evaluate(f"()=>({{heads:[...{Q}.querySelectorAll('[data-cc-results] .cc-results-head')].map(x=>x.textContent),ids:[...{Q}.querySelectorAll('[data-cc-results] [data-cc-select]')].map(x=>x.dataset.ccSelect)}})")
    check('prod002-station-first',dev['heads'][:2]==['Erkannte Wetterstationen','Weitere geeignete Geräte · Einzelsensoren'] and dev['ids'][:3]==['','demo_station','station_2'],dev)
    check('prod002-other-hidden-by-default','pc' not in dev['ids'],dev)
    click(p,'[data-cc-select="station_2"]')
    l1=text(p,'.cc-device-button');check('prod003-label-updates',l1.strip()=='Station 2' and not p.evaluate(f"()=>!!{Q}.querySelector('[data-cc-results]')"),l1)
    click(p,'[data-cc-picker=device]');p.wait_for_function(f"()=>{Q}.querySelector('[data-cc-results]')",timeout=20000)
    check('prod003-pressed-follows-draft',p.evaluate(f"()=>{Q}.querySelector('[data-cc-select=\"station_2\"]').getAttribute('aria-pressed')")=='true')
    click(p,'[data-cc-select=""]');l2=text(p,'.cc-device-button')
    check('prod003-label-manual',l2.strip().startswith('Kein Gerät'),l2)
    click(p,'[data-cc-picker=device]');p.wait_for_function(f"()=>{Q}.querySelector('[data-cc-results]')",timeout=20000);click(p,'[data-cc-select="demo_station"]')
    check('prod003-label-back',text(p,'.cc-device-button').strip().startswith('WS-90'),text(p,'.cc-device-button'))
    # --- step 3: origins, technical filter, indoor dew point, lightning groups -------------------------------
    click(p,'[data-cc-action=native-next]');p.wait_for_function(f"()=>{Q}.querySelector('[data-cc-source=indoor_temperature]')",timeout=20000)
    def close_picker(p):
        if p.evaluate(f"()=>!!{Q}.querySelector('[data-cc-picker-back]')"):click(p,'[data-cc-picker-back]')
    reasons=p.evaluate(f"()=>Object.fromEntries([...{Q}.querySelectorAll('[data-cc-reason]')].map(x=>[x.dataset.ccReason,x.textContent]))")
    check('prod004-no-false-manual',all(reasons[k].startswith('Übernommene Zuordnung · Herkunft unbekannt') and 'Entwurf' not in reasons[k] for k in ('temperature','humidity','wind_speed','pressure')),reasons)
    check('prod009-indoor-dew-point-calculated',reasons.get('indoor_dew_point','').startswith('Von WSP berechnet') and 'Entwurf' in reasons['indoor_dew_point'] and 'berechn' in text(p,'[data-cc-live=indoor_dew_point]').lower(),[reasons.get('indoor_dew_point'),text(p,'[data-cc-live=indoor_dew_point]')])
    open_picker(p,'indoor_temperature')
    ids=p.evaluate(f"()=>[...{Q}.querySelectorAll('[data-cc-results] [data-cc-select]')].map(x=>x.dataset.ccSelect)")
    check('prod008-technical-hidden',not any('device_temperature' in x or 'minimum' in x for x in ids) and text(p,'[data-cc-action=picker-technical]').startswith('Technische/statistische Messungen anzeigen (2)'),[len(ids),text(p,'[data-cc-action=picker-technical]')])
    check('prod007-disabled-greyed',p.evaluate(f"()=>{{const x={Q}.querySelector('[data-cc-select$=\"_temperature_3\"]');return !!x&&x.disabled&&x.textContent.includes('in HA deaktiviert')}}"))
    click(p,'[data-cc-action=picker-technical]')
    ids2=p.evaluate(f"()=>[...{Q}.querySelectorAll('[data-cc-results] [data-cc-select]')].map(x=>x.dataset.ccSelect)")
    heads=p.evaluate(f"()=>[...{Q}.querySelectorAll('[data-cc-results] .cc-results-head')].map(x=>x.textContent)")
    check('prod008-technical-on-request',ids2[-2:]==['sensor.taster_flur_device_temperature','sensor.wohnzimmer_temperatur_minimum'] and any(h.startswith('Technische oder statistische') for h in heads),[ids2[-3:],heads])
    # manual selection of a room sensor -> origin "Manuell zugeordnet · Entwurf"
    click(p,'[data-cc-select="sensor.aqara_og_temperatur_wohnzimmer_luftfeuchtigkeit_temperature_7"]')
    check('prod003-picker-pressed',p.evaluate(f"()=>{Q}.querySelector('[data-cc-select$=\"_temperature_7\"]').getAttribute('aria-pressed')")=='true')
    close_picker(p);r=text(p,'[data-cc-reason=indoor_temperature]')
    check('prod004-manual-draft',r.startswith('Manuell zugeordnet') and 'Entwurf' in r,r)
    # lightning: location group, conflict confirmation, follow-up of single picks
    p.evaluate(f"()=>{{{Q}.querySelector('details[data-cc-group=lightning]').open=true}}")
    g=p.evaluate(f"()=>[...{Q}.querySelectorAll('[data-cc-action=lightning-group]')].map(x=>[x.dataset.ccLightningGroup,x.textContent])")
    check('prod006-groups-offered',[x[0] for x in g]==['entry_home','entry_radar','entry_part'] and 'Unvollständig' in g[2][1] and 'Vollständig' in g[0][1],g)
    click(p,'[data-cc-lightning-group=entry_radar]')
    src=p.evaluate("()=>Object.fromEntries(['lightning_distance','lightning_counter','lightning_azimuth'].map(k=>[k,demoCard._ccDraft.sources[k].entity]))")
    check('prod006-group-applied',src=={'lightning_distance':'sensor.zz_renamed_lightning_distance','lightning_counter':'sensor.zz_renamed_lightning_counter','lightning_azimuth':'sensor.zz_renamed_lightning_azimuth'},src)
    check('prod006-group-origin',text(p,'[data-cc-reason=lightning_counter]').startswith('Automatisch erkannt · Blitzortung-Standort'),text(p,'[data-cc-reason=lightning_counter]'))
    # a single manual pick follows its location for the automatically grouped roles ...
    open_picker(p,'lightning_azimuth');click(p,'[data-cc-select="sensor.home_lightning_azimuth"]');close_picker(p)
    src=p.evaluate("()=>Object.fromEntries(['lightning_distance','lightning_counter','lightning_azimuth'].map(k=>[k,demoCard._ccDraft.sources[k].entity]))")
    check('prod006-single-pick-follows-location',set(src.values())=={'sensor.home_lightning_distance','sensor.home_lightning_counter','sensor.home_lightning_azimuth'},src)
    # ... while a deliberately mixed manual assignment stays possible and is never overwritten silently
    open_picker(p,'lightning_distance');click(p,'[data-cc-select="sensor.zz_renamed_lightning_distance"]');close_picker(p)
    src=p.evaluate("()=>Object.fromEntries(['lightning_distance','lightning_counter','lightning_azimuth'].map(k=>[k,demoCard._ccDraft.sources[k].entity]))")
    check('prod006-manual-mixed-kept',src=={'lightning_distance':'sensor.zz_renamed_lightning_distance','lightning_counter':'sensor.zz_renamed_lightning_counter','lightning_azimuth':'sensor.home_lightning_azimuth'},src)
    check('prod006-manual-origin',text(p,'[data-cc-reason=lightning_azimuth]').startswith('Manuell zugeordnet'),text(p,'[data-cc-reason=lightning_azimuth]'))
    click(p,'[data-cc-lightning-group=entry_home]')
    first=p.evaluate("()=>demoCard._ccDraft.sources.lightning_distance.entity")
    fb=p.evaluate(f"()=>{Q}.querySelector('.cc-wizard [data-cc-feedback]')?.textContent||''")
    check('prod006-conflict-confirm',first=='sensor.zz_renamed_lightning_distance' and 'Erneut' in fb and 'Entfernung' in fb,[first,fb])
    click(p,'[data-cc-lightning-group=entry_home]')
    src=p.evaluate("()=>Object.fromEntries(['lightning_distance','lightning_counter','lightning_azimuth'].map(k=>[k,demoCard._ccDraft.sources[k].entity]))")
    check('prod006-conflict-confirmed',set(src.values())=={'sensor.home_lightning_distance','sensor.home_lightning_counter','sensor.home_lightning_azimuth'},src)
    check('prod004-draft-not-saved',p.evaluate("()=>!window.__wsCalls.includes('weather_station_premium/apply')"))
    p.screenshot(path=str(out/'wizard-v3612-sources.png'));p.close()
    # --- PROD-007: central row geometry for every picker size and width --------------------------------------
    for w in (390,768,1180):
        for n in (1,5,20,100,500):
            p=page(b,w,900,n);to_sources(p);open_picker(p,'indoor_temperature')
            gm=p.evaluate(GEOM);check(f'prod007-geometry-{w}-{n}',gm['rows']>=n and not gm['bad'],gm)
            if n==100 and w==390:p.screenshot(path=str(out/'wizard-v3612-picker-390.png'))
            p.close()
    b.close()
check('no-page-errors',not errors,errors[:5])
(out/'wizard-v3612.json').write_text(json.dumps({'results':results,'errors':errors},indent=1,ensure_ascii=False)+'\n')
print(sum(results.values()),'/',len(results),'wizard checks passed')
sys.exit(0 if all(results.values()) else 1)
