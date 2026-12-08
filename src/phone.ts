// @ts-nocheck
export {};
// Bedside phone: "Pick phone" popup (intro) or tapping the 3D phone (in game) raises room.ts' PHN model into a
// holding pose. The iPhone lock-screen DOM is drawn ON that model's screen: room.ts projects the four screen
// corners every frame (PhoneIntro.place) and this file maps the DOM onto them with a matrix3d homography.
// The first tap on the screen zooms it from the hand to fill the browser; X zooms back and puts the phone down.
(function () {
  var EW = 393, EH = 846, ER = 55; // screen element in CSS px; matches the PHN screen (.0712 x .1532 m, r .0091)
  var U = function (n) { return "calc(var(--p)*" + n + ")"; };
  var css = `
#phpick{position:fixed;left:50%;bottom:calc(46px + env(safe-area-inset-bottom,0px));transform:translate(-50%,16px) scale(.85);z-index:110;opacity:0;pointer-events:none;border:0;padding:14px 26px 14px 20px;border-radius:999px;display:flex;align-items:center;gap:10px;color:#fff;font:600 17px -apple-system,BlinkMacSystemFont,"SF Pro Text","Helvetica Neue",sans-serif;background:rgba(58,58,64,.6);-webkit-backdrop-filter:blur(24px) saturate(1.6);backdrop-filter:blur(24px) saturate(1.6);box-shadow:inset 0 0 0 1px rgba(255,255,255,.2),0 10px 30px rgba(0,0,0,.4);transition:opacity .45s,transform .55s cubic-bezier(.2,1.3,.4,1);cursor:pointer}
#phpick.on{opacity:1;transform:translate(-50%,0) scale(1);pointer-events:auto}
#ph{position:fixed;inset:0;z-index:120;display:none;pointer-events:none;font-family:-apple-system,BlinkMacSystemFont,"SF Pro Display","Helvetica Neue",sans-serif;-webkit-user-select:none;user-select:none;touch-action:manipulation;-webkit-tap-highlight-color:transparent}
#ph.on{display:block}
#ph.fit{pointer-events:auto}
#phmsg{display:flex;align-items:center;gap:10px;position:absolute;top:calc(12px + env(safe-area-inset-top,0px));left:12px;max-width:62vw;padding:10px 14px;border-radius:16px;color:#fff;font:500 14px/1.3 -apple-system,BlinkMacSystemFont,"SF Pro Text",sans-serif;background:rgba(60,60,67,.6);-webkit-backdrop-filter:blur(18px);backdrop-filter:blur(18px);box-shadow:inset 0 0 0 1px rgba(255,255,255,.14);opacity:0;transform:translateY(-8px);transition:opacity .5s,transform .5s;pointer-events:none}
#phmsg.on{opacity:1;transform:none;pointer-events:auto}
#phmx{flex:none;width:22px;height:22px;padding:0;border:0;border-radius:50%;color:#fff;background:rgba(255,255,255,.18);font:600 13px/22px -apple-system,BlinkMacSystemFont,sans-serif;text-align:center;cursor:pointer;-webkit-tap-highlight-color:transparent}
#phdev{position:absolute;left:0;top:0;width:${EW}px;height:${EH}px;transform-origin:0 0;pointer-events:auto;visibility:hidden;transition:opacity .3s}
#ph.off #phdev{opacity:0;pointer-events:none}
#ph.flat #phdev{transform:none!important}
#ph.anim #phdev{transition:clip-path .45s cubic-bezier(.4,0,.2,1),opacity .3s}
#phfr{position:absolute;opacity:0;pointer-events:none;background:#0a0a0c;box-shadow:0 0 0 2.5px #a39d8e,0 0 0 1px #3a3833 inset,0 0 0 100vmax rgba(8,0,6,.38),0 30px 90px rgba(0,0,0,.55);transition:opacity .4s ease}
#phfr.on{opacity:1}
#phscr{--p:min(calc(100cqw/393),calc(100cqh/852));position:relative;width:100%;height:100%;overflow:hidden;isolation:isolate;-webkit-mask-image:-webkit-radial-gradient(#fff,#000);mask-image:radial-gradient(#fff,#000);border-radius:${ER}px;background:#000;container-type:size;transition:border-radius .45s}
#phwp{position:absolute;inset:0;opacity:0;transition:opacity 1s ease;background:radial-gradient(75% 38% at 88% 24%,rgba(214,140,156,.6),transparent 72%),radial-gradient(70% 30% at 6% 52%,rgba(150,58,86,.55),transparent 72%),radial-gradient(80% 32% at 92% 70%,rgba(226,160,176,.28),transparent 72%),radial-gradient(90% 40% at 30% 100%,rgba(30,6,16,.9),transparent 70%),linear-gradient(168deg,#7b3548 0%,#59213a 38%,#3a1424 72%,#240a16 100%)}
#phisl{position:absolute;z-index:6;top:${U(13.6)};left:50%;width:${U(90.3)};height:${U(35.1)};margin-left:${U(-45.15)};border-radius:${U(17.55)};background:#000;overflow:hidden;color:#fff;-webkit-touch-callout:none;transition:width .5s cubic-bezier(.3,1.25,.5,1),height .5s cubic-bezier(.3,1.25,.5,1),margin-left .5s cubic-bezier(.3,1.25,.5,1),border-radius .5s,transform .3s cubic-bezier(.3,1.4,.5,1)}
#phisl.prs{transform:scale(.92)}
#phisl.np,#phisl.lt{width:calc(var(--p)*var(--iw,150));margin-left:calc(var(--p)*var(--iw,150)*-.5)}
#phisl.np{cursor:pointer}
#phisl .ltc{position:absolute;inset:0;display:flex;align-items:center;justify-content:space-between;padding:0 ${U(13)} 0 ${U(11)};opacity:0;pointer-events:none;transition:opacity .15s}
#phisl.lt .ltc{opacity:1;transition:opacity .25s .16s}
#phisl.lt:not(.exp) .cmp,#phisl.lt.np:not(.exp) .cmp{opacity:0;transition-delay:0s}
#phisl .ltc svg{display:block;width:${U(20)};height:${U(20)};fill:none;stroke:#8e8e93;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;transition:stroke .3s,fill .3s,filter .3s}
#phisl .ltc.on svg{stroke:#ffc83d;fill:rgba(255,200,61,.35);filter:drop-shadow(0 0 ${U(4)} rgba(255,200,61,.8))}
#phisl .ltc svg.pop{animation:phpop .5s cubic-bezier(.3,1.5,.5,1)}
#phisl .ltc span{font-size:${U(13.5)};font-weight:600;white-space:nowrap}
@keyframes phpop{0%{transform:scale(.4);opacity:.3}60%{transform:scale(1.25);opacity:1}100%{transform:scale(1)}}
#phisl.exp{width:${U(369)};margin-left:${U(-184.5)};height:${U(178)};border-radius:${U(46)}}
#phisl .art{display:block;object-fit:cover;background:linear-gradient(135deg,#ff7eb6,#7a3a50)}
#phisl .cmp{position:absolute;inset:0;display:flex;align-items:center;justify-content:space-between;padding:0 ${U(7)};opacity:0;transition:opacity .2s}
#phisl.np:not(.exp) .cmp{opacity:1;transition-delay:.15s}
#phisl .cmp .art{width:${U(19)};height:${U(19)};border-radius:${U(5.5)}}
#phisl .wv{display:flex;align-items:center;gap:${U(2)};height:${U(14)}}
#phisl .wv i{display:block;width:${U(2.4)};height:100%;border-radius:${U(2)};background:#ff8fc0;transform:scaleY(.3);transform-origin:50% 50%}
#phisl.pl .wv i{animation:phwv .8s ease-in-out infinite alternate}
#phisl.pl .wv i:nth-child(2){animation-delay:-.3s;animation-duration:.6s}#phisl.pl .wv i:nth-child(3){animation-delay:-.55s;animation-duration:.9s}#phisl.pl .wv i:nth-child(4){animation-delay:-.15s;animation-duration:.7s}
@keyframes phwv{0%{transform:scaleY(.25)}100%{transform:scaleY(1)}}
#phisl .ex{position:absolute;left:0;top:0;width:${U(369)};height:${U(178)};box-sizing:border-box;padding:${U(22)} ${U(24)};opacity:0;pointer-events:none;transition:opacity .15s}
#phisl.exp .ltc{opacity:0}
#phisl.exp .ex{opacity:1;pointer-events:auto;transition:opacity .3s .18s}
#phisl .ex .top{display:flex;align-items:center;gap:${U(12)}}
#phisl .ex .art{flex:none;width:${U(58)};height:${U(58)};border-radius:${U(13)}}
#phisl .ex .mt{flex:1;min-width:0;line-height:1.25}
#phisl .ex b,#phisl .ex span{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#phisl .ex b{font-size:${U(16)};font-weight:600}
#phisl .ex span{font-size:${U(14)};opacity:.6}
#phisl .ctl{display:flex;justify-content:center;align-items:center;gap:${U(46)};margin-top:${U(26)}}
#phisl .ctl button{border:0;background:none;color:#fff;padding:${U(4)};display:flex;cursor:pointer;transition:transform .15s,opacity .15s}
#phisl .ctl button:active{transform:scale(.86);opacity:.6}
#phisl .ctl svg{width:${U(30)};height:${U(30)}}
#phisl .ctl [data-c=pp] svg{width:${U(38)};height:${U(38)}}
#phlk{position:absolute;top:0;bottom:0;left:0;right:0;margin:auto;width:${U(393)};opacity:0;filter:blur(10px) brightness(.4);transform:scale(1.07);transition:opacity .9s cubic-bezier(.2,.8,.2,1),filter 1s cubic-bezier(.2,.8,.2,1),transform 1s cubic-bezier(.2,.8,.2,1);color:#fff}
#phscr.lit #phwp{opacity:1}
#phscr.lit #phlk{opacity:1;filter:none;transform:none}
#phscr.app #phlk{transform:scale(.93);filter:none;opacity:.55;transition:transform .5s,opacity .5s}
#phsb{position:absolute;top:${U(13)};height:${U(37)};left:${U(62)};right:${U(40.1)};display:flex;align-items:center;justify-content:space-between}
#phsb .car{position:absolute;top:0;bottom:0;left:${U(-62)};width:${U(151.35)};display:flex;align-items:center;justify-content:center;font-family:-apple-system,"SF Pro Text","SF Pro Display",BlinkMacSystemFont,"Helvetica Neue",Helvetica,Arial,sans-serif;font-size:${U(15.5)};transform:translateX(${U(14)});font-weight:600;letter-spacing:-.01em;color:#fff}
#phsb .r{margin-left:auto;display:flex;align-items:center;gap:${U(8.6)}}
#phsb svg{display:block;height:${U(12.5)};width:auto}
#phdate{position:absolute;top:${U(76)};left:0;right:0;text-align:center;font-size:${U(20)};line-height:${U(24)};font-weight:500;letter-spacing:.005em;color:rgba(255,232,238,.84)}
#phtime{position:absolute;top:${U(102)};left:0;right:0;text-align:center;font-size:${U(132)};line-height:1;font-weight:200;letter-spacing:${U(-2)};white-space:nowrap;transform:scaleY(1.2);transform-origin:50% 0;background:linear-gradient(180deg,rgba(255,238,242,.8) 0%,rgba(246,200,212,.5) 55%,rgba(232,170,188,.4) 100%);-webkit-background-clip:text;background-clip:text;color:transparent;-webkit-text-fill-color:transparent;filter:drop-shadow(0 ${U(2)} ${U(10)} rgba(60,10,30,.25))}
#phntf{position:absolute;left:${U(16)};right:${U(16)};bottom:${U(247)};height:${U(64)};display:flex;gap:${U(12)};align-items:center;padding:0 ${U(18)} 0 ${U(12)};border-radius:${U(32)};background:rgba(150,110,122,.34);-webkit-backdrop-filter:blur(30px) saturate(1.4);backdrop-filter:blur(30px) saturate(1.4);box-shadow:inset 0 0 0 .5px rgba(255,255,255,.14);cursor:pointer;transition:transform .18s}
#phntf:active{transform:scale(.97)}
#phntf .ic{flex:none;width:${U(40)};height:${U(40)};border-radius:${U(10)};background:linear-gradient(180deg,#9a9aa0,#5e5e64);display:flex;align-items:center;justify-content:center}
#phntf .tx{flex:1;min-width:0;line-height:1.2}
#phntf b{display:block;font-size:${U(17)};font-weight:600;letter-spacing:-.01em}
#phntf span{display:block;font-size:${U(16)};opacity:.82}
#phntf em{align-self:flex-start;margin-top:${U(11)};font-style:normal;font-size:${U(13)};opacity:.6}
#phbtn{position:absolute;left:${U(46)};right:${U(46)};bottom:${U(56)};display:flex;justify-content:space-between;align-items:center}
#phbtn .c{width:${U(50)};height:${U(50)};border-radius:50%;display:flex;align-items:center;justify-content:center;background:rgba(32,10,20,.55);-webkit-backdrop-filter:blur(18px);backdrop-filter:blur(18px)}
#phbtn #phx{background:rgba(255,255,255,.16);cursor:pointer;transition:transform .15s,background .15s}
#phbtn #phx:active{transform:scale(.92);background:rgba(255,255,255,.28)}
#phbtn svg{display:block}
#phhome{position:absolute;left:50%;bottom:${U(9)};width:${U(139)};height:${U(5)};margin-left:${U(-69.5)};border-radius:9px;background:rgba(255,255,255,.32)}
#phwg{position:absolute;left:${U(16)};right:${U(16)};bottom:${U(140)};display:flex;gap:${U(10)}}
#phwg .wd{flex:1;min-width:0;height:${U(84)};border-radius:${U(22)};padding:${U(12)} ${U(14)};box-sizing:border-box;background:rgba(255,255,255,.13);-webkit-backdrop-filter:blur(30px) saturate(1.4);backdrop-filter:blur(30px) saturate(1.4);box-shadow:inset 0 0 0 .5px rgba(255,255,255,.16);color:#fff;display:flex;flex-direction:column;justify-content:space-between;text-align:left;transition:transform .18s,background .3s,color .3s}
#phwm .wt{display:flex;align-items:center;gap:${U(9)}}
#phwm .art{display:block;width:${U(30)};height:${U(30)};border-radius:${U(8)};object-fit:cover;flex:none;background:linear-gradient(135deg,#ff7eb6,#7a3a50)}
#phwm .mt{min-width:0;flex:1;line-height:1.25}
#phwm .mt b,#phwm .mt span{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#phwm .mt b{font-size:${U(13)};font-weight:600}
#phwm .mt span{font-size:${U(11.5)};opacity:.6}
#phwm .wc{display:flex;justify-content:space-between;align-items:center;padding:0 ${U(8)}}
#phwm .wc button{border:0;background:none;color:#fff;padding:0;display:flex;cursor:pointer;transition:transform .15s,opacity .15s}
#phwm .wc button:active{transform:scale(.85);opacity:.6}
#phwm .wc svg{width:${U(20)};height:${U(20)}}
#phwm .wc [data-m=pp] svg{width:${U(24)};height:${U(24)}}
#phwm .wt .sb{border:0;background:rgba(255,255,255,.16);color:#fff;width:${U(28)};height:${U(28)};border-radius:50%;padding:0;display:flex;align-items:center;justify-content:center;flex:none;cursor:pointer}
#phwm .wt .sb svg{width:${U(15)};height:${U(15)}}
#phsrch{position:absolute;z-index:8;top:0;bottom:0;left:0;right:0;margin:auto;width:${U(393)};background:#000;padding:${U(56)} ${U(16)} 0;box-sizing:border-box;opacity:0;pointer-events:none;transition:opacity .25s;display:flex;flex-direction:column;color:#fff;text-align:left;overflow:hidden}
#phsrch.on{opacity:1;pointer-events:auto}
#phsrch .sbar{display:flex;gap:${U(12)};align-items:center;width:100%}
#phsrch input{flex:1 1 0;width:0;min-width:0;-webkit-appearance:none;appearance:none;box-sizing:border-box;height:${U(40)};border:0;border-radius:${U(20)};padding:0 ${U(16)};background:rgba(255,255,255,.14);color:#fff;font:${U(16)}/1 -apple-system,BlinkMacSystemFont,"SF Pro Text",sans-serif;outline:none;-webkit-user-select:text;user-select:text}
#phsrch input::placeholder{color:rgba(255,255,255,.45)}
#phsrch .sc{flex:none;margin-left:auto;border:0;background:none;color:#ff8cc0;font:600 ${U(15)}/1 -apple-system,sans-serif;cursor:pointer;padding:${U(6)}}
#phsrch .sr{flex:1;overflow-y:auto;margin-top:${U(14)};padding-bottom:${U(40)};-webkit-overflow-scrolling:touch}
#phsrch .sr button{display:flex;align-items:center;gap:${U(12)};width:100%;border:0;background:none;color:#fff;text-align:left;padding:${U(8)} 0;cursor:pointer;font-family:inherit}
#phsrch .sr button:active{opacity:.55}
#phsrch .sr img{width:${U(46)};height:${U(46)};border-radius:${U(8)};object-fit:cover;flex:none;background:linear-gradient(135deg,#ff7eb6,#7a3a50)}
#phsrch .sr span{min-width:0;flex:1;font-size:${U(15)};font-weight:600;line-height:1.25}
#phsrch .sr span b,#phsrch .sr span small{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-weight:inherit}
#phsrch .sr small{font-size:${U(12.5)};font-weight:400;opacity:.6}
#phsrch .sn{opacity:.55;font-size:${U(14)};padding:${U(10)} 0}
#phwl{cursor:pointer}
#phwl:active{transform:scale(.96)}
#phwl .wi{width:${U(32)};height:${U(32)};border-radius:50%;background:rgba(255,255,255,.16);display:flex;align-items:center;justify-content:center;color:#fff;transition:background .3s}
#phwl .wi svg{width:${U(18)};height:${U(18)};fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
#phwl.on{background:rgba(255,255,255,.92);color:#1c1c1e}
#phwl.on .wi{background:#ffc83d;color:#fff}
#phwl .wl b{display:block;font-size:${U(15)};font-weight:600;line-height:1.2}
#phwl .wl span{display:block;font-size:${U(12.5)};opacity:.6;line-height:1.3}
#phapp{position:absolute;left:0;top:0;width:100%;height:100%;background:transparent;border-radius:0;opacity:0;pointer-events:none;overflow:hidden;color:#e8e8ea;text-align:left;transition:clip-path .48s cubic-bezier(.2,.9,.25,1),opacity .2s;will-change:clip-path}
#phapp.on{opacity:1;pointer-events:auto}
#phapp .in{position:absolute;top:0;bottom:0;left:0;right:0;margin:auto;width:${U(393)};background:#000;overflow:hidden}
#phscr.app #phwp{opacity:0}
#phsb2{position:absolute;z-index:6;top:${U(13)};height:${U(37)};left:${U(62)};right:${U(40.1)};display:flex;align-items:center;justify-content:space-between;pointer-events:none}
#phtm{opacity:0;transition:opacity .3s;margin-left:0;text-align:left;font-size:${U(17.5)};font-weight:600;letter-spacing:-.01em;font-variant-numeric:tabular-nums;color:#fff}
#phscr.app #phtm{opacity:1}
#phscr.app #phsb .car{opacity:0}
#phsb2 .r{display:flex;align-items:center;gap:${U(8.6)}}
#phsb2 svg{display:block;height:${U(12.5)};width:auto}
#phback,#phib{position:absolute;top:${U(48)};left:${U(16)};width:${U(44)};height:${U(44)};border:0;padding:0;border-radius:50%;display:flex;align-items:center;justify-content:center;cursor:pointer;color:#fff;background:rgba(58,58,62,.62);-webkit-backdrop-filter:blur(20px);backdrop-filter:blur(20px);box-shadow:inset 0 0 0 .5px rgba(255,255,255,.14);transition:transform .15s,background .15s}
#phback{z-index:2}#phib{z-index:5}
#phback:active,#phib:active{transform:scale(.92);background:rgba(96,96,102,.72)}
#phback svg,#phib svg{width:${U(12)};height:${U(20)};display:block}
#phnh .pl{position:absolute;z-index:2;top:${U(48)};right:${U(16)};height:${U(44)};padding:0 ${U(17)};border-radius:${U(22)};display:flex;align-items:center;gap:${U(24)};background:rgba(58,58,62,.62);-webkit-backdrop-filter:blur(20px);backdrop-filter:blur(20px);box-shadow:inset 0 0 0 .5px rgba(255,255,255,.14)}
#phnh .pl svg{width:${U(22)};height:${U(22)};display:block}
#phnote{position:absolute;left:${U(25)};right:${U(25)};top:${U(96)};bottom:0;padding-bottom:${U(60)};overflow-y:auto;scrollbar-width:none;text-align:left;-webkit-mask-image:linear-gradient(#000 calc(100% - ${U(44)}),transparent);mask-image:linear-gradient(#000 calc(100% - ${U(44)}),transparent)}
#phnote::-webkit-scrollbar,#phins .is::-webkit-scrollbar{display:none}
#phnote h1{margin:0 0 ${U(30)};padding:0;text-align:left;font-size:${U(22)};line-height:${U(34)};font-weight:700;letter-spacing:-.01em;color:#e6e6e8}
#phnote p{margin:0 0 ${U(24)};text-align:left;font-size:${U(15)};line-height:${U(24)};font-weight:400;color:#dadadd}
#phclick{display:inline;color:#ff8cc0;font-weight:600;cursor:pointer;text-decoration:underline;text-decoration-thickness:1.5px;text-underline-offset:${U(3)};animation:phbr 2.2s ease-in-out infinite}
@keyframes phbr{50%{opacity:.4}}
#phins{position:absolute;z-index:3;inset:0;background:#000;text-align:left;transform:translateX(104%);transition:transform .5s cubic-bezier(.2,.9,.25,1)}
#phins.on{transform:none}
#phins .is{position:absolute;top:${U(100)};bottom:0;left:0;right:0;overflow-y:auto;padding:0 ${U(16)} ${U(64)};scrollbar-width:none;text-align:left;-webkit-mask-image:linear-gradient(#000 calc(100% - ${U(44)}),transparent);mask-image:linear-gradient(#000 calc(100% - ${U(44)}),transparent)}
#phins h2{margin:${U(6)} ${U(6)} ${U(4)};padding:0;text-align:left;font-size:${U(32)};line-height:1.1;font-weight:800;letter-spacing:-.02em;color:#fff}
#phins .pi-sub{margin:0 ${U(6)} ${U(16)};text-align:left;font-size:${U(14.5)};line-height:${U(20)};color:#8e8e93}
#phins h3{margin:${U(20)} ${U(8)} ${U(8)};padding:0;text-align:left;font-size:${U(12)};font-weight:600;letter-spacing:.08em;text-transform:uppercase;color:#ff9cc6}
#phins .pi-card{display:block;background:#111113;border-radius:${U(18)};box-shadow:inset 0 0 0 .5px rgba(255,255,255,.09);overflow:hidden}
#phins .pi-row{display:flex;flex-direction:row;align-items:flex-start;gap:${U(12)};padding:${U(12)} ${U(14)};text-align:left}
#phins .pi-row+.pi-row{border-top:.5px solid rgba(255,255,255,.08)}
#phins .pi-ico{flex:none;width:${U(38)};height:${U(38)};border-radius:${U(11)};display:flex;align-items:center;justify-content:center;background:linear-gradient(160deg,rgba(255,126,182,.26),rgba(255,255,255,.05));box-shadow:inset 0 0 0 .5px rgba(255,255,255,.1)}
#phins .pi-ico svg{width:${U(22)};height:${U(22)};fill:none;stroke:#ffc2dc;stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round}
#phins .pi-tx{flex:1;min-width:0;text-align:left}
#phins .pi-tx b{display:block;font-size:${U(15)};font-weight:600;color:#f2f2f4;line-height:${U(19)};overflow-wrap:anywhere}
#phins .pi-tx span{display:block;font-size:${U(13)};line-height:${U(18)};color:#8e8e93;margin-top:${U(2)};overflow-wrap:anywhere}
#phins.on .pi-sec{animation:phup .6s cubic-bezier(.2,.8,.2,1) backwards}
#phins.on .pi-sec:nth-child(4){animation-delay:.1s}#phins.on .pi-sec:nth-child(5){animation-delay:.16s}#phins.on .pi-sec:nth-child(6){animation-delay:.22s}#phins.on .pi-sec:nth-child(7){animation-delay:.28s}#phins.on .pi-sec:nth-child(8){animation-delay:.34s}
@keyframes phup{from{opacity:0;transform:translateY(${U(14)})}}
#phapp .hb{position:absolute;z-index:6;left:50%;bottom:${U(9)};width:${U(139)};height:${U(5)};margin-left:${U(-69.5)};border-radius:9px;background:rgba(255,255,255,.32);cursor:pointer}
`;
  var st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);

  var wrap = document.createElement("div");
  wrap.innerHTML =
    '<button id="phpick"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="7" y="2.5" width="10" height="19" rx="2.6"/><path d="M10.5 18.5h3"/></svg>Pick phone</button>' +
    '<div id="ph"><div id="phmsg"><span>Double-tap the phone screen to maximize / minimize it</span><button id="phmx" type="button" aria-label="Dismiss hint">×</button></div>' +
    '<div id="phdev"><div id="phscr"><div id="phwp"></div><div id="phisl"><div class="cmp"><img class="art" alt=""><div class="wv"><i></i><i></i><i></i><i></i></div></div><div class="ex"><div class="top"><img class="art" alt=""><div class="mt"><b></b><span></span></div><div class="wv"><i></i><i></i><i></i><i></i></div></div><div class="ctl"><button data-c="prev" aria-label="Previous"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M11 6v12L2.5 12zM21 6v12l-8.5-6z"/></svg></button><button data-c="pp" aria-label="Play/Pause"></button><button data-c="next" aria-label="Next"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M13 6v12l8.5-6zM3 6v12l8.5-6z"/></svg></button></div></div></div><div id="phlk">' +
    '<div id="phsb"><span class="car"></span><div class="r"><span id="phsig"></span>' +
    '<svg viewBox="0 0 18.3 13.6" style="width:calc(var(--p)*18.3);height:calc(var(--p)*13.6)" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round"><path d="M1.09 4.94A11.4 11.4 0 0 1 17.21 4.94"/><path d="M4.06 7.91A7.2 7.2 0 0 1 14.24 7.91"/><path d="M9.15 13L6.46 10.31A3.8 3.8 0 0 1 11.84 10.31Z" fill="#fff" stroke-width="1.2" stroke-linejoin="round"/></svg>' +
    '<span id="phbat"></span></div></div>' +
    '<div id="phdate"></div><div id="phtime"></div>' +
    '<div id="phntf"><div class="ic"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.500v.01"/></svg></div>' +
    '<div class="tx"><b>instructions</b><span>tap to view.</span></div><em>now</em></div>' +
    '<div id="phwg">' +
    '<div class="wd" id="phwm"><div class="wt"><img class="art" alt=""><div class="mt"><b>Not Playing</b><span>TV</span></div><button class="sb" data-s="1" aria-label="Search music"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg></button></div><div class="wc"><button data-m="prev" aria-label="Previous"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M11 6v12L2.5 12zM21 6v12l-8.5-6z"/></svg></button><button data-m="pp" aria-label="Play/Pause"></button><button data-m="next" aria-label="Next"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M13 6v12l8.5-6zM3 6v12l8.5-6z"/></svg></button></div></div>' +
    '<div class="wd" id="phwl" role="button" aria-label="Lights"><div class="wi"><svg viewBox="0 0 24 24"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.7.7 1 1.5 1 2.5h6c0-1 .3-1.8 1-2.5A6 6 0 0 0 12 3z"/></svg></div><div class="wl"><b>Lights</b><span>Off</span></div></div>' +
    '</div>' +
    '<div id="phbtn"><div class="c"><svg width="22" height="22" viewBox="0 0 24 24" fill="#fff"><path fill-rule="evenodd" d="M8.500 1.500h7a.8.8 0 0 1 .8.8v3.400c0 .6-.3 1.100-.8 1.500l-.4.300V21a1.700 1.700 0 0 1-1.700 1.700H9.600A1.700 1.700 0 0 1 7.900 21V7.500l-.4-.3a1.900 1.900 0 0 1-.8-1.500V2.300a.8.8 0 0 1 .8-.8zM12 10.200a1.300 1.300 0 0 0-1.300 1.300v1.800a1.300 1.300 0 0 0 2.600 0v-1.800A1.300 1.300 0 0 0 12 10.200z"/></svg></div>' +
    '<div class="c" id="phx" role="button" aria-label="Close"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.600" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></div>' +
    '<div class="c"><svg width="24" height="24" viewBox="0 0 24 24" fill="#fff"><path fill-rule="evenodd" d="M9.200 3.500h5.600l1.300 2H19a2.500 2.500 0 0 1 2.500 2.500v9.500A2.500 2.500 0 0 1 19 20H5a2.500 2.500 0 0 1-2.500-2.500V8A2.500 2.500 0 0 1 5 5.500h3.900zM12 8.300a4.400 4.400 0 1 0 0 8.800 4.400 4.400 0 0 0 0-8.800z"/></svg></div></div>' +
    '<div id="phhome"></div></div>' +
    '<div id="phapp"><div class="in" id="phin"></div></div>' +
    '</div></div></div>';
  while (wrap.firstChild) document.body.appendChild(wrap.firstChild);

  var $ = function (s) { return document.querySelector(s); };

  // ---- Notes-style app + Instructions page ----
  var NOTE_H = "hi, this is that something i was working on from almost a month ago (if u ever read the emails ;E";
  var NOTE_P1 = "so, starting off with the whole point of this. i wish you a happy Happy HAPPY birthday, this day of the year in 2007, the prettiest bilal rani was born which should be celebrated as a world wide festival, but I definitely do and I hope you don’t hate what I made, and if you don’t like it bhashiye diyo mere";
  var CHEV = '<svg viewBox="0 0 12 20" fill="none" stroke="#fff" stroke-width="2.7" stroke-linecap="round" stroke-linejoin="round"><path d="M10 2L2.5 10 10 18"/></svg>';
  var IC = {
    door: '<path d="M6 21V4.5A1.5 1.5 0 0 1 7.5 3h9A1.5 1.5 0 0 1 18 4.5V21"/><path d="M4 21h16"/><path d="M14.4 12.4v.2"/>',
    ceil: '<path d="M12 3v5"/><path d="M5 17a7 7 0 0 1 14 0z"/><path d="M10 20.5h4"/>',
    lamp: '<path d="M9 3h6l3 9H6z"/><path d="M12 12v8M8 21h8"/>',
    cake: '<path d="M4 20h16v-5a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2z"/><path d="M4 16.5c2 1.5 4 1.5 6 0s4-1.5 6 0c1.2 1 2.6 1 4 0"/><path d="M12 13V9.5"/><path d="M12 3c1.1 1.2 1.1 2.4 0 3.3-1.1-.9-1.1-2.1 0-3.3z"/>',
    chair: '<path d="M6.5 11V7a3 3 0 0 1 3-3h5a3 3 0 0 1 3 3v4"/><path d="M3.5 11.5a2 2 0 0 1 2 2V16h11v-2.5a2 2 0 0 1 4 0V19h-17z"/><path d="M7 19v2M17 19v2"/>',
    dchair: '<path d="M8 3h8v8H8z"/><path d="M6.5 14h11"/><path d="M12 14v4"/><path d="M7 21l5-3 5 3"/>',
    laptop: '<rect x="5" y="5" width="14" height="10" rx="1.5"/><path d="M3 19h18"/>',
    spk: '<rect x="6" y="2.5" width="12" height="19" rx="3.2"/><circle cx="12" cy="15" r="3"/><circle cx="12" cy="7.2" r="1.1"/>',
    tv: '<rect x="2" y="5" width="20" height="13" rx="2"/><path d="M8 21h8M12 18v3"/>',
    bean: '<path d="M5 20c-1.6-6 1-12 7-12s8.6 6 7 12c-4 1.2-10 1.2-14 0z"/><path d="M9 8.3c.6-2.2 5.4-2.2 6 0"/>',
    cur: '<path d="M3 4h18"/><path d="M5 4c0 6 .3 10-2 16h5.5C7.4 14 7.6 10 8.4 4zM19 4c0 6-.3 10 2 16h-5.5c1.1-6 .9-10.1.1-16z"/>',
    drawer: '<rect x="4" y="5" width="16" height="14" rx="2"/><path d="M4 12h16"/><path d="M9.5 8.5h5M9.5 15.5h5"/>',
    bench: '<path d="M4 11V9a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v2"/><path d="M3 14a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v3H3z"/><path d="M5 17v3M19 17v3"/>',
    bed: '<path d="M3 19V6M3 15h18v4M21 15v-3a3 3 0 0 0-3-3h-7v6"/><circle cx="7" cy="11.4" r="1.8"/>',
    hub: '<path d="M5 15a7 7 0 0 1 14 0v3a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2z"/><path d="M9 14.5c1.5 1 4.5 1 6 0"/>',
    bal: '<path d="M3 6c4 4 14 4 18 0"/><path d="M7 9.4V11M12 11v1.6M17 9.4V11"/><circle cx="7" cy="13.4" r="1.6"/><circle cx="12" cy="15" r="1.6"/><circle cx="17" cy="13.4" r="1.6"/>',
    phone: '<rect x="7" y="2.5" width="10" height="19" rx="2.6"/><path d="M10.5 18.5h3"/>',
    cup: '<path d="M5 9h11v5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5z"/><path d="M16 11h1.5a2.5 2.5 0 0 1 0 5H16"/><path d="M9 4v2M12 4v2"/>',
    stand: '<circle cx="12" cy="4.5" r="2"/><path d="M12 8v6M9 21l3-7 3 7M8 11l4-3 4 3"/>',
    walk: '<circle cx="12" cy="12" r="9"/><path d="M12 7v10M7 12h10"/>',
    tap: '<path d="M9 11V5.5a1.6 1.6 0 0 1 3.2 0V10l4 .8A2.5 2.5 0 0 1 18 13.3V16a5 5 0 0 1-5 5h-1.6a4 4 0 0 1-3.2-1.6L5.5 15a1.5 1.5 0 0 1 2.3-1.9L9 14.3"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M18.7 5.3l-2.1 2.1M7.4 16.6l-2.1 2.1"/>',
    save: '<path d="M5 3h11l3 3v15H5z"/><path d="M8 3v5h7V3M8 21v-7h8v7"/>',
    note: '<path d="M6 3h9l4 4v14H6z"/><path d="M15 3v4h4M9 12h7M9 16h5"/>'
  };
  function row(k, t, d) { return '<div class="pi-row"><div class="pi-ico"><svg viewBox="0 0 24 24">' + IC[k] + '</svg></div><div class="pi-tx"><b>' + t + '</b><span>' + d + '</span></div></div>'; }
  function sec(h, rows) { return '<div class="pi-sec"><h3>' + h + '</h3><div class="pi-card">' + rows.join("") + '</div></div>'; }
  var INS =
    '<h2>Instructions</h2><div class="pi-sub">Everything in this room is interactive. Here’s what does what.</div>' +
    sec("Getting around", [
      row("walk", "Walk", "Drag on the screen: up to go forward, down to go back, left or right to turn. On a keyboard use W A S D or the arrow keys."),
      row("tap", "Interact", "Things you can use show a small dot. Get close and the dot turns into an icon. Tap the object itself to use it."),
      row("stand", "Stand up", "After sitting down, tap the stand-up button on the screen to get back on your feet.")
    ]) +
    sec("Lights & ambience", [
      row("ceil", "Ceiling light", "Turns the main room light on or off."),
      row("lamp", "Desk lamp & bedside lamp", "Switch each lamp on or off."),
      row("bal", "Balcony lights", "Switches the balcony lights on or off."),
      row("cur", "Curtains", "Draws the curtains open or closed."),
      row("door", "Door", "Opens or closes the balcony door.")
    ]) +
    sec("Devices", [
      row("tv", "TV", "Opens the remote: search songs, play, pause, skip, mute and set the volume. The song and artwork show on the TV."),
      row("spk", "Speaker", "Switches the speaker’s glow on or off."),
      row("laptop", "Laptop", "Sit on the desk chair first, then tap the laptop to turn it on or off (it starts off). It runs Windows for Zaina on its own screen (PIN 0201); a hint at the top left says to double-tap the screen to maximize / minimize it (fullscreen landscape, rotated on a portrait phone) and disappears after 6 seconds. Double-tap again to go back to the room."),
      row("cup", "Tea cup", "The pink cup beside the laptop is filled with tea. Tap it to take one sip: the cup lifts to your face, tilts, the tea level drops a little and it goes back to the desk. It plays one full cycle at a time and waits 1 second before it can be used again. Tap Keep (same style as Stand up) to put the cup straight back. When it is empty the next tap refills it."),
      row("hub", "Home Hub", "The panel on the bedside table: Home, Lights, Devices, Scenes and Graphics."),
      row("phone", "Phone", "Pick it up from the bed and use it right where it is. Double-tap the screen to maximize it: the whole iPhone shows face-on with a little of the room at the sides. Double-tap anywhere on the maximized screen to minimize it again. Tap X to put it down. The status bar shows the T-Mobile carrier on the lock screen and the time while an app is open. The lock screen has a music widget (same player as the TV) and a lights switch. Press the Dynamic Island while music plays and it squeezes, then springs open into the player controls. Switching the lights on or off opens the island for a moment with a glowing bulb. The hint pill disappears after 6 seconds.")
    ]) +
    sec("Furniture", [
      row("drawer", "Drawers", "Tap any drawer or cabinet door on the desk, the TV stand or the window bench to slide it out. Tap it again to close it.")
    ]) +
    sec("Seats", [
      row("bed", "Bed", "Tap to sit and look around."),
      row("bean", "Bean bags", "Two bean bags by the TV."),
      row("bench", "Window bench", "A seat under the window."),
      row("dchair", "Desk chair", "Sit at the desk to use the laptop."),
      row("chair", "Balcony chairs", "Sit out on the balcony, next to the table.")
    ]) +
    sec("Outside", [
      row("cake", "Birthday cake", "On the balcony table. Tap it to blow out the candles.")
    ]) +
    sec("Graphics settings", [
      row("hub", "Open Home Hub", "Walk up to the Home Hub on the bedside table and tap it."),
      row("gear", "Graphics tab", "Pick a Quality Preset, Render Scale, Texture Sharpness and FPS limit. Turn Dynamic Resolution, the FPS Counter, Ray Tracing and Path Tracing on or off. Path Tracing needs a powerful GPU."),
      row("save", "Autosave", "Your progress saves by itself. Choose Continue next time to pick up where you left off.")
    ]);
  $("#phin").innerHTML =
    '<div id="phsb2"><span id="phtm"></span><div class="r"></div></div>' +
    '<div id="phnh"><button id="phback" aria-label="Back">' + CHEV + '</button>' +
    '<div class="pl"><svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 15V3M8 7l4-4 4 4"/><path d="M7 10H6a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7a2 2 0 0 0-2-2h-1"/></svg>' +
    '<svg viewBox="0 0 24 24" fill="#fff"><circle cx="5" cy="12" r="1.9"/><circle cx="12" cy="12" r="1.9"/><circle cx="19" cy="12" r="1.9"/></svg></div></div>' +
    '<div id="phnote"><h1></h1><p></p><p>you can <a id="phclick" role="button" tabindex="0">click here</a> for instructions about how to use this if it’s ever confusing enough</p></div>' +
    '<div id="phins"><button id="phib" aria-label="Back">' + CHEV + '</button><div class="is">' + INS + '</div></div>' +
    '<div class="hb"></div>';
  $("#phnote h1").textContent = NOTE_H; $("#phnote p").textContent = NOTE_P1;
  var ins = $("#phins");
  // status bar of the app: iPhone-font time on the left, same icons as the lock screen on the right
  function syncSb() {
    var r = $("#phsb2 .r"), src = $("#phsb .r"); if (!r || !src) return;
    r.innerHTML = src.innerHTML.replace(/(bcf|bce)(?=["\)])/g, "$1b");
  }
  function openIns() { ins.classList.add("on"); }
  function closeIns() { ins.classList.remove("on"); }
  var wm = $("#phwm"), wl = $("#phwl"), wmK = "", dtT = 0;
  function wg() {
    var t = null; try { t = window.TVC && TVC.info(); } catch (e) {}
    var k = t ? (t.title + "|" + t.by + "|" + t.art + "|" + t.pl) : "-";
    if (k !== wmK) {
      wmK = k;
      var art = wm.querySelector(".art");
      if (t && t.art) { if (art.getAttribute("src") !== t.art) art.src = t.art; } else art.removeAttribute("src");
      wm.querySelector(".mt b").textContent = t ? (t.title || "Not Playing") : "Not Playing";
      wm.querySelector(".mt span").textContent = t ? (t.by || "TV") : "Pick a song on the TV";
      wm.querySelector("[data-m=pp]").innerHTML = t && t.pl ? PAUSE : PLAY;
    }
    var on = false; try { on = !!(window.LGT && LGT.on()); } catch (e) {}
    if (wl.classList.contains("on") !== on) { wl.classList.toggle("on", on); wl.querySelector(".wl span").textContent = on ? "On" : "Off"; }
  }
  wm.addEventListener("click", function (e) { if (e.target.closest("[data-s]")) { openSrch(); return; } var b = e.target.closest("[data-m]"); if (!b) return; try { TVC[b.getAttribute("data-m")](); } catch (x) {} wmK = ""; setTimeout(wg, 60); });
  wl.addEventListener("click", function () { try { LGT.set(!LGT.on()); } catch (x) {} setTimeout(function () { wg(); lightChk(); }, 60); });
  var pick = $("#phpick"), ph = $("#ph"), msg = $("#phmsg"), dev = $("#phdev"), scr = $("#phscr"), app = $("#phapp"), ntf = $("#phntf"), fr = document.createElement("div");
  fr.id = "phfr"; ph.insertBefore(fr, ph.firstChild);
  var isl = $("#phisl"), npT = 0, lpT = 0, lpFired = false, npK = "";
  // island width that fits between the carrier / clock on the left and the signal icons on the right (design px of the 393 wide screen)
  var ISL_C = 89.675; // centre of the carrier text (centred in the 151.35 left area, shifted 14)
  function fitIsl() {
    var p = scr.clientWidth / 393; if (!p) return;
    var cx = fitIsl.x || (fitIsl.x = document.createElement("canvas").getContext("2d"));
    cx.font = '600 15.5px -apple-system,"SF Pro Text",Helvetica,Arial,sans-serif';
    var cr = ISL_C + cx.measureText("T-Mobile").width / 2, r = $("#phsb .r"), rw = r && r.offsetWidth ? r.offsetWidth / p : 90, il = 352.9 - rw;
    var half = Math.min(196.5 - (cr + 6), (il - 6) - 196.5), w = Math.max(90.3, Math.min(150, 2 * half));
    isl.style.setProperty("--iw", w.toFixed(1));
  }
  // light on / off shows in the island: it inhales, then springs open with the bulb
  isl.insertAdjacentHTML("beforeend", '<div class="ltc"><svg viewBox="0 0 24 24"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.7.7 1 1.5 1 2.5h6c0-1 .3-1.8 1-2.5A6 6 0 0 0 12 3z"/></svg><span>Lights On</span></div>');
  var ltc = isl.querySelector(".ltc"), ltI = ltc.querySelector("svg"), ltS = ltc.querySelector("span"), ltT = 0, lgOn = null;
  function lightChk() {
    var on = false; try { on = !!(window.LGT && LGT.on()); } catch (e) {}
    if (lgOn === null) { lgOn = on; return; }
    if (on === lgOn) return; lgOn = on;
    if (isl.classList.contains("exp")) return;
    ltc.classList.toggle("on", on); ltS.textContent = on ? "Lights On" : "Lights Off";
    clearTimeout(ltT); isl.classList.add("prs");
    ltT = setTimeout(function () {
      isl.classList.remove("prs"); isl.classList.add("lt");
      ltI.classList.remove("pop"); void ltI.getBoundingClientRect(); ltI.classList.add("pop");
      ltT = setTimeout(function () { isl.classList.remove("lt"); }, 2300);
    }, 150);
  }
  isl.addEventListener("pointerdown", function () { if (isl.classList.contains("np") && !isl.classList.contains("exp")) isl.classList.add("prs"); });
  ["pointerup", "pointercancel", "pointerleave"].forEach(function (n) { isl.addEventListener(n, function () { isl.classList.remove("prs"); }); });
  var tmr = 0, busy = false, done = null, onPick = null, onDown = null, mode = "off", pts = null, timers = [];
  // mode: off | hold (DOM follows the 3D screen) | zoom | flat (fullscreen) | unzoom | down

  function tipEl(id,txt){var e=document.getElementById(id);if(!e){e=document.createElement("div");e.id=id;e.style.cssText="position:fixed;z-index:2147483000;left:calc(env(safe-area-inset-left,0px) + 12px);top:calc(env(safe-area-inset-top,0px) + 64px);max-width:min(72vw,320px);padding:10px 14px;border-radius:14px;background:rgba(20,20,24,.78);-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px);color:#fff;font:600 14px/1.3 -apple-system,system-ui,sans-serif;box-shadow:0 6px 24px rgba(0,0,0,.35);pointer-events:none;opacity:0;transform:translateY(-6px);transition:opacity .25s,transform .25s";document.body.appendChild(e)}e.textContent=txt;return e}function tipOn(e,on){e.style.opacity=on?"1":"0";e.style.transform=on?"none":"translateY(-6px)"}
  var NTFK="birthday-ntf-opened2",ntfTip=null;function ntfSeen(){try{return!!localStorage.getItem(NTFK)}catch(e){return false}}
  function ntfShow(on){if(on&&ntfSeen())on=false;if(!ntfTip&&!on)return;ntfTip=ntfTip||tipEl("tipntf","Click on the instructions notification.");tipOn(ntfTip,on)}
  // hint pill: closes after 5s without touching the phone, or with its X (then stays closed for the session)
  var msgOff = false, msgT = 0;
  function msgHide() { clearTimeout(msgT); msg.classList.remove("on"); }
  function msgShow() { if (msgOff || mode !== "hold") return; msg.classList.add("on"); clearTimeout(msgT); msgT = setTimeout(msgHide, 6000); }
  function msgKeep() { if (msg.classList.contains("on")) { clearTimeout(msgT); msgT = setTimeout(msgHide, 6000); } }
  $("#phmx").addEventListener("click", function () { msgOff = true; msgHide(); });
  ["pointerdown", "pointerup", "touchstart", "touchend", "mousedown", "mouseup"].forEach(function (t) { $("#phmx").addEventListener(t, function (e) { e.stopPropagation(); }); });
  dev.addEventListener("pointerdown", msgKeep, true);

  // cellular bars (random 1-4), next to the Wi-Fi icon
  var n = 1 + Math.floor(Math.random() * 4), hs = [6.1, 8.6, 10.7, 13.3], sg = '<svg viewBox="0 0 20.1 13.3" style="width:calc(var(--p)*20.1);height:calc(var(--p)*13.3)" fill="#fff">';
  for (var i = 0; i < 4; i++) sg += '<rect x="' + (i * 5.4) + '" y="' + (13.3 - hs[i]) + '" width="3.9" height="' + hs[i] + '" rx="1.5" opacity="' + (i < n ? 1 : .35) + '"/>';
  $("#phsig").innerHTML = sg + "</svg>";

  var D = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"], M = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  var h12 = true;
  try { h12 = /h1[12]/.test(new Intl.DateTimeFormat([], { hour: "numeric" }).resolvedOptions().hourCycle || "h12"); } catch (e) {}
  function p2(x) { return x < 10 ? "0" + x : "" + x; }
  function clock() {
    var d = new Date(), h = d.getHours();
    var tm = (h12 ? "" + (h % 12 || 12) : p2(h)) + ":" + p2(d.getMinutes());
    $("#phtime").textContent = tm; $("#phtm").textContent = tm; $("#phsb .car").textContent = "T-Mobile";
    var ds = D[d.getDay()] + ", " + d.getDate() + " " + M[d.getMonth()];
    $("#phdate").textContent = ds;
  }
  function bat(l, chg) {
    var w = Math.max(1.5, 21.8 * l);
    $("#phbat").innerHTML = '<svg viewBox="0 0 27.9 13" style="width:calc(var(--p)*27.9);height:calc(var(--p)*13)"><rect x=".5" y=".5" width="24.2" height="12" rx="4.2" fill="none" stroke="#fff" stroke-opacity=".45"/>' +
      '<rect x="1.7" y="1.7" width="' + w + '" height="9.6" rx="2.9" fill="' + (chg ? "#34c759" : "#fff") + '"/>' +
      '<rect x="26.1" y="4.6" width="1.8" height="3.8" rx=".9" fill="#fff" fill-opacity=".45"/></svg>';
    syncSb();
  }
  bat(.7, false);
  try { navigator.getBattery && navigator.getBattery().then(function (b) { var u = function () { bat(b.level, b.charging); }; u(); b.addEventListener("levelchange", u); b.addEventListener("chargingchange", u); }); } catch (e) {}

  // music search sheet: searches through the TV player's search (TVC.search) and plays the pick on the TV (TVC.play)
  scr.insertAdjacentHTML("beforeend", '<div id="phsrch"><div class="sbar"><input type="search" enterkeyhint="search" placeholder="Search songs" autocomplete="off" autocapitalize="off" spellcheck="false"><button class="sc">Cancel</button></div><div class="sr"></div></div>');
  var sh = $("#phsrch"), sin = sh.querySelector("input"), sres = sh.querySelector(".sr"), sq = 0, sR = [];
  function openSrch() { sh.classList.add("on"); sin.focus(); }
  function closeSrch() { sh.classList.remove("on"); sin.blur(); }
  function sMsg(t) { sres.innerHTML = ""; var d = document.createElement("div"); d.className = "sn"; d.textContent = t; sres.appendChild(d); }
  function doSrch() {
    var q = sin.value.trim(); if (!q) return; sin.blur(); sMsg("Searching…"); var id = ++sq;
    var P; try { P = TVC.search(q); } catch (e) { P = Promise.resolve([]); }
    P.then(function (r) {
      if (id !== sq) return; sR = r || [];
      if (!sR.length) { sMsg("No results. Try another title."); return; }
      sres.innerHTML = "";
      sR.forEach(function (it, k) {
        var b = document.createElement("button"); b.setAttribute("data-k", k);
        var im = document.createElement("img"); im.alt = ""; if (it.art) im.src = it.art;
        var sp = document.createElement("span"), t = document.createElement("b"), by = document.createElement("small");
        t.textContent = it.title || ""; by.textContent = it.by || ""; sp.appendChild(t); sp.appendChild(by);
        b.appendChild(im); b.appendChild(sp); sres.appendChild(b);
      });
    });
  }
  sin.addEventListener("keydown", function (e) { if (e.key === "Enter") doSrch(); });
  sin.addEventListener("click", function () { sin.focus(); });
  sh.querySelector(".sc").addEventListener("click", closeSrch);
  sres.addEventListener("click", function (e) {
    var b = e.target.closest("[data-k]"); if (!b) return;
    try { TVC.play(sR[+b.getAttribute("data-k")]); } catch (x) {}
    closeSrch(); wmK = ""; setTimeout(function () { wg(); np(); }, 120);
  });

  function T(f, ms) { timers.push(setTimeout(f, ms)); }
  function ez(k) { return k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; }
  // centred face-on rect for the screen: the whole iPhone body (screen + bezel, 412 x 865 in screen px) fits with a little room around it
  function tgt() {
    var w = ph.clientWidth || innerWidth, h = ph.clientHeight || innerHeight, s = Math.min(w * .88 / 412, h * .94 / 865), rw = EW * s, rh = EH * s, x = (w - rw) / 2, y = (h - rh) / 2;
    return [[x, y], [x + rw, y], [x + rw, y + rh], [x, y + rh]];
  }
  // the iPhone body drawn around the maximized screen
  function frame(r, on) {
    var k = (r[1][0] - r[0][0]) / EW, bw = 412 * k, bh = 865 * k, cx = (r[0][0] + r[1][0]) / 2, cy = (r[0][1] + r[3][1]) / 2;
    fr.style.width = bw + "px"; fr.style.height = bh + "px"; fr.style.left = (cx - bw / 2) + "px"; fr.style.top = (cy - bh / 2) + "px"; fr.style.borderRadius = (ER + 9.5) * k + "px";
    fr.classList.toggle("on", on);
  }
  function lerpQ(a, b, k) { var o = []; for (var i = 0; i < 4; i++) o.push([a[i][0] + (b[i][0] - a[i][0]) * k, a[i][1] + (b[i][1] - a[i][1]) * k]); return o; }
  // Homography (Heckbert square->quad) for the EW x EH element onto corners TL, TR, BR, BL (CSS px).
  function hom(q) {
    var x0 = q[0][0], y0 = q[0][1], x1 = q[1][0], y1 = q[1][1], x2 = q[2][0], y2 = q[2][1], x3 = q[3][0], y3 = q[3][1];
    if ((x1 - x0) * (y3 - y0) - (y1 - y0) * (x3 - x0) <= 1) return null; // back-facing or degenerate
    var dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3, dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3, g = 0, h = 0;
    if (Math.abs(dx3) > 1e-9 || Math.abs(dy3) > 1e-9) {
      var den = dx1 * dy2 - dx2 * dy1; if (Math.abs(den) < 1e-12) return null;
      g = (dx3 * dy2 - dx2 * dy3) / den; h = (dx1 * dy3 - dx3 * dy1) / den;
    }
    var a = (x1 - x0 + g * x1) / EW, b = (x3 - x0 + h * x3) / EH, d = (y1 - y0 + g * y1) / EW, e = (y3 - y0 + h * y3) / EH;
    g /= EW; h /= EH;
    return "matrix3d(" + [a, d, 0, g, b, e, 0, h, 0, 0, 1, 0, x0, y0, 0, 1].join(",") + ")";
  }
  function apply(q) {
    var m = q && hom(q);
    if (m) { dev.style.transform = m; dev.style.visibility = "visible"; } else dev.style.visibility = "hidden";
  }

  function nrect() { var lk = $("#phlk"); return { left: lk.offsetLeft + ntf.offsetLeft, top: lk.offsetTop + ntf.offsetTop, width: ntf.offsetWidth, height: ntf.offsetHeight }; }
  function ncp() {
    var r = nrect(), W = app.offsetWidth, H = app.offsetHeight;
    return "inset(" + r.top + "px " + (W - r.left - r.width) + "px " + (H - r.top - r.height) + "px " + r.left + "px round " + (r.height / 2) + "px)";
  }
  function openApp() {
    if (busy || (mode !== "flat" && mode !== "hold")) return; busy = true; syncSb(); clock(); closeIns(); try { localStorage.setItem(NTFK, "1"); } catch (e) {} ntfShow(false); window.dispatchEvent(new Event("ntf:read")); setTimeout(msgShow, 1000);
    app.style.transition = "none"; app.style.clipPath = ncp();
    app.classList.add("on"); app.offsetWidth; app.style.transition = "";
    scr.classList.add("app");
    requestAnimationFrame(function () { app.style.clipPath = "inset(0px 0px 0px 0px round 0px)"; });
    setTimeout(function () { busy = false; }, 520);
  }
  function closeApp() {
    if (busy || !app.classList.contains("on")) return; busy = true; closeIns();
    scr.classList.remove("app");
    app.style.clipPath = ncp();
    setTimeout(function () { app.classList.remove("on"); busy = false; }, 480);
  }
  // Now Playing in the Dynamic Island, fed by room.ts (window.TVC): compact while TV music plays,
  // long-press to expand into controls (expanded stays open while paused until collapsed).
  var PLAY = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.5v15l13-7.5z"/></svg>', PAUSE = '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4.5" width="4" height="15" rx="1.2"/><rect x="14" y="4.5" width="4" height="15" rx="1.2"/></svg>';
  function np() {
    wg(); fitIsl(); lightChk();
    var t = null; try { t = window.TVC && TVC.info(); } catch (e) {}
    var ex = isl.classList.contains("exp"), on = !!t && (t.pl || ex);
    isl.classList.toggle("np", on); isl.classList.toggle("pl", !!(t && t.pl));
    if (!t) { isl.classList.remove("exp"); return; }
    var k = t.title + "|" + t.by + "|" + t.art + "|" + t.pl;
    if (k === npK) return; npK = k;
    isl.querySelectorAll(".art").forEach(function (im) { if (t.art) { if (im.getAttribute("src") !== t.art) im.src = t.art; } else im.removeAttribute("src"); });
    isl.querySelector(".ex b").textContent = t.title || "Not Playing"; isl.querySelector(".ex span").textContent = t.by || "TV";
    isl.querySelector("[data-c=pp]").innerHTML = t.pl ? PAUSE : PLAY;
  }
  function collapse() { isl.classList.remove("exp"); npK = ""; np(); }
  isl.addEventListener("pointerdown", function () {
    if (!isl.classList.contains("np") || isl.classList.contains("exp")) return;
    lpFired = false; clearTimeout(lpT);
    lpT = setTimeout(function () { lpFired = true; isl.classList.add("exp"); try { navigator.vibrate && navigator.vibrate(12); } catch (e) {} }, 450);
  });
  ["pointerup", "pointercancel", "pointerleave"].forEach(function (n) { isl.addEventListener(n, function () { clearTimeout(lpT); }); });
  isl.addEventListener("contextmenu", function (e) { e.preventDefault(); });

  function show() {
    if (mode !== "off") return;
    timers.forEach(clearTimeout); timers = [];
    mode = "hold"; ph.classList.remove("fit", "flat", "anim", "off"); dev.style.visibility = "hidden"; if (!ntfSeen()) { try { window.AU && AU.notif(); } catch (e) {} }
    clock(); clearInterval(tmr); tmr = setInterval(clock, 1000);
    npK = ""; wmK = ""; lgOn = null; np(); clearInterval(npT); npT = setInterval(np, 400);
    ph.classList.add("on");
    // iPhone-style wake once the phone is up in front of the face
    T(function () { scr.classList.add("lit"); }, 680);
    T(function () { if (ntfSeen()) msgShow(); else ntfShow(true); }, 1650);
  }
  // hand -> fullscreen: interpolate the live projected corners to the centred rect, then hand over to CSS layout
  function zoomIn() {
    if (mode !== "hold" || !pts) return;
    mode = "zoom"; msgHide();
    var t0 = performance.now(), from = pts;
    (function f(n) {
      if (mode !== "zoom") return;
      var k = Math.min(1, (n - t0) / 620), cur = lerpQ(pts || from, tgt(), ez(k));
      apply(cur); frame(cur, true); // the body frame grows with the screen, so nothing jumps
      if (k < 1) requestAnimationFrame(f); else toFlat();
    })(t0);
  }
  function toFlat() {
    var r = tgt(), k = (r[1][0] - r[0][0]) / EW; mode = "flat";
    dev.style.left = r[0][0] + "px"; dev.style.top = r[0][1] + "px";
    dev.style.width = (r[1][0] - r[0][0]) + "px"; dev.style.height = (r[3][1] - r[0][1]) + "px";
    dev.style.visibility = "visible"; scr.style.borderRadius = ER * k + "px";
    frame(r, true); ph.classList.add("flat", "fit");
  }
  // fullscreen -> hand (reverse of zoomIn): screen and frame move back together
  function zoomOut(cb) {
    if (mode !== "flat") { cb(); return; }
    mode = "unzoom";
    var from = tgt(), t0 = performance.now();
    ph.classList.remove("anim", "fit", "flat"); scr.style.borderRadius = ""; dev.style.left = dev.style.top = dev.style.width = dev.style.height = "";
    apply(from);
    (function f(n) {
      if (mode !== "unzoom") return;
      var k = Math.min(1, (n - t0) / 560), cur = pts ? lerpQ(from, pts, ez(k)) : from;
      apply(cur); frame(cur, false);
      if (k < 1) requestAnimationFrame(f); else { mode = "hold"; cb(); }
    })(t0);
  }
  function putDown() {
    closeSrch();
    if (busy || (mode !== "hold" && mode !== "flat")) return;
    app.classList.remove("on"); scr.classList.remove("app"); closeIns(); ntfShow(false);
    zoomOut(function () {
      mode = "down"; msg.classList.remove("on"); ph.classList.add("off"); // screen goes dark while the phone is lowered
      T(function () { var f = onDown; onDown = null; try { f && f(); } catch (e) {} }, 120);
      T(function () { ph.classList.remove("on", "off"); scr.classList.remove("lit", "app"); dev.style.visibility = "hidden"; clearInterval(tmr); clearInterval(npT); clearTimeout(ltT); isl.classList.remove("exp", "np", "pl", "lt", "prs"); mode = "off"; }, 360);
      T(function () { var f = done; done = null; f && f(); }, 950);
    });
  }
  function raise() {
    pick.classList.remove("on");
    try { onPick && onPick(); } catch (e) {}
    show();
  }

  scr.addEventListener("click", function (e) {
    var c = e.target.closest ? e.target : e.target.parentElement;
    if (lpFired) { lpFired = false; e.stopPropagation(); e.preventDefault(); return; } // click ending the long press
    if (isl.classList.contains("exp")) {
      e.stopPropagation(); e.preventDefault();
      var b = c && c.closest("#phisl [data-c]");
      if (b) { try { TVC[b.getAttribute("data-c")](); } catch (x) {} npK = ""; setTimeout(np, 60); }
      else if (!(c && c.closest("#phisl"))) collapse();
      return;
    }
    if (c && c.closest("#phisl.np") && (mode === "flat" || mode === "hold")) { e.stopPropagation(); e.preventDefault(); isl.classList.remove("prs"); isl.classList.add("exp"); try { navigator.vibrate && navigator.vibrate(12); } catch (x) {} return; } // tap on the island springs it open
    if (e.target.closest && e.target.closest("#phx")) return;
    if (mode === "hold") {
      var free = c && !(c.closest && c.closest("button,a,[role=button],#phntf,#phwg,#phisl,#phsrch,.hb"));
      var nw = performance.now();
      if (free && nw - dtT < 380) { dtT = 0; e.stopPropagation(); e.preventDefault(); zoomIn(); } else dtT = free ? nw : 0;
    } else if (mode === "flat") {
      // double-tap anywhere on the maximized screen to minimize it again
      var freeF = c && !(c.closest && c.closest("input,textarea"));
      var nf = performance.now();
      if (freeF && !busy && nf - dtT < 380) { dtT = 0; e.stopPropagation(); e.preventDefault(); zoomOut(function () {}); } else dtT = freeF ? nf : 0;
    } else { e.stopPropagation(); e.preventDefault(); }
  }, true);
  ntf.addEventListener("click", openApp);
  $("#phback").addEventListener("click", closeApp);
  $("#phib").addEventListener("click", closeIns);
  $("#phclick").addEventListener("click", openIns);
  $("#phclick").addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") openIns(); });
  app.querySelector(".hb").addEventListener("click", closeApp);
  $("#phx").addEventListener("click", putDown);
  pick.addEventListener("click", raise);
  addEventListener("resize", function () {
    fitIsl();
    if (mode === "flat") { var r = tgt(); frame(r, true); scr.style.borderRadius = ER * (r[1][0] - r[0][0]) / EW + "px"; dev.style.left = r[0][0] + "px"; dev.style.top = r[0][1] + "px"; dev.style.width = (r[1][0] - r[0][0]) + "px"; dev.style.height = (r[3][1] - r[0][1]) + "px"; }
  });

  window.PhoneIntro = {
    // intro: show "Pick phone"; pk() raises the 3D phone, dn() lowers it, cb() continues the intro
    start: function (cb, pk, dn) { done = cb; onPick = pk || null; onDown = dn || null; pick.classList.add("on"); },
    // in game: the 3D phone was just picked up; dn() is called when it should be put down
    open: function (dn) { if (mode === "off") { onDown = dn || null; show(); } },
    close: putDown,
    active: function () { return mode !== "off"; },
    // room.ts, every frame while active: projected screen corners [TL, TR, BR, BL] in CSS px, or null
    place: function (q) { pts = q; if (mode === "hold" || mode === "down") apply(q); }
  };
})();
