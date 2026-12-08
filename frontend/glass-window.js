/* Weather Station Premium · Glasfenster V3.5.0 (Claude)
   Premium glass window for the lunar phase window (chevron in the astronomy tile): luminous silver rim with
   light hot-spots, frosted translucent pane (backdrop blur), inner bevel, diagonal reflections, corner star
   glints and a one-time sheen sweep when the window opens. Layout and content stay exactly as they are;
   only material, frame and light are added. Reusable for other windows via the class .wsp-glass. */
const S=':is(.overview[data-preset] .sky-panel .lunar-dock>.moon-cycle.moon-cycle,.wsp-glass.wsp-glass)';
const RIM='conic-gradient(from 200deg at 50% 50%,#fff,rgba(196,214,244,.62) 9%,rgba(128,148,184,.42) 20%,rgba(232,240,255,.9) 31%,rgba(146,166,202,.46) 43%,rgba(120,140,176,.38) 56%,rgba(246,250,255,.98) 69%,rgba(150,170,206,.46) 81%,#fff)';
export const glassWindowCSS=`
/* Keep the host layout's own positioning (One-Pager docks the window absolutely above the moon toggle);
   only presets without a positioned window get a containing block for the rim. */
.overview:not([data-preset=one_pager]) .sky-panel .lunar-dock>.moon-cycle.moon-cycle,.wsp-glass.wsp-glass{position:relative}
${S}{isolation:isolate;overflow:visible;border-radius:22px;border:2px solid transparent;background-clip:padding-box;outline:1px solid rgba(225,236,255,.07);outline-offset:-7px;
 background:linear-gradient(116deg,transparent 16%,rgba(255,255,255,.075) 25%,rgba(255,255,255,.02) 33%,transparent 40%) padding-box,
  linear-gradient(116deg,transparent 53%,rgba(255,255,255,.035) 57%,transparent 62%) padding-box,
  radial-gradient(140% 50% at 50% 0%,rgba(255,255,255,.085),transparent 58%) padding-box,
  linear-gradient(0deg,rgba(186,208,255,.07),transparent 24%) padding-box,
  radial-gradient(120% 75% at 50% -12%,rgba(150,176,228,.14),transparent 62%) padding-box,
  radial-gradient(80% 60% at 18% 30%,rgba(120,146,200,.08),transparent 70%) padding-box,
  linear-gradient(160deg,rgba(22,30,48,.86),rgba(8,12,24,.9) 52%,rgba(18,25,42,.88)) padding-box;
 -webkit-backdrop-filter:blur(16px) saturate(1.35);backdrop-filter:blur(16px) saturate(1.35);
 box-shadow:0 0 1px rgba(255,255,255,.7),0 0 6px rgba(226,236,255,.38),0 0 20px rgba(172,198,255,.3),0 0 64px rgba(120,152,226,.13),0 22px 48px rgba(0,0,0,.58),
  inset 0 1px 0 rgba(255,255,255,.42),inset 0 -1px 0 rgba(255,255,255,.14),inset 1px 0 0 rgba(255,255,255,.1),inset -1px 0 0 rgba(255,255,255,.07),inset 0 0 36px rgba(160,186,255,.09)}
/* Luminous silver rim as its own masked ring, so the pane stays clear. */
${S}::before{content:"";position:absolute;inset:-2px;border-radius:inherit;padding:2px;pointer-events:none;z-index:2;background:${RIM};
 -webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask:linear-gradient(#000 0 0) content-box exclude,linear-gradient(#000 0 0)}
/* Light caught by the rim: star glints in the corners, hot streaks on the top and bottom edges. */
${S}::after{content:"";position:absolute;inset:-7px;border-radius:29px;pointer-events:none;z-index:3;
 background:radial-gradient(circle at 4.2% 7%,#fff 0 1.6px,rgba(232,240,255,.7) 3px,rgba(190,212,255,.25) 11px,transparent 30px),
  radial-gradient(ellipse 52px 1.2px at 4.2% 7%,rgba(255,255,255,.9),transparent 100%),
  radial-gradient(ellipse 1.2px 42px at 4.2% 7%,rgba(255,255,255,.8),transparent 100%),
  radial-gradient(ellipse 14px .8px at 96.6% 6.5%,rgba(236,243,255,.55),transparent 100%),
  radial-gradient(ellipse 19% 1.6px at 24% 7px,rgba(255,255,255,.9),transparent 72%),
  radial-gradient(ellipse 30% 2.2px at 50% calc(100% - 7px),rgba(255,255,255,.95),transparent 72%),
  radial-gradient(circle at 50% calc(100% - 7px),rgba(255,255,255,.85) 0 1px,rgba(215,230,255,.3) 3px,transparent 16px),
  radial-gradient(circle at 96.6% 6.5%,rgba(236,243,255,.6) 0 1px,rgba(200,218,255,.18) 4px,transparent 14px),
  radial-gradient(ellipse 1.6px 15% at 7px 46%,rgba(222,234,255,.55),transparent 72%),
  radial-gradient(ellipse 1.6px 12% at calc(100% - 7px) 62%,rgba(222,234,255,.4),transparent 72%);
 animation:wspGlint 7s ease-in-out infinite}
@keyframes wspGlint{0%,100%{opacity:.82}45%{opacity:1}60%{opacity:.9}}
/* Header: engraved light line instead of a hard border, one sheen sweep when the window opens. */
${S}>.moon-cycle-head{position:relative;overflow:hidden;border-bottom:0;border-radius:20px 20px 0 0;background:linear-gradient(90deg,transparent 2%,rgba(226,236,255,.42) 50%,transparent 98%) bottom/100% 1px no-repeat}
${S}>.moon-cycle-head::after{content:"";position:absolute;inset:-40% auto -40% 0;width:38%;pointer-events:none;background:linear-gradient(100deg,transparent,rgba(255,255,255,.16) 45%,rgba(255,255,255,.05) 60%,transparent);transform:translateX(-140%) skewX(-12deg)}
/* V3.5.4: the sweep restarts on every opening (WebKit keeps the hidden window rendered, so a one-shot sweep ran unseen). */
.lunar-dock[data-open=true]>.moon-cycle>.moon-cycle-head::after{animation:wspSheen 1.7s .25s cubic-bezier(.3,.6,.2,1) 1 both}
@keyframes wspSheen{to{transform:translateX(330%) skewX(-12deg)}}
${S} .moon-cycle-title{text-shadow:0 0 10px rgba(190,212,255,.35)}
${S} .moon-cycle-title img{filter:drop-shadow(0 0 5px rgba(214,230,255,.55))}
${S} .moon-cycle-length{color:#c5d3e4}
/* Current phase: its own small glass tile with rim light and a glowing floor line. */
${S} .moon-cycle-item.is-current{position:relative;border:1px solid transparent;
 background:linear-gradient(165deg,rgba(255,255,255,.10),rgba(255,255,255,.02) 55%,rgba(170,196,255,.05)) padding-box,rgba(14,20,34,.55) padding-box;
 box-shadow:inset 0 1px 0 rgba(255,255,255,.4),inset 0 0 14px rgba(170,200,255,.12),0 0 13px 3px rgba(173,208,255,calc(var(--lunar-halo,0)*.62)),0 0 27px 7px rgba(137,181,240,calc(var(--lunar-halo,0)*.35)),0 8px 16px rgba(0,0,0,.35)}
${S} .moon-cycle-item.is-current::before{content:"";position:absolute;inset:-1px;border-radius:inherit;padding:1px;pointer-events:none;
 background:linear-gradient(160deg,rgba(255,255,255,.85),rgba(170,192,228,.3) 38%,rgba(118,140,180,.22) 62%,rgba(236,243,255,.75));
 -webkit-mask:linear-gradient(#000 0 0) content-box,linear-gradient(#000 0 0);-webkit-mask-composite:xor;mask:linear-gradient(#000 0 0) content-box exclude,linear-gradient(#000 0 0)}
${S} .moon-cycle-item.is-current::after{content:"";position:absolute;left:18%;right:18%;bottom:-1px;height:2px;border-radius:2px;pointer-events:none;background:radial-gradient(ellipse at 50% 50%,rgba(255,255,255,.95),rgba(200,222,255,.35) 45%,transparent 75%)}
${S} .moon-cycle-img{filter:drop-shadow(0 0 7px rgba(205,225,255,.28)) drop-shadow(0 2px 3px rgba(0,0,0,.45))}
${S} .moon-cycle-item.is-current .moon-cycle-img{filter:drop-shadow(0 0 10px rgba(214,232,255,calc(.35 + var(--lunar-halo,0)*.4))) drop-shadow(0 2px 3px rgba(0,0,0,.45))}
${S} .moon-cycle-current{text-shadow:0 0 8px rgba(190,214,255,.25)}
@media (prefers-reduced-motion:reduce){${S}::after{animation:none}${S}>.moon-cycle-head::after{animation:none;display:none}}
@supports not ((backdrop-filter:blur(1px)) or (-webkit-backdrop-filter:blur(1px))){${S}{background:linear-gradient(116deg,transparent 16%,rgba(255,255,255,.07) 25%,transparent 40%) padding-box,linear-gradient(160deg,rgba(22,30,48,.97),rgba(8,12,24,.98) 52%,rgba(18,25,42,.97)) padding-box}}
`;

/* V3.5.1/V3.5.3: the lunar chevron can be moved along the bottom edge of the sun/moon area in every preset.
   Press and drag sideways right away (no hold); a short tap still opens the phases. The position is kept per
   device and preset as a fraction of the panel width and is nudged off the event texts when a free spot is close by.
   Touch: no image callout, image drag or text selection on the chevron, the gesture belongs to the button. */
export const lunarDragCSS=`.sky-panel .lunar-toggle[data-lunar-toggle]{translate:var(--lunar-shift,0px) 0;touch-action:none;cursor:grab;-webkit-touch-callout:none;-webkit-user-select:none;user-select:none}
.sky-panel .lunar-toggle[data-lunar-toggle] img{-webkit-user-drag:none;user-drag:none;pointer-events:none}
.overview:not([data-preset=one_pager]) .sky-panel .lunar-dock>.lunar-toggle[data-lunar-toggle]{width:auto;margin-inline:auto;padding-inline:14px}
.sky-panel .lunar-toggle[data-lunar-toggle].lunar-dragging{cursor:grabbing;filter:drop-shadow(0 0 8px #edc66dcc) brightness(1.12)}
@media(prefers-reduced-motion:no-preference){.sky-panel .lunar-toggle[data-lunar-toggle]:not(.lunar-dragging){transition:translate .18s ease}}
/* V3.6.1: Master preset — the full-width lunar window opens upwards over the sky area like in the One-Pager, so the
   card keeps its height. Applied only when the window fits inside the sky panel (data-lunar-up, set by syncLunarUp);
   otherwise the original in-flow layout stays. */
.overview[data-preset=master] .sky-panel .lunar-dock[data-lunar-up]{position:relative;z-index:8}
.overview[data-preset=master] .sky-panel .lunar-dock[data-lunar-up]>.moon-cycle{display:block;position:absolute;left:0;right:0;bottom:calc(100% + 6px);z-index:1;margin:0;transform:translateY(12px);opacity:0;visibility:hidden;pointer-events:none;transition:opacity .24s ease,transform .24s ease,visibility 0s linear .24s}
.overview[data-preset=master] .sky-panel .lunar-dock[data-lunar-up][data-open=true]>.moon-cycle{transform:translateY(0);opacity:1;visibility:visible;pointer-events:auto;transition:opacity .24s ease,transform .24s ease}
@media(prefers-reduced-motion:reduce){.overview[data-preset=master] .sky-panel .lunar-dock[data-lunar-up]>.moon-cycle{transition:none}}
/* V3.6.4: Sonne & Mond header — the operator's sun and moon emblems head their columns, the info-i sits in the middle. */
.sky-panel .skytitle[data-sky-title=pair]{display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);align-items:center;gap:8px}
.sky-panel .skytitle[data-sky-title=pair]>.sky-side{display:flex;align-items:center;gap:clamp(6px,1.2cqw,14px);min-width:0;white-space:nowrap;font-size:var(--sky-name,14px);letter-spacing:var(--sky-name-ls,.12em)}
.sky-panel .skytitle[data-sky-title=pair]>.sky-moon{justify-content:flex-end}
.sky-panel .skytitle[data-sky-title=pair]>[data-info]{justify-self:center}
.sky-panel .skytitle .sky-emblem{width:var(--sky-emblem,56px);height:var(--sky-emblem,56px);flex:none;object-fit:contain;filter:drop-shadow(0 2px 4px #0009)}
/* V3.6.4: Beaufort description engraved like the panel titles instead of the heavy sans gold. */
.wind-module [data-beaufort] .beaufort-description.metal-gold{font-family:Georgia,'Times New Roman',serif;font-variant:small-caps;font-weight:600;letter-spacing:.07em;background:linear-gradient(180deg,#fff0c8 0%,#f1d395 48%,#c9a463 100%);-webkit-background-clip:text;background-clip:text;color:transparent;-webkit-text-fill-color:transparent;filter:drop-shadow(0 1px 0 #3b2a1199)}
/* V3.6.4: One-Pager compass about a third larger in every size step and fit mode. */
.overview[data-preset=one_pager] .wind-module.wind-module .windbody[data-size=compact] .dial{max-width:92px}
.overview[data-preset=one_pager] .wind-module.wind-module .windbody[data-size=premium] .dial{max-width:132px}
.overview[data-preset=one_pager] .wind-module.wind-module .windbody[data-size=maximized] .dial{max-width:190px}
.overview[data-preset=one_pager][data-one-tight=true] .wind-module.wind-module .windbody[data-size=compact] .dial{max-width:78px}
.overview[data-preset=one_pager][data-one-tight=true] .wind-module.wind-module .windbody[data-size=premium] .dial{max-width:106px}
.overview[data-preset=one_pager][data-one-tight=true] .wind-module.wind-module .windbody[data-size=maximized] .dial{max-width:138px}
.overview[data-preset=one_pager][data-one-ultra=true] .wind-module.wind-module .windbody[data-size=compact] .dial{max-width:68px}
.overview[data-preset=one_pager][data-one-ultra=true] .wind-module.wind-module .windbody[data-size=premium] .dial{max-width:90px}
.overview[data-preset=one_pager][data-one-ultra=true] .wind-module.wind-module .windbody[data-size=maximized] .dial{max-width:116px}
.overview[data-preset=one_pager][data-one-wide=true] .wind-module.wind-module .windbody[data-size=compact] .dial{max-width:58px}
.overview[data-preset=one_pager][data-one-wide=true] .wind-module.wind-module .windbody[data-size=premium] .dial{max-width:78px}
.overview[data-preset=one_pager][data-one-wide=true] .wind-module.wind-module .windbody[data-size=maximized] .dial{max-width:98px}
.overview[data-preset=one_pager][data-one-fit=true] .wind-module.wind-module .windbody[data-size]{--fit-dial:96px}
.overview[data-preset=one_pager][data-one-fit=true] .wind-module.wind-module .windbody[data-size=compact]{--fit-dial:74px}
.overview[data-preset=one_pager][data-one-fit=true] .wind-module.wind-module .windbody[data-size=maximized]{--fit-dial:118px}
/* V3.6.5: the operator's gold brand lockup replaces the typeset wordmark, emblem line and edition (kept for screen readers). */
.shell>header>.aie-brand.wsp-brand-lockup>.wsp-brand-stack>.wsp-brand-lockup-img{display:block;width:100%;max-width:214px;height:auto;object-fit:contain;filter:drop-shadow(0 2px 3px #0008)}
.shell>header>.aie-brand.wsp-brand-lockup>.wsp-brand-stack:has(>.wsp-brand-lockup-img)>:is(.wsp-wordmark,.wsp-emblem-line,.wsp-edition){position:absolute!important;width:1px!important;height:1px!important;margin:-1px!important;padding:0!important;overflow:hidden!important;clip:rect(0 0 0 0)!important;white-space:nowrap!important;border:0!important}/* V3.6.6 Gläserne Instrumente (operator option, Wetterdarstellung): every instrument tile becomes the lunar window's
   glass, more open, so the sky layer behind the tiles (stars, shooting stars, meteors, aurora, clouds) stays visible and
   glides on behind the instruments instead of ending at the tile edge. Off = the original opaque tiles, unchanged. */
.shell[data-glass-instruments=on] :is(section.panel,.view-hero,.detail-panel,.detail-card){
 background:linear-gradient(116deg,transparent 16%,rgba(255,255,255,.06) 25%,rgba(255,255,255,.016) 33%,transparent 40%),
  linear-gradient(116deg,transparent 53%,rgba(255,255,255,.028) 57%,transparent 62%),
  radial-gradient(140% 50% at 50% 0%,rgba(255,255,255,.07),transparent 58%),
  linear-gradient(0deg,rgba(186,208,255,.055),transparent 24%),
  radial-gradient(120% 75% at 50% -12%,rgba(150,176,228,.11),transparent 62%),
  linear-gradient(160deg,rgba(22,32,50,.46),rgba(8,13,25,.54) 52%,rgba(18,26,43,.5))!important;
 -webkit-backdrop-filter:blur(.6px) saturate(1.3);backdrop-filter:blur(.6px) saturate(1.3);
 border-color:rgba(214,228,255,.34)!important;
 box-shadow:0 0 1px rgba(255,255,255,.55),0 0 10px rgba(172,198,255,.14),0 10px 26px rgba(0,0,0,.42),inset 0 1px 0 rgba(255,255,255,.42),inset 0 -1px 0 rgba(255,255,255,.12),inset 1px 0 0 rgba(255,255,255,.08),inset -1px 0 0 rgba(255,255,255,.06),inset 0 0 30px rgba(160,186,255,.07)!important}
.shell[data-glass-instruments=on] :is(section.panel,.view-hero,.detail-panel,.detail-card)>.ambient-sky{opacity:.55}
.shell[data-glass-instruments=on] section.panel .climate-status{background:linear-gradient(160deg,rgba(255,255,255,.07),rgba(255,255,255,.015) 55%),rgba(10,17,30,.42)!important}
@media (prefers-reduced-transparency:reduce){.shell[data-glass-instruments=on] :is(section.panel,.view-hero,.detail-panel,.detail-card){-webkit-backdrop-filter:none;backdrop-filter:none}}
/* V3.6.6 (operator): period buttons under the tiles — the carousel's gold chevron, pointing down, on a large touch
   zone (right third of the button) that opens the period choice; the rest of the button keeps tap = next period. */
.period{position:relative}
.period.period>ha-icon{position:absolute!important;font-size:0!important;line-height:0!important;top:0;right:0;bottom:0;width:34%;min-width:44px;margin:0!important;display:block!important;--mdc-icon-size:0px;color:transparent!important;-webkit-text-fill-color:transparent;cursor:pointer;border-radius:0 7px 7px 0;
 background:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 40 24'%3E%3Cdefs%3E%3ClinearGradient id='g' x1='0' y1='0' x2='1' y2='1'%3E%3Cstop offset='0' stop-color='%23fff1ce'/%3E%3Cstop offset='.3' stop-color='%23e9cf96'/%3E%3Cstop offset='.55' stop-color='%238f6a3c'/%3E%3Cstop offset='.78' stop-color='%23f3dcb0'/%3E%3Cstop offset='1' stop-color='%2376502e'/%3E%3C/linearGradient%3E%3C/defs%3E%3Cpath d='M5 6 L20 19 L35 6' fill='none' stroke='url(%23g)' stroke-width='4.6' stroke-linecap='round' stroke-linejoin='round'/%3E%3Cpath d='M5 6 L20 19 L35 6' fill='none' stroke='%23fff5cd' stroke-opacity='.5' stroke-width='1.1' stroke-linecap='round' stroke-linejoin='round' transform='translate(-.6 -.6)'/%3E%3C/svg%3E") no-repeat calc(100% - 24px) 50%/18px 11px;border-left:1px solid rgba(233,207,150,.16);-webkit-tap-highlight-color:transparent}
.period.period>ha-icon:hover{background-color:rgba(233,207,150,.07)}
.period.period>ha-icon:active{background-size:15px 9px}
/* every button under the tiles takes the Wind tile's period button as its pattern (height, type size, padding) */
.overview:not([data-preset=one_pager]) .grid :is(.period,.wind-history-head){min-height:33px;height:33px;box-sizing:border-box;padding:0 10px;font-size:12px;letter-spacing:.065em;align-items:center}
/* period choice window: the lunar window's glass, heading indented, choices like the Wind tile's period button */
.menu:has(>.menubox>.choice[data-choice])>.menubox{border:2px solid transparent!important;border-radius:22px!important;padding:14px 16px 16px!important;
 background:linear-gradient(116deg,transparent 16%,rgba(255,255,255,.075) 25%,rgba(255,255,255,.02) 33%,transparent 40%) padding-box,
  radial-gradient(140% 50% at 50% 0%,rgba(255,255,255,.085),transparent 58%) padding-box,
  linear-gradient(0deg,rgba(186,208,255,.07),transparent 24%) padding-box,
  radial-gradient(120% 75% at 50% -12%,rgba(150,176,228,.14),transparent 62%) padding-box,
  linear-gradient(160deg,rgba(22,30,48,.9),rgba(8,12,24,.93) 52%,rgba(18,25,42,.91)) padding-box,conic-gradient(from 200deg at 50% 50%,#fff,rgba(196,214,244,.62) 9%,rgba(128,148,184,.42) 20%,rgba(232,240,255,.9) 31%,rgba(146,166,202,.46) 43%,rgba(120,140,176,.38) 56%,rgba(246,250,255,.98) 69%,rgba(150,170,206,.46) 81%,#fff) border-box!important;
 -webkit-backdrop-filter:blur(16px) saturate(1.35);backdrop-filter:blur(16px) saturate(1.35);
 box-shadow:0 0 1px rgba(255,255,255,.7),0 0 6px rgba(226,236,255,.38),0 0 20px rgba(172,198,255,.3),0 0 64px rgba(120,152,226,.13),0 22px 48px rgba(0,0,0,.58),inset 0 1px 0 rgba(255,255,255,.42),inset 0 0 36px rgba(160,186,255,.09)!important;display:flex;flex-direction:column;gap:8px}
.menu:has(>.menubox>.choice[data-choice])>.menubox>.menutitle{padding:2px 4px 10px 18px!important;margin:0 0 2px!important;background:linear-gradient(90deg,transparent 2%,rgba(226,236,255,.42) 50%,transparent 98%) bottom/100% 1px no-repeat!important;border:0!important;text-shadow:0 0 10px rgba(190,212,255,.35)}
.menu:has(>.menubox>.choice[data-choice])>.menubox>.choice{min-height:33px!important;height:33px;box-sizing:border-box;margin:0!important;padding:0 12px!important;font-size:12px!important;letter-spacing:.065em!important;display:flex;align-items:center;justify-content:flex-start}
/* V3.6.6: wind values stay beside the compass down to 280 px (the stacked layout made the whole Master row far too tall) */
@container windmain (min-width:280px) and (max-width:360px){
 .overview:not([data-preset=one_pager]) .wind-module .windbody[data-size]{grid-template-columns:minmax(0,1fr) minmax(112px,auto)!important;grid-template-areas:'dial values'!important;gap:8px!important}
 .overview:not([data-preset=one_pager]) .wind-module .windbody[data-side=left][data-size]{grid-template-columns:minmax(112px,auto) minmax(0,1fr)!important;grid-template-areas:'values dial'!important}
 .overview:not([data-preset=one_pager]) .wind-module .windbody[data-size=premium] .dial{max-width:150px}
 .overview:not([data-preset=one_pager]) .wind-module .windbody[data-size=maximized] .dial{max-width:100%}
 .overview:not([data-preset=one_pager]) .wind-module .windread .reading{font-size:20px}
 .overview:not([data-preset=one_pager]) .wind-module .windread [data-beaufort]{white-space:normal}}
/* V3.6.6: tiles without empty rows — the line key under a tile chart repeats what the chart and its axis labels show */
.overview:not([data-preset=one_pager]) .grid>.panel .summary .series-key{display:none!important}
/* titles keep the ß (uppercase would turn Außenklima into AUSSENKLIMA) */
.wsp-eszett{text-transform:none!important}
/* V3.6.6: all chevrons of the tile buttons are the carousel's gold chevron, inset from the right edge */
.wind-history-head{position:relative}
.wind-history-head.wind-history-head>span{position:absolute;top:0;right:0;bottom:0;width:56px;font-size:0;color:transparent;background:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 40'%3E%3Cdefs%3E%3ClinearGradient id='g' x1='0' y1='0' x2='1' y2='1'%3E%3Cstop offset='0' stop-color='%23fff1ce'/%3E%3Cstop offset='.3' stop-color='%23e9cf96'/%3E%3Cstop offset='.55' stop-color='%238f6a3c'/%3E%3Cstop offset='.78' stop-color='%23f3dcb0'/%3E%3Cstop offset='1' stop-color='%2376502e'/%3E%3C/linearGradient%3E%3C/defs%3E%3Cpath d='M6 5 L19 20 L6 35' fill='none' stroke='url(%23g)' stroke-width='4.6' stroke-linecap='round' stroke-linejoin='round'/%3E%3Cpath d='M6 5 L19 20 L6 35' fill='none' stroke='%23fff5cd' stroke-opacity='.5' stroke-width='1.1' stroke-linecap='round' stroke-linejoin='round' transform='translate(-.6 -.6)'/%3E%3C/svg%3E") no-repeat calc(100% - 26px) 50%/11px 18px}
/* history view: the gust link is a compact gold-framed button (not full width) with the same chevron */
.detail .hint[data-open].wsp-chev-link{display:inline-flex!important;align-items:center;align-self:flex-start;justify-self:start;width:auto!important;max-width:min(280px,100%);min-height:33px;box-sizing:border-box;padding:0 48px 0 14px!important;margin:6px 0!important;font-size:12px!important;letter-spacing:.065em;position:relative;white-space:nowrap}
.detail .hint[data-open].wsp-chev-link>.wsp-chev{position:absolute;top:0;right:0;bottom:0;width:44px;background:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 40'%3E%3Cdefs%3E%3ClinearGradient id='g' x1='0' y1='0' x2='1' y2='1'%3E%3Cstop offset='0' stop-color='%23fff1ce'/%3E%3Cstop offset='.3' stop-color='%23e9cf96'/%3E%3Cstop offset='.55' stop-color='%238f6a3c'/%3E%3Cstop offset='.78' stop-color='%23f3dcb0'/%3E%3Cstop offset='1' stop-color='%2376502e'/%3E%3C/linearGradient%3E%3C/defs%3E%3Cpath d='M6 5 L19 20 L6 35' fill='none' stroke='url(%23g)' stroke-width='4.6' stroke-linecap='round' stroke-linejoin='round'/%3E%3Cpath d='M6 5 L19 20 L6 35' fill='none' stroke='%23fff5cd' stroke-opacity='.5' stroke-width='1.1' stroke-linecap='round' stroke-linejoin='round' transform='translate(-.6 -.6)'/%3E%3C/svg%3E") no-repeat calc(100% - 20px) 50%/10px 16px}
/* back button: a roomier frame and a smaller, airier label */
.detail .detailtop button[data-back],.detail button[data-back]{min-height:40px;box-sizing:border-box;padding:4px 18px 4px 12px!important;gap:8px;font-size:13px!important;letter-spacing:.09em!important;display:inline-flex!important;align-items:center}
`;
/* V3.6.6: Gläserne Instrumente — stored per browser and card next to the weather display choice; YAML default
   weather_effects.glass_instruments (off when absent). */
function glassInstrumentsKey(card){return (card._weatherEngineKey?.()||'wsp.weather.engine:card').replace('wsp.weather.engine:','wsp.glass.instruments:');}
export function glassInstrumentsOn(card){let v=null;try{v=localStorage.getItem(glassInstrumentsKey(card));}catch{}return v==='on'?true:v==='off'?false:card._config?.weather_effects?.glass_instruments===true;}
export function syncGlassInstruments(card){const shell=card.shadowRoot?.querySelector('.shell');if(!shell)return;const v=glassInstrumentsOn(card)?'on':'off';if(shell.dataset.glassInstruments!==v)shell.dataset.glassInstruments=v;}
export function setGlassInstruments(card,on){try{localStorage.setItem(glassInstrumentsKey(card),on?'on':'off');}catch{}syncGlassInstruments(card);card._coverageMask?.invalidate?.();}
function lunarShiftKey(card){const c=card._yamlConfig||card._config||{};return 'wsp.lunar.shift:'+JSON.stringify([c.storage_key||c.title||'Wetterstation',card._preset||'']);}
function lunarBounds(card,btn){
 const panel=btn.closest('.sky-panel');if(!panel)return null;
 const shift=parseFloat(btn.style.getPropertyValue('--lunar-shift'))||0,r=btn.getBoundingClientRect(),p=panel.getBoundingClientRect();
 const base={left:r.left-shift,right:r.right-shift,top:r.top,bottom:r.bottom};
 if(r.width>p.width*.6)return null; // full-width toggle (non-One-Pager presets): nothing to move
 return {panel:p,base,min:p.left+8-base.left,max:p.right-8-base.right};
}
function lunarFree(card,btn,b,shift){
 const left=b.base.left+shift,right=b.base.right+shift;
 for(const ev of card.shadowRoot.querySelectorAll('.sky-panel .sky-bottom .event-item')){const e=ev.getBoundingClientRect();if(!e.width)continue;
  if(left<e.right+4&&right>e.left-4&&b.base.top<e.bottom&&b.base.bottom>e.top)return false;}
 return true;
}
function lunarSnap(card,btn,b,shift){
 shift=Math.max(b.min,Math.min(b.max,shift));if(lunarFree(card,btn,b,shift))return shift;
 // Nudge to a nearby free spot (up to 64 px); where the event row leaves no room the operator's chosen position wins.
 for(let d=4;d<=64;d+=4){for(const s of [shift-d,shift+d]){if(s>=b.min&&s<=b.max&&lunarFree(card,btn,b,s))return s;}}
 return shift;
}
function setLunarShift(btn,shift){const v=Math.round(shift)+'px';if(btn.style.getPropertyValue('--lunar-shift')!==v)btn.style.setProperty('--lunar-shift',v);}
/* V3.6.1: decide per layout whether the Master window can open upwards inside the sky panel. */
export function syncLunarUp(card){
 const root=card.shadowRoot,ov=root?.querySelector('.overview'),dock=root?.querySelector('.sky-panel .lunar-dock'),sky=dock?.closest('.sky-panel'),cyc=dock?.querySelector('.moon-cycle');
 if(!dock||!cyc)return;
 if(ov?.dataset.preset!=='master'){if(dock.hasAttribute('data-lunar-up'))dock.removeAttribute('data-lunar-up');return;}
 const was=dock.hasAttribute('data-lunar-up');if(!was)dock.setAttribute('data-lunar-up','');
 const room=dock.getBoundingClientRect().top-sky.getBoundingClientRect().top-10,need=cyc.offsetHeight;
 const fits=need>0&&need<=room;if(!fits)dock.removeAttribute('data-lunar-up');
 if(was!==fits)card._coverageMask?.invalidate?.();
}
/* V3.6.4: every panel title shares one size. Wind and Außenklima size their titles against their own module container
   (cqw), which made "Wind" smaller in Master and larger in the One-Pager; they now take the reference panel's computed
   title size. The sun/moon header uses the same title size and the reference panel's emblem size. */
/* V3.6.6: gold chevron for text links that end in "›" (gust history in the history view); text stays readable. */
function goldChevronLinks(root){for(const b of root?.querySelectorAll('.detail .hint[data-open]')||[]){const t=b.textContent;if(b.querySelector('.wsp-chev')||!/›\s*$/.test(t))continue;b.textContent=t.replace(/\s*›\s*$/,'');const c=document.createElement('span');c.className='wsp-chev';c.setAttribute('aria-hidden','true');b.append(c);b.classList.add('wsp-chev-link');}}
/* V3.6.6: keep ß in uppercase titles (CSS uppercase maps ß to SS); the text content stays unchanged. */
function keepEszett(root){for(const n of root?.querySelectorAll('.panel-header .name,.skytitle span,.instrument-heading .name')||[]){if(n.children.length||!n.textContent.includes('ß'))continue;const t=n.textContent;n.textContent='';for(const [k,part] of t.split('ß').entries()){if(k){const e=document.createElement('span');e.className='wsp-eszett';e.textContent='ß';n.append(e);}n.append(part);}}}
export function syncPanelHeads(card){
 const root=card.shadowRoot,ref=root?.querySelector('.grid>.panel:not(.wind-module):not(.humidity-module) .panel-header .name');
 const odd=[...(root?.querySelectorAll('.grid>.panel:is(.wind-module,.humidity-module) .panel-header .name')||[])],sky=root?.querySelector('.sky-panel .skytitle[data-sky-title=pair]');
 if(!ref){for(const n of odd){n.style.removeProperty('font-size');n.style.removeProperty('letter-spacing');}return;}
 for(const n of odd){n.style.removeProperty('font-size');n.style.removeProperty('letter-spacing');}
 const cs=getComputedStyle(ref),size=cs.fontSize,ls=cs.letterSpacing;
 for(const n of odd){if(getComputedStyle(n).fontSize!==size)n.style.setProperty('font-size',size);if(getComputedStyle(n).letterSpacing!==ls)n.style.setProperty('letter-spacing',ls);}
 if(sky){const icon=ref.closest('.panel-header')?.querySelector('.instrument-icon,.medal'),w=icon?Math.round(icon.getBoundingClientRect().width):0,fit=root.querySelector('.overview[data-preset=one_pager]');
  const e=Math.max(22,Math.min(fit?30:80,w||56));sky.style.setProperty('--sky-emblem',e+'px');sky.style.setProperty('--sky-name',size);sky.style.setProperty('--sky-name-ls',ls);}
}
export function bindLunarDrag(card){
 const root=card.shadowRoot,btn=root?.querySelector('.sky-panel [data-lunar-toggle]');syncGlassInstruments(card);keepEszett(root);goldChevronLinks(root);if(!btn)return;
 syncLunarUp(card);syncPanelHeads(card);
 if(!root._lunarDragBound){root._lunarDragBound=true;let drag=null;
  root.addEventListener('pointerdown',e=>{const t=e.target.closest?.('[data-lunar-toggle]');if(!t||e.button!==0)return;const start=parseFloat(t.style.getPropertyValue('--lunar-shift'))||0;drag={t,x:e.clientX,y:e.clientY,start,armed:false,id:e.pointerId};});
  root.addEventListener('pointermove',e=>{if(!drag)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
   if(!drag.armed){if(Math.abs(dx)<10||Math.abs(dx)<Math.abs(dy)*1.2){if(Math.abs(dy)>14)drag=null;return;}if(!lunarBounds(card,drag.t)){drag=null;return;}drag.armed=true;drag.t.classList.add('lunar-dragging');try{drag.t.setPointerCapture(drag.id);}catch{}}
   e.preventDefault();const b=lunarBounds(card,drag.t);if(b)setLunarShift(drag.t,Math.max(b.min,Math.min(b.max,drag.start+dx)));});
  root.addEventListener('dragstart',e=>{if(e.target.closest?.('[data-lunar-toggle]'))e.preventDefault();});
  const end=()=>{if(!drag)return;const {t,armed}=drag;drag=null;if(!armed)return;t.classList.remove('lunar-dragging');card._lunarDragged=true;setTimeout(()=>{card._lunarDragged=false;},400);
   const b=lunarBounds(card,t);if(!b)return;const shift=lunarSnap(card,t,b,parseFloat(t.style.getPropertyValue('--lunar-shift'))||0);setLunarShift(t,shift);
   try{localStorage.setItem(lunarShiftKey(card),String(+(shift/Math.max(1,b.panel.width)).toFixed(4)));}catch{}};
  for(const type of ['pointerup','pointercancel','lostpointercapture'])root.addEventListener(type,end);
  root.addEventListener('click',e=>{if(card._lunarDragged&&e.target.closest?.('[data-lunar-toggle]')){e.preventDefault();e.stopImmediatePropagation();}},true);
  root.addEventListener('contextmenu',e=>{if(e.target.closest?.('[data-lunar-toggle]'))e.preventDefault();});
  // Re-apply the stored position when the sun/moon area is laid out or resized.
  if(typeof ResizeObserver==='function'){let w=0;root._lunarObserver=new ResizeObserver(()=>{if(root._lunarFrame)return;/* V3.6.6: next frame, never inside the observer callback (WebKit ResizeObserver loop) */root._lunarFrame=requestAnimationFrame(()=>{root._lunarFrame=0;const panel=root.querySelector('.sky-panel'),now=Math.round(panel?.getBoundingClientRect().width||0);if(now!==w){w=now;bindLunarDrag(card);}});});const panel=root.querySelector('.sky-panel');if(panel)root._lunarObserver.observe(panel);}
  // V3.6.1: follow preset changes, and keep an upward-opening Master window fully in view when it opens.
  const ov=root.querySelector('.overview');if(ov&&typeof MutationObserver==='function'){root._lunarPresetObserver=new MutationObserver(()=>syncLunarUp(card));root._lunarPresetObserver.observe(ov,{attributes:true,attributeFilter:['data-preset']});}
  root.addEventListener('click',e=>{if(!e.target.closest?.('[data-lunar-toggle]'))return;setTimeout(()=>{const dock=root.querySelector('.sky-panel .lunar-dock[data-lunar-up][data-open=true]'),cyc=dock?.querySelector('.moon-cycle');if(!cyc)return;const top=cyc.getBoundingClientRect().top-(parseFloat(cyc.style.translate)||0);if(top<0)try{cyc.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});}catch{}},0);});
 }
 // V3.6.1: a re-rendered sun/moon area gets observed again (preset changes rebuild it).
 const skyNow=root.querySelector('.sky-panel');if(root._lunarObserver&&skyNow&&root._lunarObserved!==skyNow){root._lunarObserver.disconnect();root._lunarObserver.observe(skyNow);root._lunarObserved=skyNow;}
 if(btn.classList.contains('lunar-dragging')||btn.hidden)return;
 let fraction=0;try{fraction=Number(localStorage.getItem(lunarShiftKey(card)))||0;}catch{}
 if(!fraction){if(btn.style.getPropertyValue('--lunar-shift'))btn.style.removeProperty('--lunar-shift');return;}
 const b=lunarBounds(card,btn);if(!b||!b.panel.width)return;setLunarShift(btn,lunarSnap(card,btn,b,fraction*b.panel.width));
}

/* V3.5.4: transparency switch of the lunar window (gold eye of the sensor overview, bottom right).
   On (default) = weather glass over the window as before; off = the window stays clear (like the system drawer). */
const LUNAR_GLASS_KEY='wsp.lunar.glass';
export const lunarGlassCSS=`.moon-cycle>.wsp-glass-toggle{position:absolute;right:10px;bottom:8px;z-index:6;width:44px;height:44px;margin:0;padding:8px;border:0;border-radius:50%;background:radial-gradient(circle,#0b132266 40%,transparent 72%);display:grid;place-items:center;cursor:pointer;-webkit-tap-highlight-color:transparent}
.moon-cycle>.wsp-glass-toggle img{width:28px;height:28px;object-fit:contain;filter:drop-shadow(0 1px 2px #000c);transition:transform .15s,filter .15s}
.moon-cycle>.wsp-glass-toggle:hover img{filter:drop-shadow(0 0 5px #f4c368aa) brightness(1.12)}
.moon-cycle>.wsp-glass-toggle:active img{transform:scale(.9)}
.moon-cycle>.wsp-glass-toggle:focus-visible{outline:2px solid #e9cf96;outline-offset:1px}`;
function lunarGlassOn(){try{return localStorage.getItem(LUNAR_GLASS_KEY)!=='off'}catch{return true}}
export function bindLunarGlass(card){
 const root=card.shadowRoot,cycle=root?.querySelector('.sky-panel .moon-cycle');if(!cycle)return;
 let btn=cycle.querySelector(':scope>.wsp-glass-toggle');
 if(!btn){const ref=cycle.querySelector('img')?.getAttribute('src')||'';if(!ref)return;btn=document.createElement('button');btn.type='button';btn.className='wsp-glass-toggle';btn.dataset.lunarGlass='';btn.innerHTML='<img alt="">';btn.dataset.base=ref.replace(/[^/]*$/,'');cycle.append(btn);}
 if(!root._lunarGlassBound){root._lunarGlassBound=true;root.addEventListener('click',e=>{const t=e.target.closest?.('[data-lunar-glass]');if(!t)return;e.preventDefault();e.stopImmediatePropagation();try{localStorage.setItem(LUNAR_GLASS_KEY,lunarGlassOn()?'off':'on')}catch{}bindLunarGlass(card);card._coverageMask?.invalidate?.();},true);}
 const on=lunarGlassOn(),src=btn.dataset.base+(on?'sensor-eye-open.png':'sensor-eye-closed.png'),label='Wettereffekte auf dem Mondfenster: '+(on?'an':'aus');
 const img=btn.firstElementChild;if(img.getAttribute('src')!==src)img.setAttribute('src',src);
 if(btn.getAttribute('aria-label')!==label){btn.setAttribute('aria-label',label);btn.title=label+(on?' · antippen für klare Ansicht':' · antippen für Wetterglas');btn.setAttribute('aria-pressed',String(!on));}
 if(on===cycle.hasAttribute('data-glass-clear'))cycle.toggleAttribute('data-glass-clear',!on);
}

