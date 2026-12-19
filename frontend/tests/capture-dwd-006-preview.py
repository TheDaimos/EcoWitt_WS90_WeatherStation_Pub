import asyncio,sys,json
from playwright.async_api import async_playwright
BASE='http://localhost:8765/preview-dwd-006.html'
async def main(cases):
    async with async_playwright() as p:
        for exe in ['/usr/bin/google-chrome','/usr/bin/chromium']:
            try:
                b=await p.chromium.launch(executable_path=exe,args=['--no-sandbox']);break
            except Exception as e: print('launch fail',exe,str(e)[:200])
        for name,scen,w,h,dpr in cases:
            pg=await b.new_page(viewport={'width':w,'height':h},device_scale_factor=dpr)
            logs=[];pg.on('console',lambda m:logs.append(m.type+': '+m.text) if m.type in('error','warning') else None);pg.on('pageerror',lambda e:logs.append('pageerror: '+str(e)))
            await pg.goto(BASE+'?scenario='+scen,wait_until='load');await pg.wait_for_timeout(4500)
            info=await pg.evaluate("""()=>{const c=document.querySelector('weather-station-premium'),r=c.shadowRoot,ov=r.querySelector('[data-dwd-overview]');const card=r.querySelector('ha-card').getBoundingClientRect();
             const over=[...r.querySelectorAll('.dwd-overview *')].filter(e=>e.scrollWidth>e.clientWidth+1&&getComputedStyle(e).overflow!=='visible').length;
             return {preset:c._preset,choice:c._viewChoice,hidden:ov?.hidden,cardWidth:Math.round(card.width),docScrollX:document.documentElement.scrollWidth>innerWidth,gridHidden:r.querySelector('.overview>.grid').hidden,text:(ov?.innerText||'').slice(0,900),over}}""")
            await pg.screenshot(path=f'/tmp/dwd006/{name}.png',full_page=False)
            await pg.evaluate("()=>document.querySelector('weather-station-premium').shadowRoot.querySelector('[data-system-toggle]')?.click()");await pg.wait_for_timeout(900)
            vm=await pg.evaluate("""()=>{const r=document.querySelector('weather-station-premium').shadowRoot.querySelector('[data-view-menu]');const b=r?.getBoundingClientRect();return b?[b.x,b.y,b.width,b.height]:null}""")
            print(' viewmenu',vm)
            if vm and vm[1]>0:
                await pg.screenshot(path=f'/tmp/dwd006/{name}-menu.png',clip={'x':max(0,vm[0]-120),'y':max(0,vm[1]-40),'width':min(w-max(0,vm[0]-120),900),'height':420})
            info['pro']=await pg.evaluate("""()=>{const r=document.querySelector('weather-station-premium').shadowRoot;return {stamp:!r.querySelector('[data-pro-stamp]')?.hidden,sw:r.querySelector('[data-dwd-switch]')?!r.querySelector('[data-dwd-switch]').hidden:null,pair:!!r.querySelector('.dwd-status-pair'),status:r.querySelector('.status-row [data-status]')?.textContent}}""")
            print(name,json.dumps(info,ensure_ascii=False)[:1400]);print(' logs',logs[:6])
            await pg.close()
        await b.close()
cases=[('mobile-390-master-dwd','ready&view=master_dwd',390,844,2),('mobile-390-overview','ready',390,844,2),('mobile-390-absent','absent&view=master',390,844,2),('desktop-1440-master-dwd','ready&view=master_dwd&wide=1',1440,900,1),('landscape-844-master-dwd','ready&view=master_dwd&wide=1',844,390,2),('tablet-1024-master-dwd','ready&view=master_dwd&wide=1',1024,768,1)]
if len(sys.argv)>1 and sys.argv[1]=='dwd004':
    cases=[('mobile-390-coverage','coverage',390,844,2),('mobile-390-calm-wr1057','calm',390,844,2)]
if len(sys.argv)>1 and sys.argv[1]=='center':
    cases=[('desktop-2560-ready','ready&wide=1',2560,1440,1),('tablet-768-ready','ready',768,1024,2),('mobile-390-ready','ready',390,844,2)]
if len(sys.argv)>1 and sys.argv[1]=='all':
    cases=[('mobile-390-ready','ready',390,844,2),('mobile-390-absent','absent',390,844,2),('mobile-390-stale','stale',390,844,2),('desktop-2560-ready','ready&wide=1',2560,1440,1),('desktop-2560-calm','calm&wide=1',2560,1440,1),('desktop-2560-partial','partial',2560,1440,1),('tablet-768-ready','ready',768,1024,2),('mobile-360-partial','partial',360,780,2)]
asyncio.run(main(cases))
