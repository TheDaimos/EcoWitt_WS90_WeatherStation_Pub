/* Targeted installed-ESM / portable-artifact browser test, synthetic HA only. */
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {spawn,execFileSync}=require('node:child_process');
const repo=path.resolve(__dirname,'..'),out=process.env.WSP_WARNING_QA||'C:/Git/Work/Artifacts/WSP-3.8.65-Welcome-Router';
const manifestSHA=()=>require('node:crypto').createHash('sha256').update(fs.readFileSync(path.join(repo,'custom_components/weather_station_premium/www/runtime-manifest.json'))).digest('hex'),testedManifest=manifestSHA();
fs.mkdirSync(out,{recursive:true});
const site=http.createServer((req,res)=>{
 const url=new URL(req.url,'http://127.0.0.1'),baseline=url.pathname.startsWith('/baseline/'),relative=decodeURIComponent(baseline?url.pathname.slice(9):url.pathname),installed=path.resolve(repo,'custom_components/weather_station_premium/www/runtime',relative.slice('/frontend/'.length));
 const file=relative.startsWith('/frontend/')&&!relative.endsWith('.html')&&fs.existsSync(installed)?installed:path.resolve(repo,'.'+relative);
 if(relative==='/frontend/preview-protected.html'){
  let html=execFileSync('git',['show','f8271ed:frontend/demo.html'],{cwd:repo,encoding:'utf8'});
  html=html.replace('installNativeDemo(card,hass,entities,states,syncAie);',`card._nativeSetupSeen=true;installNativeDemo(card,hass,entities,states,syncAie);const setupPending=new URL(location.href).searchParams.has('setup');states['sensor.wetterstation_konfiguration'].attributes.setup.complete=!setupPending;hass.config.components=['weather_station_premium'];card.hass={...hass};window.protectedDemo={card,hass,states};if(setupPending){card._nativeSetupSeen=false;const {nativeSetupMaybe}=await import('./configuration-center.js?v=3.8.62');const {aieDialog}=await import('./aie.js?v=3.8.62');nativeSetupMaybe(card,card._asset,()=>aieDialog(card,card._asset,'configuration'));}`);
  res.setHeader('content-type','text/html; charset=utf-8');res.end(html);return;
 }
 if(baseline&&relative.startsWith('/frontend/')&&relative.endsWith('.js')&&!relative.includes('/assets/')&&!relative.includes('/vendor/')){
  try{const data=execFileSync('git',['show','f8271ed:'+relative.slice(1)],{cwd:repo});res.setHeader('content-type','text/javascript');res.end(data);return;}catch{res.writeHead(404).end();return;}
 }
 if(!file.startsWith(repo+path.sep)){res.writeHead(403).end();return;}
 fs.readFile(file,(error,data)=>{if(error){res.writeHead(404).end();return;}res.setHeader('content-type',{'.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.html':'text/html; charset=utf-8','.webp':'image/webp','.png':'image/png','.json':'application/json','.svg':'image/svg+xml'}[path.extname(file)]||'application/octet-stream');res.end(data);});
});
const pause=ms=>new Promise(r=>setTimeout(r,ms));
async function retry(fn){const until=Date.now()+40000;while(Date.now()<until){try{const result=await fn();if(result)return result;}catch(e){if(/CDP timeout|closed|crash/i.test(e.message))throw e;}await pause(100);}throw Error('Browser readiness timeout');}
(async()=>{
 await new Promise(r=>site.listen(0,'127.0.0.1',r));const profile=fs.mkdtempSync(path.join(out,'edge-'));
 const edge=spawn('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',['--headless=new','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-first-run','--disable-background-networking','--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{windowsHide:true,stdio:'ignore'});
 let socket;const errors=[];
 try{
  const port=await retry(()=>Number(fs.readFileSync(path.join(profile,'DevToolsActivePort'),'utf8').split('\n')[0]));
  const page=await retry(async()=>(await(await fetch('http://127.0.0.1:'+port+'/json/list')).json()).find(x=>x.type==='page'));
  socket=new WebSocket(page.webSocketDebuggerUrl);await new Promise((ok,no)=>{socket.onopen=ok;socket.onerror=no;});let id=0;const pending=new Map();
  socket.onmessage=({data})=>{const m=JSON.parse(data),p=pending.get(m.id);if(p){clearTimeout(p[2]);pending.delete(m.id);m.error?p[1](Error(m.error.message)):p[0](m.result);}if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails.exception?.description||m.params.exceptionDetails.text);};
  const send=(method,params={})=>new Promise((resolve,reject)=>{const key=++id,timer=setTimeout(()=>{pending.delete(key);reject(Error('CDP timeout: '+method));},20000);pending.set(key,[resolve,reject,timer]);socket.send(JSON.stringify({id:key,method,params}));});
  async function js(expression){const r=await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value;}
  await send('Page.enable');await send('Runtime.enable');
  if(process.argv.includes('--protected')){
   const pairs=[];
   await send('Page.addScriptToEvaluateOnNewDocument',{source:`localStorage.setItem('wsp.welcome.v3.8.seen','1');const date=Date;globalThis.Date=class extends date{constructor(...a){super(...(a.length?a:['2026-07-01T10:00:00Z']))}static now(){return date.parse('2026-07-01T10:00:00Z')}};`});
   const pw=Number(process.argv.find(x=>x.startsWith('--protected-width='))?.split('=')[1]||390),pk=process.argv.find(x=>x.startsWith('--protected-kind='))?.split('=')[1]||'about';
   for(const width of [pw])for(const kind of [pk]){
    const snapshots=[];
    for(const baseline of [true,false]){
     await send('Emulation.setDeviceMetricsOverride',{width,height:900,deviceScaleFactor:1,mobile:false});
     await send('Page.navigate',{url:'http://127.0.0.1:'+site.address().port+(baseline?'/baseline':'')+'/frontend/preview-protected.html'+(kind==='setup'?'?setup':'' )});
     await retry(()=>js('!!window.protectedDemo'));
     const root="window.protectedDemo.card.shadowRoot";
     if(kind==='about')await js(`${root}.querySelector('[data-wsp-about-open]').click()`);
     await retry(()=>js(`${root}.querySelector('.menu')?.open&&${root}.querySelector('.menu').dataset.aieDialog==='${kind==='about'?'about':'configuration'}'`));
     await retry(()=>js(`[...${root}.querySelector('.menu').querySelectorAll('img')].every(i=>i.complete)`));
     await js(`${root}.querySelectorAll('*').forEach(e=>{e.style.animation='none';e.style.transition='none'})`);
     const shot=await send('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join(out,`protected-${width}-${kind}-${baseline?'before':'after'}.png`),Buffer.from(shot.data,'base64'));
     const content=await js(`(()=>{const r=${root},m=r.querySelector('.menubox');return {html:m.innerHTML,footer:r.querySelector('.foot')?.outerHTML||null,tab:r.querySelector('.menu').dataset.aieDialog,wizard:window.protectedDemo.card._ccNativeWizard}})()`);
     const normalize=v=>JSON.stringify(v).replaceAll('/baseline/','/').replaceAll('3.8.63','3.8.62');snapshots.push(normalize(content));
    }
    assert.equal(snapshots[0],snapshots[1],`Protected ${kind} differs at ${width}`);pairs.push({width,kind,normalized_dom_identical:true});
   }
   assert.deepEqual(errors,[]);fs.writeFileSync(path.join(out,`protected-${pw}-${pk}.json`),JSON.stringify({baseline:'f8271ed28a8270b8ee8e4294f92867a4f7d7dbee',pairs,errors},null,2));console.log(JSON.stringify({protected:pairs.length,errors}));return;
  }
  const portable=process.argv.find(x=>x.startsWith('--file='))?.slice(7),single=process.argv.includes('--smoke'),checks=[];
  const onlyWidth=Number(process.argv.find(x=>x.startsWith('--width='))?.slice(8));
  const card='window.welcomeDemo.card',root=card+'.shadowRoot',dlg=root+".querySelector('.wsp-welcome')";
  const picture=async name=>{const r=await send('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join(out,(portable?'standalone-':'native-')+name+'.png'),Buffer.from(r.data,'base64'));};
  const address=mode=>portable?'file:///'+portable.replaceAll('\\','/'): 'http://127.0.0.1:'+site.address().port+'/frontend/preview-welcome.html?welcome='+mode;
  await send('Page.navigate',{url:address('absent')});await retry(()=>js('!!window.welcomeDemo'));
  if(process.argv.includes('--status-previews')){
   await send('Emulation.setDeviceMetricsOverride',{width:1024,height:900,deviceScaleFactor:1,mobile:false});
   await js("localStorage.removeItem('wsp.welcome.v3.8.seen')");await send('Page.navigate',{url:address('checking')});await retry(()=>js(`${dlg}?.open`));await picture('desktop-checking');
   for(const state of ['active','unavailable']){await js(`window.welcomeDemo.select('${state}')`);await retry(()=>js(`${dlg}.querySelector('[data-welcome-status]').dataset.status==='${state}'`));await picture('desktop-'+state);}
   assert.deepEqual(errors,[]);return;
  }
  for(const width of onlyWidth?[onlyWidth]:single||portable?[390]:[320,360,390,480,768,1024,1280]){
   await js("localStorage.removeItem('wsp.welcome.v3.8.seen')");
   await send('Emulation.setDeviceMetricsOverride',{width,height:width>=768?900:740,deviceScaleFactor:1,mobile:false});
   await send('Page.navigate',{url:address('absent')});await retry(()=>js(`${dlg}?.open`));
   await retry(()=>js(`[...${dlg}.querySelectorAll('img')].every(i=>i.complete&&i.naturalWidth>0)`));
   const state=await js(`(()=>{const d=${dlg},f=d.querySelector('footer').getBoundingClientRect(),c=d.querySelector('.welcome-close').getBoundingClientRect(),l=d.querySelector('.welcome-logo').getBoundingClientRect(),p=d.querySelector('.welcome-pro').getBoundingClientRect();return {width,dialog:d.getBoundingClientRect().width,overflow:d.scrollWidth-d.clientWidth,status:d.querySelector('[data-welcome-status]').dataset.status,footerBottom:f.bottom,closeTop:c.top,overlap:l.right-p.left,images:[...d.querySelectorAll('img')].map(i=>({src:i.getAttribute('src').slice(0,130),width:i.getBoundingClientRect().width,height:i.getBoundingClientRect().height,native:[i.naturalWidth,i.naturalHeight]}))}})()`.replace('return {width,','return {width:'+width+','));
   assert.ok(state.overflow<=1&&state.dialog<=width,JSON.stringify(state));assert.ok(state.footerBottom<= (width>=768?900:740));assert.ok(state.closeTop>=0&&state.overlap>0);assert.equal(state.status,'absent');assert.equal(await js('window.welcomeDemo.calls()'),0);
   await picture(width+'-absent');
   const links=await js(`(()=>{const d=${dlg},a=d.querySelector('.welcome-router-link'),i=d.querySelector('[data-welcome-repository]');return {project:a.href,target:a.target,rel:a.rel,repository:i.value,readonly:i.readOnly,optional:d.querySelector('.welcome-router-optional').textContent}})()`);
   assert.equal(links.project,'https://thedaimos.github.io/weather-router-pub/');assert.equal(links.repository,'https://github.com/TheDaimos/weather-router-pub');assert.equal(links.target,'_blank');assert.ok(links.rel.includes('noopener')&&links.readonly);assert.match(links.optional,/vollständig optionale, separate Home-Assistant-Integration/);
   await js(`${dlg}.querySelector('.welcome-router-link').scrollIntoView({block:'center'})`);await picture(width+'-router-introduction');state.links=links;
   if(single||portable){
    await js(`Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async text=>{window.qaCopiedURL=text;}}});${dlg}.querySelector('[data-welcome-copy]').click()`);
    await retry(()=>js(`${dlg}.querySelector('[data-welcome-copy-status]').textContent==='Repository-URL kopiert.'`));assert.equal(await js('window.qaCopiedURL'),links.repository);
    assert.equal(await js("localStorage.getItem('wsp.welcome.v3.8.seen')"),null);assert.ok(await js(`${dlg}.open`));
    await js(`navigator.clipboard.writeText=async()=>{throw Error('QA clipboard denied')};${dlg}.querySelector('[data-welcome-copy]').click()`);
    await retry(()=>js(`${dlg}.querySelector('[data-welcome-copy-status]').textContent.includes('URL ist markiert')`));
    assert.ok(await js(`(()=>{const i=${dlg}.querySelector('[data-welcome-repository]');return ${root}.activeElement===i&&i.selectionStart===0&&i.selectionEnd===i.value.length})()`));state.clipboard={simulated_write:true,manual_fallback:true,no_acknowledgement:true};
   }
   checks.push(state);console.log('width '+width+' passed');
   const view=await js(`${card}._viewChoice`);await js(`${dlg}.querySelector('[data-welcome-action=start]').click()`);assert.equal(await js(`${card}._viewChoice`),view);
   assert.equal(await js("localStorage.getItem('wsp.welcome.v3.8.seen')"),'1');
  }
  if(process.argv.includes('--layout-only')){fs.writeFileSync(path.join(out,'layout-'+onlyWidth+'.json'),JSON.stringify({testedManifest,checks,errors},null,2));assert.deepEqual(errors,[]);return;}
  // Reload and another real custom card share one family acknowledgement.
  await send('Page.reload');await retry(()=>js('!!window.welcomeDemo'));assert.equal(await js(`!!${dlg}?.open`),false);
  await js('void window.welcomeDemo.clone()');assert.equal(await js(`document.querySelectorAll('weather-station-premium').length`),2);
  assert.equal(await js(`[...document.querySelectorAll('weather-station-premium')].filter(c=>c.shadowRoot.querySelector('.wsp-welcome[open]')).length`),0);
  await js('window.welcomeDemo.settings()');await retry(()=>js(`!!${root}.querySelector('[data-wsp-welcome]')`));await js(`${root}.querySelector('[data-wsp-welcome]').click()`);await retry(()=>js(`${dlg}?.open`));
  await js(`${dlg}.querySelector('[data-welcome-action=back]').click()`);assert.equal(await js(`${root}.querySelector('.menu').dataset.aieDialog`),'settings');assert.ok(await js(`${root}.querySelector('.menu').open`));
  await js(`${root}.querySelector('[data-wsp-welcome]').click()`);await js(`${dlg}.querySelector('.welcome-close').click()`);
  assert.equal(await js(`${root}.querySelector('.menu').open&&${root}.querySelector('.menu').dataset.aieDialog==='settings'`),true);
  await js(`${root}.querySelector('[data-wsp-welcome]').click()`);await send('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
  await retry(()=>js(`${root}.querySelector('.menu').open&&${root}.querySelector('.menu').dataset.aieDialog==='settings'`));
  await js(`${card}._closeMenu()`);
  if(!portable){
   await js("localStorage.removeItem('wsp.welcome.v3.8.seen')");await send('Page.navigate',{url:address('checking')});await retry(()=>js(`${dlg}?.open`));await retry(()=>js(`${dlg}.querySelector('[data-welcome-status]').dataset.status==='checking'`));
   await js(`window.qaWelcomeDialog=${dlg};window.qaWelcomeTitle=${dlg}.querySelector('h2');${dlg}.querySelector('.welcome-close').focus()`);
   await js("window.welcomeDemo.select('active')");await retry(()=>js(`${dlg}.querySelector('[data-welcome-status]').dataset.status==='active'`));
   assert.equal(await js(`window.qaWelcomeDialog===${dlg}&&window.qaWelcomeTitle===${dlg}.querySelector('h2')&&${root}.activeElement===${dlg}.querySelector('.welcome-close')`),true);
   const before=await js('window.welcomeDemo.calls()');await js('for(let i=0;i<20;i++)window.welcomeDemo.updates()');assert.equal(await js('window.welcomeDemo.calls()'),before);
   await picture('active-stable-focus');await js("window.welcomeDemo.select('unavailable')");await retry(()=>js(`${dlg}.querySelector('[data-welcome-status]').dataset.status==='unavailable'`));await picture('unavailable');
   await js(`${dlg}.querySelector('.welcome-close').click()`);
   // Setup completion waits behind an already open settings dialog.
   await js("localStorage.removeItem('wsp.welcome.v3.8.seen')");await send('Page.navigate',{url:address('absent')+'&setup=pending'});await retry(()=>js('!!window.welcomeDemo'));assert.equal(await js(`!!${dlg}?.open`),false);
   await js(`window.welcomeDemo.settings();${card}._rawHass.states['sensor.wetterstation_konfiguration'].attributes.setup.complete=true;window.welcomeDemo.updates()`);
   assert.equal(await js(`!!${dlg}?.open`),false);assert.equal(await js(`${root}.querySelector('.menu').dataset.aieDialog`),'settings');
   await js(`${card}._closeMenu()`);await retry(()=>js(`${dlg}?.open`));await picture('after-setup');await js(`${dlg}.querySelector('.welcome-close').click()`);
   // Storage denial does not trap the UI or reopen in this running page.
   await send('Page.addScriptToEvaluateOnNewDocument',{source:`Object.defineProperty(window,'localStorage',{get(){throw Error('QA storage denied')}});`});
   await send('Emulation.setDeviceMetricsOverride',{width:390,height:420,deviceScaleFactor:1,mobile:false});
   await send('Page.navigate',{url:address('absent')});await retry(()=>js(`${dlg}?.open`));
   assert.ok(await js(`${dlg}.querySelector('footer').getBoundingClientRect().bottom<=420`));await picture('short-landscape-storage-denied');
   await send('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});await retry(()=>js(`!${dlg}`));
   await js('window.welcomeDemo.updates()');assert.equal(await js(`!!${dlg}`),false);
  }else{
   await js('window.welcomeDemo.open()');await js("window.welcomeDemo.select('active')");await retry(()=>js(`${dlg}.querySelector('[data-welcome-status]').dataset.status==='active'`));await picture('active');await js(`${dlg}.querySelector('.welcome-close').click()`);
  }
  assert.deepEqual(errors,[]);assert.equal(manifestSHA(),testedManifest);
  const result={version:fs.readFileSync(path.join(repo,'VERSION'),'utf8').trim(),runtime_manifest_sha256:testedManifest,portable:!!portable,checks,interactions:{reload:true,multiple_cards:true,manual_settings:true,back:true,status_focus:!portable,setup_priority:!portable,manual_close:true,manual_escape:true,storage_denied:!portable,short_height:!portable,absent_discovery_calls:0},errors};
  fs.writeFileSync(path.join(out,portable?'welcome-standalone.json':'welcome-browser.json'),JSON.stringify(result,null,2));console.log(JSON.stringify({widths:checks.length,portable:!!portable,errors}));
 }finally{socket?.close();edge.kill();site.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
