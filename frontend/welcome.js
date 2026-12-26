/* WSP-WELCOME-001 · Christian Köhler, ursprünglicher Schöpfer und Projektgründer.
   Additional introduction only; no setup, routing, provider I/O or About changes. */
import {proState} from './pro-mode.js?v=3.8.62';
import {routerCapabilityState,routerDiscoveryPending} from './pro-diagnostics.js?v=3.8.62';
import {CONFIG_ENTITY} from './configuration-model.js?v=3.0.11';

export const WELCOME_KEY='wsp.welcome.v3.8.seen';
export const WEATHERROUTER_PROJECT='https://thedaimos.github.io/weather-router-pub/';
export const WEATHERROUTER_REPOSITORY='https://github.com/TheDaimos/weather-router-pub';
export function createWelcomeCoordinator(storage){
 let acknowledged=false,attempted=false,owner=null;
 return {
  seen(){if(acknowledged)return true;try{return storage()?.getItem(WELCOME_KEY)==='1';}catch{return false;}},
  pending(){return !attempted&&!this.seen();},
  claim(card){if(this.seen()||attempted||owner?.isConnected)return false;attempted=true;owner=card;return true;},
  acknowledge(){acknowledged=true;attempted=true;try{storage()?.setItem(WELCOME_KEY,'1');}catch{}},
  release(card){if(owner===card)owner=null;}
 };
}
const key=Symbol.for('wsp.welcome.v3.8.coordinator');
const coordinator=globalThis[key]??=createWelcomeCoordinator(()=>globalThis.localStorage);
const sessions=new WeakMap();
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function welcomeStatus(router,pro,components){
 if(router.checking||['checking','not_checked'].includes(router.status))return 'checking';
 if(router.status==='ready'&&pro.active&&pro.reason==='ready')return 'active';
 if(['not_installed','not_detected'].includes(router.status)&&!components?.includes('weather_router'))return 'absent';
 return 'unavailable';
}
const copy={
 active:['PRO-Modus aktiviert','WeatherRouter wurde erkannt. Deine erweiterten Ansichten sind verfügbar.','Weather Station PRO entdecken'],
 absent:['Erweitere deine Wetterstation','Installiere WeatherRouter, um die PRO-Funktionen freizuschalten. Deine Wetterstation funktioniert auch weiterhin vollständig ohne WeatherRouter.','Weather Station starten'],
 checking:['WeatherRouter wird geprüft.','Du kannst deine Wetterstation bereits starten.','Weather Station starten'],
 unavailable:['WeatherRouter ist derzeit nicht verfügbar.','Deine Wetterstation bleibt weiterhin nutzbar.','Weather Station starten']
};
export const WELCOME_FEATURES=[
 ['weather','Regionale Wetterlage','Erweiterte Wetterdaten und DWD-Messstationen.'],
 ['aie-04-wolke-tropfen','Niederschlagsradar','Regengebiete und Niederschlagsentwicklung im Überblick.'],
 ['aie-03-schnee-glaettewarnung','Amtliche Wetterwarnungen','Standortbezogene und regionale Warnungen mit ausführlichem Warnungscenter.'],
 ['aie-03-nebel-strassenverkehr','Straßenwetter & Glätte','Regionale Messwerte, modellierte Straßenverhältnisse und meteorologische Gefahreneinschätzungen.']
];
export function welcomeSetupReady(c){
 const h=c._rawHass||c._hass,n=h?.states?.[CONFIG_ENTITY]?.attributes;
 if(!h||!c._config||c.isConnected===false||c._ccNativeWizard)return false;
 if(n?.backend==='native')return n.setup?.ready===true&&n.setup?.complete===true;
 if(h.config?.components?.includes('weather_station_premium'))return false;
 return !!c._config; // existing YAML-only installation; never start configuration.
}
function session(c,asset,settings){
 let s=sessions.get(c);if(!s){s={asset,settings,root:c.shadowRoot,dialog:null,queued:false};sessions.set(c,s);
  s.closed=()=>welcomeMaybe(c,s.asset,s.settings);s.root.addEventListener('close',s.closed,true);
 }s.asset=asset;s.settings=settings;return s;
}
export function welcomeMaybe(c,asset,settings){
 if(!c.shadowRoot)return;const s=session(c,asset,settings);welcomePaint(c);
 if(s.queued||!coordinator.pending())return;s.queued=true;
 queueMicrotask(()=>{s.queued=false;if(!welcomeSetupReady(c)||c.shadowRoot.querySelector('dialog[open]'))return;
  if(coordinator.claim(c))openWelcome(c,asset,settings,{automatic:true});
 });
}
export function welcomePaint(c){
 const s=sessions.get(c);if(!s?.dialog?.open)return;
 const h=c._rawHass||c._hass,status=welcomeStatus({...routerCapabilityState(c),checking:routerDiscoveryPending(c)},proState(c),h?.config?.components);
 if(s.status===status)return;s.status=status;
 const [title,text,action]=copy[status],d=s.dialog;
 d.querySelector('[data-welcome-status]').dataset.status=status;
 d.querySelector('[data-welcome-status-title]').textContent=title;
 d.querySelector('[data-welcome-status-text]').textContent=text;
 d.querySelector('[data-welcome-action=start]').textContent=action;
}
function weatherRouterIntroduction(){
 return '<section class="welcome-router"><h3>Entdecke WeatherRouter</h3><p>WeatherRouter bündelt regionale Wetterdaten in Home Assistant und ergänzt deine eigenen Sensoren – für Radar, amtliche Warnungen und weitere PRO-Ansichten.</p><p class="welcome-router-optional">WeatherRouter ist eine vollständig optionale, separate Home-Assistant-Integration. Deine Wetterstation funktioniert weiterhin auch ohne WeatherRouter.</p><a class="welcome-router-link" href="'+WEATHERROUTER_PROJECT+'" target="_blank" rel="noopener noreferrer" aria-label="WeatherRouter-Projektseite öffnen (neuer Tab)">WeatherRouter kennenlernen</a><label class="welcome-repository"><span>Repository-URL für HACS / Marketplace</span><input data-welcome-repository readonly spellcheck="false" autocomplete="off" autocapitalize="none" value="'+WEATHERROUTER_REPOSITORY+'"></label><button type="button" class="welcome-copy" data-welcome-copy>Repository-URL kopieren</button><p class="welcome-copy-status" data-welcome-copy-status role="status" aria-live="polite"></p></section>';
}
async function copyWelcomeRepository(d){
 const status=d.querySelector('[data-welcome-copy-status]');status.textContent='';
 try{
  if(!globalThis.navigator?.clipboard?.writeText)throw new Error('clipboard_unavailable');
  await navigator.clipboard.writeText(WEATHERROUTER_REPOSITORY);
  if(d.isConnected)status.textContent='Repository-URL kopiert.';
 }catch{
  if(!d.isConnected)return;
  const input=d.querySelector('[data-welcome-repository]');input.focus({preventScroll:true});input.select();
  status.textContent='URL ist markiert. Du kannst sie über das Kopiermenü deines Geräts kopieren.';
 }
}
export function openWelcome(c,asset,settings,{automatic=false}={}){
 if(!c.shadowRoot||c.isConnected===false)return;
 if(automatic&&!welcomeSetupReady(c))return;
 const s=session(c,asset,settings);if(s.dialog?.open)return;
 const menu=c.shadowRoot.querySelector('.menu');
 if(!automatic&&menu?.open){if(menu.dataset.aieDialog!=='settings')return;menu.close();menu.hidden=true;}
 if(automatic&&c.shadowRoot.querySelector('dialog[open]'))return;
 s.automatic=automatic;s.previousFocus=c.shadowRoot.activeElement;s.status=null;
 s.dialog?.remove();const d=document.createElement('dialog');s.dialog=d;d.className='wsp-welcome';d.setAttribute('aria-labelledby','wsp-welcome-title');
 d.innerHTML='<style>'+welcomeCSS+'</style><header><h2 id="wsp-welcome-title">Willkommen in Version 3.8</h2><button class="welcome-close" data-welcome-action="close" aria-label="Schließen"><img src="'+esc(asset('close-premium'))+'" alt=""></button></header><div class="welcome-scroll"><div class="welcome-brand"><img class="welcome-logo" src="'+esc(asset('wsp-brand-lockup'))+'" alt="Weather Station Premium"><img class="welcome-pro" src="'+esc(asset('wsp-pro-stamp'))+'" alt="PRO"><div class="welcome-powered">powered by · <span>WeatherRouter</span></div></div><p class="welcome-optional">Die optionale PRO-Erweiterung mit WeatherRouter</p><p class="welcome-intro">Deine Wetterstation kann jetzt noch mehr. Entdecke die regionale Wetterlage weit über deine eigenen Sensoren hinaus.</p><div class="welcome-features">'+WELCOME_FEATURES.map(([art,title,text])=>'<section><img src="'+esc(asset(art))+'" alt=""><div><h3>'+esc(title)+'</h3><p>'+esc(text)+'</p></div></section>').join('')+'</div>'+weatherRouterIntroduction()+'<section class="welcome-status" data-welcome-status role="status" aria-live="polite"><h3 data-welcome-status-title></h3><p data-welcome-status-text></p></section></div><footer>'+(automatic?'':'<button class="welcome-back" data-welcome-action="back"><img src="'+esc(asset('system-chevron-silver'))+'" alt="">Zurück</button>')+'<button class="welcome-start" data-welcome-action="start">Weather Station starten</button></footer>';
 d.addEventListener('click',e=>{const b=e.target.closest('[data-welcome-action],[data-welcome-copy]');if(!b)return;e.stopPropagation();if(b.hasAttribute('data-welcome-copy')){void copyWelcomeRepository(d);return;}dismissWelcome(c,{back:!s.automatic&&b.dataset.welcomeAction!=='start'});});
 d.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();dismissWelcome(c,{back:!s.automatic});}});
 d.addEventListener('cancel',e=>{e.preventDefault();dismissWelcome(c,{back:!s.automatic});});
 c.shadowRoot.append(d);d.showModal();welcomePaint(c);d.querySelector('.welcome-close').focus({preventScroll:true});
}
export function dismissWelcome(c,{back=false}={}){
 const s=sessions.get(c);if(!s?.dialog?.open)return;
 coordinator.acknowledge();coordinator.release(c);s.dialog.close();s.dialog.remove();s.dialog=null;
 if(back&&!s.automatic)s.settings?.();else if(s.previousFocus?.isConnected)s.previousFocus.focus({preventScroll:true});
}
export function welcomeDispose(c){const s=sessions.get(c);if(!s)return;s.root.removeEventListener('close',s.closed,true);s.dialog?.close();s.dialog?.remove();coordinator.release(c);sessions.delete(c);}

export const welcomeCSS=`
.wsp-welcome{box-sizing:border-box;width:min(760px,calc(100vw - 20px));max-width:calc(100vw - 20px);max-height:calc(100dvh - env(safe-area-inset-top,0px) - env(safe-area-inset-bottom,0px) - 20px);padding:0;margin:auto;border:3px solid transparent;border-radius:20px;background:linear-gradient(145deg,#283a4b,#101923 75%) padding-box,linear-gradient(130deg,#dbe4eb,#555e66 18%,#252b33 38%,#e0e5e8 51%,#59616b 72%,#c0c8d0) border-box;box-shadow:0 12px 45px #0009;color:#e3eaf0;font:400 14px/1.45 system-ui;overflow:hidden}
.wsp-welcome[open]{display:flex;flex-direction:column}.wsp-welcome::backdrop{background:#020811b8}.wsp-welcome header{display:flex;flex-flow:row nowrap;margin:0;align-items:center;justify-content:space-between;gap:12px;padding:12px 14px;border-bottom:1px solid #afbac655;background:#24313f;flex:none}.wsp-welcome h2{flex:1;min-width:0;margin:0;color:#f0e2c6;font:700 clamp(20px,4vw,27px)/1.2 Georgia,serif;text-shadow:0 2px 3px #0008}.wsp-welcome button{cursor:pointer;font:600 14px/1.35 system-ui;color:#e8cd93;min-height:44px;box-sizing:border-box}.wsp-welcome .welcome-close{background:transparent;border:0;padding:4px;width:44px;flex:none;display:grid;place-items:center}.welcome-close img{width:34px;height:34px;object-fit:contain}.welcome-scroll{min-height:0;overflow:auto;overscroll-behavior:contain;padding:16px 20px}.welcome-brand{position:relative;width:min(260px,100%);margin:0 auto}.welcome-logo{display:block;width:88%;height:auto}.welcome-pro{position:absolute;width:22%;max-width:56px;height:auto;right:0;top:3%}.welcome-powered{width:88%;text-align:center;font:italic 14px/1.4 Georgia,serif;color:#ced5df}.welcome-powered span{color:#e5ca95;font-style:normal}.welcome-optional{text-align:center;color:#b9c9d5;font-size:12px;margin:6px 0 16px}.welcome-intro{margin:0 0 15px;line-height:1.55}.welcome-features{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px 20px}.welcome-features section{display:flex;align-items:flex-start;gap:12px;min-width:0}.welcome-features img{width:48px;height:48px;object-fit:contain;flex:none}.wsp-welcome h3{margin:0 0 4px;color:#e8cd93;font:650 15px/1.3 system-ui}.welcome-features p,.welcome-status p{margin:0;color:#c4d2df}.welcome-status{margin-top:20px;padding:14px 0 2px;border-top:1px solid #b2945955}.welcome-status[data-status=active] h3{color:#a7d6a5}.wsp-welcome footer{display:flex;gap:12px;align-items:center;justify-content:flex-end;flex:none;padding:12px 16px;background:#142331;border-top:1px solid #b2945955}.welcome-start,.welcome-copy{border:1px solid #c8a267;border-radius:8px;padding:10px 18px;background:linear-gradient(180deg,#31516b,#12283a);box-shadow:inset 0 1px #ffffff18}.welcome-back{display:flex;align-items:center;gap:7px;border:0;background:none;padding:5px 8px;margin-right:auto}.welcome-back img{width:18px;height:18px;object-fit:contain}.wsp-welcome button:focus-visible{outline:2px solid #e8cd93;outline-offset:2px}.welcome-scroll,.welcome-features div{overflow-wrap:anywhere}
.welcome-router{margin-top:20px;padding-top:16px;border-top:1px solid #b2945955}.welcome-router p{margin:8px 0;color:#c4d2df}.welcome-router .welcome-router-optional{color:#b9c9d5;font-size:13px}.welcome-router-link{display:inline-flex;align-items:center;min-height:44px;color:#e8cd93;font-weight:600;text-decoration:underline;text-underline-offset:3px}.welcome-repository{display:grid;gap:6px;margin:6px 0 10px;font-size:12px;color:#c4d2df}.welcome-repository input{box-sizing:border-box;min-width:0;width:100%;max-width:100%;min-height:44px;padding:8px;background:#0c1826;color:#e6edf4;border:1px solid #b2945980;border-radius:6px;font:12px/1.5 ui-monospace,monospace}.welcome-router .welcome-copy-status{min-height:1.5em;margin:6px 0 0;font-size:12px}.wsp-welcome a:focus-visible,.welcome-repository input:focus-visible{outline:2px solid #e8cd93;outline-offset:2px}
@media(max-width:599px){.welcome-features{grid-template-columns:minmax(0,1fr);gap:13px}.welcome-scroll{padding:12px 14px}.welcome-brand{width:220px;max-width:100%}.welcome-features img{width:42px;height:42px}.welcome-optional{margin-bottom:12px}.wsp-welcome footer{padding:10px 12px;gap:6px}.welcome-start{padding:9px 10px;flex:1}.wsp-welcome h3{font-size:14px}}
@media(max-height:550px){.welcome-brand{width:180px}.welcome-scroll{padding-block:10px}.welcome-optional{margin-bottom:8px}.welcome-status{margin-top:12px}.wsp-welcome header{padding-block:6px}.wsp-welcome footer{padding-block:7px}}
`;
