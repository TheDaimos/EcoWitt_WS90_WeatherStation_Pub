import {silvesterWatchSeason,stopSilvesterWatch} from './silvester-watch-season.js?v=3.8.62';
export {syncSilvesterWatch} from './silvester-watch-season.js?v=3.8.62';
/* Original watch artwork © Christian Köhler, Silvester-countdown-pub.
   Miniature choreography from the owner's accepted silver-watch preview. */
export const SILVESTER_LIVE_URL='https://thedaimos.github.io/Silvester-countdown-pub/ac/?sig=newyear';

export function silvesterWatchMarkup(asset,date=new Date()){
 const visible=silvesterWatchSeason(date).visible;
 const image=(name,classes='')=>`<img class="${classes}" src="${asset('silvester-watch-'+name)}" alt="" draggable="false">`;
 const facets=Array.from({length:32},(_,i)=>`<span class="sw-facet" style="--sw-angle:${i*360/32}deg;--sw-light:${.74+.28*(.5+.5*Math.cos(i/32*Math.PI*2-.6))}"></span>`).join('');
 return `<div class="wsp-silvester-ornament" data-silvester-ornament${visible?'':' hidden'}><span class="sw-fireworks-host" data-silvester-fireworks aria-hidden="true"></span><button type="button" class="wsp-silvester-trigger" data-silvester-watch aria-label="Silvester-Taschenuhr öffnen" title="Silvester-Taschenuhr öffnen"><span class="sw-scene" aria-hidden="true"><span class="sw-shadow"></span><span class="sw-camera"><span class="sw-dancer"><span class="sw-turn">${facets}<span class="sw-face sw-rear"><span class="sw-layers sw-crown">${image('case')}</span><span class="sw-backplate"></span><span class="sw-layers">${image('lid')}</span></span><span class="sw-face sw-front"><span class="sw-layers">${image('case')}${image('balance','sw-balance')}${image('hour','sw-hand sw-hour')}${image('minute','sw-hand sw-minute')}${image('second','sw-hand sw-second')}</span></span></span></span></span></span></button></div>`;
}

export function openSilvesterWatch(card,asset){
 const root=card.shadowRoot;
 if(!root)return;
 const existing=root.querySelector('.wsp-silvester-dialog');
 if(existing?.open){existing.querySelector('[data-silvester-close]')?.focus();return;}
 existing?.remove();
 const document=root.ownerDocument,dialog=document.createElement('dialog');
 dialog.className='wsp-silvester-dialog';
 dialog.setAttribute('aria-label','Silvester-Taschenuhr · Live');
 dialog.innerHTML=`<header><span>Silvester-Taschenuhr</span><button type="button" data-silvester-close aria-label="Schließen" autofocus><img src="${asset('close-premium')}" alt=""></button></header><iframe title="Originale Silvester-Taschenuhr · Live" referrerpolicy="no-referrer" sandbox="allow-scripts allow-same-origin"></iframe>`;
 dialog.addEventListener('click',event=>{if(event.target===dialog||event.target.closest?.('[data-silvester-close]'))dialog.close();});
 dialog.addEventListener('keydown',event=>{if(event.key!=='Escape')return;event.preventDefault();event.stopPropagation();dialog.close();});
 dialog.addEventListener('close',()=>{dialog.remove();root.querySelector('[data-silvester-watch]')?.focus({preventScroll:true});},{once:true});
 root.append(dialog);
 dialog.querySelector('iframe').src=SILVESTER_LIVE_URL;
 dialog.showModal();
 dialog.querySelector('[data-silvester-close]').focus({preventScroll:true});
}

export function closeSilvesterWatch(card){
 stopSilvesterWatch(card);
 const dialog=card.shadowRoot?.querySelector('.wsp-silvester-dialog');
 if(!dialog)return;
 if(dialog.open)dialog.close();
 dialog.remove();
}

export const silvesterWatchCSS=`
.shell>header:has(.wsp-silvester-ornament:not([hidden])){position:relative;z-index:12}
.shell>header>.aie-brand.wsp-brand-lockup:has(.wsp-silvester-ornament:not([hidden])){z-index:12}
.wsp-silvester-ornament{position:relative;z-index:12}
.wsp-silvester-ornament[hidden]{display:none}
/* The watch retains its original grid row, hit area and animation. On the two-row
   mobile/tablet header a short, non-warning motto can share the unused right/centre
   part of that row; the weather carousel and following content gain real space. */
@container station (min-width:320px) and (max-width:759px){
 .shell>header:has(>.aie-brand .wsp-silvester-ornament:not([hidden]))>.aie-center:not([hidden]):has(>.wsp-motto[data-compact-motto]:not([data-warn])){margin-top:-18px}
}

.wsp-silvester-trigger{z-index:2}
.sw-fireworks-host{position:absolute;left:50%;bottom:-4px;width:156px;height:120px;transform:translateX(-50%);z-index:1;pointer-events:none;overflow:hidden}
.wsp-silvester-ornament[data-motion-paused=true] .sw-scene *{animation-play-state:paused}
.shell:has(>.weather-glass.wiping)>header [data-silvester-watch]{pointer-events:auto}

.wsp-silvester-ornament{grid-column:1;grid-row:2;display:grid;place-items:center;align-self:start;flex:none;width:100%;max-width:214px;min-width:0;margin:0}
.wsp-silvester-trigger{position:relative;display:block;width:52px;height:52px;flex:none;padding:0;border:0;border-radius:8px;cursor:pointer;background:transparent;color:inherit;-webkit-tap-highlight-color:transparent}
.wsp-silvester-trigger:focus-visible{outline:2px solid #d5e6f8;outline-offset:2px}
.wsp-silvester-trigger .sw-scene{position:absolute;left:0;top:0;width:320px;height:320px;overflow:hidden;transform:scale(.1625);transform-origin:0 0;pointer-events:none}
.sw-camera{position:absolute;inset:0;perspective:700px;perspective-origin:50% 48%}
.sw-shadow{position:absolute;left:50%;top:87%;width:51%;height:7%;background:radial-gradient(ellipse,#020305a6 8%,#08090d55 36%,transparent 73%);transform:translateX(-50%);animation:wsp-sw-shadow 5s infinite}
.sw-dancer{--sw-size:162px;--sw-top:49px;position:absolute;top:19%;left:60px;width:200px;height:211px;transform-style:preserve-3d;transform-origin:50% 79%;animation:wsp-sw-step 5s infinite}
.sw-turn{position:relative;display:block;width:100%;height:100%;transform-style:preserve-3d;transform-origin:50% 125px;animation:wsp-sw-salto 5s infinite}
.sw-face{position:absolute;inset:0;backface-visibility:hidden}.sw-front{transform:translateZ(7px)}.sw-rear{transform:rotateY(180deg) translateZ(7px)}
.sw-layers{position:absolute;display:block;inset:0;overflow:hidden}.sw-layers>img{position:absolute;inset:-5px 0 auto;width:100%;height:auto;max-width:none;user-select:none;pointer-events:none}
.sw-balance{transform-origin:53.5% 37.61%;animation:wsp-sw-balance .42s ease-in-out infinite alternate}.sw-hand{transform-origin:50% 34.51%}.sw-hour{transform:rotate(305deg)}.sw-minute{transform:rotate(60deg)}.sw-second{transform:rotate(212deg)}
.sw-crown{inset:0 0 auto;height:54px}.sw-backplate{position:absolute;top:var(--sw-top);left:calc(50% - var(--sw-size)/2);width:var(--sw-size);aspect-ratio:1;border-radius:50%;background:radial-gradient(circle at 30% 28%,#d2dbe5aa,#64738220 39%,#161a245c 70%),repeating-radial-gradient(circle,#66707a 0 .45px,#717d87 .55px 1.15px);box-shadow:inset 0 0 0 1px #97a1ab,inset 0 0 0 3px #353c47,inset 0 0 0 4px #a0a9b5}
.sw-facet{position:absolute;top:calc(var(--sw-top) + var(--sw-size)/2);left:50%;width:17px;height:14px;backface-visibility:hidden;background:linear-gradient(0deg,#586372,#a7b2c2 10%,#dee5ed 22%,#566170 31%,#8291a3 52%,#d1dae4 71%,#667586 86%,#dee5ee);transform:translate(-50%,-50%) rotateZ(var(--sw-angle)) translateY(calc(var(--sw-size)/-2 + .7px)) rotateX(90deg);filter:brightness(var(--sw-light))}
.sw-dancer,.sw-turn,.sw-shadow{animation-timing-function:cubic-bezier(.45,.02,.4,.98)}
@keyframes wsp-sw-step{0%,100%{transform:translate3d(0,0,0) rotateZ(0)}12%{transform:translate3d(-18px,4px,0) rotateZ(-11deg)}24%{transform:translate3d(18px,3px,0) rotateZ(12deg)}33%{transform:translate3d(-9px,2px,0) rotateZ(-5deg)}39%{transform:translate3d(-7px,8px,0) rotateZ(-8deg);animation-timing-function:cubic-bezier(.2,.62,.48,1)}42%{transform:translate3d(-5px,-5px,0) rotateZ(-5deg);animation-timing-function:cubic-bezier(.17,.48,.42,1)}56%{transform:translate3d(2px,-68px,0) rotateZ(5deg);animation-timing-function:cubic-bezier(.56,0,.89,.56)}71%{transform:translate3d(9px,3px,0) rotateZ(-5deg)}75%{transform:translate3d(9px,9px,0) rotateZ(7deg)}82%{transform:translate3d(4px,-3px,0) rotateZ(-4deg)}90%{transform:translate3d(-5px,2px,0) rotateZ(-3deg)}}
@keyframes wsp-sw-salto{0%{transform:rotateY(-7deg) rotateX(2deg)}12%{transform:rotateY(-23deg) rotateX(-3deg)}24%{transform:rotateY(24deg) rotateX(3deg)}33%{transform:rotateY(-14deg) rotateX(1deg)}39%{transform:rotateY(-28deg) rotateX(5deg)}42%{transform:rotateY(-12deg) rotateX(-13deg);animation-timing-function:cubic-bezier(.31,.22,.58,.76)}56%{transform:rotateY(22deg) rotateX(-184deg);animation-timing-function:cubic-bezier(.32,.23,.58,.8)}70%{transform:rotateY(-7deg) rotateX(-360deg)}76%{transform:rotateY(-12deg) rotateX(-365deg)}85%{transform:rotateY(3deg) rotateX(-355deg)}100%{transform:rotateY(-7deg) rotateX(-358deg)}}
@keyframes wsp-sw-shadow{0%,100%{transform:translateX(-50%)}12%{transform:translateX(calc(-50% - 13px)) scaleX(.91)}24%{transform:translateX(calc(-50% + 13px)) scaleX(.92)}39%{transform:translateX(calc(-50% - 5px)) scale(1.05,1)}56%{transform:translateX(calc(-50% + 2px)) scale(.58,.68);opacity:.46}72%{transform:translateX(calc(-50% + 8px)) scale(1.03,1)}82%{transform:translateX(calc(-50% + 4px)) scale(.84,.9);opacity:.82}}
@keyframes wsp-sw-balance{from{transform:rotate(-210deg)}to{transform:rotate(210deg)}}
.wsp-silvester-dialog{box-sizing:border-box;position:fixed;inset:0;margin:auto;padding:0;border:2px solid #9faebd;border-radius:18px;width:min(calc(100vw - 16px),max(460px,calc((100dvh - 16px) * .66)));height:calc(100dvh - 16px);max-width:none;max-height:none;overflow:hidden;background:#050506;color:#e6ecf5;box-shadow:0 18px 70px #000b}
.wsp-silvester-dialog[open]{display:block}.wsp-silvester-dialog::backdrop{background:#03060be6}
.wsp-silvester-dialog>header{position:absolute;z-index:2;left:0;right:0;top:0;display:flex;align-items:center;justify-content:space-between;gap:12px;padding:6px 10px 18px 16px;background:linear-gradient(#050506e6,#05050699 60%,transparent);font:600 15px/1.3 Georgia,serif;color:#e7edf5cc;pointer-events:none}.wsp-silvester-dialog>header>*{pointer-events:auto}
.wsp-silvester-dialog [data-silvester-close]{display:grid;place-items:center;width:44px;height:44px;flex:none;padding:3px;border:0;background:transparent;cursor:pointer}.wsp-silvester-dialog [data-silvester-close]>img{display:block;width:36px;height:36px;object-fit:contain}.wsp-silvester-dialog [data-silvester-close]:focus-visible{outline:2px solid #c9dcf4;outline-offset:-2px;border-radius:8px}
.wsp-silvester-dialog>iframe{width:100%;height:100%;min-height:0;border:0;background:#050506}
/* V3.9.7: phones and small windows – the watch gets the whole screen (safe areas respected). */
@media (max-width:600px),(max-height:560px){.wsp-silvester-dialog{width:100vw;height:100dvh;border:0;border-radius:0;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)}}
@media(prefers-reduced-motion:reduce){.wsp-silvester-trigger *{animation:none!important}}
`;
