import asyncio,json
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
        pg=await b.new_page(viewport={'width':390,'height':844},device_scale_factor=2)
        errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.goto('http://localhost:8765/preview-dwd-001.html?scenario=ready');await pg.wait_for_timeout(4000)
        r=await pg.evaluate("""async()=>{const c=document.querySelector('weather-station-premium'),R=c.shadowRoot,out={};
          c._openViewMenu();await new Promise(r=>setTimeout(r,300));
          const ch=[...R.querySelectorAll('[data-view-choice]')].map(b=>b.dataset.viewChoice);out.choices=ch.length;out.hasOverview=ch.includes('dwd_overview');out.activeOverview=R.querySelector('[data-view-choice=dwd_overview]').getAttribute('aria-pressed');out.road=!!R.querySelector('[data-road-view]');
          R.querySelector('[data-view-choice=wind_dwd]').click();await new Promise(r=>setTimeout(r,400));
          out.afterWind={preset:c._preset,choice:c._viewChoice,overviewHidden:R.querySelector('[data-dwd-overview]').hidden,gridHidden:R.querySelector('.overview>.grid').hidden};
          c._openViewMenu();await new Promise(r=>setTimeout(r,300));R.querySelector('[data-view-choice=dwd_overview]').click();await new Promise(r=>setTimeout(r,600));
          out.back={preset:c._preset,overviewHidden:R.querySelector('[data-dwd-overview]').hidden,gridHidden:R.querySelector('.overview>.grid').hidden,label:R.querySelector('[data-view-label]')?.textContent};
          R.querySelector('.dov-warning').click();await new Promise(r=>setTimeout(r,500));const m=R.querySelector('.menu');out.warningDialog={open:m.open,dialog:m.dataset.aieDialog,cards:m.querySelectorAll('.dwd-warning-card').length};
          m.close();R.querySelector('.dov-info').click();await new Promise(r=>setTimeout(r,400));out.infoDialog=m.dataset.aieDialog;
          return out;}""")
        await pg.screenshot(path='/tmp/dwd001/mobile-390-info-dialog.png')
        print(json.dumps(r,ensure_ascii=False,indent=1));print('errors',errs)
        await b.close()
asyncio.run(main())
