import {cachedFloodResponse} from './fachkarten.js?v=3.8.62';
/* Weather Station Premium · Christian Köhler. Read-only WR warning center.
   Same warning session as instruments/diagnostics; originals/history live in WR. */
import {dwdWarningSnapshot,dwdWarningLabel,updateDwdWarnings,updateOptionalRouter,locationContext,routerCapabilityState,applyWarningCatalogue,warningCatalogue,paintDwdWarnings} from './pro-diagnostics.js?v=3.8.62';
import {warningPeriod,officialLevel,levelLabel} from './warning-assessment.js?v=3.8.62';
import {proSettings} from './configuration-model.js?v=3.0.11';
import {mountDwdMap,updateDwdMap,destroyDwdMap} from './dwd-map.js?v=3.8.62';
import {warningHazard,floodWarnings} from './hazards.js?v=3.8.62';

const sessions=new WeakMap(),esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const date=x=>x?new Date(x).toLocaleString('de-DE',{dateStyle:'short',timeStyle:'short'}):'Nicht angegeben';
const periods={active:'Aktiv',upcoming:'Angekündigt',expired:'Abgelaufen',cancelled:'Aufgehoben',historical:'Früherer Bestand',superseded:'Ersetzt',unknown:'Gültigkeit offen'};
const relevance={local:'Eigener Bezugsstandort',regional:'Umgebung',outside:'Außerhalb des Beobachtungsraums',unresolved:'Zuordnung offen'};
export {HAZARD_ART as WARNING_ART} from './warning-artwork.js?v=3.8.62';
import {hazardArtwork} from './warning-artwork.js?v=3.8.62';
export const warningArtwork=w=>hazardArtwork(warningHazard(w));
export function normalizeCenter(raw,now=Date.now()){
 if(raw?.schema!=='weather_router.consumer.warning_center.v1'||raw.contract_version!==1||raw.provider_id!=='dwd'||raw.status!=='available'||!Array.isArray(raw.events)||!Array.isArray(raw.history))throw new Error('contract_mismatch');
 const convert=(e,historical=false)=>{
  if(typeof e?.id!=='string'||e.status!=='actual'||!['alert','update'].includes(e.message_type)||typeof e.headline!=='string'||e.source_semantics!=='warning_authority')return null;
  const x={...e,level:officialLevel(e),from:e.onset||e.effective,until:e.expires||e.ends,sender:e.sender_name,area:e.area_desc};
  x.period=warningPeriod(x,now);if(historical&&['active','upcoming','unknown'].includes(x.period))x.period='historical';return x;
 };
 return {...raw,items:raw.events.map(e=>convert(e)).filter(Boolean),history:raw.history.map(e=>convert(e,true)).filter(Boolean)};
}
export function centerItems(data,w,filters,now=Date.now()){
 const all=data?[...data.items,...data.history]:(w.items||[]);
 return all.map(x=>({...x,period:warningPeriod(x,now)})).filter(x=>
  (filters.scope==='all'?x.relevance!=='outside':x.relevance===filters.scope)&&
  (filters.period==='all'||filters.period==='current'&&['active','upcoming'].includes(x.period)||filters.period==='history'&&!['active','upcoming','unknown'].includes(x.period)||x.period===filters.period)&&
  (filters.level==='all'||String(x.level)===filters.level)&&
  (filters.event==='all'||x.event===filters.event));
}
export function warningCenterMenu(c){
 const installed=(c._rawHass||c._hass)?.config?.components?.includes('weather_router');
 return installed||routerCapabilityState(c).status==='ready'?'<button class="choice view-choice" data-open-dwd-warnings><ha-icon icon="mdi:alert-outline"></ha-icon><span>Amtliche Wetterwarnungen<small>Warnungscenter · Standort, Umgebung & Verlauf</small></span><span>›</span></button>':'';
}

export function openWarningCenter(c,asset,{hazard=null,warningId=null}={}){
 c._warningCenter?.destroy?.();destroyDwdMap(c);
 const m=c.shadowRoot.querySelector('.menu');if(!m)return;
 const s=sessions.get(c)||{filters:{scope:'all',period:'current',level:'all',event:'all'},data:null,attempt:0,selected:null};sessions.set(c,s);
 s.listKey=null;s.requestedHazard=hazard;s.requestedId=warningId;if(warningId){s.filters={scope:'all',period:'current',level:'all',event:'all'};s.selected=null;}s.asset=asset;s.menu=m;s.c=c;s.destroyed=false;s.busy=false;s.map=null;s.mounting=false;s.mapKey=null;s.epoch=(s.epoch||0)+1;
 m.dataset.aieDialog='warning-center';delete m.dataset.fachkarte;delete m.dataset.diagnosticDialog;delete m.dataset.rainDialog;delete m.dataset.instrumentDialog;
 m.hidden=false;m.setAttribute('aria-label','Amtliche Wetterwarnungen');
 m.querySelector('.menubox').innerHTML='<style>'+warningCenterCSS+'</style><div class="menutitle"><span>Amtliche Wetterwarnungen</span><button data-close-menu aria-label="Schließen"><img class="premium-close-icon" src="'+esc(asset('close-premium'))+'" alt=""></button></div><main class="wc"><div class="wc-heading"><div><span class="wc-kicker">Warnungscenter · Amtliche Quellen</span><h2>Dein Bezugsstandort</h2><p data-wc-status role="status" aria-live="polite"></p><small data-wc-time></small></div><button data-wc-refresh title="Gespeicherten Warnbestand aktualisieren">Aktualisieren</button></div><div class="wc-summary" data-wc-summary></div><details class="wc-filters"><summary data-wc-filter-label>Filter</summary><div>'+[['scope','Gebiet',[['all','Standort & Umgebung'],['local','Eigener Standort'],['regional','Umgebung'],['outside','Weiter entfernte Gebiete'],['unresolved','Zuordnung offen']]],['period','Zeitraum',[['current','Aktiv & angekündigt'],['active','Aktiv'],['upcoming','Angekündigt'],['history','Historisch'],['all','Alle gespeicherten Meldungen']]],['level','Warnstufe',[['all','Alle Stufen'],['1','Stufe 1'],['2','Stufe 2'],['3','Stufe 3'],['4','Stufe 4']]],['event','Ereignis',[['all','Alle Ereignisse']]]].map(([key,title,values])=>'<label>'+title+'<select data-wc-filter="'+key+'">'+values.map(([value,text])=>'<option value="'+value+'">'+text+'</option>').join('')+'</select></label>').join('')+'</div></details><div class="wc-layout"><section class="wc-map-column"><div class="dwd-map-slot wc-map" data-wc-map>Karte wird vorbereitet …</div><small>Quelle: Deutscher Wetterdienst · Amtliche Warnflächen bleiben scharf begrenzt.</small><div data-wc-overlap></div><div data-wc-detail></div></section><section class="wc-list-column"><h3 data-wc-list-title>Warnmeldungen</h3><div data-wc-list></div><p data-wc-history></p></section></div><details class="wc-diagnostics"><summary><img src="'+esc(asset('info'))+'" alt="">Quellenstatus & Zuordnung</summary><div data-wc-diagnostics></div></details><footer>Quelle: Deutscher Wetterdienst · Darstellung über WeatherRouter<br>Datenbasis: Deutscher Wetterdienst, eigene Bearbeitung (Zuordnung und Entfernung).<br>Eigene Messungen und Gefahrenbewertungen stehen getrennt in den Wetteransichten.</footer></main>';
 const root=m.querySelector('.wc');s.root=root;
 root.addEventListener('change',e=>{const key=e.target.dataset.wcFilter;if(key){s.filters[key]=e.target.value;paint(s);}});
 root.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.hasAttribute('data-wc-refresh')){e.stopPropagation();void refresh(s,true);}
  if(b.dataset.wcId){e.stopPropagation();s.selected=b.dataset.wcId;paint(s);root.querySelector('[data-wc-detail]')?.scrollIntoView({block:'nearest',behavior:'smooth'});}
  if(b.hasAttribute('data-wc-highlight')){e.stopPropagation();const item=allItems(s).find(x=>x.id===s.selected);if(item?.geometry){s.map?.fitBounds(bounds(item.geometry),{padding:30,maxZoom:10});s.highlight=s.selected;paintMap(s);}}
 });
 for(const el of root.querySelectorAll('[data-wc-filter]'))el.value=s.filters[el.dataset.wcFilter];
 c._warningCenter={paint:()=>paint(s),destroy:()=>{s.destroyed=true;s.epoch++;s.map=null;s.mounting=false;destroyDwdMap(c);delete c._warningCenter;}};
 if(!m.open)m.showModal();m.querySelector('.menubox').scrollTop=0;paint(s);void refresh(s,false);
}
const allItems=s=>{const current=warningCatalogue(s.c),base=current?[...normalizeCenter(current).items,...(s.data?.history||[])]:s.data?[...s.data.items,...s.data.history]:dwdWarningSnapshot(s.c).items;return [...base,...floodWarnings(cachedFloodResponse(s.c))];};
function bounds(g){const pairs=[];const walk=a=>{if(typeof a?.[0]==='number')pairs.push(a);else if(Array.isArray(a))a.forEach(walk);};walk(g.coordinates);return [[Math.min(...pairs.map(x=>x[0])),Math.min(...pairs.map(x=>x[1]))],[Math.max(...pairs.map(x=>x[0])),Math.max(...pairs.map(x=>x[1]))]];}
async function refresh(s,force){
 if(s.busy||s.destroyed)return;const epoch=s.epoch;s.busy=true;paint(s);
 await updateOptionalRouter(s.c);await updateDwdWarnings(s.c,{force:force});
 const ha=s.c._rawHass||s.c._hass,loc=locationContext(ha);
 try{
  if(loc&&(force||Date.now()-s.attempt>300000)){
   s.attempt=Date.now();const raw=await ha.callWS({type:'weather_router/consumer/warning_center',contract_version:1,context:{type:'point',latitude:loc.latitude,longitude:loc.longitude},consumer_id:'weather_station_premium',radius_km:proSettings(ha).radius});
   if(!s.destroyed&&s.epoch===epoch&&JSON.stringify(loc)===JSON.stringify(locationContext(s.c._rawHass||s.c._hass))){s.data=normalizeCenter(raw);applyWarningCatalogue(s.c,raw);s.error=null;paintDwdWarnings(s.c);s.c._paintDwdOverview?.();}
  }
 }catch{s.error='Umgebungs- und Verlaufskatalog nicht verfügbar. Örtliche Warnungen bleiben sichtbar.';}
 finally{s.busy=false;if(!s.destroyed)paint(s);}
}
function paintMap(s){
 if(s.destroyed||!s.root.isConnected)return;
 const ha=s.c._rawHass||s.c._hass,loc=locationContext(ha),slot=s.root.querySelector('[data-wc-map]');if(!loc)return;
 const warnings=allItems(s).filter(x=>s.filters.period==='history'?!['active','upcoming','unknown'].includes(warningPeriod(x)):['active','upcoming'].includes(warningPeriod(x))||x.id===s.selected);
 const key=JSON.stringify([loc,proSettings(ha).radius,s.selected,s.highlight,warnings.map(x=>[x.id,x.sent,x.period])]);if(s.map&&s.mapKey===key)return;s.mapKey=key;
 s.onSelect??=ids=>{s.overlaps=ids;s.selected=ids[0];paint(s);};
 const state={lat:loc.latitude,lon:loc.longitude,radius:proSettings(ha).radius,warningOnly:true,warningHistory:s.filters.period==='history'||warnings.some(x=>x.id===s.selected&&!['active','upcoming'].includes(x.period)),warnings,selectedWarning:s.highlight||s.selected,onWarningSelect:s.onSelect};
 if(s.map){updateDwdMap(s.c,state);return;}
 if(s.mounting)return;s.mounting=true;const epoch=s.epoch;void mountDwdMap(s.c,slot,state).then(map=>{if(s.epoch===epoch){s.mounting=false;if(!s.destroyed)s.map=map;}});
}
function paint(s){
 if(s.destroyed||!s.menu.open||s.menu.dataset.aieDialog!=='warning-center')return;
 const location=JSON.stringify(locationContext(s.c._rawHass||s.c._hass));if(s.location!==location){s.data=null;s.attempt=0;s.selected=null;s.location=location;}
 const w=dwdWarningSnapshot(s.c),root=s.root,items=allItems(s).map(x=>({...x,period:warningPeriod(x)})),current=items.filter(x=>x.period==='active'),local=current.filter(x=>x.relevance==='local'),regional=current.filter(x=>x.relevance==='regional'),future=items.filter(x=>x.period==='upcoming'&&x.relevance!=='outside');
 const put=(q,html)=>{const n=root.querySelector(q);if(n&&n.innerHTML!==html)n.innerHTML=html;};
 const text=(q,value)=>{const n=root.querySelector(q);if(n&&n.textContent!==value)n.textContent=value;};
 text('[data-wc-status]','DWD: '+dwdWarningLabel(w)+(items.some(x=>x.provider==='nina_flood'&&x.period==='active')?' · Weitere amtliche Hochwasserinformation vorhanden':''));text('[data-wc-time]','HA-Bezugsstandort · Letzte erfolgreiche Abfrage: '+date(s.data?.last_success_at||w.checked_at));
 root.querySelector('[data-wc-refresh]').disabled=!!s.busy;root.querySelector('[data-wc-refresh]').textContent=s.busy?'Wird aktualisiert …':'Aktualisieren';
 const top=list=>{const levels=list.map(x=>x.level).filter(Number.isInteger);return levels.length?'Höchste Warnstufe '+Math.max(...levels):list.length?'Warnstufe offen':'Keine aktive Meldung';};
 put('[data-wc-summary]',[[local,'Eigener Standort'],[regional,'Umgebung'],[future,'Angekündigt']].map(([xs,label])=>'<div><small>'+label+'</small><strong>'+xs.length+'</strong><span>'+top(xs)+'</span></div>').join(''));
 const options=root.querySelector('[data-wc-filter="event"]'),eventNames=[...new Set(items.map(x=>x.event).filter(Boolean))].sort();
 const optionHtml='<option value="all">Alle Ereignisse</option>'+eventNames.map(x=>'<option>'+esc(x)+'</option>').join('');if(options.innerHTML!==optionHtml){options.innerHTML=optionHtml;options.value=s.filters.event;}
 const active=Object.entries(s.filters).filter(([k,v])=>v!==(k==='period'?'current':'all')).length;text('[data-wc-filter-label]','Filter'+(active?' · '+active+' aktiv':''));
 const list=centerItems({items,history:[]},w,s.filters),listKey=JSON.stringify(list.map(x=>[x.id,x.sent,x.period,x.level,x.relevance]));
 if(s.listKey!==listKey){s.listKey=listKey;put('[data-wc-list]',list.map(x=>'<button class="wc-alert" data-wc-id="'+esc(x.id)+'" data-level="'+(x.level||0)+'"><img src="'+esc(s.asset(warningArtwork(x)))+'" alt=""><span><small>'+esc(periods[x.period]||x.period)+' · '+esc(relevance[x.relevance]||'Eigener Standort')+'</small><strong>'+esc(x.provider==='nina_flood'?x.headline:x.event||x.headline)+'</strong><span>'+esc(levelLabel(x))+'</span><small>'+esc(x.source_label||'DWD · Amtliche Wetterwarnung')+'</small><small>'+esc(date(x.from))+' – '+esc(date(x.until))+'</small></span><img class="wc-chevron" src="'+esc(s.asset('system-chevron-silver'))+'" alt=""></button>').join('')||'<p class="wc-empty">'+(active?'Keine Meldung für diesen Filter.':'Keine aktiven oder angekündigten Meldungen im angezeigten Bestand.')+'</p>');}
 text('[data-wc-list-title]','Warnmeldungen · '+list.length);text('[data-wc-history]',s.data?'Verlauf aus begrenzt aufbewahrten Originalbeständen ab '+date(s.data.history_from)+'. Keine vollständige Warnhistorie.':s.error||'Umgebung und Verlauf werden aus dem WeatherRouter-Speicherpool geladen.');
 if(s.requestedId){const target=items.find(x=>x.id===s.requestedId);if(target){s.selected=target.id;s.requestedId=null;}}if(s.requestedHazard){const target=items.find(x=>x.period==='active'&&warningHazard(x)===s.requestedHazard);if(target){s.selected=target.id;s.requestedHazard=null;}}if(!s.selected)s.selected=local[0]?.id||regional[0]?.id||future[0]?.id;
 const selected=items.find(x=>x.id===s.selected),detail=selected?detailMarkup(selected,s.asset):'<p class="wc-empty">Wähle eine Warnung in der Liste oder auf der Karte.</p>';put('[data-wc-detail]',detail);
 put('[data-wc-overlap]',s.overlaps?.length>1?'<p>Überlappende Warngebiete · '+s.overlaps.length+'</p>'+s.overlaps.map(id=>{const x=items.find(y=>y.id===id);return x?'<button data-wc-id="'+esc(id)+'">'+esc(x.provider==='nina_flood'?x.headline:x.event||x.headline)+'</button>':'';}).join(''):'');
 const e=w.evidence||{},sf=s.data?.spatial_filter||{};
 put('[data-wc-diagnostics]','<dl>'+[['Örtliche Warnprüfung',dwdWarningLabel(w)],['DWD-Quelle',s.data?.source_status||e.source_status||'Nicht bestätigt'],['Aktualität',s.data?.source_stale?'Veraltet':w.status==='stale'?'Veraltet':'Siehe letzten erfolgreichen Abruf'],['Gebietsabdeckung',sf.authority_coverage_status||e.authority_coverage_status||'Nicht bestätigt'],['Eingelesen',sf.input_event_count??'Nicht verfügbar'],['Örtlich zugeordnet',sf.matched_event_count??w.count],['Nachweislich außerhalb',sf.proven_outside_count??'Nicht verfügbar'],['Über amtliche Kennung aufgelöst',sf.official_id_resolved_count??'Nicht verfügbar'],['Ungeklärt',sf.unresolved_potentially_relevant_count??e.excluded_missing_geometry??'Nicht verfügbar'],['Andere Quellen',e.aggregate_degraded?'Andere Quelle eingeschränkt; DWD separat bewertet':'Separat bewertet'],['Kartenbestand',s.data?.map_complete===false?'Begrenzt, nicht vollständig':'Verfügbare amtliche Geometrien']].map(([k,v])=>'<dt>'+esc(k)+'</dt><dd>'+esc(v)+'</dd>').join('')+'</dl>'+(s.error?'<p>'+esc(s.error)+'</p>':''));
 paintMap(s);
}
export function detailMarkup(x,asset){return '<article class="wc-detail" data-level="'+(x.level||0)+'"><div class="wc-detail-head"><img src="'+esc(asset(warningArtwork(x)))+'" alt=""><div><small>'+esc(periods[x.period]||x.period)+' · '+esc(relevance[x.relevance]||'Zuordnung offen')+'</small><h3>'+esc(x.provider==='nina_flood'?x.headline:x.event||x.headline)+'</h3><strong>'+esc(levelLabel(x))+'</strong></div></div><h4>'+esc(x.headline)+'</h4><dl>'+[['Gültig ab',date(x.from)],['Gültig bis',date(x.until)],['Veröffentlicht / aktualisiert',date(x.sent)],['Gebiet',x.area||'Nicht angegeben'],['Entfernung zum Warngebiet',Number.isFinite(x.distance_km)?x.distance_km.toLocaleString('de-DE')+' km':'Nicht ermittelt'],['Herausgeber',x.sender||'Deutscher Wetterdienst']].map(([k,v])=>'<dt>'+k+'</dt><dd>'+esc(v)+'</dd>').join('')+'</dl>'+(x.description?'<h4>Amtlicher Warntext</h4><p class="wc-original">'+esc(x.description)+'</p>':'<p>Kein amtlicher Warntext im Bestand.</p>')+(x.instruction?'<h4>Amtliche Handlungsempfehlungen</h4><p class="wc-original">'+esc(x.instruction)+'</p>':'')+(x.geometry?'<button data-wc-highlight>Warngebiet auf der Karte hervorheben</button>':'<p>Keine amtliche Geometrie verfügbar.</p>')+'<p class="wc-credit">'+esc(x.source_label||'Quelle: Deutscher Wetterdienst')+(x.geometry_attribution?'<br>'+esc(x.geometry_attribution):'')+'</p></article>';}

export const warningCenterCSS=`
.menu[data-aie-dialog=warning-center]{width:100%;grid-template-columns:minmax(0,1fr)}
.menu[data-aie-dialog=warning-center] .menubox{min-width:0;width:min(1120px,100%);max-width:100%}
.wc{color:#dce7ef;font:400 14px/1.5 system-ui;min-width:0;padding:4px 0 12px}.wc h2,.wc h3,.wc h4{color:#e8cd93;margin:0 0 8px}.wc p{margin:8px 0}.wc small,.wc-kicker{color:#bacbd9}.wc-heading{display:flex;justify-content:space-between;align-items:start;gap:14px}.wc-heading h2{font:600 23px/1.2 Georgia;margin:6px 0}.wc-heading [data-wc-status]{color:#e7c786}.wc button{cursor:pointer;min-height:44px!important;white-space:normal!important;text-transform:none!important;letter-spacing:normal!important;font:500 13px/1.4 system-ui!important;color:#e8cd93!important}.wc-summary{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;border-block:1px solid #d1b47855;margin:18px 0;padding:14px 0}.wc-summary>div{display:grid;gap:3px}.wc-summary strong{font:600 30px Georgia;color:#e8cd93}.wc-summary span{font-size:12px}.wc-filters{margin-bottom:14px}.wc summary{cursor:pointer;min-height:44px;display:flex;align-items:center;gap:8px;color:#e5c88d}.wc-filters>div{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;padding-bottom:12px}.wc label{display:grid;gap:5px}.wc select{width:100%;min-width:0;min-height:44px;background:#132335;color:#e8edf2;border:1px solid #bda36c;border-radius:6px;padding:6px;font:inherit}.wc-layout{display:grid;grid-template-columns:minmax(0,1.3fr) minmax(0,1fr);gap:20px}.wc-layout>section{min-width:0}.wc .wc-map{width:100%;max-width:100%;min-width:0!important;height:330px;box-sizing:border-box;margin:0!important;padding:0!important}.wc-alert{width:100%;display:grid!important;grid-template-columns:48px minmax(0,1fr) 16px;align-items:center;gap:10px;text-align:left!important;padding:12px 0!important;margin:0!important;border:0!important;border-bottom:1px solid #aebaca33!important;background:none!important;box-shadow:none!important;border-radius:0!important}.wc-alert>img{width:48px;height:48px;object-fit:contain}.wc-alert .wc-chevron{width:16px;height:16px}.wc-alert>span{display:grid;gap:3px;min-width:0}.wc-alert small{font-size:11.5px}.wc-alert strong{font-size:15px;color:#f0e2c6}.wc [data-level='1']{--wl:#ffeb3b}.wc [data-level='2']{--wl:#fb8c00}.wc [data-level='3']{--wl:#e53935}.wc [data-level='4']{--wl:#d66aa8}.wc-alert{border-left:3px solid var(--wl,#aebaca)!important;padding-left:9px!important}.wc-detail{margin-top:20px;border-top:2px solid var(--wl,#aebaca);padding-top:16px;overflow-wrap:anywhere}.wc-detail-head{display:flex;align-items:center;gap:12px}.wc-detail-head>img{width:64px;height:64px;object-fit:contain}.wc dl{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.25fr);gap:8px 14px;font-size:12.5px}.wc dt{color:#aebfd0}.wc dd{margin:0;overflow-wrap:anywhere}.wc-original{white-space:pre-wrap;overflow-wrap:anywhere;color:#f0f3f6}.wc-credit,.wc footer,.wc [data-wc-history]{font-size:12px;color:#afc0cf}.wc-empty{color:#aebfd0;padding:12px 0}.wc-diagnostics{margin-top:18px;border-top:1px solid #aebaca44;padding-top:8px}.wc-diagnostics summary img{width:24px;height:24px;object-fit:contain}.wc footer{margin-top:18px}.wc [hidden]{display:none!important}.wc button:focus-visible,.wc select:focus-visible{outline:2px solid #e8cd93;outline-offset:3px}
@media(max-width:760px){.wc-layout{grid-template-columns:minmax(0,1fr)}.wc-map{height:280px}.wc-filters>div{grid-template-columns:repeat(2,minmax(0,1fr))}.wc-heading{flex-wrap:wrap}.wc-summary{gap:8px}.wc-summary span{font-size:11px}.wc-heading h2{font-size:21px}}`;
