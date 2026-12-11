/* V2.2.3 shared header, persistent side controls and narrow reading protection.
   Original renderer modules remain independent and unchanged. */
const chevronURL=new URL('./assets/system-chevron-silver.webp',import.meta.url).href;
const escapeHTML=value=>String(value??'—').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

export function controlMarkup(card,asset,diagnosticMarkup){
 return `<div class="system-controls" data-system-controls>
 <div class="system-compact"><div class="system-mini" data-system-mini></div><button class="system-chevron" data-system-toggle aria-controls="wsp-system-drawer" aria-expanded="false" aria-label="Steuerung und System ausfahren"><img src="${chevronURL}" alt="" draggable="false"></button><div class="system-gear-slot" data-system-gear></div></div>
 <section id="wsp-system-drawer" class="system-drawer" aria-label="Steuerung und System" inert><div class="effect-controls wsp-glass">
 <button class="view-toggle" data-view-menu aria-label="Ansicht auswählen" aria-haspopup="dialog"><ha-icon icon="mdi:view-dashboard-outline"></ha-icon><span class="platinum-label" data-view-label>Master</span></button>
 <button data-effects aria-pressed="false" aria-label="Wettereffekte umschalten"><span class="platinum-label">Effekte</span></button><button data-wipe aria-pressed="false" aria-label="Scheibe wischen"><span class="platinum-label">Wischen</span></button><button data-clear-glass aria-label="Scheibe vollständig freiwischen"><span class="platinum-label">Klar</span></button>
 <div class="status-row"><span class="effect-state" data-effect-state></span><div data-system-status>${diagnosticMarkup(card,asset)}</div><button class="status" data-status data-diagnostic="availability" aria-haspopup="dialog"></button></div>
 <dl class="system-tech" data-system-tech aria-label="Aktueller Systemstatus"></dl></div></section></div>`;
}

export function toggleControls(card,open=!card._systemOpen){
 card._systemOpen=!!open;
 const root=card.shadowRoot,wrap=root.querySelector('[data-system-controls]');if(!wrap)return;
 // V3.7.7 (operator): the brand lockup keeps the size of the closed menu. Opening moves the diagnostics into the drawer,
 // which widens the brand cell on mobile; the closed width is measured before that and held until the menu closes again.
 const stack=root.querySelector('.shell>header>.aie-brand.wsp-brand-lockup>.wsp-brand-stack');
 if(stack){if(card._systemOpen&&wrap.dataset.open!=='true'){const w=stack.getBoundingClientRect().width;if(w>0)stack.style.maxWidth=w+'px';}else if(!card._systemOpen)stack.style.removeProperty('max-width');}
 const drawer=wrap.querySelector('.system-drawer'),button=wrap.querySelector('[data-system-toggle]');
 wrap.dataset.open=String(card._systemOpen);drawer.inert=!card._systemOpen;
 button.setAttribute('aria-expanded',String(card._systemOpen));
 button.setAttribute('aria-label',`Steuerung und System ${card._systemOpen?'einfahren':'ausfahren'}`);
 const header=root.querySelector('[data-diagnostic-header]');
 const target=wrap.querySelector(card._systemOpen?'[data-system-status]':'[data-system-mini]');
 if(header&&header.parentElement!==target)target.append(header);
}

export function mountControls(card){
 const root=card.shadowRoot;
 const gear=root.querySelector('[data-diag-gear]');if(gear)root.querySelector('[data-system-gear]').append(gear);
 root.querySelectorAll('.system-controls .diag-separator').forEach(el=>el.remove());
 // V3.5.1: original platinum separator (V2.3.2, .diag-separator material unchanged) between the meters of the open drawer.
 for(const meter of root.querySelectorAll('.system-controls .diag-meters>.diag-button+.diag-button')){const sep=document.createElement('span');sep.className='diag-separator diag-meter-separator';sep.setAttribute('aria-hidden','true');meter.before(sep);}
 toggleControls(card,card._systemOpen===true);
}

export function compactAstronomy(card){
 const root=card.shadowRoot,fit=root.querySelector('.overview')?.dataset.oneFit==='true';
 const names={'Es wird hell':'Es wird hell','Sonnenaufgang':'Aufgang','Sonnenhöchststand':'Höchststand','Sonnenuntergang':'Untergang','Es wird dunkel':'Es wird dunkel'};
 for(const span of root.querySelectorAll('.sky-bottom .event-item>span')){
  const full=span.dataset.fullLabel||span.textContent;span.dataset.fullLabel=full;if(!span.title)span.title=full;
  const label=fit?(names[full]||full):full;if(span.textContent!==label)span.textContent=label;
 }
}

export function systemSnapshot(card){
 const attrs=card._hass?.states?.[card._config.aie?.entity||'sensor.wetterstation_wetterzustand']?.attributes||{};
 const s=eid=>card._hass?.states?.[eid]?.state;
 const raw=attrs.heartbeat||s('sensor.wetterstation_ws90_heartbeat');const parsed=raw?new Date(raw):null;
 const heartbeat=parsed&&Number.isFinite(parsed.getTime())?new Intl.DateTimeFormat(undefined,{dateStyle:'medium',timeStyle:'medium'}).format(parsed):'unbekannt';
 const age=attrs.kommunikationsalter??s('sensor.wetterstation_aie_datenalter');
 const windows=attrs.fenster&&typeof attrs.fenster==='object'?Object.entries(attrs.fenster):[];
 return {
  communication:attrs.kommunikation||s('sensor.wetterstation_ws90_kommunikation')||'unbekannt',
  heartbeat,heartbeatRaw:raw||'unbekannt',
  age:age!=null&&age!==''&&Number.isFinite(Number(age))?Math.max(0,Number(age))+' s':'unbekannt',
  quality:attrs.datenqualitaet||'unbekannt',aieVersion:attrs.backend==='native'?'native '+attrs.backend_version+' · Referenz '+attrs.version:attrs.version||'unbekannt',frontend:card.frontendVersion,
  renderer:(({classic:'Classic Weather',livingplus:'Living+ Weather'})[card._weatherEngine]||'Living Weather')+(card._weatherChoice==='auto'?' (automatisch'+(card._autoDowngraded?', heruntergestuft':'')+')':''),
  requested:card._effectDiagnostic?.requested||'unbekannt',rendered:card._glass?.mode||'off',
  suppression:card._effectDiagnostic?.reason||'Keine',source:card._effectDiagnostic?.source||'unbekannt',animation:card._glass?.paused?'Pausiert (Vorschau)':card._weatherEngine==='classic'?'Standbild (Classic)':card._glass?.reduced?'Standbild (reduzierte Bewegung)':card._glass?.raf?'Animation aktiv':'Keine aktive Animation',
  inputs:typeof attrs.messwerte?.input_valid==='number'?attrs.messwerte.input_valid+'/'+(attrs.messwerte.input_expected??11)+' aktivierte Eingänge gültig (nicht alle 23 Rollen)':'siehe Messwertanalyse',
  windows:windows.length?windows.map(([k,ready])=>`${k}: ${ready?'bereit':'Aufbau / Lücke'}`).join(' · '):'unbekannt',
  light:({dark:'Dunkel',night:'Nacht',twilight:'Dämmerung',daylight:'Tag'})[attrs.licht]||'Astronomische Näherung',skySource:card._skyEvidence?.label||'Noch nicht bewertet',skyReason:card._skyEvidence?.reason||'Noch nicht bewertet'
 };
}

export function updateControls(card){
 const slot=card.shadowRoot.querySelector('[data-system-tech]');if(!slot)return;
 const s=systemSnapshot(card);
 const values=[['WS90',s.communication],['Lebenszeichen',s.heartbeat],['Kommunikationsalter',s.age],['Datenqualität',s.quality],['AIE',s.aieVersion],['Frontend',s.frontend]];
 const html=values.map(([label,value])=>`<div><dt>${label}</dt><dd>${escapeHTML(value)}</dd></div>`).join('');
 if(slot._markup!==html){slot.innerHTML=html;slot._markup=html;}
}

// Text fragments, not enclosing flex/grid blocks, protect the actual digits.
// A custom selector is still honored, but cannot punch an entire instrument out.
export function narrowProtection(glass){
 glass.zoneT=0;glass.prot.fill(0);if(!glass.protectSel||!glass.W)return;
 const root=glass.canvas.getRootNode(),origin=glass.canvas.getBoundingClientRect();
 let nodes;try{nodes=root.querySelectorAll(glass.protectSel)}catch{return;}
 const cell=glass.CELL,cols=glass.GW,rows=glass.GH,seen=new Set();
 for(const el of nodes){
  if(el.closest('[hidden],.system-drawer,dialog')||!el.getClientRects().length)continue;
  const walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);
  while(walker.nextNode()){
   const text=walker.currentNode;if(seen.has(text)||!text.textContent.trim())continue;seen.add(text);
   const range=document.createRange();range.selectNodeContents(text);
   for(const r of range.getClientRects()){
    if(!r.width||!r.height||r.height>64||r.width>Math.min(glass.W*.65,500))continue;
    const x0=Math.max(0,Math.floor((r.left-origin.left-2)/cell)),x1=Math.min(cols-1,Math.ceil((r.right-origin.left+2)/cell));
    const y0=Math.max(0,Math.floor((r.top-origin.top-2)/cell)),y1=Math.min(rows-1,Math.ceil((r.bottom-origin.top+2)/cell));
    if(x1<x0||y1<y0)continue;
    for(let y=y0;y<=y1;y++)glass.prot.fill(1,y*cols+x0,y*cols+x1+1);
   }
  }
 }
}

export const stationCSS=`
.shell>header,.shell>header:has(.aie-center[hidden]){display:grid;grid-template-columns:minmax(0,1fr) 230px minmax(200px,1fr);grid-template-areas:'brand weather controls';gap:8px;align-items:center;min-height:84px;padding-bottom:4px;margin-bottom:7px;position:relative;z-index:auto}
.shell>header>.aie-brand{grid-area:brand;min-width:0}.shell>header>.aie-center{grid-area:weather;justify-self:center;max-width:100%;margin:0}.shell>header>.system-controls{grid-area:controls;justify-self:end;align-self:start;min-width:0}
.aie-brand .brandimg{width:54px;height:54px;flex:0 0 54px}.aie-brand .title{font-size:clamp(16px,2.1cqw,26px);overflow-wrap:normal;word-break:normal}.aie-brand .sub{font-size:10px}.aie-brand .eyebrow{font-size:9px;letter-spacing:.08em}.aie-brand .view-edition{font-size:8px;margin-top:2px}
.aie-center{display:flex;width:230px;max-width:100%;justify-content:center;align-items:end;gap:4px}.aie-center button{min-width:0;justify-content:end;align-self:stretch}.aie-center button>span{hyphens:none!important;overflow-wrap:normal;word-break:normal;line-height:1.15;min-height:2.3em;max-height:2.3em;font-size:10px;display:flex;align-items:flex-start;justify-content:center;text-transform:none;letter-spacing:0}.aie-center .aie-primary>small{display:none}.aie-center .aie-primary img{width:60px;height:60px}.aie-center .aie-secondary img{width:40px;height:40px}.aie-center .aie-primary,.aie-center .aie-secondary{display:flex;flex-direction:column;align-items:center;justify-content:flex-end;gap:3px;max-width:90px;padding:0 2px}
.aie-center .aie-primary{width:82px;max-width:82px;flex:0 0 82px}.aie-center .aie-secondary{width:70px;max-width:70px;flex:0 0 70px}
.system-controls{position:relative;z-index:12}.system-compact{display:flex;align-items:center;justify-content:flex-end;gap:2px;min-height:44px}.system-gear-slot{flex:none}.system-gear-slot .diag-gear{width:42px;height:42px;min-width:42px;min-height:42px;border:0;background:none;box-shadow:none;padding:1px}.system-gear-slot .diag-gear img{display:block;width:40px;height:40px;object-fit:contain;filter:drop-shadow(0 2px 3px #000b)}
.system-chevron{width:44px;height:44px;min-width:44px;border:0;background:none;padding:0;display:grid;place-items:center;position:relative;z-index:2}.system-chevron img{width:42px;height:42px;object-fit:contain;pointer-events:none;filter:drop-shadow(0 2px 5px #000c);transition:transform .42s cubic-bezier(.22,1,.36,1)}.system-controls[data-open=true] .system-chevron img{transform:rotate(180deg)}
.system-mini{display:flex;align-items:center;min-width:0;max-width:150px}.system-mini .diag-header:not([hidden]){display:flex!important;min-width:0}.system-mini .diag-meters{gap:2px!important;display:flex!important;flex-wrap:nowrap!important}.system-mini .diag-button{width:46px;min-width:0;min-height:44px;padding:2px 0!important;display:flex;flex-direction:column;justify-content:center;border:0;background:none;box-shadow:none;color:#d9e3ed}.system-mini .diag-name{font-size:7px;line-height:9px;height:10px;justify-content:center;max-width:46px;overflow:hidden}.system-mini .diag-line{display:flex;gap:3px;justify-content:center;align-items:center;flex-wrap:wrap}.system-mini .diag-value{font-size:9px;line-height:10px}.system-mini .diag-meter{transform:scale(.5);transform-origin:center;flex:none;margin-inline:-6px}.system-mini .diag-sun{display:none}.system-controls[data-open=true] .system-mini{display:none}
.system-drawer{position:absolute;right:88px;top:0;width:min(590px,calc(100cqw - 116px));max-width:calc(100vw - 120px);transform:translateX(24px);clip-path:inset(-15px -15px -30px 100%);opacity:0;visibility:hidden;pointer-events:none;transition:transform .42s cubic-bezier(.22,1,.36,1),clip-path .42s cubic-bezier(.22,1,.36,1),opacity .24s ease,visibility 0s linear .42s;filter:drop-shadow(0 8px 14px #0009)}
.system-controls[data-open=true] .system-drawer{transform:translateX(0);clip-path:inset(-15px -15px -30px -15px);opacity:1;visibility:visible;pointer-events:auto;transition:transform .42s cubic-bezier(.22,1,.36,1),clip-path .42s cubic-bezier(.22,1,.36,1),opacity .24s ease}
.system-drawer>.effect-controls{display:grid!important;grid-template-columns:minmax(108px,1.3fr) repeat(3,minmax(64px,1fr))!important;gap:6px;min-width:0;width:100%!important;max-width:100%;padding:8px;margin:0;border:1px solid #c1cbd2b0;border-radius:12px;background:linear-gradient(145deg,#334450fa,#101a27fc 72%,#283a49fa);box-shadow:inset 0 1px 1px #f4f8ff70,inset 0 -1px 2px #0009;box-sizing:border-box;position:relative;z-index:12}
.system-drawer .effect-controls>button{width:100%;min-width:0!important;min-height:38px;padding:5px!important;justify-content:center;white-space:nowrap;grid-column:auto}.system-drawer .status-row{grid-column:1/-1;width:100%;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:5px}.system-drawer [data-system-status]{margin-left:auto}.system-drawer .status-row>.effect-state{font-size:10px;white-space:normal;margin:0;flex:1 1 100%;text-align:left}.system-drawer .diag-header:not([hidden]){display:flex!important}.system-drawer .diag-meters{gap:9px;flex-wrap:nowrap!important}.system-drawer .status-row>.status{min-height:36px;font-size:11px}
/* V3.7.7 (operator): availability always right-aligned. Wide drawers (landscape, tablet, desktop) keep '● 16/16 verfügbar';
   narrow drawers (phone portrait) switch to the short form '16/16 ✓'. The word stays for screen readers and tests. */
.status-row>[data-status]{margin-left:auto;white-space:nowrap}.status-row>[data-status] .status-ok{display:none;width:14px;height:14px;margin-left:7px;vertical-align:-2px;background:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'%3E%3Cpath d='M2.5 8.6l3.6 3.6L13.6 4' fill='none' stroke='%2379cb96' stroke-width='2.6' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E") center/contain no-repeat;filter:drop-shadow(0 0 4px #79cb96aa)}
@container station (max-width:620px){.system-drawer .status-row>[data-status] .status-word{position:absolute!important;width:1px!important;height:1px!important;margin:-1px!important;padding:0!important;overflow:hidden!important;clip:rect(0 0 0 0)!important;white-space:nowrap!important;border:0!important}.system-drawer .status-row>[data-status] .status-dot-ok{display:none}.system-drawer .status-row>[data-status] .status-ok{display:inline-block}.system-drawer .status-row{column-gap:4px}.system-drawer .diag-meters{gap:2px!important}.system-drawer .diag-meters>.diag-button{padding-inline:1px!important}.system-drawer .status-row>[data-status]{padding-inline:9px!important}.system-drawer .status-row>[data-status] .status-ok{width:12px;height:12px;margin-left:5px}}
/* V3.5.3: the glass pane is the only frame of the open drawer (no second, heavier outer rim). */
.system-drawer:has(>.effect-controls.wsp-glass){border-color:transparent!important;background:none!important;box-shadow:none!important;padding:0!important}.system-drawer>.effect-controls.wsp-glass.wsp-glass{background-color:#0b1322!important}.system-drawer:has(>.effect-controls.wsp-glass)::before,.system-drawer:has(>.effect-controls.wsp-glass)::after{display:none!important}
.system-controls:not([data-open=true]) .diag-meters>.diag-meter-separator{display:none!important}.system-controls[data-open=true] .diag-meters>.diag-meter-separator{display:block!important;align-self:center;height:34px;flex:0 0 5px}
.system-tech{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:5px 10px;grid-column:1/-1;margin:0;padding:7px 2px 1px;border-top:1px solid #c1cbd230;min-width:0}.system-tech>div{min-width:0}.system-tech dt{font-size:9px;color:#b1c6d6}.system-tech dd{margin:2px 0 0;font-size:10px;color:#e5d5ad;overflow-wrap:anywhere;line-height:1.25}
.shell>.weather-sky{z-index:0}.shell>.glass-shine{z-index:4}.shell>.weather-glass{z-index:8}.shell>.overview,.shell>.detail{position:relative;z-index:auto}.overview[data-preset=one_pager] .sky-panel{z-index:auto!important}.overview .sky-panel .lunar-dock{z-index:10}.panel-header button,.skytitle button,.lunar-toggle,.period,.wind-history-head{position:relative;z-index:9}.menu{z-index:30}.system-chevron:focus-visible,.system-gear-slot button:focus-visible{outline:2px solid #e4ce95;outline-offset:1px;border-radius:6px}
@container station (max-width:720px){.shell>header,.shell>header:has(.aie-center[hidden]){grid-template-columns:minmax(0,1fr) 230px minmax(180px,1fr)}.aie-brand{gap:4px}.aie-brand .brandimg{display:none}.aie-brand .eyebrow{font-size:8px}.aie-brand .title{font-size:17px}.aie-brand .sub{display:none}.system-mini .diag-button{width:30px}.system-mini .diag-name{max-width:30px;font-size:6px}.system-mini .diag-value{font-size:8px}.system-drawer{right:86px;width:calc(100cqw - 108px)}}
@container station (max-width:620px){.shell>header,.shell>header:has(.aie-center[hidden]){grid-template-columns:minmax(0,1fr) auto;grid-template-areas:'brand controls' 'weather weather';gap:5px;min-height:0}.shell>header>.aie-center{margin-top:0}.aie-brand .brandimg{display:none}.aie-brand .title{font-size:16px}.aie-brand .eyebrow{display:none}.system-drawer{right:44px;top:46px;width:calc(100cqw - 68px);max-width:calc(100vw - 80px)}.system-drawer>.effect-controls{grid-template-columns:repeat(2,minmax(0,1fr))!important}.system-tech{grid-template-columns:repeat(2,minmax(0,1fr))}.system-drawer .status-row{justify-content:flex-end}.system-drawer .diag-meters{gap:4px}.system-mini .diag-button{width:28px}.aie-center .aie-primary img{width:58px;height:58px}.aie-center .aie-secondary img{width:40px;height:40px}}
.overview[data-preset=one_pager][data-one-fit=true]{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));grid-template-rows:var(--one-top,minmax(0,1fr)) minmax(0,1fr);height:var(--one-body);min-height:0;gap:7px}
.overview[data-preset=one_pager][data-one-fit=true]>.grid{display:contents}.overview[data-preset=one_pager][data-one-fit=true]>.sky-panel{grid-column:span 2;min-height:0;justify-content:flex-start;padding:6px;gap:3px}.overview[data-preset=one_pager][data-one-fit=true] .grid>.panel{min-width:0;min-height:0;gap:3px;padding:6px;overflow:visible}
.overview[data-preset=one_pager][data-one-fit=true] .grid>.panel>*{margin-top:0!important;margin-bottom:0!important}
.overview[data-preset=one_pager][data-one-fit=true] .grid .chart,.overview[data-preset=one_pager][data-one-fit=true][data-one-ultra=true] .grid>.panel .chart{height:auto;min-height:28px;flex:1 1 36px}.overview[data-preset=one_pager][data-one-fit=true] .grid .summary{flex:none}.overview[data-preset=one_pager][data-one-fit=true] .grid .value{font-size:clamp(24px,8cqw,38px);line-height:1.05}.overview[data-preset=one_pager][data-one-fit=true] .grid .panel-header{flex:none}
.overview[data-preset=one_pager][data-one-fit=true] .sky-panel .skytitle{min-height:22px;flex:none}.overview[data-preset=one_pager][data-one-fit=true] .sky-panel .skybody{flex:1;min-height:0;gap:3px}.overview[data-preset=one_pager][data-one-fit=true] .sky-panel .skydata{min-height:30px;flex:none;gap:3px}.overview[data-preset=one_pager][data-one-fit=true] .sky-panel .skymap{flex:1;min-height:0;gap:2px}.overview[data-preset=one_pager][data-one-fit=true] .sky-panel .skymap>svg{max-height:90px;min-height:40px;height:auto;flex:1;overflow:visible}.overview[data-preset=one_pager][data-one-fit=true] .sky-panel .sky-bottom{flex:none;padding:0;gap:2px}.overview[data-preset=one_pager][data-one-fit=true] .sky-panel .event-item{padding:2px}.overview[data-preset=one_pager][data-one-fit=true] .sky-panel .event-item>span{font-size:9px;line-height:1.1}.overview[data-preset=one_pager][data-one-fit=true] .sky-panel .event-item>b{font-size:11px;line-height:1.1}.overview[data-preset=one_pager][data-one-fit=true] .sky-panel .lunar-events .event-list{min-height:34px!important}.overview[data-preset=one_pager][data-one-fit=true] .sky-panel .lunar-toggle{min-height:36px}.overview[data-preset=one_pager][data-one-fit=true] .sky-panel .lunar-toggle img{width:32px;height:32px}.overview[data-preset=one_pager][data-one-fit=true] .sky-panel .lunar-dock{bottom:1px}
.overview[data-preset=one_pager][data-one-fit=true] .wind-module .windbody[data-size]{grid-template-columns:minmax(0,.6fr) minmax(0,1fr);gap:3px}.overview[data-preset=one_pager][data-one-fit=true] .wind-module .windread{min-width:0}.overview[data-preset=one_pager][data-one-fit=true] .wind-module .windread .label{font-size:9px}.overview[data-preset=one_pager][data-one-fit=true] .wind-module .windread .reading{font-size:var(--wind-fit,15px)}.overview[data-preset=one_pager][data-one-fit=true] .wind-module [data-beaufort]{font-size:9px}.overview[data-preset=one_pager][data-one-fit=true] .wind-module .wind-main{flex:none}
.shell[data-local-light=dark] .ambient-sky{background:radial-gradient(ellipse at 50% 20%,#17283b80,transparent 70%),#060d18}
.overview[data-preset=one_pager][data-one-fit=true] .sky-panel .skymap>svg{height:auto!important;max-height:none!important;min-height:0;flex:0 0 auto!important}
.overview[data-preset=one_pager][data-one-fit=true] .sky-bottom .event-title{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
@container oneinstrument (max-width:185px){
 .overview[data-preset=one_pager][data-one-fit=true] .panel-header{display:grid!important;grid-template-columns:1fr auto;grid-template-rows:auto auto;gap:2px;align-items:center}
 .overview[data-preset=one_pager][data-one-fit=true] .instrument-heading{display:contents!important}
 .overview[data-preset=one_pager][data-one-fit=true] .panel-header [data-icon-size-toggle]{grid-column:1;grid-row:1;justify-self:start}
 .overview[data-preset=one_pager][data-one-fit=true] .panel-header [data-info]{grid-column:2;grid-row:1}
 .overview[data-preset=one_pager][data-one-fit=true] .panel-header [data-open]{grid-column:1/-1;grid-row:2;justify-self:start;white-space:nowrap}
 .overview[data-preset=one_pager][data-one-fit=true] .panel-header .name{white-space:nowrap;hyphens:none;overflow-wrap:normal;word-break:normal;font-size:12px}
 .overview[data-preset=one_pager][data-one-fit=true] .windbody[data-size]{--fit-dial:54px;grid-template-columns:var(--fit-dial) minmax(0,1fr)}
 .overview[data-preset=one_pager][data-one-fit=true] .windbody[data-size=compact]{--fit-dial:42px}
 .overview[data-preset=one_pager][data-one-fit=true] .windbody[data-size=maximized]{--fit-dial:66px}
 .overview[data-preset=one_pager][data-one-fit=true] .windbody .dial{width:var(--fit-dial);max-width:var(--fit-dial);min-width:0}
}
@media(prefers-reduced-motion:reduce){.system-drawer,.system-chevron img{transition:none!important}}
`;

export const detailRefinementCSS=`
/* Mobile inset cause: 8px card padding plus 10px shell padding behind an
   18px nine-slice bezel. Retain the bezel, reduce only the extra shell side gap. */
@container station (max-width:479px){.shell,.shell[data-preset=one_pager]{padding-inline:4px}}
/* Move the complete heading unit; preserve internal icon/title gap and size.
   Reclaim the same amount at the bottom, so a fitted row consumes no extra height. */
.panel-header,.sky-panel .skytitle{padding-top:0;padding-inline:5px;position:relative;top:5px;margin-bottom:5px}
.overview[data-preset=one_pager][data-one-fit=true] .grid>.panel{padding-top:11px;padding-bottom:1px}
.overview[data-preset=one_pager][data-one-fit=true] .panel-header{padding-top:0;top:0;margin-bottom:0}
.overview[data-preset=one_pager][data-one-fit=true]>.sky-panel{padding-top:11px;padding-bottom:1px}
.overview[data-preset=one_pager][data-one-fit=true] .sky-panel .skytitle{padding-top:0;top:0;margin-bottom:0}
/* All mini labels and values fit their actual glyph bounds; no hidden clipping. */
.system-mini .diag-button{width:44px}.system-mini .diag-name{font-size:7px;line-height:10px;height:auto;max-width:none;overflow:visible;white-space:nowrap}.system-mini .diag-value{white-space:nowrap}.system-mini .diag-line{flex-direction:column;flex-wrap:nowrap;gap:1px}
@container station (max-width:720px){.system-mini .diag-button{width:38px}.system-mini .diag-button[data-diagnostic=voltage]{width:42px}.system-mini .diag-name{font-size:6.5px;max-width:none}.system-mini .diag-value{font-size:8px}}
@container station (max-width:320px){.aie-brand .title{font-size:12px}.aie-brand .view-edition{font-size:6px}.system-mini .diag-button{width:36px}.system-mini .diag-button[data-diagnostic=voltage]{width:40px}.system-mini .diag-button[data-diagnostic=battery]{width:32px}.system-mini .diag-name{font-size:6.3px}.system-mini .diag-value{font-size:7px}}
`;

export const skyEvidenceCSS=`.sky-evidence-note{color:#c6d9eb;font-size:10px;line-height:1.3}.sky-evidence-note[hidden]{display:none!important}`;


/* Shared weather-glass compositor. Rendering algorithms remain in the original engines.
   Geometry is recalculated only after DOM/layout changes, never per weather frame. */
const COVERAGE_MODES=['full','values','instrument'];
const VALUE_TARGETS='[data-live],.reading,.hero-value,.statgrid b,.period-result>b,.companion-summary b,.event-item>b,[data-dew-distance],[data-absolute-humidity],[data-beaufort],.wgp-big,.wgp-row b';
const HEAD_TARGETS='.instrument-heading .name,.panel-header .instrument-icon,.panel-header .medal,.skytitle>span,.hero-kicker,.mini-metric > ha-icon,.mini-metric .label,.extra button > .label,.wsp-preview-title,.wsp-preview-icon';
const EXCLUDED='[hidden],dialog,.system-controls,.chart,.plotarea,[data-info],.premium-info-icon,.wgp-tools';
const visibleRect=(el)=>{const cs=getComputedStyle(el),b=el.getBoundingClientRect();return b.width>0&&b.height>0&&cs.visibility!=='hidden'&&cs.display!=='none'&&el.getClientRects().length?b:null};
function textBounds(el){
 const out=[],walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);
 while(walker.nextNode()){
  const node=walker.currentNode,p=node.parentElement;if(!node.textContent.trim()||!p||p.closest('[hidden],[data-info],.chart,.plotarea')||!visibleRect(p))continue;
  const range=document.createRange();range.selectNodeContents(node);
  for(const r of range.getClientRects()){
   if(!r.width||!r.height)continue;
   const line=out.find(q=>Math.min(q.bottom,r.bottom)-Math.max(q.top,r.top)>Math.min(q.bottom-q.top,r.height)*.35&&r.left<=q.right+9&&q.left<=r.right+9);
   if(line){line.left=Math.min(line.left,r.left);line.right=Math.max(line.right,r.right);line.top=Math.min(line.top,r.top);line.bottom=Math.max(line.bottom,r.bottom);}
   else out.push({left:r.left,right:r.right,top:r.top,bottom:r.bottom});
  }
 }
 return out;
}
// V3.5.6: geometry clip for clear windows where supported (Chromium 88+, Safari 13.1+, Firefox 71+); otherwise the mask fallback.
const GLASS_CLIP=typeof CSS!=='undefined'&&!!CSS.supports?.('clip-path','path(evenodd,"M0 0H2V2H0Z")');
export class WeatherCoverage {
 constructor(surface,scope,mode='values',extent='station'){
  this.surface=surface;this.scope=scope;this.mode=mode;this.extent=extent;this.lastKey='';this.timer=null;this.dead=false;
  this.resize=new ResizeObserver(()=>this.schedule());this.resize.observe(surface);this.resize.observe(scope);const head=scope.querySelector(scope.classList.contains('wgp-stage')?'.wsp-preview-head':':scope > header');if(head)this.resize.observe(head);
  this.mutations=new MutationObserver(records=>{if(records.some(r=>!(r.target.nodeType===1?r.target:r.target.parentElement)?.closest?.('canvas,.wgp-stats,.wgp-tags,.aie-center,.menu'))||scope.classList.contains('wgp-stage'))this.schedule()});
  this.mutations.observe(scope,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['hidden','data-preset','data-icon-size','data-mode','data-view','data-size','data-one-fit','data-one-wide','data-one-dense','data-one-ultra','data-one-orientation','data-open','data-glass-clear']});
  this.onTransition=()=>this.schedule();scope.addEventListener('transitionend',this.onTransition);
  document.fonts?.ready.then(()=>this.schedule());this.setMode(mode);this.setExtent(extent);
 }
 schedule(){if(this.scope.querySelector('[data-glass-clear]')){clearTimeout(this.lateTimer);this.lateTimer=setTimeout(()=>{this.lastKey='';this.refresh()},600);}if(this.dead||(this.mode==='full'&&this.extent==='station'&&!this.scope.querySelector('[data-glass-clear]')&&!this.zoneActive)||this.timer!==null)return;this.timer=setTimeout(()=>{this.timer=null;this.refresh()},70);}
 // V3.5.6: synchronous, idempotent refresh at an authoritative state change (lunar window opened/closed,
 // transparency switched). The mask must never lag behind the window state, whatever the main-thread load.
 invalidate(){if(this.dead)return;clearTimeout(this.timer);this.timer=null;this.lastKey='';this.refresh();}
 setExtent(extent){this.extent=extent==='header'?'header':'station';this.scope.dataset.weatherExtent=this.extent;this.lastKey='';this.refresh();}
 setMode(mode){this.mode=COVERAGE_MODES.includes(mode)?mode:'values';this.scope.dataset.weatherCoverage=this.mode;this.lastKey='';clearTimeout(this.timer);this.timer=null;this.refresh();}
 // V3.5.6: the clear lunar window is cut out of the weather surface by geometry (clip-path, even-odd hole) instead of the
 // SVG image mask. A changed mask-image is a new image that has to be decoded and rasterised for the whole card before
 // it shows; on mobile GPUs under effect load that lagged by seconds. The clip-path is applied in the same frame.
 setClip(rects){const st=this.surface.style;if(!rects.length||!GLASS_CLIP){st.removeProperty('clip-path');st.removeProperty('-webkit-clip-path');this.clipKey='';return;}const b=this.surface.getBoundingClientRect(),W=Math.round(b.width),H=Math.round(b.height),key=JSON.stringify([W,H,rects]);if(key===this.clipKey)return;this.clipKey=key;const hole=([x,y,w,h,r])=>{r=Math.max(0,Math.min(r,w/2,h/2));return 'M'+(x+r)+' '+y+'H'+(x+w-r)+'A'+r+' '+r+' 0 0 1 '+(x+w)+' '+(y+r)+'V'+(y+h-r)+'A'+r+' '+r+' 0 0 1 '+(x+w-r)+' '+(y+h)+'H'+(x+r)+'A'+r+' '+r+' 0 0 1 '+x+' '+(y+h-r)+'V'+(y+r)+'A'+r+' '+r+' 0 0 1 '+(x+r)+' '+y+'Z'};const v='path(evenodd,"M0 0H'+W+'V'+H+'H0Z'+rects.map(hole).join('')+'")';st.setProperty('-webkit-clip-path',v);st.setProperty('clip-path',v);}
 clear(){this.surface.style.removeProperty('mask-image');this.surface.style.removeProperty('-webkit-mask-image');this.surface.style.removeProperty('mask-size');this.surface.style.removeProperty('-webkit-mask-size');}
 refresh(){
  if(this.dead)return;
  // V3.5.4: windows marked data-glass-clear (lunar window with transparency off) stay completely free of weather in every mode.
  // A window inside the lunar dock follows the dock's open state only (not its fade opacity), so the zone appears with
  // the opening and disappears with the closing; other windows still need to be visibly shown.
  const clearZones=[...this.scope.querySelectorAll('[data-glass-clear]')].filter(e=>!e.closest('[hidden]')&&(e.closest('.lunar-dock')?!!e.closest('.lunar-dock[data-open=true]'):Number(getComputedStyle(e).opacity)>.05)&&visibleRect(e));
  this.zoneActive=clearZones.length>0;
  const origin2=this.surface.getBoundingClientRect(),clearRects=clearZones.map(e=>{const cs=getComputedStyle(e),b=e.getBoundingClientRect(),r=parseFloat(cs.borderTopLeftRadius)||0;
   // While the window slides in or out (translate), cover both its current and its resting position, so it never leaves the clear zone.
   let tx=0,ty=0;if(cs.transform&&cs.transform!=='none'){try{const m=new DOMMatrixReadOnly(cs.transform);tx=m.m41;ty=m.m42;}catch{}}
   const L=Math.min(b.left,b.left-tx),T=Math.min(b.top,b.top-ty),Rt=Math.max(b.right,b.right-tx),B=Math.max(b.bottom,b.bottom-ty);
   return [Math.round(L-origin2.left)-3,Math.round(T-origin2.top)-3,Math.round(Rt-L)+6,Math.round(B-T)+6,Math.round(r+3)]});
  this.setClip(clearRects);const maskRects=GLASS_CLIP?[]:clearRects;
  if(this.mode==='full'&&this.extent==='station'&&!maskRects.length){this.clear();this.lastKey='';return;}
  const origin=this.surface.getBoundingClientRect(),w=origin.width,h=origin.height;if(!w||!h)return;
  const preview=this.scope.classList.contains('wgp-stage'),selector=VALUE_TARGETS+(this.mode==='instrument'?','+HEAD_TARGETS:'');
  const shapes=[],seen=new Set();
  const header=this.scope.querySelector(preview?'.wsp-preview-head':':scope > header');const boundary=Math.max(0,Math.min(h,(header?.getBoundingClientRect().bottom??origin.top+h*.3)-origin.top));const fadeEnd=Math.min(h,boundary+Math.max(64,Math.min(150,h*.18)));const start=boundary/h,end=fadeEnd/h;const extentGradient=this.extent==='header'?'<linearGradient id="extent" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="white"/><stop offset="'+start+'" stop-color="white"/><stop offset="'+end+'" stop-color="white" stop-opacity=".15"/><stop offset="1" stop-color="white" stop-opacity=".15"/></linearGradient>':'';
  const extentFill=this.extent==='header'?'url(#extent)':'white';
  for(const el of this.mode==='full'?[]:this.scope.querySelectorAll(selector)){
   if(el.closest(preview?EXCLUDED.replace('dialog,',''):EXCLUDED)||!visibleRect(el))continue;
   // Prefer the outermost reading (value + unit), but never a whole tile.
   if(el.parentElement?.closest(VALUE_TARGETS)&&!el.matches(HEAD_TARGETS))continue;
   const icon=el.matches('.instrument-icon,.medal,.mini-metric > ha-icon,.wsp-preview-icon');
   const rects=icon?[el.getBoundingClientRect()]:textBounds(el);
   for(const r of rects){
    const rw=r.right-r.left,rh=r.bottom-r.top;if(rw<=0||rh<=0||rw>w*.9||rh>Math.max(150,h*.5))continue;
    const cx=(r.left+r.right)/2-origin.left,cy=(r.top+r.bottom)/2-origin.top;
    if(cx<0||cy<0||cx>w||cy>h)continue;
    const f=n=>Math.round(n*2)/2,tile=el.closest('.panel,.mini-metric,.view-hero,.extra>button')?.getBoundingClientRect();
    let rx=icon?rw*.69+3:rw*.72+7,ry=icon?rh*.69+3:rh*.95+5;
    // Keep the soft mask inside each instrument, never in the gutter.
    if(tile){rx=Math.min(rx,cx-(tile.left-origin.left),(tile.right-origin.left)-cx);ry=Math.min(ry,cy-(tile.top-origin.top),(tile.bottom-origin.top)-cy);}
    if(rx<1||ry<1)continue;
    const key=[f(cx),f(cy),f(rx),f(ry)].join(',');if(seen.has(key))continue;seen.add(key);shapes.push(key.split(',').map(Number));
   }
  }
  // Info-i is never protected, even if a nearby title's soft halo reaches it.
  const unprotected=[...this.scope.querySelectorAll('[data-info],.wsp-preview-info')].filter(e=>!e.closest('[hidden]')&&visibleRect(e)).map(e=>{const b=e.getBoundingClientRect();return [Math.round(b.left-origin.left),Math.round(b.top-origin.top),Math.round(b.width),Math.round(b.height)]});
  const key=JSON.stringify([this.mode,this.extent,Math.round(boundary),Math.round(w),Math.round(h),shapes,unprotected,maskRects]);if(key===this.lastKey)return;this.lastKey=key;
  if(!shapes.length&&!maskRects.length&&this.extent==='station'){this.clear();return;}
  // SVG alpha image with a luminance mask: white = full weather, dark core =
  // locally reduced opacity, continuous elliptical falloff, no painted boxes.
  const svg='<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'" viewBox="0 0 '+w+' '+h+'"><defs>'+extentGradient+'<radialGradient id="soft"><stop offset="0" stop-color="#292929"/><stop offset=".48" stop-color="#393939"/><stop offset=".76" stop-color="#b3b3b3"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient><mask id="cut" maskUnits="userSpaceOnUse" x="0" y="0" width="'+w+'" height="'+h+'" style="mask-type:luminance"><rect width="'+w+'" height="'+h+'" fill="white"/>'+shapes.map(([cx,cy,rx,ry])=>'<ellipse cx="'+cx+'" cy="'+cy+'" rx="'+rx+'" ry="'+ry+'" fill="url(#soft)"/>').join('')+unprotected.map(([x,y,width,height])=>'<rect x="'+x+'" y="'+y+'" width="'+width+'" height="'+height+'" fill="white"/>').join('')+maskRects.map(([x,y,width,height,r])=>'<rect x="'+x+'" y="'+y+'" width="'+width+'" height="'+height+'" rx="'+r+'" fill="black"/>').join('')+'</mask></defs><rect width="'+w+'" height="'+h+'" fill="'+extentFill+'" mask="url(#cut)"/></svg>';
  const image='url("data:image/svg+xml,'+encodeURIComponent(svg)+'")';
  this.surface.style.setProperty('-webkit-mask-image',image);this.surface.style.setProperty('mask-image',image);
  this.surface.style.setProperty('-webkit-mask-size','100% 100%');this.surface.style.setProperty('mask-size','100% 100%');
 }
 destroy(){this.dead=true;clearTimeout(this.timer);clearTimeout(this.lateTimer);this.mutations.disconnect();this.resize.disconnect();this.scope.removeEventListener('transitionend',this.onTransition);this.clear();this.setClip([]);}
}
