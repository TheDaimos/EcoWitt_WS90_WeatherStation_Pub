/* Targeted installed-ESM / portable-artifact browser test, synthetic HA only. */
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const repo=path.resolve(__dirname,'..'),out=process.env.WSP_WARNING_QA||'C:/Git/Work/Artifacts/WSP-3.8.64-Map-Footer';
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
  const portable=process.argv.find(x=>x.startsWith('--file='))?.slice(7),width=Number(process.argv.find(x=>x.startsWith('--width='))?.slice(8)||390),checks=[];
  await send('Page.addScriptToEvaluateOnNewDocument',{source:"localStorage.setItem('wsp.welcome.v3.8.seen','1');globalThis.__WSP_MAP_STYLE_OVERRIDE__={version:8,sources:{},layers:[{id:'qa-background',type:'background',paint:{'background-color':'#172b3b'}}]};"});
  await send('Emulation.setDeviceMetricsOverride',{width,height:900,deviceScaleFactor:1,mobile:false});
  await send('Page.navigate',{url:portable?'file:///'+portable.replaceAll('\\','/'):'http://127.0.0.1:'+site.address().port+'/frontend/preview-warnings.html'});await retry(()=>js('!!window.warningDemo'));
  const card='window.warningDemo.card',root=card+'.shadowRoot';
  assert.equal(await js(`${card}.frontendVersion`),fs.readFileSync(path.join(repo,'VERSION'),'utf8').trim());
  const picture=async name=>{const r=await send('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join(out,(portable?'portable-':'native-')+width+'-'+name+'.png'),Buffer.from(r.data,'base64'));};
  await js(`${card}._openViewMenu()`);
  const menu=await js(`(()=>{const b=${root}.querySelector('.menu [data-open-dwd-warnings]'),t=b.children[1],r=t.getBoundingClientRect();return {children:b.children.length,first:b.firstElementChild.tagName,labelWidth:r.width,buttonHeight:b.getBoundingClientRect().height,overflow:b.scrollWidth-b.clientWidth,text:t.textContent}})()`);
  assert.equal(menu.children,3);assert.equal(menu.first,'HA-ICON');assert.ok(menu.labelWidth>=150&&menu.buttonHeight<150&&menu.overflow<=1,JSON.stringify(menu));
  await js(`${root}.querySelector('.menu [data-open-dwd-warnings]').scrollIntoView({block:'center'})`);await picture('menu');
  await js(`${root}.querySelector('.menu [data-open-dwd-warnings]').click()`);await retry(()=>js(`${root}.querySelector('[data-wc-map]')?.dataset.mapState==='ready'`));
  const mpath=portable?'wsp/dwd-map.js':'/frontend/dwd-map.js?v=3.8.62';
  await js(`(async()=>{window.qaMapModule=await import('${mpath}');window.qaMap=await window.qaMapModule.mountDwdMap(${card},${root}.querySelector('[data-wc-map]'),{});window.qaCanvas=${root}.querySelector('.maplibregl-canvas');window.qaCredits=${root}.querySelector('.dwd-map-credits');})()`);
  const creditState=()=>js(`(()=>{const r=${root},c=r.querySelector('.dwd-map-credits'),slot=r.querySelector('[data-wc-map]'),b=slot.getBoundingClientRect(),a=c.getBoundingClientRect();return {text:c.innerText,links:[...c.querySelectorAll('a')].filter(a=>a.getBoundingClientRect().height>0).map(a=>a.href),below:a.top>=b.bottom,inside:slot.contains(c),mapControls:slot.querySelectorAll('.maplibregl-ctrl-attrib').length,creditCount:r.querySelectorAll('.dwd-map-credits').length,overflow:c.scrollWidth-c.clientWidth,summaryDisplay:getComputedStyle(c.querySelector('summary')).display,canvasSame:window.qaCanvas===r.querySelector('.maplibregl-canvas'),creditsSame:window.qaCredits===c}})()`);
  const dialog=await js(`(()=>{const d=${root}.querySelector('.menu'),b=d.querySelector('.menubox').getBoundingClientRect();return {overflow:d.scrollWidth-d.clientWidth,boxRight:b.right,viewport:innerWidth}})()`);assert.ok(dialog.overflow<=1&&dialog.boxRight<=dialog.viewport,JSON.stringify(dialog));
  let credits=await creditState();assert.ok(credits.below&&!credits.inside&&credits.mapControls===0&&credits.creditCount===1&&credits.overflow<=1,JSON.stringify(credits));assert.equal(credits.summaryDisplay,'none');checks.push({stage:'fallback',...credits});
  const attr='<a href="https://openfreemap.org">OpenFreeMap</a> © <a href="https://www.openmaptiles.org/">OpenMapTiles</a> Data from <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';
  await js(`(()=>{for(const id of ['qa-a','qa-b']){window.qaMap.addSource(id,{type:'geojson',attribution:${JSON.stringify(attr)},data:{type:'FeatureCollection',features:[]}});window.qaMap.addLayer({id,type:'circle',source:id});}})()`);
  await retry(()=>js(`${root}.querySelector('.maplibregl-ctrl-attrib-inner').textContent.includes('OpenFreeMap')`));
  await retry(()=>js(`${root}.querySelector('.dwd-map-credits>span').hidden`));
  credits=await creditState();for(const name of ['OpenFreeMap','OpenMapTiles','OpenStreetMap'])assert.equal((credits.text.match(new RegExp(name,'g'))||[]).length,1,JSON.stringify(credits));assert.equal(credits.links.length,3);checks.push({stage:'source-deduplicated',...credits});
  await js(`window.qaMap.addSource('qa-extra',{type:'geojson',attribution:'© QA additional source',data:{type:'FeatureCollection',features:[]}});window.qaMap.addLayer({id:'qa-extra',type:'circle',source:'qa-extra'});void 0`);
  await retry(()=>js(`${root}.querySelector('.dwd-map-credits').textContent.includes('QA additional source')`));
  await js(`window.qaMap.removeLayer('qa-extra');window.qaMap.removeSource('qa-extra');void 0`);await retry(()=>js(`!${root}.querySelector('.dwd-map-credits').textContent.includes('QA additional source')`));
  await js(`window.qaMap.setStyle(globalThis.__WSP_MAP_STYLE_OVERRIDE__);void 0`);await retry(()=>js(`!${root}.querySelector('.dwd-map-credits>span').hidden`));
  await js(`window.qaMap.setZoom(window.qaMap.getZoom()+.25);for(let i=0;i<20;i++)${card}.hass={...${card}._rawHass,states:{...${card}._rawHass.states}};void 0`);
  credits=await creditState();assert.ok(credits.canvasSame&&credits.creditsSame&&credits.below&&credits.creditCount===1);checks.push({stage:'style-zoom-update',...credits});
  await js(`${root}.querySelector('[data-wc-map]').scrollIntoView({block:'center'})`);await picture('credits-below-map');
  await js(`${card}._closeMenu()`);assert.equal(await js(`${root}.querySelectorAll('.dwd-map-credits').length`),0);
  await js('window.warningDemo.open()');await retry(()=>js(`${root}.querySelector('[data-wc-map]')?.dataset.mapState==='ready'`));assert.equal(await js(`${root}.querySelectorAll('.dwd-map-credits').length`),1);await js(`${card}._closeMenu()`);
  // Shared map used by the regional specialist view receives the same footer.
  await js(`${card}._openViewMenu();${root}.querySelector('[data-fachkarte=region]').click()`);await retry(()=>js(`!!${root}.querySelector('.dwd-map-credits')`));
  assert.equal(await js(`${root}.querySelector('.dwd-map-slot').contains(${root}.querySelector('.dwd-map-credits'))`),false);
  await picture('regional-map');await js(`${card}._closeMenu()`);
  assert.deepEqual(errors,[]);assert.equal(manifestSHA(),testedManifest);const result={source:'Actual installed ESM / actual portable artifact, synthetic HA and offline base map; no real DWD/device acceptance',version:fs.readFileSync(path.join(repo,'VERSION'),'utf8').trim(),width,portable:!!portable,runtime_manifest_sha256:testedManifest,menu,dialog,checks,lifecycle_cleanup:true,regional_shared_footer:true,errors};
  fs.writeFileSync(path.join(out,(portable?'portable':'native')+'-'+width+'.json'),JSON.stringify(result,null,2));console.log(JSON.stringify({width,portable:!!portable,checks:checks.length,errors}));
 }finally{socket?.close();edge.kill();site.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
