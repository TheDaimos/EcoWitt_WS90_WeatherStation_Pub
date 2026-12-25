/* Targeted installed-ESM / portable-artifact browser test, synthetic HA only. */
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const repo=path.resolve(__dirname,'..'),out=process.env.WSP_WARNING_QA||'C:/Git/Work/Artifacts/WSP-Warning-Center';
const manifestSHA=()=>require('node:crypto').createHash('sha256').update(fs.readFileSync(path.join(repo,'custom_components/weather_station_premium/www/runtime-manifest.json'))).digest('hex'),testedManifest=manifestSHA();
fs.mkdirSync(out,{recursive:true});
const site=http.createServer((req,res)=>{
 const url=new URL(req.url,'http://127.0.0.1'),relative=decodeURIComponent(url.pathname),installed=path.resolve(repo,'custom_components/weather_station_premium/www/runtime',relative.slice('/frontend/'.length));
 const file=relative.startsWith('/frontend/')&&!relative.endsWith('.html')&&fs.existsSync(installed)?installed:path.resolve(repo,'.'+relative);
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
  // Isolated browser QA has no external basemap. Actual MapLibre engine, warning
  // vector source, marker/rings, selection/zoom still run. Not a real DWD test.
  await send('Page.addScriptToEvaluateOnNewDocument',{source:'globalThis.__WSP_MAP_STYLE_OVERRIDE__={version:8,sources:{},layers:[{id:"qa-background",type:"background",paint:{"background-color":"#172b3b"}}]};'});
  const portable=process.argv.find(x=>x.startsWith('--file='))?.slice(7),checks=[];
  const card="window.warningDemo.card",root=card+'.shadowRoot';
  const screenshot=async name=>{const r=await send('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join(out,name+'.png'),Buffer.from(r.data,'base64'));};
  const onlyWidth=Number(process.argv.find(x=>x.startsWith('--width='))?.slice(8));
  for(const [width,height] of portable?[[390,844]]:([[390,844],[768,1024],[1280,900]].filter(([w])=>!onlyWidth||w===onlyWidth))){
   await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});
   await send('Page.navigate',{url:portable?'file:///'+portable.replaceAll('\\','/'):'http://127.0.0.1:'+site.address().port+'/frontend/preview-warnings.html'});
   await retry(()=>js('!!window.warningDemo'));
   assert.equal(await js(`${card}.frontendVersion`),fs.readFileSync(path.join(repo,'VERSION'),'utf8').trim());
   if(process.argv.includes('--worker-probe')){
    console.log(JSON.stringify(await js(`(async()=>{const probe=(code,module=true)=>new Promise(resolve=>{const url=URL.createObjectURL(new Blob([code],{type:'text/javascript'})),w=new Worker(url,module?{type:'module'}:undefined);let timer;const finish=value=>{clearTimeout(timer);w.terminate();URL.revokeObjectURL(url);resolve(value);};w.onmessage=e=>finish(e.data);w.onerror=e=>finish({error:e.message,filename:e.filename?.slice(0,100),line:e.lineno});timer=setTimeout(()=>finish('timeout'),3000);});return {simple:await probe("self.postMessage('ready')"),classic:await probe("self.postMessage('classic ready')",false),vendor:await probe('import '+JSON.stringify(globalThis.wspDemoMapWorker)+';self.postMessage({loaded:true,worker:!!self.worker})')};})()`)));
    continue;
   }
   const onlyScenario=process.argv.find(x=>x.startsWith('--scenario='))?.slice(11);
   for(const scenario of onlyScenario?[onlyScenario]:width===768?['multiple']:['none','local','multiple','regional','upcoming','limited','history']){
    await js(`window.warningDemo.select(${JSON.stringify(scenario)})`);
    await retry(()=>js(`!!${root}.querySelector('[data-dwd-messages]')`));
    await js(`(()=>{const b=${root}.querySelector('[data-dwd-messages]');if(b.getAttribute('aria-expanded')==='true')b.click();})()`);
    const normal=await js(`(()=>{const r=${root},b=r.querySelector('[data-dwd-messages]');return {tone:b.dataset.warningTone,label:b.innerText,header:r.querySelector('.wsp-warn-top')!==null,overflow:document.documentElement.scrollWidth-innerWidth};})()`);
    assert.equal(normal.header,false,JSON.stringify(normal));
    const expected=({local:1,multiple:3,regional:1})[scenario]||0;
    if(expected)assert.match(normal.label,new RegExp(expected+' Warnung'));
    else assert.equal(normal.tone,'normal',JSON.stringify({scenario,normal}));
    await screenshot(`${width}-${scenario}-normal`);
    assert.ok(normal.overflow<=3,JSON.stringify(normal));
    await js(`${root}.querySelector('[data-dwd-messages]').click()`);
    assert.equal(await js(`${root}.querySelectorAll('[data-warning-id]').length`),expected);
    assert.equal(await js(`${root}.querySelector('[data-dwd-messages]').getAttribute('aria-expanded')`),'true');
    await js(`${card}._paintDwdOverview()`);
    assert.equal(await js(`${root}.querySelector('[data-dwd-messages]').getAttribute('aria-expanded')`),'true');
    assert.ok(await js(`!!${root}.querySelector('.dwd-current-link')`));
    await screenshot(`${width}-${scenario}-expanded`);
    if(expected){
     const label=await js(`${root}.querySelector('[data-warning-id] strong').textContent`);
     await js(`${root}.querySelector('[data-warning-id]').click()`);
     await retry(()=>js(`${root}.querySelector('[data-wc-detail]')?.textContent.includes(${JSON.stringify(label)})`));
    }else await js('window.warningDemo.open()');
    await retry(()=>js(`${root}.querySelector('.menu')?.dataset.aieDialog==='warning-center'&&!!${root}.querySelector('.wc')`));
    await retry(()=>js(`${root}.querySelector('[data-wc-refresh]')?.disabled===false`));
    if(scenario==='history')await js(`(()=>{const f=${root}.querySelector('[data-wc-filter="period"]');f.value='history';f.dispatchEvent(new Event('change',{bubbles:true}));})()`);
    try{await retry(()=>js(`${root}.querySelector('[data-wc-map]').dataset.mapState==='ready'`));}catch(e){throw Error(scenario+' '+JSON.stringify(await js(`(()=>{const slot=${root}.querySelector('[data-wc-map]');return {state:slot?.dataset.mapState,text:slot?.textContent?.slice(0,120),open:${root}.querySelector('.menu')?.open,controller:!!${card}._warningCenter}})()`))+' '+e.message);}
    const state=await js(`(()=>{const r=${root},wc=r.querySelector('.wc'),dialog=r.querySelector('.menubox'),imgs=[...wc.querySelectorAll('img')].filter(i=>i.getBoundingClientRect().width>0);return {list:wc.querySelectorAll('[data-wc-id]').length,text:wc.querySelector('[data-wc-status]').textContent,width:dialog.getBoundingClientRect().width,overflow:wc.scrollWidth-wc.clientWidth,graphics:imgs.map(i=>({src:i.getAttribute('src').slice(0,100),factor:i.naturalWidth/i.getBoundingClientRect().width,loaded:i.complete&&i.naturalWidth>0}))};})()`);
    await screenshot(`${width}-${scenario}-center`);
    if(state.overflow>1)state.overflowElements=await js(`(()=>{const wc=${root}.querySelector('.wc'),b=wc.getBoundingClientRect();return [...wc.querySelectorAll('*')].map(e=>({tag:e.tagName,cls:e.className,w:e.getBoundingClientRect().width,right:e.getBoundingClientRect().right-b.right})).filter(e=>e.right>1).slice(0,12)})()`);
    assert.ok(state.overflow<=1,JSON.stringify(state));assert.ok(state.width<=width+1,JSON.stringify(state));
    if(scenario==='multiple'){
     const rect=await js(`(()=>{const b=${root}.querySelector('.maplibregl-canvas').getBoundingClientRect();return {x:b.left+b.width/2,y:b.top+b.height/2}})()`);
     await send('Input.dispatchMouseEvent',{type:'mousePressed',x:rect.x,y:rect.y,button:'left',clickCount:1});await send('Input.dispatchMouseEvent',{type:'mouseReleased',x:rect.x,y:rect.y,button:'left',clickCount:1});
     await retry(()=>js(`${root}.querySelectorAll('[data-wc-overlap] [data-wc-id]').length>=2`));
     await js(`window.qaWarningCanvas=${root}.querySelector('.maplibregl-canvas');for(let i=0;i<20;i++)${card}.hass={...${card}._rawHass,states:{...${card}._rawHass.states}}`);
     assert.equal(await js(`window.qaWarningCanvas===${root}.querySelector('.maplibregl-canvas')`),true);
    }
    if(['local','multiple','regional','upcoming','history'].includes(scenario)){
     await js(`${root}.querySelector('[data-wc-id]').click()`);
     await retry(()=>js(`!!${root}.querySelector('.wc-original')`));
     const detail=await js(`${root}.querySelector('.wc-detail').textContent`);assert.match(detail,/SIMULIERT/);assert.match(detail,/Quelle: Deutscher Wetterdienst/);
     await js(`${root}.querySelector('[data-wc-highlight]')?.click()`);
    }
    await screenshot(`${width}-${scenario}-detail`);checks.push({width,height,scenario,normal,center:state});
    await js(`${card}._closeMenu()`);
   }
  }
  assert.deepEqual(errors,[]);assert.equal(manifestSHA(),testedManifest,'Runtime changed during browser QA');const result={source:'actual installed ESM / simulated HA',version:fs.readFileSync(path.join(repo,'VERSION'),'utf8').trim(),runtime_manifest_sha256:testedManifest,browser:await send('Browser.getVersion'),portable:!!portable,basemap:'offline QA background, actual MapLibre warning vectors',checks,errors};
  fs.writeFileSync(path.join(out,portable?'standalone-results.json':`browser-results-${onlyWidth||'all'}-${process.argv.find(x=>x.startsWith('--scenario='))?.slice(11)||'all'}.json`),JSON.stringify(result,null,2));console.log(JSON.stringify({checks:checks.length,errors,portable:!!portable}));
 }finally{socket?.close();edge.kill();site.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
