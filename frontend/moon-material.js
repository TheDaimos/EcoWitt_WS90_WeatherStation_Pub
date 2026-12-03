/* Material port from TheDaimos/gewitterradar @ 5798b534dd35f69fc0ba2bf7d8a0d5f0df6b4897.
   moon-legend.js: ensureMoonStyle(), applyMoonMaterial(); legend-instrument.js:
   LEGEND_FRAME_GRADIENTS; legend-hub-view.js: openMoonConfig()/dialog styles.
   WSP geometry and controls are retained. No GR data/provider or Moon logic copied.
   See docs/V2.2.2-MATERIAL-SOURCE.md for the binding visual reference. */
export const moonMaterialCSS=`
.system-controls,.menu{
 --moon-metal-base:#aebdcd;--moon-metal-dark:#354359;--moon-glint:#ecf4ff;--moon-light-rgb:216,233,255;
 --moon-metal-gradient:linear-gradient(130deg,#586c80 0%,#eff8ff 17%,#8197ac 31%,#dce8f1 49%,#455e76 70%,#c8dbe9 88%,#637b90 100%);
 --moon-gold-gradient:linear-gradient(145deg,#e3c17d,#80602d 16%,#f9e3ad 29%,#735024 45%,#ba9144 57%,#ffe5a0 74%,#614723 86%,#cba35c);
 --moon-night-glass:linear-gradient(132deg,transparent 7%,#c3d7f711 18%,transparent 30%,#bdccec08 65%,transparent 78%),radial-gradient(ellipse at 18% 38%,#7b93ba20,transparent 48%),radial-gradient(ellipse at 92% 4%,#bbcce326,transparent 42%),radial-gradient(ellipse at 73% 91%,#6b7eac26,transparent 54%),linear-gradient(126deg,#232b3de8,#0b1122ed 53%,#1f2941e8);
}
.system-drawer{
 box-sizing:border-box;padding:4px;border:1px solid var(--moon-metal-base);border-radius:24px;
 color:#f1f1fa;background:var(--moon-metal-gradient);isolation:isolate;
 box-shadow:0 0 0 1px #081020,0 0 0 2px #c5d8ef59,0 14px 42px #0009,inset 0 1px 2px #fff9,inset 0 -2px 4px #03091499;
 filter:none;
}
.system-drawer::before,.menu .menubox::before{
 content:'';position:absolute;inset:1px;padding:3px;border-radius:inherit;z-index:4;pointer-events:none;
 background:linear-gradient(180deg,#ffffffa3,transparent 18%,#0005 46%,transparent 67%,#ffffff88),var(--moon-metal-gradient);box-shadow:inset 0 0 2px #fff;
 -webkit-mask:linear-gradient(#fff 0 0) content-box,linear-gradient(#fff 0 0);-webkit-mask-composite:xor;mask-composite:exclude;
}
.system-drawer::after,.menu .menubox::after{
 content:'';position:absolute;inset:0;padding:5px;border-radius:inherit;z-index:5;pointer-events:none;
 background:radial-gradient(ellipse 90px 5px at 13% 0,var(--moon-glint),transparent),radial-gradient(ellipse 126px 5px at 76% 0,var(--moon-glint),transparent),radial-gradient(ellipse 5px 56px at 0 12%,var(--moon-glint),transparent),radial-gradient(ellipse 70px 5px at 78% 100%,var(--moon-glint),transparent),radial-gradient(ellipse 55px 4px at 14% 100%,var(--moon-glint),transparent),radial-gradient(circle 24px at 98% 95%,rgba(var(--moon-light-rgb),.5),transparent);
 -webkit-mask:linear-gradient(#fff 0 0) content-box,linear-gradient(#fff 0 0);-webkit-mask-composite:xor;mask-composite:exclude;
}
.system-drawer>.effect-controls{
 border:1px solid var(--moon-metal-base);border-radius:19px;background:var(--moon-night-glass);
 box-shadow:inset 0 0 0 1px var(--moon-metal-dark),inset 0 0 0 3px #aabed41c,inset 0 0 26px #b7c8eb1c,inset 0 -8px 24px #01081538;
 backdrop-filter:blur(22px) saturate(.88);-webkit-backdrop-filter:blur(22px) saturate(.88);
}
.system-tech>div{
 padding:4px 7px;border-radius:9px 5px 5px 9px;
 background:linear-gradient(100deg,#a3b2cb25,#52658117 27%,#0913263d 66%,#53648202);
 box-shadow:inset 1px 0 #ccd8ec58,inset 4px 0 7px #9badcb09,0 2px 4px #0002;
}
.system-drawer .effect-controls>button{
 border:1px solid #bccde16b;background:radial-gradient(ellipse at 25% 0,#eef7ff2b,transparent 65%),linear-gradient(145deg,#60748c66,#17263dbb 60%,#6a7b9240);
 box-shadow:inset 0 1px #f0f7ff88,inset 0 -1px #09132499,0 2px 4px #0004;color:#edf3ff;
}
.system-drawer .effect-controls>button[aria-pressed=true]{border:1px solid transparent;background:linear-gradient(145deg,#35495b,#18263d 65%) padding-box,var(--moon-gold-gradient) border-box;box-shadow:inset 0 1px #fff4,0 0 7px #d5ac6340}
.menu .menubox{
 position:relative;isolation:isolate;box-sizing:border-box;border:4px solid transparent!important;border-radius:24px!important;
 color:#e4ecf5;background:var(--moon-night-glass) padding-box,var(--moon-metal-gradient) border-box!important;
 box-shadow:0 0 0 1px #081020,0 0 0 2px #c5d8ef59,0 14px 42px #0009,inset 0 1px 2px #fff9,inset 0 -2px 4px #03091499!important;
 backdrop-filter:blur(22px) saturate(.88);-webkit-backdrop-filter:blur(22px) saturate(.88);
}
.menu .menutitle{
 background:linear-gradient(110deg,#939fb733,#27334b9c 57%,#8190ab1f);
 border-bottom:1px solid #c5d0e866;box-shadow:inset 0 1px #fff5,0 1px 0 #081020b3,0 3px 12px #0003;
 color:#edf3ff;text-shadow:0 -1px 0 #eff7ff26,0 2px 3px #0008;
}
.menu .aie-setting input,.menu .aie-setting select{
 min-height:44px;border:1px solid #9eb8cc80;border-radius:10px;
 background:linear-gradient(155deg,#344d6399,#10283ee0 45%,#0b2037);box-shadow:inset 0 1px #f0faff26,0 2px 5px #0004;color:#edf7ff;
}
.menu .aie-menu-nav button,.menu .aie-setting button{min-height:44px}
.menu .aie-technical summary{min-height:44px;display:flex;align-items:center;color:#dce7f0;cursor:pointer}
.menu .aie-readings>div{border-radius:8px 4px 4px 8px;padding:7px;background:linear-gradient(100deg,#a3b2cb25,#52658117 27%,#0913263d 66%,#53648202);box-shadow:inset 1px 0 #ccd8ec58}
@media(prefers-reduced-motion:reduce){.system-drawer,.system-chevron img{transition:none!important}}
`;
