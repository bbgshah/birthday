// @ts-nocheck
/// <reference types="vite/client" />
// iOS layer for the bedside phone: passcode (0201), home screen, app windows, app switcher and apps.
// Lives inside #phscr (see phone.ts); the lock screen, status bar and Dynamic Island stay as they were.
import tvCss from "./tvos.css?inline";
import weatherApp from "./tvos/apps/weather";
import wikipediaApp from "./tvos/apps/wikipedia";
import spaceApp from "./tvos/apps/space";
import newsApp from "./tvos/apps/news";
import calculatorApp from "./tvos/apps/calculator";
import timerApp from "./tvos/apps/timer";
import tictactoeApp from "./tvos/apps/tictactoe";
import memoryApp from "./tvos/apps/memory";
import mapsApp from "./tvos/apps/maps";
import twitchApp from "./tvos/apps/twitch";
import marketsApp from "./tvos/apps/markets";
import petsApp from "./tvos/apps/pets";
import jokesApp from "./tvos/apps/jokes";
import photosApp from "./tvos/apps/photos";

const CSS = `
#phscr #phapp{z-index:4}
#pho-dim{position:absolute;inset:0;z-index:5;background:#000;opacity:0;pointer-events:none}
#phscr.os #phlk{opacity:0!important;filter:blur(8px)!important;transform:scale(1.06)!important;visibility:hidden;transition:opacity .35s,filter .35s,transform .35s,visibility 0s .35s!important}
#phscr.pc.lit #phlk{opacity:0;filter:blur(10px);transform:scale(.94) translateY(-24u);transition:opacity .4s,filter .45s,transform .5s cubic-bezier(.2,.9,.25,1)}
#phlk.drag{transition:none!important}
#phlk.snap{transition:transform .4s cubic-bezier(.2,.9,.25,1),opacity .4s!important}
#phpc{position:absolute;inset:0;z-index:2;color:#fff;font-family:-apple-system,BlinkMacSystemFont,"SF Pro Text","SF Pro Display","Helvetica Neue",sans-serif;opacity:0;visibility:hidden;pointer-events:none;transform:translateY(46u);transition:opacity .35s,transform .5s cubic-bezier(.2,.9,.25,1),visibility 0s .5s}
#phpc::before{content:"";position:absolute;inset:0;background:rgba(22,6,14,.5);-webkit-backdrop-filter:blur(34px) saturate(1.3);backdrop-filter:blur(34px) saturate(1.3)}
#phscr.pc #phpc{opacity:1;visibility:visible;pointer-events:auto;transform:none;transition-delay:0s}
#phpc .col{position:absolute;top:0;bottom:0;left:0;right:0;margin:auto;width:393u}
.pct{position:absolute;top:104u;left:0;right:0;text-align:center;font-size:21u;font-weight:500}
.pcd{position:absolute;top:158u;left:0;right:0;display:flex;justify-content:center;gap:24u}
.pcd i{width:13u;height:13u;border-radius:50%;border:1.5u solid #fff;box-sizing:border-box;transition:background .12s}
.pcd i.on{background:#fff}
.pcd.sh{animation:phsh .5s cubic-bezier(.36,.07,.19,.97)}
@keyframes phsh{10%,90%{transform:translateX(-4u)}20%,80%{transform:translateX(8u)}30%,50%,70%{transform:translateX(-14u)}40%,60%{transform:translateX(14u)}}
.pk{position:absolute;width:76u;height:76u;border-radius:50%;border:0;padding:0;background:rgba(255,255,255,.2);color:#fff;font:inherit;display:flex;flex-direction:column;align-items:center;justify-content:center;transition:background .45s;-webkit-tap-highlight-color:transparent;cursor:pointer}
.pk:active{background:rgba(255,255,255,.6);transition:none}
.pk b{font-size:34u;font-weight:400;line-height:34u}
.pk small{font-size:10u;font-weight:600;letter-spacing:2.2u;line-height:11u;height:11u;margin-top:1u}
.pcb{position:absolute;bottom:58u;border:0;background:none;color:#fff;font:500 18u -apple-system,BlinkMacSystemFont,sans-serif;width:110u;margin-left:-55u;text-align:center;cursor:pointer;padding:6u 0}
#phos{position:absolute;inset:0;z-index:3;pointer-events:none;color:#fff;font-family:-apple-system,BlinkMacSystemFont,"SF Pro Text","SF Pro Display","Helvetica Neue",sans-serif;-webkit-font-smoothing:antialiased}
#phos .hg{position:absolute;inset:0;opacity:0;visibility:hidden;touch-action:none}
#phos .hg.on{opacity:1;visibility:visible;pointer-events:auto}
#phos .hg.in{animation:phin .6s cubic-bezier(.2,.9,.25,1) both}
@keyframes phin{from{opacity:0;transform:scale(1.2);filter:blur(10px)}to{opacity:1;transform:none;filter:none}}
.pgs{position:absolute;inset:0;display:flex;will-change:transform}
.pg{flex:none;width:100%;position:relative}
.gr,.gd{position:absolute;top:0;bottom:0;left:0;right:0;margin:auto;width:393u;pointer-events:none}
.ic{position:absolute;width:76u;display:flex;flex-direction:column;align-items:center;gap:5u;border:0;background:none;padding:0;color:#fff;font:inherit;cursor:pointer;-webkit-tap-highlight-color:transparent;pointer-events:auto;touch-action:none}
.ib{width:60u;height:60u;border-radius:13.6u;display:flex;align-items:center;justify-content:center;overflow:hidden;position:relative;box-shadow:inset 0 0 0 .5px rgba(255,255,255,.16),0 1u 3u rgba(0,0,0,.25);transition:transform .3s cubic-bezier(.2,.9,.3,1),filter .3s}
.ic:active .ib{transform:scale(.88);filter:brightness(.74);transition-duration:.1s}
.ib svg{width:56%;height:56%;fill:#fff;display:block}
.ib.f svg{width:100%;height:100%}
.ib b{font-size:15u;font-weight:800}
.ic span{font-size:12u;font-weight:500;line-height:14u;max-width:80u;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;text-shadow:0 1u 4u rgba(0,0,0,.35)}
.ib.cal{background:#fff!important;flex-direction:column;color:#000;gap:0}
.ib.cal i{font-style:normal;font-size:10.5u;font-weight:600;color:#ff3b30;letter-spacing:.3u;line-height:13u;margin-top:5u}
.ib.cal b{font-size:33u;font-weight:300;line-height:34u;letter-spacing:-1u}
.ib.clk{background:#000!important}
.ib.clk svg{width:100%;height:100%;fill:none}
.ib.nts{background:linear-gradient(#ffd60a 0 26%,#fff 26%)!important}
.ib.nts::after{content:"";position:absolute;left:8u;right:8u;top:19u;bottom:8u;background:repeating-linear-gradient(transparent 0 8u,#e0e0e4 8u 9u)}
.dock{position:absolute;left:11u;right:11u;bottom:27u;height:88u;border-radius:35u;background:rgba(255,255,255,.2);-webkit-backdrop-filter:blur(30px) saturate(1.6);backdrop-filter:blur(30px) saturate(1.6);box-shadow:inset 0 0 0 .5px rgba(255,255,255,.12)}
.dots{position:absolute;left:0;right:0;bottom:129u;display:flex;justify-content:center;gap:9u}
.dots i{width:7u;height:7u;border-radius:50%;background:rgba(255,255,255,.35);transition:background .25s,transform .25s}
.dots i.on{background:#fff}
#pho-wins{position:absolute;inset:0;pointer-events:none}
.pw{position:absolute;inset:0;pointer-events:auto;overflow:hidden;transform-origin:0 0;background:#000;touch-action:pan-y;will-change:transform,clip-path;backface-visibility:hidden;contain:layout paint}
.pw.hid{visibility:hidden;pointer-events:none}
.pwc{position:absolute;inset:0;overflow:hidden;background:#000}
.pwc>iframe{position:absolute;left:0;top:0;border:0;width:393px;transform-origin:0 0;transform:scale(var(--k,1));background:#000}
#pho-sb{position:absolute;z-index:6;top:0;bottom:0;left:0;right:0;margin:auto;width:393u;pointer-events:none;opacity:0;transition:opacity .3s}
#phscr.os #pho-sb{opacity:1}
#pho-sb .tm{position:absolute;top:13u;height:37u;left:62u;display:flex;align-items:center;font-size:17.5u;font-weight:600;letter-spacing:-.01em;font-variant-numeric:tabular-nums}
#pho-sb .r{position:absolute;top:13u;height:37u;right:40.1u;display:flex;align-items:center;gap:8.6u}
#pho-sb .r svg{display:block;height:12.5u;width:auto}
#pho-hb{position:absolute;z-index:7;left:0;right:0;bottom:0;height:36u;pointer-events:auto;touch-action:none}
#pho-hb i{position:absolute;left:50%;bottom:9u;width:139u;height:5u;margin-left:-69.5u;border-radius:9px;background:rgba(255,255,255,.88);transition:opacity .3s,background .3s}
#phscr:not(.os):not(.pc) #pho-hb i{opacity:0}
#phscr.pc #pho-hb{pointer-events:none}
#pho-sw{position:absolute;inset:0;opacity:0;visibility:hidden;pointer-events:none;background:rgba(0,0,0,.34);-webkit-backdrop-filter:blur(28px) saturate(1.3);backdrop-filter:blur(28px) saturate(1.3);transition:opacity .35s,visibility 0s .35s}
#pho-sw.on{opacity:1;visibility:visible;pointer-events:auto;transition-delay:0s}
.swr{position:absolute;left:0;right:0;top:96u;height:640u;display:flex;gap:30u;overflow-x:auto;scroll-snap-type:x mandatory;padding:0 74u;scrollbar-width:none;touch-action:pan-x}
.swr::-webkit-scrollbar{display:none}
.swc{flex:none;width:245u;scroll-snap-align:center;position:relative}
.swc .t{display:flex;align-items:center;gap:8u;font-size:14u;font-weight:600;height:32u}
.swc .t .ib{width:24u;height:24u;border-radius:6u;box-shadow:none}
.swc .swcd{width:245u;height:530u;border-radius:30u;overflow:hidden;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16u;box-shadow:0 10u 30u rgba(0,0,0,.4);font-size:20u;font-weight:700;touch-action:pan-x}
.swc .swcd .ib{width:96u;height:96u;border-radius:22u}
#pho-toast{position:absolute;z-index:6;left:50%;transform:translate(-50%,-12u);top:62u;max-width:330u;padding:10u 16u;border-radius:20u;background:rgba(60,60,67,.5);-webkit-backdrop-filter:blur(20px);backdrop-filter:blur(20px);font-size:13.5u;font-weight:500;text-align:center;opacity:0;pointer-events:none;transition:opacity .4s,transform .5s cubic-bezier(.2,.9,.25,1);color:#fff;font-family:-apple-system,BlinkMacSystemFont,sans-serif}
#pho-toast.on{opacity:1;transform:translate(-50%,0)}
.pho-side{position:absolute;right:-14px;top:38%;width:12px;height:13%;pointer-events:auto;cursor:pointer;z-index:9}
.nv{position:absolute;inset:0;background:#000;color:#fff;overflow:hidden;font-size:17u;-webkit-user-select:none;user-select:none}
.ns{position:absolute;inset:0;overflow:hidden;background:#000}
.np{position:absolute;inset:0;background:#000;display:flex;flex-direction:column}
.lt{font-size:34u;font-weight:700;letter-spacing:.37px;padding:62u 20u 6u;flex:none}
.nb{height:44u;margin-top:54u;position:relative;display:flex;align-items:center;justify-content:center;flex:none}
.nb b{font-size:17u;font-weight:600}
.bk{position:absolute;left:4u;top:0;bottom:0;display:flex;align-items:center;gap:5u;color:#0a84ff;border:0;background:none;font:400 17u -apple-system,sans-serif;padding:0 10u;cursor:pointer}
.bk svg{width:11u;height:19u;stroke:#0a84ff;fill:none;stroke-width:2.8;stroke-linecap:round;stroke-linejoin:round}
.nsc{flex:1;overflow-y:auto;padding:8u 16u 56u;scrollbar-width:none}
.nsc::-webkit-scrollbar{display:none}
.sg{background:#1c1c1e;border-radius:12u;margin-bottom:22u;overflow:hidden}
.sr{display:flex;align-items:center;gap:12u;padding:0 14u 0 16u;min-height:44u;position:relative;font-size:17u;cursor:pointer}
.sr:active{background:#2c2c2e}
.sr+.sr::before{content:"";position:absolute;left:16u;right:0;top:0;border-top:.5px solid #38383a}
.sr.ic1+.sr.ic1::before{left:57u}
.sr span{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sr em{font-style:normal;color:#8e8e93}
.si{width:29u;height:29u;border-radius:6.5u;display:flex;align-items:center;justify-content:center;flex:none}
.si svg{width:17u;height:17u;fill:none;stroke:#fff;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round}
.ch{width:8u;height:14u;stroke:#5a5a5e;fill:none;stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round;flex:none}
.sw{width:51u;height:31u;border-radius:16u;background:#39393d;position:relative;transition:background .25s;flex:none}
.sw.on{background:#30d158}
.sw::after{content:"";position:absolute;left:2u;top:2u;width:27u;height:27u;border-radius:50%;background:#fff;box-shadow:0 2u 4u rgba(0,0,0,.3);transition:transform .3s cubic-bezier(.3,1.3,.5,1)}
.sw.on::after{transform:translateX(20u)}
.sq{height:36u;border-radius:10u;background:#1c1c1e;color:#8e8e93;display:flex;align-items:center;gap:6u;padding:0 10u;margin:0 0 18u;font-size:17u}
.pf{display:flex;align-items:center;gap:14u;padding:12u 16u;background:#1c1c1e;border-radius:12u;margin-bottom:22u}
.pf .av{width:58u;height:58u;border-radius:50%;background:linear-gradient(#a0a4ad,#6d717b);display:flex;align-items:center;justify-content:center;font-size:24u;font-weight:500}
.pf b{display:block;font-size:20u;font-weight:400}.pf small{display:block;font-size:13u;color:#8e8e93;margin-top:2u}
.sh{font-size:13u;color:#8e8e93;text-transform:uppercase;padding:0 16u 7u;letter-spacing:.2u}
.rg{-webkit-appearance:none;appearance:none;width:100%;height:30u;background:transparent;outline:0;margin:0}
.rg::-webkit-slider-runnable-track{height:8u;border-radius:4u;background:linear-gradient(90deg,#fff var(--v,50%),#48484a var(--v,50%))}
.rg::-webkit-slider-thumb{-webkit-appearance:none;width:0;height:0}
.wpg{display:grid;grid-template-columns:repeat(3,1fr);gap:10u}
.wpg i{aspect-ratio:9/16;border-radius:12u;border:2.5u solid transparent;background-size:cover;cursor:pointer;display:block}
.wpg i.on{border-color:#0a84ff}
.big{font-size:56u;font-weight:300;text-align:center;margin:20u 0}
.tab{position:absolute;left:0;right:0;bottom:0;height:83u;background:rgba(20,20,22,.94);border-top:.5px solid #38383a;display:flex;padding:8u 6u 0;gap:2u;-webkit-backdrop-filter:blur(20px);backdrop-filter:blur(20px);z-index:3}
.tab button{flex:1;border:0;background:none;color:#8e8e93;font:500 10u -apple-system,sans-serif;display:flex;flex-direction:column;align-items:center;gap:3u;padding:0;cursor:pointer}
.tab button svg{width:26u;height:26u;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}
.tab button.on{color:#0a84ff}
.ph-d{position:absolute;top:84u;left:0;right:0;text-align:center;font-size:34u;font-weight:300;height:44u;letter-spacing:.5u;overflow:hidden;white-space:nowrap}
.ph-g{position:absolute;top:150u;left:0;right:0;margin:auto;width:393u}
.ph-g .pk{background:#333336}
.ph-g .pk:active{background:#6a6a6e}
.ph-call{background:#30d158!important}
.callv{position:absolute;inset:0;z-index:5;background:linear-gradient(#2a2c3a,#0c0c12);display:none;flex-direction:column;align-items:center;padding-top:150u;gap:8u}
.callv.on{display:flex;animation:phin .45s both}
.callv .n{font-size:34u;font-weight:400;margin-top:4u}.callv small{font-size:17u;color:#aaa}
.callv .end{position:absolute;bottom:90u;width:70u;height:70u;border-radius:50%;background:#ff3b30;border:0;display:flex;align-items:center;justify-content:center;cursor:pointer}
.callv .end svg{width:32u;fill:#fff;transform:rotate(135deg)}
.ms .mh{position:absolute;top:0;left:0;right:0;height:106u;background:rgba(24,24,26,.92);-webkit-backdrop-filter:blur(20px);backdrop-filter:blur(20px);border-bottom:.5px solid #38383a;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;padding-bottom:8u;z-index:2}
.ms .mh i{width:40u;height:40u;border-radius:50%;background:linear-gradient(#a0a4ad,#6d717b);display:flex;align-items:center;justify-content:center;font-style:normal;font-size:16u;margin-bottom:3u}
.ms .mh b{font-size:11u;font-weight:500}
.ms .mb{position:absolute;top:106u;bottom:84u;left:0;right:0;overflow-y:auto;padding:12u 14u;display:flex;flex-direction:column;gap:3u;scrollbar-width:none}
.bub{max-width:76%;padding:8u 13u;border-radius:18u;font-size:17u;line-height:22u;animation:phb .35s cubic-bezier(.2,.9,.3,1.2) both;word-wrap:break-word}
.bub.me{align-self:flex-end;background:#0a84ff;border-bottom-right-radius:5u;transform-origin:100% 100%}
.bub.th{align-self:flex-start;background:#2c2c2e;border-bottom-left-radius:5u;transform-origin:0 100%}
@keyframes phb{from{opacity:0;transform:scale(.6) translateY(14u)}}
.dl{align-self:flex-end;font-size:11.5u;color:#8e8e93;margin:2u 4u 6u}
.ms .mi{position:absolute;left:0;right:0;bottom:0;height:84u;padding:8u 12u 30u;display:flex;gap:8u;align-items:center;background:#000}
.ms .mi input{flex:1;height:36u;border-radius:18u;border:.5px solid #48484a;background:#000;color:#fff;font:400 17u inherit;padding:0 14u;outline:0}
.ms .mi button{width:32u;height:32u;border-radius:50%;border:0;background:#0a84ff;color:#fff;font-size:18u;font-weight:700;cursor:pointer}
.cam{background:#000}
.cam video{position:absolute;left:0;right:0;top:100u;height:520u;width:100%;object-fit:cover;opacity:0;transition:opacity .4s;background:#111}
.cam video.on{opacity:1}
.cam .cm-ms{position:absolute;top:300u;left:0;right:0;text-align:center;color:#8e8e93;font-size:15u;display:none}
.cam .md{position:absolute;bottom:150u;left:0;right:0;display:grid;grid-template-columns:1fr auto 1fr;align-items:center;column-gap:20u;font-size:12.5u;font-weight:600;letter-spacing:.5u;color:#fff;opacity:.85}
.cam .md b{color:#ffd60a;text-align:center}
.cam .md .ml,.cam .md .mr{display:flex;gap:20u;white-space:nowrap}
.cam .md .ml{justify-content:flex-end}
.cam .md .mr{justify-content:flex-start}
.cam .sht{position:absolute;bottom:50u;left:50%;margin-left:-37u;width:74u;height:74u;border-radius:50%;border:4u solid #fff;box-sizing:border-box;background:none;padding:4u;cursor:pointer}
.cam .sht::after{content:"";display:block;width:100%;height:100%;border-radius:50%;background:#fff;transition:transform .12s}
.cam .sht:active::after{transform:scale(.88)}
.cam .th2{position:absolute;bottom:58u;left:36u;width:52u;height:52u;border-radius:10u;background:#222 center/cover}
.cam .fl{position:absolute;bottom:62u;right:36u;width:46u;height:46u;border-radius:50%;background:rgba(60,60,64,.8);display:flex;align-items:center;justify-content:center}
.cam .fl svg{width:24u;fill:none;stroke:#fff;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
.cam .flash{position:absolute;inset:0;background:#fff;opacity:0;pointer-events:none}
.cam .tp{position:absolute;top:58u;left:0;right:0;height:40u;display:flex;justify-content:center;align-items:center;font-size:12u;color:#ffd60a;font-weight:600}
.wc{display:flex;align-items:center;justify-content:space-between;padding:13u 16u;border-bottom:.5px solid #2c2c2e}
.wc small{display:block;color:#8e8e93;font-size:13u}.wc b{font-size:46u;font-weight:200}.wc span{font-size:24u}
.sws{font-size:78u;font-weight:200;text-align:center;margin:40u 0 24u;font-variant-numeric:tabular-nums}
.swb{display:flex;justify-content:space-between;padding:0 24u}
.swb button{width:76u;height:76u;border-radius:50%;border:0;font:500 17u -apple-system,sans-serif;cursor:pointer;color:#fff;box-shadow:inset 0 0 0 2.5u #000,0 0 0 1.5u rgba(255,255,255,.12)}
.swl{padding:12u 24u;font-size:17u;font-variant-numeric:tabular-nums}.swl div{display:flex;justify-content:space-between;padding:10u 0;border-bottom:.5px solid #2c2c2e}
.cal-h{display:flex;align-items:center;justify-content:space-between;padding:62u 18u 6u;color:#ff3b30;font-size:30u;font-weight:700}
.cal-h button{border:0;background:none;color:#ff3b30;font-size:26u;cursor:pointer;padding:0 8u}
.cal-w,.cal-g{display:grid;grid-template-columns:repeat(7,1fr);text-align:center;padding:0 8u}
.cal-w span{font-size:12u;color:#8e8e93;padding:6u 0}
.cal-g span{height:46u;display:flex;align-items:center;justify-content:center;font-size:19u}
.cal-g span i{font-style:normal;width:36u;height:36u;border-radius:50%;display:flex;align-items:center;justify-content:center}
.cal-g span.td i{background:#ff3b30;font-weight:600}.cal-g span.of{color:#48484a}
.saf{position:absolute;inset:0;background:#000;padding:64u 18u 0;overflow-y:auto;scrollbar-width:none}
.saf h3{font-size:22u;margin:16u 4u 12u}
.fav{display:grid;grid-template-columns:repeat(4,1fr);gap:14u 6u}
.fav a{display:flex;flex-direction:column;align-items:center;gap:6u;color:#fff;text-decoration:none;font-size:11u}
.fav a i{width:60u;height:60u;border-radius:13u;display:flex;align-items:center;justify-content:center;font-style:normal;font-size:24u;font-weight:700}
.sab{position:absolute;left:12u;right:12u;bottom:34u;height:48u;border-radius:14u;background:#1c1c1e;display:flex;align-items:center;padding:0 14u;gap:8u;z-index:2}
.sab input{flex:1;background:none;border:0;outline:0;color:#fff;font:400 16u inherit;text-align:center}
.mus{position:absolute;inset:0;background:#000;overflow-y:auto;padding:62u 18u 150u;scrollbar-width:none}
.mus h1{font-size:34u;margin:0 0 12u;font-weight:700}
.sbar{display:flex;gap:8u;margin-bottom:14u}
.sbar input{flex:1;height:38u;border-radius:11u;border:0;background:#1c1c1e;color:#fff;font:400 17u inherit;padding:0 12u;outline:0}
.sbar button{border:0;background:#fa2d48;color:#fff;border-radius:11u;padding:0 14u;font:600 15u inherit;cursor:pointer}
.li{display:flex;align-items:center;gap:12u;padding:8u 0;border-bottom:.5px solid #1f1f22;cursor:pointer}
.li img{width:52u;height:52u;border-radius:8u;object-fit:cover;background:#222;flex:none}
.li div{min-width:0;font-size:16u}.li small{display:block;color:#8e8e93;font-size:13u;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.li div>div{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.npb{position:absolute;left:10u;right:10u;bottom:98u;height:58u;border-radius:14u;background:rgba(40,40,44,.94);-webkit-backdrop-filter:blur(20px);backdrop-filter:blur(20px);display:none;align-items:center;gap:10u;padding:0 14u 0 8u;z-index:3}
.npb.on{display:flex}
.npb img{width:42u;height:42u;border-radius:7u;background:#222}
.npb div{flex:1;min-width:0;font-size:15u}.npb div>*{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;display:block}.npb small{color:#8e8e93;font-size:12.5u}
.npb button{border:0;background:none;color:#fff;padding:4u;cursor:pointer}.npb svg{width:26u;height:26u;fill:#fff;display:block}
.shf{position:absolute;inset:0;overflow-y:scroll;scroll-snap-type:y mandatory;background:#000;scrollbar-width:none}
.shs{height:100%;scroll-snap-align:start;position:relative;background:center/cover}
.shs iframe{position:absolute;inset:0;width:100%;height:100%;border:0}
.shs .cp{position:absolute;left:14u;right:70u;bottom:46u;font-size:15u;font-weight:600;text-shadow:0 1u 6u #000;pointer-events:none}
.shc{position:absolute;top:58u;left:0;right:0;z-index:3;display:flex;gap:8u;padding:0 12u;overflow-x:auto;scrollbar-width:none}
.shc button{flex:none;border:0;border-radius:16u;background:rgba(60,60,64,.7);color:#fff;font:600 13u inherit;padding:7u 13u;cursor:pointer}.shc button.on{background:#fff;color:#000}
.msg{color:#8e8e93;text-align:center;padding:30u 0;font-size:15u}
.nfx{position:absolute;inset:0;background:#000;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18u;text-align:center;padding:0 40u}
.nfx b{color:#e50914;font-size:46u;letter-spacing:1u;font-weight:900}.nfx p{color:#aaa;font-size:15u;margin:0}
.nfx a{background:#e50914;color:#fff;text-decoration:none;font-weight:700;padding:12u 26u;border-radius:8u;font-size:16u}

#phscr .lt{display:block!important;grid-template-columns:none!important;gap:0!important;white-space:nowrap}
#phscr .sws{display:block!important;grid-template-columns:none!important;gap:0!important}
#phscr .sg{display:block!important;flex-direction:column;gap:0!important;padding:0!important;border:0!important;background:#1c1c1e!important;border-radius:12u!important;box-sizing:border-box;width:100%}
#phscr .sg .sr{width:100%;box-sizing:border-box}
#phscr .sw{width:51u;height:31u;border-radius:16u;background:#39393d;box-shadow:none;position:relative;flex:none;transition:background .25s}
#phscr .sw.on{background:#30d158}
#phscr .sw::after{left:2u;top:2u;width:27u;height:27u;box-shadow:0 2u 4u rgba(0,0,0,.3);transition:transform .3s cubic-bezier(.3,1.3,.5,1)}
#phscr .sw.on::after{transform:translateX(20u)}
.yx{background:#0f0f0f;color:#fff;font-family:-apple-system,BlinkMacSystemFont,"SF Pro Text","Roboto",sans-serif}
.yx-f{position:absolute;inset:0;overflow-y:auto;scrollbar-width:none}
.yx-f::-webkit-scrollbar,.yx-p::-webkit-scrollbar,.yx-ch::-webkit-scrollbar{display:none}
.yx-h{position:sticky;top:0;z-index:3;background:#161616;padding-top:54u}
.yx-r1{position:relative;height:44u;display:flex;align-items:center;justify-content:space-between;padding:0 8u 0 14u}
.yx-lg{display:flex;align-items:center;gap:4u}.yx-lg svg{width:32u;height:22u;display:block}.yx-lg b{font-size:22u;font-weight:700;letter-spacing:-1.2px}
.yx-ra{display:flex;align-items:center;gap:6u}
.yx-ra button,.yx-sf button,.yx-mn{position:relative;border:0;background:none;color:#fff;padding:0;display:flex;align-items:center;justify-content:center;width:38u;height:38u;cursor:pointer}
.yx svg.i{width:26u;height:26u;fill:none;stroke:#fff;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
.yx svg.k{fill:#fff;stroke:none}
.yx-bd{position:absolute;top:0;right:-5u;min-width:22u;height:18u;padding:0 4u;box-sizing:border-box;border-radius:9u;background:#e62117;border:2u solid #161616;font-size:11u;font-weight:700;display:flex;align-items:center;justify-content:center}
.yx-sf{position:absolute;left:8u;right:12u;top:0;bottom:0;display:flex;align-items:center;gap:6u;background:#161616;opacity:0;visibility:hidden;pointer-events:none;transform:translateX(28u);transition:opacity .2s ease,transform .42s cubic-bezier(.32,.72,0,1),visibility 0s .42s}
.yx-sf input{flex:1;height:36u;border-radius:18u;border:0;background:#272727;color:#fff;font:400 16u inherit;padding:0 14u;outline:0}
.yx.ss .yx-sf{opacity:1;visibility:visible;pointer-events:auto;transform:none;transition:opacity .26s ease .04s,transform .42s cubic-bezier(.32,.72,0,1),visibility 0s}
.yx-lg,.yx-ra{transition:opacity .2s ease,transform .42s cubic-bezier(.32,.72,0,1)}
.yx.ss .yx-lg{opacity:0;transform:translateX(-16u)}
.yx.ss .yx-ra{opacity:0;transform:translateX(-12u) scale(.92)}
.yx-ch{display:flex;gap:2u;padding:4u 10u 8u;overflow-x:auto;scrollbar-width:none}
.yx-ch span{transition:background .25s ease,transform .2s ease;flex:none;height:40u;padding:0 14u;border-radius:14u;font-size:17.5u;font-weight:500;display:flex;align-items:center;cursor:pointer}
.yx-ch span.on{background:#2e2e2e}
.yx-v{cursor:pointer;margin-bottom:14u;animation:yxup .55s cubic-bezier(.32,.72,0,1) both;animation-delay:calc(var(--d,0)*55ms);transition:transform .25s ease}.yx-v:active{transform:scale(.975)}
.yx-t{position:relative;aspect-ratio:16/9;background:#222}
.yx-t img{width:100%;height:100%;object-fit:cover;display:block}
.yx-t span{position:absolute;right:10u;bottom:10u;background:rgba(0,0,0,.72);border-radius:7u;padding:2u 6u;font-size:12.5u;font-weight:600}
.yx-c{padding:14u 16u;border-radius:0 0 18u 18u;background:linear-gradient(165deg,#2a2321,#171717 75%)}
.yx-c p{margin:0 0 12u;font-size:17.5u;line-height:23u;font-weight:500;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.yx-cr{display:flex;align-items:center;gap:12u}
.yx-a{position:relative;width:36u;height:36u;flex:none;border-radius:50%;overflow:hidden;display:flex;align-items:center;justify-content:center;font-style:normal;font-size:15u;font-weight:600}
.yx-a img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.yx-cn{flex:1;min-width:0}
.yx-cn small{display:flex;align-items:center;gap:5u;font-size:13.5u;line-height:18u;color:#aaa;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.yx-cn svg{width:12u;height:12u;flex:none;fill:none;stroke:#aaa;stroke-width:2;stroke-linejoin:round}
.yx-ca{display:flex;gap:16u}.yx-ca svg.i{width:24u;height:24u}
.yx-p{position:absolute;inset:0;z-index:5;background:#0f0f0f;overflow-y:auto;scrollbar-width:none;visibility:hidden;pointer-events:none;transform:translateY(100%);border-radius:18u 18u 0 0;box-shadow:0 -10u 40u rgba(0,0,0,.5);transition:transform .5s cubic-bezier(.32,.72,0,1),visibility 0s .5s;will-change:transform}
.yx-p.on{visibility:visible;pointer-events:auto;transform:none;border-radius:0;transition:transform .5s cubic-bezier(.32,.72,0,1),border-radius .5s ease,visibility 0s}
.yx-f{transition:transform .5s cubic-bezier(.32,.72,0,1),filter .5s ease,border-radius .5s ease;transform-origin:50% 0}
.yx.pl .yx-f{transform:scale(.93);filter:brightness(.55);border-radius:22u;pointer-events:none}
.yx-pv{position:sticky;top:0;z-index:2;background:#000}
.yx-pv .fr{position:relative;overflow:hidden;aspect-ratio:16/9;background:#000 center/cover no-repeat}
.yx-pv iframe{position:absolute;left:0;top:-64u;width:100%;height:calc(100% + 128u);border:0;display:block;opacity:0;pointer-events:none;transition:opacity .45s ease}
.yx-tp{position:absolute;left:0;right:0;top:0;aspect-ratio:16/9;z-index:1;cursor:pointer}
.yx-ic{position:absolute;left:50%;top:50%;width:58u;height:58u;margin:-29u 0 0 -29u;border-radius:50%;background:rgba(0,0,0,.55);opacity:0;transform:scale(.7);transition:opacity .25s ease,transform .35s cubic-bezier(.3,1.4,.5,1)}
.yx-ic::after{content:"";position:absolute;left:23u;top:17u;border-left:19u solid #fff;border-top:12u solid transparent;border-bottom:12u solid transparent}
.yx-tp.pz .yx-ic{opacity:1;transform:none}
.yx-bar{position:absolute;left:0;right:0;bottom:0;height:3u;background:rgba(255,255,255,.22)}.yx-bar i{display:block;height:100%;background:#f00;transform:scaleX(0);transform-origin:0 50%;transition:transform .3s linear}
.yx-pv .yx-mn{position:absolute;top:50u;left:6u;z-index:3;width:34u;height:34u;border-radius:50%;background:rgba(0,0,0,.4)}
.yx-pi{padding:14u 14u 0}.yx-pi h2{margin:0 0 6u;font-size:18u;line-height:24u;font-weight:600}
.yx-pm{display:flex;gap:8u;font-size:13.5u;color:#aaa;white-space:nowrap}
.yx-pm .e{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis}.yx-pm b{color:#fff;font-weight:600}
.yx-pa{display:flex;align-items:center;gap:10u;padding:14u 6u 14u 0}
.yx-bl{height:36u;padding:0 12u;border-radius:18u;background:#272727;display:flex;align-items:center;gap:2u}.yx-bl svg.i{width:22u;height:22u}
.yx-pk{display:flex;margin-left:auto}.yx-pk svg.i{width:24u;height:24u;margin:0 8u}
.yx-pcm{margin:0 12u 14u;padding:14u;border-radius:16u;background:#1f1f1f;display:none;animation:yxup .5s cubic-bezier(.32,.72,0,1) both}
.yx-pcm h3{margin:0 0 10u;font-size:16u;font-weight:600;display:flex;align-items:center;gap:8u}.yx-pcm h3 small{font-size:14u;color:#aaa;font-weight:400}
.yx-pcm s{margin-left:auto;display:flex;gap:5u;text-decoration:none}.yx-pcm s i{width:7u;height:7u;border-radius:50%;background:#555}.yx-pcm s i:first-child{width:18u;border-radius:4u;background:#f1f1f1}
.yx-pcm div{display:flex;gap:12u;font-size:15u;line-height:21u}
.yx-pcm p{margin:0;flex:1;min-width:0;color:#f1f1f1;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.yx-pcm .yx-a{width:30u;height:30u;font-size:14u}
.yx-pi.ani>*{animation:yxup .5s cubic-bezier(.32,.72,0,1) both}.yx-pi.ani>:nth-child(2){animation-delay:.05s}.yx-pi.ani>:nth-child(3){animation-delay:.1s}
.yx-pu .yx-v{animation-delay:calc(.18s + var(--d,0)*55ms)}
.yx-sk{pointer-events:none;animation:none}.yx-sk .yx-t,.yx-sk p{background:linear-gradient(100deg,#222 30%,#2f2f2f 50%,#222 70%) 0 0/300% 100%;animation:yxsh 1.3s linear infinite}.yx-sk p{height:16u;border-radius:6u;margin-bottom:10u}.yx-sk p+p{width:55%}
.yx svg.i{transition:transform .2s ease,fill .2s ease}.yx svg.i.lk{fill:#fff;animation:yxpop .4s cubic-bezier(.3,1.5,.5,1)}.yx-ra button:active,.yx-pk svg.i:active,.yx-ca svg.i:active{transform:scale(.85)}.yx-ch span:active{transform:scale(.94)}
.yx,.yx-f,.yx-p{overscroll-behavior:none}.yx-f{touch-action:pan-y}.yx-ch{overscroll-behavior-x:contain;touch-action:pan-x}
@keyframes yxup{from{opacity:0;transform:translateY(18u)}}
@keyframes yxsh{to{background-position:-300% 0}}
@keyframes yxpop{40%{transform:scale(1.35)}}
`;
const st = document.createElement("style");
st.textContent = CSS.replace(/(-?\d*\.?\d+)u\b/g, (_, n) => `calc(var(--p)*${n})`);
document.head.appendChild(st);

const $ = (s, r = document) => r.querySelector(s);
const E = (t, c, h) => { const e = document.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = h; return e; };
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const sc = $("#phscr");
{
  // inline style="...Nu" values (passcode keys, etc.) are not covered by the CSS u-unit replace above
  const T = /(-?\d*\.?\d+)u\b/, G = new RegExp(T.source, "g");
  const fixU = (n) => {
    if (n.nodeType !== 1) return;
    const els = n.hasAttribute("style") ? [n] : [];
    n.querySelectorAll("[style]").forEach((e) => els.push(e));
    els.forEach((e) => { const s = e.getAttribute("style"); if (s && T.test(s)) e.setAttribute("style", s.replace(G, (_, v) => `calc(var(--p)*${v})`)); });
  };
  fixU(sc);
  new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach(fixU))).observe(sc, { childList: true, subtree: true });
}
if (sc) (function () {
  const PIN = "0201", ph = $("#ph"), lk = $("#phlk"), ntf = $("#phntf"), phapp = $("#phapp");
  const EASE = "cubic-bezier(.32,.72,0,1)";
  // iOS-style critically damped springs sampled into CSS linear() easings (compositor friendly, no overshoot jitter)
  const SPR = (z, w, ms) => { const n = 72, o = []; for (let i = 0; i <= n; i++) { const t = (i / n) * ms / 1000; let x; if (z >= 1) x = 1 - (1 + w * t) * Math.exp(-w * t); else { const wd = w * Math.sqrt(1 - z * z); x = 1 - Math.exp(-z * w * t) * (Math.cos(wd * t) + (z * w / wd) * Math.sin(wd * t)); } o.push(i === n ? 1 : +x.toFixed(4)); } return "linear(" + o.join(",") + ")"; };
  const LIN = typeof CSS !== "undefined" && CSS.supports && CSS.supports("animation-timing-function", "linear(0,1)");
  const SPV = (w, ms, v) => { if (!LIN) return EASE; const n = 72, o = []; for (let i = 0; i <= n; i++) { const t = (i / n) * ms / 1000; o.push(i === n ? 1 : +(1 - (1 + (w - v) * t) * Math.exp(-w * t)).toFixed(4)); } return "linear(" + o.join(",") + ")"; };
  const EO = LIN ? SPR(1, 13.5, 620) : EASE, EC = LIN ? SPR(1, 15, 520) : EASE;
  const CH = '<svg class="ch" viewBox="0 0 8 14"><path d="M1.5 1.5L7 7l-5.5 5.5"/></svg>';
  const CHL = '<svg viewBox="0 0 12 20"><path d="M10 2L2.5 10 10 18"/></svg>';
  const vib = (n) => { try { navigator.vibrate && navigator.vibrate(n); } catch (e) {} };

  // ---------- DOM ----------
  const os = E("div"); os.id = "phos";
  os.innerHTML = '<div class="hg" id="pho-hg"><div class="pgs"></div><div class="gd"><div class="dots"></div><div class="dock"></div></div></div>' +
    '<div id="pho-wins"></div><div id="pho-sw"><div class="swr"></div></div>' +
    '<div id="pho-sb"><span class="tm"></span><div class="r"></div></div><div id="pho-hb"><i></i></div>';
  sc.insertBefore(os, phapp);
  const pc = E("div"); pc.id = "phpc";
  sc.insertBefore(pc, os);
  const dim = E("div"); dim.id = "pho-dim"; sc.appendChild(dim);
  const toast = E("div"); toast.id = "pho-toast"; sc.appendChild(toast);
  const hg = $("#pho-hg"), pgs = $(".pgs", os), dock = $(".dock", os), dots = $(".dots", os), wins$ = $("#pho-wins"), sw = $("#pho-sw"), swr = $(".swr", os), hb = $("#pho-hb");
  { const dv = $("#phdev"), pe = $("#ph"); if (dv && pe) { const sb = E("i", "pho-side"); sb.title = "Side button"; dv.appendChild(sb); sb.addEventListener("click", () => { if (!pe.classList.contains("max")) return; if (sc.classList.contains("os") || sc.classList.contains("pc")) lockPhone(); else { const x = $("#phx"); x && x.click(); } }); } }

  function fit() {
    const W = os.offsetWidth, H = os.offsetHeight; if (!W) return;
    const k = W / 393; os.style.setProperty("--k", k);
    os.querySelectorAll(".pwc>iframe").forEach((f) => (f.style.height = H / k + "px"));
  }
  new ResizeObserver(fit).observe(os);

  // ---------- passcode ----------
  const LET = ["", "ABC", "DEF", "GHI", "JKL", "MNO", "PQRS", "TUV", "WXYZ"];
  let keys = "";
  [1, 2, 3, 4, 5, 6, 7, 8, 9, 0].forEach((d, i) => {
    const col = d === 0 ? 1 : (d - 1) % 3, row = d === 0 ? 3 : Math.floor((d - 1) / 3);
    keys += `<button class="pk nofit" data-d="${d}" style="left:${63.5 + col * 95}u;top:${250 + row * 92}u"><b>${d}</b><small>${d === 0 ? "+" : LET[d - 1] || "&nbsp;"}</small></button>`;
  });
  pc.innerHTML = `<div class="col"><div class="pct">Enter Passcode</div><div class="pcd"><i></i><i></i><i></i><i></i></div>${keys}<button class="pcb nofit pce" style="left:101.5u">Emergency</button><button class="pcb nofit pcc" style="left:291.5u">Cancel</button></div>`;
  let digits = "", locked = true, pending = null, welcomed = false;
  const pcd = $(".pcd", pc), pcc = $(".pcc", pc);
  function pcDots() { pcd.querySelectorAll("i").forEach((d, i) => d.classList.toggle("on", i < digits.length)); pcc.textContent = digits ? "Delete" : "Cancel"; }
  function pcKey(d) {
    if (digits.length >= 4) return; digits += d; pcDots(); vib(8);
    if (digits.length === 4) setTimeout(() => {
      if (digits === PIN) unlock();
      else { vib([40, 30, 40]); pcd.classList.remove("sh"); void pcd.offsetWidth; pcd.classList.add("sh"); setTimeout(() => { digits = ""; pcDots(); }, 380); }
    }, 130);
  }
  pc.addEventListener("click", (e) => {
    const k = e.target.closest(".pk"); if (k) return pcKey(k.dataset.d);
    if (e.target.closest(".pcc")) { if (digits) { digits = digits.slice(0, -1); pcDots(); } else closePc(); }
  });
  addEventListener("keydown", (e) => {
    if (!sc.classList.contains("pc")) { if (e.key === "Escape" && sc.classList.contains("os")) { e.stopImmediatePropagation(); lockPhone(); } return; }
    if (/^\d$/.test(e.key)) { e.stopImmediatePropagation(); e.preventDefault(); pcKey(e.key); }
    else if (e.key === "Backspace") { e.stopImmediatePropagation(); if (digits) { digits = digits.slice(0, -1); pcDots(); } }
    else if (e.key === "Escape") { e.stopImmediatePropagation(); closePc(); }
  }, true);
  function openPc() { if (!locked) return; digits = ""; pcDots(); sc.classList.add("pc"); }
  function closePc() { sc.classList.remove("pc"); pending = null; digits = ""; pcDots(); }
  function unlock() {
    locked = false; sc.classList.remove("pc"); sc.classList.add("os"); digits = ""; pcDots();
    hg.classList.add("on", "in"); setTimeout(() => hg.classList.remove("in"), 650); tick();
    if (!welcomed) { welcomed = true; setTimeout(() => say("Press the side button (or Esc) to lock the phone"), 900); }
    if (pending === "note") { pending = null; setTimeout(launchNote, 700); }
  }
  const leaveRoom = () => { try { window.PhoneIntro.close(); } catch (e) {} };
  function say(t) { toast.textContent = t; toast.classList.add("on"); clearTimeout(say.t); say.t = setTimeout(() => toast.classList.remove("on"), 3800); }
  function lockPhone() {
    killAll(); sc.classList.remove("os", "pc"); hg.classList.remove("on", "in"); closeSw(true); locked = true; digits = ""; pcDots(); page = 0; setPage(0, true); hg.style.transform = ""; hg.style.opacity = "";
  }
  ntf.addEventListener("click", (e) => { if (locked) { e.stopImmediatePropagation(); e.preventDefault(); pending = "note"; openPc(); } }, true);
  new MutationObserver(() => { if (!ph.classList.contains("on") && (!locked || sc.classList.contains("pc"))) lockPhone(); }).observe(ph, { attributes: true, attributeFilter: ["class"] });

  // ---------- status bar ----------
  const sbT = $("#pho-sb .tm"), sbR = $("#pho-sb .r");
  function tick() {
    const d = new Date(); let h = d.getHours(); sbT.textContent = (h % 12 || 12) + ":" + String(d.getMinutes()).padStart(2, "0");
    const src = $("#phsb .r"); if (src) { const h2 = src.innerHTML.replace(/(bcf|bce)(?=["\)])/g, "$1c"); if (sbR.innerHTML !== h2) sbR.innerHTML = h2; }
    calTick();
  }
  setInterval(tick, 1000);

  // ---------- app helpers ----------
  const jget = async (u) => { const r = await fetch(u, { signal: AbortSignal.timeout(6500) }); if (!r.ok) throw new Error("http"); return r.json(); };
  const ytId = (v) => { v = (v || "").trim(); if (/^[\w-]{11}$/.test(v)) return v; const m = v.match(/(?:youtu\.be\/|[?&]v=|\/embed\/|\/shorts\/|\/live\/|\/v\/)([\w-]{11})/); return m ? m[1] : null; };
  const thumb = (id) => `https://i.ytimg.com/vi/${id}/mqdefault.jpg`;
  const PIPED = ["https://pipedapi.kavin.rocks", "https://pipedapi.adminforge.de", "https://api.piped.private.coffee"];
  async function ytSearch(q) {
    const e = encodeURIComponent(q);
    const jobs = [
      ...PIPED.map(async (b) => { const j = await jget(`${b}/search?filter=videos&q=${e}`); return (j.items || []).flatMap((i) => { const id = ytId(i.url || ""); return id ? [{ id, title: i.title, by: i.uploaderName, av: i.uploaderAvatar, d: i.duration, s: i.isShort, v: i.views, t: i.uploaded }] : []; }); }),
      ...["https://inv.nadeko.net", "https://yewtu.be"].map(async (b) => { const j = await jget(`${b}/api/v1/search?type=video&q=${e}`); return j.flatMap((i) => { const id = ytId(i.videoId || ""); return id ? [{ id, title: i.title, by: i.author, d: i.lengthSeconds, v: i.viewCount, t: (i.published || 0) * 1000 }] : []; }); }),
    ];
    return Promise.any(jobs.map(async (p) => { const r = await p; if (!r.length) throw 0; return r; })).catch(() => []);
  }
  const SVG = (p, x) => `<svg viewBox="0 0 24 24" ${x || ""}>${p}</svg>`;
  const ICO = {
    air: '<path d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5z" fill="#fff" stroke="none"/>',
    wifi: '<path d="M2 9a14 14 0 0 1 20 0M5 12.5a9.5 9.5 0 0 1 14 0M8.5 16a5 5 0 0 1 7 0"/><circle cx="12" cy="19.5" r="1" fill="#fff"/>',
    bt: '<path d="M7 7l10 10-5 5V2l5 5L7 17"/>',
    cell: '<path d="M4 20v-3M9 20v-7M14 20V9M19 20V4"/>',
    bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 21h4"/>',
    snd: '<path d="M4 9v6h4l5 4V5L8 9zM16.5 8.5a5 5 0 0 1 0 7"/>',
    moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M18.7 5.3l-2.1 2.1M7.4 16.6l-2.1 2.1"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.3M12 19.2v2.3M2.5 12h2.3M19.2 12h2.3M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M18.7 5.3l-1.6 1.6M6.9 17.1l-1.6 1.6"/>',
    img: '<rect x="3.5" y="4.5" width="17" height="15" rx="2.5"/><circle cx="9" cy="10" r="1.7"/><path d="M4 17l5-4.5 4 3 3-2.5 4 3.5"/>',
    lock: '<rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>',
    bat: '<rect x="3" y="7.5" width="16" height="9" rx="2.5"/><path d="M21 10.5v3"/>',
    hand: '<path d="M7 11V6.5a1.5 1.5 0 0 1 3 0V11M10 10V4.5a1.5 1.5 0 0 1 3 0V10M13 10V5.5a1.5 1.5 0 0 1 3 0V12l1.5-1.5a1.5 1.5 0 0 1 2.2 2L16 17a5 5 0 0 1-4 2.5H11A5 5 0 0 1 7 17.5L4.5 13a1.5 1.5 0 0 1 2.5-1.6z"/>',
    gen: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5v5l3 2"/>',
    cc: '<path d="M4 8h10M18 8h2M4 16h2M10 16h10"/><circle cx="16" cy="8" r="2"/><circle cx="8" cy="16" r="2"/>',
    home: '<rect x="4" y="4" width="6" height="6" rx="1.5"/><rect x="14" y="4" width="6" height="6" rx="1.5"/><rect x="4" y="14" width="6" height="6" rx="1.5"/><rect x="14" y="14" width="6" height="6" rx="1.5"/>',
    acc: '<circle cx="12" cy="5" r="1.8"/><path d="M5 8.5h14M12 8.5V14M9 21l3-7 3 7"/>',
    st: '<path d="M7 3h10v4l-4 5 4 5v4H7v-4l4-5-4-5z"/>',
  };
  const sico = (k) => `<svg viewBox="0 0 24 24">${ICO[k]}</svg>`;

  // ---------- native apps ----------
  function Nav(c, title, build) {
    const box = E("div", "ns"); c.appendChild(box); const stack = [];
    function mk(t, b, back) {
      const pg = E("div", "np"); pg.innerHTML = (back ? `<div class="nb"><button class="bk">${CHL}${esc(back)}</button><b>${esc(t)}</b></div>` : `<div class="lt">${esc(t)}</div>`) + '<div class="nsc"></div>';
      pg.t = t; b($(".nsc", pg), push); return pg;
    }
    function push(t, b) {
      const prev = stack[stack.length - 1], pg = mk(t, b, prev.t); box.appendChild(pg); stack.push(pg);
      pg.animate([{ transform: "translateX(100%)" }, { transform: "none" }], { duration: 440, easing: EASE });
      prev.animate([{ transform: "none", filter: "none" }, { transform: "translateX(-30%)", filter: "brightness(.45)" }], { duration: 440, easing: EASE, fill: "forwards" });
      $(".bk", pg).onclick = pop;
    }
    function pop() {
      if (stack.length < 2) return; const pg = stack.pop(), prev = stack[stack.length - 1];
      pg.animate([{ transform: "none" }, { transform: "translateX(100%)" }], { duration: 380, easing: EASE, fill: "forwards" }).onfinish = () => pg.remove();
      prev.getAnimations().forEach((a) => a.cancel());
      prev.animate([{ transform: "translateX(-30%)", filter: "brightness(.45)" }, { transform: "none", filter: "none" }], { duration: 380, easing: EASE });
    }
    const first = mk(title, build); box.appendChild(first); stack.push(first);
    return { push, pop };
  }
  const row = (col, ic, lbl, val, go, extra) => `<div class="sr ${ic ? "ic1" : ""}" ${go ? `data-go="${go}"` : ""}>${ic ? `<i class="si" style="background:${col}">${sico(ic)}</i>` : ""}<span>${lbl}</span>${extra || `<em>${val || ""}</em>`}${go ? CH : ""}</div>`;
  const grp = (rows) => `<div class="sg">${rows.join("")}</div>`;
  const swt = (on) => `<div class="sw ${on ? "on" : ""}"></div>`;
  const WPS = [null, "linear-gradient(160deg,#1d2671,#c33764)", "linear-gradient(160deg,#0f2027,#2c5364)", "linear-gradient(160deg,#42275a,#734b6d)", "linear-gradient(160deg,#f12711,#f5af19)", "radial-gradient(120% 80% at 70% 10%,#7f5af0,#16161a 70%)"];
  const wpEl = $("#phwp");
  let wpi = 0; try { wpi = Number(localStorage.getItem("phos-wp")) || 0; } catch (e) {}
  function setWp(i) { wpi = i; wpEl.style.background = WPS[i] || ""; try { localStorage.setItem("phos-wp", i); } catch (e) {} }
  setWp(wpi);
  let bright = 1; try { bright = Number(localStorage.getItem("phos-br")) || 1; } catch (e) {}
  const setBr = (v) => { bright = v; dim.style.opacity = (1 - v) * 0.7; try { localStorage.setItem("phos-br", v); } catch (e) {} };
  setBr(bright);

  function settingsApp(c) {
    const pages = {
      wifi: (b) => { b.innerHTML = grp([row("", 0, "Wi-Fi", "", 0, swt(1))]) + '<div class="sh">Networks</div>' + grp([row("", 0, "Home", "", 0, "<em>✓</em>"), row("", 0, "Birthday Wi-Fi", "", 0, CH)]); },
      bt: (b) => { b.innerHTML = grp([row("", 0, "Bluetooth", "", 0, swt(1))]) + '<div class="sh">My Devices</div>' + grp([row("", 0, "Living Room TV", "Connected"), row("", 0, "Room Speaker", "Not Connected")]); },
      battery: (b) => { b.innerHTML = '<div class="big" id="bp">70%</div>' + grp([row("", 0, "Low Power Mode", "", 0, swt(0)), row("", 0, "Battery Health", "100%")]); try { navigator.getBattery && navigator.getBattery().then((x) => { $("#bp", b).textContent = Math.round(x.level * 100) + "%"; }); } catch (e) {} },
      display: (b) => { b.innerHTML = '<div class="sh">Brightness</div><div class="sg" style="padding:6u 16u"><input class="rg" type="range" min="0.2" max="1" step="0.01"></div>' + grp([row("", 0, "True Tone", "", 0, swt(1)), row("", 0, "Night Shift", "Off", 0), row("", 0, "Auto-Lock", "30 Seconds")]); const r = $(".rg", b); r.value = bright; const up = () => r.style.setProperty("--v", ((r.value - 0.2) / 0.8) * 100 + "%"); up(); r.oninput = () => { up(); setBr(Number(r.value)); }; },
      wall: (b) => { b.innerHTML = '<div class="wpg">' + WPS.map((w, i) => `<i data-w="${i}" class="${i === wpi ? "on" : ""}" style="background:${w || "linear-gradient(168deg,#7b3548,#59213a 38%,#240a16)"}"></i>`).join("") + "</div>"; b.onclick = (e) => { const t = e.target.closest("[data-w]"); if (!t) return; setWp(Number(t.dataset.w)); b.querySelectorAll("i").forEach((x) => x.classList.toggle("on", x === t)); }; },
      snd: (b) => { b.innerHTML = '<div class="sh">Ringtone and Alert Volume</div><div class="sg" style="padding:6u 16u"><input class="rg" type="range" min="0" max="1" step="0.01" value="0.7" style="--v:70%"></div>' + grp([row("", 0, "Ringtone", "Reflection"), row("", 0, "Text Tone", "Note"), row("", 0, "Keyboard Clicks", "", 0, swt(1))]); const r = $(".rg", b); r.oninput = () => r.style.setProperty("--v", r.value * 100 + "%"); },
      about: (b) => { b.innerHTML = grp([row("", 0, "Name", "Zaina’s iPhone"), row("", 0, "iOS Version", "18.2"), row("", 0, "Model Name", "iPhone 15 Pro"), row("", 0, "Model Number", "MTQA3LL/A"), row("", 0, "Serial Number", "BDAY0201ZNA")]) + grp([row("", 0, "Songs", "2,007"), row("", 0, "Photos", "1,402"), row("", 0, "Capacity", "256 GB"), row("", 0, "Available", "182 GB")]); },
      general: (b, push) => { b.innerHTML = grp([row("", 0, "About", "", "about"), row("", 0, "Software Update", "", 0), row("", 0, "AirDrop", "Contacts Only"), row("", 0, "Date & Time", "")]); },
      pass: (b) => { b.innerHTML = grp([row("", 0, "Turn Passcode Off", ""), row("", 0, "Change Passcode", "")]) + grp([row("", 0, "Require Passcode", "Immediately")]) + '<div class="msg" style="padding:6u 16u;text-align:left">The passcode for this phone is the day it all began.</div>'; },
      gen: (b) => { b.innerHTML = '<div class="msg">Nothing to configure here.</div>'; },
    };
    const T = { wifi: "Wi-Fi", bt: "Bluetooth", battery: "Battery", display: "Display & Brightness", wall: "Wallpaper", snd: "Sounds & Haptics", about: "About", general: "General", pass: "Face ID & Passcode", gen: "Settings", air: "Airplane Mode" };
    const nav = Nav(c, "Settings", (b, push) => {
      b.innerHTML = '<div class="sq"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="#8e8e93" stroke-width="2.4" stroke-linecap="round"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21"/></svg>Search</div>' +
        '<div class="pf"><div class="av">Z</div><div><b>Zaina</b><small>Apple ID, iCloud+, Media & Purchases</small></div></div>' +
        grp([row("#ff9f0a", "air", "Airplane Mode", "", 0, swt(0)), row("#0a84ff", "wifi", "Wi-Fi", "Home", "wifi"), row("#0a84ff", "bt", "Bluetooth", "On", "bt"), row("#30d158", "cell", "Cellular", "", "gen")]) +
        grp([row("#ff3b30", "bell", "Notifications", "", "gen"), row("#ff2d55", "snd", "Sounds & Haptics", "", "snd"), row("#5e5ce6", "moon", "Focus", "", "gen"), row("#5e5ce6", "st", "Screen Time", "", "gen")]) +
        grp([row("#8e8e93", "gear", "General", "", "general"), row("#636366", "cc", "Control Center", "", "gen"), row("#0a84ff", "sun", "Display & Brightness", "", "display"), row("#5e5ce6", "home", "Home Screen", "", "gen"), row("#0a84ff", "acc", "Accessibility", "", "gen"), row("#32ade6", "img", "Wallpaper", "", "wall")]) +
        grp([row("#ff3b30", "lock", "Face ID & Passcode", "", "pass"), row("#30d158", "bat", "Battery", "", "battery"), row("#0a84ff", "hand", "Privacy & Security", "", "gen")]);
      b.onclick = (e) => { const t = e.target.closest(".sw"); if (t) { t.classList.toggle("on"); vib(6); return; } const r = e.target.closest("[data-go]"); if (r) go(r.dataset.go); };
    });
    function go(k) { nav.push(T[k] || "Settings", (b, p) => { pages[k] ? pages[k](b, p) : pages.gen(b); b.addEventListener("click", (e) => { const t = e.target.closest(".sw"); if (t) { t.classList.toggle("on"); vib(6); return; } const r = e.target.closest("[data-go]"); if (r) go(r.dataset.go); }); }); }
  }

  function phoneApp(c) {
    const kb = [1, 2, 3, 4, 5, 6, 7, 8, 9, "*", 0, "#"]; let num = "";
    c.innerHTML = '<div class="nv"><div class="ph-d"></div><div class="ph-g"></div><div class="tab"></div><div class="callv"><div class="n"></div><small>calling…</small><button class="end nofit" aria-label="End"><svg viewBox="0 0 24 24"><path d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1z"/></svg></button></div></div>';
    const g = $(".ph-g", c), d = $(".ph-d", c), cv = $(".callv", c);
    kb.forEach((k, i) => { const b = E("button", "pk nofit", `<b>${k}</b><small>${typeof k === "number" && k > 1 ? LET[k - 1] : k === 0 ? "+" : "&nbsp;"}</small>`); b.style.cssText = `left:${63.5 + (i % 3) * 95}u;top:${Math.floor(i / 3) * 86}u;width:72u;height:72u;position:absolute`; b.onclick = () => { if (num.length < 15) num += k; d.textContent = num; vib(6); }; g.appendChild(b); });
    const call = E("button", "pk nofit ph-call", '<svg viewBox="0 0 24 24" style="width:34u;fill:#fff"><path d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1z"/></svg>');
    call.style.cssText = "left:158.5u;top:344u;width:72u;height:72u;position:absolute"; g.appendChild(call);
    const del = E("button", "pcb nofit", "⌫"); del.style.cssText = "left:291.5u;top:362u;bottom:auto;font-size:26u"; del.onclick = () => { num = num.slice(0, -1); d.textContent = num; }; g.appendChild(del);
    call.onclick = () => { if (!num) return; $(".n", cv).textContent = num; cv.classList.add("on"); };
    $(".end", cv).onclick = () => cv.classList.remove("on");
    $(".tab", c).innerHTML = ["Favorites", "Recents", "Contacts", "Keypad", "Voicemail"].map((t, i) => `<button class="${i === 3 ? "on" : ""}">${SVG('<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>')}${t}</button>`).join("");
  }

  function messagesApp(c) {
    c.innerHTML = '<div class="nv ms"><div class="mh"><i>BW</i><b>Birthday Wisher ›</b></div><div class="mb"></div><form class="mi"><input placeholder="iMessage" autocomplete="off"><button aria-label="Send">↑</button></form></div>';
    const mb = $(".mb", c), f = $(".mi", c), inp = $("input", c);
    const add = (t, me) => { const b = E("div", "bub " + (me ? "me" : "th")); b.textContent = t; mb.appendChild(b); mb.scrollTop = mb.scrollHeight; return b; };
    ["happy birthday zaina 🎂", "i made you a little room, hope you like it", "make a wish 🕯️"].forEach((t, i) => setTimeout(() => add(t, 0), i * 120));
    f.onsubmit = (e) => { e.preventDefault(); const v = inp.value.trim(); if (!v) return; inp.value = ""; mb.querySelectorAll(".dl").forEach((x) => x.remove()); add(v, 1); const dl = E("div", "dl", "Delivered"); mb.appendChild(dl); mb.scrollTop = mb.scrollHeight; vib(8); };
  }

  function cameraApp(c) {
    c.innerHTML = '<div class="nv cam"><div class="tp">●&nbsp;PHOTO</div><video autoplay muted playsinline></video><div class="cm-ms">Camera unavailable</div><div class="md"><div class="ml"><span>SLO-MO</span><span>VIDEO</span></div><b>PHOTO</b><div class="mr"><span>PORTRAIT</span><span>PANO</span></div></div><div class="th2"></div><button class="sht nofit" aria-label="Shutter"></button><div class="fl"><svg viewBox="0 0 24 24"><path d="M4 12a8 8 0 0 1 14-5.3M20 12a8 8 0 0 1-14 5.3M18 3v4h-4M6 21v-4h4"/></svg></div><div class="flash"></div></div>';
    const v = $("video", c), msg = $(".cm-ms", c), fl = $(".flash", c), th = $(".th2", c); let s = null, on = true;
    function start() { on = true; try { navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" }, audio: false }).then((m) => { if (!on) { m.getTracks().forEach((t) => t.stop()); return; } s = m; v.srcObject = m; v.classList.add("on"); msg.style.display = "none"; }).catch(() => { msg.style.display = "block"; }); } catch (e) { msg.style.display = "block"; } }
    function stop() { on = false; if (s) s.getTracks().forEach((t) => t.stop()); s = null; v.classList.remove("on"); }
    $(".sht", c).onclick = () => { vib(10); fl.animate([{ opacity: 0.9 }, { opacity: 0 }], { duration: 300 }); try { if (s && v.videoWidth) { const cv = document.createElement("canvas"); cv.width = 120; cv.height = 120; cv.getContext("2d").drawImage(v, 0, 0, 120, 120); th.style.backgroundImage = `url(${cv.toDataURL()})`; } } catch (e) {} };
    start(); return { show: start, hide: stop, destroy: stop };
  }

  function clockApp(c) {
    c.innerHTML = '<div class="nv"><div class="lt">World Clock</div><div class="wcl" style="overflow:auto;position:absolute;top:116u;bottom:83u;left:0;right:0"></div><div class="swp" style="display:none;position:absolute;top:100u;bottom:83u;left:0;right:0"><div class="sws">00:00.00</div><div class="swb"><button class="l" style="background:#333336">Lap</button><button class="s" style="background:#30d158">Start</button></div><div class="swl"></div></div><div class="tab"><button class="on">' + SVG('<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>') + 'World Clock</button><button>' + SVG('<circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2M9 3h6"/>') + 'Stopwatch</button></div></div>';
    const list = $(".wcl", c), swp = $(".swp", c), lt = $(".lt", c), tb = c.querySelectorAll(".tab button");
    const Z = [["Local", Intl.DateTimeFormat().resolvedOptions().timeZone], ["London", "Europe/London"], ["Dubai", "Asia/Dubai"], ["Karachi", "Asia/Karachi"], ["Tokyo", "Asia/Tokyo"], ["Sydney", "Australia/Sydney"], ["New York", "America/New_York"]];
    const paint = () => { list.innerHTML = Z.map(([n, z]) => { const d = new Date(), t = d.toLocaleTimeString("en-US", { timeZone: z, hour: "numeric", minute: "2-digit" }), day = d.toLocaleDateString("en-US", { timeZone: z, weekday: "short" }); const [tm, ap] = t.split(" "); return `<div class="wc"><div><small>${day}</small><span>${n === "Local" ? "Here" : n}</span></div><div><b>${tm}</b> <span>${ap || ""}</span></div></div>`; }).join(""); };
    paint(); const iv = setInterval(paint, 5000);
    tb[0].onclick = () => { tb[0].classList.add("on"); tb[1].classList.remove("on"); list.style.display = ""; swp.style.display = "none"; lt.textContent = "World Clock"; };
    tb[1].onclick = () => { tb[1].classList.add("on"); tb[0].classList.remove("on"); list.style.display = "none"; swp.style.display = ""; lt.textContent = "Stopwatch"; };
    let t0 = 0, acc = 0, run = false, raf = 0, laps = [];
    const fmt = (ms) => { const m = Math.floor(ms / 60000), s = Math.floor(ms / 1000) % 60, cs = Math.floor(ms / 10) % 100; return String(m).padStart(2, "0") + ":" + String(s).padStart(2, "0") + "." + String(cs).padStart(2, "0"); };
    const disp = $(".sws", c), bs = $(".s", c), bl = $(".l", c), ll = $(".swl", c);
    const loop = () => { disp.textContent = fmt(acc + performance.now() - t0); raf = requestAnimationFrame(loop); };
    bs.onclick = () => { if (!run) { run = true; t0 = performance.now(); loop(); bs.textContent = "Stop"; bs.style.background = "#ff453a"; bl.textContent = "Lap"; } else { run = false; cancelAnimationFrame(raf); acc += performance.now() - t0; bs.textContent = "Start"; bs.style.background = "#30d158"; bl.textContent = "Reset"; } };
    bl.onclick = () => { if (run) { laps.unshift(acc + performance.now() - t0); } else { acc = 0; laps = []; disp.textContent = "00:00.00"; } ll.innerHTML = laps.map((l, i) => `<div><span>Lap ${laps.length - i}</span><span>${fmt(l)}</span></div>`).join(""); };
    return () => { clearInterval(iv); cancelAnimationFrame(raf); };
  }

  function calendarApp(c) {
    const now = new Date(); let y = now.getFullYear(), m = now.getMonth();
    c.innerHTML = '<div class="nv"><div class="cal-h"><button class="pv">‹</button><span class="mt"></span><button class="nx">›</button></div><div class="cal-w">' + "SMTWTFS".split("").map((d) => `<span>${d}</span>`).join("") + '</div><div class="cal-g"></div><div class="msg" style="margin-top:20u">No events</div></div>';
    const g = $(".cal-g", c), mt = $(".mt", c);
    function paint() {
      mt.textContent = new Date(y, m, 1).toLocaleDateString("en-US", { month: "long", year: "numeric" });
      const f = new Date(y, m, 1).getDay(), n = new Date(y, m + 1, 0).getDate(), pn = new Date(y, m, 0).getDate(); let h = "";
      for (let i = 0; i < 42; i++) { const d = i - f + 1; const o = d < 1 || d > n; const dd = d < 1 ? pn + d : d > n ? d - n : d; const td = !o && d === now.getDate() && m === now.getMonth() && y === now.getFullYear(); h += `<span class="${td ? "td" : ""}${o ? " of" : ""}"><i>${dd}</i></span>`; }
      g.innerHTML = h;
    }
    $(".pv", c).onclick = () => { m--; if (m < 0) { m = 11; y--; } paint(); }; $(".nx", c).onclick = () => { m++; if (m > 11) { m = 0; y++; } paint(); }; paint();
  }

  function safariApp(c) {
    const F = [["Google", "https://www.google.com", "#4285f4", "G"], ["YouTube", "https://www.youtube.com", "#ff0000", "▶"], ["Wikipedia", "https://www.wikipedia.org", "#636366", "W"], ["Reddit", "https://www.reddit.com", "#ff4500", "R"], ["GitHub", "https://github.com", "#24292f", "⌥"], ["Spotify", "https://open.spotify.com", "#1db954", "♫"], ["Maps", "https://maps.google.com", "#34a853", "⌖"], ["News", "https://news.ycombinator.com", "#ff6600", "Y"]];
    c.innerHTML = `<div class="nv"><div class="saf"><h3>Favorites</h3><div class="fav">${F.map((f) => `<a href="${f[1]}" target="_blank" rel="noopener noreferrer"><i style="background:${f[2]}">${f[3]}</i>${f[0]}</a>`).join("")}</div><h3>Privacy Report</h3><div class="msg" style="text-align:left;padding:0 4u">Pages open in a new browser tab.</div></div><form class="sab"><input placeholder="Search or enter website name" autocapitalize="off" autocomplete="off"></form></div>`;
    $("form", c).onsubmit = (e) => { e.preventDefault(); const v = $("input", c).value.trim(); if (!v) return; const u = /^[\w-]+(\.[\w-]+)+(\/.*)?$/.test(v) ? "https://" + v : /^https?:\/\//.test(v) ? v : "https://duckduckgo.com/?q=" + encodeURIComponent(v); window.open(u, "_blank", "noopener"); $("input", c).value = ""; };
  }

  function musicApp(c) {
    c.innerHTML = '<div class="nv"><div class="mus"><h1>Music</h1><form class="sbar"><input placeholder="Artists, Songs, Lyrics, and More" autocomplete="off"><button>Search</button></form><div class="rs"><div class="msg">Songs play through the TV.</div></div></div><div class="npb"><img alt=""><div><b></b><small></small></div><button data-c="prev">' + SVG('<path d="M6 6h2v12H6zM20 6v12L9.5 12z"/>') + '</button><button data-c="pp"></button><button data-c="next">' + SVG('<path d="M16 6h2v12h-2zM4 6v12l10.5-6z"/>') + "</button></div></div>";
    const rs = $(".rs", c), npb = $(".npb", c); let R = [], q = 0;
    $("form", c).onsubmit = async (e) => {
      e.preventDefault(); const v = $("input", c).value.trim(); if (!v) return; const id = ++q; rs.innerHTML = '<div class="msg">Searching…</div>';
      let r = []; try { r = await window.TVC.search(v); } catch (x) {} if (id !== q) return; R = r || [];
      rs.innerHTML = R.length ? R.map((x, i) => `<div class="li nofit" data-i="${i}"><img alt="" src="${thumb(x.id)}"><div><div>${esc(x.title)}</div><small>${esc(x.by)}</small></div></div>`).join("") : '<div class="msg">No results.</div>';
    };
    rs.onclick = (e) => { const t = e.target.closest("[data-i]"); if (t && R[t.dataset.i]) { try { window.TVC.play(R[t.dataset.i]); } catch (x) {} setTimeout(np, 300); } };
    npb.onclick = (e) => { const b = e.target.closest("[data-c]"); if (b) { try { window.TVC[b.dataset.c](); } catch (x) {} setTimeout(np, 120); } };
    const PL = SVG('<path d="M7 4.5v15l13-7.5z"/>'), PA = SVG('<rect x="6" y="4.5" width="4" height="15" rx="1.2"/><rect x="14" y="4.5" width="4" height="15" rx="1.2"/>');
    function np() { let t = null; try { t = window.TVC.info(); } catch (e) {} npb.classList.toggle("on", !!t); if (!t) return; $("img", npb).src = t.art || ""; $("b", npb).textContent = t.title; $("small", npb).textContent = t.by || "TV"; $('[data-c="pp"]', npb).innerHTML = t.pl ? PA : PL; }
    np(); const iv = setInterval(np, 700); return () => clearInterval(iv);
  }

  function youtubeApp(c) {
    const TABS = [["Home", "trending today"], ["Subs", "new videos today"], ["Music", "music trending"], ["Live", "live now"], ["Podcasts", "podcast episodes"], ["More", ""]];
    const I = (d, x = "") => `<svg class="i ${x}" viewBox="0 0 24 24">${d}</svg>`;
    const SEARCH = I('<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>'), BACK = I('<path d="M15 5l-7 7 7 7"/>'), DOWN = I('<path d="M5 9l7 7 7-7"/>'), CHEV = I('<path d="M7 10l5 5 5-5"/>');
    const BELL = I('<path d="M6 17V11a6 6 0 0 1 12 0v6l2 2H4zM10 21h4"/>');
    const LIKE_D = '<path d="M7 11v9H4v-9zM7 11l4-8a2 2 0 0 1 2 2v4h6a2 2 0 0 1 2 2.300l-1.200 6A2 2 0 0 1 17.800 20H7"/>';
    const LIKE = I(LIKE_D), DISL = I(`<g transform="rotate(180 12 12)">${LIKE_D}</g>`), CMT = I('<path d="M4 5h16v11H9l-5 4z"/><path d="M8 9h8M8 12h5"/>'), SAVE = I('<path d="M6 3h12v18l-6-4.500L6 21z"/>'), SHARE = I('<path d="M14 4l7 6-7 6v-4c-6 0-9 2-11 6 1-6 4-10 11-10z"/>');
    const SPARK = I('<path d="M12 2c.8 5.200 4.800 9.200 10 10-5.200.8-9.200 4.800-10 10-.8-5.200-4.800-9.200-10-10 5.200-.8 9.200-4.800 10-10z"/>', "k"), KEB = I('<circle cx="12" cy="5" r="1.800"/><circle cx="12" cy="12" r="1.800"/><circle cx="12" cy="19" r="1.800"/>', "k");
    const PLAY = '<svg viewBox="0 0 24 24"><path d="M7 5v14l12-7z"/></svg>';
    c.innerHTML = `<div class="nv yx"><div class="yx-f"><div class="yx-h"><div class="yx-r1"><div class="yx-lg"><svg viewBox="0 0 28 20"><rect width="28" height="20" rx="5.500" fill="#f00"/><path d="M11 5.500v9l8-4.500z" fill="#fff"/></svg><b>YouTube</b></div><div class="yx-ra"><button aria-label="Notifications">${BELL}<span class="yx-bd">9+</span></button><button class="yx-s" aria-label="Search">${SEARCH}</button></div><form class="yx-sf"><button type="button" class="yx-sb" aria-label="Back">${BACK}</button><input placeholder="Search YouTube" autocomplete="off"><button aria-label="Search">${SEARCH}</button></form></div><div class="yx-ch">${TABS.map((x, i) => `<span class="${i ? "" : "on"}" data-q="${x[1]}">${x[0]}</span>`).join("")}</div></div><div class="rs"></div></div><div class="yx-p"><div class="yx-pv"><button class="yx-mn" aria-label="Minimise">${DOWN}</button><div class="fr"></div><div class="yx-tp"><i class="yx-ic"></i><div class="yx-bar"><i></i></div></div></div><div class="yx-pi"></div><div class="yx-pcm"></div><div class="yx-pu"></div></div></div>`;
    const root = $(".yx", c), f = $(".yx-f", c), rs = $(".rs", c), pl = $(".yx-p", c), fr = $(".fr", c), pi = $(".yx-pi", c), cm = $(".yx-pcm", c), pu = $(".yx-pu", c), inp = $("input", c); let R = [], q = 0, w = 0, tm = 0, ps = -1, mu = true, pt = 0;
    const tp = $(".yx-tp", c), bar = $(".yx-bar i", c);
    [c, root].forEach((n) => n.addEventListener("scroll", () => { n.scrollTop = 0; n.scrollLeft = 0; }));
    // clean playback: no embed chrome (cropped, non-interactive iframe), muted autoplay that unmutes once playing, our own tap to play / pause
    const post = (f, a) => { const i = fr.querySelector("iframe"); if (i && i.contentWindow) try { i.contentWindow.postMessage(JSON.stringify({ event: "command", func: f, args: a || [] }), "*"); } catch (e) {} };
    const setState = (st) => { ps = st; clearTimeout(pt); tp.classList.toggle("pz", st !== 1); if (st === 1 && mu) { mu = false; post("unMute"); post("setVolume", [100]); } };
    const onMsg = (e) => { const i = fr.querySelector("iframe"); if (!i || e.source !== i.contentWindow) return; let d; try { d = JSON.parse(e.data); } catch (x) { return; } const f = d && d.info; if (!f) return; if (f.playerState != null && f.playerState !== ps) setState(f.playerState); if (f.duration > 0 && f.currentTime >= 0) bar.style.transform = `scaleX(${Math.min(1, f.currentTime / f.duration)})`; };
    window.addEventListener("message", onMsg);
    tp.onclick = () => { if (ps === 1) return post("pauseVideo"); if (ps === 0) post("seekTo", [0, true]); if (mu) { mu = false; post("unMute"); } post("playVideo"); };
    const dur = (s) => { s = +s | 0; if (!s) return ""; const h = (s / 3600) | 0, m = ((s % 3600) / 60) | 0, x = s % 60, p2 = (n) => String(n).padStart(2, "0"); return h ? `${h}:${p2(m)}:${p2(x)}` : `${m}:${p2(x)}`; };
    const num = (n) => { n = +n; if (!(n >= 0)) return ""; const t = (v, u) => (v < 10 ? v.toFixed(1).replace(".0", "") : Math.round(v)) + u; return n >= 1e9 ? t(n / 1e9, "B") : n >= 1e6 ? t(n / 1e6, "M") : n >= 1e3 ? t(n / 1e3, "K") : String(n); };
    const ago = (t) => { const s = (Date.now() - t) / 1000; if (!(t > 0) || !(s >= 0)) return ""; const U = [[31536000, "y"], [2592000, "mo"], [604800, "w"], [86400, "d"], [3600, "h"], [60, "m"]]; for (const [k, u] of U) if (s >= k) return `${Math.floor(s / k)}${u} ago`; return "now"; };
    const hue = (s) => { let h = 0; for (const ch of s || "") h = (h * 31 + ch.charCodeAt(0)) % 360; return h; };
    const av = (by, src) => `<i class="yx-a" style="background:hsl(${hue(by)},45%,38%)">${esc((by || "?").trim().charAt(0).toUpperCase() || "?")}${src ? `<img alt="" referrerpolicy="no-referrer" src="${esc(src)}" onerror="this.remove()">` : ""}</i>`;
    const handle = (by) => (by ? "@" + by.replace(/\s+/g, "") : "");
    const card = (x, i) => `<div class="yx-v nofit" data-i="${i}" style="--d:${Math.min(i, 7)}"><div class="yx-t"><img alt="" loading="lazy" src="https://i.ytimg.com/vi/${x.id}/maxresdefault.jpg" onerror="this.onerror=null;this.src='${thumb(x.id)}'">${x.d > 0 ? `<span>${dur(x.d)}</span>` : ""}</div><div class="yx-c"><p>${esc(x.title)}</p><div class="yx-cr">${av(x.by, x.av)}<div class="yx-cn"><small>${esc(handle(x.by))}</small><small>${PLAY}${[num(x.v), ago(x.t)].filter(Boolean).join("&nbsp;&nbsp;")}</small></div><div class="yx-ca">${LIKE}${CMT}${SAVE}${KEB}</div></div></div></div>`;
    const paint = (x, first) => { pi.classList.toggle("ani", !!first); const m = [x.l >= 0 ? num(x.l) + " likes" : "", x.v >= 0 ? num(x.v) + " views" : "", ago(x.t)].filter(Boolean).join("&nbsp;&nbsp;"); pi.innerHTML = `${x.title ? `<h2>${esc(x.title)}</h2>` : ""}<div class="yx-pm"><span class="e"><b>${esc(handle(x.by))}</b>&nbsp;&nbsp;${m}</span><b>more</b></div><div class="yx-pa">${av(x.by, x.av)}<div class="yx-bl">${BELL}${CHEV}</div><div class="yx-pk">${LIKE}${DISL}${SHARE}${SPARK}${KEB}</div></div>`; };
    const stripHtml = (h) => new DOMParser().parseFromString(h || "", "text/html").body.textContent.trim();
    async function info(id) {
      const get = (p) => Promise.any(PIPED.map((b) => jget(`${b}/${p}/${id}`))).catch(() => null);
      const [d, k] = await Promise.all([get("streams"), get("comments")]); return { d, k };
    }
    const watch = (x) => {
      try { window.TVC.pp && window.TVC.info() && window.TVC.info().pl && window.TVC.pp(); } catch (e) {}
      clearTimeout(tm); const n = ++w; fr.style.backgroundImage = `url(https://i.ytimg.com/vi/${x.id}/maxresdefault.jpg),url(${thumb(x.id)})`; fr.innerHTML = `<iframe onload="this.style.opacity=1" allowfullscreen allow="autoplay;encrypted-media;picture-in-picture;fullscreen" src="https://www.youtube.com/embed/${x.id}?autoplay=1&mute=1&controls=0&rel=0&playsinline=1&modestbranding=1&iv_load_policy=3&disablekb=1&fs=0&cc_load_policy=0&enablejsapi=1${/^https?:/.test(location.origin) ? "&origin=" + encodeURIComponent(location.origin) : ""}"></iframe>`;
      ps = -1; mu = true; bar.style.transform = "scaleX(0)"; tp.classList.remove("pz"); clearTimeout(pt); pt = setTimeout(() => { if (ps !== 1) tp.classList.add("pz"); }, 2800);
      const ifr = fr.querySelector("iframe"), hello = () => { try { ifr.contentWindow.postMessage(JSON.stringify({ event: "listening", id: 1, channel: "widget" }), "*"); } catch (e) {} };
      ifr.addEventListener("load", () => { hello(); setTimeout(hello, 500); setTimeout(hello, 1500); });
      paint(x, 1); cm.style.display = "none"; pu.innerHTML = R.map((y, i) => (y.id === x.id ? "" : card(y, i))).join(""); root.classList.add("pl"); pl.classList.add("on"); pl.scrollTop = 0;
      info(x.id).then(({ d, k }) => {
        if (n !== w) return;
        if (d) { x = { ...x, title: x.title || d.title, by: x.by || d.uploader, av: x.av || d.uploaderAvatar, v: d.views >= 0 ? d.views : x.v, l: d.likes, t: x.t > 0 ? x.t : Date.parse(d.uploadDate) || 0 }; paint(x); }
        const t = k && k.comments && k.comments[0]; if (!t) return;
        cm.innerHTML = `<h3>Comments${k.commentCount > 0 ? `<small>${num(k.commentCount)}</small>` : ""}<s><i></i><i></i><i></i></s></h3><div>${av(t.author, t.thumbnail)}<p>${esc(stripHtml(t.commentText))}</p></div>`; cm.style.display = "block";
      });
    };
    $(".yx-mn", c).onclick = () => { w++; pl.classList.remove("on"); root.classList.remove("pl"); fr.innerHTML = ""; clearTimeout(pt); ps = -1; clearTimeout(tm); tm = setTimeout(() => { fr.style.backgroundImage = ""; }, 560); };
    async function go(v) { const id = ytId(v); if (id) return watch({ id }); const n = ++q; rs.innerHTML = '<div class="yx-v yx-sk"><div class="yx-t"></div><div class="yx-c"><p></p><p></p></div></div>'.repeat(3); f.scrollTo({ top: 0, behavior: "smooth" }); const r = await ytSearch(v); if (n !== q) return; R = r; rs.innerHTML = r.length ? r.map(card).join("") : '<div class="msg">No results.</div>'; }
    $("form", c).onsubmit = (e) => { e.preventDefault(); const v = inp.value.trim(); if (v) { root.classList.remove("ss"); inp.blur(); c.querySelectorAll(".yx-ch span").forEach((s) => s.classList.remove("on")); go(v); } };
    $(".yx-s", c).onclick = () => { root.classList.add("ss"); setTimeout(() => inp.focus({ preventScroll: true }), 50); };
    $(".yx-sb", c).onclick = () => { root.classList.remove("ss"); inp.blur(); };
    $(".yx-ch", c).onclick = (e) => { const s = e.target.closest("span"); if (!s || !s.dataset.q) return; c.querySelectorAll(".yx-ch span").forEach((x) => x.classList.toggle("on", x === s)); { const ch = s.parentNode, rc = s.getBoundingClientRect(), rp = ch.getBoundingClientRect(); ch.scrollBy({ left: (rc.left + rc.width / 2 - rp.left - rp.width / 2) * (ch.offsetWidth / rp.width), behavior: "smooth" }); } go(s.dataset.q); };
    const pick = (e) => { const ic = e.target.closest(".yx-ca svg.i:nth-child(1),.yx-ca svg.i:nth-child(3),.yx-pk svg.i:nth-child(-n+2)"); if (ic) { ic.classList.toggle("lk"); return; } if (e.target.closest(".yx-ca")) return; const t = e.target.closest("[data-i]"); if (t && R[t.dataset.i]) watch(R[t.dataset.i]); };
    rs.onclick = pick; pu.onclick = pick; pi.onclick = pick;
    go("trending today"); return () => { q++; w++; clearTimeout(pt); window.removeEventListener("message", onMsg); fr.innerHTML = ""; };
  }

  function shortsApp(c) {
    const T = ["Trending", "Funny", "Music", "Gaming", "Cats", "Science", "Sports", "Cooking"];
    c.innerHTML = `<div class="nv"><div class="shc">${T.map((t, i) => `<button class="nofit${i ? "" : " on"}" data-t="${t}">${t}</button>`).join("")}</div><div class="shf"></div></div>`;
    const F = $(".shf", c); let io, n = 0;
    const act = (s) => { F.querySelectorAll("iframe").forEach((i) => i.remove()); s.insertAdjacentHTML("afterbegin", `<iframe allow="autoplay;encrypted-media" src="https://www.youtube.com/embed/${s.dataset.id}?autoplay=1&controls=0&loop=1&playlist=${s.dataset.id}&playsinline=1&rel=0&modestbranding=1"></iframe>`); };
    async function go(t) {
      const id = ++n; io && io.disconnect(); F.innerHTML = '<div class="msg" style="padding-top:300u">Loading shorts…</div>';
      const r = (await ytSearch((t === "Trending" ? "" : t + " ") + "#shorts")).filter((x) => x.s || (x.d > 0 && x.d <= 61)); if (id !== n) return;
      if (!r.length) { F.innerHTML = '<div class="msg" style="padding-top:300u">Couldn’t load shorts. Try another topic.</div>'; return; }
      F.innerHTML = r.map((x) => `<section class="shs" data-id="${x.id}" style="background-image:url(${thumb(x.id)})"><div class="cp">${esc(x.title)}<br><small style="opacity:.7">${esc(x.by)}</small></div></section>`).join("");
      io = new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && act(e.target)), { root: F, threshold: 0.7 }); F.querySelectorAll(".shs").forEach((s) => io.observe(s));
    }
    $(".shc", c).onclick = (e) => { const b = e.target.closest("[data-t]"); if (!b) return; c.querySelectorAll("[data-t]").forEach((x) => x.classList.toggle("on", x === b)); go(b.dataset.t); };
    go("Trending"); return { hide() { F.querySelectorAll("iframe").forEach((i) => i.remove()); }, destroy() { n++; io && io.disconnect(); } };
  }

  function radioApp(c) {
    c.innerHTML = '<div class="nv"><div class="mus"><h1>Radio</h1><form class="sbar"><input placeholder="Search stations (jazz, lofi, news…)" autocomplete="off"><button style="background:#7f5af0">Tune</button></form><div class="rs"></div></div><div class="npb"><div><b></b><small>Live</small></div><button class="st">' + SVG('<rect x="6" y="6" width="12" height="12" rx="2"/>') + "</button></div></div>";
    const rs = $(".rs", c), npb = $(".npb", c), au = new Audio(); let R = [];
    async function go(v) { rs.innerHTML = '<div class="msg">Tuning…</div>'; try { R = (await jget("https://de1.api.radio-browser.info/json/stations/search?limit=36&hidebroken=true&order=clickcount&reverse=true&name=" + encodeURIComponent(v))).filter((s) => s.url_resolved); } catch (e) { R = []; } rs.innerHTML = R.length ? R.map((s, i) => `<div class="li nofit" data-i="${i}"><div><div>${esc(s.name)}</div><small>${esc(s.country || "")} ${esc((s.tags || "").split(",").slice(0, 2).join(" · "))}</small></div></div>`).join("") : '<div class="msg">No stations found.</div>'; }
    $("form", c).onsubmit = (e) => { e.preventDefault(); go($("input", c).value.trim()); };
    rs.onclick = (e) => { const t = e.target.closest("[data-i]"), s = t && R[t.dataset.i]; if (!s) return; try { if (/^https?:/.test(s.url_resolved)) { au.src = s.url_resolved; au.play().then(() => { $("b", npb).textContent = s.name; npb.classList.add("on"); }).catch(() => say("This station could not be played")); } } catch (x) {} };
    $(".st", c).onclick = () => { au.pause(); npb.classList.remove("on"); };
    go("lofi"); return () => { au.pause(); au.src = ""; };
  }

  function netflixApp(c) { c.innerHTML = '<div class="nv"><div class="nfx"><b>NETFLIX</b><p>Netflix can’t be embedded inside another page, so it opens in its own tab.</p><a href="https://www.netflix.com" target="_blank" rel="noopener noreferrer">Open Netflix</a></div></div>'; }

  // ---------- app registry ----------
  const stub = { doc: document, win: window, $: () => null, get: () => null, getFrom: () => null, esc, on() {}, bindSearch() {}, jget };
  const TVF = { weather: weatherApp, wikipedia: wikipediaApp, space: spaceApp, news: newsApp, calculator: calculatorApp, timer: timerApp, tictactoe: tictactoeApp, memory: memoryApp, maps: mapsApp, twitch: twitchApp, markets: marketsApp, pets: petsApp, jokes: jokesApp, photos: photosApp };
  const defs = {};
  Object.keys(TVF).forEach((k) => { const a = TVF[k](stub); defs[k] = { id: k, n: a.n, bg: a.bg, ic: a.ic, fac: TVF[k] }; });
  const N = (id, n, bg, ic, run, cls) => { defs[id] = { id, n, bg, ic, run, cls }; };
  N("phone", "Phone", "linear-gradient(#5bf675,#0ab53a)", SVG('<path d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1z"/>'), phoneApp);
  N("messages", "Messages", "linear-gradient(#5bf675,#0ab53a)", SVG('<path d="M12 3C6.5 3 2 6.6 2 11c0 2.4 1.3 4.5 3.4 6-.2 1.2-.8 2.4-1.6 3.3 1.8-.1 3.4-.8 4.6-1.7.8.2 1.7.4 2.6.4 5.5 0 10-3.6 10-8s-4.5-8-10-8z"/>'), messagesApp);
  N("safari", "Safari", "linear-gradient(#fff,#dfe6f2)", SVG('<circle cx="12" cy="12" r="10" fill="#1d8bff"/><path d="M16.2 7.8l-2.6 5.8-5.8 2.6 2.6-5.8z" fill="#fff"/><path d="M16.2 7.8l-2.6 5.8-3-3z" fill="#ff3b30"/>'), safariApp);
  N("music", "Music", "linear-gradient(#ff6b81,#fa2d48)", SVG('<path d="M19 3v12.5a3.5 3.5 0 1 1-2-3.16V6.3L10 7.7v10.8a3.5 3.5 0 1 1-2-3.16V5z"/>'), musicApp);
  N("camera", "Camera", "linear-gradient(#dcdce0,#8d8d94)", SVG('<path fill="#1c1c1e" fill-rule="evenodd" d="M9 4L7.4 6H4a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-3.4L15 4zm3 4a5 5 0 1 1 0 10 5 5 0 0 1 0-10zm0 2a3 3 0 1 0 0 6 3 3 0 0 0 0-6z"/>'), cameraApp);
  N("settings", "Settings", "linear-gradient(#c3c5cc,#8a8d94)", SVG('<path fill="#2c2c2e" fill-rule="evenodd" d="M19.4 13a7.5 7.5 0 0 0 0-2l2.1-1.6-2-3.4-2.5 1a7.4 7.4 0 0 0-1.7-1L14.9 3h-4l-.4 3a7.4 7.4 0 0 0-1.7 1l-2.5-1-2 3.4L6.6 11a7.5 7.5 0 0 0 0 2l-2.1 1.6 2 3.4 2.5-1c.5.4 1.1.7 1.7 1l.4 3h4l.4-3c.6-.3 1.2-.6 1.7-1l2.5 1 2-3.4zM12.9 15.5a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7z"/>'), settingsApp);
  N("clock", "Clock", "#000", "", clockApp, "clk");
  N("calendar", "Calendar", "#fff", "", calendarApp, "cal");
  N("notes", "Notes", "#fff", "", null, "nts");
  N("youtube", "YouTube", "#fff", '<svg viewBox="0 0 24 24" style="width:66%;height:66%"><rect x="1" y="5" width="22" height="14" rx="4" fill="#f00"/><path d="M10 9v6l5-3z" fill="#fff"/></svg>', youtubeApp);
  N("shorts", "Shorts", "linear-gradient(#ff4e50,#c4002b)", '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2"><rect x="6" y="2" width="12" height="20" rx="4"/><path d="M10.5 9v6l4.5-3z" fill="#fff"/></svg>', shortsApp);
  N("radio", "Radio", "linear-gradient(#7f5af0,#3b2bb5)", '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="2.2" fill="#fff"/><path d="M7.8 7.8a6 6 0 0 0 0 8.4M16.2 7.8a6 6 0 0 1 0 8.4M4.9 4.9a10 10 0 0 0 0 14.2M19.1 4.9a10 10 0 0 1 0 14.2"/></svg>', radioApp);
  N("netflix", "Netflix", "#000", '<b style="color:#e50914;font-size:30u;font-weight:900">N</b>', netflixApp);
  N("room", "Room", "linear-gradient(#ff8fb4,#e2487f)", '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" style="width:62%;height:62%"><path d="M4 11l8-7 8 7"/><path d="M6 10v10h12V10"/><path d="M10 20v-5h4v5"/></svg>', null);
  const PAGES = [["calendar", "photos", "camera", "maps", "weather", "clock", "notes", "settings", "youtube", "netflix", "shorts", "radio", "calculator", "news", "wikipedia", "markets", "room"], ["space", "timer", "tictactoe", "memory", "twitch", "pets", "jokes"]], DOCK = ["phone", "safari", "messages", "music"];
  const iconEls = {}; let page = 0, pageN = PAGES.length;
  function mkIcon(d) {
    const b = E("button", "ic nofit"); b.dataset.id = d.id; b.innerHTML = `<div class="ib ${d.cls || ""}" style="background:${d.bg}">${iconInner(d)}</div><span>${d.n}</span>`;
    iconEls[d.id] = b; return b;
  }
  function iconInner(d) {
    if (d.id === "calendar") return calHtml();
    if (d.id === "clock") return clkHtml();
    return d.ic;
  }
  const DAYS = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
  const calHtml = () => { const n = new Date(); return `<i>${DAYS[n.getDay()]}</i><b>${n.getDate()}</b>`; };
  const clkHtml = () => { const n = new Date(), s = n.getSeconds(), m = n.getMinutes() + s / 60, h = (n.getHours() % 12) + m / 60; let t = ""; for (let i = 0; i < 12; i++) t += `<line x1="30" y1="${i % 3 ? 7 : 6}" x2="30" y2="${i % 3 ? 9 : 10}" stroke="#222" stroke-width="${i % 3 ? 1 : 1.8}" transform="rotate(${i * 30} 30 30)"/>`; return `<svg viewBox="0 0 60 60"><circle cx="30" cy="30" r="29" fill="#fff"/>${t}<line x1="30" y1="30" x2="30" y2="17" stroke="#111" stroke-width="2.6" stroke-linecap="round" transform="rotate(${h * 30} 30 30)"/><line x1="30" y1="30" x2="30" y2="9" stroke="#111" stroke-width="2" stroke-linecap="round" transform="rotate(${m * 6} 30 30)"/><line x1="30" y1="34" x2="30" y2="8" stroke="#ff9500" stroke-width="1" transform="rotate(${s * 6} 30 30)"/><circle cx="30" cy="30" r="1.8" fill="#ff9500"/></svg>`; };
  let lastCal = "";
  function calTick() { const c = iconEls.calendar, k = calHtml(); if (c && k !== lastCal) { lastCal = k; $(".ib", c).innerHTML = k; } const l = iconEls.clock; if (l && sc.classList.contains("os")) $(".ib", l).innerHTML = clkHtml(); }
  // layout: iOS metrics on a 393u screen (60u icons, 27u side margins, 93u column pitch, 97u row pitch)
  const GX = 19, GP = 93, GY = 99, GR = 97, at = (v) => `calc(var(--p)*${v})`;
  PAGES.forEach((ids) => {
    const pg = E("div", "pg"), gr = E("div", "gr"); pg.appendChild(gr);
    ids.forEach((id, i) => { const b = mkIcon(defs[id]); b.style.left = at(GX + (i % 4) * GP); b.style.top = at(GY + Math.floor(i / 4) * GR); gr.appendChild(b); });
    pgs.appendChild(pg); dots.appendChild(E("i"));
  });
  DOCK.forEach((id, i) => { const b = mkIcon(defs[id]); b.style.left = at(GX + i * GP - 11); b.style.top = at(14); $("span", b).style.display = "none"; dock.appendChild(b); });
  lastCal = ""; calTick();
  function setPage(i, now) { page = i; pgs.style.transition = now ? "none" : "transform .45s " + EASE; pgs.style.transform = `translate3d(${-i * os.offsetWidth}px,0,0)`; dots.querySelectorAll("i").forEach((d, k) => d.classList.toggle("on", k === i)); }
  setPage(0, true);
  new ResizeObserver(() => setPage(page, true)).observe(os);

  // ---------- home paging ----------
  let swiped = false;
  hg.addEventListener("pointerdown", (e) => {
    const x0 = e.clientX, t0 = performance.now(), W = os.offsetWidth, k = sc.clientWidth ? sc.clientWidth / 393 : 1; let dx = 0; swiped = false;
    const mv = (ev) => { dx = (ev.clientX - x0); if (Math.abs(dx) > 8) swiped = true; if (!swiped) return; let off = dx; if ((page === 0 && dx > 0) || (page === pageN - 1 && dx < 0)) off = dx * 0.35; pgs.style.transition = "none"; pgs.style.transform = `translate3d(${-page * W + off}px,0,0)`; };
    const up = () => { removeEventListener("pointermove", mv); removeEventListener("pointerup", up); removeEventListener("pointercancel", up); const v = Math.abs(dx) / Math.max(1, performance.now() - t0); let n = page; if (swiped && (Math.abs(dx) > W * 0.2 || v > 0.4)) n = Math.max(0, Math.min(pageN - 1, page + (dx < 0 ? 1 : -1))); setPage(n); setTimeout(() => (swiped = false), 30); };
    addEventListener("pointermove", mv); addEventListener("pointerup", up); addEventListener("pointercancel", up);
  });
  hg.addEventListener("click", (e) => { if (swiped) { e.stopPropagation(); return; } const b = e.target.closest(".ic"); if (b) b.dataset.id === "room" ? leaveRoom() : launch(b.dataset.id); }, true);

  // ---------- windows ----------
  const wins = new Map(); let cur = null, order = [], busy = false, noteOpen = false;
  function rel(el) { let x = 0, y = 0; for (let n = el; n && n !== os; n = n.offsetParent) { x += n.offsetLeft; y += n.offsetTop; } if (el.closest(".pg")) x -= page * os.offsetWidth; return { x, y, w: el.offsetWidth, h: el.offsetHeight }; }
  const TINT = (bg) => { const m = (bg.match(/#[0-9a-f]{6}/i) || [])[0]; return m || "#444444"; };
  const OVR = "html,body{height:100%;background:#000!important}#app{display:block!important;position:absolute!important;inset:0;background:radial-gradient(120% 55% at 50% -8%,TINT77,#000 72%)!important}#app::before,#app .ic,#x{display:none!important}.body{opacity:1!important;translate:none!important;transition:none!important;padding:62px 14px 40px!important;position:absolute!important;inset:0;overflow:auto;scrollbar-width:none}.body::-webkit-scrollbar{display:none}";
  function mkWin(d) {
    const el = E("div", "pw nofit"); el.style.background = d.bg; const c = E("div", "pwc"); el.appendChild(c); wins$.appendChild(el);
    const w = { id: d.id, d, el, c, cl: null };
    if (d.fac) {
      const f = document.createElement("iframe"); f.title = d.n; f.setAttribute("allow", "autoplay; encrypted-media; fullscreen; picture-in-picture");
      f.srcdoc = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>${tvCss}</style><style>${OVR.replace(/TINT/g, TINT(d.bg))}</style></head><body class="app"><div id="app" class="on"><div class="body"></div></div></body></html>`;
      f.onload = () => {
        const doc = f.contentDocument, win = f.contentWindow, g = (s) => doc.querySelector(s), gf = (r, s) => r.querySelector(s);
        const ctx = { doc, win, $: g, get: g, getFrom: gf, esc, jget, on: (r, s, a) => r.addEventListener("click", (e) => { const t = e.target.closest(s); if (t) a(t); }), bindSearch: (r, fn) => { const form = gf(r, "form.bar"), inp = gf(form, "input"); form.onsubmit = (e) => { e.preventDefault(); fn(inp.value.trim()); }; } };
        try { w.cl = d.fac(ctx).run(g(".body")); } catch (e) { g(".body").innerHTML = '<p class="msg">Couldn’t open this app.</p>'; }
      };
      c.appendChild(f); fit();
    } else { w.cl = d.run(c, w); }
    wins.set(d.id, w); return w;
  }
  const hook = (w, k) => { const c = w.cl; if (c && typeof c === "object" && c[k]) try { c[k](); } catch (e) {} };
  function destroy(w) { const c = w.cl; try { typeof c === "function" ? c() : c && c.destroy && c.destroy(); } catch (e) {} w.el.remove(); wins.delete(w.id); order = order.filter((x) => x !== w.id); }
  function killAll() { [...wins.values()].forEach(destroy); cur = null; busy = false; noteOpen = false; hg.style.cssText = ""; }
  function zoomKf(r) {
    const W = os.offsetWidth, H = os.offsetHeight, p = W / 393, s = r.w / W, ins = (H - W) / 2;
    return { from: { transform: `translate(${r.x}px,${r.y - s * ins}px) scale(${s})`, clipPath: `inset(${ins}px 0px ${ins}px 0px round ${(r.rad || 13.6) * p / s}px)` }, to: { transform: "translate(0px,0px) scale(1)", clipPath: `inset(0px 0px 0px 0px round ${55 * p}px)` } };
  }
  function homeFx(away, dur) { hg.getAnimations().forEach((a) => a.cancel()); const k = [{ transform: "scale(1)", opacity: 1 }, { transform: "scale(1.14)", opacity: 0 }]; return hg.animate(away ? k : k.slice().reverse(), { duration: dur || 520, easing: away ? EO : EC, fill: "both" }); }
  function launch(id, fromRect) {
    if (busy || cur) return; const d = defs[id]; if (!d) return;
    if (id === "notes") return launchNote();
    busy = true; let w = wins.get(id); const fresh = !w; if (!w) w = mkWin(d);
    order = [id, ...order.filter((x) => x !== id)]; cur = w; w.el.classList.remove("hid"); fit();
    const r = fromRect || rel($(".ib", iconEls[id])); const kf = zoomKf(r);
    const a = w.el.animate([kf.from, kf.to], { duration: 620, easing: EO }); w.c.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, delay: 40, easing: "ease-out", fill: "backwards" });
    homeFx(true, 620); if (!fresh) hook(w, "show"); vib(6);
    a.onfinish = () => { busy = false; };
  }
  function closeToHome(from, fast, v, hf) {
    if (!cur) return; const w = cur; cur = null; busy = true; hook(w, "hide");
    const iconEl = iconEls[w.id] || iconEls.phone; const r = rel($(".ib", iconEl)), kf = zoomKf(r), D = fast ? 480 : 560, ez = SPV(14, D, Math.min(10, v || 0));
    w.el.getAnimations().forEach((a) => a.cancel()); hg.getAnimations().forEach((a) => a.cancel());
    const a = w.el.animate([from || kf.to, kf.from], { duration: D, easing: ez, fill: "forwards" });
    w.c.animate([{ opacity: 1 }, { opacity: 0 }], { duration: D * 0.38, delay: D * 0.42, easing: "ease-in-out", fill: "forwards" });
    hg.animate([hf || { transform: "scale(1.14)", opacity: 0 }, { transform: "scale(1.07)", opacity: 1, offset: 0.45 }, { transform: "scale(1)", opacity: 1 }], { duration: D, easing: ez, fill: "both" });
    a.onfinish = () => { w.el.classList.add("hid"); w.el.getAnimations().forEach((x) => x.cancel()); w.c.getAnimations().forEach((x) => x.cancel()); busy = false; };
  }
  function launchNote() {
    if (busy || cur || !window.PhoneIntro || !PhoneIntro.noteOpen) return; const r = rel($(".ib", iconEls.notes)), p = os.offsetWidth / 393;
    noteOpen = true; homeFx(true, 420); PhoneIntro.noteOpen({ left: r.x, top: r.y, width: r.w, height: r.h, rad: 13.6 * p });
  }
  new MutationObserver(() => { if (noteOpen && !sc.classList.contains("app")) { noteOpen = false; homeFx(false, 460); } }).observe(sc, { attributes: true, attributeFilter: ["class"] });

  // ---------- app switcher ----------
  function openSw(fromWin) {
    swr.innerHTML = ""; const ids = order.filter((x) => wins.has(x));
    ids.forEach((id) => { const d = defs[id], cd = E("div", "swc"); cd.dataset.id = id; cd.innerHTML = `<div class="t"><div class="ib ${d.cls || ""}" style="background:${d.bg}">${iconInner(d)}</div>${d.n}</div><div class="swcd" style="background:radial-gradient(120% 60% at 50% 0,${TINT(d.bg)}88,#0a0a0c 75%)"><div class="ib ${d.cls || ""}" style="background:${d.bg}">${iconInner(d)}</div>${d.n}</div>`; swr.appendChild(cd); });
    sw.classList.add("on"); const first = swr.firstElementChild; if (first) swr.scrollLeft = first.offsetLeft - swr.offsetWidth / 2 + first.offsetWidth / 2;
    [...swr.children].forEach((cd, i) => { if (!i) cd.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, delay: 90, easing: "ease-out", fill: "backwards" }); else cd.animate([{ transform: `translateX(${(i * 0.35 + 0.3) * 100}%) scale(.86)`, opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 760, delay: 40 + i * 30, easing: EO, fill: "backwards" }); });
    hg.style.opacity = ""; homeFx(true, 1);
  }
  function closeSw(now) { sw.classList.remove("on"); if (now) swr.innerHTML = ""; }
  let swDrag = null;
  swr.addEventListener("pointerdown", (e) => { const cd = e.target.closest(".swc .swcd"); if (!cd) return; swDrag = { el: cd.parentElement, y0: e.clientY, x0: e.clientX, dy: 0, t0: performance.now() }; });
  addEventListener("pointermove", (e) => {
    if (!swDrag) return; const dy = e.clientY - swDrag.y0, now = performance.now();
    if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(e.clientX - swDrag.x0)) { swDrag.v = (e.clientY - (swDrag.ly ?? e.clientY)) / Math.max(1, now - (swDrag.lt || now)); swDrag.dy = dy; swDrag.el.getAnimations().forEach((a) => a.cancel()); swDrag.el.style.transition = "none"; { const pr = Math.min(1, Math.max(0, -dy / 420)); swDrag.el.style.transform = dy < 0 ? `translateY(${dy}px) scale(${1 - 0.07 * pr})` : `translateY(${dy * 0.18}px)`; swDrag.el.style.opacity = String(1 - 0.4 * pr); } }
    swDrag.ly = e.clientY; swDrag.lt = now;
  });
  addEventListener("pointerup", (e) => {
    if (!swDrag) return; const d = swDrag; swDrag = null; const id = d.el.dataset.id, tap = Math.abs(e.clientY - d.y0) < 8 && Math.abs(e.clientX - d.x0) < 8;
    if (tap) { sw.classList.remove("on"); const p = os.offsetWidth / 393, W = os.offsetWidth; launchFromCard(id, { x: W * (1 - 245 / 393) / 2, y: 128 * p, w: 245 * p, h: 530 * p, rad: 30 }); return; }
    if (d.dy < -90 || (d.v < -0.5 && d.dy < -20)) dismissCard(d.el, d.v);
    else { const cur = d.el.style.transform || "none", co = d.el.style.opacity || "1"; d.el.style.transform = ""; d.el.style.opacity = ""; d.el.animate([{ transform: cur, opacity: co }, { transform: "none", opacity: 1 }], { duration: 560, easing: EO }); }
  });
  function dismissCard(el, v) {
    const w = wins.get(el.dataset.id), H = swr.offsetHeight, from = el.style.transform || "none", fo = el.style.opacity || "1", speed = Math.min(3, Math.max(0.8, Math.abs(v || 0)));
    el.style.pointerEvents = "none"; el.style.opacity = "";
    const sibs = [...swr.children].filter((x) => x !== el), pre = sibs.map((x) => x.getBoundingClientRect().left);
    el.style.position = "absolute"; el.style.left = el.offsetLeft + "px"; el.style.top = el.offsetTop + "px"; el.style.transform = "";
    el.animate([{ transform: from, opacity: fo }, { transform: `translateY(${-(H + 160)}px) scale(.88)`, opacity: 0 }], { duration: Math.round(Math.min(520, Math.max(300, 460 / speed))), easing: "cubic-bezier(.25,.6,.3,1)", fill: "forwards" });
    sibs.forEach((x, i) => { const dx = pre[i] - x.getBoundingClientRect().left; if (dx) x.animate([{ transform: `translateX(${dx}px)` }, { transform: "none" }], { duration: 620, delay: 30, easing: EO }); });
    if (w) destroy(w);
    if (!sibs.length) { closeSw(); homeFx(false, 520); setTimeout(() => { swr.innerHTML = ""; }, 620); }
    setTimeout(() => el.remove(), 560);
  }
  function launchFromCard(id, r) {
    const w = wins.get(id); if (!w) return closeSw(); busy = true; cur = w; order = [id, ...order.filter((x) => x !== id)]; w.el.classList.remove("hid"); fit(); hook(w, "show");
    const W = os.offsetWidth, H = os.offsetHeight, s = r.w / W, p = W / 393;
    const from = { transform: `translate(${r.x}px,${r.y}px) scale(${s})`, clipPath: `inset(0px 0px 0px 0px round ${30 * p / s}px)` }, to = { transform: "translate(0px,0px) scale(1)", clipPath: `inset(0px 0px 0px 0px round ${55 * p}px)` };
    homeFx(true, 1); const a = w.el.animate([from, to], { duration: 620, easing: EO }); a.onfinish = () => { busy = false; };
  }

  // ---------- bottom gesture bar: unlock / go home / switcher ----------
  let g = null;
  hb.addEventListener("pointerdown", (e) => { g = { y0: e.clientY, x0: e.clientX, t0: performance.now(), dy: 0, id: e.pointerId, lastT: performance.now(), lastY: e.clientY, v: 0 }; try { hb.setPointerCapture(e.pointerId); } catch (x) {} if (locked) lk.classList.add("drag"); });
  hb.addEventListener("pointermove", (e) => {
    if (!g || e.pointerId !== g.id) return; const k = sc.clientWidth / 393 || 1, dy = (g.y0 - e.clientY) / k; g.dy = dy; const now = performance.now(); g.v = (g.lastY - e.clientY) / k / Math.max(1, now - g.lastT); g.lastT = now; g.lastY = e.clientY;
    if (locked) { const t = Math.max(0, dy); lk.style.transform = `translateY(${-t * 0.5 * k}px) scale(${1 - Math.min(0.06, t / 2000)})`; lk.style.opacity = Math.max(0.2, 1 - t / 260); }
    else if (cur && !busy) {
      const W = os.offsetWidth, H = os.offsetHeight, p = W / 393, d = Math.max(0, dy) * p, s = Math.max(0.3, 1 - d / (H * 0.9)); cur.el.getAnimations().forEach((a) => a.cancel());
      cur.el.style.transform = `translate(${(W / 2) * (1 - s)}px,${H * (1 - s) - d * 0.35}px) scale(${s})`; cur.el.style.clipPath = `inset(0px round ${Math.min(120, 55 + (1 - s) * 90) * p}px)`; g.s = s; hg.style.transform = `scale(${1.14 - 0.14 * Math.min(1, (1 - s) * 3)})`; hg.style.opacity = Math.min(1, (1 - s) * 3);
    }
  });
  function endG(e) {
    if (!g || (e && e.pointerId !== g.id)) return; const d = g; g = null; const tap = Math.abs(d.dy) < 5 && performance.now() - d.t0 < 400;
    if (locked) {
      lk.classList.remove("drag"); lk.classList.add("snap");
      if (d.dy > 70 || d.v > 0.5 || tap) { lk.style.transform = ""; lk.style.opacity = ""; openPc(); } else { lk.style.transform = ""; lk.style.opacity = ""; }
      setTimeout(() => lk.classList.remove("snap"), 450); return;
    }
    if (sw.classList.contains("on")) { if (tap || d.dy > 40) { closeSw(); homeFx(false, 420); } return; }
    if (!cur) return;
    if (busy) return;
    const w = cur, W = os.offsetWidth, H = os.offsetHeight, p = W / 393;
    if (tap || d.dy < 10) { w.el.style.transform = ""; w.el.style.clipPath = ""; hg.style.transform = ""; hg.style.opacity = ""; homeFx(true, 1); return; }
    const s = d.s || 1, from = { transform: w.el.style.transform, clipPath: w.el.style.clipPath };
    if (d.v > 0.45 || d.dy > 260) { w.el.style.transform = ""; w.el.style.clipPath = ""; const hf = { transform: hg.style.transform || "scale(1.14)", opacity: hg.style.opacity || "0" }; hg.style.transform = ""; hg.style.opacity = ""; cur = w; closeToHome(from, true, Math.max(0, d.v) * 1000 / (H / p) * 1.4, hf); }
    else if (d.dy > 90) {
      // hold -> app switcher: shrink the app into the centre card position
      w.el.style.transform = ""; w.el.style.clipPath = ""; hg.style.transform = ""; hg.style.opacity = ""; busy = true; cur = null; hook(w, "hide");
      const sc2 = 245 / 393, to = { transform: `translate(${W * (1 - sc2) / 2}px,${128 * p}px) scale(${sc2})`, clipPath: `inset(0px round ${30 * p / sc2}px)` };
      const a = w.el.animate([from, to], { duration: 460, easing: EC, fill: "forwards" }); order = [w.id, ...order.filter((x) => x !== w.id)]; openSw(w);
      a.onfinish = () => { w.el.classList.add("hid"); w.el.getAnimations().forEach((x) => x.cancel()); busy = false; };
    } else { w.el.style.transform = ""; w.el.style.clipPath = ""; hg.style.transform = ""; hg.style.opacity = ""; homeFx(true, 1); }
  }
  hb.addEventListener("pointerup", endG); hb.addEventListener("pointercancel", endG);
  // swiping up on the home screen (no app open) does nothing, like iOS; tapping the indicator in the switcher goes home
  fit(); tick();
})();
